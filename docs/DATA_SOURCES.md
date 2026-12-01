# Data sources

> **VSTEP Sprint (v2.0)** uses the VSTEP datasets described in section A. Everything from section 1 down is the **IELTS archive** of v1.1 (tag `ielts-v1.1`): it is still imported/regenerated/tested, still deployed under `public/data` and `public/audio`, but the app does not load, display or precache it.

## A. VSTEP content (used by the app)

All VSTEP practice material is **written for this project** (CC0-1.0) with AI assistance and then machine-checked; it was not reviewed by a teacher or a native speaker. It is **not** official VSTEP test content and must not be described as such. Sources are `scripts/content/vstep/**`; `scripts/build-vstep.ts` validates them against `src/lib/schema.ts` and writes `public/data/vstep-{listening,reading,writing,speaking,manifest}.json`. `tests/vstep.test.ts` re-checks the shipped files on every `npm test`.

| Item | Where it comes from | Reuse of IELTS material |
|---|---|---|
| Listening — 2 mocks × 35 questions (8 short clips + 3 conversations + 3 talks), 5-question diagnostic | New scripts (B1 level), `listening-1.ts`, `listening-2.ts`, `diagnostic.ts` | None of the old transcripts or MP3s fit the VSTEP structure (they are 5-minute, 10-question IELTS sections of form/map/matching types), so nothing was relabelled. The Kokoro pipeline, voices and player are reused. |
| Reading — 2 mocks × 4 passages × 10 questions (1,968 and 1,943 words), 6-question diagnostic | New passages (B1–B2), `reading-1.ts`, `reading-2.ts`, `diagnostic.ts` | None. Existing passages are 700–900 words and every question is an IELTS type (T/F/NG, headings, gap-fill). |
| Writing — 10 Task 1 emails/letters, 10 Task 2 essays (+ 1 diagnostic email) with Vietnamese guidance and B1 samples | `writing-t1.ts`, `writing-t2.ts`; Task 2 topics adapted from IELTS archive prompts (`adaptedFrom` in the source files) | Topics only; prompts and samples rewritten for VSTEP length/format |
| Speaking — 10 sets × 3 parts (Part 1 two topics, Part 2 situation + 3 solutions, Part 3 idea map + follow-ups) | `speaking.ts`; Part 1 questions picked from the CC0 BandReady Speaking archive (`public/data/speaking.json`), Vietnamese hints written new; Part 2 and Part 3 are new | Part 1 questions |
| Vocabulary (211 entries), grammar (25 points / 173 items) | Unchanged from v1.1: BandReady (CC0-1.0) + Vietnamese glosses/rules written for this project | Reused as is |
| Vietnamese explanations | Every VSTEP question has a substantive explanation (key, evidence, why the other options fail, trap); explanations are labelled "AI hỗ trợ" in the UI | — |

**Audio**: `public/audio/vstep/*.mp3` + `manifest.json`, rendered with Kokoro-82M (Apache-2.0; see `docs/AUDIO_GENERATION.md`) at speed 0.85 from the VSTEP scripts. 15 parts (14 mock parts + 1 diagnostic part). Synthetic speech, never an official recording.

**Format references checked on 01/12/2026** (read in full unless noted):
- https://vstep.vnu.edu.vn/test-format/ — Reading 60 min / 4 passages / 40 MCQ (1,900–2,500 words), Listening ~40 min / 3 parts / 35 MCQ, Writing 60 min / 2 tasks (≥120 words 1/3; ≥250 words 2/3), Speaking 12 min / 3 parts. (read)
- https://hvnh.edu.vn/bavts/vi/tieng-anh-vstep/dinh-dang-de-thi-129.html — same structure per Decision 729/QĐ-BGDĐT of 11/03/2015; Reading 1,900–2,050 words; Writing about 120 and 250 words. (read)
- https://vstep.vnu.edu.vn/dinh-dang-de-thi-vstep-3-5/ and https://vstep.vnu.edu.vn/sample-test/ — pages load but the format/sample documents are embedded viewers; their content could not be read by the automated client. **The sample test itself was not opened.**
- https://aceofenglish.com/vstep/thang-diem-vstep-b1-b2-c1 — scale 0–10, average rounded to 0.5, <4.0 / 4.0–5.5 B1 / 6.0–8.0 B2 / 8.5–10 C1 and two worked rounding examples (read; used as an independent check of `tests/vstep.test.ts`). No official raw-score → score table for Listening/Reading was found, hence the proportional estimate. The tie convention (.25 and .75 round up) is an assumption to confirm with the exam organiser.
- Quyết định 729/QĐ-BGDĐT (11/03/2015) was not retrieved as a document; the Học viện Ngân hàng page quotes it.

**Supplementary practice links** (`src/content/resources.ts`, links only): checked with an HTTP client on 01/12/2026. Reachable: vstep.vnu.edu.vn (format, sample), hvnh.edu.vn, aceofenglish.com (hub, Listening, Reading, Writing, Speaking, scale), tuhocvstep.com (page loads, tests render with JavaScript and could not be listed), vstep.edu.vn (home page). **Not reachable**: `brodenwanner.com` (no A/AAAA record), `hellovstep.com` and `vstep.vietdon.vn` (NXDOMAIN) — listed on the Sources page as unreachable and not used in the plan. British Council/ESL-Lab/ELLLO B1 listening links were verified in v1.1; the British Council domain could not be reached again from this machine during the conversion. Nothing from these sites is copied, downloaded or called through a private API.

---

# IELTS archive (v1.1) — not used by the VSTEP app

All IELTS practice material below was imported by `scripts/import-data.ts`, validated against the zod schemas in
`src/lib/schema.ts`, and written to `public/data/{reading,listening,writing,speaking,manifest}.json` (+ `public/audio/kokoro`, `public/audio/ielts-ai-dataset`, `public/media/`).
`public/data/manifest.json` records the pinned commits, counts, every excluded item with its reason,
and import warnings. `tests/dataset.test.ts` and `tests/content.test.ts` still re-check these files on every `npm test` so the archive stays reproducible.

## 1. BandReady core-en pack — Luxshan2000/ielts-prep

| | |
|---|---|
| Repo | https://github.com/Luxshan2000/ielts-prep |
| Commit (pinned) | `b0987410f4510d67447daf81fad18f8d31e13c08` (2026-11-26) |
| Path | `content/core-en/data/*.jsonl`, `content/core-en/media/` |
| Licence | **CC0-1.0** for first-party content (`content/`); the app code is MIT and is **not** used |
| Provenance (self-declared in the pack manifest) | `ai_disclosure: ai_assisted` — drafted with an LLM from topic seeds, then edited and reviewed by a human; "not official IELTS test content" |

Used for: Reading passages + tests, Listening scripts (no audio files exist in the source; the app reads the scripts with the browser speech engine), Writing prompts + chart specs + model answers, Speaking card sets, vocabulary (subset), grammar (subset). The desktop app's architecture was not reused.

## 2. IELTS AI Dataset — LuchoBazz/ielts-ai-dataset

| | |
|---|---|
| Repo | https://github.com/LuchoBazz/ielts-ai-dataset |
| Commit (pinned) | `78f7ebf2b430114998aae6806cb92c1a4a475594` (2026-09-07) |
| Licence | **CC BY 4.0** — attribution shown on the in-app "Tài liệu chính thống" page and here |
| Provenance | AI-generated (generation prompts are published in the repo); audio is synthetic TTS |

Used: only the Listening sets that ship MP3 audio:
`datasets/practice-drills/listening/ielts-listening-band-8.0-test-001` (4 sections) and
`datasets/synthetic-official-mocks/listening/ielts-listening-test-001` (section 1 only — sections 2–4 have no MP3 in the repo).
Not used: the Reading/Writing files (band 7–9 difficulty, no explanations, some table-completion answers are empty strings; BandReady covers these skills better for a 5.5 target).

**Changes made (CC BY 4.0 §3(a)(1)(B))**: converted to the unified JSON schema; transcripts split into speaker lines; MP3 re-encoded to 64 kbps mono (ffmpeg); map/plan question group removed (no image in the dataset); sections without audio removed; answer cue lines located automatically in the transcript.

Production review (2026-11-30): corrected the pickup-time cue for `aid-band8-test1-8` (the earlier occurrence of “morning” refers to weighing cargo), and manually located all 15 choice-answer cue lines in sections 2–3. Source licence text is also shipped at `public/licenses/ielts-ai-dataset-CC-BY-4.0.txt`.

## 3. Original content written for this project (CC0-1.0)

- Vietnamese glosses for 211 vocabulary entries (`scripts/content/vocab-vi.ts`)
- Vietnamese titles + rule summaries for 25 grammar points (`scripts/content/grammar-vi.ts`)
- Writing guidance, structures, linking words, common errors, self-check lists, AI-review prompt (`src/content/writingGuide.ts`)
- Speaking A-R-E expansion guide and self-check list, question-type tips (`src/lib/qtypes.ts`), 6-day plan, diagnostic flow
- Vietnamese diagnosis messages for wrong answers (`src/lib/scoring.ts`)

## Official resources (links only — nothing copied)

- British Council free practice tests: https://takeielts.britishcouncil.org/prepare/ielts-free-practice-mock-tests
- IDP free practice tests: https://ielts.idp.com/prepare/article-free-practice-tests
- IELTS scoring in detail: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail
- IELTS preparation resources: https://ielts.org/take-a-test/preparation-resources

study4.com and ieltsonlinetests.com were used only as UI references for layout conventions (two-column reading, question navigator); no brand, design asset or test content was copied. No Cambridge material was crawled or redistributed.

## Validation rules applied at import

1. Schema validation (zod) for every row; failing rows are excluded whole.
2. Every answer key must be gradeable: choice keys must exist among the options; text keys must fit the question's word limit (variants that break the limit are dropped).
3. Reading completion answers must occur verbatim in the passage; evidence quotes are checked against the passage.
4. Listening text answers must be heard in the script — numbers spoken as words ("oh one four seven two") are verified against the cue line ± 1.
5. Listening cue lines must exist; A-dataset audio duration vs transcript length must be 80–220 words/min.
6. Duplicate prompts are excluded; question ids are unique.
7. Tests report their **real** valid question count; band conversion is offered only for 40-question tests.
8. Speaking Part 2 model answers above band 6 and Writing models above band 7 are not imported (the UI shows band ≤ 6 models).

## Result (import of the pinned commits)

| Skill | Valid items | Notes |
|---|---|---|
| Reading | **591 questions**, 44 passages (Academic 404 q / 30 passages; GT 187 q / 14 passages) | 355 questions have a band target ≤ 6.5. 12 tests: 11 × 40 q, `rt_gt_03` has 39 (one key exceeds its own word limit → excluded) |
| Listening | **460 questions**, 48 parts | 415 q (43 scripts) via browser speech; **45 q with MP3 audio** (AI dataset, band ~8). 7 full 40-question tests + 15 single parts. 235 q in parts with band target ≤ 6 |
| Writing | **102 prompts** (Academic Task 1: 38, GT Task 1: 22, Task 2: 42) | each with ≥ 1 model answer at band ~6 |
| Speaking | **108 linked sets** (Part 1 → 2 → 3), 2,144 unique questions, 108 cue cards | Part 2 models at band ~5 and ~6 |
| Vocabulary | **211 entries** across 11 topics | Vietnamese gloss written for this project; IPA from source, not independently verified |
| Grammar | **173 items** in 25 points | auto-gradable kinds only (choice, gap-fill, judge) |

Excluded at import: 5 items (1 reading question, 1 listening map group without image, 3 listening sections without audio). Full list in `public/data/manifest.json`.

## Known data caveats

- All material is AI-assisted or AI-generated practice content, labelled as such in the UI; difficulty labels come from the sources and are **not** calibrated against official tests.
- The only real audio files are synthetic TTS at roughly band-8 difficulty. Everything else is read by the browser's own voices, whose quality depends on the device.
- Explanations from the sources are in English; the app adds Vietnamese summaries (answer location, evidence, error diagnosis) but does not machine-translate the source explanations.

## Production review amendments (2026-11-30)

Applied in `scripts/import-data.ts` before schema validation, then regenerated from the same pinned commits (no direct JSON editing):

- `rp_gt_01_s1-1`: ask which course **explicitly states no concessionary rate**. The original “same for everyone” also plausibly describes the choir; the key remains C. Updated its explanation.
- `rp_gt_01_s1-9`: ask for the **permitted item instead of hot drinks**, so the key “covered water bottles” answers the actual question rather than a question about drink type.
- `ls_t1_p2-13`: specify standard parking spaces **excluding accessible bays**; the key 120 is unambiguous rather than competing with 132 total spaces.
- `ls_t1_p2` line 12: change “nicest two hours” to “nicest three hours” to match 7–10 a.m.
- MP3 cue amendments described above. Counts and source answer keys are unchanged.

Regeneration used `--skip-audio`: ffprobe measured the original source files; the five existing re-encoded MP3s were retained. Bank schema, every Reading evidence quote/anchor, actual test counts and cue bounds pass the expanded dataset tests. These checks establish consistency, not an independent expert review of every answer or factual statement. See `REVIEW_REPORT.md` for the reviewed samples and limits.

## Content v1.1 additions (2026-11-30)

| Layer | Licence / status | Where |
|---|---|---|
| Vietnamese explanations of Reading/Listening answers, audit labels, keyword lists | Written for this project by an AI model, **CC0-1.0**, labelled "AI-assisted, not an official solution" | `scripts/content/vi/**` |
| Answer / stem / transcript corrections | CC0-1.0 amendments to the CC0/CC BY sources (CC BY attribution for the `ielts-ai-dataset` parts is unchanged; the corrections to `aid-*` stems are listed below) | `scripts/content/answer-fixes.ts` |
| Static listening audio (`public/audio/kokoro/*.mp3`) | Generated locally with **Kokoro-82M (Apache-2.0)**; output is synthetic practice audio. Model card states training only on permissive/non-copyrighted data, including synthetic audio from closed TTS and CC BY sets (Koniwa, SIWIS). Not verified beyond the published statement. Details: `AUDIO_GENERATION.md` | `scripts/audio/`, `public/audio/kokoro/` |
| Curated external practice (21 links) | Links and original Vietnamese descriptions only; no third-party content is copied or hosted. ESL-Lab terms forbid downloading/embedding audio; ELLLO and British Council LearnEnglish terms were not found/read — treated as link-only | `src/content/resources.ts` |

Modifications to `ielts-ai-dataset` items (CC BY 4.0 §3(a)(1)(B)): placeholder `**` in two prompts replaced by a gap; Vietnamese explanations added beside the unchanged English fields.

Sibling clones used for regeneration (both at the pinned commits): `../ielts-prep` `b0987410…`, `../ielts-ai-dataset` `78f7ebf2…`.
