# VSTEP conversion report (IELTS Sprint v1.1 → VSTEP Sprint B1 v2.0)

Written 01/12/2026. The learner no longer takes IELTS; they need **VSTEP.3-5** for the graduation standard (assumed B1, bậc 3; practice target 5.5/10; exam date 06/12/2026, configurable). The v1.1 project was converted in place (React/Vite/TypeScript/Tailwind, GitHub Pages, same UI), not rebuilt.

## 1. Preservation of the IELTS version

- Tag `ielts-v1.1` and branch `ielts-v1.1-archive` point to commit `5722183` (the deployed v1.1) and were pushed to `origin` before any change. Nothing was force-pushed.
- The IELTS data (`public/data/{reading,listening,writing,speaking,manifest}.json`, `public/audio/{kokoro,ielts-ai-dataset}`, `public/media`) and its import pipeline stay in the repository as an archive, still tested, but are never loaded or precached by the app.
- Learner progress: VSTEP uses LocalStorage key `vstep-sprint:v1`. The old `ielts-sprint:v1` key is left untouched. On first run only name, theme, explanation language and vocabulary boxes are carried over; attempts, mistakes, mocks and drafts are **not**. Settings offers "Tải bản sao lưu tiến độ IELTS". An IELTS Sprint export file is refused on import (no mixing). Covered by `tests/vstep.test.ts` and an E2E step.

## 2. Exam format implemented (checked against the sources in `DATA_SOURCES.md`)

| Skill | VSTEP.3-5 | In the app |
|---|---|---|
| Listening | ~40 min, 3 parts, 35 MCQ | 2 mocks: Part 1 = 8 short clips (1 question each), Part 2 = 3 conversations (4 each), Part 3 = 3 talks (5 each). Practice by part (replay, −2 lines, speed 0.75–1.25×, transcript after submit); mock plays once, no pause, question-reading holds, 2-minute check timer then auto-submit |
| Reading | 60 min, 4 passages × 10 MCQ, 1,900–2,050 words | 2 mocks (1,968 and 1,943 words). Two-column layout, highlight, flag, count-down timer, autosave, evidence in review. Question types: main idea, detail, vocabulary in context, reference, inference, purpose, attitude |
| Writing | 60 min; Task 1 email/letter ~120 words (1/3), Task 2 essay ~250 words (2/3) | 10 Task 1 + 10 Task 2 prompts, Vietnamese guidance, B1 samples, word counter, timer, autosave, checklist, "copy essay + VSTEP grading prompt". No chart/map/process tasks |
| Speaking | 12 min, 3 parts | 10 sets. Part 1: two topics, 4–5 questions; Part 2: situation + options A/B/C, Vietnamese ideas, vocabulary, opening/choice/argument/rebuttal/conclusion frame, B1 sample that rejects the other two options; Part 3: topic, simple idea map (own ideas allowed), follow-up questions. Recording/playback/download kept. Suggested practice time 3/4/5 minutes (explicitly **not** presented as an official rule) |

Removed from the VSTEP path: TRUE/FALSE/NOT GIVEN, YES/NO/NOT GIVEN, matching headings, gap-fill, Academic Task 1 charts/maps/process, cue cards.

## <a id="điểm-số"></a>3. Scoring (`src/lib/vstep.ts`, not the IELTS table)

- Each skill 0–10, steps of 0.5; overall = mean of the four skills rounded to 0.5. Classification: < 4.0 below B1; 4.0–5.5 B1 (bậc 3); 6.0–8.0 B2 (bậc 4); 8.5–10 C1 (bậc 5). Worked examples published by Ace of English (5.5/6/6/6 → 6.0; 5/5.5/6/6 → 5.5) are unit-tested.
- Rounding of exact ties (.25 → .5, .75 → next whole) is an **assumption** copied from common practice; to be confirmed with the exam organiser.
- No official raw-score conversion for Listening/Reading was found for these mock forms. The app shows **correct ratio × 10 rounded to 0.5**, labelled "ước lượng", and only for a complete 35/40-question mock. Short sets show counts and percentages only. No CEFR level is inferred from a mini test or the diagnostic.
- Writing and Speaking are never scored by the app; scores (0–10) are typed in from a teacher or an external AI. Task 1/Task 2 scores can be combined with weights 1/3 and 2/3. Overall exists only when the four scores belong to the **same** mock; the dashboard does not combine scores from different mocks.
- Configurable: required level (B1/B2/C1; default B1) and optional per-skill minimums; the mock page reports "đạt/chưa đạt (ước lượng)" accordingly.

## 4. Content written (all new, CC0, AI-assisted, machine-checked, **not teacher-reviewed**)

| Item | Count | Notes |
|---|---:|---|
| Listening mocks | 2 × 35 questions | 14 audio parts, 3 conversation/talk lengths, 12.4 MB total (27.1 min of speech incl. diagnostic) |
| Listening diagnostic | 5 questions | separate from the mocks |
| Reading mocks | 2 × 40 questions (8 passages) | 1,968 and 1,943 words |
| Reading diagnostic | 6 questions | 164 words |
| Writing Task 1 / Task 2 | 10 / 10 (+1 diagnostic email) | Task 2 topics adapted from IELTS archive prompts |
| Speaking sets | 10 | Part 1 questions reused from the CC0 archive |
| Vocabulary / grammar | 211 entries / 173 items | reused unchanged |
| Questions with Vietnamese explanation | 161 of 161 VSTEP questions (150 mock + 11 diagnostic) | each states the key, the evidence, why the others fail and the trap |

Reuse decisions (the brief asked to reuse what truly fits and not to just rename or cut 40 → 35):
- Old Listening transcripts/MP3s were 5-minute, 10-question sections (form, map, matching, note completion); their questions cannot be converted to 4-option MCQ without rewriting every item, and their lengths do not match Part 1–3. They were **not** relabelled. New scripts were written; the Kokoro pipeline, voices, player, offline logic and tests were reused.
- Old Reading passages are 700–900 words with IELTS-only question types. New B1–B2 passages (~480 words) were written.
- Reused: Writing Task 2 topics, Speaking Part 1 questions, all vocabulary and grammar, the Vietnamese explanation format, the UI components and the whole test/E2E/CI infrastructure.

Answer keys: authored keys are re-balanced per mock at build time (listening 9/9/9/8 and 9/9/9/8 for A–D; reading 10/10/10/10), and `tests/vstep.test.ts` fails if a letter dominates or an explanation no longer names the right key.

## 5. Supplementary practice sources (links only)

Reachable and linked: VNU format and sample-test pages, Học viện Ngân hàng format page, Ace of English (hub, Listening, Reading, Writing, Speaking, scoring), tuhocvstep.com listening page (content is JavaScript-rendered, tests could not be listed), vstep.edu.vn. **Not reachable on 01/12/2026 and therefore not used in the plan**: brodenwanner.com (no address record), hellovstep.com and vstep.vietdon.vn (NXDOMAIN). British Council, ESL-Lab and ELLLO B1 listening links from v1.1 are attached to Listening tasks; the British Council domain could not be re-opened from this machine during the conversion (checked in v1.1). Nothing from third-party sites is copied or called through private APIs. Every link is attached to a plan task via `extras`.

## 6. Plan

`src/lib/plan.ts`: five study days and exam day, computed from today and the exam date (default 01/12 – 06/12/2026):
01/12 familiarise + diagnostic + Writing/Speaking frames · 02/12 Listening Part 1–2 + Reading information/keyword skills · 03/12 Writing Task 1–2 + Speaking Part 2 · 04/12 full mock (35 + 40 + 60 + 12 min) + Vietnamese error review · 05/12 light revision (Speaking Part 3, vocabulary, grammar, mistake notebook) · 06/12 exam day. Default 3.5 h/day, adjustable; the day before the exam is capped at 2.5 h; a weak question type found in the learner's results adds a drill. If fewer than five days remain the days are merged (the mock day is never shortened); stored plan start keeps earlier days visible; task ids are stable.

## 7. Tests and checks

See `docs/STATUS.md` for the commands that were actually run and their results. New/changed tests: `tests/vstep.test.ts` (scoring, structure, datasets, IELTS/VSTEP separation), plan tests in `tests/progress.test.ts`, precache policy in `tests/audio.test.ts`, E2E (`e2e/run.mjs`) and production/offline checks (`e2e/production.mjs`, strict Pages subpath, no `.nojekyll`-style precache failures, legacy cache clean-up).

## 8. Not done / limitations (honest list)

- **No teacher, native-speaker or human listening review.** Questions, keys, Vietnamese explanations, samples and scripts were written by an AI and checked mechanically (schema, evidence strings, key balance) and by a read-through by the author. Some wording may be unnatural or contain mistakes.
- **Audio was never listened to by a person.** Whisper (`base.en`) round-trip QA gives a weighted mean line similarity of 0.973 (per part 0.93–0.99) (see `docs/AUDIO_GENERATION.md`), which measures machine intelligibility only. Voices are synthetic; Kokoro has no Australian voice and `af_nicole` was not available offline, so no part uses it.
- The Listening mocks contain about 12–14 minutes of speech (plus ~2.5 minutes of question-reading holds), shorter than the ~40-minute official paper. They are good for practising the three parts and the exam procedure, not a perfect time simulation.
- The VNU sample test could not be opened by the automated client; the app's structure follows the textual format pages (two sources). The official scoring tie-break and any official Listening/Reading raw-score conversion were not found.
- Reading passages include fictional people, places and "studies"; the UI says so. They are B1–B2, not calibrated against official VSTEP difficulty.
- Only two full mocks per receptive skill (as requested): after both are used, the learner is pointed to external practice.
- Real-device checks (phone/Safari/Firefox, real microphone, native voices) were not performed; Playwright with a fake microphone only.
- The IELTS archive is still shipped in the deploy artifact (about 53 MB of audio and 3.5 MB of JSON) although unused; removing it would be a repository clean-up, not a behaviour change.
