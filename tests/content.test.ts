/**
 * Content v1.1 invariants: Vietnamese explanations, audit labels, stable IDs, answer variants, dataset regeneration.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { loadViOverlays } from '../scripts/content/vi-loader';
import { recordAttempt } from '../src/lib/progress';
import type { ListeningPart, Question, ReadingPassage } from '../src/lib/schema';
import { gradeAnswer } from '../src/lib/scoring';
import { reviewedQuestions } from '../src/lib/contentQuality';
import { grammarToQuestion } from '../src/pages/Grammar';
import { emptyState, exportState, migrate, parseImport } from '../src/lib/storage';

const ROOT = process.cwd();
const load = (f: string) => JSON.parse(readFileSync(join(ROOT, 'public/data', f), 'utf8'));
const reading: { passages: ReadingPassage[]; tests: { id: string }[] } = load('reading.json');
const listening: { parts: ListeningPart[]; tests: { id: string; partIds: string[] }[] } = load('listening.json');
const qsOf = (g: { questions: Question[] }[]) => g.flatMap((x) => x.questions);
const readingQs = reading.passages.flatMap((p) => qsOf(p.groups));
const listeningQs = listening.parts.flatMap((p) => qsOf(p.groups));
const all = [...readingQs, ...listeningQs];

/** Scope that MUST have a substantive Vietnamese explanation. Extend as more batches are written. */
const PRIORITY_READING = ['rp_a1', 'rp_gt_01_s1', 'rp_b1', 'rp_gt_02_s1', 'rp_ac_bh_01_p1', 'rp_gt_03_s1', 'rp_ac_bh_02_p1', 'rp_gt_04_s1', 'rp_ac_08_p1', 'rp_ac_09_p1', 'rp_ac_sh_01_p1', 'rp_ac_sh_02_p1', 'rp_dx_pr01', 'rp_dx_pr07'];
const PRIORITY_LISTENING = listening.parts
  .filter((p) => [1, 2].includes(p.part))
  .map((p) => p.id);
const priorityQs = () => [
  ...reading.passages.filter((p) => PRIORITY_READING.includes(p.id)).flatMap((p) => qsOf(p.groups)),
  ...listening.parts.filter((p) => PRIORITY_LISTENING.includes(p.id)).flatMap((p) => qsOf(p.groups)),
];

describe('Vietnamese explanations', () => {
  it('sidecars load without errors and every id exists in the dataset', () => {
    const { overlays, errors } = loadViOverlays();
    assert.deepEqual(errors, []);
    const ids = new Set(all.map((q) => q.id));
    assert.deepEqual([...overlays.keys()].filter((id) => !ids.has(id)), []);
  });

  it('priority passages and parts have 100% substantive coverage', () => {
    const wanted = priorityQs();
    assert.ok(wanted.length > 250, `only ${wanted.length} priority questions`);
    const bad = wanted.filter((q) => !q.vi || q.vi.explanation.length < 80 || !q.vi.keywords?.length || !q.vi.tip);
    assert.deepEqual(bad.map((q) => q.id), []);
  });

  it('every explanation is Vietnamese, non-generic and AI-labelled', () => {
    for (const q of all.filter((x) => x.vi)) {
      const v = q.vi!;
      assert.ok(/[À-ỹ]/.test(v.explanation), q.id);
      assert.ok(!/phù hợp với đoạn văn|TODO|placeholder/i.test(v.explanation), q.id);
      assert.equal(v.provenance, 'ai_assisted');
      for (const d of v.distractors ?? []) assert.ok(d.why.length > 10, `${q.id} ${d.key}`);
    }
  });

  it('distractor explanations only target options that exist and are not the key', () => {
    for (const q of all.filter((x) => x.vi?.distractors?.length && x.format === 'choice')) {
      const keys = new Set(q.options!.map((o) => o.key));
      for (const d of q.vi!.distractors!) {
        assert.ok(keys.has(d.key), `${q.id} distractor ${d.key} not an option`);
        assert.ok(!q.accepted.includes(d.key), `${q.id} explains the correct key as wrong`);
      }
    }
  });

  it('is shown only after grading (Mock mode hides it until submit)', async () => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { QuestionGroupView } = await import('../src/components/Questions');
    const p = reading.passages.find((x) => x.id === 'rp_a1')!;
    const base = { answers: {}, setAnswer: () => {}, flags: [], toggleFlag: () => {}, explainLang: 'vi' as const };
    const before = renderToStaticMarkup(createElement(QuestionGroupView, { group: p.groups[0]!, ...base }));
    assert.ok(!before.includes('Lời giải tiếng Việt'), 'explanation leaked before submit');
    assert.ok(!before.includes('Đáp án TRUE'));
    const q = p.groups[0]!.questions[0]!;
    const after = renderToStaticMarkup(createElement(QuestionGroupView, { group: p.groups[0]!, ...base, review: { [q.id]: gradeAnswer(q, 'FALSE') } }));
    assert.ok(after.includes('Lời giải tiếng Việt'));
    assert.ok(after.includes('Đáp án TRUE'));
  });

  it('is compatible with the Mistake Notebook and with progress files that predate it', () => {
    const q = reading.passages.find((x) => x.id === 'rp_a1')!.groups[0]!.questions[0]!;
    const withVi = recordAttempt(emptyState(), { skill: 'reading', refId: 'x', title: 't', mode: 'practice' }, [{ q, result: gradeAnswer(q, 'FALSE') }]);
    assert.ok(withVi.mistakes[q.id]?.explanationVi);
    assert.equal(parseImport(exportState(withVi)).mistakes[q.id]?.explanationVi, withVi.mistakes[q.id]?.explanationVi);
    const { explanationVi: _drop, ...legacyMistake } = withVi.mistakes[q.id]!;
    const legacy = { ...withVi, mistakes: { [q.id]: legacyMistake } };
    assert.ok(parseImport(exportState(legacy)).mistakes[q.id]);
    assert.ok(migrate(legacy).mistakes[q.id]);
  });
});

describe('semantic audit labels and stable IDs', () => {
  it('quality labels are valid and excluded items are not shipped', () => {
    for (const q of all) assert.ok([undefined, 'reviewed', 'needs_review', 'ambiguous', 'corrected', 'excluded'].includes(q.quality), q.id);
    assert.ok(!all.some((q) => q.quality === 'excluded'));
    for (const q of all.filter((x) => x.quality === 'corrected' || x.quality === 'ambiguous')) assert.ok((q.qualityNote ?? '').length > 30, `${q.id} needs an audit note`);
  });

  it('priority items are reviewed or corrected, never ambiguous or unreviewed', () => {
    assert.deepEqual(priorityQs().filter((q) => !['reviewed', 'corrected'].includes(q.quality ?? '')).map((q) => q.id), []);
  });

  it('every question id, passage, part and test of v1.0 still exists', () => {
    const base = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/v1.0-ids.json'), 'utf8')) as { reading: string[]; listeningParts: string[]; tests: string[]; questionIds: string[] };
    assert.equal(base.questionIds.length, 1051);
    const ids = new Set(all.map((q) => q.id));
    assert.deepEqual(base.questionIds.filter((id) => !ids.has(id)), []);
    assert.deepEqual(base.reading.filter((id) => !reading.passages.some((p) => p.id === id)), []);
    assert.deepEqual(base.listeningParts.filter((id) => !listening.parts.some((p) => p.id === id)), []);
    assert.deepEqual(base.tests.filter((id) => !listening.tests.some((t) => t.id === id) && !reading.tests.some((t) => t.id === id)), []);
  });

  it('numeric answer keys also accept the spelled-out form, and no fuzzy matching is introduced', () => {
    const q = listeningQs.find((x) => x.id === 'ls_04_p1-6')!;
    assert.ok(gradeAnswer(q, 'forty').correct && gradeAnswer(q, '40').correct);
    assert.ok(!gradeAnswer(q, 'fourty').correct);
    assert.ok(!listeningQs.find((x) => x.id === 'ls_07_p1-3')!.accepted.includes('20-second'));
    assert.ok(!listeningQs.find((x) => x.id === 'ls_dx_p2m07-16')!.accepted.includes('9 thirty'));
    for (const x of all.filter((y) => y.format === 'text')) for (const a of x.accepted) assert.ok(gradeAnswer(x, a).correct, `${x.id}: ${a}`);
  });
  it('keeps a reviewed full mock in each Reading format and separates supplementary items', () => {
    assert.ok(reviewedQuestions(readingQs.filter((q) => /^rp_a[123]-/.test(q.id))));
    assert.ok(reviewedQuestions(readingQs.filter((q) => /^rp_gt_01_s[123]-/.test(q.id))));
    assert.ok(reviewedQuestions(listeningQs.filter((q) => /^ls_t1_p[1234]-/.test(q.id))));
    assert.equal(reviewedQuestions([ { ...all[0]!, quality: undefined } ]), false);
    assert.equal(reviewedQuestions([]), false);
  });
  it('shows grammar context and tells learners how to answer zero-article items', () => {
    const grammar = load('grammar.json');
    const items = grammar.flatMap((p: { items: Parameters<typeof grammarToQuestion>[0][] }) => p.items);
    const it = items.find((q: { id: string }) => q.id === 'gi_pres_simple_vs_cont_09');
    assert.ok(grammarToQuestion(it, 1).prompt.includes(it.context));
    assert.match(grammarToQuestion(it, 1).prompt, /Choose the present continuous/);
    for (const item of items) {
      const q = grammarToQuestion(item, 1);
      for (const a of q.accepted) assert.equal(gradeAnswer(q, a).correct, true, `${item.id}: ${a}`);
    }
    const zero = grammarToQuestion(items.find((q: { id: string }) => q.id === 'gi_article_zero_04'), 1);
    assert.match(zero.prompt, /nhập “nothing”/);
    assert.equal(gradeAnswer(zero, 'nothing').correct, true);
    assert.equal(gradeAnswer(zero, '').correct, false);
  });
});

describe('dataset regeneration', { skip: !existsSync(join(ROOT, '../ielts-prep')) || !existsSync(join(ROOT, '../ielts-ai-dataset')) || spawnSync('ffprobe', ['-version'], { shell: true }).status !== 0 }, () => {
  it('re-running the importer reproduces the shipped data exactly (sidecars and fixes survive)', () => {
    const out = mkdtempSync(join(tmpdir(), 'ielts-regen-'));
    try {
      cpSync(join(ROOT, 'public/audio'), join(out, 'audio'), { recursive: true });
      execFileSync('npx', ['tsx', 'scripts/import-data.ts', '--bandready', '../ielts-prep', '--aidataset', '../ielts-ai-dataset', '--skip-audio', '--out', out], { cwd: ROOT, stdio: 'pipe', shell: true, timeout: 120000 });
      for (const f of ['reading.json', 'listening.json', 'writing.json', 'speaking.json', 'vocab.json', 'grammar.json']) {
        // Avoid dumping megabytes of learner content when a generated file differs.
        assert.ok(readFileSync(join(out, 'data', f), 'utf8') === readFileSync(join(ROOT, 'public/data', f), 'utf8'), `${f} differs from regenerated data`);
      }
    } finally { rmSync(out, { recursive: true, force: true }); }
  });
});

describe('curated resources', () => {
  it('are links only, https, unique, 15-25 items, every plan extra exists', async () => {
    const { RESOURCES, resourceById } = await import('../src/content/resources');
    assert.ok(RESOURCES.length >= 15 && RESOURCES.length <= 25, String(RESOURCES.length));
    assert.equal(new Set(RESOURCES.map((r) => r.url)).size, RESOURCES.length);
    for (const r of RESOURCES) {
      assert.match(r.url, /^https:\/\//, r.id);
      assert.ok(r.goalVi.length > 20 && r.whyVi.length > 20 && r.check.length > 10 && r.reuse.length > 10, r.id);
    }
    const { buildPlan } = await import('../src/lib/plan');
    const plan = buildPlan(emptyState());
    const extras = plan.flatMap((d) => d.tasks.flatMap((t) => t.extras ?? []));
    assert.ok(extras.length >= 4);
    for (const id of extras) assert.ok(resourceById(id), id);
  });
});
