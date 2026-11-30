/**
 * Raw-score → band conversion for 40-question Listening and Reading tests.
 *
 * ielts.org ("IELTS scoring in detail") publishes only anchor points — the average number of
 * marks needed for bands 5–8 (and band 4 for General Training Reading) — and states that the
 * exact thresholds vary slightly between test versions. The tables below pass through every
 * published anchor; the rows in between follow the conversion tables commonly circulated by
 * test-preparation publishers. Results are therefore ESTIMATES and are labelled as such in the UI.
 *
 * Anchors (ielts.org): Listening 16→5, 23→6, 30→7, 35→8.
 *   Academic Reading 15→5, 23→6, 30→7, 35→8.  General Training Reading 15→4, 23→5, 30→6, 35→7.
 */
type Row = readonly [minRaw: number, band: number];

export const LISTENING_TABLE: readonly Row[] = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5],
  [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];
export const ACADEMIC_READING_TABLE: readonly Row[] = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5],
  [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];
export const GENERAL_READING_TABLE: readonly Row[] = [
  [40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5],
  [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5], [3, 2], [1, 1],
];

export const OFFICIAL_ANCHORS = {
  listening: { 16: 5, 23: 6, 30: 7, 35: 8 },
  academic: { 15: 5, 23: 6, 30: 7, 35: 8 },
  general_training: { 15: 4, 23: 5, 30: 6, 35: 7 },
} as const;

function lookup(table: readonly Row[], raw: number): number {
  if (!Number.isInteger(raw) || raw < 0 || raw > 40) throw new RangeError(`raw score must be an integer 0–40, got ${raw}`);
  for (const [min, band] of table) if (raw >= min) return band;
  return 0;
}

export const listeningBand = (raw: number) => lookup(LISTENING_TABLE, raw);
export const readingBand = (raw: number, format: 'academic' | 'general_training') =>
  lookup(format === 'academic' ? ACADEMIC_READING_TABLE : GENERAL_READING_TABLE, raw);

/**
 * Overall band = mean of the four skills, rounded to the nearest half band; a mean ending in
 * .25 rounds up to .5 and one ending in .75 rounds up to the next whole band (ielts.org).
 * Returns null unless all four bands are present — never a partial "overall".
 */
export function overallBand(bands: { listening?: number | null; reading?: number | null; writing?: number | null; speaking?: number | null }): number | null {
  const vals = [bands.listening, bands.reading, bands.writing, bands.speaking];
  if (vals.some((v) => v === null || v === undefined || !isValidBand(v))) return null;
  const mean = (vals as number[]).reduce((a, b) => a + b, 0) / 4;
  // bands are multiples of 0.5, so mean*4 is an integer and mean*2 is exact in floating point
  return Math.floor(mean * 2 + 0.5) / 2;
}

export function isValidBand(v: number): boolean {
  return Number.isFinite(v) && v >= 0 && v <= 9 && Math.round(v * 2) === v * 2;
}

/** Proportion → rough indication for short practice sets. Deliberately NOT a band. */
export function percent(correct: number, total: number): number {
  return total ? Math.round((correct / total) * 100) : 0;
}
