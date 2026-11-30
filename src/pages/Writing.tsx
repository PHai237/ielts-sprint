import { Check, Copy, Eye, Pause, Play, RotateCcw, Send } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChartView } from '../components/Chart';
import { FocusShell } from '../components/Layout';
import { TimerChip } from '../components/TimerChip';
import { Badge, Collapsible, Empty, ErrorBox, Loading, Modal, Notice, PageHeader, Tabs, cx } from '../components/ui';
import { ANALYSE, COMMON_ERRORS, LINKERS, SELF_CHECK, STRUCTURE, TASK_INFO, buildAiPrompt, type TaskKind } from '../content/writingGuide';
import { isValidBand } from '../lib/bands';
import { useData } from '../lib/data';
import { Link, navigate, useRoute } from '../lib/router';
import type { ChartSpecT, WritingPrompt } from '../lib/schema';
import { useCountdown, useSession } from '../lib/session';
import { setState, useAppState } from '../lib/store';
import { uid, type WritingDraft } from '../lib/storage';
import { formatClock } from '../lib/timer';
import { saveMockPart } from './mockStore';

export const wordCount = (t: string) => (t.trim() ? t.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0);

const GENRE_VI: Record<string, string> = {
  bar: 'Biểu đồ cột', grouped_bar: 'Cột nhóm', stacked_bar: 'Cột chồng', line: 'Biểu đồ đường', pie: 'Biểu đồ tròn', table: 'Bảng',
  process: 'Quy trình', map: 'Bản đồ', mixed: 'Kết hợp', formal: 'Thư trang trọng', semi_formal: 'Thư bán trang trọng', informal: 'Thư thân mật',
  opinion: 'Đồng ý / Không đồng ý', discussion: 'Thảo luận 2 quan điểm', two_part: 'Câu hỏi 2 phần', problem_solution: 'Vấn đề – Giải pháp', advantages_disadvantages: 'Ưu – Nhược điểm',
};

export function chartToText(c?: ChartSpecT): string | undefined {
  if (!c) return undefined;
  if ('categories' in c) return `${c.title}${c.unit ? ` (${c.unit})` : ''}\n${c.series.map((s) => `${s.name}: ${c.categories.map((k, i) => `${k} = ${s.values[i]}`).join('; ')}`).join('\n')}`;
  if (c.kind === 'table') return `${c.title}\n${c.rows.map((r) => r.join(' | ')).join('\n')}`;
  if (c.kind === 'process') return `${c.title}\n${c.steps.map((s, i) => `${i + 1}. ${s.label}`).join('\n')}`;
  if (c.kind === 'map') return `${c.title}\n${c.snapshots.map((s) => `${s.label}: ${s.features.map((f) => f.label).join(', ')}`).join('\n')}`;
  return `${c.title}\n${c.panels.map(chartToText).join('\n\n')}`;
}

export function WritingList() {
  const d = useData('writing');
  const s = useAppState();
  const { query } = useRoute();
  const [task, setTask] = useState<'task1' | 'task2'>(query.get('task') === 'task1' ? 'task1' : 'task2');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const t1: TaskKind = s.settings.format === 'academic' ? 'ac_task1' : 'gt_task1';
  const list = d.data.filter((w) => (task === 'task2' ? w.task === 'task2' : w.task === t1)).sort((a, b) => a.difficulty - b.difficulty);
  return (
    <div>
      <PageHeader title="Writing" subtitle={`Đề ${s.settings.format === 'academic' ? 'Academic' : 'General Training'} · có hướng dẫn phân tích đề, dàn ý, bài mẫu band 6 và checklist tự chấm.`} />
      <Notice className="mb-4">Website <b>không tự chấm band</b> bài viết. Sau khi viết, bấm “Sao chép bài + prompt đánh giá” để dán sang ChatGPT/Gemini hoặc gửi giáo viên, rồi nhập điểm ở trang Thi thử nếu cần.</Notice>
      <Tabs className="mb-4" value={task} onChange={setTask} items={[{ value: 'task2', label: 'Task 2 · Essay' }, { value: 'task1', label: s.settings.format === 'academic' ? 'Task 1 · Biểu đồ' : 'Task 1 · Viết thư' }]} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((w) => {
          const draft = s.writing[w.id];
          return (
            <Link key={w.id} to={`/writing/${w.id}`} className="card block p-4 hover:border-indigo-300 dark:hover:border-indigo-700">
              <div className="mb-1 flex flex-wrap gap-1"><Badge tone="indigo">{GENRE_VI[w.genre] ?? w.genre}</Badge><Badge>{w.topic}</Badge>{w.difficulty <= 1 && <Badge tone="green">Dễ</Badge>}</div>
              <p className="line-clamp-3 text-sm text-slate-700 dark:text-slate-300">{w.prompt.split('\n')[0]}</p>
              {draft && <p className="mt-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">Bản nháp: {wordCount(draft.text)} từ</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function PromptPanel({ w, showGuide = true }: { w: WritingPrompt; showGuide?: boolean }) {
  const kind = w.task as TaskKind;
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-[15px] leading-7 dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{TASK_INFO[kind].label} · khoảng {TASK_INFO[kind].minutes} phút · tối thiểu {TASK_INFO[kind].minWords} từ</p>
        <p className="whitespace-pre-line">{w.prompt}</p>
        {w.letterBullets && <ul className="mt-2 list-disc pl-6">{w.letterBullets.map((b) => <li key={b}>{b}</li>)}</ul>}
      </div>
      {w.chart && <ChartView spec={w.chart} />}
      {showGuide && (
        <div className="space-y-2">
          <Collapsible title="1. Phân tích đề (tiếng Việt)" defaultOpen>
            <ul className="list-disc space-y-1 pl-5">{ANALYSE[kind].map((x) => <li key={x}>{x}</li>)}</ul>
            {(w.teaches || w.examNote) && <div className="mt-2 rounded bg-slate-50 p-2 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400"><p className="text-xs font-semibold">Ghi chú riêng cho đề này (tiếng Anh, từ nguồn):</p>{w.teaches && <p>{w.teaches}</p>}{w.examNote && <p>{w.examNote}</p>}</div>}
          </Collapsible>
          <Collapsible title="2. Cấu trúc bài viết đơn giản">
            <ol className="space-y-1">{STRUCTURE[kind].map((s) => <li key={s.part}><b>{s.part}:</b> {s.how}</li>)}</ol>
            {w.timePlan.length > 0 && <p className="mt-2 text-xs text-slate-500">Phân bổ thời gian: {w.timePlan.map((p) => `${p.phase} ${p.minutes}′`).join(' → ')}</p>}
          </Collapsible>
          <Collapsible title="3. Từ nối và từ vựng gợi ý">
            <ul className="space-y-1">{LINKERS.map((l) => <li key={l.use}><b>{l.use}:</b> {l.words}</li>)}</ul>
            {w.collocations.length > 0 && <p className="mt-2"><b>Collocation cho đề này:</b> {w.collocations.join(' · ')}</p>}
          </Collapsible>
          <Collapsible title="4. Lỗi thường gặp">
            <ul className="space-y-2">
              {[...w.errors.slice(0, 4), ...COMMON_ERRORS.slice(0, 5)].map((e, i) => (
                <li key={i}><span className="text-rose-700 line-through dark:text-rose-300">{e.wrong}</span><br /><span className="text-emerald-700 dark:text-emerald-300">{e.right}</span><br /><span className="text-xs text-slate-500">{e.why}</span></li>
              ))}
            </ul>
          </Collapsible>
        </div>
      )}
    </div>
  );
}

export function WritingTaskPage({ id }: { id: string }) {
  const d = useData('writing');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const w = d.data.find((x) => x.id === id);
  if (!w) return <Empty title="Không tìm thấy đề" />;
  return <WritingEditor key={w.id} w={w} />;
}

function useDraft(id: string) {
  const s = useAppState();
  const draft: WritingDraft = s.writing[id] ?? { text: '', updatedAt: 0, checks: {}, secondsUsed: 0 };
  const update = (patch: Partial<WritingDraft>) => setState((st) => ({ ...st, writing: { ...st.writing, [id]: { ...(st.writing[id] ?? draft), ...patch, updatedAt: Date.now() } } }));
  return { draft, update };
}

async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

function WritingEditor({ w }: { w: WritingPrompt }) {
  const st = useAppState();
  const { query } = useRoute();
  const diagnostic = query.get('mode') === 'diagnostic';
  const kind = w.task as TaskKind;
  const { draft, update } = useDraft(w.id);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [showModel, setShowModel] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const secRef = useRef(draft.secondsUsed);
  const limitSec = (diagnostic ? 20 : TASK_INFO[kind].minutes) * 60;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => { secRef.current += 1; update({ secondsUsed: secRef.current }); }, 1000);
    return () => clearInterval(t);
     
  }, [running]);
  const words = wordCount(draft.text);
  const left = limitSec - draft.secondsUsed;
  const copy = async () => {
    const ok = await copyText(buildAiPrompt({ task: kind, prompt: `${w.prompt}${w.letterBullets ? `\n- ${w.letterBullets.join('\n- ')}` : ''}`, essay: draft.text, target: st.settings.targetBand, wordCount: words, chartNote: chartToText(w.chart) }));
    setCopied(ok);
    setTimeout(() => setCopied(false), 2500);
  };
  const submit = () => {
    setRunning(false);
    setDone(true);
    setState((s) => ({ ...s, attempts: [...s.attempts, { id: uid(), skill: 'writing', refId: w.id, title: TASK_INFO[kind].label, mode: diagnostic ? 'diagnostic' : 'practice', at: Date.now(), correct: 0, total: 0, byType: {} }] }));
  };
  const models = w.models.filter((m) => m.bandTarget <= 6);
  const minWords = diagnostic ? 150 : TASK_INFO[kind].minWords;
  return (
    <FocusShell wide title={`${TASK_INFO[kind].label}: ${w.prompt.split('\n')[0]!.slice(0, 70)}…`} back={diagnostic ? '/diagnostic' : '/writing'} right={<TimerChip seconds={Math.abs(left)} mode="down" label={left < 0 ? 'Quá giờ' : 'Thời gian còn lại'} />}>
      <div className="grid grid-cols-1 gap-6 p-4 lg:grid-cols-2 lg:p-6">
        <div className="min-w-0"><PromptPanel w={w} /></div>
        <div className="min-w-0">
          {diagnostic && <Notice className="mb-3">Bài kiểm tra đầu vào: viết khoảng 20 phút, không cần đủ số từ chuẩn. Mục đích là biết lỗi hay gặp của bạn.</Notice>}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button className="btn btn-outline" onClick={() => setRunning(!running)}>{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? 'Dừng giờ' : draft.secondsUsed ? 'Tiếp tục bấm giờ' : 'Bắt đầu bấm giờ'}</button>
            <span className={cx('chip', words >= minWords ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300')}>{words} / {minWords} từ</span>
            {left < 0 && <Badge tone="red">Quá {formatClock(-left)}</Badge>}
            <span className="ml-auto text-xs text-slate-500">{draft.updatedAt ? `Đã lưu tự động ${new Date(draft.updatedAt).toLocaleTimeString('vi-VN')}` : 'Bài viết tự lưu trên máy'}</span>
          </div>
          <textarea
            className="input h-[55vh] min-h-72 resize-y font-serif text-[16px] leading-7"
            value={draft.text}
            onChange={(e) => { update({ text: e.target.value }); if (!running && !draft.secondsUsed) setRunning(true); }}
            placeholder="Viết bài của bạn ở đây…"
            spellCheck={false}
            aria-label="Ô viết bài"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={submit} disabled={words < 20}><Send className="h-4 w-4" />Nộp & tự chấm</button>
            <button className="btn btn-outline" onClick={copy} disabled={words < 20}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Đã sao chép' : 'Sao chép bài + prompt đánh giá'}</button>
            <button className="btn btn-outline" onClick={() => setShowModel(true)}><Eye className="h-4 w-4" />Bài mẫu band 6</button>
            <button className="btn btn-ghost" onClick={() => setConfirmReset(true)}><RotateCcw className="h-4 w-4" />Viết lại</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Prompt đánh giá yêu cầu AI chấm theo 4 tiêu chí, liệt kê câu sai, sửa và giải thích bằng tiếng Việt. Điểm do AI đưa ra chỉ là ước lượng.</p>
          {(done || Object.keys(draft.checks).length > 0) && <SelfCheck kind={kind} checks={draft.checks} onToggle={(k) => update({ checks: { ...draft.checks, [k]: !draft.checks[k] } })} />}
          {done && <Notice tone="ok" className="mt-3">Đã ghi nhận bài viết. Hãy tick checklist, đọc bài mẫu, rồi sửa 3 lỗi lớn nhất và viết lại một đoạn.</Notice>}
        </div>
      </div>
      <Modal open={showModel} onClose={() => setShowModel(false)} title="Bài mẫu (nguyên bản, mức band 5–6)">
        {!done && words < minWords && <Notice tone="warn" className="mb-3">Nên tự viết xong trước khi xem bài mẫu để luyện tập hiệu quả hơn.</Notice>}
        {models.length === 0 && <p className="text-sm">Đề này không có bài mẫu band ≤ 6.</p>}
        {models.map((m) => (
          <div key={m.bandTarget} className="mb-4">
            <p className="mb-1 text-sm font-semibold">Mức band ~{m.bandTarget} · {m.wordCount} từ {m.label && <span className="font-normal text-slate-500">— {m.label}</span>}</p>
            <div className="whitespace-pre-line rounded bg-slate-50 p-3 font-serif text-sm leading-6 dark:bg-slate-800/60">{m.text}</div>
            {m.limits.length > 0 && <div className="mt-2 text-xs text-slate-600 dark:text-slate-400"><b>Vì sao bài này chưa cao hơn (tiếng Anh):</b><ul className="list-disc pl-5">{m.limits.map((l) => <li key={l}>{l}</li>)}</ul></div>}
          </div>
        ))}
        <p className="text-xs text-slate-500">Bài mẫu là nội dung luyện tập nguyên bản từ BandReady (CC0), không phải bài chấm bởi giám khảo IELTS.</p>
      </Modal>
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Viết lại từ đầu?">
        <p className="text-sm">Bài hiện tại ({words} từ) sẽ bị xoá và đồng hồ đặt lại.</p>
        <div className="mt-4 flex justify-end gap-2"><button className="btn btn-outline" onClick={() => setConfirmReset(false)}>Huỷ</button><button className="btn btn-primary" onClick={() => { secRef.current = 0; update({ text: '', secondsUsed: 0, checks: {} }); setRunning(false); setDone(false); setConfirmReset(false); }}>Xoá và viết lại</button></div>
      </Modal>
    </FocusShell>
  );
}

function SelfCheck({ kind, checks, onToggle }: { kind: TaskKind; checks: Record<string, boolean>; onToggle: (k: string) => void }) {
  const list = SELF_CHECK[kind];
  const total = list.reduce((n, c) => n + c.items.length, 0);
  const ticked = list.reduce((n, c) => n + c.items.filter((i) => checks[`${c.criterion}|${i}`]).length, 0);
  return (
    <div className="card mt-4 p-4">
      <div className="mb-2 flex items-center justify-between"><h3 className="font-semibold">Tự đánh giá theo 4 tiêu chí</h3><span className="text-xs text-slate-500">{ticked}/{total}</span></div>
      <p className="mb-3 text-xs text-slate-500">Checklist giúp bạn tự soát lỗi — không quy đổi ra band.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {list.map((c) => (
          <div key={c.criterion}>
            <p className="mb-1 text-sm font-medium">{c.criterion}</p>
            {c.items.map((i) => {
              const k = `${c.criterion}|${i}`;
              return <label key={k} className="flex cursor-pointer items-start gap-2 py-0.5 text-sm"><input type="checkbox" className="mt-1 accent-indigo-600" checked={!!checks[k]} onChange={() => onToggle(k)} />{i}</label>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ mock writing (60 minutes, both tasks) */
export function MockWritingPage() {
  const d = useData('writing');
  const s = useAppState();
  const { query } = useRoute();
  const mockId = query.get('mock') ?? '';
  const sess = useSession(`mock-writing:${mockId}`, { route: `/mock/writing?mock=${mockId}`, title: 'Thi thử Writing' });
  const [tab, setTab] = useState<'1' | '2'>('1');
  const [band, setBand] = useState('');
  const [copied, setCopied] = useState(false);
  const remaining = useCountdown(sess.deadline);
  const picks = useMemo(() => {
    if (d.status !== 'ready') return null;
    const t1kind = s.settings.format === 'academic' ? 'ac_task1' : 'gt_task1';
    const pool1 = d.data.filter((w) => w.task === t1kind);
    const pool2 = d.data.filter((w) => w.task === 'task2');
    const id1 = (sess.extra.t1 as string) ?? pool1[Math.floor(Math.random() * pool1.length)]?.id;
    const id2 = (sess.extra.t2 as string) ?? pool2[Math.floor(Math.random() * pool2.length)]?.id;
    return { t1: pool1.find((w) => w.id === id1), t2: pool2.find((w) => w.id === id2) };
  }, [d, s.settings.format, sess.extra.t1, sess.extra.t2]);
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  if (!picks?.t1 || !picks.t2) return <Empty title="Thiếu đề Writing" />;
  const text1 = sess.answers.t1 ?? '';
  const text2 = sess.answers.t2 ?? '';
  const over = remaining === 0;
  const start = () => { sess.setExtra({ t1: picks.t1!.id, t2: picks.t2!.id }); sess.startTimer(3600); };
  const copyBoth = async () => {
    const p1 = buildAiPrompt({ task: picks.t1!.task as TaskKind, prompt: picks.t1!.prompt, essay: text1, target: s.settings.targetBand, wordCount: wordCount(text1), chartNote: chartToText(picks.t1!.chart) });
    const p2 = buildAiPrompt({ task: 'task2', prompt: picks.t2!.prompt, essay: text2, target: s.settings.targetBand, wordCount: wordCount(text2) });
    const ok = await copyText(`${p1}\n\n==========\n\n${p2}\n\n==========\nSau khi chấm hai bài, hãy ước lượng band Writing tổng, biết Task 2 có trọng số lớn hơn Task 1.`);
    setCopied(ok);
  };
  const b = Number(band);
  const valid = band !== '' && isValidBand(b);
  if (!sess.deadline) {
    return (
      <FocusShell title="Thi thử Writing" back="/mock">
        <div className="card mx-auto max-w-xl p-6">
          <h1 className="text-xl font-semibold">Writing · 60 phút · 2 tasks</h1>
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            <li>• Task 1 (~20 phút, ≥150 từ) và Task 2 (~40 phút, ≥250 từ). Task 2 có trọng số lớn hơn.</li>
            <li>• Không có hướng dẫn hay bài mẫu trong lúc thi. Bài tự lưu; hết giờ sẽ khoá ô viết.</li>
            <li>• Sau khi xong: sao chép bài + prompt sang AI hoặc gửi giáo viên chấm, rồi nhập band nhận được.</li>
          </ul>
          <button className="btn btn-primary mt-5 w-full" onClick={start}>Bắt đầu 60 phút</button>
        </div>
      </FocusShell>
    );
  }
  const cur = tab === '1' ? picks.t1 : picks.t2;
  const curText = tab === '1' ? text1 : text2;
  return (
    <FocusShell wide title="Thi thử Writing" back="/mock" right={<TimerChip seconds={remaining} mode="down" />}>
      <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">
        <Tabs value={tab} onChange={setTab} items={[{ value: '1', label: `Task 1 · ${wordCount(text1)} từ` }, { value: '2', label: `Task 2 · ${wordCount(text2)} từ` }]} />
      </div>
      <div className="grid grid-cols-1 gap-6 p-4 lg:grid-cols-2 lg:p-6">
        <div className="min-w-0"><PromptPanel w={cur} showGuide={false} /></div>
        <div className="min-w-0">
          {over && <Notice tone="warn" className="mb-2">Hết giờ — ô viết đã khoá.</Notice>}
          <textarea className="input h-[60vh] min-h-72 font-serif text-[16px] leading-7" value={curText} disabled={over} spellCheck={false} aria-label={`Bài Task ${tab}`}
            onChange={(e) => sess.setAnswer(tab === '1' ? 't1' : 't2', e.target.value)} />
          <div className="card mt-4 space-y-3 p-4">
            <button className="btn btn-outline" onClick={copyBoth} disabled={wordCount(text1) + wordCount(text2) < 20}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Đã sao chép cả 2 bài' : 'Sao chép 2 bài + prompt đánh giá'}</button>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm">Band Writing nhận được (từ AI / giáo viên)
                <input className="input mt-1 w-32" inputMode="decimal" placeholder="vd 5.5" value={band} onChange={(e) => setBand(e.target.value.replace(',', '.'))} />
              </label>
              <button className="btn btn-primary" disabled={!valid} onClick={() => { saveMockPart(mockId, 'writing', { band: b, note: 'nhập từ đánh giá bên ngoài' }); sess.clear(); navigate('/mock'); }}>Lưu band & quay lại</button>
            </div>
            {band !== '' && !valid && <p className="text-xs text-rose-600">Band phải từ 0 đến 9, bước 0.5.</p>}
          </div>
        </div>
      </div>
    </FocusShell>
  );
}
