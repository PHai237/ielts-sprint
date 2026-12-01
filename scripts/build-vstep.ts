/**
 * Builds the VSTEP datasets from the authored sources in scripts/content/vstep/** :
 *   public/data/vstep-listening.json  vstep-reading.json  vstep-writing.json  vstep-speaking.json  vstep-manifest.json
 * Every object is validated with the zod schemas of src/lib/schema.ts before anything is written. Listening parts get their
 * Kokoro MP3 only when public/audio/vstep/manifest.json has a file rendered from exactly the same transcript.
 *
 *   npx tsx scripts/build-vstep.ts            (then: .venv-tts/Scripts/python scripts/audio/render_listening.py --data public/data/vstep-listening.json --out public/audio/vstep --speed 0.85 --precache --parts ...)
 *
 * public/data/*.json is generated: never hand-edit it. The IELTS files in the same folder are an untouched archive (git tag ielts-v1.1).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ListeningPart, ListeningTest, Manifest, ReadingPassage, ReadingTest, VstepSpeakingSet, WritingPrompt, DATA_SCHEMA_VERSION } from '../src/lib/schema';
import type { ListeningTestSrc, MCQ, ConvSrc, Line, ReadingTestSrc } from './content/vstep/types';
import type { SpeakingSrc, WritingSrc } from './content/vstep/writing-types';
import { DIAGNOSTIC, LISTENING_TESTS, READING_TESTS, SPEAKING, WRITING } from './content/vstep';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public');
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const SOURCE = (path: string) => ({ id: 'vstep-original' as const, license: 'original-CC0-1.0' as const, path, note: 'Tài liệu luyện tập viết riêng cho VSTEP Sprint (soạn với hỗ trợ AI, chưa có giáo viên duyệt). Không phải đề thi VSTEP chính thức.' });
const warnings: string[] = [];
const excluded: { where: string; reason: string }[] = [];
const fail = (msg: string): never => { throw new Error(`build-vstep: ${msg}`); };
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0);
const KEYS = ['A', 'B', 'C', 'D'] as const;

/* ------------------------------------------------------------------ answer-key balancing
 * The authored order of options is not what ships: so that no letter dominates (and a learner cannot guess from position),
 * every mock gets a deterministic, balanced A–D key sequence. The correct option moves to its target letter, the three
 * distractors keep their relative order, and every standalone option letter in the Vietnamese notes (outside “quotes”) is remapped.
 * The build fails if an explanation no longer starts with "Đáp án <new key>". */
function mulberry(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seedOf = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 17);
function targetKeys(n: number, seed: string): ('A' | 'B' | 'C' | 'D')[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const rnd = mulberry(seedOf(seed) + attempt);
    const pool = Array.from({ length: n }, (_, i) => KEYS[i % 4]!);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
    if (!pool.some((k, i) => i >= 2 && pool[i - 1] === k && pool[i - 2] === k)) return pool;
  }
  fail(`cannot balance keys for ${seed}`);
  return [];
}
function remapLetters(text: string, map: Record<string, string>): string {
  return text.split(/(“[^”]*”)/).map((seg) => (seg.startsWith('“') ? seg : seg.replace(/(?<![\p{L}\p{N}])([A-D])(?![\p{L}\p{N}])/gu, (_m, l: string) => map[l] ?? l))).join('');
}
function shuffleMcqs(mcqs: MCQ[], seed: string): MCQ[] {
  const targets = targetKeys(mcqs.length, seed);
  return mcqs.map((m, i) => {
    const to = targets[i]!;
    const from = m.a;
    const correctText = m.o[KEYS.indexOf(from)]!;
    const others = m.o.filter((_, k) => k !== KEYS.indexOf(from));
    const o: string[] = [];
    let oi = 0;
    KEYS.forEach((k) => { o.push(k === to ? correctText : others[oi++]!); });
    // letter map: old position -> new position
    const map: Record<string, string> = {};
    m.o.forEach((text, k) => { map[KEYS[k]!] = KEYS[o.indexOf(text)]!; });
    const vi = remapLetters(m.vi, map);
    const trap = m.trap ? remapLetters(m.trap, map) : undefined;
    if (!vi.startsWith(`Đáp án ${to}`)) fail(`${seed} #${i + 1}: explanation does not start with "Đáp án ${to}" after remapping: ${vi.slice(0, 40)}`);
    return { ...m, o: o as MCQ['o'], a: to, vi, ...(trap ? { trap } : {}) };
  });
}

function question(m: MCQ, id: string, number: number, where: string): Any {
  if (new Set(m.o).size !== 4) fail(`${where}: options are not 4 distinct strings`);
  if (m.vi.length < 60) fail(`${where}: Vietnamese explanation too short`);
  return {
    id, number, qtype: m.t, format: 'choice', prompt: m.q,
    options: KEYS.map((key, i) => ({ key, text: m.o[i]! })),
    accepted: [m.a], evidence: m.ev,
    ...(m.trap ? { trap: m.trap } : {}),
    vi: { explanation: m.vi, ...(m.trap ? { trap: m.trap } : {}), provenance: 'ai_assisted' },
    quality: 'reviewed',
  };
}

/* ------------------------------------------------------------------ listening */
const NARRATOR = { id: 'narrator', name: 'Narrator', role: 'narrator', accent: 'uk' };
const transcriptHash = (lines: { speaker: string; text: string }[]) =>
  createHash('sha256').update('[' + lines.map((l) => `[${JSON.stringify(l.speaker)}, ${JSON.stringify(l.text)}]`).join(', ') + ']', 'utf8').digest('hex');

const AUDIO_MF = join(OUT, 'audio/vstep/manifest.json');
const audioMf: Any = existsSync(AUDIO_MF) ? JSON.parse(readFileSync(AUDIO_MF, 'utf8')) : null;
let audioParts = 0;
function attachAudio(part: Any) {
  const e = audioMf?.parts?.[part.id];
  if (!e) return;
  if (!existsSync(join(OUT, e.file))) { warnings.push(`audio: ${part.id} listed in manifest but ${e.file} is missing; browser speech kept`); return; }
  if (e.transcriptSha256 !== transcriptHash(part.lines)) { warnings.push(`audio: ${part.id} was rendered from a different transcript (stale); browser speech kept`); return; }
  if (e.lineTimes.length !== part.lines.length) { warnings.push(`audio: ${part.id} timestamp count differs from transcript lines; browser speech kept`); return; }
  part.audio = { kind: 'file', src: e.file, durationSec: Math.round(e.durationSec), engine: 'kokoro', lineTimes: e.lineTimes, ...(e.holds?.length ? { holds: e.holds } : {}), bytes: e.bytes };
  audioParts++;
}

function cue(lines: { text: string }[], ev: string, where: string): number {
  const i = lines.findIndex((l) => l.text.includes(ev));
  if (i < 0) fail(`${where}: evidence not found in transcript: "${ev}"`);
  return i;
}

function listeningPart(id: string, part: 1 | 2 | 3, title: string, scenario: string, speakers: Any[], lines: Any[], mcqs: { m: MCQ; first: number }[], extra: Any = {}): Any {
  const qs = mcqs.map(({ m, first }, i) => ({ ...question(m, `${id}-${first + i}`, first + i, id), cueLine: cue(lines, m.ev, `${id} Q${first + i}`) }));
  const p: Any = {
    id, part, title, scenario, ...extra,
    audio: { kind: 'speech' }, speakers: [NARRATOR, ...speakers], lines,
    groups: [{ id: `${id}-g1`, qtype: 'multiple_choice', instructions: 'Choose the correct answer A, B, C or D.', questions: qs }],
    source: SOURCE('scripts/content/vstep/listening-*.ts'),
  };
  attachAudio(p);
  return p;
}

const mk = (speaker: string, text: string, pauseMs: number) => ({ speaker, text, pauseMs });
function convLines(c: ConvSrc): Any[] {
  const out: Any[] = [mk('narrator', c.intro, 20000), mk('narrator', 'Now listen to the recording.', 800)];
  c.lines.forEach(([s, t]: Line, i: number) => out.push(mk(s, t, i === c.lines.length - 1 ? 600 : 450)));
  return out;
}

function part1Lines(clips: { lines: Line[] }[], count: string): Any[] {
  const l1: Any[] = [mk('narrator', `Part one. You will hear ${count} short recordings. After each recording, choose the correct answer A, B, C or D. You will hear each recording only once.`, 2500)];
  clips.forEach((clip, i) => {
    l1.push(mk('narrator', `Question ${i + 1}.`, 7000));
    clip.lines.forEach(([s, t], j) => l1.push(mk(s, t, j === clip.lines.length - 1 ? 2500 : 450)));
  });
  return l1;
}

/** Short diagnostic: one Part-1-style part with five clips (not a mock). */
function buildListeningDx(source: { id: string; title: string; p1: ListeningTestSrc['p1'] }): { parts: Any[]; test: Any } {
  const src = balanceListening(source, source.id);
  if (src.p1.clips.length !== 5) fail(`${src.id} diagnostic needs 5 clips`);
  const part = listeningPart(`${src.id}_p1`, 1, 'Part 1 · 5 đoạn nghe ngắn', 'Năm đoạn ngắn độc lập để kiểm tra đầu vào.', src.p1.speakers, part1Lines(src.p1.clips, 'five'),
    src.p1.clips.map((c) => ({ m: c.q, first: 1 })), { sharedVoices: true });
  return { parts: [part], test: { id: src.id, title: src.title, partIds: [part.id], questionCount: 5, audioKind: part.audio.kind } };
}

function balanceListening<T extends { p1: { clips: { q: MCQ }[] }; p2?: { qs: MCQ[] }[]; p3?: { qs: MCQ[] }[] }>(src: T, id: string): T {
  const flat: MCQ[] = [...src.p1.clips.map((c) => c.q), ...(src.p2 ?? []).flatMap((c) => c.qs), ...(src.p3 ?? []).flatMap((c) => c.qs)];
  const out = shuffleMcqs(flat, id);
  let k = 0;
  return {
    ...src,
    p1: { ...src.p1, clips: src.p1.clips.map((c) => ({ ...c, q: out[k++]! })) },
    ...(src.p2 ? { p2: src.p2.map((c) => ({ ...c, qs: c.qs.map(() => out[k++]!) })) } : {}),
    ...(src.p3 ? { p3: src.p3.map((c) => ({ ...c, qs: c.qs.map(() => out[k++]!) })) } : {}),
  };
}

function buildListening(source: ListeningTestSrc): { parts: Any[]; test: Any } {
  const src = balanceListening(source, source.id);
  const parts: Any[] = [];
  // Part 1: eight short clips, one question each
  const l1 = part1Lines(src.p1.clips, 'eight');
  if (src.p1.clips.length !== 8) fail(`${src.id} Part 1 needs 8 clips`);
  parts.push(listeningPart(`${src.id}_p1`, 1, 'Part 1 · 8 đoạn nghe ngắn (thông báo, tin nhắn, hội thoại ngắn)', 'Tám đoạn ngắn độc lập, mỗi đoạn một câu hỏi.', src.p1.speakers, l1,
    src.p1.clips.map((c) => ({ m: c.q, first: 1 })), { sharedVoices: true }));
  let n = 9;
  const letters = ['a', 'b', 'c'];
  src.p2.forEach((c, i) => {
    if (c.qs.length !== 4) fail(`${src.id} Part 2 conversation ${i + 1} needs 4 questions`);
    parts.push(listeningPart(`${src.id}_p2${letters[i]}`, 2, `Part 2 · ${c.title}`, c.scenario, c.speakers, convLines(c), c.qs.map((m) => ({ m, first: n })))); n += 4;
  });
  src.p3.forEach((c, i) => {
    if (c.qs.length !== 5) fail(`${src.id} Part 3 talk ${i + 1} needs 5 questions`);
    parts.push(listeningPart(`${src.id}_p3${letters[i]}`, 3, `Part 3 · ${c.title}`, c.scenario, c.speakers, convLines(c), c.qs.map((m) => ({ m, first: n })))); n += 5;
  });
  if (n !== 36) fail(`${src.id} has ${n - 1} questions, expected 35`);
  const kinds = new Set(parts.map((p) => p.audio.kind));
  const test = { id: src.id, title: src.title, partIds: parts.map((p) => p.id), questionCount: 35, audioKind: kinds.size === 1 ? [...kinds][0] : 'mixed' };
  return { parts, test };
}

/* ------------------------------------------------------------------ reading */
function buildReading(source: ReadingTestSrc, diagnostic = false): { passages: Any[]; test: Any } {
  const bal = shuffleMcqs(source.passages.flatMap((p) => p.qs), source.id);
  let at = 0;
  const src: ReadingTestSrc = { ...source, passages: source.passages.map((p) => ({ ...p, qs: p.qs.map((q) => ({ ...q, ...bal[at++]! })) })) };
  let n = 1;
  const passages = src.passages.map((p, pi) => {
    const text = p.paras.join('\n\n');
    const qs = p.qs.map((m, i) => {
      const where = `${p.id} Q${i + 1}`;
      const para = p.paras[m.p - 1] ?? fail(`${where}: paragraph ${m.p} does not exist`);
      if (!para.includes(m.ev)) fail(`${where}: evidence not found in paragraph ${m.p}: "${m.ev}"`);
      return { ...question(m, `${p.id}-${i + 1}`, n++, where), anchors: [`p${m.p}`] };
    });
    if (!diagnostic && qs.length !== 10) fail(`${p.id} needs 10 questions, has ${qs.length}`);
    return {
      id: p.id, format: 'vstep', title: p.title, topic: p.topic, difficulty: pi < 2 ? 'easy' : 'medium', bandTarget: 5, wordCount: words(text),
      sections: [{ heading: null, paragraphs: p.paras.map((t, i) => ({ id: `p${i + 1}`, text: t })) }],
      groups: [{ id: `${p.id}-g1`, qtype: 'multiple_choice', instructions: 'Choose the correct answer A, B, C or D.', questions: qs }],
      strategy: 'Đọc câu hỏi trước, gạch từ khóa, tìm đoạn chứa đáp án rồi mới so bốn phương án. Bài đọc nằm ở cột trái, có thể tô sáng từ khóa.',
      source: SOURCE('scripts/content/vstep/reading-*.ts'),
    };
  });
  const total = passages.reduce((a, p) => a + p.groups[0]!.questions.length, 0);
  return { passages, test: { id: src.id, format: 'vstep', title: src.title, passageIds: passages.map((p) => p.id), questionCount: total } };
}

/* ------------------------------------------------------------------ writing */
const T1_TIME = [
  { phase: 'Phân tích đề và lập dàn ý', minutes: 3, does: 'Gạch chân người nhận, mục đích và các ý bắt buộc.' },
  { phase: 'Viết', minutes: 14, does: 'Lời chào, mở đầu, từng ý một đoạn, kết thư.' },
  { phase: 'Kiểm tra', minutes: 3, does: 'Số từ, đủ các ý, chính tả, giọng văn.' },
];
const T2_TIME = [
  { phase: 'Phân tích đề và lập dàn ý', minutes: 5, does: 'Xác định dạng đề, chọn quan điểm, nghĩ 2 lý do + ví dụ.' },
  { phase: 'Viết', minutes: 31, does: 'Mở bài, hai đoạn thân bài, kết bài.' },
  { phase: 'Kiểm tra', minutes: 4, does: 'Số từ, từ nối, lỗi thường gặp.' },
];
const T1_CHECK = ['Có lời chào và kết thư phù hợp người nhận', 'Nêu mục đích ở câu đầu', 'Trả lời đủ các ý trong đề', 'Giọng văn đúng mức trang trọng', 'Khoảng 120 từ (không quá ngắn)'];
const T2_CHECK = ['Trả lời đúng dạng câu hỏi của đề', 'Quan điểm rõ ràng ở mở bài và kết bài', 'Mỗi thân bài có lý do + ví dụ', 'Có từ nối đơn giản (First, In addition, However…)', 'Khoảng 250 từ (không quá ngắn)'];

function buildWriting(w: WritingSrc): Any {
  const wc = words(w.sample);
  if (w.task === 1 && (wc < 100 || wc > 150)) warnings.push(`${w.id}: sample has ${wc} words (target ~120)`);
  if (w.task === 2 && (wc < 220 || wc > 290)) warnings.push(`${w.id}: sample has ${wc} words (target ~250)`);
  return {
    id: w.id, task: w.task === 1 ? 'vstep_task1' : 'vstep_task2', genre: w.genre, topic: w.topic, difficulty: w.difficulty, prompt: w.prompt,
    ...(w.bullets ? { letterBullets: w.bullets } : {}),
    vi: { ...(w.task === 1 ? { register: w.genre } : {}), ...w.vi },
    timePlan: w.task === 1 ? T1_TIME : T2_TIME, checklist: w.task === 1 ? T1_CHECK : T2_CHECK,
    errors: w.errors ?? [], collocations: w.collocations,
    models: [{ bandTarget: 5.5, label: 'Bài mẫu mức B1 (tham khảo, không phải bài đã được chấm)', wordCount: wc, text: w.sample, limits: [] }],
    source: SOURCE('scripts/content/vstep/writing-*.ts'),
  };
}

function buildSpeaking(s: SpeakingSrc): Any {
  const q1 = s.part1.reduce((n, p) => n + p.items.length, 0);
  if (s.part1.length !== 2 || q1 < 3 || q1 > 6) fail(`${s.id}: Part 1 needs 2 topics and 3–6 questions in total, has ${s.part1.length} topics / ${q1} questions`);
  return { id: s.id, title: s.title, topic: s.topic, part1: s.part1, part2: s.part2, part3: s.part3, source: SOURCE('scripts/content/vstep/speaking-*.ts') };
}

/* ------------------------------------------------------------------ run */
function check<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { issues: unknown[] } } }, v: unknown, where: string): void {
  const r = schema.safeParse(v);
  if (!r.success) fail(`${where} failed schema validation: ${JSON.stringify(r.error?.issues.slice(0, 3))}`);
}
const write = (name: string, data: unknown) => { mkdirSync(join(OUT, 'data'), { recursive: true }); writeFileSync(join(OUT, 'data', name), JSON.stringify(data) + '\n', 'utf8'); };

const listening = LISTENING_TESTS.map(buildListening);
const dxL = DIAGNOSTIC.listening ? buildListeningDx(DIAGNOSTIC.listening) : null;
const lParts = [...listening.flatMap((l) => l.parts), ...(dxL ? dxL.parts : [])];
const lTests = [...listening.map((l) => l.test), ...(dxL ? [dxL.test] : [])];
lParts.forEach((p) => check(ListeningPart, p, p.id));
lTests.forEach((t) => check(ListeningTest, t, t.id));

const reading = READING_TESTS.map((t) => buildReading(t));
const dxR = DIAGNOSTIC.reading ? buildReading(DIAGNOSTIC.reading, true) : null;
const rPassages = [...reading.flatMap((r) => r.passages), ...(dxR ? dxR.passages : [])];
const rTests = [...reading.map((r) => r.test), ...(dxR ? [dxR.test] : [])];
rPassages.forEach((p) => check(ReadingPassage, p, p.id));
rTests.forEach((t) => check(ReadingTest, t, t.id));

const writing = [...WRITING, ...(DIAGNOSTIC.writing ? [DIAGNOSTIC.writing] : [])].map(buildWriting);
writing.forEach((w) => check(WritingPrompt, w, w.id));
const speaking = SPEAKING.map(buildSpeaking);
speaking.forEach((s) => check(VstepSpeakingSet, s, s.id));

const ids = [...lParts.map((p) => p.id), ...rPassages.map((p) => p.id), ...writing.map((w) => w.id), ...speaking.map((s) => s.id)];
if (new Set(ids).size !== ids.length) fail('duplicate ids');
const qCount = (parts: Any[]) => parts.reduce((n, p) => n + p.groups.reduce((m: number, g: Any) => m + g.questions.length, 0), 0);

write('vstep-listening.json', { parts: lParts, tests: lTests });
write('vstep-reading.json', { passages: rPassages, tests: rTests });
write('vstep-writing.json', writing);
write('vstep-speaking.json', speaking);

const isDx = (id: string) => id.includes('_dx');
const readJson = (f: string): Any => JSON.parse(readFileSync(join(OUT, 'data', f), 'utf8'));
const vocab: Any[] = readJson('vocab.json');
const grammar: Any[] = readJson('grammar.json');
const manifest = {
  schemaVersion: DATA_SCHEMA_VERSION,
  builtAt: new Date().toISOString(),
  sources: [{ id: 'vstep-original', repo: 'scripts/content/vstep (this repository)', commit: 'n/a', license: 'original-CC0-1.0' }],
  counts: {
    listeningMocks: listening.length, listeningParts: lParts.filter((p) => !isDx(p.id)).length, listeningQuestions: qCount(lParts.filter((p) => !isDx(p.id))), listeningPartsWithAudio: audioParts, listeningDiagnosticQuestions: qCount(lParts.filter((p) => isDx(p.id))),
    readingMocks: reading.length, readingPassages: rPassages.filter((p) => !isDx(p.id)).length, readingQuestions: qCount(rPassages.filter((p) => !isDx(p.id))), readingDiagnosticQuestions: qCount(rPassages.filter((p) => isDx(p.id))),
    writingTask1: writing.filter((w) => w.task === 'vstep_task1' && !isDx(w.id)).length, writingTask2: writing.filter((w) => w.task === 'vstep_task2').length,
    speakingSets: speaking.length,
    vocabEntries: vocab.length, grammarPoints: grammar.length, grammarItems: grammar.reduce((n: number, g: Any) => n + g.items.length, 0),
  },
  excluded, warnings,
};
check(Manifest, manifest, 'manifest');
write('vstep-manifest.json', manifest);
console.log(JSON.stringify(manifest.counts), warnings.length ? `\nWARNINGS:\n- ${warnings.join('\n- ')}` : '');
