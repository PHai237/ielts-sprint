/**
 * Import, normalise and validate open-licensed IELTS-format practice material.
 *
 *   npx tsx scripts/import-data.ts --bandready <path-to-ielts-prep> --aidataset <path-to-ielts-ai-dataset>
 *
 * Sources (pinned commits are recorded in public/data/manifest.json and docs/DATA_SOURCES.md):
 *   - Luxshan2000/ielts-prep, content/core-en (CC0-1.0, "BandReady")
 *   - LuchoBazz/ielts-ai-dataset (CC-BY-4.0)
 *
 * Every row is validated with the zod schemas in src/lib/schema.ts. Rows that fail a check are
 * excluded and listed in manifest.excluded — nothing is silently "fixed".
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import {
  DATA_SCHEMA_VERSION, GrammarPoint, ListeningPart, ListeningTest, Manifest, ReadingPassage, ReadingTest,
  SpeakingSet, VocabEntry, WritingPrompt, type ChartSpecT, type GrammarItem, type Layout, type Option,
  type Question, type QuestionGroup, type SourceRef,
} from '../src/lib/schema';
import { normaliseAnswer, countWords, withinWordLimit } from '../src/lib/scoring';
import { GRAMMAR_VI } from './content/grammar-vi';
import { TOPIC_VI, VOCAB_VI } from './content/vocab-vi';
import { ANSWER_FIXES, TRANSCRIPT_FIXES, WRITING_MODEL_FIXES, GRAMMAR_PROMPT_FIXES } from './content/answer-fixes';
import { loadViOverlays } from './content/vi-loader';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

const args = process.argv.slice(2);
const arg = (name: string): string => {
  const i = args.indexOf(`--${name}`);
  if (i < 0 || !args[i + 1]) throw new Error(`missing --${name} <path>`);
  return resolve(args[i + 1]!);
};
const B_ROOT = arg('bandready');
const A_ROOT = arg('aidataset');
const OUT = resolve(args.includes('--out') ? arg('out') : 'public');
const SKIP_AUDIO = args.includes('--skip-audio');

const gitCommit = (dir: string) => execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD']).toString().trim();
const B_COMMIT = gitCommit(B_ROOT);
const A_COMMIT = gitCommit(A_ROOT);

const excluded: { where: string; reason: string }[] = [];
const warnings: string[] = [];
const exclude = (where: string, reason: string) => excluded.push({ where, reason });

const B_DATA = join(B_ROOT, 'content/core-en/data');
const jsonl = (f: string): Any[] => readFileSync(join(B_DATA, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const bSrc = (path: string, note?: string): SourceRef => ({ id: 'bandready', license: 'CC0-1.0', commit: B_COMMIT, path, ...(note ? { note } : {}) });
const aSrc = (path: string, note?: string): SourceRef => ({ id: 'ielts-ai-dataset', license: 'CC-BY-4.0', commit: A_COMMIT, path, ...(note ? { note } : {}) });

const norm = (s: string) => normaliseAnswer(s);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const NUMBER_WORDS = /\b(oh|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|double|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|twentieth|thirtieth)\b|\d/i;
/**
 * Answers containing digits are usually spoken as words ("oh one four seven two, double three…").
 * Such an answer counts as verified when the text around the cue contains a spoken number AND every
 * non-numeric word of the answer appears there too.
 */
function verifiedNumeric(answer: string, context: string): boolean {
  if (!/\d/.test(answer) || !NUMBER_WORDS.test(context)) return false;
  const words = norm(answer).split(' ').filter((w) => !/\d/.test(w) && !/^\d*(st|nd|rd|th)$/.test(w));
  return words.every((w) => contains(context, w));
}
const contains = (haystack: string, needle: string) => ` ${norm(haystack)} `.includes(` ${norm(needle)} `) || norm(haystack).includes(norm(needle));

function writeJson(rel: string, data: unknown) {
  const p = join(OUT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(data));
}

/* ------------------------------------------------------------------ sidecar overlays (Vietnamese explanations, audit labels, answer fixes) */
const VI = loadViOverlays();
for (const e of VI.errors) warnings.push(`vi-sidecar: ${e}`);
const usedOverlay = new Set<string>();
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** British number words for 0-999 (all accepted spellings), e.g. 120 -> "one hundred and twenty" / "one hundred twenty". */
function numberWords(n: number): string[] {
  const below100 = (x: number) => (x < 20 ? ONES[x]! : `${TENS[Math.floor(x / 10)]}${x % 10 ? `-${ONES[x % 10]}` : ''}`);
  if (n < 100) return [below100(n)];
  const h = `${ONES[Math.floor(n / 100)]} hundred`;
  return n % 100 === 0 ? [h] : [`${h} and ${below100(n % 100)}`, `${h} ${below100(n % 100)}`];
}
const WORD_TO_NUM = new Map<string, number>();
for (let n = 0; n < 100; n++) WORD_TO_NUM.set(numberWords(n)[0]!, n);
/** "forty-five minutes" -> "45 minutes" when the answer STARTS with a cardinal number word. */
function digitsVariant(a: string): string | null {
  const t = a.split(' ');
  const n = WORD_TO_NUM.get(t[0]!.toLowerCase());
  // A compound ordinal or spoken clock is not a cardinal followed by a unit.
  // In particular, never turn twenty-second into 20-second or nine thirty into 9 thirty.
  return n === undefined || (t.length > 1 && !/^(minutes?|hours?|days?|weeks?|months?|years?|pounds?|dollars?|metres?|meters?|kilometres?|kilometers?|percent)$/i.test(t[1]!)) ? null : [String(n), ...t.slice(1)].join(' ');
}
const ORDINALS: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
const WEEKDAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(s?)$/i;
const UNIT = /^(year|week|day|hour|month|minute|second)s?$/i;
/** Extra spellings of the SAME answer: digit/word forms, ordinals, clock separators, weekday singular/plural. Never fuzzy. */
function formVariants(a: string): string[] {
  const out: string[] = [];
  const dv = digitsVariant(a);
  if (dv) out.push(dv);
  const lower = a.toLowerCase();
  if (ORDINALS[lower]) out.push(ord(ORDINALS[lower]!));
  const hy = lower.match(/^([a-z]+)-([a-z]+)$/);
  if (hy && WORD_TO_NUM.has(hy[1]!) && UNIT.test(hy[2]!) && !ORDINALS[hy[2]!]) out.push(`${WORD_TO_NUM.get(hy[1]!)}-${hy[2]}`);
  const clock = a.match(/^(\d{1,2})[.:](\d{2})$/);
  if (clock) { const h = String(Number(clock[1])); for (const sep of ['.', ':']) { out.push(`${h}${sep}${clock[2]}`); if (Number(clock[1]) < 10) out.push(`0${h}${sep}${clock[2]}`); } }
  const wd = lower.match(WEEKDAY);
  if (wd) out.push(wd[2] ? wd[1]! : `${wd[1]}s`);
  if (/^\d{1,3}$/.test(a)) out.push(...numberWords(Number(a)));
  return out;
}
let numberVariantsAdded = 0;
/** A bare integer key also accepts its spelled-out form (IELTS accepts numerals or words); never fuzzy. */
function withNumberWords(q: Question): void {
  if (q.format !== 'text') return;
  const extra: string[] = [];
  for (const a of q.accepted) {
    for (const v of formVariants(a)) {
      if (!q.accepted.some((x) => norm(x) === norm(v)) && !extra.some((x) => norm(x) === norm(v)) && withinWordLimit(v, q.wordLimit)) extra.push(v);
    }
  }
  if (extra.length) { q.accepted = [...q.accepted, ...extra]; numberVariantsAdded += extra.length; }
}
/**
 * Merges scripts/content/vi/** and scripts/content/answer-fixes.ts into the freshly built question groups.
 * Questions labelled `excluded` are dropped from the dataset and listed in the manifest with the audit note.
 */
function applyOverlay(groups: QuestionGroup[], where: string): QuestionGroup[] {
  const out: QuestionGroup[] = [];
  for (const g of groups) {
    const qs: Question[] = [];
    for (const q of g.questions) {
      const fix = ANSWER_FIXES[q.id];
      const o = VI.overlays.get(q.id);
      if (o) usedOverlay.add(q.id);
      withNumberWords(q);
      if (fix) {
        usedOverlay.add(`fix:${q.id}`);
        if (fix.accepted) q.accepted = fix.accepted;
        if (fix.prompt) q.prompt = fix.prompt;
        q.quality = 'corrected';
        q.qualityNote = `${fix.reason} Evidence: ${fix.evidence}`;
      }
      if (o?.quality && !fix) { q.quality = o.quality; if (o.qualityNote) q.qualityNote = o.qualityNote; }
      if (o?.vi) q.vi = o.vi;
      if (q.quality === 'excluded') { exclude(`${where}#${q.id}`, `semantic audit: ${q.qualityNote ?? 'excluded'}`); continue; }
      qs.push(q);
    }
    if (qs.length) out.push({ ...g, questions: qs });
  }
  return out;
}

function check<T>(schema: z.ZodType<T>, row: unknown, where: string): T | null {
  const r = schema.safeParse(row);
  if (!r.success) {
    exclude(where, `schema: ${r.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`);
    return null;
  }
  return r.data;
}

/* ------------------------------------------------------------------ reading (BandReady) */
const CHOICE_TYPES = new Set(['multiple_choice', 'matching_headings', 'matching_information', 'matching_features', 'matching_sentence_endings', 'summary_completion_bank']);
const TEXT_TYPES = new Set(['sentence_completion', 'short_answer', 'note_completion', 'table_completion', 'summary_completion', 'flow_chart_completion', 'diagram_labelling']);
const TFNG: Option[] = ['TRUE', 'FALSE', 'NOT GIVEN'].map((k) => ({ key: k, text: k }));
const YNNG: Option[] = ['YES', 'NO', 'NOT GIVEN'].map((k) => ({ key: k, text: k }));
const gapToken = (s: string) => s.replace(/\{\{gap\}\}/g, '______');
const layoutGap = (s: string) => s.replace(/\{\{(\d+)\}\}/g, '($1) ______');

const copiedMedia = new Set<string>();
function copyBMedia(rel: string): string {
  const from = join(B_ROOT, 'content/core-en', rel);
  if (!existsSync(from)) throw new Error(`media missing: ${rel}`);
  const to = join(OUT, 'media/bandready', rel.replace(/^media\//, ''));
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  copiedMedia.add(rel);
  return `media/bandready/${rel.replace(/^media\//, '')}`;
}

function readingLayout(g: Any): Layout | undefined {
  const l = g.layout;
  if (!l) return undefined;
  if (l.kind === 'table') return { kind: 'table', title: l.title ?? null, columns: l.columns, rows: l.rows.map((r: string[]) => r.map(layoutGap)) };
  if (l.kind === 'note') return { kind: 'note', title: l.title ?? null, lines: l.lines.map(layoutGap) };
  if (l.kind === 'flow_chart') return { kind: 'flow_chart', title: l.title ?? null, steps: l.steps.map(layoutGap) };
  if (l.kind === 'diagram') return { kind: 'diagram', title: l.title ?? null, image: copyBMedia(l.image), alt: l.alt };
  warnings.push(`unknown reading layout kind ${l.kind}`);
  return undefined;
}

const passages: ReadingPassage[] = [];
const seenPrompts = new Map<string, string>();
for (const row of jsonl('reading_passages.jsonl')) {
  const pj = row.passage_json;
  // Production review: narrow ambiguous stems without changing the source answer keys.
  if (row.id === 'rp_gt_01_s1') {
    for (const g of pj.question_groups) for (const q of g.questions) {
      if (q.number === 1) {
        q.prompt = 'a course that explicitly states there is no concessionary rate';
        q.explanation = 'Only Upholstery Basics explicitly says that no concessionary rate is available. The choir also has one stated price, so the original broader question was ambiguous.';
      }
      if (q.number === 9) q.prompt = 'What is allowed in a study room instead of hot drinks?';
    }
  }
  const where = `reading:${row.id}`;
  const fullText = pj.texts.flatMap((t: Any) => t.paragraphs.map((p: Any) => p.text)).join('\n');
  const paragraphIds = new Set<string>(pj.texts.flatMap((t: Any) => t.paragraphs.map((p: Any) => p.id)));
  const groups: QuestionGroup[] = [];
  for (const g of pj.question_groups) {
    const qs: Question[] = [];
    for (const q of g.questions) {
      const qWhere = `${where}#q${q.number}`;
      let accepted: string[] = q.answers.map((a: Any) => String(a.value));
      let format: 'choice' | 'text';
      let options: Option[] | undefined;
      if (g.type === 'true_false_not_given') { format = 'choice'; options = TFNG; }
      else if (g.type === 'yes_no_not_given') { format = 'choice'; options = YNNG; }
      else if (CHOICE_TYPES.has(g.type)) { format = 'choice'; options = (q.options ?? g.options) as Option[]; }
      else if (TEXT_TYPES.has(g.type)) { format = 'text'; }
      else { exclude(qWhere, `unsupported type ${g.type}`); continue; }

      if (!accepted.length || accepted.some((a) => !a.trim())) { exclude(qWhere, 'empty answer key'); continue; }
      if (format === 'choice') {
        const keys = new Set((options ?? []).map((o) => o.key));
        if (!options?.length) { exclude(qWhere, 'choice question without options'); continue; }
        if (!accepted.every((a) => keys.has(a))) { exclude(qWhere, `answer ${accepted.join('/')} not among options`); continue; }
      }
      const wl = g.word_limit ? { maxWords: g.word_limit.max_words, numbersAllowed: !!g.word_limit.numbers_allowed } : undefined;
      if (format === 'text') {
        accepted = accepted.filter((a) => withinWordLimit(a, wl));
        if (!accepted.length) { exclude(qWhere, `answer longer than word limit ${wl?.maxWords}`); continue; }
        if (!accepted.some((a) => contains(fullText, a))) {
          // completion answers must be words from the passage
          exclude(qWhere, `answer "${accepted[0]}" not found in passage text`);
          continue;
        }
      }
      if (q.anchor_paragraphs?.some((p: string) => !paragraphIds.has(p))) warnings.push(`${qWhere}: anchor paragraph not in passage`);
      if (q.evidence_quote && !contains(fullText, q.evidence_quote.replace(/\.\.\.|…/g, ' ').split(/\s{2,}/)[0] ?? '')) {
        warnings.push(`${qWhere}: evidence quote not verbatim in passage`);
      }
      const key = `${row.format}|${norm(q.prompt)}`;
      if (seenPrompts.has(key) && g.type !== 'matching_headings') { exclude(qWhere, `duplicate prompt of ${seenPrompts.get(key)}`); continue; }
      seenPrompts.set(key, qWhere);
      const distractors = (q.teaching?.distractors ?? [])
        .filter((d: Any) => d.key && d.why_wrong)
        .map((d: Any) => ({ key: String(d.key), whyWrong: String(d.why_wrong) }));
      qs.push({
        id: `${row.id}-${q.number}`, number: q.number, qtype: g.type, format,
        prompt: gapToken(q.prompt), ...(options ? { options } : {}), accepted,
        ...(wl ? { wordLimit: wl } : {}),
        ...(q.explanation ? { explanation: q.explanation } : {}),
        ...(q.evidence_quote ? { evidence: q.evidence_quote } : {}),
        ...(q.anchor_paragraphs?.length ? { anchors: q.anchor_paragraphs } : {}),
        ...(q.trap_note ? { trap: q.trap_note } : {}),
        ...(distractors.length ? { distractors } : {}),
        ...(typeof q.band_target === 'number' ? { bandTarget: q.band_target } : {}),
      });
    }
    if (!qs.length) continue;
    const layout = readingLayout(g);
    groups.push({ id: `${row.id}-${g.id}`, qtype: g.type, instructions: g.instructions_extra ?? '', ...(layout ? { layout } : {}), questions: qs });
  }
  const passage = check(ReadingPassage, {
    id: row.id, format: row.format, title: row.title, topic: cap(String(pj.topic ?? row.topic_id).replace(/^topic_/, '').replace(/_/g, ' ')),
    difficulty: pj.difficulty, bandTarget: row.band_target, wordCount: row.word_count,
    sections: pj.texts.map((t: Any) => ({ heading: t.heading ?? null, paragraphs: t.paragraphs.map((p: Any) => ({ id: p.id, text: p.text })) })),
    groups: applyOverlay(groups, where), strategy: pj.question_groups[0]?.teaching?.strategy,
    source: bSrc('content/core-en/data/reading_passages.jsonl', row.id === 'rp_gt_01_s1' ? 'Production review: clarified question 1 (explicit concession policy) and question 9 (permitted item, not drink type).' : undefined),
  }, where);
  if (passage) passages.push(passage);
}
const passageById = new Map(passages.map((p) => [p.id, p]));
const readingTests: ReadingTest[] = [];
for (const t of jsonl('reading_tests.jsonl')) {
  const ids = [t.p1_id, t.p2_id, t.p3_id];
  const missing = ids.filter((id) => !passageById.has(id));
  if (missing.length) { exclude(`reading-test:${t.id}`, `missing passages ${missing.join(',')}`); continue; }
  const count = ids.reduce((n, id) => n + passageById.get(id)!.groups.reduce((m, g) => m + g.questions.length, 0), 0);
  const rt = check(ReadingTest, { id: t.id, format: t.format, title: t.title, passageIds: ids, questionCount: count }, `reading-test:${t.id}`);
  if (rt) {
    if (count !== 40) warnings.push(`reading-test:${t.id} has ${count} valid questions (not 40)`);
    readingTests.push(rt);
  }
}

/* ------------------------------------------------------------------ listening (BandReady, speech) */
const listeningParts: ListeningPart[] = [];
const LISTEN_CHOICE = new Set(['multiple_choice', 'matching']);
const LISTEN_TEXT = new Set(['note_completion', 'form_completion', 'sentence_completion', 'table_completion', 'short_answer', 'map_labelling']);
for (const row of jsonl('listening_scripts.jsonl')) {
  const s = row.script_json;
  if (row.id === 'ls_t1_p2') {
    s.questions.find((q: Any) => q.n === 13).prompt = 'Number of standard parking spaces since the extension (excluding accessible bays): ______';
    for (const line of s.lines) line.text = line.text.replace("nicest two hours of the week", "nicest three hours of the week");
  }
  for (const fx of TRANSCRIPT_FIXES[row.id] ?? []) {
    const ln = s.lines[fx.line];
    if (!ln || !String(ln.text).includes(fx.find)) throw new Error(`transcript fix for ${row.id} line ${fx.line} no longer matches the source`);
    ln.text = String(ln.text).replace(fx.find, fx.replace);
  }
  const where = `listening:${row.id}`;
  const lines = s.lines.map((l: Any) => ({ speaker: l.speaker, text: l.text, ...(l.pause_after_ms ? { pauseMs: l.pause_after_ms } : {}) }));
  const scriptText = lines.map((l: Any) => l.text).join('\n');
  const qByN = new Map<number, Any>(s.questions.map((q: Any) => [q.n, q]));
  const groups: QuestionGroup[] = [];
  for (const g of s.groups) {
    const qs: Question[] = [];
    const raw = g.questions.map((n: number) => qByN.get(n)).filter(Boolean);
    const sharedTable = raw.length > 1 && raw.every((q: Any) => q.prompt === raw[0].prompt) && raw[0].prompt.trim().startsWith('|');
    let layout: Layout | undefined = sharedTable ? { kind: 'markdown', text: raw[0].prompt } : undefined;
    for (const q of raw) {
      const qWhere = `${where}#q${q.n}`;
      let accepted: string[] = (q.answers?.[0] ?? []).map(String);
      if ((q.answers?.length ?? 0) !== 1) { exclude(qWhere, 'multi-slot answers not supported'); continue; }
      if (!accepted.length) { exclude(qWhere, 'empty answer key'); continue; }
      let format: 'choice' | 'text';
      let options: Option[] | undefined;
      if (LISTEN_CHOICE.has(q.type)) {
        format = 'choice';
        options = Object.entries(q.options ?? {}).map(([key, text]) => ({ key, text: String(text) }));
        if (!accepted.every((a) => options!.some((o) => o.key === a))) { exclude(qWhere, 'answer not among options'); continue; }
      } else if (LISTEN_TEXT.has(q.type)) {
        format = 'text';
        const cueCtx = [q.cue_line_index - 1, q.cue_line_index, q.cue_line_index + 1].map((i: number) => lines[i]?.text ?? '').join(' ');
        if (!accepted.some((a) => contains(scriptText, a) || verifiedNumeric(a, cueCtx))) { exclude(qWhere, `answer "${accepted[0]}" not heard in script`); continue; }
      } else { exclude(qWhere, `unsupported type ${q.type}`); continue; }
      if (typeof q.cue_line_index !== 'number' || q.cue_line_index >= lines.length) { exclude(qWhere, 'cue line outside script'); continue; }
      if (q.asset?.src && !layout) layout = { kind: 'image', image: copyBMedia(q.asset.src), alt: q.asset.alt ?? '' };
      const wl = q.word_limit?.words ? { maxWords: q.word_limit.words, numbersAllowed: q.word_limit.numbers !== 0 } : undefined;
      if (format === 'text') {
        accepted = accepted.filter((a) => withinWordLimit(a, wl));
        if (!accepted.length) { exclude(qWhere, 'answer longer than word limit'); continue; }
      }
      qs.push({
        id: `${row.id}-${q.n}`, number: q.n, qtype: q.type, format,
        prompt: sharedTable ? `Question ${q.n}` : q.prompt, ...(options ? { options } : {}), accepted,
        ...(wl ? { wordLimit: wl } : {}), explanation: q.explanation, cueLine: q.cue_line_index,
      });
    }
    if (qs.length) groups.push({ id: `${row.id}-${g.id}`, qtype: g.type, instructions: g.instruction ?? '', ...(layout ? { layout } : {}), questions: qs });
  }
  const part = check(ListeningPart, {
    id: row.id, part: row.part, title: s.title, scenario: s.scenario, bandTarget: s.target_band,
    audio: { kind: 'speech' },
    speakers: s.speakers.map((sp: Any) => ({ id: sp.id, name: sp.name, role: sp.role, accent: sp.accent })),
    lines, groups: applyOverlay(groups, where), source: bSrc('content/core-en/data/listening_scripts.jsonl', `Script only; audio is produced by the browser speech engine.${row.id === 'ls_t1_p2' ? ' Production review: question 13 excludes accessible bays; corrected seven-to-ten interval to three hours.' : ''}`),
  }, where);
  if (part) listeningParts.push(part);
}

/* ------------------------------------------------------------------ listening (ielts-ai-dataset, mp3) */
const WORD_NUM: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4 };
// Manually checked against each transcript; choice letters cannot be located by text search.
const AUDIO_CHOICE_CUES: Record<number, number> = { 11: 1, 12: 2, 13: 3, 14: 4, 15: 4, 21: 2, 22: 5, 23: 8, 24: 10, 25: 12, 26: 15, 27: 16, 28: 17, 29: 19, 30: 20 };
function aWordLimit(instr: string) {
  const m = instr.toUpperCase().match(/(?:NO MORE THAN|WRITE)\s+(ONE|TWO|THREE|FOUR)\s+WORDS?/);
  if (!m) return undefined;
  return { maxWords: WORD_NUM[m[1]!]!, numbersAllowed: /NUMBER/.test(instr.toUpperCase()) };
}
function importAListening(manifestRel: string, slug: string, title: string) {
  const dir = join(A_ROOT, dirname(manifestRel));
  const m = JSON.parse(readFileSync(join(A_ROOT, manifestRel), 'utf8'));
  const partIds: string[] = [];
  for (const sec of m.sections) {
    const where = `listening:${slug}-s${sec.section_number}`;
    const mp3 = join(dir, `section-${sec.section_number}.mp3`);
    if (!existsSync(mp3)) { exclude(where, 'audio file missing in source repo'); continue; }
    const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).toString().trim());
    const lines = String(sec.transcript).split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const mm = l.match(/^([A-Z][A-Za-z .'-]{0,40}):\s*(.*)$/);
      return mm ? { speaker: mm[1]!, text: mm[2]! } : { speaker: 'Narrator', text: l };
    });
    const words = lines.reduce((n, l) => n + countWords(l.text), 0);
    const wpm = words / (duration / 60);
    if (wpm < 80 || wpm > 220) { exclude(where, `transcript/audio mismatch: ${Math.round(wpm)} words per minute`); continue; }
    const transcript = lines.map((l) => l.text).join('\n');
    const groups: QuestionGroup[] = [];
    for (const g of sec.question_groups) {
      const gWhere = `${where}-g${g.group_order}`;
      if (/\bmap\b|\bplan\b/i.test(g.instructions)) { exclude(gWhere, 'map/plan questions: no image in source dataset'); continue; }
      const wl = aWordLimit(g.instructions);
      const qs: Question[] = [];
      for (const q of g.questions) {
        const qWhere = `${gWhere}#q${q.question_order}`;
        if (g.question_type === 'multiple-choice') {
          const options: Option[] = (q.options ?? []).map((o: string) => {
            const mm = o.match(/^([A-Z])[.)]\s*(.*)$/);
            return mm ? { key: mm[1]!, text: mm[2]! } : { key: o.trim(), text: o.trim() };
          });
          if (!options.some((o) => o.key === q.answer)) { exclude(qWhere, 'answer not among options'); continue; }
          const cueLine = slug === 'aid-band8-test1' ? AUDIO_CHOICE_CUES[q.question_order] : undefined;
          qs.push({ id: `${slug}-${q.question_order}`, number: q.question_order, qtype: 'multiple_choice', format: 'choice', prompt: q.text, options, accepted: [q.answer], ...(cueLine !== undefined ? { cueLine } : {}) });
        } else {
          let accepted = [...new Set<string>([q.answer, ...(q.accepted_answers ?? [])].map(String).filter((s) => s.trim()))];
          if (!accepted.length) { exclude(qWhere, 'empty answer key'); continue; }
          if (!accepted.some((a) => contains(transcript, a) || lines.some((l) => verifiedNumeric(a, l.text)))) { exclude(qWhere, `answer "${accepted[0]}" not in transcript`); continue; }
          accepted = accepted.filter((a) => withinWordLimit(a, wl));
          if (!accepted.length) { exclude(qWhere, 'answer longer than word limit'); continue; }
          let cue = lines.findIndex((l) => accepted.some((a) => contains(l.text, a)));
          // "morning" also appears in an earlier weight discussion, not the pickup arrangement.
          if (slug === 'aid-band8-test1' && q.question_order === 8) cue = lines.findIndex((l) => /morning pickup/i.test(l.text));
          if (cue < 0) cue = lines.findIndex((l) => accepted.some((a) => verifiedNumeric(a, l.text)));
          qs.push({
            id: `${slug}-${q.question_order}`, number: q.question_order, qtype: 'sentence_completion', format: 'text',
            prompt: String(q.text).replace(/_{3,}|\*\*/g, '______'), accepted, ...(wl ? { wordLimit: wl } : {}),
            ...(cue >= 0 ? { cueLine: cue } : {}),
          });
        }
      }
      if (qs.length) groups.push({ id: `${slug}-s${sec.section_number}-g${g.group_order}`, qtype: g.question_type, instructions: g.instructions, questions: qs });
    }
    if (!groups.length) continue;
    const audioRel = `audio/ielts-ai-dataset/${slug}/section-${sec.section_number}.mp3`;
    const audioOut = join(OUT, audioRel);
    if (!SKIP_AUDIO || !existsSync(audioOut)) {
      mkdirSync(dirname(audioOut), { recursive: true });
      // re-encode to 64 kbps mono to keep the static site light (documented modification under CC BY 4.0)
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp3, '-ac', '1', '-b:a', '64k', audioOut]);
    }
    const speakers = [...new Set(lines.map((l) => l.speaker))].map((n) => ({ id: n, name: n, role: 'speaker' }));
    const id = `${slug}-s${sec.section_number}`;
    const part = check(ListeningPart, {
      id, part: sec.section_number, title: sec.title, bandTarget: m.difficulty ? Number(m.difficulty) : undefined,
      audio: { kind: 'file', src: audioRel, durationSec: Math.round(duration), engine: 'ielts-ai-dataset' }, speakers, lines, groups: applyOverlay(groups, where),
      source: aSrc(manifestRel, 'AI-generated script with synthetic (TTS) audio; audio re-encoded to 64 kbps mono.'),
    }, where);
    if (part) { listeningParts.push(part); partIds.push(id); }
  }
  return { partIds, title };
}
const aPractice = importAListening('datasets/practice-drills/listening/ielts-listening-band-8.0-test-001/manifest.json', 'aid-band8-test1', 'Listening có audio · Đề nâng cao (band 8)');
const aMock = importAListening('datasets/synthetic-official-mocks/listening/ielts-listening-test-001/manifest.json', 'aid-mock1', 'Listening có audio · Section 1 lẻ');

/* ------------------------------------------------------------------ static MP3 from scripts/audio (Kokoro-82M)
 * public/audio/kokoro/manifest.json is written by scripts/audio/render_listening.py. A part switches from browser
 * speech to the static file only when the file exists AND was rendered from exactly this transcript (hash check),
 * so editing a script can never silently leave stale audio in the app. */
const KOKORO_MF = join(OUT, 'audio/kokoro/manifest.json');
const kokoroMf: Any = existsSync(KOKORO_MF) ? JSON.parse(readFileSync(KOKORO_MF, 'utf8')) : null;
const transcriptHash = (lines: { speaker: string; text: string }[]) =>
  createHash('sha256').update('[' + lines.map((l) => `[${JSON.stringify(l.speaker)}, ${JSON.stringify(l.text)}]`).join(', ') + ']', 'utf8').digest('hex');
let kokoroParts = 0;
if (kokoroMf) {
  for (const part of listeningParts) {
    const e = kokoroMf.parts?.[part.id];
    if (!e || part.audio.kind !== 'speech') continue;
    if (!existsSync(join(OUT, e.file))) { warnings.push(`kokoro audio: ${part.id} listed in manifest but ${e.file} is missing; browser speech kept`); continue; }
    if (e.transcriptSha256 !== transcriptHash(part.lines)) { warnings.push(`kokoro audio: ${part.id} was rendered from a different transcript (stale); browser speech kept`); continue; }
    if (e.lineTimes.length !== part.lines.length) { warnings.push(`kokoro audio: ${part.id} timestamp count differs from transcript lines; browser speech kept`); continue; }
    part.audio = { kind: 'file', src: e.file, durationSec: Math.round(e.durationSec), engine: 'kokoro', lineTimes: e.lineTimes, ...(e.holds?.length ? { holds: e.holds } : {}), bytes: e.bytes };
    kokoroParts++;
  }
}
const audioKindOf = (ids: string[], byId: Map<string, ListeningPart>): 'file' | 'speech' | 'mixed' => {
  const kinds = new Set(ids.map((id) => byId.get(id)!.audio.kind));
  return kinds.size > 1 ? 'mixed' : kinds.has('file') ? 'file' : 'speech';
};

const partById = new Map(listeningParts.map((p) => [p.id, p]));
const qCount = (ids: string[]) => ids.reduce((n, id) => n + (partById.get(id)?.groups.reduce((m, g) => m + g.questions.length, 0) ?? 0), 0);
const listeningTests: ListeningTest[] = [];
for (const t of jsonl('listening_tests.jsonl')) {
  const ids = [t.p1_id, t.p2_id, t.p3_id, t.p4_id];
  const missing = ids.filter((id) => !partById.has(id));
  if (missing.length) { exclude(`listening-test:${t.id}`, `missing parts ${missing.join(',')}`); continue; }
  const n = qCount(ids);
  if (n !== 40) warnings.push(`listening-test:${t.id} has ${n} valid questions (not 40)`);
  const lt = check(ListeningTest, { id: t.id, title: t.title, partIds: ids, questionCount: n, audioKind: audioKindOf(ids, partById) }, `listening-test:${t.id}`);
  if (lt) listeningTests.push(lt);
}
// scripts that belong to no 4-part test are offered as single practice parts
const linked = new Set(listeningTests.flatMap((t) => t.partIds));
for (const p of listeningParts.filter((x) => !(x.audio.kind === 'file' && x.audio.engine === 'ielts-ai-dataset') && !linked.has(x.id)).sort((a, b) => a.part - b.part)) {
  const lt = check(ListeningTest, { id: `single-${p.id}`, title: `Part ${p.part} lẻ · ${p.title}`, partIds: [p.id], questionCount: qCount([p.id]), audioKind: audioKindOf([p.id], partById) }, `listening-test:single-${p.id}`);
  if (lt) listeningTests.push(lt);
}
for (const a of [aPractice, aMock]) {
  if (!a.partIds.length) continue;
  const lt = check(ListeningTest, { id: a.partIds[0]!.replace(/-s\d$/, ''), title: a.title, partIds: a.partIds, questionCount: qCount(a.partIds), audioKind: 'file' }, `listening-test:${a.title}`);
  if (lt) listeningTests.push(lt);
}

/* ------------------------------------------------------------------ writing */
function chart(spec: Any): ChartSpecT | undefined {
  if (!spec) return undefined;
  if (['bar', 'grouped_bar', 'stacked_bar', 'line', 'pie'].includes(spec.kind)) {
    return { kind: spec.kind, title: spec.title, unit: spec.unit, categories: spec.x_axis?.categories ?? [], series: spec.series };
  }
  if (spec.kind === 'table') return { kind: 'table', title: spec.title, unit: spec.unit, rows: spec.rows };
  if (spec.kind === 'process') return { kind: 'process', title: spec.title, steps: spec.steps.map((s: Any) => ({ id: s.id, label: s.label, next: s.next ?? [] })) };
  if (spec.kind === 'map') return { kind: 'map', title: spec.title, snapshots: spec.snapshots };
  if (spec.kind === 'mixed') {
    const panels = (spec.panels ?? []).map(chart).filter(Boolean) as ChartSpecT[];
    return { kind: 'mixed', title: spec.title, panels };
  }
  return undefined;
}
const strList = (xs: Any): string[] => (Array.isArray(xs) ? xs.map((x: Any) => (typeof x === 'string' ? x : x?.phrase ?? x?.text ?? x?.collocation ?? '')).filter(Boolean) : []);
const writing: WritingPrompt[] = [];
for (const row of jsonl('writing_prompts.jsonl')) {
  const t = row.teaching_json ?? {};
  const where = `writing:${row.id}`;
  const c = chart(row.chart_spec);
  if (row.task_type === 'ac_task1' && !c) { exclude(where, 'Task 1 without renderable visual'); continue; }
  const models = (t.model_answers ?? [])
    .filter((m: Any) => typeof m.band_target === 'number' && m.band_target <= 7)
    .map((m: Any) => ({ bandTarget: m.band_target, label: m.label ?? '', wordCount: m.word_count ?? countWords(m.text), text: m.text, limits: (m.what_caps_it ?? []).map((x: Any) => x.point).filter(Boolean) }));
  const minWords = row.task_type === 'task2' ? 250 : 150;
  for (const fix of WRITING_MODEL_FIXES.filter((f) => f.id === row.id)) {
    const model = models.find((m: { bandTarget: number }) => m.bandTarget === fix.band);
    if (!model || !model.text.includes(fix.find)) throw new Error(`Writing correction no longer matches: ${fix.id}`);
    model.text = model.text.replace(fix.find, fix.replace);
    model.wordCount = countWords(model.text);
  }
  for (const m of models) if (countWords(m.text) < minWords) warnings.push(`${where}: model band ${m.bandTarget} has ${countWords(m.text)} words (< ${minWords})`);
  const w = check(WritingPrompt, {
    id: row.id, task: row.task_type, genre: row.genre, topic: cap(row.topic_id?.replace('topic_', '') ?? ''), difficulty: row.difficulty ?? 1,
    prompt: row.prompt_text, ...(c ? { chart: c } : {}), ...(row.letter_bullets ? { letterBullets: row.letter_bullets } : {}),
    teaches: t.teaches, bandMove: t.band_move, examNote: t.exam_note,
    timePlan: (t.time_plan ?? []).map((p: Any) => ({ phase: p.phase, minutes: p.minutes, does: p.does })),
    checklist: strList(t.checklist), errors: (t.error_watchlist ?? []).map((e: Any) => ({ wrong: e.wrong, right: e.right, why: e.why })),
    collocations: strList(t.collocations).slice(0, 12), models,
    source: bSrc('content/core-en/data/writing_prompts.jsonl'),
  }, where);
  if (w) writing.push(w);
}

/* ------------------------------------------------------------------ speaking */
const cards = new Map<string, Any>(jsonl('speaking_cards.jsonl').map((c) => [c.id, c.payload_json]));
const speaking: SpeakingSet[] = [];
for (const set of jsonl('card_sets.jsonl')) {
  const p = set.payload_json;
  const where = `speaking:${set.id}`;
  const p1 = (p.part1_card_ids ?? []).map((id: string) => cards.get(id)).filter(Boolean);
  const p2 = cards.get(p.part2_card_id);
  const p3 = cards.get(p.part3_card_id);
  if (!p1.length || !p2 || !p3) { exclude(where, 'card set references a missing card'); continue; }
  const s = check(SpeakingSet, {
    id: set.id, title: set.title, topic: cap(set.topic_id?.replace('topic_', '') ?? ''),
    part1: p1.map((c: Any) => ({
      topic: c.topic,
      items: c.questions.map((q: string, i: number) => {
        const tq = (c.teaching?.questions ?? []).find((x: Any) => x.q_index === i);
        return { q, ...(tq?.answer_shape ? { shape: tq.answer_shape } : {}), ...(tq?.extend_move ? { extend: tq.extend_move } : {}), ...(tq?.common_error?.wrong ? { error: tq.common_error } : {}) };
      }),
    })),
    part2: {
      topic: p2.cue_card.topic, bullets: p2.cue_card.bullets, followUps: p2.cue_card.rounding_off ?? [],
      trap: p2.teaching?.prep_plan?.trap, notes: (p2.teaching?.prep_plan?.note_grid ?? []).map((n: Any) => n.cell),
      // band 5.0–6.0 sample answers only (the source also has band 7 rungs)
      models: (p2.teaching?.model_answers ?? []).filter((m: Any) => m.band_target <= 6).map((m: Any) => ({ bandTarget: m.band_target, label: m.label ?? '', text: m.transcript, limits: (m.what_caps_it ?? []).map((x: Any) => x.point).filter(Boolean) })),
    },
    part3: (p3.part3_themes ?? []).map((th: Any) => ({ title: th.title, questions: th.questions })),
    source: bSrc('content/core-en/data/card_sets.jsonl + speaking_cards.jsonl'),
  }, where);
  if (s) speaking.push(s);
}

/* ------------------------------------------------------------------ vocabulary */
const vocab: VocabEntry[] = [];
const vocabRows = new Map<string, Any>(jsonl('vocab.jsonl').map((v) => [v.id, v]));
for (const [id, vi] of Object.entries(VOCAB_VI)) {
  const v = vocabRows.get(id);
  if (!v) { warnings.push(`vocab-vi: id ${id} not in source`); continue; }
  const e = v.entry_json;
  const examples = [e.own_context_sentence, ...(e.example_sentences ?? [])].filter(Boolean);
  const entry = check(VocabEntry, {
    id, word: e.headword, pos: e.pos ?? v.pos, topic: TOPIC_VI[v.deck] ?? v.deck, vi, definition: e.definition ?? '',
    ...(e.ipa ? { ipa: e.ipa } : {}), examples, collocations: e.collocations ?? [], cefr: e.cefr_level ?? '',
    source: bSrc('content/core-en/data/vocab.jsonl', 'Vietnamese gloss written for this project (CC0).'),
  }, `vocab:${id}`);
  if (entry) vocab.push(entry);
}

/* ------------------------------------------------------------------ grammar */
const grammarRows = new Map<string, Any>(jsonl('grammar.jsonl').map((g) => [g.id, g]));
const grammar: GrammarPoint[] = [];
for (const [id, vi] of Object.entries(GRAMMAR_VI)) {
  const g = grammarRows.get(id);
  if (!g) { warnings.push(`grammar-vi: id ${id} not in source`); continue; }
  const items: GrammarItem[] = [];
  for (const it of g.point_json.items ?? []) {
    const p = it.payload ?? {};
    const fb = it.feedback ?? {};
    const base = { id: it.id, why: fb.why_key ?? '', ...(fb.feed_forward ? { tip: fb.feed_forward } : {}), ...(p.context ? { context: p.context } : {}) };
    if (!base.why) continue;
    if (it.kind === 'interpret' && Array.isArray(p.options) && typeof p.key === 'number') {
      items.push({ ...base, kind: 'choice', prompt: `${p.sentence}\n${p.question}`, options: p.options.map(String), key: p.key });
    } else if (it.kind === 'choose_form' && Array.isArray(p.options) && typeof p.key === 'number') {
      items.push({ ...base, kind: 'choice', prompt: p.stem, options: p.options.map((o: Any) => String(o.text ?? o)), key: p.key });
    } else if (it.kind === 'gap_fill' && p.blanks === 1 && Array.isArray(it.expected) && it.expected.length) {
      const key = it.expected.map(String).filter((x: string) => x.trim());
      if (!key.length) continue;
      items.push({ ...base, kind: 'gap', prompt: p.stem, key, ...(p.lemma_hints?.length ? { hint: p.lemma_hints.join(', ') } : {}) });
    } else if (it.kind === 'judge' && typeof p.acceptable === 'boolean') {
      items.push({ ...base, kind: 'judge', prompt: p.sentence, options: ['Câu đúng', 'Câu sai'], key: p.acceptable ? 0 : 1 });
    }
  }
  for (const item of items) {
    const fix = GRAMMAR_PROMPT_FIXES[item.id];
    if (fix) { item.prompt = fix.prompt; item.why = fix.why; }
  }
  const point = check(GrammarPoint, {
    id, titleVi: vi.title, ruleVi: vi.rule, title: g.point_json.grammar_name ?? g.title, cefr: g.cefr_level,
    pattern: g.point_json.teach?.form?.pattern, items, source: bSrc('content/core-en/data/grammar.jsonl', 'Vietnamese rule summary written for this project (CC0).'),
  }, `grammar:${id}`);
  if (point) grammar.push(point);
}

/* ------------------------------------------------------------------ write */
const countQ = (groups: QuestionGroup[]) => groups.reduce((n, g) => n + g.questions.length, 0);
const counts = {
  readingPassages: passages.length,
  readingQuestions: passages.reduce((n, p) => n + countQ(p.groups), 0),
  readingQuestionsBandLe65: passages.reduce((n, p) => n + p.groups.reduce((m, g) => m + g.questions.filter((q) => (q.bandTarget ?? p.bandTarget) <= 6.5).length, 0), 0),
  readingTests: readingTests.length,
  readingTestsFull40: readingTests.filter((t) => t.questionCount === 40).length,
  listeningParts: listeningParts.length,
  listeningQuestions: listeningParts.reduce((n, p) => n + countQ(p.groups), 0),
  listeningQuestionsWithAudioFile: listeningParts.filter((p) => p.audio.kind === 'file').reduce((n, p) => n + countQ(p.groups), 0),
  listeningQuestionsWithKokoroAudio: listeningParts.filter((p) => p.audio.kind === 'file' && p.audio.engine === 'kokoro').reduce((n, p) => n + countQ(p.groups), 0),
  listeningPartsWithKokoroAudio: kokoroParts,
  listeningTests: listeningTests.length,
  listeningTestsFull40: listeningTests.filter((t) => t.questionCount === 40).length,
  listeningSingleParts: listeningTests.filter((t) => t.id.startsWith('single-')).length,
  writingPrompts: writing.length,
  writingAcTask1: writing.filter((w) => w.task === 'ac_task1').length,
  writingGtTask1: writing.filter((w) => w.task === 'gt_task1').length,
  writingTask2: writing.filter((w) => w.task === 'task2').length,
  speakingSets: speaking.length,
  speakingQuestions: speaking.reduce((n, s) => n + s.part1.reduce((m, c) => m + c.items.length, 0) + 1 + s.part3.reduce((m, t) => m + t.questions.length, 0), 0),
  vocabEntries: vocab.length,
  grammarPoints: grammar.length,
  grammarItems: grammar.reduce((n, g) => n + g.items.length, 0),
};
for (const id of VI.overlays.keys()) if (!usedOverlay.has(id)) warnings.push(`vi-sidecar: id ${id} matches no question in the dataset`);
for (const id of Object.keys(ANSWER_FIXES)) if (!usedOverlay.has(`fix:${id}`)) warnings.push(`answer-fixes: id ${id} matches no question`);
const manifest = Manifest.parse({
  schemaVersion: DATA_SCHEMA_VERSION, builtAt: new Date().toISOString(),
  sources: [
    { id: 'bandready', repo: 'https://github.com/Luxshan2000/ielts-prep', commit: B_COMMIT, license: 'CC0-1.0 (content/), MIT (code, not used)' },
    { id: 'ielts-ai-dataset', repo: 'https://github.com/LuchoBazz/ielts-ai-dataset', commit: A_COMMIT, license: 'CC-BY-4.0' },
  ],
  counts, excluded, warnings,
});
writeJson('data/manifest.json', manifest);
writeJson('data/reading.json', { passages, tests: readingTests });
writeJson('data/listening.json', { parts: listeningParts, tests: listeningTests });
writeJson('data/writing.json', writing);
writeJson('data/speaking.json', speaking);
writeJson('data/vocab.json', vocab);
writeJson('data/grammar.json', grammar);

console.log(`number-word variants added: ${numberVariantsAdded}`);
console.log(JSON.stringify(counts, null, 2));
console.log(`excluded: ${excluded.length}, warnings: ${warnings.length}, media copied: ${copiedMedia.size}`);
const byReason = new Map<string, number>();
for (const e of excluded) { const k = e.reason.replace(/".*?"/g, '"…"').slice(0, 60); byReason.set(k, (byReason.get(k) ?? 0) + 1); }
console.log([...byReason].map(([k, v]) => `  ${v} × ${k}`).join('\n'));
