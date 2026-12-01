import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
