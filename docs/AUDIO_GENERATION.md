# Static listening audio (Kokoro-82M)

> **VSTEP update (01/12/2026).** The VSTEP Listening bank (`public/audio/vstep/`, 15 parts, 12.4 MB, 27.1 minutes of speech) was rendered with the same pipeline from `public/data/vstep-listening.json`:
> `render_listening.py --data public/data/vstep-listening.json --out public/audio/vstep --speed 0.85 --precache --parts <ids>`. Differences from the IELTS run: speed **0.85** (≈165 words/min, B1-friendly); `--precache` flags every VSTEP part for the service worker; `--out` decides the public path (`audio/vstep/…`); parts with `sharedVoices` (Part 1: eight unrelated clips) may reuse a synthetic voice for different clips, never inside one clip. Voices used: narrator `af_heart`, UK `bf_emma`, `bf_isabella`, `bm_george`, `bm_fable`, US `af_bella`, `am_michael`, `am_fenrir`. **`af_nicole` (US female 2) is not in the offline voice cache and was not used.** Kokoro still has no Australian voice. No model was downloaded or installed for this run. The IELTS MP3s remain in the repository as an archive and are not precached.
>
> **VSTEP QA (machine only).** `scripts/audio/qa_asr.py` (Whisper `base.en`, local) re-transcribed every line of the 15 parts: 201 lines, weighted mean similarity **0.973**, 10 lines below 0.85 — all benign differences (digits vs spelled numbers, "Question 6." heard as "A question 6", "sea view" as "Seaview", "Hi Lan" heard as "High land", "Dan" as "done"); per-part means 0.93–0.99. Reports: `docs/generated/vstep-asr.json` (one part, `vl_01_p2c`, was re-rendered afterwards because of an ambiguous answer: `docs/generated/vstep-asr-vl_01_p2c.json`, mean 0.985). **Nobody has listened to this audio**: naturalness, accent, speaker consistency, name pronunciation and comfort for a B1 learner are unverified. The audio is synthetic and must never be called an official VSTEP recording.
>
> The v1.1 text below documents the IELTS bank (kept as archive) and the pipeline internals, which still apply.

> Release update 01/12/2026: 19 Kokoro parts + 5 original MP3s decoded independently; 115 lines of three actual shipping MP3s checked with local ASR. `ls_05_p1` was regenerated after a weekday/date contradiction was repaired. No human listening or native pronunciation approval. See [FINAL_REVIEW_V1.1.md](FINAL_REVIEW_V1.1.md) and `generated/final-asr.json`.

Everything here is **synthetic practice audio**. It is not an official IELTS recording, and the app says so wherever it plays.

## What ships

- `public/audio/kokoro/<partId>.<hash8>.mp3` — one MP3 per listening part, mono, 24 kHz, 64 kbps (about 2.2–2.8 MiB per part).
- `public/audio/kokoro/manifest.json` — engine, model and package versions, voice map, and per part: file, bytes, duration, MP3 SHA-256, transcript SHA-256, voice per speaker, speed, per-line `[start, end]` timestamps, question-reading `holds`, `precache` flag.
- The five original `ielts-ai-dataset` MP3s are untouched.

How many parts are rendered right now is in `docs/STATUS.md` and `docs/generated/coverage.md` (column "Part n (MP3 Kokoro)"). Parts without a rendered file keep using the browser voice (fallback), and a part is only switched to the MP3 when the file exists **and** its transcript hash matches the script in the data (so edited scripts can never silently keep stale audio).

## Licences and what was verified

| Item | Licence / terms | Source |
|---|---|---|
| Kokoro-82M weights (`hexgrad/Kokoro-82M`, v1.0) | **Apache-2.0** ("Apache-licensed weights … can be deployed anywhere") | model card, read 2026-11-30 |
| `kokoro` Python package | Apache-2.0 (LICENSE in `hexgrad/kokoro`) | repo, read 2026-11-30 |
| Voices (54, `VOICES.md`) | shipped inside the Apache-2.0 model repository; no separate voice licence was found | VOICES.md |
| Training data | model card: "exclusively **permissive/non-copyrighted audio data**" — public domain, Apache/MIT-licensed audio, and *synthetic audio from closed TTS models of large providers*; CC BY audio used: Koniwa `tnc` (<1 h, CC BY 3.0, Japanese voices) and SIWIS (<11 h, CC BY 4.0, French) | model card |
| `misaki` G2P + `espeakng-loader` | espeak-ng (GPL-3.0) is used by the *tool* for out-of-dictionary words; GPL covers the software, not the audio it helps to render | package metadata |
| Whisper via `faster-whisper` (QA only) | MIT; used to check audio, never shipped | |

**Limits of that verification.** We read the published statements; we did not audit the training data. The synthetic-audio-from-closed-TTS clause is the part a cautious reviewer may want to look at. No endpoint, API key or paid service was used. No unofficial TTS endpoint was used. The Piper fallback was **not needed** and was not evaluated.

## Toolchain (not committed)

`.venv-tts/` (Python 3.12), `.tts-cache/` (model weights, per-line waveforms) and the ffmpeg binary are local only and git-ignored. Python 3.14 cannot be used (`kokoro` requires `<3.14`). CPU-only PyTorch is enough: **about 1.4× real time** on 4 CPU threads (a 5-minute part takes 6–9 minutes), so the whole speech bank is an overnight job.

```
py -3.12 -m venv .venv-tts
.venv-tts\Scripts\python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.venv-tts\Scripts\python -m pip install "kokoro>=0.9.4" soundfile faster-whisper
# ffmpeg must be on PATH (or set FFMPEG=...)
set HF_HOME=%CD%\.tts-cache\hf
.venv-tts\Scripts\python scripts\audio\render_listening.py --speed 0.9 --parts ls_t1_p1 ls_t1_p2
.venv-tts\Scripts\python scripts\audio\render_listening.py --speed 0.9 --scope plan     # Part 1-2 of every test
npm run import-data        # re-reads the manifest, switches rendered parts to MP3
```

The renderer is **resumable**: every line is cached by `sha256(model|voice|lang|speed|text)`, so a crashed or interrupted run continues where it stopped and an edited line re-renders alone.

## How it is rendered

- Source text: `public/data/listening.json` (so transcript fixes made in `scripts/content/answer-fixes.ts` are included). The transcript is rendered verbatim; speaker names are never spoken.
- `scripts/audio/textnorm.py` changes only the text sent to the engine: `6.45` → "six forty-five", `2019` → "twenty nineteen", `4B` → "four B", digit runs → words, and spelled letters (`O. K. A. F.`) → letter names ("oh, kay, ay, eff") so they are not read as the word "OK". The transcript shown in the app is unchanged.
- Voices (`scripts/audio/voices.json`), fixed per speaker role: narrator `af_heart` in every part; British `bf_emma`, `bf_isabella`, `bm_george`, `bm_fable`; American `af_bella`, `af_nicole`, `am_michael`, `am_fenrir`. **Kokoro has no Australian voice**: `au` speakers use the British voice of the same role (documented approximation). The renderer refuses a part in which two speakers would share a voice.
- Speed 0.9 (continuous speech ≈ 180 words/min; speed 1.0 measured ≈ 190–200 wpm, faster than IELTS recordings). Practice mode can change playback speed 0.75–1.25×; **mock mode never slows or speeds audio** and has no pause.
- Every line is trimmed of silence and loudness-normalised to the same RMS (−21 dBFS), then joined with the scripted pauses (≤1.5 s). The 30–40 s "time to read the questions" pauses are **not** baked in (they would bloat the file): the MP3 carries 2.5 s, and in **mock mode only** the player pauses the audio for the remainder (`holds` in the manifest) and shows the countdown.
- Timestamps come from the real sample counts of the rendered lines, so transcript highlighting, "Lùi 2 câu" and "nghe lại câu này" are exact.

## QA — what was and was not checked

`scripts/audio/qa_asr.py` transcribes each rendered line again with Whisper (`base.en`) and compares it with the script.

| Part (pilot, speed 1.0) | Lines | Mean similarity | Lines < 0.85 |
|---|---:|---:|---:|
| `ls_t1_p1` (UK, dialogue) | 47 | 0.945 | 5 |
| `ls_t1_p2` (US, monologue) | 30 | 0.967 | 1 |

The flagged lines were an unusual surname (*Okafor* heard as "Occafoon"), a spelling run read in one breath, "five-a-side", digits-vs-words, and "questions sixteen to twenty" heard as "16 to 20". They show **no dropped or repeated sentences** in the pilot. That is all this check can show: it measures what a machine understood.

**Not verified:** nobody (and no model) *listened* to the audio for naturalness, accent, speaker consistency, name pronunciation or comfort at 4.5-level listening. The pilot files are in `.tts-cache/pilot/` on the build machine and should be listened to by a person before the audio is promoted as the default. If a voice sounds wrong, change it in `voices.json` and re-run (only that part re-renders).

## Integration summary

- Schema: `ListeningPart.audio = { kind:'file', src, durationSec, engine?, lineTimes?, holds?, bytes? }` (all new fields optional); `ListeningTest.audioKind` gained `'mixed'`.
- UI: part cards show "MP3 Kokoro / MP3 band 8 / giọng trình duyệt"; browser speech remains the fallback (and is forced with `?audio=speech`, and used automatically if an MP3 fails to load).
- Offline: the service worker precaches only the app shell, data, the five original MP3s and parts flagged `precache` (the diagnostic Part 1). Everything else is downloaded **on purpose** with the "Tải về để nghe offline" button into a separate cache (`ielts-sprint-audio:<scope>`) that app updates do not delete. Audio that is not cached needs internet and the UI says so.
- Size: the bank is committed to git (MP3 names carry a content hash, so a re-render adds new blobs; run `git gc` or rewrite history if repository size becomes a concern). GitHub Pages limit is 1 GB per site; see `docs/STATUS.md` for the current total.
