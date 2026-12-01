import { z } from 'zod';

/**
 * Unified content schema. The import script (scripts/import-data.ts) normalises every
 * source into these shapes and refuses to write anything that fails validation.
 * Bump DATA_SCHEMA_VERSION when a breaking change is made.
 */
export const DATA_SCHEMA_VERSION = 1;

export const SourceRef = z.object({
  id: z.enum(['bandready', 'ielts-ai-dataset', 'original', 'vstep-original']),
  license: z.enum(['CC0-1.0', 'CC-BY-4.0', 'original-CC0-1.0']),
  commit: z.string().optional(),
  path: z.string(),
  note: z.string().optional(),
});
export type SourceRef = z.infer<typeof SourceRef>;

export const Option = z.object({ key: z.string().min(1), text: z.string() });
export type Option = z.infer<typeof Option>;

export const WordLimit = z.object({
  maxWords: z.number().int().positive(),
  numbersAllowed: z.boolean(),
});
export type WordLimit = z.infer<typeof WordLimit>;

/**
 * Vietnamese explanation for one question (sidecar content, scripts/content/vi/**). Optional and additive:
 * the English source fields stay untouched next to it. Always AI-assisted, never an official explanation.
 */
export const QuestionVi = z.object({
  /** why the key is correct, in Vietnamese, tied to the actual passage / transcript wording */
  explanation: z.string().min(40),
  /** Vietnamese meaning of the evidence sentence */
  evidenceMeaning: z.string().optional(),
  /** keyword / paraphrase pairs: en = wording in the question or text, vi = meaning */
  keywords: z.array(z.object({ en: z.string(), vi: z.string() })).optional(),
  trap: z.string().optional(),
  /** why each wrong option is wrong (only options that were checked against the text) */
  distractors: z.array(z.object({ key: z.string(), why: z.string() })).optional(),
  tip: z.string().optional(),
  provenance: z.literal('ai_assisted'),
});
export type QuestionVi = z.infer<typeof QuestionVi>;

/** Semantic review state of one item. No label = needs_review. Only reviewed/corrected feed diagnostic, plan and mock bands. */
export const QuestionQuality = z.enum(['reviewed', 'needs_review', 'ambiguous', 'corrected', 'excluded']);
export type QuestionQuality = z.infer<typeof QuestionQuality>;

/** Answer formats: 'choice' = pick one key, 'text' = typed answer. */
export const Question = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  qtype: z.string().min(1),
  format: z.enum(['choice', 'text']),
  prompt: z.string(),
  options: z.array(Option).optional(),
  /** every entry is one acceptable variant; matched after normalisation, never fuzzily */
  accepted: z.array(z.string().min(1)).min(1),
  wordLimit: WordLimit.optional(),
  explanation: z.string().optional(),
  evidence: z.string().optional(),
  anchors: z.array(z.string()).optional(),
  trap: z.string().optional(),
  distractors: z.array(z.object({ key: z.string(), whyWrong: z.string() })).optional(),
  /** listening: index into transcript lines where the answer is heard */
  cueLine: z.number().int().nonnegative().optional(),
  bandTarget: z.number().optional(),
  vi: QuestionVi.optional(),
  quality: QuestionQuality.optional(),
  qualityNote: z.string().optional(),
});
export type Question = z.infer<typeof Question>;

export const Layout = z.union([
  z.object({ kind: z.literal('table'), title: z.string().nullable().optional(), columns: z.array(z.string()), rows: z.array(z.array(z.string())) }),
  z.object({ kind: z.literal('note'), title: z.string().nullable().optional(), lines: z.array(z.string()) }),
  z.object({ kind: z.literal('flow_chart'), title: z.string().nullable().optional(), steps: z.array(z.string()) }),
  z.object({ kind: z.literal('diagram'), title: z.string().nullable().optional(), image: z.string(), alt: z.string() }),
  z.object({ kind: z.literal('markdown'), text: z.string() }),
  z.object({ kind: z.literal('image'), image: z.string(), alt: z.string() }),
]);
export type Layout = z.infer<typeof Layout>;

export const QuestionGroup = z.object({
  id: z.string(),
  qtype: z.string(),
  instructions: z.string(),
  layout: Layout.optional(),
  questions: z.array(Question).min(1),
});
export type QuestionGroup = z.infer<typeof QuestionGroup>;

export const ReadingPassage = z.object({
  id: z.string(),
  format: z.enum(['academic', 'general_training', 'vstep']),
  title: z.string(),
  topic: z.string(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  bandTarget: z.number(),
  wordCount: z.number(),
  sections: z.array(z.object({ heading: z.string().nullable(), paragraphs: z.array(z.object({ id: z.string(), text: z.string() })) })),
  groups: z.array(QuestionGroup).min(1),
  strategy: z.string().optional(),
  source: SourceRef,
});
export type ReadingPassage = z.infer<typeof ReadingPassage>;

export const ReadingTest = z.object({
  id: z.string(),
  format: z.enum(['academic', 'general_training', 'vstep']),
  title: z.string(),
  passageIds: z.array(z.string()).min(1).max(4),
  questionCount: z.number(),
});
export type ReadingTest = z.infer<typeof ReadingTest>;

export const Speaker = z.object({ id: z.string(), name: z.string(), role: z.string(), accent: z.string().optional() });

export const ListeningPart = z.object({
  id: z.string(),
  part: z.number().int().min(1).max(4),
  title: z.string(),
  scenario: z.string().optional(),
  bandTarget: z.number().optional(),
  /** 'file' = static mp3 shipped in public/audio; 'speech' = browser speech synthesis from the script */
  audio: z.union([
    z.object({
      kind: z.literal('file'), src: z.string(), durationSec: z.number(),
      /** which static pipeline produced the file (absent = ielts-ai-dataset, the original five MP3s) */
      engine: z.enum(['kokoro', 'ielts-ai-dataset']).optional(),
      /** [start, end] seconds of every transcript line, same length and order as `lines` */
      lineTimes: z.array(z.tuple([z.number().nonnegative(), z.number().nonnegative()])).optional(),
      /** exam mode only: pause the audio for `ms` once playback reaches `at` seconds (question-reading time) */
      holds: z.array(z.object({ at: z.number().nonnegative(), ms: z.number().positive() })).optional(),
      bytes: z.number().int().positive().optional(),
    }),
    z.object({ kind: z.literal('speech') }),
  ]),
  /** several unrelated clips in one part (VSTEP Part 1): speakers of different clips may share a synthetic voice */
  sharedVoices: z.boolean().optional(),
  speakers: z.array(Speaker),
  lines: z.array(z.object({ speaker: z.string(), text: z.string(), pauseMs: z.number().optional() })),
  groups: z.array(QuestionGroup).min(1),
  source: SourceRef,
});
export type ListeningPart = z.infer<typeof ListeningPart>;

export const ListeningTest = z.object({
  id: z.string(),
  title: z.string(),
  partIds: z.array(z.string()),
  questionCount: z.number(),
  audioKind: z.enum(['file', 'speech', 'mixed']),
});
export type ListeningTest = z.infer<typeof ListeningTest>;

const Series = z.object({ name: z.string(), values: z.array(z.number()) });
export const ChartSpec: z.ZodType<ChartSpecT> = z.lazy(() =>
  z.union([
    z.object({ kind: z.enum(['bar', 'grouped_bar', 'stacked_bar', 'line', 'pie']), title: z.string(), unit: z.string().optional(), categories: z.array(z.string()), series: z.array(Series) }),
    z.object({ kind: z.literal('table'), title: z.string(), unit: z.string().optional(), rows: z.array(z.array(z.union([z.string(), z.number()]))) }),
    z.object({ kind: z.literal('process'), title: z.string(), steps: z.array(z.object({ id: z.string(), label: z.string(), next: z.array(z.string()) })) }),
    z.object({ kind: z.literal('map'), title: z.string(), snapshots: z.array(z.object({ label: z.string(), features: z.array(z.object({ label: z.string(), shape: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number() })) })) }),
    z.object({ kind: z.literal('mixed'), title: z.string(), panels: z.array(ChartSpec) }),
  ]),
);
export type ChartSpecT =
  | { kind: 'bar' | 'grouped_bar' | 'stacked_bar' | 'line' | 'pie'; title: string; unit?: string; categories: string[]; series: { name: string; values: number[] }[] }
  | { kind: 'table'; title: string; unit?: string; rows: (string | number)[][] }
  | { kind: 'process'; title: string; steps: { id: string; label: string; next: string[] }[] }
  | { kind: 'map'; title: string; snapshots: { label: string; features: { label: string; shape: string; x: number; y: number; w: number; h: number }[] }[] }
  | { kind: 'mixed'; title: string; panels: ChartSpecT[] };

export const WritingPrompt = z.object({
  id: z.string(),
  task: z.enum(['ac_task1', 'gt_task1', 'task2', 'vstep_task1', 'vstep_task2']),
  genre: z.string(),
  topic: z.string(),
  difficulty: z.number(),
  prompt: z.string(),
  chart: ChartSpec.optional(),
  letterBullets: z.array(z.string()).optional(),
  /** VSTEP only: Vietnamese guidance written for this prompt */
  vi: z.object({
    /** formal | semi_formal | informal (Task 1) */
    register: z.string().optional(),
    recipient: z.string().optional(),
    purpose: z.string().optional(),
    analysis: z.array(z.string()).min(1),
    outline: z.array(z.string()).min(1),
    ideas: z.array(z.string()),
    phrases: z.array(z.string()),
  }).optional(),
  teaches: z.string().optional(),
  bandMove: z.string().optional(),
  examNote: z.string().optional(),
  timePlan: z.array(z.object({ phase: z.string(), minutes: z.number(), does: z.string() })),
  checklist: z.array(z.string()),
  errors: z.array(z.object({ wrong: z.string(), right: z.string(), why: z.string() })),
  collocations: z.array(z.string()),
  models: z.array(z.object({ bandTarget: z.number(), label: z.string(), wordCount: z.number(), text: z.string(), limits: z.array(z.string()) })),
  source: SourceRef,
});
export type WritingPrompt = z.infer<typeof WritingPrompt>;

export const SpeakingSet = z.object({
  id: z.string(),
  title: z.string(),
  topic: z.string(),
  part1: z.array(z.object({ topic: z.string(), items: z.array(z.object({ q: z.string(), shape: z.string().optional(), extend: z.string().optional(), error: z.object({ wrong: z.string(), right: z.string(), why: z.string() }).optional() })) })),
  part2: z.object({
    topic: z.string(),
    bullets: z.array(z.string()),
    followUps: z.array(z.string()),
    trap: z.string().optional(),
    notes: z.array(z.string()),
    models: z.array(z.object({ bandTarget: z.number(), label: z.string(), text: z.string(), limits: z.array(z.string()) })),
  }),
  part3: z.array(z.object({ title: z.string(), questions: z.array(z.string()) })),
  source: SourceRef,
});
export type SpeakingSet = z.infer<typeof SpeakingSet>;

/** VSTEP.3-5 Speaking set: Part 1 social interaction, Part 2 solution discussion (3 options), Part 3 topic development. */
export const VstepSpeakingSet = z.object({
  id: z.string(),
  title: z.string(),
  topic: z.string(),
  part1: z.array(z.object({ topic: z.string(), items: z.array(z.object({ q: z.string(), hintVi: z.string().optional(), sample: z.string().optional() })).min(1) })).length(2),
  part2: z.object({
    situation: z.string(),
    options: z.array(z.object({ key: z.enum(['A', 'B', 'C']), text: z.string(), prosVi: z.string(), consVi: z.string() })).length(3),
    ideasVi: z.array(z.string()).min(2),
    vocab: z.array(z.object({ en: z.string(), vi: z.string() })).min(4),
    sample: z.object({ best: z.enum(['A', 'B', 'C']), text: z.string(), whyNotVi: z.string() }),
  }),
  part3: z.object({
    topic: z.string(),
    prompt: z.string(),
    /** simple mind-map: each branch is one suggested idea with a few supporting points */
    ideas: z.array(z.object({ label: z.string(), points: z.array(z.string()).min(1) })).min(3),
    followUps: z.array(z.string()).min(2),
    sample: z.string().optional(),
  }),
  source: SourceRef,
});
export type VstepSpeakingSet = z.infer<typeof VstepSpeakingSet>;

export const VocabEntry = z.object({
  id: z.string(),
  word: z.string(),
  pos: z.string(),
  topic: z.string(),
  vi: z.string().min(1),
  definition: z.string(),
  ipa: z.string().optional(),
  examples: z.array(z.string()).min(1),
  collocations: z.array(z.string()),
  cefr: z.string(),
  source: SourceRef,
});
export type VocabEntry = z.infer<typeof VocabEntry>;

export const GrammarItem = z.object({
  id: z.string(),
  kind: z.enum(['choice', 'gap', 'judge']),
  context: z.string().optional(),
  prompt: z.string(),
  options: z.array(z.string()).optional(),
  /** choice/judge: index of the correct option; gap: list of accepted strings */
  key: z.union([z.number().int().nonnegative(), z.array(z.string().min(1)).min(1)]),
  hint: z.string().optional(),
  why: z.string(),
  tip: z.string().optional(),
});
export type GrammarItem = z.infer<typeof GrammarItem>;

export const GrammarPoint = z.object({
  id: z.string(),
  titleVi: z.string(),
  ruleVi: z.string(),
  title: z.string(),
  cefr: z.string(),
  pattern: z.string().optional(),
  items: z.array(GrammarItem).min(1),
  source: SourceRef,
});
export type GrammarPoint = z.infer<typeof GrammarPoint>;

export const Manifest = z.object({
  schemaVersion: z.number(),
  builtAt: z.string(),
  sources: z.array(z.object({ id: z.string(), repo: z.string(), commit: z.string(), license: z.string() })),
  counts: z.record(z.string(), z.number()),
  excluded: z.array(z.object({ where: z.string(), reason: z.string() })),
  warnings: z.array(z.string()),
});
export type Manifest = z.infer<typeof Manifest>;
