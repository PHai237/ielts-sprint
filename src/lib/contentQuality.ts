import type { Question } from './schema';

/** Unreviewed supplementary material can be practised, but must not produce a band. */
export function reviewedQuestions(questions: readonly Question[]): boolean {
  return questions.length > 0 && questions.every((q) => q.quality === 'reviewed' || q.quality === 'corrected');
}
