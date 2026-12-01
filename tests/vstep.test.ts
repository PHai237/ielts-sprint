/**
 * VSTEP.3-5 invariants: scoring, exam structure, the VSTEP datasets (built by scripts/build-vstep.ts) and the separation from IELTS progress.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { TASK_INFO } from '../src/content/writingGuide';
import { ListeningPart, ListeningTest, ReadingPassage, ReadingTest, VstepSpeakingSet, WritingPrompt } from '../src/lib/schema';
import { APP_ID, carryOverFromLegacy, emptyState, exportState, migrate, parseImport } from '../src/lib/storage';
import { EXAM, LEVELS, checkRequirement, classify, isValidScore, listeningScore, overallScore, ratioScore, readingScore, roundHalf, writingFromTasks } from '../src/lib/vstep';

const ROOT = process.cwd();
const load = (f: string) => JSON.parse(readFileSync(join(ROOT, 'public/data', f), 'utf8'));
const L: { parts: ListeningPart[]; tests: ListeningTest[] } = load('vstep-listening.json');
const R: { passages: ReadingPassage[]; tests: ReadingTest[] } = load('vstep-reading.json');
const W: WritingPrompt[] = load('vstep-writing.json');
const S: VstepSpeakingSet[] = load('vstep-speaking.json');
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0);
const qsOf = (parts: { groups: { questions: ListeningPart['groups'][0]['questions'] }[] }[]) => parts.flatMap((p) => p.groups.flatMap((g) => g.questions));

describe('VSTEP score rounding and CEFR boundaries', () => {
  it('rounds to the nearest 0.5 (.25 up to .5, .75 up to the next whole number)', () => {
    assert.equal(roundHalf(5.625), 5.5);
    assert.equal(roundHalf(5.875), 6);
    assert.equal(roundHalf(6.25), 6.5);
    assert.equal(roundHalf(6.75), 7);
    assert.equal(roundHalf(5.74), 5.5);
    assert.equal(roundHalf(5.76), 6);
  });
  it('matches the worked examples published by Ace of English (5.5/6/6/6 → 6.0, 5/5.5/6/6 → 5.5)', () => {
    assert.equal(overallScore({ listening: 5.5, reading: 6, writing: 6, speaking: 6 }), 6);
    assert.equal(overallScore({ listening: 5, reading: 5.5, writing: 6, speaking: 6 }), 5.5);
  });
  it('classifies: <4.0 below B1, 4.0–5.5 B1, 6.0–8.0 B2, 8.5–10 C1', () => {
    const table: [number, string][] = [[0, 'below_b1'], [3.5, 'below_b1'], [4, 'B1'], [5, 'B1'], [5.5, 'B1'], [6, 'B2'], [7, 'B2'], [8, 'B2'], [8.5, 'C1'], [9, 'C1'], [10, 'C1']];
    for (const [score, cefr] of table) assert.equal(classify(score), cefr, String(score));
    assert.equal(classify(null), null);
    assert.equal(classify(5.3), null, 'a score that is not a multiple of 0.5 is not classified');
    assert.deepEqual([LEVELS.B1.min, LEVELS.B2.min, LEVELS.C1.min], [4, 6, 8.5]);
  });
  it('overall only exists when all four skills are present and valid', () => {
    assert.equal(overallScore({ listening: 6, reading: 6, writing: 6 }), null);
    assert.equal(overallScore({ listening: 6, reading: 6, writing: 6, speaking: null }), null);
    assert.equal(overallScore({ listening: 6.3, reading: 6, writing: 6, speaking: 6 }), null);
    assert.equal(overallScore({ listening: 11, reading: 6, writing: 6, speaking: 6 }), null);
    assert.equal(overallScore({ listening: 10, reading: 10, writing: 10, speaking: 10 }), 10);
  });
  it('valid scores are 0–10 in steps of 0.5', () => {
    for (const v of [0, 0.5, 5.5, 10]) assert.ok(isValidScore(v), String(v));
    for (const v of [-0.5, 10.5, 5.3, NaN, Infinity, '5']) assert.ok(!isValidScore(v), String(v));
  });
  it('Listening/Reading estimate = correct ratio × 10 rounded to 0.5, only for full 35/40-question mocks', () => {
    assert.equal(listeningScore(35, 35), 10);
    assert.equal(listeningScore(28, 35), 8);
    assert.equal(listeningScore(18, 35), 5);
    assert.equal(listeningScore(0, 35), 0);
    assert.equal(readingScore(24, 40), 6);
    assert.equal(readingScore(23, 40), 6); // 5.75 → 6.0
    assert.equal(listeningScore(10, 10), null, 'a 10-question set is not a full mock');
    assert.equal(readingScore(35, 35), null, 'a 35-question set is not a Reading mock');
    assert.equal(ratioScore(7, 8), 9);
    assert.throws(() => ratioScore(9, 8));
  });
  it('Writing from the two tasks weights 1/3 and 2/3', () => {
    assert.equal(writingFromTasks(6, 6), 6);
    assert.equal(writingFromTasks(3, 6), 5); // 1 + 4
    assert.equal(writingFromTasks(7.5, 5.5), 6); // 2.5 + 3.667 = 6.17 → 6.0
    assert.equal(writingFromTasks(5.3, 6), null);
    assert.equal(TASK_INFO.vstep_task1.weight, '1/3 điểm Writing');
    assert.equal(TASK_INFO.vstep_task2.weight, '2/3 điểm Writing');
    assert.equal(EXAM.writing.task1.weight + EXAM.writing.task2.weight, 1);
  });
  it('graduation requirement: configurable level and optional per-skill minimums', () => {
    const scores = { listening: 5, reading: 5.5, writing: 4.5, speaking: 4 };
    assert.deepEqual(checkRequirement(scores, { level: 'B1', minSkill: {} }), { overall: 5, overallOk: true, skillFails: [], missing: [] });
    assert.equal(checkRequirement(scores, { level: 'B2', minSkill: {} }).overallOk, false);
    assert.deepEqual(checkRequirement(scores, { level: 'B1', minSkill: { speaking: 4.5, reading: 5 } }).skillFails, ['speaking']);
    assert.deepEqual(checkRequirement({ listening: 5 }, { level: 'B1', minSkill: { speaking: 4 } }).missing, ['speaking']);
    assert.equal(checkRequirement({ listening: 5 }, { level: 'B1', minSkill: {} }).overallOk, null);
  });
  it('exam structure follows VSTEP.3-5', () => {
    assert.equal(EXAM.listening.questions, 35);
    assert.equal(EXAM.listening.parts, 3);
    assert.equal(EXAM.reading.questions, 40);
    assert.equal(EXAM.reading.passages * EXAM.reading.perPassage, 40);
    assert.equal(EXAM.reading.minutes, 60);
    assert.equal(EXAM.writing.minutes, 60);
    assert.deepEqual([EXAM.writing.task1.words, EXAM.writing.task2.words], [120, 250]);
    assert.equal(EXAM.speaking.minutes, 12);
    assert.equal(EXAM.speaking.practiceMinutes.reduce((a, b) => a + b, 0), EXAM.speaking.minutes);
  });
});

describe('VSTEP Listening data', () => {
  const mocks = L.tests.filter((t) => t.questionCount === 35);
  it('has 2 full mocks of 3 parts and 35 questions', () => {
    assert.equal(mocks.length, 2);
    for (const t of mocks) {
      const parts = t.partIds.map((id) => L.parts.find((p) => p.id === id)!);
      const byPart = (n: number) => parts.filter((p) => p.part === n);
      assert.deepEqual([byPart(1).length, byPart(2).length, byPart(3).length], [1, 3, 3], t.id);
      assert.equal(qsOf(byPart(1)).length, 8, `${t.id} part 1: eight short clips, one question each`);
      for (const p of byPart(2)) assert.equal(qsOf([p]).length, 4, `${p.id}: 4 questions per conversation`);
      for (const p of byPart(3)) assert.equal(qsOf([p]).length, 5, `${p.id}: 5 questions per talk`);
      assert.equal(qsOf(parts).length, 35);
      assert.deepEqual(qsOf(parts).map((q) => q.number), Array.from({ length: 35 }, (_, i) => i + 1), 'questions are numbered 1–35 in order');
    }
  });
  it('every part and test passes the schema', () => {
    for (const p of L.parts) assert.doesNotThrow(() => ListeningPart.parse(p), p.id);
    for (const t of L.tests) assert.doesNotThrow(() => ListeningTest.parse(t), t.id);
  });
  it('every question has 4 options A–D, exactly one correct key, evidence in the transcript and a Vietnamese explanation', () => {
    for (const p of L.parts) {
      for (const q of qsOf([p])) {
        assert.equal(q.format, 'choice', q.id);
        assert.deepEqual(q.options!.map((o) => o.key), ['A', 'B', 'C', 'D'], q.id);
        assert.equal(new Set(q.options!.map((o) => o.text)).size, 4, `${q.id}: duplicate options`);
        assert.equal(q.accepted.length, 1, q.id);
        assert.ok('ABCD'.includes(q.accepted[0]!), q.id);
        assert.ok(q.evidence && p.lines[q.cueLine!]!.text.includes(q.evidence), `${q.id}: evidence is not in cue line ${q.cueLine}`);
        assert.ok(q.vi && q.vi.explanation.length >= 80 && /[À-ỹ]/.test(q.vi.explanation), `${q.id}: Vietnamese explanation`);
        assert.ok(q.vi!.explanation.startsWith(`Đáp án ${q.accepted[0]}`), `${q.id}: explanation names a different key`);
        assert.ok(!/TODO|placeholder|lorem/i.test(JSON.stringify(q)), q.id);
        assert.equal(q.quality, 'reviewed');
        assert.equal(q.vi!.provenance, 'ai_assisted');
      }
    }
  });
  it('the answer keys of each mock are balanced (no letter above 35%, none below 15%, no run of three)', () => {
    for (const t of mocks) {
      const keys = qsOf(t.partIds.map((id) => L.parts.find((p) => p.id === id)!)).map((q) => q.accepted[0]!);
      for (const k of 'ABCD') { const n = keys.filter((x) => x === k).length; assert.ok(n >= 35 * 0.15 && n <= 35 * 0.35, `${t.id} ${k}: ${n}`); }
      keys.forEach((k, i) => assert.ok(!(i >= 2 && keys[i - 1] === k && keys[i - 2] === k), `${t.id} run at ${i + 1}`));
    }
  });
  it('every part carries a static MP3 whose transcript, timestamps and file are consistent', () => {
    const mf = JSON.parse(readFileSync(join(ROOT, 'public/audio/vstep/manifest.json'), 'utf8')) as { parts: Record<string, { file: string; bytes: number; mp3Sha256: string; transcriptSha256: string; lineTimes: number[][]; durationSec: number; holds: { at: number; ms: number }[] }> };
    const hash = (lines: { speaker: string; text: string }[]) => createHash('sha256').update('[' + lines.map((l) => `[${JSON.stringify(l.speaker)}, ${JSON.stringify(l.text)}]`).join(', ') + ']', 'utf8').digest('hex');
    for (const p of L.parts) {
      assert.equal(p.audio.kind, 'file', `${p.id} has no audio file`);
      const a = p.audio as { src: string; lineTimes: number[][]; engine?: string };
      const e = mf.parts[p.id]!;
      assert.ok(e, `${p.id} not in audio manifest`);
      assert.equal(a.src, e.file);
      assert.equal(a.engine, 'kokoro');
      assert.ok(existsSync(join(ROOT, 'public', e.file)), e.file);
      assert.equal(statSync(join(ROOT, 'public', e.file)).size, e.bytes);
      assert.equal(createHash('sha256').update(readFileSync(join(ROOT, 'public', e.file))).digest('hex'), e.mp3Sha256, `${p.id}: MP3 changed`);
      assert.equal(e.transcriptSha256, hash(p.lines), `${p.id}: transcript changed after rendering`);
      assert.equal(a.lineTimes.length, p.lines.length);
      for (const q of qsOf([p])) assert.ok(a.lineTimes[q.cueLine!], `${q.id}: no timestamp for the cue line`);
      assert.match(e.file, /^audio\/vstep\/[\w-]+\.[0-9a-f]{8}\.mp3$/);
    }
  });
  it('mock mode has question-reading holds before each Part 2/3 recording and before each Part 1 clip', () => {
    for (const p of L.parts) {
      const a = p.audio as { holds?: { ms: number }[] };
      assert.ok((a.holds?.length ?? 0) >= (p.id.endsWith('_p1') ? qsOf([p]).length : 1), `${p.id}: holds`);
    }
  });
  it('the diagnostic is separate from the mocks', () => {
    const dx = L.tests.find((t) => t.id === 'vl_dx')!;
    assert.equal(dx.questionCount, 5);
    assert.ok(!mocks.some((m) => m.partIds.includes(dx.partIds[0]!)));
  });
});

describe('VSTEP Reading data', () => {
  const mocks = R.tests.filter((t) => t.questionCount === 40);
  it('has 2 full mocks of 4 passages × 10 questions, 1900–2050 words each', () => {
    assert.equal(mocks.length, 2);
    for (const t of mocks) {
      const ps = t.passageIds.map((id) => R.passages.find((p) => p.id === id)!);
      assert.equal(ps.length, 4);
      for (const p of ps) assert.equal(qsOf([p]).length, 10, p.id);
      const total = ps.reduce((n, p) => n + words(p.sections.flatMap((s) => s.paragraphs.map((x) => x.text)).join(' ')), 0);
      assert.ok(total >= 1900 && total <= 2050, `${t.id}: ${total} words`);
      assert.deepEqual(qsOf(ps).map((q) => q.number), Array.from({ length: 40 }, (_, i) => i + 1));
    }
  });
  it('every passage and test passes the schema', () => {
    for (const p of R.passages) assert.doesNotThrow(() => ReadingPassage.parse(p), p.id);
    for (const t of R.tests) assert.doesNotThrow(() => ReadingTest.parse(t), t.id);
  });
  it('only VSTEP-style question types (no TRUE/FALSE/NOT GIVEN, headings, gap fill)', () => {
    const allowed = new Set(['main_idea', 'detail', 'vocab_context', 'reference', 'inference', 'purpose', 'attitude']);
    for (const p of R.passages) {
      assert.equal(p.format, 'vstep');
      for (const g of p.groups) for (const q of g.questions) { assert.ok(allowed.has(q.qtype), `${q.id}: ${q.qtype}`); assert.equal(q.format, 'choice'); }
    }
    for (const t of mocks) {
      const types = new Set(qsOf(t.passageIds.map((id) => R.passages.find((p) => p.id === id)!)).map((q) => q.qtype));
      for (const need of ['main_idea', 'detail', 'vocab_context', 'reference', 'inference', 'purpose', 'attitude']) assert.ok(types.has(need), `${t.id} lacks ${need}`);
    }
  });
  it('every question has 4 options, one key, an evidence sentence inside the anchored paragraph and a Vietnamese explanation', () => {
    for (const p of R.passages) {
      const paras = new Map(p.sections.flatMap((s) => s.paragraphs).map((x) => [x.id, x.text]));
      for (const q of qsOf([p])) {
        assert.deepEqual(q.options!.map((o) => o.key), ['A', 'B', 'C', 'D'], q.id);
        assert.equal(new Set(q.options!.map((o) => o.text)).size, 4, q.id);
        assert.equal(q.accepted.length, 1);
        assert.equal(q.anchors?.length, 1, q.id);
        assert.ok(paras.get(q.anchors![0]!)?.includes(q.evidence!), `${q.id}: evidence not in ${q.anchors}`);
        assert.ok(q.vi && q.vi.explanation.length >= 80 && /[À-ỹ]/.test(q.vi.explanation), q.id);
        assert.ok(q.vi!.explanation.startsWith(`Đáp án ${q.accepted[0]}`), q.id);
        assert.ok(!/TODO|placeholder|lorem/i.test(JSON.stringify(q)), q.id);
      }
    }
  });
  it('answer keys are balanced per mock and per passage', () => {
    for (const t of mocks) {
      const ps = t.passageIds.map((id) => R.passages.find((p) => p.id === id)!);
      const keys = qsOf(ps).map((q) => q.accepted[0]!);
      for (const k of 'ABCD') assert.equal(keys.filter((x) => x === k).length, 10, `${t.id} ${k}`);
      keys.forEach((k, i) => assert.ok(!(i >= 2 && keys[i - 1] === k && keys[i - 2] === k), `${t.id} run at ${i + 1}`));
      for (const p of ps) for (const k of 'ABCD') assert.ok(qsOf([p]).filter((q) => q.accepted[0] === k).length <= 4, `${p.id} ${k}`);
    }
  });
});

describe('VSTEP Writing data', () => {
  const t1 = W.filter((w) => w.task === 'vstep_task1' && !w.id.includes('_dx'));
  const t2 = W.filter((w) => w.task === 'vstep_task2');
  it('has 10 Task 1 and 10 Task 2 prompts, all valid', () => {
    assert.equal(t1.length, 10);
    assert.equal(t2.length, 10);
    for (const w of W) assert.doesNotThrow(() => WritingPrompt.parse(w), w.id);
    assert.equal(new Set(W.map((w) => w.id)).size, W.length);
  });
  it('Task 1 asks for about 120 words with three points; Task 2 for about 250 words and a sample of that length', () => {
    for (const w of [...t1, W.find((x) => x.id === 'vw_dx_t1')!]) {
      assert.match(w.prompt, /about 120 words/);
      assert.equal(w.letterBullets?.length, 3, w.id);
      const m = w.models[0]!;
      assert.ok(m.wordCount >= 100 && m.wordCount <= 150 && words(m.text) === m.wordCount, `${w.id}: ${m.wordCount}`);
    }
    for (const w of t2) {
      assert.match(w.prompt, /about 250 words/);
      const m = w.models[0]!;
      assert.ok(m.wordCount >= 220 && m.wordCount <= 290 && words(m.text) === m.wordCount, `${w.id}: ${m.wordCount}`);
    }
  });
  it('covers the required email types and the four Task 2 types, with Vietnamese guidance and no chart tasks', () => {
    assert.deepEqual(new Set(t1.map((w) => w.genre)), new Set(['formal', 'semi_formal', 'informal']));
    const text = t1.map((w) => `${w.prompt} ${(w.letterBullets ?? []).join(' ')}`).join(' ').toLowerCase();
    for (const kw of ['join', 'thank', 'stopped working', 'promised', 'invite', 'what do you think i should do', 'cannot attend', 'advertisement', 'loud music', 'congratulate']) assert.ok(text.includes(kw), kw);
    assert.deepEqual(new Set(t2.map((w) => w.genre)), new Set(['opinion', 'discussion', 'advantages_disadvantages', 'problem_solution']));
    for (const w of W) {
      assert.ok(w.vi && w.vi.analysis.length >= 2 && w.vi.outline.length >= 3 && w.vi.phrases.length >= 3, w.id);
      assert.ok(/[À-ỹ]/.test(w.vi!.analysis.join(' ')), `${w.id}: guidance must be Vietnamese`);
      assert.ok(!('chart' in w));
      assert.ok(['vstep_task1', 'vstep_task2'].includes(w.task));
    }
  });
  it('formal Task 1 samples avoid contractions', () => {
    for (const w of t1.filter((x) => x.genre === 'formal')) assert.ok(!/\b(I'm|don't|can't|I'll|it's)\b/i.test(w.models[0]!.text), `${w.id}: contraction in a formal sample`);
  });
});

describe('VSTEP Speaking data', () => {
  it('has 10 sets with all three parts', () => {
    assert.equal(S.length, 10);
    for (const s of S) {
      assert.doesNotThrow(() => VstepSpeakingSet.parse(s), s.id);
      const n = s.part1.reduce((c, p) => c + p.items.length, 0);
      assert.equal(s.part1.length, 2, `${s.id}: two topics`);
      assert.ok(n >= 3 && n <= 6, `${s.id}: ${n} Part 1 questions`);
      assert.deepEqual(s.part2.options.map((o) => o.key), ['A', 'B', 'C']);
      assert.ok(s.part2.options.some((o) => o.key === s.part2.sample.best));
      assert.ok(s.part2.sample.text.length > 300 && s.part2.sample.whyNotVi.length > 30, s.id);
      assert.ok(words(s.part2.sample.text) >= 90 && words(s.part2.sample.text) <= 190, `${s.id}: ${words(s.part2.sample.text)} words`);
      assert.ok(s.part3.ideas.length >= 3 && s.part3.followUps.length >= 2, s.id);
      assert.ok(/[À-ỹ]/.test(s.part2.ideasVi.join(' ')) && s.part2.vocab.length >= 4, s.id);
      for (const o of s.part2.options) assert.ok(/[À-ỹ]/.test(o.prosVi + o.consVi), `${s.id} ${o.key}`);
    }
  });
  it('the sample picks one option and argues against the other two', () => {
    for (const s of S) {
      const text = s.part2.sample.text.toLowerCase();
      const others = s.part2.options.filter((o) => o.key !== s.part2.sample.best);
      for (const o of others) {
        const key = o.text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3 && !/ing$/.test(w) && !['the', 'and', 'with', 'for', 'your', 'every', 'that', 'from'].includes(w));
        assert.ok(key.some((w) => text.includes(w.slice(0, 4))), `${s.id}: the sample never mentions option ${o.key} (${o.text})`);
      }
      assert.ok(/(but|not|however|although|expensive|difficult|hard)/.test(text), s.id);
    }
  });
  it('Part 1 questions are questions with a Vietnamese hint', () => {
    for (const s of S) for (const p of s.part1) for (const it of p.items) assert.ok(it.q.endsWith('?') && it.hintVi && it.hintVi.length > 5, `${s.id}: ${it.q}`);
  });
});

describe('VSTEP data does not carry IELTS-only wording or content', () => {
  it('no IELTS reference, band or IELTS question types in the VSTEP data files', () => {
    for (const f of ['vstep-listening.json', 'vstep-reading.json', 'vstep-writing.json', 'vstep-speaking.json', 'vstep-manifest.json']) {
      const t = readFileSync(join(ROOT, 'public/data', f), 'utf8');
      assert.ok(!/IELTS|true_false|yes_no_not_given|matching_headings|\bband\b|cue card|General Training|Academic/i.test(t), f);
    }
  });
  it('the manifest counts match the data', () => {
    const m = load('vstep-manifest.json');
    assert.equal(m.counts.listeningMocks, 2);
    assert.equal(m.counts.readingMocks, 2);
    assert.equal(m.counts.writingTask1, 10);
    assert.equal(m.counts.writingTask2, 10);
    assert.equal(m.counts.speakingSets, 10);
  });
});

describe('VSTEP progress is separate from IELTS progress', () => {
  it('uses its own app id and refuses IELTS exports instead of merging them', () => {
    assert.equal(APP_ID, 'vstep-sprint');
    const ielts = JSON.stringify({ app: 'ielts-sprint', version: 1, exportedAt: '', state: { version: 1, settings: {}, attempts: [], mistakes: {} } });
    assert.throws(() => parseImport(ielts), /IELTS Sprint cũ/);
    assert.ok(parseImport(exportState(emptyState())));
  });
  it('the first run after conversion takes over only name, theme and vocabulary, never attempts, mistakes, mocks or drafts', () => {
    const old = JSON.stringify({ version: 1, onboarded: true, settings: { name: 'Minh', theme: 'dark', explainLang: 'en', format: 'academic', targetBand: 6, examDate: '2026-12-06' }, attempts: [{ id: 'x' }], mistakes: { q: {} }, mocks: [{ id: 'm' }], writing: { w: { text: 'hi' } }, vocab: { v1: { box: 3, due: 1 } }, highlights: { a: [] } });
    const s = carryOverFromLegacy(old);
    assert.equal(s.settings.name, 'Minh');
    assert.equal(s.settings.theme, 'dark');
    assert.deepEqual(s.vocab, { v1: { box: 3, due: 1 } });
    assert.equal(s.onboarded, false, 'level and target must be chosen again');
    assert.deepEqual([s.attempts, s.mistakes, s.mocks, s.writing, s.highlights, s.inProgress], [[], {}, [], {}, {}, {}]);
    assert.equal(s.settings.level, 'B1');
    assert.equal(s.settings.targetScore, 5.5);
    assert.ok(!('format' in s.settings) && !('targetBand' in s.settings));
  });
  it('defaults: B1, 5.5/10 practice target, exam 06/12/2026, 3.5 hours per day', () => {
    const s = migrate({});
    assert.deepEqual([s.settings.level, s.settings.targetScore, s.settings.examDate, s.settings.dailyMinutes], ['B1', 5.5, '2026-12-06', 210]);
  });
  it('scores from different mocks are never combined into an overall', () => {
    assert.equal(overallScore({ listening: 6, reading: 6, writing: undefined, speaking: 6 }), null);
  });
});
