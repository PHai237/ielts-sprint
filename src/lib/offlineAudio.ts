import { asset } from './base';

/**
 * Opt-in offline copies of the static listening MP3s.
 *
 * The service worker precaches the app shell, data and a few core MP3s only. Everything else is downloaded here, on
 * the learner's request, into a SEPARATE cache that the worker never deletes on update. File names carry a content hash
 * (audio/kokoro/<part>.<hash>.mp3), so a cached entry is always the exact file the current build refers to.
 */
export interface AudioCacheState { cached: number; total: number }

const scope = () => new URL('./', document.baseURI).href;
export const AUDIO_CACHE = () => `ielts-sprint-audio:${scope()}`;
const absolute = (src: string) => new URL(asset(src), document.baseURI).href;

export const audioCacheSupported = () => typeof caches !== 'undefined' && 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;

/** null = the browser cannot keep offline copies (no service worker control, e.g. dev server or first visit). */
export async function audioCacheState(srcs: string[]): Promise<AudioCacheState | null> {
  if (!audioCacheSupported()) return null;
  let cached = 0;
  for (const src of srcs) if (await caches.match(absolute(src))) cached++;
  return { cached, total: srcs.length };
}

export async function downloadAudio(srcs: string[], onProgress: (done: number) => void): Promise<void> {
  const cache = await caches.open(AUDIO_CACHE());
  let done = 0;
  for (const src of srcs) {
    const url = absolute(src);
    if (!(await caches.match(url))) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} khi tải ${src}`);
      await cache.put(url, res);
    }
    onProgress(++done);
  }
}

/** Drop cached audio that no part in the current data refers to any more (called after a successful download). */
export async function pruneAudioCache(valid: string[]): Promise<void> {
  if (typeof caches === 'undefined') return;
  const keep = new Set(valid.map(absolute));
  const cache = await caches.open(AUDIO_CACHE());
  for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
}
