import type { ListeningTestSrc, ReadingTestSrc } from './types';
import type { SpeakingSrc, WritingSrc } from './writing-types';
import { LISTENING_1 } from './listening-1';
import { READING_1 } from './reading-1';
import { SPEAKING_SETS } from './speaking';
import { WRITING_T1 } from './writing-t1';
import { WRITING_T2 } from './writing-t2';

export const LISTENING_TESTS: ListeningTestSrc[] = [LISTENING_1];
export const READING_TESTS: ReadingTestSrc[] = [READING_1];
export const WRITING: WritingSrc[] = [...WRITING_T1, ...WRITING_T2];
export const SPEAKING: SpeakingSrc[] = SPEAKING_SETS;
export const DIAGNOSTIC: { listening?: ListeningTestSrc; reading?: ReadingTestSrc; writing?: WritingSrc } = {};
