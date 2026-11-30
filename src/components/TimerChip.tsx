import { Timer } from 'lucide-react';
import { formatClock } from '../lib/timer';
import { cx } from './ui';

export function TimerChip({ seconds, mode, label }: { seconds: number | null; mode: 'down' | 'up'; label?: string }) {
  if (seconds === null) return null;
  const low = mode === 'down' && seconds <= 300;
  return (
    <span className={cx('chip px-2.5 py-1 font-mono text-sm tabular-nums', low ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300')} role="timer" aria-label={label ?? (mode === 'down' ? 'Thời gian còn lại' : 'Thời gian đã làm')}>
      <Timer className="h-3.5 w-3.5" />
      {formatClock(seconds)}
    </span>
  );
}
