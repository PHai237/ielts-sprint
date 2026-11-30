/**
 * End-to-end checks with Playwright (library API, no test runner needed).
 *   1. build and serve the site (e.g. `npm run build && npx vite preview --port 4173`)
 *   2. BASE_URL=http://localhost:4173/ node e2e/run.mjs
 * Optional: CHROME_PATH=/path/to/chrome to use an installed Chrome instead of Playwright's Chromium.
 * Screenshots are written to .e2e/shots/.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = (process.env.BASE_URL ?? 'http://localhost:4173/').replace(/\/?$/, '/');
const SHOTS = '.e2e/shots';
mkdirSync(SHOTS, { recursive: true });
const launch = (extraArgs = []) => chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...extraArgs] });

let passed = 0;
const failures = [];
async function step(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failures.push(name); console.log(`  ✗ ${name}\n      ${String(e?.message ?? e).split('\n').slice(0, process.env.VERBOSE ? 15 : 1).join('\n      ')}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const url = (hash) => `${BASE}#${hash}`;
const ls = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ielts-sprint:v1') ?? '{}'));

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  return { ctx, page };
}
async function onboard(page, { format = 'academic', name = 'Lan' } = {}) {
  await page.goto(BASE);
  await page.getByLabel('Tên hiển thị (tuỳ chọn)').fill(name);
  if (format === 'general_training') await page.getByRole('button', { name: 'General Training' }).click();
  await page.getByRole('button', { name: 'Vào trang tổng quan' }).click();
  await page.waitForSelector('text=Còn lại đến ngày thi');
}

const browser = await launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']);
let plain;
const watchdog = setTimeout(() => {
  console.error('E2E suite exceeded 240 seconds; closing browsers');
  const force = setTimeout(() => process.exit(1), 10000);
  Promise.allSettled([browser.close(), plain?.close()]).finally(() => { clearTimeout(force); process.exit(1); });
}, 240000);
try {
console.log(`E2E against ${BASE}`);

/* ---------------------------------------------------------------- onboarding + dashboard */
const { ctx, page } = await newPage(browser);
await step('onboarding stores settings and shows the dashboard with countdown', async () => {
  await onboard(page, { format: 'general_training' });
  assert(await page.getByText('Xin chào, Lan').isVisible(), 'greeting');
  assert(await page.getByText('IELTS General Training').isVisible(), 'format shown');
  const s = await ls(page);
  assert(s.settings.format === 'general_training' && s.onboarded, 'settings persisted');
  assert((await page.getByText('Chưa có dữ liệu — số liệu chỉ xuất hiện').count()) === 1, 'no fake stats before any attempt');
  await page.screenshot({ path: `${SHOTS}/dashboard-1280.png`, fullPage: true });
});
await step('switch back to Academic in settings', async () => {
  await page.goto(url('/settings'));
  await page.getByRole('button', { name: 'Academic', exact: true }).click();
  assert((await ls(page)).settings.format === 'academic', 'format academic');
});

/* ---------------------------------------------------------------- reading practice */
await step('reading: answers autosave and survive a refresh', async () => {
  await page.goto(url('/reading/p/rp_a1'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await page.getByRole('button', { name: 'Câu hỏi (13)' }).click().catch(() => {});
  const q1 = page.getByRole('radiogroup', { name: 'Câu 1' });
  await q1.getByRole('radio', { name: 'TRUE' }).click();
  await page.getByRole('radiogroup', { name: 'Câu 2' }).getByRole('radio', { name: 'TRUE' }).click(); // key: FALSE
  await page.getByLabel('Đáp án câu 6').fill('widend'); // key: widened (misspelt)
  await page.getByLabel('Đáp án câu 7').fill('fish species');
  await page.getByLabel('Đánh dấu câu 10').click();
  await page.reload();
  await page.waitForSelector('text=The Return of the Urban River');
  assert((await page.getByLabel('Đáp án câu 6').inputValue()) === 'widend', 'text answer restored');
  assert((await page.getByRole('radiogroup', { name: 'Câu 1' }).getByRole('radio', { name: 'TRUE' }).getAttribute('aria-checked')) === 'true', 'choice restored');
  assert((await page.getByLabel('Đánh dấu câu 10').getAttribute('aria-pressed')) === 'true', 'flag restored');
});
await step('reading: highlight text in the passage and keep it after refresh', async () => {
  await page.getByRole('button', { name: 'Tô sáng' }).click();
  await page.evaluate(() => {
    const span = document.querySelector('[data-pid="A"]');
    const text = span.firstChild.firstChild ?? span.firstChild;
    const r = document.createRange();
    r.setStart(text, 3); r.setEnd(text, 25);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    span.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  assert((await page.locator('mark.hl').count()) === 1, 'highlight mark rendered');
  await page.reload();
  await page.waitForSelector('mark.hl');
});
await step('reading: deterministic grading, spelling diagnosis, evidence and mistake notebook', async () => {
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài' }).click();
  await page.waitForSelector('text=Số câu đúng');
  const score = await page.locator('text=/^\\d+\\/13$/').first().textContent();
  assert(score === '2/13', `expected 2/13, got ${score}`);
  assert(await page.getByText('sai chính tả', { exact: false }).first().isVisible(), 'spelling diagnosis shown');
  await page.getByRole('button', { name: 'Xem bằng chứng trong bài' }).first().click();
  await page.waitForSelector('mark.evidence');
  await page.screenshot({ path: `${SHOTS}/reading-review-1280.png` });
  const s = await ls(page);
  assert(Object.keys(s.mistakes).length === 11, `11 mistakes recorded, got ${Object.keys(s.mistakes).length}`);
  assert(s.mistakes['rp_a1-6'].diagnoses.includes('spelling'), 'spelling stored');
  assert(!s.inProgress['reading:rp_a1'], 'in-progress cleared after submit');
});

/* ---------------------------------------------------------------- reading mock timer */
await step('reading mock: 60-minute deadline timer; expired deadline auto-submits after reload', async () => {
  await page.goto(url('/reading/t/rt_academic_1?mode=mock'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const t = await page.getByRole('timer').textContent();
  assert(/^(1:00:00|59:5\d)$/.test(t.trim()), `timer starts at 60:00, got ${t}`);
  assert((await page.getByText('Xem bằng chứng trong bài').count()) === 0, 'no answers before submit');
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ielts-sprint:v1'));
    s.inProgress['reading-test:rt_academic_1'].deadline = Date.now() - 1000;
    localStorage.setItem('ielts-sprint:v1', JSON.stringify(s));
  });
  await page.reload();
  await page.waitForSelector('text=Band ước lượng', { timeout: 5000 });
  assert(await page.getByText('Band ước lượng').isVisible(), 'auto-submitted with band');
});

/* ---------------------------------------------------------------- listening */
await step('listening (file audio): player loads the MP3 and plays in practice mode', async () => {
  await page.goto(url('/listening/aid-band8-test1?part=1'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await page.waitForFunction(() => document.querySelector('audio')?.readyState >= 1, null, { timeout: 10000 });
  await page.getByRole('button', { name: 'Phát' }).click();
  await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.5, null, { timeout: 10000 });
  assert(await page.getByText('Synthetic practice audio (TTS)').isVisible(), 'synthetic label');
});
await step('listening mock (MP3 or speech): play-once controls, no transcript before submit, band after', async () => {
  await page.goto(url('/listening/lt_test_1?mode=mock'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  assert(await page.getByRole('button', { name: 'Bắt đầu nghe' }).isVisible(), 'single play button');
  assert((await page.getByRole('button', { name: 'Tạm dừng' }).count()) === 0, 'no pause control in mock');
  assert((await page.getByText('Transcript ·').count()) === 0, 'transcript hidden');
  await page.getByLabel('Đáp án câu 1', { exact: true }).fill('Okafor');
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài' }).click();
  await page.waitForSelector('text=Band ước lượng');
  assert((await page.getByText('Transcript · Part 1').count()) === 1, 'transcript after submit');
  await page.screenshot({ path: `${SHOTS}/listening-review-1280.png` });
});

/* ---------------------------------------------------------------- writing */
await step('writing: word counter, autosave, AI prompt copy, self-check', async () => {
  await page.goto(url('/writing'));
  await page.locator('a[href^="#/writing/"]').first().click();
  const box = page.getByLabel('Ô viết bài');
  const essay = 'Some people believe that cities should invest more in public transport. '.repeat(5);
  await box.fill(essay);
  assert(await page.getByText(/^55 \/ 250 từ$/).isVisible(), 'word count 55');
  await page.reload();
  assert((await page.getByLabel('Ô viết bài').inputValue()) === essay, 'draft restored');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  await page.getByRole('button', { name: 'Sao chép bài + prompt đánh giá' }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert(clip.includes('Task Response') && clip.includes(essay.trim().slice(0, 40)), 'clipboard contains prompt + essay');
  await page.getByRole('button', { name: 'Nộp & tự chấm' }).click();
  assert(await page.getByText('Tự đánh giá theo 4 tiêu chí').isVisible(), 'checklist');
  assert((await page.getByText(/band \d(\.\d)? ước lượng/i).count()) === 0, 'no fake writing band');
});

/* ---------------------------------------------------------------- speaking */
await step('speaking: record with (fake) microphone and play back', async () => {
  await page.goto(url('/speaking'));
  await page.locator('a[href^="#/speaking/"]').first().click();
  await page.getByRole('button', { name: 'Ghi âm' }).first().click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Dừng/ }).click();
  await page.waitForSelector('audio[controls]');
});

/* ---------------------------------------------------------------- vocab + grammar */
await step('vocabulary quiz records wrong answers', async () => {
  await page.goto(url('/vocab'));
  await page.getByRole('tab', { name: 'Trắc nghiệm' }).click();
  const cards = page.locator('.card:has(.grid)');
  const n = await cards.count();
  for (let i = 0; i < n; i++) await cards.nth(i).locator('button').first().click();
  await page.getByRole('button', { name: 'Chấm điểm' }).click();
  await page.waitForSelector('text=/\\d+\\/10 đúng/');
});
await step('grammar mix: 15 items graded with Vietnamese rule', async () => {
  await page.goto(url('/grammar/mix'));
  await page.waitForSelector('ol > li.card');
  const items = page.locator('ol > li.card');
  for (let i = 0; i < await items.count(); i++) {
    const it = items.nth(i);
    if (await it.locator('input').count()) await it.locator('input').fill('xyz');
    else await it.locator('button').first().evaluate((b) => b.click());
  }
  await page.getByRole('button', { name: 'Chấm điểm' }).click();
  await page.waitForSelector('text=/Đúng \\d+\\/15/');
  assert(await page.getByText('Quy tắc:').first().isVisible(), 'VN rule shown');
});

/* ---------------------------------------------------------------- mistakes retry */
await step('mistake notebook: stats and retry marks a corrected answer as fixed', async () => {
  // A v1.0 snapshot lacks explanationVi: current sidecars must still be available.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ielts-sprint:v1'));
    for (const m of Object.values(s.mistakes)) delete m.explanationVi;
    localStorage.setItem('ielts-sprint:v1', JSON.stringify(s));
  });
  await page.goto(url('/mistakes'));
  await page.reload();
  assert(await page.getByText('Lỗi thường gặp của bạn').isVisible(), 'stats');
  await page.getByText('Giải thích tiếng Việt (AI hỗ trợ)', { exact: true }).first().waitFor();
  await page.goto(url('/mistakes/retry?skill=reading'));
  await page.waitForSelector('[id="q-rp_a1-6"]');
  await page.locator('[id="q-rp_a1-6"] input').fill('widened');
  await page.getByRole('button', { name: 'Chấm điểm' }).click();
  await page.getByText('Lời giải tiếng Việt do AI hỗ trợ biên soạn, không phải bản chữa chính thức.', { exact: true }).first().waitFor();
  const s = await ls(page);
  assert(s.mistakes['rp_a1-6'].status === 'fixed', 'rp_a1-6 fixed');
  assert(['rp_a1', 'rt_academic_1'].includes(s.mistakes['rp_a1-6'].refId), `original refId kept, got ${s.mistakes['rp_a1-6'].refId}`);
});

/* ---------------------------------------------------------------- mock hub + overall */
await step('mock: overall appears only when all four bands exist and follows the rounding rule', async () => {
  await page.goto(url('/mock'));
  await page.getByRole('button', { name: 'Bắt đầu bài thi thử mới' }).click();
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ielts-sprint:v1'));
    const m = s.mocks[s.mocks.length - 1];
    m.listening = { testId: 'lt_test_1', raw: 26, total: 40, band: 6.5 };
    m.reading = { testId: 'rt_academic_1', raw: 26, total: 40, band: 6.5, format: 'academic' };
    localStorage.setItem('ielts-sprint:v1', JSON.stringify(s));
  });
  await page.reload();
  assert(await page.getByText('Overall: chưa đủ 4 kỹ năng').isVisible(), 'no partial overall');
  const inputs = page.getByLabel('hoặc nhập band');
  await inputs.nth(0).fill('5');
  await page.getByRole('button', { name: 'Lưu' }).nth(0).click();
  await inputs.nth(1).fill('7');
  await page.getByRole('button', { name: 'Lưu' }).nth(1).click();
  assert(await page.getByText('Overall: 6.5').isVisible(), 'average 6.25 → 6.5');
  await page.screenshot({ path: `${SHOTS}/mock-1280.png` });
});

await step('dashboard does not combine skill bands from separate mocks into an Overall', async () => {
  const original = await ls(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ielts-sprint:v1'));
    s.mocks = [
      { id: 'old', startedAt: 1, listening: { testId: 'l', raw: 23, total: 40, band: 6 }, reading: { testId: 'r', raw: 23, total: 40, band: 6, format: 'academic' } },
      { id: 'new', startedAt: 2, writing: { band: 5 }, speaking: { band: 5 } },
    ];
    localStorage.setItem('ielts-sprint:v1', JSON.stringify(s));
  });
  await page.goto(url('/'));
  await page.reload();
  const card = page.locator('.card').filter({ hasText: 'Overall gần nhất (thi thử)' });
  assert(await card.getByText('Cần đủ band 4 kỹ năng').isVisible(), 'no cross-mock Overall');
  await page.evaluate(s => localStorage.setItem('ielts-sprint:v1', JSON.stringify(s)), original);
  await page.reload();
});

/* ---------------------------------------------------------------- export / import */
let exported = '';
await step('export progress to JSON and import it into a fresh browser', async () => {
  await page.goto(url('/settings'));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất file JSON' }).click()]);
  exported = readFileSync(await dl.path(), 'utf8');
  const parsed = JSON.parse(exported);
  assert(parsed.app === 'ielts-sprint' && parsed.version === 1, 'schema version');
  const fresh = await newPage(browser);
  await onboard(fresh.page, { name: 'X' });
  await fresh.page.goto(url('/settings'));
  await fresh.page.locator('input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await fresh.page.waitForSelector('text=Đã nhập tiến độ.');
  const s = await ls(fresh.page);
  assert(s.settings.name === 'Lan' && Object.keys(s.mistakes).length > 5, 'state imported');
  await fresh.ctx.close();
});

await step('no uncaught errors in the main session', async () => assert(page.errors.length === 0, page.errors.join(' | ')));
await ctx.close();
await browser.close();

/* ---------------------------------------------------------------- permission denied + no speech */
plain = await launch();
await step('speaking: microphone permission denied shows a clear message', async () => {
  const { ctx: c2, page: p2 } = await newPage(plain);
  await onboard(p2);
  await p2.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await p2.goto(url('/speaking'));
  await p2.reload();
  await p2.locator('a[href^="#/speaking/"]').first().click();
  await p2.getByRole('button', { name: 'Ghi âm' }).first().click();
  await p2.waitForSelector('text=Bạn chưa cho phép dùng micro');
  await c2.close();
});
await step('listening without Web Speech API degrades gracefully', async () => {
  const { ctx: c3, page: p3 } = await newPage(plain);
  await p3.addInitScript(() => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; });
  await onboard(p3);
  await p3.goto(url('/listening'));
  await p3.waitForSelector('text=Trình duyệt này không có giọng đọc');
  await p3.goto(url('/listening/lt_test_1?mode=mock&audio=speech'));
  assert(await p3.getByRole('button', { name: 'Bắt đầu' }).isDisabled(), 'speech mock disabled');
  assert(p3.errors.length === 0, p3.errors.join(' | '));
  await c3.close();
});

/* ---------------------------------------------------------------- responsive screenshots */
const PAGES = ['/', '/listening', '/reading', '/reading/p/rp_a2', '/listening/lt_test_1?part=1', '/writing/wp_core_ac1_bar_transport_modes', '/plan', '/mistakes', '/vocab'];
for (const [w, h] of [[390, 844], [1280, 800], [1920, 1080]]) {
  await step(`no horizontal overflow at ${w}x${h} (+ screenshots)`, async () => {
    const { ctx: c, page: p } = await newPage(plain, { viewport: { width: w, height: h } });
    await onboard(p);
    const over = [];
    for (const r of PAGES) {
      await p.goto(url(r));
      await p.waitForTimeout(400);
      const start = p.getByRole('button', { name: 'Bắt đầu', exact: true });
      if (await start.count()) await start.click();
      await p.waitForTimeout(300);
      const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (o > 1) over.push(`${r} (+${o}px)`);
      await p.screenshot({ path: `${SHOTS}/${w}x${h}${r.replace(/[/?=&]/g, '_')}.png` });
    }
    await c.close();
    assert(!over.length, `overflow: ${over.join(', ')}`);
  });
}
await step('dark mode renders', async () => {
  const { ctx: c, page: p } = await newPage(plain, { colorScheme: 'dark' });
  await onboard(p);
  assert(await p.evaluate(() => document.documentElement.classList.contains('dark')), 'dark class');
  await p.goto(url('/reading/p/rp_a1'));
  await p.getByRole('button', { name: 'Bắt đầu' }).click();
  await p.screenshot({ path: `${SHOTS}/dark-reading-1280.png` });
  await c.close();
});
await plain.close();

console.log(`\n${passed} passed, ${failures.length} failed`);
process.exitCode = failures.length ? 1 : 0;
} finally {
  clearTimeout(watchdog);
  await Promise.allSettled([browser.close(), plain?.close()]);
}
