// Authoring helper: prints a compact "work pack" for one Reading passage or Listening part so a
// Vietnamese sidecar (scripts/content/vi/**) can be written against the real text.
//   node scripts/tools/pack.mjs rp_gt_01_s1 [more ids...]      (FULL=1 adds the English explanations)
import { readFileSync } from 'node:fs';
const r = JSON.parse(readFileSync('public/data/reading.json', 'utf8'));
const l = JSON.parse(readFileSync('public/data/listening.json', 'utf8'));
const out = [];
const FULL = process.env.FULL === '1';
const NL = String.fromCharCode(10);
const isBool = (q) => ['TRUE', 'YES'].includes(q.options?.[0]?.key);
const optStr = (q) => q.options.map((x) => `${x.key}=${x.text}`).join(' | ');
const sameOpts = (g) => g.questions.length > 1 && !!g.questions[0].options &&g.questions.every((z) => JSON.stringify(z.options) === JSON.stringify(g.questions[0].options));
const short = (q) => {
  const m = [null, String(q.number)];
  if (!q.prompt.includes('**') || q.prompt.length < 120) return q.prompt;
  const hit = q.prompt.split(NL).map((x) => x.trim()).filter((x) => x.includes(`**${m[1]}**`));
  return hit.join(' / ').replace(/\*\*/g, '') || q.prompt;
};
const qline = (q, lines, shared) => {
  const o = q.options && !isBool(q) && !shared ? ` OPTIONS: ${optStr(q)}` : '';
  return [`[${q.id}] (${q.qtype}) ${short(q).replace(/\n/g, ' / ')}${o}`,
    `  KEY: ${q.accepted.join(' / ')}${q.wordLimit ? ` (max ${q.wordLimit.maxWords}w)` : ''}${q.anchors ? ` anchors:${q.anchors}` : ''}${q.cueLine !== undefined ? ` cue:${q.cueLine}` : ''}`,
    q.evidence ? `  EVID: ${q.evidence}` : '', FULL && q.explanation ? `  EXPL: ${q.explanation}` : '', FULL && q.trap ? `  TRAP: ${q.trap}` : '',
    FULL && q.distractors?.length ? `  DIST: ${q.distractors.map((d) => `${d.key}: ${d.whyWrong}`).join(' || ')}` : '', q.quality ? `  QUALITY: ${q.quality}` : ''].filter(Boolean).join(NL);
};
const group = (g, lines) => {
  out.push(`--- GROUP ${g.id} ${g.qtype}: ${g.instructions}`);
  const shared = sameOpts(g) && !isBool(g.questions[0]);
  if (shared) out.push(`SHARED OPTIONS: ${optStr(g.questions[0])}`);
  if (g.layout?.kind === 'markdown') out.push(g.layout.text);
  else if (g.layout) out.push(`LAYOUT ${JSON.stringify(g.layout).slice(0, 700)}`);
  for (const q of g.questions) out.push(qline(q, lines, shared));
};
for (const id of process.argv.slice(2)) {
  const p = r.passages.find((x) => x.id === id);
  if (p) {
    out.push(`=== READING ${p.id} (${p.format}, ${p.difficulty}) ${p.title}`);
    for (const s of p.sections) { if (s.heading) out.push(`## ${s.heading}`); for (const para of s.paragraphs) out.push(`<${para.id}> ${para.text}`); }
    for (const g of p.groups) group(g);
    continue;
  }
  const part = l.parts.find((x) => x.id === id);
  if (part) {
    out.push(`=== LISTENING ${part.id} part ${part.part} (${part.audio.kind}) ${part.title}`);
    part.lines.forEach((ln, i) => { if (ln.speaker !== 'narrator' || /question/i.test(ln.text) === false) out.push(`${i}. ${ln.speaker === 'narrator' ? 'N' : ln.speaker}: ${ln.text}`); });
    for (const g of part.groups) group(g, part.lines);
    continue;
  }
  out.push(`!!! unknown id ${id}`);
}
console.log(out.join(NL));
