/** Strict Pages subpath host: no root asset fallback. Also checks a cold offline reload. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('dist');
const prefix = '/ielts-sprint/';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith(prefix)) throw new Error('outside prefix');
    const file = resolve(root, decodeURIComponent(path.slice(prefix.length)) || 'index.html');
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error('not a file');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}${prefix}`;
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--autoplay-policy=no-user-gesture-required'] });
let passed = 0;
const check = async (name, fn) => { await fn(); passed++; console.log(`  ✓ ${name}`); };
try {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await check('Pages subpath: onboarding, lazy data, CSS, images and MP3', async () => {
    await page.goto(base);
    await page.getByRole('button', { name: 'Vào trang tổng quan' }).click();
    await page.waitForSelector('text=Còn lại đến ngày thi');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.goto(`${base}#/listening/aid-band8-test1?part=1`);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
    const images = await page.evaluate(async () => {
      const data = await (await fetch('./data/reading.json')).json();
      const paths = data.passages.flatMap(p => p.groups.map(g => g.layout?.image).filter(Boolean));
      return Promise.all(paths.map(async p => (await fetch(p)).ok));
    });
    assert.ok(images.length && images.every(Boolean));
    assert.equal(await page.locator('link[rel=stylesheet]').count(), 1);
  });
  await check('practice MP3 can replay after reaching its end', async () => {
    await page.evaluate(() => { const a = document.querySelector('audio'); a.currentTime = a.duration - 0.1; });
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime === 0);
    await page.getByRole('button', { name: 'Phát', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.3);
  });
  await check('offline cold reload and all main routes (including unvisited data)', async () => {
    await ctx.setOffline(true);
    for (const route of ['/reading', '/writing', '/speaking', '/vocab', '/grammar', '/mock', '/plan', '/sources']) {
      await page.goto(`${base}#${route}`);
      await page.waitForTimeout(200);
      assert.equal(await page.getByText(/Không tải được dữ liệu/).count(), 0, route);
      assert.ok(await page.locator('h1').textContent(), route);
    }
    await page.goto(`${base}#/listening/aid-band8-test1?part=1`);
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
  p.setDefaultTimeout(15000);
  await p.goto(base);
  await p.getByRole('button', { name: 'Vào trang tổng quan' }).click();
  await check('speech practice: English, order, pause, back two lines, resume, replay', async () => {
    await p.goto(`${base}#/listening/lt_test_1?part=1`);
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
    await p.goto(`${base}#/listening/lt_test_1?mode=mock`);
    await p.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await p.evaluate(() => { window.autoSpeech = true; window.spoken = []; });
    await p.clock.install();
    await p.getByRole('button', { name: 'Bắt đầu nghe', exact: true }).click();
    assert.equal(await p.getByText('Transcript ·', { exact: false }).count(), 0);
    assert.equal(await p.getByRole('button', { name: 'Tạm dừng' }).count(), 0);
    for (let i = 0; i < 600; i++) {
      if (await p.getByText('Đã phát xong — kiểm tra lại đáp án').count()) break;
      await p.clock.runFor(1000);
    }
    assert.equal(await p.getByText('Đã phát xong — kiểm tra lại đáp án').count(), 1);
    const bank = JSON.parse(await readFile(resolve('public/data/listening.json'), 'utf8'));
    const test = bank.tests.find(t => t.id === 'lt_test_1');
    const expected = test.partIds.flatMap(id => bank.parts.find(p => p.id === id).lines.map(l => l.text));
    assert.deepEqual(await p.evaluate(() => window.spoken.map(u => u.text)), expected);
    assert.equal(await p.getByRole('button', { name: 'Bắt đầu nghe' }).count(), 0);
    await p.clock.runFor(121000);
    await p.getByText('Số câu đúng', { exact: true }).waitFor();
    assert.equal(await p.getByText(/^Transcript · Part/).count(), 4);
  });
  await speechCtx.close();
  console.log(`${passed} production checks passed`);
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
