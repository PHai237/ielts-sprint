import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Files the service worker downloads on first visit: the app shell, the VSTEP data and the VSTEP MP3s flagged `precache` in
 * public/audio/vstep/manifest.json. The IELTS archive (public/data/{reading,listening,writing,speaking,manifest}.json,
 * public/audio/kokoro, public/audio/ielts-ai-dataset, public/media) is still deployed for reference but is never precached,
 * because the app no longer loads it.
 */
export const ARCHIVE_PATHS: RegExp[] = [/^audio\/(kokoro|ielts-ai-dataset)\//, /^media\//, /^data\/(reading|listening|writing|speaking|manifest)\.json$/];
export function precacheList(files: string[], vstepManifest: { parts?: Record<string, { file: string; precache?: boolean }> } | null): string[] {
  const core = new Set(Object.values(vstepManifest?.parts ?? {}).filter((p) => p.precache).map((p) => p.file));
  return files.filter((f) => !ARCHIVE_PATHS.some((re) => re.test(f)) && (!f.startsWith('audio/vstep/') || core.has(f)));
}

/** Cache this exact build, scoped to its Pages repository, including lazy data and the core MP3s. */
export function offline(): Plugin {
  let out: string;
  return {
    name: 'offline-build',
    apply: 'build',
    configResolved(config) { out = resolve(config.root, config.build.outDir); },
    closeBundle() {
      const walk = (dir: string): string[] => readdirSync(join(out, dir), { withFileTypes: true })
        .flatMap((entry) => entry.isDirectory() ? walk(`${dir}${entry.name}/`) : [`${dir}${entry.name}`]);
      // Pages' upload artifact excludes dotfiles (including .nojekyll). They are
      // host metadata, not offline resources: one missing file rejects addAll.
      const all = walk('').filter((f) => f !== 'sw.js' && !f.split('/').some((part) => part.startsWith('.')));
      const kokoroPath = join(out, 'audio/vstep/manifest.json');
      const files = precacheList(all, existsSync(kokoroPath) ? JSON.parse(readFileSync(kokoroPath, 'utf8')) : null);
      const hash = createHash('sha256');
      for (const f of files) hash.update(readFileSync(join(out, f)));
      writeFileSync(join(out, 'sw.js'), `
const PREFIX = 'vstep-sprint:' + self.registration.scope;
// Caches of the previous IELTS Sprint build on the same origin/scope are removed on activation (progress lives in localStorage, not here).
const LEGACY = ['ielts-sprint:' + self.registration.scope, 'ielts-sprint-audio:' + self.registration.scope];
const CACHE = PREFIX + '${hash.digest('hex').slice(0, 16)}';
// Learner-requested MP3 downloads live in their own cache so an app update never deletes them.
const AUDIO = 'vstep-sprint-audio:' + self.registration.scope;
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new URL(f, self.registration.scope).href))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith(PREFIX) && k !== CACHE) || LEGACY.some(l => k.startsWith(l))).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const url = event.request.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : event.request.url;
    let cached = await cache.match(url);
    if (!cached && new URL(url).pathname.endsWith('.mp3')) cached = await (await caches.open(AUDIO)).match(url);
    if (!cached) return fetch(event.request);
    const range = event.request.headers.get('range');
    if (range && new URL(url).pathname.endsWith('.mp3')) {
      const blob = await cached.blob();
      const match = /^bytes=(\\d*)-(\\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } });
      const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(Number(match[2]), blob.size - 1) : blob.size - 1;
      if (start >= blob.size || end < start) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } });
      return new Response(blob.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size, 'Content-Length': String(end - start + 1) } });
    }
    return cached;
  }));
});
`, 'utf8');
    },
  };
}
