import { Check, Copy, Eye, Pause, Play, RotateCcw, Send } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { TimerChip } from '../components/TimerChip';
import { Badge, Collapsible, Empty, ErrorBox, Loading, Modal, Notice, PageHeader, Tabs, cx } from '../components/ui';
import { ANALYSE, B1_FRAMES, COMMON_ERRORS, LINKERS, REASON_EXAMPLE, SELF_CHECK, STRUCTURE, TASK_INFO, buildAiPrompt, buildAiPromptBoth, type TaskKind } from '../content/writingGuide';
import { useData } from '../lib/data';
import { Link, navigate, useRoute } from '../lib/router';
import type { WritingPrompt } from '../lib/schema';
import { useCountdown, useSession } from '../lib/session';
import { setState, useAppState } from '../lib/store';
import { uid, type WritingDraft } from '../lib/storage';
import { formatClock } from '../lib/timer';
import { isValidScore, writingFromTasks } from '../lib/vstep';
import { saveMockPart } from './mockStore';

export const wordCount = (t: string) => (t.trim() ? t.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0);

const GENRE_VI: Record<string, string> = {
  formal: 'Thư trang trọng', semi_formal: 'Thư bán trang trọng', informal: 'Thư thân mật',
  opinion: 'Đồng ý / Không đồng ý', discussion: 'Thảo luận 2 quan điểm', problem_solution: 'Vấn đề – Giải pháp', advantages_disadvantages: 'Ưu – Nhược điểm',
};

export function WritingList() {
  const d = useData('writing');
  const s = useAppState();
  const { query } = useRoute();
  const [task, setTask] = useState<'task1' | 'task2'>(query.get('task') === 'task2' ? 'task2' : 'task1');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const kind: TaskKind = task === 'task1' ? 'vstep_task1' : 'vstep_task2';
  const list = d.data.filter((w) => w.task === kind && !w.id.includes('_dx'));
  return (
    <div>
      <PageHeader title="Writing" subtitle="VSTEP.3-5 Writing: 60 phút, 2 bài. Task 1 email/thư ~120 từ (1/3 điểm), Task 2 essay ~250 từ (2/3 điểm)." />
      <Notice className="mb-4">Website <b>không tự chấm điểm</b> bài viết. Sau khi viết, bấm “Sao chép bài + prompt chấm VSTEP” để dán sang AI hoặc gửi giáo viên, rồi nhập điểm nhận được ở trang Thi thử nếu cần. Bài mẫu là bài tham khảo mức B1 tự soạn, không phải bài đã được chấm.</Notice>
      <Tabs className="mb-4" value={task} onChange={setTask} items={[{ value: 'task1', label: `Task 1 · Email/thư (${d.data.filter((w) => w.task === 'vstep_task1' && !w.id.includes('_dx')).length})` }, { value: 'task2', label: `Task 2 · Essay (${d.data.filter((w) => w.task === 'vstep_task2').length})` }]} />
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
  const vi = w.vi;
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-[15px] leading-7 dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{TASK_INFO[kind].label} · khoảng {TASK_INFO[kind].minutes} phút · khoảng {TASK_INFO[kind].words} từ · {TASK_INFO[kind].weight}</p>
        <p className="whitespace-pre-line">{w.prompt.split('\n')[0]}</p>
        {w.letterBullets && <ul className="mt-2 list-disc pl-6">{w.letterBullets.map((b) => <li key={b}>{b}</li>)}</ul>}
        <p className="mt-2 whitespace-pre-line text-slate-600 dark:text-slate-400">{w.prompt.split('\n').slice(1).join('\n')}</p>
      </div>
      {showGuide && (
        <div className="space-y-2">
          <Collapsible title="1. Phân tích đề (tiếng Việt)" defaultOpen>
            {vi && (vi.recipient || vi.purpose) && (
              <div className="mb-2 rounded bg-indigo-50 p-2 dark:bg-indigo-950/40">
                {vi.recipient && <p><b>Người nhận / giọng văn:</b> {vi.recipient}</p>}
                {vi.purpose && <p><b>Mục đích:</b> {vi.purpose}</p>}
              </div>
            )}
            <ul className="list-disc space-y-1 pl-5">{[...(vi?.analysis ?? []), ...ANALYSE[kind]].map((x) => <li key={x}>{x}</li>)}</ul>
          </Collapsible>
          <Collapsible title="2. Dàn ý gợi ý cho đề này">
            {vi && <ol className="space-y-1">{vi.outline.map((o) => <li key={o}>{o}</li>)}</ol>}
            <p className="mt-2 text-xs text-slate-500">Cấu trúc chung: {STRUCTURE[kind].map((p) => `${p.part}`).join(' → ')}. Phân bổ thời gian: {w.timePlan.map((p) => `${p.phase} ${p.minutes}′`).join(' → ')}.</p>
            {vi && vi.ideas.length > 0 && <div className="mt-2"><p className="font-medium">Ý tưởng:</p><ul className="list-disc pl-5">{vi.ideas.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          </Collapsible>
          <Collapsible title="3. Cấu trúc câu đơn giản (B1), lý do và ví dụ">
            <ul className="space-y-1">{B1_FRAMES.map((f) => <li key={f.use}><b>{f.use}:</b> {f.frames.join(' · ')}</li>)}</ul>
            <ul className="mt-2 list-disc space-y-1 pl-5">{REASON_EXAMPLE.map((r) => <li key={r}>{r}</li>)}</ul>
            {vi && vi.phrases.length > 0 && <p className="mt-2"><b>Mẫu câu cho đề này:</b> {vi.phrases.join(' · ')}</p>}
            {w.collocations.length > 0 && <p className="mt-1"><b>Collocation:</b> {w.collocations.join(' · ')}</p>}
          </Collapsible>
          <Collapsible title="4. Từ nối">
            <ul className="space-y-1">{LINKERS.map((l) => <li key={l.use}><b>{l.use}:</b> {l.words}</li>)}</ul>
          </Collapsible>
          <Collapsible title="5. Lỗi ngữ pháp thường gặp">
            <ul className="space-y-2">
              {[...w.errors.slice(0, 4), ...COMMON_ERRORS].map((e, i) => (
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

const fullPrompt = (w: WritingPrompt) => `${w.prompt.split('\n')[0]}${w.letterBullets ? `\nIn your email:\n- ${w.letterBullets.join('\n- ')}` : ''}\n${w.prompt.split('\n').slice(1).join('\n')}`.trim();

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
  const limitSec = (diagnostic ? 15 : TASK_INFO[kind].minutes) * 60;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => { secRef.current += 1; update({ secondsUsed: secRef.current }); }, 1000);
    return () => clearInterval(t);

  }, [running]);
  const words = wordCount(draft.text);
  const left = limitSec - draft.secondsUsed;
  const target = TASK_INFO[kind].words;
  const copy = async () => {
    const ok = await copyText(buildAiPrompt({ task: kind, prompt: fullPrompt(w), essay: draft.text, target: st.settings.targetScore, wordCount: words }));
    setCopied(ok);
    setTimeout(() => setCopied(false), 2500);
  };
  const submit = () => {
    setRunning(false);
    setDone(true);
    setState((s) => ({ ...s, attempts: [...s.attempts, { id: uid(), skill: 'writing', refId: w.id, title: TASK_INFO[kind].label, mode: diagnostic ? 'diagnostic' : 'practice', at: Date.now(), correct: 0, total: 0, byType: {} }] }));
  };
  return (
    <FocusShell wide title={`${TASK_INFO[kind].label}: ${w.prompt.split('\n')[0]!.slice(0, 70)}…`} back={diagnostic ? '/diagnostic' : `/writing?task=${kind === 'vstep_task1' ? 'task1' : 'task2'}`} right={<TimerChip seconds={Math.abs(left)} mode="down" label={left < 0 ? 'Quá giờ' : 'Thời gian còn lại'} />}>
      <div className="grid grid-cols-1 gap-6 p-4 lg:grid-cols-2 lg:p-6">
        <div className="min-w-0"><PromptPanel w={w} /></div>
        <div className="min-w-0">
          {diagnostic && <Notice className="mb-3">Bài kiểm tra đầu vào: viết khoảng 15 phút, không cần đủ số từ chuẩn. Mục đích là biết lỗi hay gặp của bạn.</Notice>}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button className="btn btn-outline" onClick={() => setRunning(!running)}>{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? 'Dừng giờ' : draft.secondsUsed ? 'Tiếp tục bấm giờ' : 'Bắt đầu bấm giờ'}</button>
            <span className={cx('chip', words >= target * 0.9 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300')} data-testid="word-count">{words} / ~{target} từ</span>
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
            <button className="btn btn-outline" onClick={copy} disabled={words < 20}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Đã sao chép' : 'Sao chép bài + prompt chấm VSTEP'}</button>
            <button className="btn btn-outline" onClick={() => setShowModel(true)}><Eye className="h-4 w-4" />Bài mẫu B1</button>
            <button className="btn btn-ghost" onClick={() => setConfirmReset(true)}><RotateCcw className="h-4 w-4" />Viết lại</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Prompt yêu cầu AI chấm theo 4 tiêu chí (hoàn thành yêu cầu, bố cục, từ vựng, ngữ pháp), liệt kê câu sai, sửa và giải thích bằng tiếng Việt. Điểm do AI đưa ra chỉ là ước lượng, không phải điểm VSTEP chính thức.</p>
          {(done || Object.keys(draft.checks).length > 0) && <SelfCheck kind={kind} checks={draft.checks} onToggle={(k) => update({ checks: { ...draft.checks, [k]: !draft.checks[k] } })} />}
          {done && <Notice tone="ok" className="mt-3">Đã ghi nhận bài viết. Hãy tick checklist, đọc bài mẫu, rồi sửa 3 lỗi lớn nhất và viết lại một đoạn.</Notice>}
        </div>
      </div>
      <Modal open={showModel} onClose={() => setShowModel(false)} title="Bài mẫu mức B1 (tham khảo)">
        {!done && words < target * 0.5 && <Notice tone="warn" className="mb-3">Nên tự viết xong trước khi xem bài mẫu để luyện tập hiệu quả hơn.</Notice>}
        {w.models.length === 0 && <p className="text-sm">Đề này chưa có bài mẫu.</p>}
        {w.models.map((m) => (
          <div key={m.label} className="mb-4">
            <p className="mb-1 text-sm font-semibold">{m.wordCount} từ {m.label && <span className="font-normal text-slate-500">— {m.label}</span>}</p>
            <div className="whitespace-pre-line rounded bg-slate-50 p-3 font-serif text-sm leading-6 dark:bg-slate-800/60">{m.text}</div>
          </div>
        ))}
        <p className="text-xs text-slate-500">Bài mẫu do dự án tự soạn (CC0, có hỗ trợ AI, chưa có giáo viên duyệt) ở mức từ vựng và ngữ pháp B1; không phải bài đã được chấm điểm hay bài của đơn vị tổ chức thi.</p>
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
      <p className="mb-3 text-xs text-slate-500">Checklist giúp bạn tự soát lỗi — không quy đổi ra điểm.</p>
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
const hashOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function MockWritingPage() {
  const d = useData('writing');
  const s = useAppState();
  const { query } = useRoute();
  const mockId = query.get('mock') ?? '';
  const sess = useSession(`mock-writing:${mockId}`, { route: `/mock/writing?mock=${mockId}`, title: 'Thi thử Writing' });
  const [tab, setTab] = useState<'1' | '2'>('1');
  const [score, setScore] = useState('');
  const [t1, setT1] = useState('');
  const [t2, setT2] = useState('');
  const [copied, setCopied] = useState(false);
  const remaining = useCountdown(sess.deadline);
  const picks = useMemo(() => {
    if (d.status !== 'ready') return null;
    const pool1 = d.data.filter((w) => w.task === 'vstep_task1' && !w.id.includes('_dx'));
    const pool2 = d.data.filter((w) => w.task === 'vstep_task2');
    const id1 = (sess.extra.t1 as string) ?? pool1[hashOf(mockId) % pool1.length]?.id;
    const id2 = (sess.extra.t2 as string) ?? pool2[hashOf(mockId + 'b') % pool2.length]?.id;
    return { t1: pool1.find((w) => w.id === id1), t2: pool2.find((w) => w.id === id2) };
  }, [d, mockId, sess.extra.t1, sess.extra.t2]);
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  if (!picks?.t1 || !picks.t2) return <Empty title="Thiếu đề Writing" />;
  const text1 = sess.answers.t1 ?? '';
  const text2 = sess.answers.t2 ?? '';
  const over = remaining === 0;
  const start = () => { sess.setExtra({ t1: picks.t1!.id, t2: picks.t2!.id }); sess.startTimer(3600); };
  const copyBoth = async () => {
    const ok = await copyText(buildAiPromptBoth({ prompt: fullPrompt(picks.t1!), essay: text1, wordCount: wordCount(text1) }, { prompt: fullPrompt(picks.t2!), essay: text2, wordCount: wordCount(text2) }, s.settings.targetScore));
    setCopied(ok);
  };
  const direct = Number(score);
  const directOk = score !== '' && isValidScore(direct);
  const fromTasks = t1 !== '' && t2 !== '' ? writingFromTasks(Number(t1), Number(t2)) : null;
  const final = directOk ? direct : fromTasks;
  if (!sess.deadline) {
    return (
      <FocusShell title="Thi thử Writing" back="/mock">
        <div className="card mx-auto max-w-xl p-6">
          <h1 className="text-xl font-semibold">Writing · 60 phút · 2 bài</h1>
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            <li>• Task 1 (email/thư ~120 từ, ~20 phút, 1/3 điểm) và Task 2 (essay ~250 từ, ~40 phút, 2/3 điểm). Bạn tự chia thời gian trong 60 phút.</li>
            <li>• Không có hướng dẫn hay bài mẫu trong lúc thi. Bài tự lưu; hết giờ sẽ khoá ô viết.</li>
            <li>• Sau khi xong: sao chép bài + prompt sang AI hoặc gửi giáo viên chấm, rồi nhập điểm nhận được (thang 0–10). Ứng dụng không tự chấm.</li>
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
            <button className="btn btn-outline" onClick={copyBoth} disabled={wordCount(text1) + wordCount(text2) < 20}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Đã sao chép cả 2 bài' : 'Sao chép 2 bài + prompt chấm VSTEP'}</button>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="text-sm">Điểm Task 1 (0–10)<input className="input mt-1" inputMode="decimal" placeholder="vd 5.5" value={t1} onChange={(e) => setT1(e.target.value.replace(',', '.'))} /></label>
              <label className="text-sm">Điểm Task 2 (0–10)<input className="input mt-1" inputMode="decimal" placeholder="vd 6" value={t2} onChange={(e) => setT2(e.target.value.replace(',', '.'))} /></label>
              <label className="text-sm">hoặc điểm Writing chung<input className="input mt-1" inputMode="decimal" placeholder="vd 5.5" value={score} onChange={(e) => setScore(e.target.value.replace(',', '.'))} /></label>
            </div>
            <p className="text-xs text-slate-500">{fromTasks !== null && !directOk ? `Điểm Writing = Task 1 × 1/3 + Task 2 × 2/3 = ${fromTasks} (làm tròn 0.5). ` : ''}Nhập điểm nhận được từ AI hoặc giáo viên. Ứng dụng không tạo điểm Writing.</p>
            <button className="btn btn-primary" disabled={final === null} onClick={() => { saveMockPart(mockId, 'writing', { band: final!, note: 'nhập từ đánh giá bên ngoài' }); sess.clear(); navigate('/mock'); }}>Lưu điểm Writing & quay lại</button>
            {(score !== '' && !directOk) && <p className="text-xs text-rose-600">Điểm phải từ 0 đến 10, bước 0.5.</p>}
          </div>
        </div>
      </div>
    </FocusShell>
  );
}
