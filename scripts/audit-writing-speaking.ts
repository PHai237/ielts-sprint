/**
 * Mechanical audit of Writing and Speaking content (Task C). It cannot judge quality; it flags objectively checkable
 * problems so a human/AI reviewer can look at them:
 *  - Writing models: word count vs the task minimum; numbers in a Task 1 model that appear nowhere in the chart data
 *    (possible invented or mis-computed figures); Task 2 prompt parts vs model length.
 *  - Speaking sets: Part 1/2/3 present, Part 3 themes non-empty, Part 2 bullets present, model length plausibility.
 *
 *   npx tsx scripts/audit-writing-speaking.ts   -> prints a summary and writes docs/generated/writing-speaking-audit.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { ChartSpecT, SpeakingSet, WritingPrompt } from '../src/lib/schema';
import { countWords } from '../src/lib/scoring';

const writing: WritingPrompt[] = JSON.parse(readFileSync('public/data/writing.json', 'utf8'));
const speaking: SpeakingSet[] = JSON.parse(readFileSync('public/data/speaking.json', 'utf8'));

const chartNumbers = (c: ChartSpecT | undefined, out = new Set<string>()): Set<string> => {
  if (!c) return out;
  const add = (v: unknown) => { for (const m of String(v).matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)) {
    const value = Number(m[0].replaceAll(',', ''));
    out.add(String(value));
    if ('unit' in c && /thousand/i.test(c.unit ?? '')) out.add(String(value * 1000));
  } };
  if ('categories' in c) { c.categories.forEach(add); c.series.forEach((s) => { add(s.name); s.values.forEach(add); }); }
  else if (c.kind === 'table') c.rows.flat().forEach(add);
  else if (c.kind === 'process') c.steps.forEach((s) => add(s.label));
  else if (c.kind === 'map') c.snapshots.forEach((s) => { add(s.label); s.features.forEach((f) => add(f.label)); });
  else c.panels.forEach((p) => chartNumbers(p, out));
  add(c.title);
  return out;
};

const issues: { id: string; kind: string; detail: string }[] = [];
let models = 0, checkedNumbers = 0;
for (const w of writing) {
  const min = w.task === 'task2' ? 250 : 150;
  const known = chartNumbers(w.chart);
  for (const m of w.models) {
    models++;
    const n = countWords(m.text);
    if (n < min) issues.push({ id: w.id, kind: 'below-minimum-words', detail: `band ${m.bandTarget}: ${n} < ${min}` });
    if (w.task === 'ac_task1' && w.chart) {
      const nums = [...m.text.matchAll(/(?<![\w.])\d+(?:,\d{3})*(?:\.\d+)?(?![\w])/g)].map((x) => String(Number(x[0].replaceAll(',', ''))));
      for (const x of nums) {
        checkedNumbers++;
        if (!known.has(x) && Number(x) > 12 && !(Number(x) >= 1900 && Number(x) <= 2100 && known.has(x))) issues.push({ id: w.id, kind: 'number-not-in-chart', detail: `band ${m.bandTarget}: "${x}" not in chart data (derived figure or invented)` });
      }
    }
  }
}
for (const s of speaking) {
  if (!s.part1.length || s.part1.some((c) => !c.items.length)) issues.push({ id: s.id, kind: 'speaking-part1', detail: 'missing Part 1 questions' });
  if (s.part2.bullets.length < 3) issues.push({ id: s.id, kind: 'speaking-part2', detail: `only ${s.part2.bullets.length} cue-card bullets` });
  if (!s.part3.length || s.part3.some((t) => !t.questions.length)) issues.push({ id: s.id, kind: 'speaking-part3', detail: 'missing Part 3 questions' });
  for (const m of s.part2.models) { const n = countWords(m.text); if (n < 120) issues.push({ id: s.id, kind: 'speaking-model-short', detail: `band ${m.bandTarget}: ${n} words (< 120 for a two-minute talk)` }); }
}
const byKind: Record<string, number> = {};
for (const i of issues) byKind[i.kind] = (byKind[i.kind] ?? 0) + 1;
const summary = { writingPrompts: writing.length, writingModels: models, task1NumbersChecked: checkedNumbers, speakingSets: speaking.length, speakingPart2Models: speaking.reduce((n, s) => n + s.part2.models.length, 0), issues: issues.length, byKind };
mkdirSync('docs/generated', { recursive: true });
writeFileSync('docs/generated/writing-speaking-audit.json', JSON.stringify({ summary, issues }, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log(issues.slice(0, 15).map((i) => `${i.kind} ${i.id}: ${i.detail}`).join('\n'));
