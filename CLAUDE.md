# CLAUDE.md

This project follows `AGENTS.md` — read it first; it holds the product constraints, architecture and conventions.

Session start checklist:
1. Read `docs/STATUS.md` (current state, what was and wasn't verified, next steps) and `docs/DATA_SOURCES.md`; for content work also `docs/LOCALIZATION_REPORT.md`, `docs/CONTENT_QUALITY_REPORT.md`, `docs/AUDIO_GENERATION.md`.
2. Run `npm test` before changing anything; keep it green.
3. Do not add a backend, API keys, LLM calls or fake scores (see AGENTS.md → Product constraints).
4. When content changes, edit `scripts/import-data.ts` / `scripts/content/*` (Vietnamese sidecars are in `scripts/content/vi/**`, corrections in `scripts/content/answer-fixes.ts`) and re-run the import — never hand-edit `public/data/*.json`. Audio is regenerated with `scripts/audio/render_listening.py`, never edited by hand; synthetic audio is never described as official.
5. Before finishing: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`, `npm run e2e` and `npm run e2e:production` against the build, then update `docs/STATUS.md` with the commands you actually ran and their results. Report coverage honestly (`npx tsx scripts/report-coverage.ts`): never say 100% while placeholders or unprocessed items remain.
