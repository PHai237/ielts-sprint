import { Check, Repeat, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { QuestionGroupView } from '../components/Questions';
import { Badge, Empty, Loading, Notice, PageHeader, cx } from '../components/ui';
import { loadData } from '../lib/data';
import { recordAttempt, typeStats, weaknesses } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link, navigate, useRoute } from '../lib/router';
import type { Question } from '../lib/schema';
import { DIAGNOSIS_VI, gradeAnswer, type DiagnosisCode, type GradeResult } from '../lib/scoring';
import { speak, speechSupported } from '../lib/speech';
import { setState, useAppState } from '../lib/store';
import type { Mistake, Skill } from '../lib/storage';
import { grammarToQuestion } from './Grammar';

export const SKILL_VI: Record<Skill, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', vocab: 'Từ vựng', grammar: 'Ngữ pháp' };

export function MistakesPage() {
  const s = useAppState();
  const [currentVi, setCurrentVi] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    const missing = Object.values(s.mistakes).filter((m) => !m.explanationVi && (m.skill === 'reading' || m.skill === 'listening'));
    if (missing.length) void resolve(missing).then((items) => {
      if (alive) setCurrentVi(Object.fromEntries(items.flatMap(({ q }) => q.vi ? [[q.id, q.vi.explanation]] : [])));
    }).catch(() => { /* Existing snapshots remain readable if a data file is unavailable. */ });
    return () => { alive = false; };
  }, [s.mistakes]);
  const [skill, setSkill] = useState<'all' | Skill>('all');
  const [status, setStatus] = useState<'open' | 'fixed' | 'all'>('open');
  const all = Object.values(s.mistakes);
  const list = all.filter((m) => (skill === 'all' || m.skill === skill) && (status === 'all' || m.status === status)).sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);
  const open = all.filter((m) => m.status === 'open');
  const diag = new Map<DiagnosisCode, number>();
  for (const m of open) for (const d of m.diagnoses) diag.set(d, (diag.get(d) ?? 0) + 1);
  const weak = weaknesses(s, 5);
  const stats = typeStats(s).filter((t) => t.total >= 3).sort((a, b) => b.errorRate - a.errorRate).slice(0, 8);
  return (
    <div>
      <PageHeader title="Sổ lỗi sai" subtitle="Mọi câu trả lời sai được lưu tự động. Luyện lại đến khi đúng thì câu được đánh dấu “đã sửa”." actions={open.length > 0 && <Link to="/mistakes/retry" className="btn btn-primary"><Repeat className="h-4 w-4" />Luyện lại {Math.min(open.length, 20)} câu</Link>} />
      {all.length === 0 ? <Empty title="Chưa có lỗi sai nào">Làm một bài Listening, Reading, ngữ pháp hoặc từ vựng — các câu sai sẽ xuất hiện ở đây.</Empty> : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="card p-4">
              <h2 className="mb-2 text-sm font-semibold">Dạng bài cần ưu tiên</h2>
              {weak.length ? <ol className="space-y-2 text-sm">{weak.map((w) => (
                <li key={w.skill + w.qtype} className="flex items-center justify-between gap-2">
                  <span>{SKILL_VI[w.skill]} · {qtypeVi(w.qtype)}</span>
                  <Link className="shrink-0 text-xs font-medium text-indigo-700 underline dark:text-indigo-300" to={w.skill === 'reading' || w.skill === 'listening' ? `/${w.skill}?type=${encodeURIComponent(w.qtype)}` : `/mistakes/retry?skill=${w.skill}`}>sai {Math.round(w.errorRate * 100)}% · luyện</Link>
                </li>
              ))}</ol> : <p className="text-sm text-slate-500">Cần làm thêm (≥3 câu mỗi dạng) để xếp hạng.</p>}
            </div>
            <div className="card p-4">
              <h2 className="mb-2 text-sm font-semibold">Lỗi thường gặp của bạn</h2>
              {diag.size ? <ul className="space-y-1 text-sm">{[...diag].sort((a, b) => b[1] - a[1]).map(([d, n]) => <li key={d} className="flex justify-between gap-2"><span>{DIAG_SHORT[d]}</span><b>{n}</b></li>)}</ul> : <p className="text-sm text-slate-500">Không còn lỗi mở.</p>}
            </div>
            <div className="card p-4">
              <h2 className="mb-2 text-sm font-semibold">Tỷ lệ sai theo dạng</h2>
              <ul className="space-y-1.5 text-sm">{stats.map((t) => (
                <li key={t.skill + t.qtype}><div className="flex justify-between gap-2"><span className="truncate">{qtypeVi(t.qtype)}</span><span className="tabular-nums text-slate-500">{t.total - t.correct}/{t.total}</span></div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-rose-500" style={{ width: `${t.errorRate * 100}%` }} /></div></li>
              ))}</ul>
            </div>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            <select className="input w-auto py-1.5" value={skill} onChange={(e) => setSkill(e.target.value as Skill | 'all')} aria-label="Kỹ năng"><option value="all">Tất cả kỹ năng</option>{(['listening', 'reading', 'grammar', 'vocab'] as Skill[]).map((k) => <option key={k} value={k}>{SKILL_VI[k]}</option>)}</select>
            <select className="input w-auto py-1.5" value={status} onChange={(e) => setStatus(e.target.value as 'open' | 'fixed' | 'all')} aria-label="Trạng thái"><option value="open">Chưa sửa ({open.length})</option><option value="fixed">Đã sửa</option><option value="all">Tất cả</option></select>
          </div>
          <div className="space-y-2">{list.map((m) => <MistakeRow key={m.id} m={m.explanationVi || !currentVi[m.id] ? m : { ...m, explanationVi: currentVi[m.id] }} />)}</div>
          {!list.length && <Empty title="Không có mục phù hợp" />}
        </>
      )}
    </div>
  );
}

const DIAG_SHORT: Record<DiagnosisCode, string> = { empty: 'Bỏ trống', over_limit: 'Vượt số từ', plural: 'Số ít / số nhiều', spelling: 'Chính tả', article: 'Mạo từ', number_format: 'Cách viết số', wrong_choice: 'Chọn sai phương án', wrong: 'Sai nội dung' };

function MistakeRow({ m }: { m: Mistake }) {
  return (
    <div className="card p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="indigo">{SKILL_VI[m.skill]}</Badge><Badge>{qtypeVi(m.qtype)}</Badge>
        {m.count > 1 && <Badge tone="red">Sai {m.count} lần</Badge>}
        {m.status === 'fixed' && <Badge tone="green">Đã sửa</Badge>}
        <span className="ml-auto text-xs text-slate-500">{new Date(m.lastAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })}</span>
      </div>
      <p className="mt-2 line-clamp-3 whitespace-pre-line">{m.prompt}</p>
      <p className="mt-1">Bạn: <span className="text-rose-700 dark:text-rose-300">{m.given || '(bỏ trống)'}</span> · Đúng: <b className="text-emerald-700 dark:text-emerald-300">{m.correct.join(' / ')}</b></p>
      {m.diagnoses.filter((d) => d !== 'wrong' && d !== 'wrong_choice').map((d) => <p key={d} className="text-xs text-rose-700 dark:text-rose-300">• {DIAGNOSIS_VI[d]}</p>)}
      {m.explanationVi && <details className="mt-1"><summary className="cursor-pointer text-xs text-slate-500">Giải thích tiếng Việt (AI hỗ trợ)</summary><p className="mt-1 text-slate-600 dark:text-slate-400">{m.explanationVi}</p></details>}
      {m.explanation && <details className="mt-1"><summary className="cursor-pointer text-xs text-slate-500">{m.explanationVi ? 'Giải thích gốc (tiếng Anh)' : 'Giải thích'}</summary><p className="mt-1 text-slate-600 dark:text-slate-400">{m.explanation}</p></details>}
      {m.status === 'open' && <button className="btn btn-ghost mt-1 px-2 py-1 text-xs" onClick={() => setState((s) => ({ ...s, mistakes: { ...s.mistakes, [m.id]: { ...m, status: 'fixed' } } }))}><Check className="h-3.5 w-3.5" />Đánh dấu đã hiểu</button>}
    </div>
  );
}

/* ------------------------------------------------------------------ retry */
interface RetryItem { m: Mistake; q: Question; context?: { kind: 'passage'; title: string; paragraphs: { id: string; text: string }[] } | { kind: 'listening'; lines: string[]; speech: boolean } }

async function resolve(ms: Mistake[]): Promise<RetryItem[]> {
  const need = new Set(ms.map((m) => m.skill));
  const [reading, listening, grammar, vocab] = await Promise.all([
    need.has('reading') ? loadData('reading') : null,
    need.has('listening') ? loadData('listening') : null,
    need.has('grammar') ? loadData('grammar') : null,
    need.has('vocab') ? loadData('vocab') : null,
  ]);
  const out: RetryItem[] = [];
  for (const m of ms) {
    if (m.skill === 'reading' && reading) {
      for (const p of reading.passages) {
        const q = p.groups.flatMap((g) => g.questions).find((x) => x.id === m.id);
        if (q) { const paras = p.sections.flatMap((s) => s.paragraphs).filter((x) => !q.anchors || q.anchors.includes(x.id)); out.push({ m, q, context: { kind: 'passage', title: p.title, paragraphs: paras } }); break; }
      }
    } else if (m.skill === 'listening' && listening) {
      for (const p of listening.parts) {
        const q = p.groups.flatMap((g) => g.questions).find((x) => x.id === m.id);
        if (q) { const c = q.cueLine ?? 0; out.push({ m, q, context: { kind: 'listening', lines: p.lines.slice(Math.max(0, c - 1), c + 2).map((l) => l.text), speech: p.audio.kind === 'speech' } }); break; }
      }
    } else if (m.skill === 'grammar' && grammar) {
      for (const p of grammar) { const it = p.items.find((x) => x.id === m.id); if (it) { out.push({ m, q: grammarToQuestion(it, 1) }); break; } }
    } else if (m.skill === 'vocab' && vocab) {
      const mm = m.id.match(/^vocab-(.+)-(en|vi)$/);
      const v = mm && vocab.find((x) => x.id === mm[1]);
      if (v) {
        const others = vocab.filter((x) => x.topic === v.topic && x.id !== v.id).slice(0, 3);
        const rev = mm![2] === 'en';
        const opts = [v, ...others].map((x) => (rev ? x.word : x.vi)).sort();
        const options = opts.map((t, i) => ({ key: String.fromCharCode(65 + i), text: t }));
        const key = options.find((o) => o.text === (rev ? v.word : v.vi))!.key;
        out.push({ m, q: { id: m.id, number: 1, qtype: m.qtype, format: 'choice', prompt: rev ? `Từ tiếng Anh nghĩa là “${v.vi}”` : `Nghĩa của “${v.word}”`, options, accepted: [key], explanation: `${v.word} = ${v.vi}. ${v.examples[0]}` } });
      }
    }
  }
  return out;
}

export function RetryPage() {
  const s = useAppState();
  const { query } = useRoute();
  const skill = query.get('skill') as Skill | null;
  const [items, setItems] = useState<RetryItem[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, GradeResult> | null>(null);
  const [showCtx, setShowCtx] = useState<Record<string, boolean>>({});
  const targets = useMemo(() => Object.values(s.mistakes).filter((m) => m.status === 'open' && (!skill || m.skill === skill)).sort((a, b) => b.count - a.count || b.lastAt - a.lastAt).slice(0, 20),
    // freeze the set when the page opens
     
    []);
  useEffect(() => { void resolve(targets).then(setItems); }, [targets]);
  if (!items) return <FocusShell title="Luyện lại câu sai" back="/mistakes"><Loading /></FocusShell>;
  if (!items.length) return <FocusShell title="Luyện lại câu sai" back="/mistakes"><Empty title="Không còn câu sai nào cần luyện">Rất tốt! Hãy làm bài mới để tìm điểm yếu khác.</Empty></FocusShell>;
  const submit = () => {
    const r: Record<string, GradeResult> = {};
    for (const it of items) r[it.q.id] = gradeAnswer(it.q, answers[it.q.id]);
    setResults(r);
    setState((st) => {
      let next = st;
      const bySkill = new Map<Skill, RetryItem[]>();
      for (const it of items) bySkill.set(it.m.skill, [...(bySkill.get(it.m.skill) ?? []), it]);
      for (const [sk, its] of bySkill) {
        next = recordAttempt(next, { skill: sk, refId: 'retry', title: 'Luyện lại câu sai', mode: 'retry' }, its.map((it) => ({ q: it.q, result: r[it.q.id]! })));
        // keep the original refId on the mistakes
        for (const it of its) if (next.mistakes[it.q.id]) next.mistakes[it.q.id] = { ...next.mistakes[it.q.id]!, refId: it.m.refId, skill: it.m.skill };
      }
      return next;
    });
    window.scrollTo({ top: 0 });
  };
  const fixed = results ? Object.values(results).filter((x) => x.correct).length : 0;
  return (
    <FocusShell title={`Luyện lại ${items.length} câu sai`} back="/mistakes">
      <Notice className="mb-4">Làm lại không xem đáp án cũ. Câu đúng sẽ chuyển sang “đã sửa”; câu vẫn sai được tăng số lần sai và ưu tiên hơn ở lộ trình.</Notice>
      {results && <Notice tone="ok" className="mb-4">Sửa được {fixed}/{items.length} câu. Muốn luyện <b>bài tương tự</b> (không chỉ nhớ đáp án), dùng các liên kết “Luyện dạng này” bên dưới.</Notice>}
      {items.map((it) => (
        <div key={it.q.id} className="card mb-4 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs"><Badge tone="indigo">{SKILL_VI[it.m.skill]}</Badge><Badge>{qtypeVi(it.q.qtype)}</Badge>
            {(it.m.skill === 'reading' || it.m.skill === 'listening') && <Link className="ml-auto text-indigo-700 underline dark:text-indigo-300" to={`/${it.m.skill}?type=${encodeURIComponent(it.q.qtype)}`}>Luyện dạng này với bài khác</Link>}
          </div>
          {it.context?.kind === 'passage' && (
            <details className="mb-2 text-sm" open={it.q.format === 'text'}>
              <summary className="cursor-pointer text-slate-500">Đoạn văn liên quan · {it.context.title}</summary>
              <div className="mt-1 space-y-2 rounded bg-slate-50 p-3 font-serif leading-7 dark:bg-slate-800/60">{it.context.paragraphs.map((p) => <p key={p.id}><b className="font-sans text-slate-400">{p.id} </b>{p.text}</p>)}</div>
            </details>
          )}
          {it.context?.kind === 'listening' && (
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              {it.context.speech && speechSupported() && <button className="btn btn-outline px-2 py-1 text-xs" onClick={() => speak((it.context as { lines: string[] }).lines.join(' '), 0.9)}><Volume2 className="h-3.5 w-3.5" />Nghe lại đoạn chứa đáp án</button>}
              <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => setShowCtx({ ...showCtx, [it.q.id]: !showCtx[it.q.id] })}>{showCtx[it.q.id] ? 'Ẩn' : 'Hiện'} transcript</button>
              {showCtx[it.q.id] && <p className="w-full rounded bg-slate-50 p-2 italic dark:bg-slate-800/60">{it.context.lines.join(' ')}</p>}
            </div>
          )}
          <QuestionGroupView group={{ id: `g-${it.q.id}`, qtype: it.q.qtype, instructions: '', questions: [it.q] }} answers={results ? Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.given])) : answers}
            setAnswer={(id, v) => setAnswers({ ...answers, [id]: v })} flags={[]} toggleFlag={() => {}} {...(results ? { review: results } : {})} explainLang={s.settings.explainLang} locked={!!results} />
        </div>
      ))}
      <div className={cx('sticky bottom-0 -mx-4 flex gap-2 border-t border-slate-200 bg-white px-4 py-2 sm:-mx-6 dark:border-slate-800 dark:bg-slate-900')}>
        {!results ? <button className="btn btn-primary" onClick={submit}>Chấm điểm</button> : <button className="btn btn-primary" onClick={() => navigate('/mistakes')}>Về sổ lỗi sai</button>}
      </div>
    </FocusShell>
  );
}
