# CLAUDE.md

This project follows `AGENTS.md` — read it first; it holds the product constraints, architecture and conventions.

Session start checklist:
1. Read `docs/STATUS.md` (current state, what was and wasn't verified, next steps) and `docs/DATA_SOURCES.md`.
2. Run `npm test` before changing anything; keep it green.
3. Do not add a backend, API keys, LLM calls or fake scores (see AGENTS.md → Product constraints).
4. When content changes, edit `scripts/import-data.ts` / `scripts/content/*` and re-run the import — never hand-edit `public/data/*.json`.
5. Before finishing: `npm test`, `npm run typecheck`, `npm run build`, E2E against the build, then update `docs/STATUS.md` with the commands you actually ran and their results.
