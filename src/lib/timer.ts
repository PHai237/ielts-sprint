/**
 * Timers are based on an absolute deadline timestamp (Date.now() + duration) that is saved
 * with the attempt. Remaining time is always recomputed from the clock, so switching tabs,
 * sleeping the laptop or refreshing the page never makes the timer drift.
 */
export function makeDeadline(durationSec: number, now = Date.now()): number {
  return now + durationSec * 1000;
}
export function remainingSec(deadline: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
}
