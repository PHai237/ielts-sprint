/**
 * Plays a listening script line by line with the browser's Web Speech API.
 * Each speaker gets a different voice when the device offers several English voices,
 * and a different pitch otherwise. This is synthetic practice audio — quality, accents
 * and the number of voices depend on the browser and operating system.
 */
export interface ScriptLine { speaker: string; text: string; pauseMs?: number }
export interface ScriptSpeaker { id: string; role: string; accent?: string }

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

export function englishVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
}

/** Voices load asynchronously in Chrome; resolve once they are available (or after a timeout). */
export function waitForVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (!speechSupported()) return Promise.resolve([]);
  const now = englishVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((res) => {
    const done = () => { window.speechSynthesis.removeEventListener('voiceschanged', done); res(englishVoices()); };
    window.speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, timeoutMs);
  });
}

const FEMALE = /female|samantha|victoria|karen|serena|kate|susan|zira|hazel|libby|sonia|moira|tessa|fiona|emma|aria|jenny|natasha|olivia|amy/i;
const MALE = /\bmale|daniel|alex|fred|david|mark|george|ryan|thomas|oliver|guy|william|arthur|lewis|james/i;
const ACCENT: Record<string, string> = { uk: 'en-gb', us: 'en-us', au: 'en-au', nz: 'en-nz', ie: 'en-ie', ca: 'en-ca', in: 'en-in' };

export function assignVoices(speakers: ScriptSpeaker[], voices: SpeechSynthesisVoice[]) {
  const used = new Set<string>();
  const out: Record<string, { voice?: SpeechSynthesisVoice; pitch: number }> = {};
  speakers.forEach((sp, i) => {
    const female = /female|woman|f_/i.test(sp.role);
    const male = /male|man|m_/i.test(sp.role) && !female;
    const want = ACCENT[sp.accent ?? ''] ?? 'en-gb';
    const score = (v: SpeechSynthesisVoice) =>
      (v.lang.toLowerCase().replace('_', '-').startsWith(want) ? 4 : 0) +
      (female && FEMALE.test(v.name) ? 3 : 0) + (male && MALE.test(v.name) ? 3 : 0) +
      (female && MALE.test(v.name) ? -3 : 0) + (male && FEMALE.test(v.name) ? -3 : 0) +
      (used.has(v.voiceURI) ? -5 : 0) + (v.localService ? 1 : 0);
    const best = [...voices].sort((a, b) => score(b) - score(a))[0];
    if (best) used.add(best.voiceURI);
    out[sp.id] = { ...(best ? { voice: best } : {}), pitch: female ? 1.12 : male ? 0.88 : 1 + ((i % 3) - 1) * 0.08 };
  });
  return out;
}

const NO_VOICE = 'Máy chưa có giọng đọc tiếng Anh nên không phát được. Cách khắc phục: dùng Chrome/Edge/Safari bản mới; trên Windows vào Settings → Time & Language → Speech để thêm giọng English; trên Android cài/bật “Speech Services by Google”. Hoặc chọn đề có file audio.';
export const SPEECH_ERROR_VI: Record<string, string> = {
  'synthesis-failed': NO_VOICE,
  'synthesis-unavailable': NO_VOICE,
  'language-unavailable': NO_VOICE,
  'voice-unavailable': NO_VOICE,
  'audio-busy': 'Thiết bị âm thanh đang bận. Đóng ứng dụng khác đang phát âm thanh rồi thử lại.',
  'not-allowed': 'Trình duyệt chặn phát âm thanh tự động. Bấm Phát lại một lần nữa.',
};

export interface PlayerOptions {
  rate: number;
  /** cap for scripted pauses (the narrator's "you have 30 seconds" pauses) */
  maxPauseMs: number;
  onLine: (index: number) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export class ScriptPlayer {
  private index = 0;
  private playing = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private voices: Record<string, { voice?: SpeechSynthesisVoice; pitch: number }> = {};
  private generation = 0;
  private guard: ReturnType<typeof setTimeout> | null = null;

  constructor(private lines: ScriptLine[], private speakers: ScriptSpeaker[], private opts: PlayerOptions) {}

  setRate(rate: number) { this.opts.rate = rate; }
  get position() { return this.index; }
  get isPlaying() { return this.playing; }

  async play(from = this.index) {
    if (!speechSupported()) { this.opts.onError('Trình duyệt này không hỗ trợ đọc văn bản (Web Speech API).'); return; }
    this.stopInternal();
    const gen = this.generation;
    const voices = await waitForVoices();
    if (gen !== this.generation) return;
    if (!voices.length) { this.opts.onError(NO_VOICE); return; }
    this.voices = assignVoices(this.speakers, voices);
    this.index = Math.max(0, Math.min(from, this.lines.length));
    this.playing = true;
    this.speakNext(gen);
  }

  /** Pausing stops after cancelling the current line; resume replays that line from its start. */
  pause() { this.stopInternal(); }
  stop() { this.stopInternal(); this.index = 0; }

  private stopInternal() {
    this.playing = false;
    this.generation++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.guard) clearTimeout(this.guard);
    this.guard = null;
    if (speechSupported()) window.speechSynthesis.cancel();
  }

  private speakNext(gen: number) {
    if (gen !== this.generation || !this.playing) return;
    if (this.index >= this.lines.length) { this.playing = false; this.opts.onEnd(); return; }
    const line = this.lines[this.index]!;
    this.opts.onLine(this.index);
    const u = new SpeechSynthesisUtterance(line.text);
    const v = this.voices[line.speaker];
    if (v?.voice) { u.voice = v.voice; u.lang = v.voice.lang; } else u.lang = 'en-GB';
    u.pitch = v?.pitch ?? 1;
    u.rate = this.opts.rate;
    let finished = false;
    const next = () => {
      if (finished || gen !== this.generation) return;
      finished = true;
      if (this.guard) clearTimeout(this.guard);
      this.guard = null;
      this.index++;
      const pause = Math.min(line.pauseMs ?? 250, this.opts.maxPauseMs);
      this.timer = setTimeout(() => this.speakNext(gen), pause);
    };
    u.onend = next;
    u.onerror = (e) => {
      if (gen !== this.generation) return;
      if (this.guard) clearTimeout(this.guard);
      this.guard = null;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      this.playing = false;
      this.opts.onError(SPEECH_ERROR_VI[e.error] ?? `Lỗi giọng đọc: ${e.error}`);
    };
    // Safety net: some engines never fire onend. Estimate ~14 chars/s at rate 1.
    this.guard = setTimeout(() => {
      if (gen !== this.generation || finished) return;
      // Do not skip unheard dialogue or overlap a slow utterance.
      this.stopInternal();
      this.opts.onError('Giọng đọc không phản hồi. Bấm Phát để thử lại câu thoại này.');
    }, Math.max(15000, (line.text.length / 8 / this.opts.rate) * 1000 + 10000));
    window.speechSynthesis.speak(u);
  }
}

/** Speak a single word or sentence (vocabulary pronunciation). */
export function speak(text: string, rate = 0.9) {
  if (!speechSupported()) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = englishVoices().find((x) => /en-gb/i.test(x.lang)) ?? englishVoices()[0];
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
  u.rate = rate;
  window.speechSynthesis.speak(u);
  return true;
}
