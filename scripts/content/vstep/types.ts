/** Compact authoring shapes for the VSTEP content. scripts/build-vstep.ts expands them into the zod schemas of src/lib/schema.ts. */
export type Key = 'A' | 'B' | 'C' | 'D';

/** One multiple-choice question. `ev` must be an exact substring of the transcript line / passage paragraph that contains the answer. */
export interface MCQ {
  /** question type: detail | gist | purpose | attitude | inference (listening); main_idea | detail | vocab_context | reference | inference | purpose | attitude (reading) */
  t: string;
  q: string;
  o: [string, string, string, string];
  a: Key;
  ev: string;
  /** Vietnamese explanation (why the key is right, why the others are not) */
  vi: string;
  /** Vietnamese note on the trap, when there is one */
  trap?: string;
}

export type Line = [speakerId: string, text: string];
export interface SpeakerSrc { id: string; name: string; role: 'female_1' | 'female_2' | 'male_1' | 'male_2'; accent: 'uk' | 'us' }

export interface Part1Src { speakers: SpeakerSrc[]; clips: { lines: Line[]; q: MCQ }[] }
export interface ConvSrc { title: string; scenario: string; intro: string; speakers: SpeakerSrc[]; lines: Line[]; qs: MCQ[] }
export interface ListeningTestSrc { id: string; title: string; p1: Part1Src; p2: ConvSrc[]; p3: ConvSrc[] }

export interface RQ extends MCQ { /** paragraph number the evidence is in, 1-based */ p: number }
export interface ReadingPassageSrc { id: string; title: string; topic: string; paras: string[]; qs: RQ[] }
export interface ReadingTestSrc { id: string; title: string; passages: ReadingPassageSrc[] }
