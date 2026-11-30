// Writes tests/fixtures/v1.0-ids.json from the dataset that shipped on `main` (v1.0). Run once; the file is committed.
//   node scripts/tools/make-id-baseline.mjs [git-ref]
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const ref = process.argv[2] ?? 'main';
const get = (f) => JSON.parse(execSync(`git show ${ref}:public/data/${f}`, { maxBuffer: 1e9 }).toString());
const r = get('reading.json');
const l = get('listening.json');
const qs = (groups) => groups.flatMap((g) => g.questions.map((q) => q.id));
const out = {
  source: `public/data on ${ref} (v1.0)`,
  reading: r.passages.map((p) => p.id),
  listeningParts: l.parts.map((p) => p.id),
  tests: [...r.tests.map((t) => t.id), ...l.tests.map((t) => t.id)],
  questionIds: [...r.passages.flatMap((p) => qs(p.groups)), ...l.parts.flatMap((p) => qs(p.groups))],
};
mkdirSync('tests/fixtures', { recursive: true });
writeFileSync('tests/fixtures/v1.0-ids.json', JSON.stringify(out));
console.log(out.questionIds.length, 'question ids');
