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
/** Numeric/content corrections only; deliberately limited lower-level model language is retained. */
export const WRITING_MODEL_FIXES = [
  { id: 'wp_a1_17_table_district_rent_commute', band: 7, find: 'a month for a two-bedroom flat', replace: 'a month', reason: 'The prompt and table never specify the number of bedrooms.' },
  { id: 'wp_a2_12_mixed_university_places', band: 6, find: 'Engineering was the second with 2,400 applications', replace: 'Engineering received 2,400 applications', reason: 'Health sciences has 2,700 applications, so Engineering is third, not second.' },
];
export const GRAMMAR_PROMPT_FIXES: Record<string, { prompt: string; why: string }> = {
  gi_capital_fullstop_04: {
    prompt: 'The paper printed the story ___ the council said nothing. (Use and, but or yet.)',
    why: 'A conjunction joins the two complete clauses. All three requested words are accepted; a comma alone cannot do this job.',
  },
  gi_pres_simple_vs_cont_09: {
    prompt: 'Rosa ___ at the Norland ferry office. Choose the present continuous form to emphasise the temporary placement.',
    why: 'Is working is the present continuous form. Works is also grammatical, but is not the form requested to emphasise the temporary placement.',
  },
  gi_pres_simple_vs_cont_03: {
    prompt: 'I am live in Sandmouth.',
    why: 'Am cannot precede the bare verb live here. Use I live for the usual arrangement, or I am living for a temporary situation. The original grammatical sentence was wrongly labelled incorrect.',
  },
};
export const ANSWER_FIXES: Record<string, AnswerFix> = {
  'rp_gt_03_s1-5': {
    prompt: 'a property whose description explicitly says its deposit is held under a protection scheme',
    reason: 'The general notice also requires protection for six-month lets, making A inferable. Ask for the explicit property description to leave F as the unique answer.',
    evidence: 'F: A deposit of six weeks’ rent is required and is held under the Norland Deposit Protection Scheme.',
  },
  'rp_ac_bh_02_p1-6': {
    prompt: 'A suggestion scheme is cheap to start and awkward to ______.',
    reason: 'Low cost alone does not prove that starting is easy. Use the supported wording.',
    evidence: 'A: A scheme is cheap to start and awkward to stop.',
  },
  'rp_ac_bh_02_p1-13': {
    prompt: 'Schemes that bypass the immediate supervisor report more submitted ideas.',
    reason: 'The passage reports an association; it does not establish causation.',
    evidence: 'G: Schemes that route evaluation around the immediate supervisor report more submissions.',
  },
  'ls_02_p2-17': {
    prompt: 'an activity moved to a place where nobody lives nearby',
    reason: 'Conversations with neighbours do not explicitly establish that noise caused the move. Ask about the stated new location.',
    evidence: 'Line 14: the launches are at the fire shed, out on the highway, where nobody lives.',
  },
  'rp_ac_sh_02_p1-6': {
    accepted: ['the migration', 'migration'],
    reason: 'The article is optional in this short answer; retain explicit exact variants.',
    evidence: 'E: starts recording the migration.',
  },
  'rp_ac_sh_02_p1-7': {
    accepted: ['the earliest recorded', 'earliest recorded'],
    reason: 'The article is optional in the answer identifying which spelling.',
    evidence: 'F: The earliest recorded spelling is the evidence.',
  },
  'rp_a1-1': {
    prompt: 'Nineteenth-century engineers received greater rewards for burying rivers on a larger scale.',
    reason: 'The passage explicitly says rewards increased with scale, but never specifies money. Remove the unsupported financial qualifier from this diagnostic item; TRUE remains the key.',
    evidence: 'Paragraph A: Municipal engineers were rewarded for burying rivers, and the more ambitious the burial, the greater the reward.',
  },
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
  ls_05_p1: [{
    line: 16,
    find: 'The fifth was a Monday.',
    replace: 'The fifth was last week.',
    reason: 'The fifth and twelfth are seven days apart, so cannot be Monday and Tuesday. Keep the explicit correction to the twelfth without the impossible weekday claim.',
  }],
  ls_03_p2: [{
    line: 8,
    find: 'on your right as you come off the bridge',
    replace: 'on your left as you come off the bridge',
    reason: 'Map geometry: after crossing the footbridge eastwards, the only far-bank position (14) lies north of the bridge, i.e. on the LEFT. "Right" contradicted the plan.',
  }],
};
