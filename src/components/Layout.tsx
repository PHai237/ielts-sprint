import {
  BookOpen, CalendarDays, ClipboardCheck, GraduationCap, Headphones, House, Languages, Menu, Mic, Moon,
  NotebookPen, PenLine, Settings, SpellCheck, Sun, X, ChevronLeft, Library, ListChecks,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, navigate } from '../lib/router';
import { setState, useAppState } from '../lib/store';
import { cx } from './ui';

export const NAV = [
  { to: '/', label: 'Tổng quan', icon: House },
  { to: '/plan', label: 'Lộ trình cấp tốc', icon: CalendarDays },
  { to: '/format', label: 'Cấu trúc đề & điểm', icon: ListChecks },
  { to: '/listening', label: 'Listening', icon: Headphones },
  { to: '/reading', label: 'Reading', icon: BookOpen },
  { to: '/writing', label: 'Writing', icon: PenLine },
  { to: '/speaking', label: 'Speaking', icon: Mic },
  { to: '/vocab', label: 'Từ vựng', icon: Languages },
  { to: '/grammar', label: 'Ngữ pháp', icon: SpellCheck },
  { to: '/mistakes', label: 'Sổ lỗi sai', icon: NotebookPen },
  { to: '/mock', label: 'Thi thử', icon: ClipboardCheck },
  { to: '/sources', label: 'Tài liệu & nguồn', icon: Library },
  { to: '/settings', label: 'Cài đặt', icon: Settings },
];
const MOBILE = ['/', '/listening', '/reading', '/writing', '/speaking'];

export function useApplyTheme() {
  const { settings } = useAppState();
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);
}

export function ThemeToggle() {
  const { settings } = useAppState();
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return (
    <button
      className="btn btn-ghost px-2"
      aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      title="Sáng / Tối"
      onClick={() => setState((s) => ({ ...s, settings: { ...s.settings, theme: dark ? 'light' : 'dark' } }))}
      data-theme={settings.theme}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

const isActive = (to: string, path: string) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`));

export function AppShell({ path, children }: { path: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label="Điều hướng chính">
      {NAV.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className={cx(
            'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            isActive(to, path) ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {label}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-4 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <Brand />
        <div className="mt-5 flex-1 overflow-y-auto">{nav}</div>
        <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800">
          <span>Lưu trên thiết bị này</span>
          <ThemeToggle />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <button className="btn btn-ghost px-2" onClick={() => setOpen(true)} aria-label="Mở menu"><Menu className="h-5 w-5" /></button>
        <Brand />
        <ThemeToggle />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 max-w-[85vw] overflow-y-auto bg-white px-3 py-4 dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><Brand /><button className="btn btn-ghost px-2" onClick={() => setOpen(false)} aria-label="Đóng menu"><X className="h-5 w-5" /></button></div>
            {nav}
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-10 lg:pb-10 lg:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95" aria-label="Điều hướng nhanh">
        {NAV.filter((n) => MOBILE.includes(n.to)).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className={cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive(to, path) ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400')}>
            <Icon className="h-5 w-5" />
            {label === 'Tổng quan' ? 'Tổng quan' : label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2 px-1">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white"><GraduationCap className="h-4 w-4" /></span>
      <span className="text-sm font-semibold text-slate-900 dark:text-white">VSTEP Sprint B1</span>
    </Link>
  );
}

/** Distraction-free frame for test pages: no sidebar, just exit, title, and a right slot (timer). */
export function FocusShell({ title, back, right, children, wide = false }: { title: string; back: string; right?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button className="btn btn-ghost px-2" onClick={() => navigate(back)} aria-label="Thoát bài làm"><ChevronLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-white" title={title}>{title}</div>
        <div className="flex shrink-0 items-center gap-1">{right}<ThemeToggle /></div>
      </header>
      <div className={cx('mx-auto w-full flex-1', wide ? 'max-w-[1600px]' : 'max-w-4xl px-4 py-5 sm:px-6')}>{children}</div>
    </div>
  );
}
