/**
 * Static listening audio: files exist, hashes and timestamps are valid, the transcript they were rendered from is the
 * transcript in the data, and the service worker does not precache the whole bank.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { precacheList } from '../scripts/offline';
import type { ListeningPart } from '../src/lib/schema';

const ROOT = process.cwd();
const data: { parts: ListeningPart[]; tests: { id: string; partIds: string[]; audioKind: string }[] } = JSON.parse(readFileSync(join(ROOT, 'public/data/listening.json'), 'utf8'));
const mfPath = join(ROOT, 'public/audio/kokoro/manifest.json');
const mf = existsSync(mfPath) ? JSON.parse(readFileSync(mfPath, 'utf8')) : { parts: {} };
type Entry = { file: string; bytes: number; durationSec: number; mp3Sha256: string; transcriptSha256: string; lineTimes: [number, number][]; holds: { at: number; ms: number }[]; precache?: boolean; voices: Record<string, string> };
const entries = Object.entries(mf.parts as Record<string, Entry>);
const hash = (lines: { speaker: string; text: string }[]) =>
  createHash('sha256').update('[' + lines.map((l) => `[${JSON.stringify(l.speaker)}, ${JSON.stringify(l.text)}]`).join(', ') + ']', 'utf8').digest('hex');

describe('static listening audio', () => {
  it('has rendered parts (pipeline output present)', () => assert.ok(entries.length >= 2));

  it('every manifest entry points at an existing, unmodified MP3 within size limits', () => {
    for (const [id, e] of entries) {
      const f = join(ROOT, 'public', e.file);
      assert.ok(existsSync(f), `${id}: ${e.file} missing`);
      assert.equal(statSync(f).size, e.bytes, `${id}: size`);
      assert.equal(createHash('sha256').update(readFileSync(f)).digest('hex'), e.mp3Sha256, `${id}: sha256`);
      assert.ok(e.bytes < 6 * 1024 * 1024, `${id}: ${e.bytes} bytes is too large for one part`);
      assert.match(e.file, /^audio\/kokoro\/[\w-]+\.[0-9a-f]{8}\.mp3$/);
    }
  });

  it('timestamps are valid: one per transcript line, ordered, inside the file duration', () => {
    for (const [id, e] of entries) {
      const part = data.parts.find((p) => p.id === id);
      assert.ok(part, id);
      assert.equal(e.lineTimes.length, part!.lines.length, id);
      let prev = 0;
      for (const [s, t] of e.lineTimes) {
        assert.ok(s >= prev - 0.01 && t > s, `${id}: ${s}-${t}`);
        assert.ok(t <= e.durationSec + 0.5, `${id}: line ends after the file`);
        prev = t;
      }
      for (const h of e.holds) assert.ok(h.at > 0 && h.at < e.durationSec && h.ms > 0 && h.ms <= 60000, `${id}: hold`);
    }
  });

  it('each answer cue line has audio at a real timestamp', () => {
    for (const p of data.parts.filter((x) => x.audio.kind === 'file' && x.audio.engine === 'kokoro')) {
      const times = (p.audio as { lineTimes?: [number, number][] }).lineTimes!;
      for (const q of p.groups.flatMap((g) => g.questions)) if (q.cueLine !== undefined) assert.ok(times[q.cueLine], `${q.id}: cue line ${q.cueLine} has no timestamp`);
    }
  });

  it('audio is only attached to parts whose transcript is exactly what was rendered (no stale audio)', () => {
    for (const p of data.parts.filter((x) => x.audio.kind === 'file' && x.audio.engine === 'kokoro')) {
      const e = mf.parts[p.id] as Entry;
      assert.ok(e, `${p.id} not in manifest`);
      assert.equal(e.transcriptSha256, hash(p.lines), `${p.id}: transcript changed after rendering`);
      assert.equal((p.audio as { src: string }).src, e.file);
    }
  });

  it('every speaker has its own voice and the narrator is the same voice everywhere', () => {
    for (const [id, e] of entries) {
      const voices = Object.values(e.voices);
      assert.equal(new Set(voices).size, voices.length, `${id}: shared voice`);
      assert.equal(e.voices.narrator, 'af_heart', id);
    }
  });

  it('the service worker precaches only flagged core MP3s, not the whole Kokoro bank', () => {
    const files = ['index.html', 'data/listening.json', 'audio/ielts-ai-dataset/aid-mock1/section-1.mp3', ...entries.map(([, e]) => e.file), 'audio/kokoro/manifest.json'];
    const pre = precacheList(files, mf);
    assert.ok(pre.includes('audio/ielts-ai-dataset/aid-mock1/section-1.mp3'), 'original MP3 kept');
    const kokoroPre = pre.filter((f) => f.startsWith('audio/kokoro/') && f.endsWith('.mp3'));
    assert.deepEqual(kokoroPre.sort(), entries.filter(([, e]) => e.precache).map(([, e]) => e.file).sort());
    const mb = kokoroPre.reduce((n, f) => n + statSync(join(ROOT, 'public', f)).size, 0) / 1048576;
    assert.ok(mb < 8, `precached Kokoro audio is ${mb.toFixed(1)} MB`);
  });

  it('a test is "file" only when every part has audio, "mixed" when some do', () => {
    for (const t of data.tests) {
      const kinds = new Set(t.partIds.map((id) => data.parts.find((p) => p.id === id)!.audio.kind));
      assert.equal(t.audioKind, kinds.size > 1 ? 'mixed' : [...kinds][0]);
    }
  });
});
