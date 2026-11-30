/**
 * Answer-key / stem corrections found by the semantic audit (Task C). Applied by scripts/import-data.ts
 * AFTER the source rows are read and BEFORE validation, so regenerating the dataset keeps them.
 * Each entry must say what was wrong and where the evidence is; the question is labelled `corrected`.
 * Question ids never change. Learners' stored mistakes keep their old snapshot (see docs/CONTENT_QUALITY_REPORT.md).
 */
export interface AnswerFix {
  accepted?: string[];
  prompt?: string;
  reason: string;
  evidence: string;
}
export const ANSWER_FIXES: Record<string, AnswerFix> = {
  'ls_05_p1-7': {
    accepted: ['28 days', '28', 'twenty-eight days', 'twenty-eight'],
    reason: 'The key only accepted "28 days"; the speaker says "twenty-eight days" and IELTS accepts numerals or words, with or without the unit. The answer content (28 days) is unchanged.',
    evidence: 'Line 32: "kept for twenty-eight days".',
  },
};

/**
 * Transcript corrections (Listening). `find` must occur in line `line` of the part script, otherwise the import
 * fails loudly. Audio rendered from these scripts therefore also carries the correction.
 */
export interface TranscriptFix { line: number; find: string; replace: string; reason: string }
export const TRANSCRIPT_FIXES: Record<string, TranscriptFix[]> = {
  ls_03_p2: [{
    line: 8,
    find: 'on your right as you come off the bridge',
    replace: 'on your left as you come off the bridge',
    reason: 'Map geometry: after crossing the footbridge eastwards, the only far-bank position (14) lies north of the bridge, i.e. on the LEFT. "Right" contradicted the plan.',
  }],
};
