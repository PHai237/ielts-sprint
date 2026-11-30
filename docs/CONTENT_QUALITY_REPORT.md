# Content quality report (semantic audit, v1.1)

> Release update 01/12/2026: this is the original authoring report. [FINAL_REVIEW_V1.1.md](FINAL_REVIEW_V1.1.md) records the independent second AI review (600/1,051 L/R questions), further corrections, actual tests and release status. Current reviewed/corrected labels: 782; 269 unlabelled. Those labels include the first authoring pass, not 782 independently or human-reviewed questions.

## Honest scope and confidence

The Reading and Listening banks were *schema-validated and consistency-tested* in v1.0, not semantically reviewed. In v1.1 an AI model (Claude) re-read each audited passage/transcript while writing the Vietnamese explanation and checked the answer key against it. **This is an AI-assisted audit, not an expert or examiner review.** It catches wrong keys, ambiguous stems, answers that do not occur in the text, broken cues and map-direction errors; it cannot certify difficulty, band level, natural phrasing, or what an IELTS examiner would accept. It was done once, by one reader, with no independent second check. Nothing here claims a band certified by an examiner.

## Totals and coverage

Regenerated tables: [generated/coverage.md](generated/coverage.md) (`npx tsx scripts/report-coverage.ts`).

| Item | Total | Semantically audited | Not audited |
|---|---:|---:|---:|
| Reading questions | 591 | 187 (14 easy passages) | 404 (Reading medium/hard, all of them) |
| Listening questions | 460 | 320 (all Part 1–2, Part 3 of tests 1–6, drills) | 140 (Part 3 of test 7 and singles, all Part 4, Band-8 s3–s4) |
| Writing prompts / models | 102 / 204 | **mechanical** checks on all; hand-reading of 6 | rest |
| Speaking sets | 108 | **mechanical** structure checks on all | content/naturalness not reviewed |
| Vocabulary / Grammar | 211 / 173 | not reviewed (unchanged from v1.0) | all |

Labels in the data (`Question.quality`): `reviewed` and `corrected` = audited; unlabelled = `needs_review` (default). `ambiguous` and `excluded` are supported by the importer and test-protected but **no item currently needs them**: nothing audited was ambiguous enough to exclude. Excluded items would be dropped from the shipped bank and listed in `manifest.excluded` with the audit note. Only `reviewed`/`corrected` items are in the diagnostic and the plan's priority passages (enforced by `tests/content.test.ts`); the unaudited items remain usable for practice but are not used where a band is computed except in the existing 40-question mock tests, whose unaudited passages are listed in the generated table.

## Defects found and what was done

| # | Item | Finding | Action | Effect on learners' history |
|---|---|---|---|---|
| 1 | `ls_03_p2-14` (map, willow beds) | Script said "on your **right** as you come off the bridge", but the only far-bank position (14) on the plan is north of the bridge, i.e. on the **left** | Transcript fixed in `scripts/content/answer-fixes.ts` (`TRANSCRIPT_FIXES`); key unchanged; labelled `corrected`; audio is rendered from the fixed text | none (key unchanged) |
| 2 | `ls_05_p1-7` | Key accepted only `28 days`; speaker says "twenty-eight days" | accepted → `28 days / 28 / twenty-eight days / twenty-eight`; `corrected` | previously wrong "28" would now be correct; open mistake entries become "fixed" when retried; nothing already marked correct changes |
| 3 | `aid-mock1-3`, `aid-mock1-7` | Prompts contained a stray `**` instead of a gap | importer normalises to `______`; labelled `corrected` | none |
| 4 | 80 numeric keys across the bank | digit-only or word-only keys although IELTS accepts both | importer adds the other form (see LOCALIZATION_REPORT) | only turns previously-wrong equivalent spellings into correct |
| 5 | v1.0 review items (`rp_gt_01_s1-1`, `-9`, `ls_t1_p2-13`, transcript time, `aid-band8-test1-8` cue) | already corrected in v1.0 | re-verified against the text; labelled `corrected` with the original reason | none |
| 6 | `ls_dx_ta0x` accent drills | `ls_dx_ta03` is "Australian" but Kokoro has no Australian voice | rendering skipped for `ls_dx_ta03` unless an AU voice is available; browser speech keeps being used | n/a |

**Answer-key changes: none of the keys' meaning was changed.** Every audited key was found consistent with its text. The corrections above are in stems, transcript text, cues or accepted spellings. Question IDs are unchanged; `tests/fixtures/v1.0-ids.json` + a test prove all 1,051 v1.0 ids, 44 passages, 48 parts and every test still exist.

## Observed, deliberately left unchanged (flagged for a human)

- `ls_06_p1` table: the note "book two days ahead" next to the drum sander is not stated anywhere in the audio. It does not affect any answer. A note in the source layout, not corrected.
- `ls_07_p2` table: the row "Grand parade — Saturday 11 a.m." is not in the script; again not asked.
- `ls_03_p3-21`: the key B ("research question too broad") is the best match, but the tutor never says "broad" — he says the question measures four different things; option C is stated as supporting detail. Kept as `reviewed` with a note. `ls_02_p3-21`: B vs C is separated only by "she's said yes in writing" vs the already-arranged meeting; note added.
- `ls_dx_p2m09-19`: option C ("cover the ground too quickly") is mentioned as a joke that "sorts itself out"; the tutor then says the one thing new people get wrong *every single time* is empty sheets, so B stands.
- Reading sentence completions that copy a phrase with an article (`the earliest recorded`, `the migration`) accept that exact copy only.
- Phone-number answers must be typed without spaces.
- Several listening scripts ask the learner to *infer* a speaker's first name from narrator lines that are not in the transcript view (e.g. "Greg", "Callum"); harmless.

## Writing and Speaking (mechanical audit + sample)

`npx tsx scripts/audit-writing-speaking.ts` (output: `docs/generated/writing-speaking-audit.json`):

- **Writing**: 204 model answers (102 prompts). All meet the task minimum word count (150 / 250). In Academic Task 1, 872 numbers in the models were compared with the chart data; **45** were not found in the data. Six of those were read in context: all were age-band labels (25–39, 40–59), complements (72 vs 28), or interpolated years ("lines crossed around 2011" — consistent with the data). No invented figure was found among the six; the other 39 were **not** read. This tool cannot check grammar, whether the whole task was answered, or the claimed band; no band is "certified". Models above band 7 are not imported (v1.0 rule).
- **Speaking**: 108 sets, 128 Part 2 models. All sets have Part 1 questions, ≥3 cue-card bullets and Part 3 themes; every Part 2 model is ≥120 words. Whether Part 3 follows naturally from Part 2, and whether answers invite memorisation, was **not reviewed**.

## Dataset provenance reminder

Sources are AI-assisted/AI-generated practice content (see `DATA_SOURCES.md`). Difficulty labels are the sources' own and uncalibrated.

## Reproduce / extend

`node scripts/tools/pack.mjs <id>` → read text + keys → write the `scripts/content/vi/**` entry with `q: "reviewed"` (or `corrected` + `qn` + a fix in `answer-fixes.ts`) → `npm run import-data` → `npm test`.
