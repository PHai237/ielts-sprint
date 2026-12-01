/**
 * End-to-end checks with Playwright (library API, no test runner needed) for VSTEP Sprint.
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
const data = (f) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const READING = data('vstep-reading.json');
const KEY = 'vstep-sprint:v1';
const passage = (id) => READING.passages.find((p) => p.id === id);
const questionsOf = (p) => p.groups.flatMap((g) => g.questions);

let passed = 0;
const failures = [];
async function step(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failures.push(name); console.log(`  ✗ ${name}\n      ${String(e?.message ?? e).split('\n').slice(0, process.env.VERBOSE ? 15 : 1).join('\n      ')}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const url = (hash) => `${BASE}#${hash}`;
const ls = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), KEY);

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  return { ctx, page };
}
async function onboard(page, { name = 'Lan' } = {}) {
  await page.goto(BASE);
  await page.getByLabel('Tên hiển thị (tuỳ chọn)').fill(name);
  await page.getByRole('button', { name: 'Vào trang tổng quan' }).click();
  await page.waitForSelector('text=Còn lại đến ngày thi');
}
/** answer question `n` of a question list: correct option when `right`, a wrong one otherwise */
async function answer(page, q, right) {
  const k = 'ABCD'.indexOf(q.accepted[0]);
  const idx = right ? k : (k + 1) % 4;
  await page.getByRole('radiogroup', { name: `Câu ${q.number}` }).getByRole('radio').nth(idx).click();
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
await step('onboarding stores level B1, target 5.5/10 and shows the VSTEP dashboard with countdown', async () => {
  await page.goto(BASE);
  assert(await page.getByText('VSTEP Sprint B1').first().isVisible(), 'VSTEP branding on onboarding');
  await page.getByLabel('Tên hiển thị (tuỳ chọn)').fill('Lan');
  await page.getByRole('button', { name: 'Vào trang tổng quan' }).click();
  await page.waitForSelector('text=Còn lại đến ngày thi');
  assert(await page.getByText('Xin chào, Lan').isVisible(), 'greeting');
  assert(await page.getByText(/VSTEP\.3-5 · chuẩn đầu ra B1 \(bậc 3\)/).isVisible(), 'level shown');
  const s = await ls(page);
  assert(s.settings.level === 'B1' && s.settings.targetScore === 5.5 && s.settings.examDate === '2026-12-06' && s.onboarded, 'settings persisted');
  assert(!!s.settings.planStart, 'plan start stored');
  assert((await page.getByText('Chưa có dữ liệu — số liệu chỉ xuất hiện').count()) === 1, 'no fake stats before any attempt');
  assert(!(await page.locator('body').innerText()).includes('IELTS'), 'no IELTS wording on the dashboard');
  await page.screenshot({ path: `${SHOTS}/dashboard-1280.png`, fullPage: true });
});
await step('settings: choosing B2 moves the practice target to 6.5; B1 back to 5.5; minimum per skill is optional', async () => {
  await page.goto(url('/settings'));
  await page.getByRole('button', { name: 'B2', exact: true }).click();
  let s = await ls(page);
  assert(s.settings.level === 'B2' && s.settings.targetScore === 6.5, 'B2 → 6.5');
  await page.getByRole('button', { name: 'B1', exact: true }).click();
  await page.getByLabel('Điểm tối thiểu Speaking').fill('4.5');
  s = await ls(page);
  assert(s.settings.level === 'B1' && s.settings.targetScore === 5.5 && s.settings.minSkill.speaking === 4.5, 'B1 + minimum');
  await page.getByLabel('Điểm tối thiểu Speaking').fill('');
  assert(!('speaking' in (await ls(page)).settings.minSkill), 'minimum removed');
});
await step('plan: five study days 01/12–05/12 and exam day 06/12 follow the brief', async () => {
  await page.goto(url('/plan'));
  const text = await page.locator('main').innerText();
  assert(/Lộ trình cấp tốc VSTEP/.test(text), 'title');
  assert(!/IELTS|band|Academic|TRUE/.test(text), 'no IELTS strategy in the plan');
  assert((await page.locator('ol > li.card').count()) === 6, 'six cards');
  assert(/Làm quen VSTEP/.test(text) && /Listening Part 1–2/.test(text) && /Writing Task 1–2 & Speaking Part 2/.test(text) && /Thi thử đủ 4 kỹ năng/.test(text) && /Speaking Part 3/.test(text) && /Ngày thi/.test(text), 'day titles');
  assert((await page.locator('a[href^="https://aceofenglish.com"]').count()) >= 3, 'external practice attached to tasks');
});

/* ---------------------------------------------------------------- reading practice */
const P1 = passage('vr_01_p1');
const P1Q = questionsOf(P1);
await step('reading: answers autosave and survive a refresh', async () => {
  await page.goto(url('/reading/p/vr_01_p1'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await page.getByRole('button', { name: 'Câu hỏi (10)' }).click().catch(() => {});
  for (const q of P1Q) await answer(page, q, q.number <= 4);
  await page.getByLabel('Đánh dấu câu 10').click();
  await page.reload();
  await page.waitForSelector('text=A New Bike Scheme for Greenfield');
  assert((await page.getByRole('radiogroup', { name: 'Câu 1' }).getByRole('radio').nth('ABCD'.indexOf(P1Q[0].accepted[0])).isChecked()), 'choice restored');
  assert((await page.getByLabel('Đánh dấu câu 10').getAttribute('aria-pressed')) === 'true', 'flag restored');
});
await step('reading: highlight text in the passage and keep it after refresh', async () => {
  await page.getByRole('button', { name: 'Tô sáng' }).click();
  await page.evaluate(() => {
    const span = document.querySelector('[data-pid="p1"]');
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
await step('reading: deterministic grading, evidence, Vietnamese explanation and mistake notebook', async () => {
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài' }).click();
  await page.waitForSelector('text=Số câu đúng');
  const score = await page.locator('text=/^\\d+\\/10$/').first().textContent();
  assert(score === '4/10', `expected 4/10, got ${score}`);
  assert(await page.getByText('Lời giải tiếng Việt do AI hỗ trợ biên soạn').first().isVisible(), 'Vietnamese explanation shown');
  assert(await page.getByText('Đáp án ' + P1Q[0].accepted[0] + '.', { exact: false }).first().isVisible(), 'explanation names the key');
  await page.getByRole('button', { name: 'Xem bằng chứng trong bài' }).first().click();
  await page.waitForSelector('mark.evidence');
  assert(await page.getByText('Điểm ước lượng (thang 10)').isVisible(), 'score label');
  assert(await page.getByText(/Chỉ ước lượng điểm cho đề đủ 40 câu/).isVisible(), 'no score from a 10-question passage');
  await page.screenshot({ path: `${SHOTS}/reading-review-1280.png` });
  const s = await ls(page);
  assert(Object.keys(s.mistakes).length === 6, `6 mistakes recorded, got ${Object.keys(s.mistakes).length}`);
  assert(s.mistakes['vr_01_p1-5'].qtype === P1Q[4].qtype, 'question type stored');
  assert(!s.inProgress['reading:vr_01_p1'], 'in-progress cleared after submit');
  assert(s.attempts.at(-1).band === undefined, 'no score stored for a short set');
});

/* ---------------------------------------------------------------- reading mock timer */
await step('reading mock: 4 passages, 60-minute deadline timer; no answers before submit; expired deadline auto-submits after reload', async () => {
  await page.goto(url('/reading/t/vr_01?mode=mock'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const t = await page.getByRole('timer').textContent();
  assert(/^(1:00:00|59:5\d)$/.test(t.trim()), `timer starts at 60:00, got ${t}`);
  assert((await page.getByRole('tab', { name: /Passage/ }).count()) === 4 || (await page.getByRole('button', { name: /Passage \d/ }).count()) === 4, 'four passage tabs');
  assert((await page.getByText('Xem bằng chứng trong bài').count()) === 0, 'no answers before submit');
  assert(!(await page.locator('body').innerText()).includes('Lời giải tiếng Việt'), 'no explanation before submit');
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.inProgress['reading-test:vr_01'].deadline = Date.now() - 1000;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await page.waitForSelector('text=Điểm ước lượng (thang 10)', { timeout: 5000 });
  assert(await page.getByText(/Tỷ lệ đúng quy về thang 10/).isVisible(), 'auto-submitted with an estimated score');
});

/* ---------------------------------------------------------------- listening */
await step('listening: practice player loads the MP3 and plays; part buttons exist for 3 parts', async () => {
  await page.goto(url('/listening'));
  await page.waitForSelector('a[href*="/listening/vl_01?part="]');
  assert((await page.locator('a[href*="/listening/vl_01?part="]').count()) === 3, 'three parts for mock 1');
  await page.goto(url('/listening/vl_01?part=1'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await page.waitForFunction(() => document.querySelector('audio')?.readyState >= 1, null, { timeout: 10000 });
  await page.getByRole('button', { name: 'Phát' }).click();
  await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.5, null, { timeout: 10000 });
  assert(await page.getByText('Synthetic practice audio (Kokoro-82M').isVisible(), 'synthetic label');
  assert((await page.getByRole('radiogroup').count()) === 8, 'Part 1 has 8 questions');
});
await step('listening mock: play-once controls, no transcript or answers before submit, estimated score after', async () => {
  await page.goto(url('/listening/vl_01?mode=mock'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  assert(await page.getByRole('button', { name: 'Bắt đầu nghe' }).isVisible(), 'single play button');
  assert((await page.getByRole('button', { name: 'Tạm dừng' }).count()) === 0, 'no pause control in mock');
  assert((await page.getByText('Transcript ·').count()) === 0, 'transcript hidden');
  assert((await page.getByRole('radiogroup').count()) === 35, '35 questions in the mock');
  assert(!(await page.locator('body').innerText()).includes('Lời giải tiếng Việt'), 'no explanation before submit');
  await page.getByRole('radiogroup', { name: 'Câu 1' }).getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài' }).click();
  await page.waitForSelector('text=Điểm ước lượng (thang 10)');
  assert((await page.getByText(/^Transcript · Part/).count()) === 7, 'seven transcripts after submit');
  await page.screenshot({ path: `${SHOTS}/listening-review-1280.png` });
});

/* ---------------------------------------------------------------- writing */
await step('writing: ~120-word counter, autosave, VSTEP AI prompt copy, self-check, no fake score', async () => {
  await page.goto(url('/writing'));
  await page.waitForSelector('a[href^="#/writing/vw_t1_"]');
  assert((await page.locator('a[href^="#/writing/vw_t1_"]').count()) === 10, 'ten Task 1 prompts');
  await page.locator('a[href^="#/writing/vw_t1_"]').first().click();
  assert(await page.getByText('Phân tích đề (tiếng Việt)').isVisible(), 'Vietnamese guidance');
  const box = page.getByLabel('Ô viết bài');
  const essay = 'I am writing to ask about your evening English course at the centre. '.repeat(5);
  await box.fill(essay);
  assert(await page.getByTestId('word-count').innerText() === '65 / ~120 từ', 'word count 65 of ~120');
  await page.reload();
  assert((await page.getByLabel('Ô viết bài').inputValue()) === essay, 'draft restored');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  await page.getByRole('button', { name: 'Sao chép bài + prompt chấm VSTEP' }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert(clip.includes('VSTEP.3-5') && clip.includes('1/3') && clip.includes(essay.trim().slice(0, 40)), 'clipboard contains the VSTEP prompt + essay');
  await page.getByRole('button', { name: 'Nộp & tự chấm' }).click();
  assert(await page.getByText('Tự đánh giá theo 4 tiêu chí').isVisible(), 'checklist');
  assert((await page.getByText(/điểm \d(\.\d)? ước lượng/i).count()) === 0, 'no fake writing score');
  await page.getByRole('button', { name: 'Bài mẫu B1' }).click();
  assert(await page.getByText('Bài mẫu mức B1 (tham khảo)').isVisible(), 'B1 sample');
  await page.keyboard.press('Escape');
  await page.goto(url('/writing?task=task2'));
  await page.locator('a[href^="#/writing/vw_t2_"]').first().click();
  assert((await page.getByText(/khoảng 250 từ/).count()) > 0, 'Task 2 asks for about 250 words');
  assert((await page.getByText(/2\/3 điểm Writing/).count()) > 0, 'Task 2 weight 2/3 shown');
});

/* ---------------------------------------------------------------- speaking */
await step('speaking: record Part 1 with the (fake) microphone and play back; Part 2 and Part 3 show the VSTEP structure', async () => {
  await page.goto(url('/speaking'));
  await page.locator('a[href^="#/speaking/"]').first().click();
  await page.getByRole('button', { name: 'Ghi âm' }).first().click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Dừng/ }).click();
  await page.waitForSelector('audio[controls]');
  await page.getByRole('tab', { name: /Part 2/ }).click();
  assert((await page.locator('li:has-text("Ưu / nhược điểm")').count()) === 3, 'three solutions A/B/C');
  assert(await page.getByText('mở đầu – lựa chọn – lập luận – phản biện – kết luận').isVisible(), 'Part 2 structure in Vietnamese');
  await page.getByRole('tab', { name: /Part 3/ }).click();
  assert(await page.getByLabel('Sơ đồ ý tưởng').isVisible(), 'idea map');
  assert(await page.getByLabel('Sơ đồ ý tưởng').getByText(/Ý riêng của bạn/).isVisible(), 'own ideas allowed');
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
  // An older snapshot lacks explanationVi: current data must still provide it.
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    for (const m of Object.values(s.mistakes)) delete m.explanationVi;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.goto(url('/mistakes'));
  await page.reload();
  assert(await page.getByText('Lỗi thường gặp của bạn').isVisible(), 'stats');
  await page.getByText('Giải thích tiếng Việt (AI hỗ trợ)', { exact: true }).first().waitFor();
  await page.goto(url('/mistakes/retry?skill=reading'));
  await page.waitForSelector('[id="q-vr_01_p1-5"]');
  const k = 'ABCD'.indexOf(P1Q[4].accepted[0]);
  await page.locator('[id="q-vr_01_p1-5"]').getByRole('radio').nth(k).click();
  await page.getByRole('button', { name: 'Chấm điểm' }).click();
  await page.getByText('Lời giải tiếng Việt do AI hỗ trợ biên soạn, không phải bản chữa chính thức.', { exact: true }).first().waitFor();
  const s = await ls(page);
  assert(s.mistakes['vr_01_p1-5'].status === 'fixed', 'vr_01_p1-5 fixed');
  assert(['vr_01_p1', 'vr_01'].includes(s.mistakes['vr_01_p1-5'].refId), `original refId kept, got ${s.mistakes['vr_01_p1-5'].refId}`);
});

/* ---------------------------------------------------------------- mock hub + overall */
await step('mock: overall appears only when all four scores exist, follows the 0.5 rounding rule and reports the B1 requirement', async () => {
  await page.goto(url('/mock'));
  await page.getByRole('button', { name: 'Bắt đầu bài thi thử mới' }).click();
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    const m = s.mocks[s.mocks.length - 1];
    m.listening = { testId: 'vl_01', raw: 23, total: 35, band: 6.5 };
    m.reading = { testId: 'vr_01', raw: 26, total: 40, band: 6.5 };
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  assert(await page.getByText('Điểm TB ước lượng: chưa đủ 4 kỹ năng').isVisible(), 'no partial overall');
  const inputs = page.getByLabel('hoặc nhập điểm');
  await inputs.nth(0).fill('5');
  await page.getByRole('button', { name: 'Lưu' }).nth(0).click();
  await inputs.nth(1).fill('7');
  await page.getByRole('button', { name: 'Lưu' }).nth(1).click();
  assert(await page.getByText('Điểm TB ước lượng: 6.5 · B2 (bậc 4)').isVisible(), 'average 6.25 → 6.5 → B2');
  assert(await page.getByTestId('requirement').getByText('đạt (ước lượng)').isVisible(), 'B1 requirement met');
  await page.getByLabel('Điểm tối thiểu Speaking').count();
  await page.screenshot({ path: `${SHOTS}/mock-1280.png` });
});
await step('mock: invalid scores are rejected (0–10, step 0.5)', async () => {
  await page.getByRole('button', { name: 'Bắt đầu bài thi thử mới' }).click();
  const input = page.getByLabel('hoặc nhập điểm').first();
  for (const bad of ['10.5', '5.3', '-1', 'abc']) { await input.fill(bad); assert(await page.getByRole('button', { name: 'Lưu' }).first().isDisabled(), `${bad} rejected`); }
  await input.fill('10');
  assert(await page.getByRole('button', { name: 'Lưu' }).first().isEnabled(), '10 accepted');
});
await step('dashboard does not combine skill scores from separate mocks into an overall', async () => {
  const original = await ls(page);
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.mocks = [
      { id: 'old', startedAt: 1, listening: { testId: 'l', raw: 20, total: 35, band: 6 }, reading: { testId: 'r', raw: 24, total: 40, band: 6 } },
      { id: 'new', startedAt: 2, writing: { band: 5 }, speaking: { band: 5 } },
    ];
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.goto(url('/'));
  await page.reload();
  const card = page.locator('.card').filter({ hasText: 'Điểm TB gần nhất (thi thử)' });
  assert(await card.getByText('Cần đủ điểm 4 kỹ năng của một lần thi thử').isVisible(), 'no cross-mock overall');
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, original]);
  await page.reload();
});

await step('diagnostic: separate short Listening (5 clips) and Reading (6 questions), results are percentages, never a score or CEFR', async () => {
  await page.goto(url('/diagnostic'));
  await page.getByText('Listening · 5 đoạn nghe ngắn').waitFor();
  await page.goto(url('/listening/vl_dx?part=1&mode=diagnostic'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  assert((await page.getByRole('radiogroup').count()) === 5, 'five clips');
  await page.getByRole('radiogroup', { name: 'Câu 1' }).getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài' }).click();
  await page.waitForSelector('text=Số câu đúng');
  assert(await page.getByText(/Chỉ ước lượng điểm cho đề đủ 35 câu/).isVisible(), 'no score for a 5-question set');
  await page.goto(url('/reading/p/vr_dx_p1?mode=diagnostic'));
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  assert((await page.getByRole('radiogroup').count()) === 6, 'six questions');
  await page.getByRole('radiogroup', { name: 'Câu 1' }).getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp bài' }).click();
  await page.waitForSelector('text=Số câu đúng');
  await page.goto(url('/diagnostic'));
  assert(await page.getByText(/Kết quả sơ bộ \(2\/5 phần\)/).isVisible(), 'two of five parts done');
  assert((await page.getByText(/điểm VSTEP|B1 \(bậc 3\)/).count()) <= 1, 'no CEFR level inferred (only the explanatory notice mentions it)');
});

/* ---------------------------------------------------------------- export / import */
let exported = '';
await step('export progress to JSON and import it into a fresh browser', async () => {
  await page.goto(url('/settings'));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất file JSON' }).click()]);
  exported = readFileSync(await dl.path(), 'utf8');
  const parsed = JSON.parse(exported);
  assert(parsed.app === 'vstep-sprint' && parsed.version === 1, 'schema version');
  const fresh = await newPage(browser);
  await onboard(fresh.page, { name: 'X' });
  await fresh.page.goto(url('/settings'));
  await fresh.page.locator('input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await fresh.page.waitForSelector('text=Đã nhập tiến độ.');
  const s = await ls(fresh.page);
  assert(s.settings.name === 'Lan' && Object.keys(s.mistakes).length > 3, 'state imported');
  await fresh.ctx.close();
});
await step('an IELTS Sprint export is refused instead of being merged', async () => {
  const fresh = await newPage(browser);
  await onboard(fresh.page, { name: 'Y' });
  await fresh.page.goto(url('/settings'));
  const old = JSON.stringify({ app: 'ielts-sprint', version: 1, exportedAt: '', state: { version: 1, settings: {}, attempts: [], mistakes: {} } });
  await fresh.page.locator('input[type=file]').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(old) });
  await fresh.page.waitForSelector('text=VSTEP Sprint không nhập dữ liệu IELTS');
  assert((await ls(fresh.page)).attempts.length === 0, 'nothing imported');
  await fresh.ctx.close();
});
await step('previous IELTS Sprint progress stays untouched, offers a backup and never enters VSTEP statistics', async () => {
  const { ctx: c, page: p } = await newPage(browser);
  const old = { version: 1, onboarded: true, settings: { name: 'Cũ', theme: 'light', format: 'academic', targetBand: 6 }, attempts: [{ id: 'a1', skill: 'reading', refId: 'rp_a1', title: 'IELTS passage', mode: 'practice', at: 1, correct: 5, total: 13, byType: {} }], mistakes: { x: { id: 'x', skill: 'reading', qtype: 'matching_headings', refId: 'rp_a1', prompt: 'p', given: 'a', correct: ['b'], diagnoses: ['wrong'], count: 1, firstAt: 1, lastAt: 1, status: 'open' } }, vocab: { v1: { box: 3, due: 1 } } };
  await p.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, ['ielts-sprint:v1', JSON.stringify(old)]);
  await p.goto(BASE);
  assert(await p.getByLabel('Tên hiển thị (tuỳ chọn)').inputValue() === 'Cũ', 'name carried over');
  await p.getByRole('button', { name: 'Vào trang tổng quan' }).click();
  await p.waitForSelector('text=Còn lại đến ngày thi');
  const s = await ls(p);
  assert(s.attempts.length === 0 && Object.keys(s.mistakes).length === 0 && s.mocks.length === 0, 'no IELTS attempts/mistakes/mocks in VSTEP state');
  assert(s.vocab.v1.box === 3, 'vocabulary boxes carried over');
  assert((await p.getByText('Chưa có dữ liệu — số liệu chỉ xuất hiện').count()) === 1, 'dashboard has no IELTS numbers');
  assert(JSON.parse(await p.evaluate(() => localStorage.getItem('ielts-sprint:v1'))).attempts.length === 1, 'old key untouched');
  await p.goto(url('/settings'));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Tải bản sao lưu tiến độ IELTS' }).click()]);
  assert(JSON.parse(readFileSync(await dl.path(), 'utf8')).attempts[0].id === 'a1', 'backup contains the IELTS attempt');
  await c.close();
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
await step('listening without Web Speech API still plays file audio and degrades gracefully for forced speech', async () => {
  const { ctx: c3, page: p3 } = await newPage(plain);
  await p3.addInitScript(() => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; });
  await onboard(p3);
  await p3.goto(url('/listening'));
  await p3.waitForSelector('text=Trình duyệt này không có giọng đọc');
  await p3.goto(url('/listening/vl_01?mode=mock'));
  assert(await p3.getByRole('button', { name: 'Bắt đầu' }).isEnabled(), 'MP3 mock does not need speech');
  await p3.goto(url('/listening/vl_01?mode=mock&audio=speech'));
  assert(await p3.getByRole('button', { name: 'Bắt đầu' }).isDisabled(), 'forced speech mock disabled');
  assert(p3.errors.length === 0, p3.errors.join(' | '));
  await c3.close();
});

/* ---------------------------------------------------------------- responsive screenshots */
const PAGES = ['/', '/listening', '/reading', '/reading/p/vr_02_p2', '/listening/vl_02?part=1', '/writing/vw_t1_01', '/writing/vw_t2_01', '/speaking/vs_01?part=2', '/plan', '/format', '/sources', '/mock', '/mistakes', '/vocab'];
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
  await p.goto(url('/reading/p/vr_01_p1'));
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
