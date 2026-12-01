import type { Part1Src, ListeningTestSrc, ReadingTestSrc } from './types';
import { DX_LISTENING, DX_READING, DX_WRITING } from './diagnostic';
import type { SpeakingSrc, WritingSrc } from './writing-types';
import { LISTENING_1 } from './listening-1';
import { LISTENING_2 } from './listening-2';
import { READING_1 } from './reading-1';
import { READING_2 } from './reading-2';
import { SPEAKING_SETS } from './speaking';
import { WRITING_T1 } from './writing-t1';
import { WRITING_T2 } from './writing-t2';

export const LISTENING_TESTS: ListeningTestSrc[] = [LISTENING_1, LISTENING_2];
export const READING_TESTS: ReadingTestSrc[] = [READING_1, READING_2];
export const WRITING: WritingSrc[] = [...WRITING_T1, ...WRITING_T2];
export const SPEAKING: SpeakingSrc[] = SPEAKING_SETS;
export const DIAGNOSTIC: { listening?: { id: string; title: string; p1: Part1Src }; reading?: ReadingTestSrc; writing?: WritingSrc } = { listening: DX_LISTENING, reading: DX_READING, writing: DX_WRITING };
