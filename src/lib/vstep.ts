/**
 * VSTEP.3-5 scoring helpers (practice estimates only, never an official result).
 *
 * Scale and boundaries (Vietnamese 6-level framework, Decision 729/QĐ-BGDĐT 11/03/2015; VSTEP.3-5 score bands as
 * published by test organisers): every skill is scored 0–10 in steps of 0.5 and the overall score is the mean of the four
 * skills rounded to the nearest 0.5.
 *   below 4.0     → not yet level 3
 *   4.0 – 5.5     → B1 (bậc 3)
 *   6.0 – 8.0     → B2 (bậc 4)
 *   8.5 – 10.0    → C1 (bậc 5)
 * No official raw-score → score conversion table for Listening/Reading is published for a given test form, so the app only
 * uses the proportion of correct answers scaled to 10 (rounded to 0.5), and only for a full-length mock. It is labelled
 * "ước lượng". Writing and Speaking are never scored by the app: scores are typed in from an external assessor.
 */
export type Level = 'B1' | 'B2' | 'C1';
export type ScoredSkill = 'listening' | 'reading' | 'writing' | 'speaking';
export type Cefr = 'below_b1' | 'B1' | 'B2' | 'C1';

/** Exam structure (VSTEP.3-5). */
export const EXAM = {
  listening: { questions: 35, parts: 3, minutes: 40 },
  reading: { questions: 40, passages: 4, perPassage: 10, minutes: 60 },
  writing: { minutes: 60, task1: { words: 120, weight: 1 / 3, minutes: 20 }, task2: { words: 250, weight: 2 / 3, minutes: 40 } },
  /** practiceMinutes = practice suggestion (not an official rule) for Part 1 / Part 2 / Part 3 including preparation */
  speaking: { minutes: 12, parts: 3, practiceMinutes: [3, 4, 5] },
} as const;

export const LEVELS: Record<Level, { min: number; practice: number; bac: number; label: string }> = {
  B1: { min: 4.0, practice: 5.5, bac: 3, label: 'B1 (bậc 3)' },
  B2: { min: 6.0, practice: 6.5, bac: 4, label: 'B2 (bậc 4)' },
  C1: { min: 8.5, practice: 8.5, bac: 5, label: 'C1 (bậc 5)' },
};

export const CEFR_VI: Record<Cefr, string> = {
  below_b1: 'Chưa đạt bậc 3',
  B1: 'B1 (bậc 3)',
  B2: 'B2 (bậc 4)',
  C1: 'C1 (bậc 5)',
};

export function isValidScore(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10 && Math.round(v * 2) === v * 2;
}

/** Round to the nearest 0.5; .25 → .5 and .75 → next whole number (half up). */
export function roundHalf(x: number): number {
  return Math.floor(x * 2 + 0.5) / 2;
}

/** Proportion of correct answers scaled to 0–10, rounded to 0.5. Practice estimate only. */
export function ratioScore(correct: number, total: number): number {
  if (!Number.isInteger(correct) || !Number.isInteger(total) || total <= 0 || correct < 0 || correct > total) throw new RangeError(`invalid raw score ${correct}/${total}`);
  return roundHalf((correct / total) * 10);
}

/** Estimated Listening score: only for a complete 35-question mock. */
export const listeningScore = (raw: number, total: number): number | null => (total === EXAM.listening.questions ? ratioScore(raw, total) : null);
/** Estimated Reading score: only for a complete 40-question mock. */
export const readingScore = (raw: number, total: number): number | null => (total === EXAM.reading.questions ? ratioScore(raw, total) : null);

export function classify(score: number | null | undefined): Cefr | null {
  if (score === null || score === undefined || !isValidScore(score)) return null;
  if (score < 4) return 'below_b1';
  if (score <= 5.5) return 'B1';
  if (score <= 8) return 'B2';
  return 'C1';
}

/** Mean of the four skills rounded to 0.5. Null unless all four valid scores exist (never a partial overall). */
export function overallScore(s: Partial<Record<ScoredSkill, number | null | undefined>>): number | null {
  const vals = [s.listening, s.reading, s.writing, s.speaking];
  if (vals.some((v) => v === null || v === undefined || !isValidScore(v))) return null;
  return roundHalf((vals as number[]).reduce((a, b) => a + b, 0) / 4);
}

/** Writing = 1/3 Task 1 + 2/3 Task 2 (helper for typing in the two task scores from an external assessor). */
export function writingFromTasks(task1: number, task2: number): number | null {
  if (!isValidScore(task1) || !isValidScore(task2)) return null;
  return roundHalf(task1 / 3 + (task2 * 2) / 3);
}

export interface Requirement {
  /** required overall level (graduation standard, assumed B1 unless the school says otherwise) */
  level: Level;
  /** optional per-skill minimums if the school has its own rule */
  minSkill: Partial<Record<ScoredSkill, number>>;
}

export interface RequirementCheck {
  overall: number | null;
  overallOk: boolean | null;
  skillFails: ScoredSkill[];
  missing: ScoredSkill[];
}

export function checkRequirement(scores: Partial<Record<ScoredSkill, number | null | undefined>>, req: Requirement): RequirementCheck {
  const overall = overallScore(scores);
  const skillFails: ScoredSkill[] = [];
  const missing: ScoredSkill[] = [];
  for (const [k, min] of Object.entries(req.minSkill) as [ScoredSkill, number][]) {
    const v = scores[k];
    if (v === null || v === undefined) missing.push(k);
    else if (v < min) skillFails.push(k);
  }
  return { overall, overallOk: overall === null ? null : overall >= LEVELS[req.level].min, skillFails, missing };
}

/** Proportion → percentage for short practice sets. Deliberately NOT a VSTEP score. */
export function percent(correct: number, total: number): number {
  return total ? Math.round((correct / total) * 100) : 0;
}
