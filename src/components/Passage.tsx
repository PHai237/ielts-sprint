import { Highlighter } from 'lucide-react';
import { useRef, type MouseEvent } from 'react';
import type { ReadingPassage } from '../lib/schema';
import { setState, useAppState } from '../lib/store';
import { cx } from './ui';

type Span = { start: number; end: number };

function findEvidence(text: string, evidence?: string): Span | null {
  if (!evidence) return null;
  const t = text.toLowerCase();
  const e = evidence.toLowerCase().replace(/[.…]+$/, '').trim();
  let i = t.indexOf(e);
  if (i >= 0) return { start: i, end: i + e.length };
  const head = e.slice(0, 40);
  i = head.length > 12 ? t.indexOf(head) : -1;
  return i >= 0 ? { start: i, end: Math.min(text.length, i + e.length) } : null;
}

function segments(text: string, hl: Span[], ev: Span | null) {
  const cuts = new Set([0, text.length]);
  for (const s of [...hl, ...(ev ? [ev] : [])]) { cuts.add(s.start); cuts.add(s.end); }
  const pts = [...cuts].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b);
  const out: { text: string; hl: number; ev: boolean }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (a === b) continue;
    const h = hl.findIndex((s) => s.start <= a && s.end >= b);
    out.push({ text: text.slice(a, b), hl: h, ev: !!ev && ev.start <= a && ev.end >= b });
  }
  return out;
}

export function PassageView({ passage, highlightMode, setHighlightMode, evidence }: {
  passage: ReadingPassage;
  highlightMode: boolean;
  setHighlightMode: (v: boolean) => void;
  evidence?: { pid?: string; text: string } | null;
}) {
  const s = useAppState();
  const key = passage.id;
  const highlights = s.highlights[key] ?? [];
  const ref = useRef<HTMLDivElement>(null);

  const onUp = () => {
    if (!highlightMode) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const pEl = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest('[data-pid]') as HTMLElement | null;
    const a = pEl(range.startContainer);
    const b = pEl(range.endContainer);
    if (!a || a !== b) { sel.removeAllRanges(); return; }
    const pre = document.createRange();
    pre.selectNodeContents(a);
    pre.setEnd(range.startContainer, range.startOffset);
    const start = pre.toString().length;
    const end = start + range.toString().length;
    if (end - start < 1) return;
    const pid = a.dataset.pid!;
    setState((st) => {
      const list = (st.highlights[key] ?? []).filter((h) => !(h.pid === pid && h.start < end && h.end > start));
      return { ...st, highlights: { ...st.highlights, [key]: [...list, { pid, start, end }] } };
    });
    sel.removeAllRanges();
  };

  const removeHl = (pid: string, idx: number) => (e: MouseEvent) => {
    e.stopPropagation();
    setState((st) => {
      const mine = (st.highlights[key] ?? []).filter((h) => h.pid === pid);
      const target = mine[idx];
      return { ...st, highlights: { ...st.highlights, [key]: (st.highlights[key] ?? []).filter((h) => h !== target) } };
    });
  };

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-1 mb-3 flex items-center justify-between gap-2 bg-white/95 px-1 py-2 backdrop-blur dark:bg-slate-950/95">
        <div className="min-w-0">
          <h2 className="truncate font-serif text-xl font-semibold text-slate-900 dark:text-white">{passage.title}</h2>
          <p className="text-xs text-slate-500">{passage.wordCount} từ{passage.format === 'vstep' ? ' · bài đọc tự soạn (luyện VSTEP)' : ''}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {highlights.length > 0 && (
            <button className="btn btn-ghost px-2 text-xs" onClick={() => setState((st) => ({ ...st, highlights: { ...st.highlights, [key]: [] } }))}>Xoá tô sáng</button>
          )}
          <button className={cx('btn px-2.5 text-xs', highlightMode ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/30 dark:text-amber-100' : 'btn-outline')} aria-pressed={highlightMode} onClick={() => setHighlightMode(!highlightMode)} title="Bật rồi bôi đen chữ trong bài để tô sáng">
            <Highlighter className="h-4 w-4" /> Tô sáng
          </button>
        </div>
      </div>
      {highlightMode && <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">Bôi đen một đoạn chữ trong cùng một đoạn văn để tô sáng. Bấm vào chỗ đã tô để xoá.</p>}
      <div ref={ref} className={cx('passage font-serif text-[17px] text-slate-800 dark:text-slate-200', highlightMode && 'selection:bg-amber-200 dark:selection:bg-amber-500/50')} onMouseUp={onUp} onTouchEnd={onUp}>
        {passage.sections.map((sec, si) => (
          <div key={si}>
            {sec.heading && <h3 className="mb-2 mt-4 font-sans text-base font-semibold">{sec.heading}</h3>}
            {sec.paragraphs.map((p) => {
              const mine = highlights.filter((h) => h.pid === p.id).map((h) => ({ start: h.start, end: h.end }));
              const ev = evidence && (!evidence.pid || evidence.pid === p.id) ? findEvidence(p.text, evidence.text) : null;
              return (
                <p key={p.id} id={`para-${passage.id}-${p.id}`} className="flex gap-3">
                  {/^[A-Z]$/.test(p.id) && <span className="mt-0.5 font-sans text-sm font-bold text-slate-400">{p.id}</span>}
                  {/^p\d+$/.test(p.id) && <span className="mt-0.5 w-5 shrink-0 font-sans text-sm font-bold text-slate-400" aria-label={`Đoạn ${p.id.slice(1)}`}>{p.id.slice(1)}</span>}
                  <span data-pid={p.id} className="min-w-0 flex-1">
                    {segments(p.text, mine, ev).map((seg, i) =>
                      seg.ev ? <mark key={i} className="evidence" data-evidence="1">{seg.text}</mark>
                        : seg.hl >= 0 ? <mark key={i} className="hl cursor-pointer" title="Bấm để xoá tô sáng" onClick={removeHl(p.id, seg.hl)}>{seg.text}</mark>
                          : <span key={i}>{seg.text}</span>,
                    )}
                  </span>
                </p>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
