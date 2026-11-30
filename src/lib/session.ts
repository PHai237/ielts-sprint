import { useCallback, useEffect, useState } from 'react';
import { setState, useAppState } from './store';
import type { InProgress } from './storage';
import { makeDeadline, remainingSec } from './timer';

/**
 * Autosaved answering session. Answers, flags, deadline and any extra player state are written
 * to state.inProgress[key] on every change, so a refresh restores the attempt exactly.
 */
export function useSession(key: string, meta: { route: string; title: string }) {
  const s = useAppState();
  const cur = s.inProgress[key];
  const write = useCallback((fn: (p: InProgress) => InProgress) => {
    setState((st) => {
      const prev = st.inProgress[key] ?? { key, route: meta.route, title: meta.title, answers: {}, flags: [], startedAt: Date.now() };
      return { ...st, inProgress: { ...st.inProgress, [key]: fn(prev) } };
    });
  }, [key, meta.route, meta.title]);

  const setAnswer = useCallback((id: string, v: string) => write((p) => ({ ...p, answers: { ...p.answers, [id]: v } })), [write]);
  const toggleFlag = useCallback((id: string) => write((p) => ({ ...p, flags: p.flags.includes(id) ? p.flags.filter((x) => x !== id) : [...p.flags, id] })), [write]);
  const startTimer = useCallback((sec: number) => write((p) => (p.deadline ? p : { ...p, deadline: makeDeadline(sec) })), [write]);
  const setExtra = useCallback((patch: Record<string, unknown>) => write((p) => ({ ...p, extra: { ...(p.extra ?? {}), ...patch } })), [write]);
  const clear = useCallback(() => setState((st) => {
    const { [key]: _drop, ...rest } = st.inProgress;
    return { ...st, inProgress: rest };
  }), [key]);
  const begin = useCallback(() => write((p) => p), [write]);

  return {
    exists: !!cur,
    answers: cur?.answers ?? {},
    flags: cur?.flags ?? [],
    deadline: cur?.deadline,
    extra: cur?.extra ?? {},
    startedAt: cur?.startedAt,
    setAnswer, toggleFlag, startTimer, setExtra, clear, begin,
  };
}

/** Re-renders every second while a deadline is active; returns remaining seconds (or null). */
export function useCountdown(deadline: number | undefined, onExpire?: () => void): number | null {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [deadline]);
  // read the clock at render time too, so the first frame after starting is never stale
  const rem = deadline ? remainingSec(deadline, Math.max(now, Date.now())) : null;
  useEffect(() => {
    if (rem === 0 && onExpire) onExpire();
     
  }, [rem === 0]);
  return rem;
}

/** Counts up from a start timestamp (practice mode). */
export function useElapsed(since: number | undefined): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
}
