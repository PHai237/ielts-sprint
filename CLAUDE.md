# CLAUDE.md

This project follows `AGENTS.md` — read it first; it holds the product constraints, architecture and conventions.

Session start checklist:
1. Read `docs/STATUS.md` (current state, what was and wasn't verified, next steps), `docs/VSTEP_CONVERSION_REPORT.md` and `docs/DATA_SOURCES.md`; for audio also `docs/AUDIO_GENERATION.md`.
2. Run `npm test` before changing anything; keep it green.
3. Do not add a backend, API keys, LLM calls or fake scores (see AGENTS.md → Product constraints). Do not use IELTS band tables; VSTEP scoring is in `src/lib/vstep.ts`.
4. When content changes, edit `scripts/content/vstep/*` and run `npm run build-vstep` — never hand-edit `public/data/*.json`. Audio is regenerated with `scripts/audio/render_listening.py` (see AGENTS.md → Content layers), never edited by hand; synthetic audio is never described as official. The IELTS files in `public/data` and `public/audio/{kokoro,ielts-ai-dataset}` are an archive (tag `ielts-v1.1`).
5. Before finishing: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`, `npm run e2e` and `npm run e2e:production` against the build, then update `docs/STATUS.md` with the commands you actually ran and their results. Report counts honestly: the content is AI-written and machine-checked only — no teacher review and no human listening review unless that really happened.
