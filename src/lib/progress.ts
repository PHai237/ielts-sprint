import type { Question } from './schema';
import type { GradeResult } from './scoring';
import { type Attempt, type Mistake, type Skill, type State, uid } from './storage';

export interface GradedItem {
  q: Pick<Question, 'id' | 'qtype' | 'prompt' | 'accepted' | 'explanation' | 'options'> & { vi?: Pick<NonNullable<Question['vi']>, 'explanation'> };
  result: GradeResult;
}

/** Display form of the correct answer(s): for choice questions include the option text. */
export function correctDisplay(q: GradedItem['q']): string[] {
  return q.accepted.map((a) => {
    const o = q.options?.find((x) => x.key === a);
    return o && o.text !== o.key ? `${a} — ${o.text}` : a;
  });
}

/**
 * Pure state transition: store an attempt and update the mistake notebook.
 * - every wrong answer is upserted (count + 1, status 'open')
 * - a correct answer to a question that is already in the notebook marks it 'fixed'
 */
export function recordAttempt(
  s: State,
  meta: { skill: Skill; refId: string; title: string; mode: Attempt['mode']; band?: number },
  items: GradedItem[],
  now = Date.now(),
): State {
  const byType: Record<string, [number, number]> = {};
  let correct = 0;
  const mistakes = { ...s.mistakes };
  for (const { q, result } of items) {
    const t = (byType[q.qtype] ??= [0, 0]);
    t[1]++;
    if (result.correct) {
      t[0]++;
      correct++;
      const m = mistakes[q.id];
      if (m && m.status === 'open') mistakes[q.id] = { ...m, status: 'fixed', lastAt: now };
    } else {
      const prev = mistakes[q.id];
      const next: Mistake = {
        id: q.id,
        skill: meta.skill,
        qtype: q.qtype,
        refId: meta.refId,
        prompt: q.prompt,
        given: result.given,
        correct: correctDisplay(q),
        diagnoses: result.diagnoses,
        ...(q.explanation ? { explanation: q.explanation } : {}),
        ...(q.vi?.explanation ? { explanationVi: q.vi.explanation } : {}),
        count: (prev?.count ?? 0) + 1,
        firstAt: prev?.firstAt ?? now,
        lastAt: now,
        status: 'open',
      };
      mistakes[q.id] = next;
    }
  }
  const attempt: Attempt = {
    id: uid(), skill: meta.skill, refId: meta.refId, title: meta.title, mode: meta.mode, at: now,
    correct, total: items.length, byType, ...(meta.band !== undefined ? { band: meta.band } : {}),
  };
  return { ...s, attempts: [...s.attempts, attempt], mistakes };
}

export interface TypeStat {
  skill: Skill;
  qtype: string;
  correct: number;
  total: number;
  errorRate: number;
  openMistakes: number;
  repeats: number;
}

/** Aggregate per (skill, question type) across all attempts. */
export function typeStats(s: State): TypeStat[] {
  const map = new Map<string, TypeStat>();
  for (const a of s.attempts) {
    for (const [qtype, [c, t]] of Object.entries(a.byType)) {
      const k = `${a.skill}|${qtype}`;
      const cur = map.get(k) ?? { skill: a.skill, qtype, correct: 0, total: 0, errorRate: 0, openMistakes: 0, repeats: 0 };
      cur.correct += c;
      cur.total += t;
      map.set(k, cur);
    }
  }
  for (const m of Object.values(s.mistakes)) {
    const k = `${m.skill}|${m.qtype}`;
    const cur = map.get(k);
    if (!cur) continue;
    if (m.status === 'open') cur.openMistakes++;
    if (m.count > 1) cur.repeats++;
  }
  for (const v of map.values()) v.errorRate = v.total ? (v.total - v.correct) / v.total : 0;
  return [...map.values()];
}

/**
 * Weakness ranking (rule based, easy to test):
 *   score = errorRate × min(total, 10)/10  +  0.1 × repeats  +  0.05 × openMistakes
 * Types with fewer than 3 answered questions are ignored (not enough evidence).
 */
export function weaknesses(s: State, limit = 5): (TypeStat & { score: number })[] {
  return typeStats(s)
    .filter((t) => t.total >= 3 && t.errorRate > 0)
    .map((t) => ({ ...t, score: t.errorRate * (Math.min(t.total, 10) / 10) + 0.1 * t.repeats + 0.05 * t.openMistakes }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface SkillSummary {
  skill: Skill;
  attempts: number;
  answered: number;
  correct: number;
  lastBand?: number;
  lastAt?: number;
}

export function skillSummaries(s: State): Record<Skill, SkillSummary> {
  const skills: Skill[] = ['listening', 'reading', 'writing', 'speaking', 'vocab', 'grammar'];
  const out = Object.fromEntries(skills.map((k) => [k, { skill: k, attempts: 0, answered: 0, correct: 0 }])) as Record<Skill, SkillSummary>;
  for (const a of s.attempts) {
    const o = out[a.skill];
    o.attempts++;
    o.answered += a.total;
    o.correct += a.correct;
    if (a.band !== undefined) { o.lastBand = a.band; o.lastAt = a.at; }
    if (!o.lastAt || a.at > o.lastAt) o.lastAt = a.at;
  }
  return out;
}

/** Skill whose practice share is lowest relative to an even split (used for plan balancing). */
export function leastPractised(s: State, skills: Skill[]): Skill {
  const sum = skillSummaries(s);
  return [...skills].sort((a, b) => sum[a].answered + sum[a].attempts * 5 - (sum[b].answered + sum[b].attempts * 5))[0]!;
}
