# AGENTS.md — rules for anyone (human or agent) continuing this project

Read `docs/STATUS.md` first (what works, what was/wasn't verified), then `docs/DATA_SOURCES.md` and `docs/VSTEP_CONVERSION_REPORT.md`. The IELTS history lives in `docs/FINAL_REVIEW_V1.1.md`, `docs/LOCALIZATION_REPORT.md`, `docs/CONTENT_QUALITY_REPORT.md`, `docs/AUDIO_GENERATION.md` (tag `ielts-v1.1`, branch `ielts-v1.1-archive`).

## Product constraints (do not break)
- Static site only: GitHub Pages at `https://phai237.github.io/ielts-sprint/` (repository name unchanged on purpose), no backend, no API keys, no LLM calls, no login, no cloud DB. Every main feature must work offline once loaded.
- Learner: Vietnamese, **VSTEP.3-5**, assumed graduation standard **B1 (bậc 3)**, practice target 5.5/10, exam 06/12/2026 (Asia/Ho_Chi_Minh, UTC+7, no DST) — all configurable. UI in Vietnamese; test content in English.
- Scoring (`src/lib/vstep.ts`): each skill 0–10 in steps of 0.5; overall = mean of four, rounded to 0.5 (.25 up, .75 up); <4.0 below B1, 4.0–5.5 B1, 6.0–8.0 B2, 8.5–10 C1. **Never use IELTS band tables.** Listening/Reading score = correct ratio × 10 rounded to 0.5, only for a full 35/40-question mock, always labelled "ước lượng". Never invent scores: the app never produces a Writing/Speaking/pronunciation score (the learner types one from an external assessor); Overall only when four skills of the **same mock** exist; never infer an exact CEFR level from a short set; never show stats before the learner has attempts.
- Never present AI-written material as an official VSTEP test. Keep source attribution and licences (CC0, CC BY 4.0 for the IELTS archive) visible. Synthetic audio is never described as an official recording.
- Answer checking is deterministic: choice keys match exactly; text answers (grammar/vocab only now) match after `normaliseAnswer`. **No fuzzy acceptance.**
- Mock mode: no answers/explanations/transcripts before submit; listening audio plays once, no pause.

## Architecture
- React 19 + TypeScript strict + Tailwind 4 + lucide-react, built with Vite (`base: './'`), hash router (`src/lib/router.tsx`).
- Data: `public/data/vstep-{listening,reading,writing,speaking,manifest}.json` produced by **`scripts/build-vstep.ts`** from `scripts/content/vstep/**`; `vocab.json` and `grammar.json` are shared. The other JSON files in `public/data` (reading, listening, writing, speaking, manifest) and `public/audio/{kokoro,ielts-ai-dataset}` are the **IELTS archive**: kept, tested, never loaded or precached by the app. Schemas: `src/lib/schema.ts` (zod). `src/lib/data.ts` maps keys to files (`DATA_FILE`).
- State: one object in LocalStorage key **`vstep-sprint:v1`** (`src/lib/storage.ts`). The old `ielts-sprint:v1` key is never written; on first run only name, theme, explanation language and vocabulary boxes are carried over, and a backup download is offered. Fields named `band` in attempts/mocks hold a VSTEP 0–10 score (name kept for storage compatibility). Add fields with defaults in `migrate()`.
- Pure logic lives in `src/lib/` and is unit-tested: `scoring.ts` (answer checking), `vstep.ts` (scores), `progress.ts`, `plan.ts` (5 study days + exam day, computed from today and the exam date; merges days when fewer remain), `timer.ts`, `speech.ts`.
- In-progress attempts: `useSession(key)` autosaves answers/flags/deadline/extra to `state.inProgress[key]`. Timers use absolute deadlines.
- Pages in `src/pages/`; focus (exam) pages render inside `FocusShell`.

## Content layers — never hand-edit `public/data/*.json` or `public/audio/vstep/manifest.json`
- **Authoring**: `scripts/content/vstep/` — `listening-1.ts`, `listening-2.ts`, `reading-1.ts`, `reading-2.ts`, `writing-t1.ts`, `writing-t2.ts`, `speaking.ts`, `diagnostic.ts`. Run `npm run build-vstep`. The builder validates schemas, 4 options, evidence-in-text, 35/40 question counts, word counts, and **rebalances answer letters per mock** (the authored order is not what ships; Vietnamese letter references are remapped and the build fails if an explanation no longer starts with `Đáp án <key>`).
- **Audio**: `scripts/audio/render_listening.py --data public/data/vstep-listening.json --out public/audio/vstep --speed 0.85 --precache --parts …` (Kokoro-82M, local `.venv-tts`, resumable). The builder attaches a file only when the transcript hash matches. Changing a transcript means re-rendering that part. Every VSTEP MP3 is precached (≈14 MB).
- **Vietnamese explanations**: every VSTEP question carries a substantive explanation (`vi`), labelled "AI hỗ trợ". Do not add placeholders.
- **Curated external practice**: `src/content/resources.ts` (links only; never copy or download third-party audio/tests; record what was actually checked).
- Tools: `scripts/report-coverage.ts` (IELTS archive coverage), `scripts/audio/qa_asr.py`.

## Conventions
- TypeScript strict incl. `noUncheckedIndexedAccess`; no `any` in `src/` (the build scripts may use a local `Any` alias).
- Vietnamese copy is short and concrete; no emoji as icons; indigo accent; light/dark via the `dark` class.
- Question types: VSTEP uses `detail`, `gist`, `purpose`, `attitude`, `inference` (Listening) and `main_idea`, `detail`, `vocab_context`, `reference`, `inference`, `purpose`, `attitude` (Reading). Labels and tips: `src/lib/qtypes.ts`. Do not reintroduce TRUE/FALSE/NOT GIVEN, headings, gap-fill or chart tasks into the VSTEP path.
- The service worker must never `cache.addAll` a file the Pages artifact does not contain (dotfiles such as `.nojekyll`), nor the IELTS archive.

## Commands
`npm run dev` · `npm test` · `npm run lint` · `npm run typecheck` · `npm run build` · `npm run build-vstep` · `BASE_URL=… npm run e2e` (needs a served build) · `npm run e2e:production` (needs `dist/`) · `npm run import-data` (IELTS archive only; needs sibling clones `../ielts-prep`, `../ielts-ai-dataset` + ffmpeg).

## Definition of done for a change
`npm run lint`, `npm test`, `npm run typecheck` pass, `npm run build` succeeds, E2E and production checks pass against the build, and `docs/STATUS.md` is updated with what was actually run and what was not (no claim of human listening review or teacher review unless it happened).
