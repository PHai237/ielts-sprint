/**
 * Validates the imported bank in public/data against the schema and content invariants.
 * Run `npm run import-data` first if the data files are missing.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { GrammarPoint, ListeningPart, ListeningTest, Manifest, ReadingPassage, ReadingTest, SpeakingSet, VocabEntry, WritingPrompt } from '../src/lib/schema';
import { gradeAnswer, withinWordLimit } from '../src/lib/scoring';

const DATA = join(process.cwd(), 'public/data');
const load = (f: string) => JSON.parse(readFileSync(join(DATA, f), 'utf8'));

describe('imported dataset', () => {
  it('data files exist', () => {
    for (const f of ['manifest.json', 'reading.json', 'listening.json', 'writing.json', 'speaking.json', 'vocab.json', 'grammar.json']) assert.ok(existsSync(join(DATA, f)), f);
  });
  const reading = z.object({ passages: z.array(ReadingPassage), tests: z.array(ReadingTest) }).parse(load('reading.json'));
  const listening = z.object({ parts: z.array(ListeningPart), tests: z.array(ListeningTest) }).parse(load('listening.json'));
  const manifest = Manifest.parse(load('manifest.json'));

  it('every file passes its schema', () => {
    z.array(WritingPrompt).parse(load('writing.json'));
    z.array(SpeakingSet).parse(load('speaking.json'));
    z.array(VocabEntry).parse(load('vocab.json'));
    z.array(GrammarPoint).parse(load('grammar.json'));
  });

  it('every question accepts its own answer key (choice keys exist, text keys fit the word limit)', () => {
    const qs = [...reading.passages.flatMap((p) => p.groups.flatMap((g) => g.questions)), ...listening.parts.flatMap((p) => p.groups.flatMap((g) => g.questions))];
    assert.ok(qs.length > 900);
    for (const q of qs) {
      if (q.format === 'choice') assert.ok(q.accepted.every((a) => q.options?.some((o) => o.key === a)), q.id);
      else assert.ok(q.accepted.every((a) => withinWordLimit(a, q.wordLimit)), q.id);
      assert.ok(gradeAnswer(q, q.accepted[0]).correct, `key of ${q.id} must grade as correct`);
    }
  });

  it('question ids are unique', () => {
    const ids = [...reading.passages.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => q.id))), ...listening.parts.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => q.id)))];
    assert.equal(new Set(ids).size, ids.length);
  });

  it('reading completion answers occur in the passage and evidence quotes are verbatim', () => {
    for (const p of reading.passages) {
      const text = p.sections.flatMap((s) => s.paragraphs.map((x) => x.text)).join(' ').toLowerCase();
      for (const q of p.groups.flatMap((g) => g.questions)) {
        if (q.format === 'text') assert.ok(q.accepted.some((a) => text.includes(a.toLowerCase())), q.id);
        if (q.evidence) assert.ok(text.includes(q.evidence.toLowerCase()), `evidence ${q.id}`);
        const ids = p.sections.flatMap((s) => s.paragraphs.map((x) => x.id));
        assert.ok(q.anchors?.every((a) => ids.includes(a)) ?? true, `anchor ${q.id}`);
      }
    }
  });

  it('listening cue lines exist and audio files are present', () => {
    for (const p of listening.parts) {
      for (const q of p.groups.flatMap((g) => g.questions)) if (q.cueLine !== undefined) assert.ok(q.cueLine < p.lines.length, q.id);
      if (p.audio.kind === 'file') assert.ok(existsSync(join(process.cwd(), 'public', p.audio.src)), p.audio.src);
    }
  });

  it('tests reference existing passages/parts and report their real question count', () => {
    const pids = new Set(reading.passages.map((p) => p.id));
    for (const t of reading.tests) {
      assert.ok(t.passageIds.every((id) => pids.has(id)));
      assert.equal(t.questionCount, reading.passages.filter((p) => t.passageIds.includes(p.id)).flatMap((p) => p.groups.flatMap((g) => g.questions)).length, t.id);
    }
    const lids = new Set(listening.parts.map((p) => p.id));
    for (const t of listening.tests) {
      assert.ok(t.partIds.every((id) => lids.has(id)));
      assert.equal(t.questionCount, listening.parts.filter((p) => t.partIds.includes(p.id)).flatMap((p) => p.groups.flatMap((g) => g.questions)).length, t.id);
    }
    assert.ok(reading.tests.some((t) => t.questionCount === 40 && t.format === 'academic'));
    assert.ok(reading.tests.some((t) => t.questionCount === 40 && t.format === 'general_training'));
    assert.ok(listening.tests.some((t) => t.questionCount === 40));
  });

  it('manifest counts match the files and pin source commits', () => {
    assert.equal(manifest.counts.readingPassages, reading.passages.length);
    assert.equal(manifest.counts.listeningParts, listening.parts.length);
    for (const s of manifest.sources) assert.match(s.commit, /^[0-9a-f]{40}$/);
  });

  it('every item records its licence and source commit', () => {
    for (const p of [...reading.passages, ...listening.parts]) {
      assert.ok(['CC0-1.0', 'CC-BY-4.0'].includes(p.source.license));
      assert.ok(p.source.commit);
    }
  });
  it('reviewed ambiguous stems and MP3 cues stay corrected', () => {
    const gt = reading.passages.find((p) => p.id === 'rp_gt_01_s1')!;
    assert.match(gt.groups.flatMap((g) => g.questions).find((q) => q.number === 1)!.prompt, /explicitly/);
    const p2 = listening.parts.find((p) => p.id === 'ls_t1_p2')!;
    assert.match(p2.groups.flatMap((g) => g.questions).find((q) => q.number === 13)!.prompt, /excluding accessible bays/);
    for (const p of listening.parts) {
      for (const q of p.groups.flatMap((g) => g.questions)) assert.notEqual(q.cueLine, undefined, q.id);
    }
    const mp3 = listening.parts.find((p) => p.id === 'aid-band8-test1-s1')!;
    const pickup = mp3.groups.flatMap((g) => g.questions).find((q) => q.number === 8)!;
    assert.match(mp3.lines[pickup.cueLine!]!.text, /morning pickup/);
  });
});
