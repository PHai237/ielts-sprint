import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACADEMIC_READING_TABLE, GENERAL_READING_TABLE, LISTENING_TABLE, OFFICIAL_ANCHORS, listeningBand, overallBand, readingBand } from '../src/lib/bands';
import { countWords, gradeAnswer, normaliseAnswer, withinWordLimit } from '../src/lib/scoring';

const text = (accepted: string[], maxWords?: number, numbersAllowed = true) => ({
  format: 'text' as const, accepted, ...(maxWords ? { wordLimit: { maxWords, numbersAllowed } } : {}),
});

describe('normalisation', () => {
  it('ignores case, outer punctuation, curly quotes and extra spaces', () => {
    assert.equal(normaliseAnswer('  The  River. '), 'the river');
    assert.equal(normaliseAnswer('“Okafor”'), 'okafor');
    assert.equal(normaliseAnswer('children’s'), "children's");
  });
  it('keeps inner punctuation that changes the answer', () => {
    assert.equal(normaliseAnswer('6.45'), '6.45');
    assert.equal(normaliseAnswer('1,500'), '1,500');
  });
});

describe('word limits', () => {
  it('counts hyphenated words as one word', () => assert.equal(countWords('twenty-four hours'), 2));
  it('allows one number on top of the word limit when the instruction says AND/OR A NUMBER', () => {
    assert.ok(withinWordLimit('28 days', { maxWords: 1, numbersAllowed: true }));
    assert.ok(!withinWordLimit('28 sunny days', { maxWords: 1, numbersAllowed: true }));
    assert.ok(!withinWordLimit('28 30', { maxWords: 2, numbersAllowed: true }));
  });
  it('counts numbers as words when numbers are not mentioned', () => {
    assert.ok(!withinWordLimit('28 days', { maxWords: 1, numbersAllowed: false }));
  });
  it('marks a correct word wrong when the answer breaks the limit', () => {
    const r = gradeAnswer(text(['sites'], 1), 'suitable sites');
    assert.equal(r.correct, false);
    assert.ok(r.diagnoses.includes('over_limit'));
  });
});

describe('text answers are exact, never fuzzy', () => {
  it('accepts listed variants after normalisation', () => {
    assert.ok(gradeAnswer(text(['1,500', '1500'], 2), '1500').correct);
    assert.ok(gradeAnswer(text(['fish species'], 2), 'Fish Species').correct);
  });
  it('rejects a misspelling but diagnoses it', () => {
    const r = gradeAnswer(text(['daylighting'], 3), 'daylightning');
    assert.equal(r.correct, false);
    assert.deepEqual(r.diagnoses, ['spelling']);
  });
  it('rejects one-letter misspellings of short words too', () => {
    const r = gradeAnswer(text(['okafor'], 1), 'okafur');
    assert.equal(r.correct, false);
    assert.ok(r.diagnoses.includes('spelling'));
  });
  it('diagnoses singular/plural errors', () => {
    const r = gradeAnswer(text(['mallards'], 3), 'mallard');
    assert.equal(r.correct, false);
    assert.ok(r.diagnoses.includes('plural'));
  });
  it('diagnoses an extra article', () => {
    const r = gradeAnswer(text(['invitation'], 2), 'an invitation');
    assert.equal(r.correct, false);
    assert.ok(r.diagnoses.includes('article'));
  });
  it('diagnoses number format', () => {
    const r = gradeAnswer(text(['86', '£86'], 1), '86 pounds');
    assert.equal(r.correct, false);
    assert.ok(r.diagnoses.includes('number_format'));
  });
  it('treats an empty answer as wrong', () => {
    assert.deepEqual(gradeAnswer(text(['x']), '   ').diagnoses, ['empty']);
  });
});

describe('choice answers', () => {
  const q = { format: 'choice' as const, accepted: ['NOT GIVEN'] };
  it('matches the key case-insensitively', () => assert.ok(gradeAnswer(q, 'not given').correct));
  it('rejects other keys', () => assert.equal(gradeAnswer(q, 'FALSE').correct, false));
});

describe('band conversion', () => {
  it('passes through every official ielts.org anchor', () => {
    for (const [raw, band] of Object.entries(OFFICIAL_ANCHORS.listening)) assert.equal(listeningBand(Number(raw)), band, `L ${raw}`);
    for (const [raw, band] of Object.entries(OFFICIAL_ANCHORS.academic)) assert.equal(readingBand(Number(raw), 'academic'), band, `AR ${raw}`);
    for (const [raw, band] of Object.entries(OFFICIAL_ANCHORS.general_training)) assert.equal(readingBand(Number(raw), 'general_training'), band, `GT ${raw}`);
  });
  it('Academic and General Training differ for the same raw score', () => {
    assert.equal(readingBand(30, 'academic'), 7);
    assert.equal(readingBand(30, 'general_training'), 6);
  });
  it('is monotonic and covers 0–40', () => {
    for (const fn of [listeningBand, (r: number) => readingBand(r, 'academic'), (r: number) => readingBand(r, 'general_training')]) {
      let prev = -1;
      for (let r = 0; r <= 40; r++) { const b = fn(r); assert.ok(b >= prev); prev = b; }
      assert.equal(fn(40), 9);
      assert.equal(fn(0), 0);
    }
  });
  it('tables are sorted descending', () => {
    for (const t of [LISTENING_TABLE, ACADEMIC_READING_TABLE, GENERAL_READING_TABLE]) {
      for (let i = 1; i < t.length; i++) assert.ok(t[i]![0] < t[i - 1]![0] && t[i]![1] < t[i - 1]![1]);
    }
  });
  it('rejects impossible raw scores', () => {
    assert.throws(() => listeningBand(41));
    assert.throws(() => listeningBand(12.5));
  });
});

describe('overall band rounding (ielts.org examples)', () => {
  it('6.25 → 6.5', () => assert.equal(overallBand({ listening: 6.5, reading: 6.5, writing: 5, speaking: 7 }), 6.5));
  it('3.875 → 4.0', () => assert.equal(overallBand({ listening: 4, reading: 3.5, writing: 4, speaking: 4 }), 4));
  it('6.125 → 6.0', () => assert.equal(overallBand({ listening: 6.5, reading: 6, writing: 6, speaking: 6 }), 6));
  it('.75 rounds up to the next whole band', () => assert.equal(overallBand({ listening: 6, reading: 6, writing: 5.5, speaking: 5.5 }), 6));
  it('.625 rounds to .5', () => assert.equal(overallBand({ listening: 5.5, reading: 5.5, writing: 5.5, speaking: 6 }), 5.5));
  it('returns null unless all four skills have a band', () => {
    assert.equal(overallBand({ listening: 6, reading: 6, writing: 6 }), null);
    assert.equal(overallBand({ listening: 6, reading: 6, writing: 6, speaking: null }), null);
  });
  it('rejects bands that are not multiples of 0.5', () => {
    assert.equal(overallBand({ listening: 6.3, reading: 6, writing: 6, speaking: 6 }), null);
  });
});
