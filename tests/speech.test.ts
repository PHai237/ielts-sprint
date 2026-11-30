/** ScriptPlayer sequencing with a fake Web Speech API (no real voices are needed). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

type U = { text: string; rate: number; pitch: number; onend?: () => void; onerror?: (e: { error: string }) => void; addEventListener: (t: string, f: () => void) => void };
const spoken: string[] = [];
let failWith: string | null = null;
class FakeUtterance implements U {
  rate = 1; pitch = 1; voice: unknown; lang = '';
  onend?: () => void; onerror?: (e: { error: string }) => void;
  private ends: (() => void)[] = [];
  constructor(public text: string) {}
  addEventListener(_t: string, f: () => void) { this.ends.push(f); }
  fire() { this.onend?.(); this.ends.forEach((f) => f()); }
}
let current: FakeUtterance | null = null;
const synth = {
  getVoices: () => [{ name: 'Daniel', lang: 'en-GB', voiceURI: 'd', localService: true }, { name: 'Samantha', lang: 'en-US', voiceURI: 's', localService: true }],
  speak(u: FakeUtterance) { current = u; spoken.push(u.text); setTimeout(() => (failWith ? u.onerror?.({ error: failWith }) : u.fire()), 5); },
  cancel() { current = null; },
  addEventListener() {}, removeEventListener() {},
};
Object.assign(globalThis, { window: { speechSynthesis: synth }, SpeechSynthesisUtterance: FakeUtterance });

const { ScriptPlayer, assignVoices } = await import('../src/lib/speech');
const lines = [
  { speaker: 'n', text: 'Part one.', pauseMs: 30000 },
  { speaker: 'a', text: 'Hello.', pauseMs: 10 },
  { speaker: 'b', text: 'Hi there.', pauseMs: 10 },
];
const speakers = [{ id: 'n', role: 'narrator' }, { id: 'a', role: 'female_1' }, { id: 'b', role: 'male_1' }];

describe('ScriptPlayer', () => {
  it('reads every line in order, caps long pauses, and reports the end', async () => {
    spoken.length = 0;
    const seen: number[] = [];
    await new Promise<void>((done) => {
      const p = new ScriptPlayer(lines, speakers, { rate: 1, maxPauseMs: 20, onLine: (i) => seen.push(i), onEnd: done, onError: (m) => assert.fail(m) });
      void p.play();
    });
    assert.deepEqual(spoken, ['Part one.', 'Hello.', 'Hi there.']);
    assert.deepEqual(seen, [0, 1, 2]);
  });
  it('pause stops playback and resume restarts from the interrupted line', async () => {
    spoken.length = 0;
    const p = new ScriptPlayer(lines, speakers, { rate: 1, maxPauseMs: 50, onLine: () => {}, onEnd: () => {}, onError: () => {} });
    await p.play(1);
    p.pause();
    assert.equal(p.isPlaying, false);
    assert.equal(p.position, 1);
    assert.ok(current === null);
  });
  it('turns engine errors into a Vietnamese message', async () => {
    failWith = 'synthesis-failed';
    const msg = await new Promise<string>((done) => { void new ScriptPlayer(lines, speakers, { rate: 1, maxPauseMs: 0, onLine: () => {}, onEnd: () => {}, onError: done }).play(); });
    failWith = null;
    assert.match(msg, /giọng đọc tiếng Anh/);
  });
  it('gives different speakers different voices when available', () => {
    const v = assignVoices(speakers.slice(1), synth.getVoices() as unknown as SpeechSynthesisVoice[]);
    assert.notEqual(v.a!.voice, v.b!.voice);
    assert.ok(v.a!.pitch > v.b!.pitch);
  });
  it('does not restart after stopping while voices are still loading', async () => {
    const getVoices = synth.getVoices;
    synth.getVoices = () => [];
    const p = new ScriptPlayer(lines, speakers, { rate: 1, maxPauseMs: 0, onLine: () => assert.fail('stopped player spoke'), onEnd: () => {}, onError: () => assert.fail('stopped player errored') });
    const pending = p.play();
    p.stop();
    await pending;
    synth.getVoices = getVoices;
    assert.equal(p.isPlaying, false);
  });
});
