/** Authoring shapes for VSTEP Writing and Speaking (expanded by scripts/build-vstep.ts). */
export type Register = 'formal' | 'semi_formal' | 'informal';
export type Task2Genre = 'opinion' | 'advantages_disadvantages' | 'problem_solution' | 'discussion';

export interface WritingSrc {
  id: string;
  task: 1 | 2;
  genre: Register | Task2Genre;
  /** Vietnamese-neutral topic label, e.g. "Education" */
  topic: string;
  difficulty: 1 | 2 | 3;
  prompt: string;
  /** Task 1: the points the email must cover */
  bullets?: string[];
  vi: {
    recipient?: string;
    purpose?: string;
    analysis: string[];
    outline: string[];
    ideas: string[];
    phrases: string[];
  };
  collocations: string[];
  /** B1-level sample answer (about 120 / 250 words) */
  sample: string;
  errors?: { wrong: string; right: string; why: string }[];
  /** keep the IELTS prompt id when the prompt was adapted from the archive */
  adaptedFrom?: string;
}

export interface SpeakingSrc {
  id: string;
  title: string;
  topic: string;
  part1: { topic: string; items: { q: string; hintVi?: string; sample?: string }[] }[];
  part2: {
    situation: string;
    options: { key: 'A' | 'B' | 'C'; text: string; prosVi: string; consVi: string }[];
    ideasVi: string[];
    vocab: { en: string; vi: string }[];
    sample: { best: 'A' | 'B' | 'C'; text: string; whyNotVi: string };
  };
  part3: { topic: string; prompt: string; ideas: { label: string; points: string[] }[]; followUps: string[]; sample?: string };
}
