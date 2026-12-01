# Status — VSTEP Sprint B1 (v2.0), 01/12/2026

Converted in place from IELTS Sprint v1.1 on branch `vstep-conversion`. The IELTS version is preserved as tag `ielts-v1.1` and branch `ielts-v1.1-archive` (both pushed before any change). Full description, counts and limits: [VSTEP_CONVERSION_REPORT.md](VSTEP_CONVERSION_REPORT.md). Sources and licences: [DATA_SOURCES.md](DATA_SOURCES.md).

## What is usable now

- **Format and scoring (VSTEP.3-5)**: Listening 3 parts / 35 MCQ, Reading 4 passages / 40 MCQ / 60 min, Writing Task 1 (~120 words, 1/3) + Task 2 (~250 words, 2/3), Speaking 3 parts / 12 min. Scores 0–10 step 0.5, average rounded to 0.5, <4.0 / B1 4.0–5.5 / B2 6.0–8.0 / C1 8.5–10. Listening/Reading give only a labelled estimate (ratio × 10) for a complete mock; Writing/Speaking are never scored by the app; Overall needs four scores from one mock; no CEFR from short sets. IELTS band tables removed (`src/lib/bands.ts` deleted).
- **Content**: 2 Listening mocks (2 × 35 q, 14 audio parts), 2 Reading mocks (2 × 40 q; 1,968 and 1,943 words), 10 Writing Task 1 + 10 Task 2, 10 Speaking sets (3 parts), 1 short diagnostic (5 listening clips, 6 reading questions, 1 email, Speaking Part 1), 211 vocabulary entries and 173 grammar items kept. 161/161 VSTEP questions have a Vietnamese explanation (key, evidence, wrong options, trap).
- **Plan**: five study days + exam day computed from today and the exam date (default 01/12–06/12/2026), 3.5 h/day adjustable, weak-type drills, external practice links attached to tasks.
- **Onboarding/settings**: level B1/B2/C1 (default B1, practice target 5.5/10), optional per-skill minimums, exam date/time, daily minutes. Separate storage key `vstep-sprint:v1`; IELTS progress untouched, backup download offered, never mixed in.
- **Offline**: service worker precaches the shell, VSTEP data and all VSTEP MP3 (27 files, 13.6 MB). The IELTS archive is deployed but never precached; legacy IELTS caches are deleted on activation. `.nojekyll` and other dotfiles are excluded from precache (no repeat of the Service Worker hang).

## Commands actually run (Windows, Node 24.21.0) on the final code

| Command | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | **105/105 pass, 0 skipped** (includes `tests/vstep.test.ts` 34 tests and the IELTS archive regeneration from both pinned source commits) |
| `npm run build` | Vite build OK; `dist` 70 MB (incl. archive); precache 27 files, 13.6 MB |
| `BASE_URL=http://localhost:4173/ npm run e2e` | **28/28 pass** (onboarding/B1, B2 target, plan, reading autosave/highlight/grading/evidence, reading mock timer, listening practice/mock, writing, speaking Parts 1–3, vocab, grammar, mistakes retry, diagnostic, mock overall rounding + B1 requirement, invalid scores, cross-mock overall, export/import, IELTS export refused, legacy IELTS progress isolated, no console errors, mic denied, no Web Speech, no overflow at 390×844 / 1280×800 / 1920×1080, dark mode) |
| `npm run e2e:production` | **9/9 pass** against `dist` served under the strict `/ielts-sprint/` subpath without dotfiles (SW activation, MP3 replay, rewind by line, exam hold survives reload, VSTEP bank precached and IELTS archive not, offline cold reload of all routes, 206 byte ranges, missing-MP3 fallback, worker update removes legacy caches and keeps progress/downloads, simulated speech practice and full mock sequencing) |
| `npx tsx scripts/build-vstep.ts` | counts: 2 listening mocks / 70 q, 2 reading mocks / 80 q, 10 + 10 writing, 10 speaking sets, 15 audio parts attached, no warnings |
| `scripts/audio/qa_asr.py` (Whisper base.en) | 201 lines, weighted mean similarity 0.973, 10 lines < 0.85 (benign) |
| GitHub Actions on `main` | Merge `8cc051d` and its first follow-up failed the **quality** gate (deploy skipped, the live site stayed on IELTS): the production check that asserts legacy-cache removal opened a controlled page right after closing the old one, so on the slower Ubuntu runner the waiting worker (correctly) never activated. Only the test was changed (it now observes activation from an uncontrolled same-origin page); no gate, timeout or cleanup was relaxed. Run [46609034068](https://github.com/PHai237/ielts-sprint/actions/runs/46609034068) at commit `88011b6`: **build, quality and deploy all success** |
| Live site | `https://phai237.github.io/ielts-sprint/` checked after deploy: title "VSTEP Sprint B1", onboarding → dashboard "VSTEP.3-5 · chuẩn đầu ra B1 (bậc 3) · thi ngày 06/12/2026", plan with 6 cards, `vstep-*.json`, `sw.js` (VSTEP prefix, legacy clean-up, no dotfiles) and the MP3 served (HTTP 200), actual MP3 playback, Reading mock timer 1:00:00, no console/network errors. Offline reload on the live host was covered only by the CI production check, not repeated by hand |

## Not verified / known limits

- **No teacher or native-speaker review** of any VSTEP question, key, explanation or sample; **no human has listened to the audio** (machine round-trip only). Content may contain errors.
- Listening mocks are ~12–14 minutes of speech (+ question-reading holds), shorter than the ~40-minute paper.
- VNU sample test and Decision 729 were not opened as documents; format taken from two textual pages (VNU test-format, Học viện Ngân hàng). No official raw-score table; tie-rounding convention assumed.
- External links: 3 of the 7 user-supplied sites were not reachable (brodenwanner.com no address, hellovstep.com and vstep.vietdon.vn NXDOMAIN); the British Council domain was not re-openable from this machine today. Nothing from third parties is copied.
- No real-device (phone, Safari/Firefox, real microphone, native speech voices) testing.
- The IELTS archive (≈53 MB audio) still ships in the artifact though unused.

---

# Archived status — IELTS v1.1 (independent release review, 01/12/2026)

**v1.1 deployed:** code commit `3160d5898ec17b50994d5aa2462334926582b827`, [Actions 46494205722](https://github.com/PHai237/ielts-sprint/actions/runs/46494205722) build/quality/deploy success. [Live website](https://phai237.github.io/ielts-sprint/) independently checked: data match, corrected MP3 hash, actual playback, Vietnamese review, SW control and offline reload with attempts preserved. This section supersedes the archived hand-off/review sections below. Full evidence: [FINAL_REVIEW_V1.1.md](FINAL_REVIEW_V1.1.md), [final-production.json](generated/final-production.json).

- **Local release gates pass:** npm ci, lint, real TypeScript/@types/react typecheck, **79/79 unit/dataset tests (0 skipped, including regeneration of all six datasets)**, **Vite production build**, **23/23 E2E**, **9/9 strict Pages/offline production checks**. Final reruns use the served production build. Ubuntu CI separately passed 78 unit/dataset tests, 23 E2E and 9 production checks against the Pages artifact; production checks completed in 39.7 seconds.
- Vietnamese explanations: **701/1,051 (66.7%)**, Reading 371/591, Listening 330/460. Independent semantic review: **600/1,051**, including **187/187 priority Reading + 260/260 Part 1–2 Listening**, all 15 actual diagnostic grammar selections and diagnostic Writing/Speaking. Remaining 451 L/R questions not read individually by this reviewer. Labels across both authoring/review passes: 782 reviewed/corrected, 269 unlabelled.
- Static audio: **24/48 parts, 235/460 questions (51.1%)**; 19 Kokoro parts/190 questions. All 24 MP3s ffprobe/full decode pass, 19 hash/timestamp/signal checks pass. ASR: 115 lines, 3 actual MP3s; names/spelling flags remain. **No human listening, native pronunciation or Vietnamese teacher approval.** Headless English native voices: 0; browser speech behavior tested with a deterministic stub.
- Fixed unsupported/ambiguous question claims, invalid numeric variants, date/transcript contradiction (one MP3 regenerated), misleading Vietnamese explanations, missing grammar context, two Writing data errors, cue replay stop, mock holds after reload, offline-download first-load update, old-notebook Vietnamese fallback. No new content exclusions; keep 5 original manifest exclusions.
- Unreviewed supplementary exercises remain available with a notice/raw score; they cannot generate a band. Plan filters reviewed material; reviewed complete mocks remain available for Academic, GT and Listening. No progress reset, no backend/API/paid runtime service and no redesign.
- SW cold install and update activate; old shell removed while progress/downloads survive, offline reload/playback and byte ranges pass. Keep the prior `.nojekyll` CI-hang fix. Build **59,605,349 bytes**, first-install precache **16,428,316 bytes**; remaining Kokoro downloads are opt-in. Main E2E and production step each have a five-minute CI limit, cleanup remains required.
- 21 external links checked: 19 public pages opened; IDP 403 and British Council IELTS timeout remain unverified. Link-only, no copied third-party audio/content. Responsive checks at 390×844, 1280×800, 1920×1080 pass; screenshots inspected in light/dark, no physical mobile/Safari test.

---

# Archived status — content v1.1 (branch `content-v1.1`)

Written 2026-11-30 at the end of the v1.1 content work. **Not merged, not pushed to `main`, not deployed.** The sections below this one describe v1.0 (`main`) and are kept as history.

## What v1.1 adds (and what it does not)

| Task | Delivered | Not delivered / limits |
|---|---|---|
| A. Vietnamese explanations | Sidecar system + UI + Mistake Notebook support; **701 of 1,051 questions (66.7%)** have a substantive AI-assisted explanation: all Listening Part 1–2, Part 3 of tests 1–7, the diagnostic, **all 14 easy Reading passages** and 12 medium passages | **Not 100%.** Reading medium/hard and Listening Part 4 remain English-only (+ Vietnamese summary as in v1.0). Writing/Speaking model-answer explanations and Grammar `why` strings not translated. Nothing has had a human review. See `LOCALIZATION_REPORT.md` |
| B. Static audio | Kokoro-82M pipeline, 19 parts rendered (190 questions), **two full 4-part mocks (`lt_test_1`, `lt_02`) are 100% MP3**, timestamps, exam question-reading holds, opt-in offline download, browser-speech fallback | Remaining ~29 speech parts still use browser speech (rendering is resumable). **Nobody has listened to the audio**: only a machine round-trip (Whisper) was run. No Australian voice exists in Kokoro. See `AUDIO_GENERATION.md` |
| C. Semantic dataset quality | AI-assisted audit of every question that got an explanation (701 questions); labels `reviewed/corrected`; 1 transcript fix, 1 key-spelling fix, 2 prompt fixes; mechanical audit of all Writing/Speaking | 350 questions unaudited; Writing/Speaking content not read by a reviewer. See `CONTENT_QUALITY_REPORT.md` |
| D. Resources | 21 curated links (British Council LearnEnglish A2/B1, ESL-Lab, ELLLO, IDP, British Council IELTS, STUDY4, ieltsonlinetests) on the sources page and as extras under 3 plan tasks | The British Council IELTS listening page could not be opened (timed out); ESL-Lab pages other than one were not opened; ELLLO/BC terms not found/read — everything is link-only. Descriptions are from titles/summaries, not from listening to each item |
| E. Integrity | Everything is reproducible from `scripts/` (sidecars, fixes, audio manifest); regeneration test; stable-ID test; docs updated | |

## Schema changes (all backward compatible; `DATA_SCHEMA_VERSION` stays 1, `STATE_VERSION` stays 1)

- `Question.vi?`, `Question.quality?`, `Question.qualityNote?` (additive).
- `ListeningPart.audio` (file variant): optional `engine`, `lineTimes`, `holds`, `bytes`; `ListeningTest.audioKind` accepts `'mixed'`.
- `Mistake.explanationVi?` (optional snapshot; old exports import unchanged, tested).
- No learner data is reset or migrated.

## Commands actually run (Windows, Node 24.21.0, after the last import)

`npm run lint` clean · `tsc --noEmit` clean · `npm test` 77/77 · `npm run build` ok · `npm run e2e:production` 7/7 · `npm run e2e` 23/23 (run earlier on the same code, before the last content-only commits).

## Toolchain added

Local only (git-ignored): `.venv-tts/` (Python 3.12, CPU torch, kokoro 0.9.4, misaki, faster-whisper), `.tts-cache/`, ffmpeg (GPL build, tool only, not shipped) in `C:\My Future\ielts-tools\`. `eslint.config.js` now ignores those folders. CI workflow files were not touched.

## Hand-off

Branch `content-v1.1`; commit SHA = `git rev-parse HEAD`. Not run: real-device audio listening, human review of Vietnamese, GitHub Actions. Resume audio: see docs/AUDIO_GENERATION.md. Medium-passage counts in LOCALIZATION/QUALITY reports are slightly older than the totals above; docs/generated/coverage.md is authoritative.

---

# Status — production review, 2026-11-30

## CI hang follow-up — 2026-11-30

The workspace is now repository `PHai237/ielts-sprint`, branch `main`. The earlier no-repository statements below describe the original review snapshot.

Root cause verified against the downloaded artifact of run `46363729123`: `.nojekyll` is excluded by Pages artifact packaging, but was included in the generated Service Worker `cache.addAll` list. Its 404 rejects worker installation; `navigator.serviceWorker.ready` never resolves. The original production test had no timeout around that promise and printed no start-of-check log.

Fixed: build excludes dotfiles from offline resources (keeps `.nojekyll` in local dist as host metadata); production server deliberately returns 404 for dotfiles to reproduce Pages packaging. Service Worker ready has a 20-second Node deadline, controller a 10-second Playwright timeout; checks have 90-second deadlines and the suite a 240-second watchdog. Timestamped START/PASS/FAIL, SW/404 diagnostics and playback progress identify the active wait. Server startup and Chromium launch are inside try/finally; cleanup closes Chromium and the HTTP server independently, including startup failures. Actions step has `timeout-minutes: 5`; required test/deploy gates remain intact. No UI or app-flow change.

Verified locally: the **original CI artifact** reproduces `.nojekyll` 404 and exits **1** after the 20-second SW wait, with browser/server cleanup logged. An invalid `CHROME_PATH` exits **1** and closes the server even when browser launch fails. Lint/typecheck, unit tests **57/57**, Vite production build, main E2E **23/23** and production checks **6/6** pass. The repaired production suite takes approximately 44 seconds locally and closes both resources on success. `git diff --check` passes. Ubuntu verification/deploy is tracked by the GitHub Actions run associated with this fix commit; local results alone do not establish its result.

## Current verified state (supersedes the archived sandbox report below)

MVP reviewed and repaired with its existing UI and static React/Vite architecture preserved. **Real Vite production build passed.** Prepared for GitHub Pages; **not deployed**. The supplied workspace has no `.git` or remote, so Git diff/commit/push and actual GitHub Actions/Pages execution were not verified.

See [REVIEW_REPORT.md](REVIEW_REPORT.md) for findings, evidence, content amendments, TTS research and deploy instructions.

### Checks actually run on Windows

Node 24.21.0, npm 12.2.1, Playwright 1.65.1, Chromium 159.0.8154.6. CI is configured for Node 22 on Ubuntu; that environment has not run here.

| Check | Actual result |
|---|---|
| `npm install` | Passed; created lockfile |
| `npm ci` | Passed (after stopping Vite preview, which initially locked a native dependency on Windows) |
| `npm run lint` | Passed, 0 errors/warnings |
| `npm run typecheck` | Passed using real dependencies and `@types/react` 19.3.3; no handwritten JSX types |
| `npm test` | **57/57 passed** |
| `npm run build` | **Passed**, Vite 6.4.6; JS 531.82 kB (gzip 161.62 kB), CSS 45.83 kB (gzip 8.59 kB) |
| `BASE_URL=http://127.0.0.1:4173/ npm run e2e` | **23/23 passed**, against the final Vite build |
| `npm run e2e:production` | **6/6 passed**: strict Pages subpath, MP3 replay, offline reload/data/audio/206 ranges, native voice availability measurement, simulated speech practice and full 4-part mock sequencing/review/auto-submit |
| `npm audit` | **0 vulnerabilities** after upgrading Zod to 4.6.7 and rerunning validation |
| Data regeneration | Passed from both pinned source commits, `--skip-audio`; ffprobe measured originals, existing five MP3s retained; counts unchanged |
| Browser layout | 9 routes × 3 viewports (390×844, 1280×800, 1920×1080), no horizontal overflow; dark mode; screenshots in `.e2e/shots/` |

### Fixes in this review

- Lockfile, lint and required CI gates. Deploy waits for both build and quality. Quality tests the actual uploaded deploy artifact; PRs never deploy.
- Versioned, repo-scoped service worker for offline data/images/MP3, including byte-range responses for audio. Final dist: 24 files, 13,561,406 bytes.
- Speech cancellation while voices load; guard no longer silently skips dialogue; paused rewind and replay after completion; pending part transition cleaned on exit; MP3 replay after end.
- Full nested progress-import validation with file size/date checks, instead of accepting malformed state.
- Plan respects budgets without shrinking timed mocks; insufficient time explicitly means individual skills.
- Dashboard Overall uses one mock, not skill bands combined across different mocks; empty-state stats and L/R estimate labels corrected.
- Importer clarifies two GT stems and the parking-space question, fixes a transcript time interval and the pickup cue, adds 15 manually checked MP3 choice cues. Same answer keys/counts. Dataset tests now actually assert every Reading evidence quote/anchor and actual test question counts.
- Attribution/licence link and licence text included; all AI/synthetic disclosures retained.

### Limits still requiring honest qualification

- Native Chromium returned **0 English voices**. Speech order/pause/mock behavior passed with a simulated engine; **actual voice quality/accent/pronunciation has not been heard and approved** on the learner's devices. 415/460 Listening questions still depend on browser TTS. Offline speech requires a suitable local English voice.
- Speaking E2E uses a fake microphone. Real microphones, iPhone/Android, Safari/Firefox and the deployed HTTPS URL remain unverified.
- Automated consistency checks cover all 1,051 L/R questions; semantic review sampled passages/scripts and found the amendments above. No claim of full expert validation of the bank or model-answer bands.
- No new generated MP3s: Piper preparation-time generation was researched, but voice/dataset rights and audible quality need verification before shipping. This is optional follow-up, not a deploy prerequisite.
- Offline use needs HTTPS/localhost and a completed first cache download (~13.56 MB). External official resources need internet. Close older tabs to activate an updated build; browser storage can be cleared/evicted. Recordings remain in memory until downloaded.
- Build emits two harmless dependency comment-annotation warnings; npm reports ESLint 9 as out of support. No runtime error was observed in E2E.
- Existing source exclusions remain: `rt_gt_03` has 39 questions, so no band; missing map image/three source audio sections stay excluded.

### Deploy next

1. Create/use the user's GitHub repository, commit source plus lockfile (exclude `.review/`, `.e2e/`, `dist/`, `node_modules/`).
2. Enable Pages → GitHub Actions, push `main`, require **build + quality** to succeed before deploy.
3. Verify real `/<repo>/#/...` reload, audio/assets, learner-device English voice and microphone; test airplane-mode reload after caching. See `REVIEW_REPORT.md` for the complete checklist.

---

## Archived report from the original offline scaffold (not current verification)

The following records the earlier environment and known limitations at that time. Its missing-lockfile/real-typecheck/deploy-gate statements and next steps are superseded by the production review above.

## Done (usable now)

| Area | What works |
|---|---|
| Onboarding | name, Academic/GT, exam date + time (Asia/Ho_Chi_Minh), target band, daily minutes |
| Dashboard | countdown (VN time), target, today's tasks with auto/manual completion, resume in-progress attempts, skill cards (no numbers until real attempts), weaknesses, mistake count, history, official links |
| 6-day plan | dated days ending on exam day; tasks dropped/shrunk to fit the daily budget; day before exam capped at 2.5 h; adaptive extra drill for the top weakness; exam-day checklist |
| Diagnostic | 5 steps (Listening P1, easy Reading, 15 grammar items, short Writing, Speaking P1); results shown as % and weak question types — deliberately no band |
| Reading | Academic/GT lists by difficulty and type filter; 2-column desktop / tab-switch mobile; highlight (persisted), flag, navigator, count-up or 60-min deadline timer; autosave + refresh recovery; deterministic grading; review with evidence highlighted in the passage, Vietnamese diagnosis, source explanation, "why other options are wrong" |
| Listening | file audio (MP3) and browser speech (multi-voice) players; practice: replay, −10 s / −2 lines, speed 0.75–1.25, transcript with answer lines after submit; mock: play once, no pause/transcript, auto-advance parts, 2-min check timer then auto-submit; position restored after refresh |
| Writing | Academic Task 1 (charts rendered from data: bar, grouped, stacked, line, pie, table, process, map, mixed — each with table view), GT letters, Task 2; analysis guide, structure, linkers, common errors (VN); editor with autosave, word count, timer; model answers band ~5–6; 4-criteria self-check; "copy essay + evaluation prompt" for an external AI. No band is generated |
| Speaking | linked P1/P2/P3 sets; MediaRecorder recording + playback + download; P2 1-min prep → 2-min auto-stop; tips, sample extensions, band 5/6 model answers; self-check. No band/pronunciation score is generated |
| Vocabulary | 211 entries, VN meaning, IPA, examples, collocations, speech pronunciation, Leitner flashcards, 10-question quiz (both directions) |
| Grammar | 25 points with VN rule summaries, 173 items, 15-item mixed set, VN rule shown on every answer |
| Mistake notebook | auto-saved wrong answers (skill, type, given/correct, diagnoses, explanation, count, timestamps, status); stats by diagnosis and question type; weakness ranking; retry of up to 20 open items with context; "practise this type with another passage" links |
| Mock test | 4 skills; L/R auto-scored with estimated band; W/S band entered from external assessment; Overall only when all four exist, rounded per ielts.org; history table |
| Settings | theme (light/dark/system), explanation language VN/EN, JSON export/import with schema version, reset, bank counts |
| Deploy | GitHub Actions → GitHub Pages, relative base + hash routing |

## Not done / limitations

- **No real recorded audio** for 415 of 460 listening questions: they use the browser's speech engine. If the device has no English voice, the player shows a Vietnamese fix-it message; mock tests for those parts cannot be taken on that device. Only 45 questions have MP3 (synthetic TTS, band ~8).
- Speech playback with real voices was **not verified** in the build sandbox (headless Chrome there has 0 voices). Sequencing/pause/error handling is covered by `tests/speech.test.ts` with a fake engine.
- Source explanations are English; Vietnamese is provided as a structured summary (location, evidence, diagnosis), not a translation.
- Difficulty labels come from the sources and are not calibrated; band conversion is an estimate passing through the official ielts.org anchor points only.
- Recordings live in memory only (lost on reload unless downloaded).
- Progress is per device/browser (no sync). LocalStorage is limited to ~5 MB; current usage is small (no audio stored).
- No `package-lock.json` yet (see README).

## Tests actually run (2026-11-30, build sandbox)

Environment note: the sandbox had **no npm registry access**, so Vite, `@types/react`, `lucide-react` and vitest could not be installed. Verification used preinstalled tools instead:
- build: `node scripts/local/build.mjs` (esbuild + Tailwind 4.3 compiler, same sources; `lucide-react` aliased to the identical Lucide glyphs from `react-icons/lu`)
- typecheck: `tsc --noEmit -p scripts/local/tsconfig.local.json` (strict, real types for all app logic; **minimal hand-written React typings** — JSX props are loosely typed here). The real `npm run typecheck` with `@types/react` runs in the CI `quality` job and has **not** been run yet.
- unit tests use `node:test` via `tsx` (same command as `npm test`).

| Check | Result |
|---|---|
| Unit + dataset tests (`tsx --test tests/*.test.ts`) | **53 / 53 pass** — answer normalisation, word limits incl. "AND/OR A NUMBER", no fuzzy acceptance, plural/article/spelling/number diagnoses, official band anchors, Academic vs GT tables, overall rounding (6.25→6.5, 3.875→4.0, 6.125→6.0, .75 up, null unless 4 bands), mistake notebook, weakness ranking, plan dates/budget/adaptation, VN timezone, deadline timer drift, export/import, refresh recovery, speech player, dataset schema + key self-grading for all 1,051 questions + cue lines + audio files + pinned commits |
| Strict typecheck (local config) | **0 errors** |
| Local production build | OK — app.js 473 KB, app.css 56 KB (minified, before gzip) |
| E2E (`e2e/run.mjs`, Chrome for Testing 153, headless) | **22 / 22 pass** — onboarding; reading autosave/refresh, highlight persistence, grading 2/13 + spelling diagnosis + evidence + 11 mistakes; reading mock 60:00 deadline and auto-submit after an expired deadline + reload; MP3 playback; listening mock play-once/no transcript/band; writing word count/autosave/clipboard prompt/no fake band; speaking record + playback (fake mic); vocab quiz; grammar mix; retry marks mistake fixed; mock overall 6.25→6.5 only with 4 bands; JSON export → import in a fresh browser; microphone permission denied message; no Web Speech API → graceful notice + speech mock disabled; **no horizontal overflow** on 9 pages at 390×844, 1280×800, 1920×1080; dark mode |
| Console errors during E2E | none |
| `vite build`, real `@types/react` typecheck, GitHub Pages deploy | **not run here** (no registry access) — run by the workflow on first push |

## Bugs found and fixed during testing

- Countdown showed `1:00:01` on the first frame after starting a timer (stale clock state).
- Listening list crashed (temporal dead zone) after adding single parts — caught by E2E.
- Grid columns expanded past the viewport on mobile when a card contained truncated text.
- 19 listening answers spoken as words were wrongly rejected by the first import validator; replaced by cue-line number verification.
- Grammar mix initially picked only meaning-interpretation items; now prefers form-focused items.

## Next steps

1. Push to GitHub, enable Pages (Source: GitHub Actions), check the `quality` job: fix any `@types/react` typecheck messages, commit `package-lock.json`, switch to `npm ci`.
2. Open the deployed site on the learner's phone and laptop; confirm an English voice exists (Listening → Part 1 → Phát).
3. Optional content work: record or generate real multi-voice MP3s for the band 5–6 BandReady scripts; translate source explanations to Vietnamese with human review.
