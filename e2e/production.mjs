/** Strict Pages subpath host: no root asset fallback. Also checks a cold offline reload. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(process.env.DIST_DIR ?? 'dist');
const prefix = '/ielts-sprint/';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
let updateRevision = false;
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith(prefix)) throw new Error('outside prefix');
    // Match upload-pages-artifact: dotfiles are absent even if present in dist.
    if (path.slice(prefix.length).split('/').some(p => p.startsWith('.'))) throw new Error('Pages excludes dotfiles');
    const file = resolve(root, decodeURIComponent(path.slice(prefix.length)) || 'index.html');
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error('not a file');
    let body = await readFile(file);
    if (updateRevision && path === `${prefix}sw.js`) body = Buffer.from(body.toString().replace("const CACHE = PREFIX + '", "const CACHE = PREFIX + 'qa-update-"));
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
    res.end(body);
  } catch { console.error(`[HTTP 404] ${req.url}`); res.writeHead(404); res.end('Not found'); }
});
const log = message => console.log(`[${new Date().toISOString()}] ${message}`);
async function bounded(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    })]);
  } finally { clearTimeout(timer); }
}
let browser;
let base;
let activePage;
let cleaning;
function cleanup() {
  return cleaning ??= (async () => {
    log('Cleanup: closing Chromium');
    try { if (browser) await bounded(browser.close(), 10000, 'Chromium close'); }
    finally {
      log('Cleanup: closing HTTP server');
      server.closeAllConnections();
      if (server.listening) await bounded(new Promise((done, reject) => server.close(e => e ? reject(e) : done())), 5000, 'HTTP server close');
      log('Cleanup: finished');
    }
  })();
}
const watchdog = setTimeout(() => {
  console.error('Production suite exceeded 240 seconds');
  // Leave time for cleanup before the Actions step's five-minute limit.
  void cleanup().finally(() => process.exit(1));
}, 240000);
let passed = 0;
const check = async (name, fn) => {
  const start = Date.now();
  log(`START ${name}`);
  try {
    await bounded(fn(), 90000, name);
    passed++; log(`PASS ${name} (${Date.now() - start}ms)`);
  } catch (error) { log(`FAIL ${name} (${Date.now() - start}ms)`); throw error; }
};
try {
  log(`Starting HTTP server from ${root}`);
  await bounded(new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); }), 10000, 'HTTP server startup');
  base = `http://127.0.0.1:${server.address().port}${prefix}`;
  log(`HTTP server ready: ${base}; launching Chromium`);
  browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--autoplay-policy=no-user-gesture-required'], timeout: 30000 });
  log('Chromium launched');
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  activePage = page;
  page.setDefaultTimeout(15000);
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) log(`Browser ${m.type()}: ${m.text()}`); });
  ctx.on('serviceworker', w => log(`Service Worker discovered: ${w.url()}`));
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await check('Pages subpath: onboarding, lazy data, CSS, images and MP3', async () => {
    await page.goto(base);
    await page.getByRole('button', { name: 'Vào trang tổng quan' }).click();
    await page.waitForSelector('text=Còn lại đến ngày thi');
    log('Waiting for Service Worker activation (20s maximum)');
    const registration = await bounded(page.evaluate(() => navigator.serviceWorker.ready.then(r => ({ scope: r.scope, state: r.active?.state }))), 20000, 'Service Worker ready');
    log(`Service Worker ready: ${JSON.stringify(registration)}; waiting for controller`);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    log('Service Worker controls the page');
    await page.goto(`${base}#/listening/vl_02?part=1`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    const data = await page.evaluate(async () => Promise.all(['vstep-manifest', 'vstep-reading', 'vstep-listening', 'vstep-writing', 'vstep-speaking', 'vocab', 'grammar'].map(async n => (await fetch(`./data/${n}.json`)).ok)));
    assert.ok(data.every(Boolean), 'all lazily loaded data files are served under the Pages subpath');
    assert.equal(await page.locator('link[rel=stylesheet]').count(), 1);
  });
  await check('practice MP3 can replay after reaching its end', async () => {
    await page.evaluate(() => { const a = document.querySelector('audio'); a.currentTime = a.duration - 0.1; });
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime === 0);
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
  });
  await check('VSTEP MP3: practice rewind by lines, exam question-reading hold, offline precache of the VSTEP bank only', async () => {
    const bank = JSON.parse(await readFile(resolve('public/data/vstep-listening.json'), 'utf8'));
    const p1 = bank.parts.find(x => x.id === 'vl_01_p1');
    assert.equal(p1.audio.engine, 'kokoro');
    // practice: play, jump into the middle, "Lùi 2 câu" lands exactly on a line start
    await page.goto(`${base}#/listening/vl_01?part=1`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    const target = p1.audio.lineTimes[14][0] + 0.5;
    await page.evaluate(t => { document.querySelector('audio').currentTime = t; }, target);
    await page.getByRole('button', { name: 'Lùi 2 câu', exact: true }).click();
    const landed = await page.evaluate(() => document.querySelector('audio').currentTime);
    assert.ok(p1.audio.lineTimes.some(([s]) => Math.abs(s - landed) < 0.05), `landed at ${landed}, not on a line start`);
    assert.ok(landed < target - 1);
    // The seek generated by a cue button must not erase the end of that clip.
    await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài', exact: true }).click();
    await page.getByRole('button', { name: 'Nghe lại câu này', exact: true }).first().click();
    const cue = p1.groups.flatMap(g => g.questions).find(q => q.cueLine !== undefined).cueLine;
    await page.waitForFunction(t => Math.abs(document.querySelector('audio').currentTime - t) < 1, p1.audio.lineTimes[cue][0]);
    await page.evaluate(t => { const a = document.querySelector('audio'); a.currentTime = t - 0.2; }, p1.audio.lineTimes[cue][1]);
    // A user seek intentionally clears the clip stop; click again to test the real programmatic seek.
    await page.getByRole('button', { name: 'Nghe lại câu này', exact: true }).first().click();
    await page.waitForFunction(() => !document.querySelector('audio')?.paused);
    await page.waitForFunction(() => document.querySelector('audio')?.paused, null, { timeout: 20000 });
    const clipEnd = await page.evaluate(() => document.querySelector('audio').currentTime);
    assert.ok(Math.abs(clipEnd - p1.audio.lineTimes[cue][1]) < 0.8, `cue clip ended at ${clipEnd}`);
    // exam: reaching the question-reading point pauses the audio and shows the countdown (audio is not skippable)
    await page.goto(`${base}#/listening/vl_01?part=1&mode=mock`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    assert.equal(await page.getByText('Transcript ·', { exact: false }).count(), 0);
    await page.getByRole('button', { name: 'Bắt đầu nghe', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    await page.evaluate(t => { document.querySelector('audio').currentTime = t; }, p1.audio.holds[0].at - 0.5);
    await page.getByText(/Thời gian đọc câu hỏi — còn \d+ giây/).waitFor();
    assert.equal(await page.evaluate(() => document.querySelector('audio').paused), true);
    const holdEnd = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vstep-sprint:v1')).inProgress).find(s => s.key.includes('listening:vl_01#1:mock')).extra.holdEnd);
    await page.reload();
    await page.getByRole('button', { name: /Tiếp tục phát/ }).click();
    await page.getByText(/Thời gian đọc câu hỏi — còn \d+ giây/).waitFor();
    assert.equal(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vstep-sprint:v1')).inProgress).find(s => s.key.includes('listening:vl_01#1:mock')).extra.holdEnd), holdEnd);
    // offline copy: the whole (small) VSTEP bank is precached, the IELTS archive is deployed but never cached
    await page.goto(`${base}#/listening`);
    await page.getByText('Đã tải về máy').first().waitFor();
    const cached = src => page.evaluate(async s => !!(await caches.match(new URL(s, document.baseURI).href)), src);
    for (const part of bank.parts.filter(x => x.audio.kind === 'file')) assert.equal(await cached(part.audio.src), true, `${part.id} precached`);
    assert.equal(await cached('audio/ielts-ai-dataset/aid-mock1/section-1.mp3'), false, 'IELTS archive audio must not be precached');
    assert.equal(await cached('data/reading.json'), false, 'IELTS archive data must not be precached');
    await ctx.setOffline(true);
    await page.goto(`${base}#/listening/vl_01?part=2`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    await ctx.setOffline(false);
  });
  await check('offline cold reload and all main routes (including unvisited data)', async () => {
    await ctx.setOffline(true);
    for (const route of ['/reading', '/writing', '/speaking', '/vocab', '/grammar', '/mock', '/plan', '/format', '/sources', '/diagnostic', '/settings']) {
      log(`Offline route: ${route}`);
      await page.goto(`${base}#${route}`);
      await page.waitForTimeout(200);
      assert.equal(await page.getByText(/Không tải được dữ liệu/).count(), 0, route);
      assert.ok(await page.locator('h1').textContent(), route);
    }
    await page.goto(`${base}#/listening/vl_02?part=2`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    const ranges = await page.evaluate(async () => {
      const path = document.querySelector('audio').src;
      const first = await fetch(path, { headers: { Range: 'bytes=0-99' } });
      const last = await fetch(path, { headers: { Range: 'bytes=-100' } });
      return [first.status, (await first.arrayBuffer()).byteLength, last.status, (await last.arrayBuffer()).byteLength];
    });
    assert.deepEqual(ranges, [206, 100, 206, 100]);
    assert.deepEqual(errors, []);
    await ctx.setOffline(false);
  });
  await check('native speech voice availability is measured', async () => {
    await page.waitForTimeout(1600);
    const voices = await page.evaluate(() => speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)).map(v => ({ name: v.name, lang: v.lang, local: v.localService })));
    console.log(`    Native English voices: ${JSON.stringify(voices)}`);
    // Availability is a measurement, not a claim that pronunciation was heard and approved.
  });
  await check('a missing MP3 offline explains the problem and offers browser speech', async () => {
    const src = JSON.parse(await readFile(resolve('public/data/vstep-listening.json'), 'utf8')).parts.find(x => x.id === 'vl_02_p3a').audio.src;
    await page.evaluate(async s => { for (const k of await caches.keys()) await (await caches.open(k)).delete(new URL(s, document.baseURI).href); }, src);
    await ctx.setOffline(true);
    await page.goto(`${base}#/listening/vl_02?part=3`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByText(/Bạn đang ngoại tuyến và audio này chưa tải về máy/).waitFor();
    assert.equal(await page.locator('audio').count(), 0);
    await page.getByRole('button', { name: 'Phát', exact: true }).waitFor();
    await ctx.setOffline(false);
  });
  await check('updated worker activates, removes the old shell and every legacy IELTS cache, preserves progress and downloaded audio', async () => {
    const saved = await page.evaluate(() => localStorage.getItem('vstep-sprint:v1'));
    // caches left by the previous IELTS Sprint build on the same scope, and one learner-downloaded MP3 that must survive
    await page.evaluate(async () => {
      const scope = new URL('./', document.baseURI).href;
      await (await caches.open('ielts-sprint:' + scope + 'oldhash')).put(new URL('./legacy.txt', scope).href, new Response('old'));
      await (await caches.open('ielts-sprint-audio:' + scope)).put(new URL('./legacy.mp3', scope).href, new Response('old'));
      await (await caches.open('vstep-sprint-audio:' + scope)).put(new URL('./downloaded.mp3', scope).href, new Response('keep'));
    });
    const old = await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('vstep-sprint:')));
    assert.equal(old.length, 1);
    updateRevision = true;
    log('Requesting worker update; waiting for installed worker (20s maximum)');
    await bounded(page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      if (!r) throw new Error('missing registration');
      await r.update();
    }), 20000, 'worker update request');
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, null, { timeout: 20000 });
    log('Updated worker is waiting; closing old controlled tab');
    await page.close();
    // A waiting worker activates only when no page controlled by the old worker is open: probe from a page OUTSIDE the worker scope
    // (same origin, so the Cache API is shared, but never controlled) until activation and clean-up have finished.
    const probe = await ctx.newPage();
    activePage = probe;
    await probe.goto(new URL('/qa-probe', base).href).catch(() => {});
    const state = await bounded(probe.evaluate(async () => {
      for (let i = 0; i < 150; i++) { // up to 15 s
        const all = await caches.keys();
        const keys = all.filter(k => k.startsWith('vstep-sprint:'));
        if (keys.length === 1 && keys[0].includes('qa-update-') && !all.some(k => k.startsWith('ielts-sprint'))) return { ok: true, all };
        await new Promise(r => setTimeout(r, 100));
      }
      return { ok: false, all: await caches.keys() };
    }), 20000, 'updated worker activation and legacy cache clean-up');
    assert.equal(state.ok, true, `old shell and legacy IELTS caches removed after activation; caches left: ${JSON.stringify(state.all)}`);
    await probe.close();
    const fresh = await ctx.newPage();
    activePage = fresh;
    fresh.setDefaultTimeout(15000);
    await fresh.goto(`${base}#/listening`);
    await bounded(fresh.evaluate(() => navigator.serviceWorker.ready.then(() => true)), 20000, 'updated worker ready');
    await fresh.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    assert.equal(await fresh.evaluate(() => localStorage.getItem('vstep-sprint:v1')), saved);
    assert.equal(await fresh.evaluate(async () => !!(await caches.match(new URL('./downloaded.mp3', new URL('./', document.baseURI)).href))), true, 'downloaded audio preserved');
    const p2 = JSON.parse(await readFile(resolve('public/data/vstep-listening.json'), 'utf8')).parts.find(p => p.id === 'vl_01_p2a');
    assert.equal(await fresh.evaluate(async src => !!(await caches.match(new URL(src, document.baseURI).href)), p2.audio.src), true);
    await ctx.setOffline(true);
    await fresh.goto(`${base}#/listening/vl_01?part=3`);
    await fresh.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await fresh.getByRole('button', { name: 'Phát', exact: true }).click();
    await fresh.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    await ctx.setOffline(false);
    log('Updated worker controls page; old shell and legacy caches removed, progress and audio preserved');
  });
  await ctx.close();

  const speechCtx = await browser.newContext();
  await speechCtx.addInitScript(() => {
    window.spoken = [];
    window.autoSpeech = false;
    const voice = { name: 'Test English', lang: 'en-GB', voiceURI: 'test', localService: true };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [voice], addEventListener() {}, removeEventListener() {},
      cancel() { window.utterance = null; },
      speak(u) { window.utterance = u; window.spoken.push({ text: u.text, lang: u.lang }); if (window.autoSpeech) setTimeout(() => u.onend?.(), 1); },
    } });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  });
  const p = await speechCtx.newPage();
  activePage = p;
  p.setDefaultTimeout(15000);
  await p.goto(base);
  await p.getByRole('button', { name: 'Vào trang tổng quan' }).click();
  await check('speech practice: English, order, pause, back two lines, resume, replay', async () => {
    await p.goto(`${base}#/listening/vl_01?part=1&audio=speech`);
    await p.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await p.getByRole('button', { name: 'Phát', exact: true }).click();
    for (let i = 0; i < 4; i++) {
      await p.waitForFunction(n => window.spoken.length === n, i + 1);
      await p.evaluate(() => window.utterance.onend());
    }
    await p.waitForFunction(() => window.spoken.length === 5);
    await p.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
    await p.getByRole('button', { name: 'Lùi 2 câu', exact: true }).click();
    await p.getByRole('button', { name: 'Phát', exact: true }).click();
    assert.ok(await p.evaluate(() => window.spoken.at(-1).text === window.spoken[2].text));
    assert.ok(await p.evaluate(() => window.spoken.every(u => u.lang === 'en-GB')));
    await p.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
    await p.evaluate(() => { window.autoSpeech = true; });
    await p.getByRole('button', { name: 'Phát', exact: true }).click();
    await p.getByRole('button', { name: 'Phát', exact: true }).waitFor({ timeout: 30000 });
    const before = await p.evaluate(() => window.spoken.length);
    await p.getByRole('button', { name: 'Phát', exact: true }).click();
    await p.waitForFunction(n => window.spoken.length > n, before);
    assert.match(await p.evaluate(() => window.spoken[window.spoken.length - 1].text), /^Part one/);
  });
  await check('mock: advance parts once, hide transcript, review timer then auto-submit', async () => {
    await p.goto(`${base}#/listening/vl_01?mode=mock&audio=speech`);
    await p.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await p.evaluate(() => { window.autoSpeech = true; window.spoken = []; });
    await p.clock.install();
    await p.getByRole('button', { name: 'Bắt đầu nghe', exact: true }).click();
    assert.equal(await p.getByText('Transcript ·', { exact: false }).count(), 0);
    assert.equal(await p.getByRole('button', { name: 'Tạm dừng' }).count(), 0);
    for (let i = 0; i < 600; i++) {
      if (await p.getByText('Đã phát xong — kiểm tra lại đáp án').count()) break;
      await p.clock.runFor(1000);
      if (i % 60 === 0) log(`Mock playback: ${i + 1}s simulated`);
    }
    assert.equal(await p.getByText('Đã phát xong — kiểm tra lại đáp án').count(), 1);
    const bank = JSON.parse(await readFile(resolve('public/data/vstep-listening.json'), 'utf8'));
    const test = bank.tests.find(t => t.id === 'vl_01');
    const expected = test.partIds.flatMap(id => bank.parts.find(p => p.id === id).lines.map(l => l.text));
    assert.deepEqual(await p.evaluate(() => window.spoken.map(u => u.text)), expected);
    assert.equal(await p.getByRole('button', { name: 'Bắt đầu nghe' }).count(), 0);
    await p.clock.runFor(121000);
    await p.getByText('Số câu đúng', { exact: true }).waitFor();
    assert.equal(await p.getByText(/^Transcript · Part/).count(), 7);
  });
  await speechCtx.close();
  console.log(`${passed} production checks passed`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
  if (activePage && !activePage.isClosed()) {
    try {
      const diagnostic = await bounded(activePage.evaluate(async () => ({
        url: location.href,
        registrations: await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => ({ scope: r.scope, installing: r.installing?.state, waiting: r.waiting?.state, active: r.active?.state }))),
        controller: navigator.serviceWorker.controller?.scriptURL,
      })), 3000, 'Service Worker diagnostics');
      console.error('Failure diagnostics:', JSON.stringify(diagnostic));
    } catch (diagnosticError) { console.error('Diagnostics unavailable:', String(diagnosticError)); }
  }
} finally {
  try { await cleanup(); }
  finally { clearTimeout(watchdog); }
}
