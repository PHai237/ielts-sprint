# Vietnamese localisation report (content v1.1)

> Release update 01/12/2026: [FINAL_REVIEW_V1.1.md](FINAL_REVIEW_V1.1.md) and [generated/coverage.md](generated/coverage.md) supersede the hand-off counts below. Actual coverage is 701/1,051 (Reading 371/591, Listening 330/460). Independent second AI review: 600 L/R questions, including all 447 priority questions. No human review is claimed.

All Vietnamese explanations in this report are **AI-assisted** (written by Claude while reading each passage or transcript against the answer key). They are labelled in the app ("Lời giải tiếng Việt do AI hỗ trợ biên soạn, không phải bản chữa chính thức") and in the data (`vi.provenance = "ai_assisted"`). No human has reviewed them yet; a native Vietnamese IELTS teacher should spot-check them before they are presented as authoritative.

## Coverage at hand-off

The exact, regenerated tables (by skill, set/test ID, question type, part, difficulty) are in **[generated/coverage.md](generated/coverage.md)** (`npx tsx scripts/report-coverage.ts`). Summary at the time of writing:

| | Questions | With Vietnamese explanation |
|---|---:|---:|
| Reading | 591 | 187 (31.6%) — **all 14 easy passages** (Academic 9, GT 5) |
| Listening | 460 | 320 (69.6%) — **Part 1 and Part 2 complete (260 q), Part 3 of tests 1–6, the three accent drills in use, the diagnostic** |
| **Total** | **1051** | **507 (48.2%)** |

**Not 100%.** The brief's target was 100% of the 1,051 questions; this is not met. What is complete is the P0 scope: the diagnostic (Listening Part 1, Reading easy Academic + GT), every Part 1 and Part 2 Listening part, every easy Reading passage of both formats. Not done: Reading medium (226 q) and hard (178 q), Listening Part 3 of test 7 and the single Part 3 drills, all of Part 4, Band-8 sections 3–4. Nothing is reported as translated unless the sidecar passed the loader checks and appears in the shipped data.

## What each explanation contains

For each question: the correct answer and why (tied to quoted wording), a Vietnamese rendering of the evidence sentence (`evidenceMeaning`), 1–3 keyword/paraphrase pairs, the trap where there is one, a one-line tip to avoid the same mistake, and — for choice questions — why the checked wrong options are wrong (`distractors`). The English source explanation, trap and distractors are kept untouched and shown in a collapsible "bản gốc tiếng Anh" section. Nothing is shown before grading (Mock Mode: nothing until submit; covered by `tests/content.test.ts`).

## Where it lives (reproducible)

| Piece | Location |
|---|---|
| Authoring files | `scripts/content/vi/reading/<passageId>.json`, `scripts/content/vi/listening/<partId>.json` (compact keys `e m kw t d tip q qn`, documented in `scripts/content/vi-loader.ts`) |
| Merge + validation | `scripts/import-data.ts` (`applyOverlay`) — re-run on every `npm run import-data`, so regenerating the bank never loses it. `tests/content.test.ts` proves the regenerated Reading/Writing/Speaking/Vocab/Grammar files are byte-identical to the shipped ones |
| Schema | `Question.vi` (`QuestionVi`), `Question.quality`, `Question.qualityNote` in `src/lib/schema.ts` — all optional, so old data and old progress files still load |
| UI | `ReviewBlock` in `src/components/Questions.tsx`; Mistake Notebook shows a snapshot (`Mistake.explanationVi`, optional) |
| Helper to author | `node scripts/tools/pack.mjs <passage or part id>` prints the text + keys + cues |
| Loader safeguards | rejects non-Vietnamese text, generic phrases ("phù hợp với đoạn văn", TODO), duplicate ids, unknown quality labels, and `corrected/ambiguous/excluded` labels without a ≥20-character audit note |

The loader rejects a whole entry on error and the importer records the error as a warning in `manifest.json`; `tests/content.test.ts` fails if any sidecar has an error or points at a question that does not exist.

## Extra answer variants added while translating

Because explanations tell learners an answer is "28", "eight" or "two-year", the importer now accepts the *same* answer in the other form IELTS accepts: digits ↔ number words (`40`/`forty`, `forty-five minutes`/`45 minutes`), ordinals (`eighth`/`8th`), clock separators (`8.30`/`8:30`/`08:30`), `N-unit` adjectives (`two-year`/`2-year`) and weekday singular/plural. 80 variants were added across the bank. This is exact matching against a longer list, **not fuzzy matching**: `fourty`, `Saturdays` for `Saturdays` + a typo, etc. remain wrong. Phone numbers are still compared as typed (`01472330915`), so a learner who types spaces will be marked wrong — a known limitation, noted in the quality report.

## A3 — Writing, Speaking, Vocabulary, Grammar guidance

Reviewed by reading the existing Vietnamese layer (`src/content/writingGuide.ts`, `scripts/content/vocab-vi.ts`, `grammar-vi.ts`, `src/lib/qtypes.ts`) and the sample screens' code:

- **Already Vietnamese**: Writing analysis guide, structures, linkers, common errors, checklists; Speaking A-R-E expansion and self-check; vocabulary glosses (211) and grammar rule summaries (25); diagnosis messages.
- **Still English only (not translated in this release)**: the source *model-answer explanations* (`limits`/`what caps it`, `teaches`, `bandMove`, `examNote`), Speaking `shape/extend/error.why`, Grammar `why/tip` for the 173 items, and the Writing/Speaking *prompts and model texts* themselves (intentionally English). Translating ~9,000 short strings was out of reach in this session; it is the next best use of time after the Reading medium/hard explanations. No placeholder or half-translated text was added.

## How to continue

1. `node scripts/tools/pack.mjs rp_ac_08_p2 rp_ac_09_p2` (any passage/part id) → read it.
2. Write `scripts/content/vi/reading/<id>.json` with one entry per question id (copy any existing file as the template).
3. `npm run import-data` → check `manifest.json` warnings → `npx tsx scripts/report-coverage.ts` → `npm test`.
4. Add the id to `PRIORITY_READING` / `PRIORITY_LISTENING` in `tests/content.test.ts` so the 100%-coverage test protects it.
