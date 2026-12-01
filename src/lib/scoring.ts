import type { Question, WordLimit } from './schema';

/**
 * Deterministic answer checking. An answer is correct only if, after normalisation, it is
 * identical to one of the accepted variants in the answer key. There is NO fuzzy matching:
 * near-misses are reported as diagnoses (likely spelling, plural, article…) but stay wrong.
 */

const QUOTES = /[‘’‛′]/g;
const DQUOTES = /[“”″]/g;
const DASHES = /[‐-―]/g;

export function normaliseAnswer(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(QUOTES, "'")
    .replace(DQUOTES, '"')
    .replace(DASHES, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'([]+|["')\].,;:!?]+$/g, '')
    .trim();
}

const NUMERIC = /\d/;
export function tokens(answer: string): string[] {
  const n = normaliseAnswer(answer);
  return n ? n.split(' ') : [];
}

/** Plain token count; hyphenated words count as one word. */
export function countWords(answer: string): number {
  return tokens(answer).length;
}

/**
 * IELTS word limits: "NO MORE THAN TWO WORDS AND/OR A NUMBER" allows up to two words plus
 * one number. Without the number clause, numbers count as words.
 */
export function withinWordLimit(answer: string, wl?: WordLimit): boolean {
  if (!wl) return true;
  const t = tokens(answer);
  if (!wl.numbersAllowed) return t.length <= wl.maxWords;
  const nums = t.filter((x) => NUMERIC.test(x)).length;
  const words = t.length - nums;
  return words <= wl.maxWords && nums <= 1;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n]!;
}

export type DiagnosisCode = 'empty' | 'over_limit' | 'plural' | 'spelling' | 'article' | 'number_format' | 'wrong_choice' | 'wrong';

export const DIAGNOSIS_VI: Record<DiagnosisCode, string> = {
  empty: 'Bỏ trống — với bài trắc nghiệm nên chọn một đáp án cho mọi câu (hãy xác nhận với đơn vị tổ chức thi nếu có quy định trừ điểm).',
  over_limit: 'Vượt giới hạn số từ của đề. Dù đúng ý, câu trả lời quá số từ vẫn bị tính sai.',
  plural: 'Sai số ít/số nhiều (thiếu hoặc thừa -s/-es). Kiểm tra lại danh từ trong bài nghe/bài đọc.',
  spelling: 'Rất gần đáp án nhưng sai chính tả. Với câu điền từ, sai chính tả vẫn tính là sai.',
  article: 'Khác đáp án ở mạo từ (a/an/the). Chỉ viết đúng những từ cần điền, không thêm bớt.',
  number_format: 'Đúng con số nhưng viết sai dạng (đơn vị, dấu, hoặc cách viết số). Chép đúng như nguồn.',
  wrong_choice: 'Chọn sai phương án.',
  wrong: 'Sai nội dung — xem lại đoạn chứa đáp án.',
};

export interface GradeResult {
  correct: boolean;
  given: string;
  diagnoses: DiagnosisCode[];
}

const ARTICLES = /^(a|an|the) /;
const stripPlural = (w: string) => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '');

function diagnoseText(given: string, accepted: string[]): DiagnosisCode[] {
  const g = normaliseAnswer(given);
  const out = new Set<DiagnosisCode>();
  for (const raw of accepted) {
    const a = normaliseAnswer(raw);
    if (g.replace(ARTICLES, '') === a.replace(ARTICLES, '') && g !== a) out.add('article');
    const gt = g.split(' ');
    const at = a.split(' ');
    if (gt.length === at.length && gt.some((w, i) => w !== at[i]) && gt.every((w, i) => w === at[i] || stripPlural(w) === stripPlural(at[i]!))) out.add('plural');
    const gd = g.replace(/[^\d]/g, '');
    const ad = a.replace(/[^\d]/g, '');
    if (gd && gd === ad && g !== a) out.add('number_format');
    if (!out.size && a.length >= 4 && levenshtein(g, a) <= (a.length >= 8 ? 2 : 1)) out.add('spelling');
  }
  if (!out.size) out.add('wrong');
  return [...out];
}

export function gradeAnswer(q: Pick<Question, 'format' | 'accepted' | 'wordLimit'>, given: string | undefined): GradeResult {
  const value = (given ?? '').trim();
  if (!value) return { correct: false, given: value, diagnoses: ['empty'] };
  if (q.format === 'choice') {
    const ok = q.accepted.some((a) => a.trim().toUpperCase() === value.toUpperCase());
    return { correct: ok, given: value, diagnoses: ok ? [] : ['wrong_choice'] };
  }
  const n = normaliseAnswer(value);
  const exact = q.accepted.some((a) => normaliseAnswer(a) === n);
  if (exact && withinWordLimit(value, q.wordLimit)) return { correct: true, given: value, diagnoses: [] };
  if (!withinWordLimit(value, q.wordLimit)) return { correct: false, given: value, diagnoses: ['over_limit', ...(exact ? [] : diagnoseText(value, q.accepted).filter((d) => d !== 'wrong'))] };
  return { correct: false, given: value, diagnoses: diagnoseText(value, q.accepted) };
}

export interface SectionScore {
  correct: number;
  total: number;
  results: Record<string, GradeResult>;
}

export function gradeAll(questions: Question[], answers: Record<string, string>): SectionScore {
  const results: Record<string, GradeResult> = {};
  let correct = 0;
  for (const q of questions) {
    const r = gradeAnswer(q, answers[q.id]);
    results[q.id] = r;
    if (r.correct) correct++;
  }
  return { correct, total: questions.length, results };
}
