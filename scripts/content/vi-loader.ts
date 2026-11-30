/**
 * Loads the hand/AI-written Vietnamese explanation sidecars (scripts/content/vi/{reading,listening}/*.json)
 * and expands the compact authoring format into the QuestionVi shape.
 *
 * Authoring format, one object per question id:
 *   {
 *     "e":  "Vietnamese explanation: why the key is right, tied to the text",     (required, >= 40 chars)
 *     "m":  "Vietnamese meaning of the evidence sentence",
 *     "kw": ["weekdays = các ngày trong tuần", "remains open until = tiếp tục mở đến"],
 *     "t":  "the trap",
 *     "d":  { "A": "why A is wrong", "C": "why C is wrong" },
 *     "tip":"how to avoid the same mistake",
 *     "q":  "reviewed | corrected | ambiguous | needs_review | excluded",         (semantic audit label)
 *     "qn": "audit note (required for corrected / ambiguous / excluded)"
 *   }
 * Everything is AI-assisted (provenance is stamped here) and re-applied on every `npm run import-data`,
 * so regenerating the dataset never loses this work.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QuestionQuality, QuestionVi } from '../../src/lib/schema';

const HERE = dirname(fileURLToPath(import.meta.url));

export interface Overlay { vi?: QuestionVi; quality?: QuestionQuality; qualityNote?: string; source: string }

// Sentences that explain nothing; a sidecar containing them is rejected, not shipped.
const GENERIC = [/phù hợp với đoạn văn/i, /vì nó đúng/i, /đáp án này đúng vì/i, /TODO|TBD|placeholder|lorem/i];

export function loadViOverlays(): { overlays: Map<string, Overlay>; errors: string[] } {
  const overlays = new Map<string, Overlay>();
  const errors: string[] = [];
  for (const skill of ['reading', 'listening']) {
    const dir = join(HERE, 'vi', skill);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      const rel = `scripts/content/vi/${skill}/${f}`;
      let raw: Record<string, Record<string, unknown>>;
      try { raw = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { errors.push(`${rel}: invalid JSON (${(e as Error).message})`); continue; }
      for (const [id, r] of Object.entries(raw)) {
        const where = `${rel}#${id}`;
        if (overlays.has(id)) { errors.push(`${where}: duplicate id (also in ${overlays.get(id)!.source})`); continue; }
        const o: Overlay = { source: rel };
        const q = r.q as string | undefined;
        if (q !== undefined) {
          const p = QuestionQuality.safeParse(q);
          if (!p.success) { errors.push(`${where}: bad quality label ${q}`); continue; }
          o.quality = p.data;
          if (['corrected', 'ambiguous', 'excluded'].includes(q) && !(typeof r.qn === 'string' && r.qn.length >= 20)) { errors.push(`${where}: ${q} needs an audit note (qn)`); continue; }
          if (typeof r.qn === 'string') o.qualityNote = r.qn;
        }
        if (r.e !== undefined) {
          const e = String(r.e);
          if (GENERIC.some((g) => g.test(e))) { errors.push(`${where}: generic explanation rejected`); continue; }
          if (!/[À-ỹ]/.test(e)) { errors.push(`${where}: explanation is not Vietnamese`); continue; }
          const kw = Array.isArray(r.kw) ? (r.kw as string[]).map((k) => {
            const i = k.indexOf(' = ');
            return i < 0 ? null : { en: k.slice(0, i).trim(), vi: k.slice(i + 3).trim() };
          }) : [];
          if (kw.some((k) => !k || !k.en || !k.vi)) { errors.push(`${where}: keyword must look like "english = tiếng Việt"`); continue; }
          const d = r.d && typeof r.d === 'object' ? Object.entries(r.d as Record<string, string>).map(([key, why]) => ({ key, why })) : [];
          const parsed = QuestionVi.safeParse({
            explanation: e,
            ...(r.m ? { evidenceMeaning: String(r.m) } : {}),
            ...(kw.length ? { keywords: kw } : {}),
            ...(r.t ? { trap: String(r.t) } : {}),
            ...(d.length ? { distractors: d } : {}),
            ...(r.tip ? { tip: String(r.tip) } : {}),
            provenance: 'ai_assisted',
          });
          if (!parsed.success) { errors.push(`${where}: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`); continue; }
          o.vi = parsed.data;
        }
        overlays.set(id, o);
      }
    }
  }
  return { overlays, errors };
}
