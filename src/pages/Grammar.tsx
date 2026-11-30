import { Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { Badge, Empty, ErrorBox, Loading, Notice, PageHeader } from '../components/ui';
import { useData } from '../lib/data';
import { recordAttempt } from '../lib/progress';
import { Link, navigate, useRoute } from '../lib/router';
import type { GrammarItem, GrammarPoint, Question } from '../lib/schema';
import { DIAGNOSIS_VI, gradeAnswer, type GradeResult } from '../lib/scoring';
import { setState, useAppState } from '../lib/store';
import { cx } from '../components/ui';

export function grammarToQuestion(it: GrammarItem, n: number): Question {
  const zeroArticle = Array.isArray(it.key) && it.key.includes('nothing');
  const prompt = [it.context, it.prompt, zeroArticle ? 'Không dùng mạo từ: nhập “nothing” (không để trống).' : null].filter(Boolean).join('\n\n');
  const explanation = zeroArticle ? 'Danh từ được dùng nói chung trong câu này nên không cần mạo từ. Nhập “nothing” để phân biệt với câu chưa trả lời.' : it.why;
  if (it.kind === 'gap') {
    return { id: it.id, number: n, qtype: 'grammar_gap', format: 'text', prompt: prompt.replace(/_{2,}/g, '______'), accepted: it.key as string[], explanation };
  }
  const options = (it.options ?? []).map((t, i) => ({ key: String.fromCharCode(65 + i), text: t }));
  return { id: it.id, number: n, qtype: it.kind === 'judge' ? 'grammar_judge' : 'grammar_choice', format: 'choice', prompt, options, accepted: [String.fromCharCode(65 + (it.key as number))], explanation };
}

export function GrammarList() {
  const d = useData('grammar');
  const st = useAppState();
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const stat = (id: string) => {
    const a = st.attempts.filter((x) => x.skill === 'grammar' && x.refId === id);
    return a.length ? a[a.length - 1]! : null;
  };
  const open = new Set(Object.values(st.mistakes).filter((m) => m.skill === 'grammar' && m.status === 'open').map((m) => m.refId));
  return (
    <div>
      <PageHeader title="Ngữ pháp" subtitle="Các điểm ngữ pháp gây mất điểm nhiều nhất ở band 4.0–6.0, giải thích tiếng Việt + bài tập có chấm." actions={<Link to="/grammar/mix" className="btn btn-primary">Làm 15 câu tổng hợp</Link>} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {d.data.map((g) => {
          const a = stat(g.id);
          return (
            <Link key={g.id} to={`/grammar/${g.id}`} className="card block p-4 hover:border-indigo-300 dark:hover:border-indigo-700">
              <div className="flex items-start justify-between gap-2"><h3 className="font-medium">{g.titleVi}</h3><Badge>{g.cefr}</Badge></div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{g.ruleVi}</p>
              <div className="mt-2 flex gap-2 text-xs">
                <span className="text-slate-500">{g.items.length} câu</span>
                {a && <span className="font-medium text-indigo-700 dark:text-indigo-300">Lần gần nhất: {a.correct}/{a.total}</span>}
                {open.has(g.id) && <Badge tone="red">Còn lỗi sai</Badge>}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function GrammarPointPage({ id }: { id: string }) {
  const d = useData('grammar');
  const { query } = useRoute();
  const diagnostic = query.get('mode') === 'diagnostic';
  const mix = useMemo(() => {
    if (d.status !== 'ready' || id !== 'mix') return null;
    // 15 items, one per grammar point, preferring items that test FORM (gap fill, choose the form,
    // judge a sentence) over meaning-interpretation items
    const rank = (it: GrammarItem) => (it.kind === 'gap' ? 0 : it.kind === 'choice' && it.prompt.includes('___') ? 1 : it.kind === 'judge' ? 2 : 3);
    const out: { it: GrammarItem; point: GrammarPoint }[] = [];
    for (const p of d.data) {
      const best = [...p.items].sort((a, b) => rank(a) - rank(b))[0];
      if (best && out.length < 15) out.push({ it: best, point: p });
    }
    return out;
  }, [d, id]);
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  if (id === 'mix') return <GrammarQuiz title="15 câu ngữ pháp tổng hợp" refId="mix" entries={mix ?? []} diagnostic={diagnostic} />;
  const p = d.data.find((x) => x.id === id);
  if (!p) return <Empty title="Không tìm thấy" />;
  return <GrammarQuiz title={p.titleVi} refId={p.id} point={p} entries={p.items.map((it) => ({ it, point: p }))} diagnostic={false} />;
}

function GrammarQuiz({ title, refId, point, entries, diagnostic }: { title: string; refId: string; point?: GrammarPoint; entries: { it: GrammarItem; point: GrammarPoint }[]; diagnostic: boolean }) {
  const [ans, setAns] = useState<Record<string, string>>({});
  const [res, setRes] = useState<Record<string, GradeResult> | null>(null);
  const qs = entries.map((e, i) => ({ q: grammarToQuestion(e.it, i + 1), e }));
  const submit = () => {
    const graded = qs.map(({ q }) => ({ q, result: gradeAnswer(q, ans[q.id]) }));
    const r = Object.fromEntries(graded.map((g) => [g.q.id, g.result]));
    setRes(r);
    // mistakes are attributed to their grammar point so "Còn lỗi sai" shows on the right card
    const byPoint = new Map<string, typeof graded>();
    graded.forEach((g, i) => { const pid = qs[i]!.e.point.id; byPoint.set(pid, [...(byPoint.get(pid) ?? []), g]); });
    setState((s) => {
      let next = s;
      if (refId === 'mix') {
        for (const [pid, items] of byPoint) next = recordAttempt(next, { skill: 'grammar', refId: pid, title: `${title} · ${pid}`, mode: diagnostic ? 'diagnostic' : 'practice' }, items);
        return next;
      }
      return recordAttempt(s, { skill: 'grammar', refId, title, mode: 'practice' }, graded);
    });
    window.scrollTo({ top: 0 });
  };
  const correct = res ? Object.values(res).filter((r) => r.correct).length : 0;
  const back = diagnostic ? '/diagnostic' : '/grammar';
  return (
    <FocusShell title={title} back={back}>
      {point && (
        <div className="card mb-6 p-5">
          <h1 className="text-xl font-semibold">{point.titleVi}</h1>
          <p className="mt-2 leading-7">{point.ruleVi}</p>
          {point.pattern && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400"><b>Mẫu (tiếng Anh):</b> {point.pattern}</p>}
        </div>
      )}
      {res && <Notice tone={correct / qs.length >= 0.8 ? 'ok' : 'info'} className="mb-4">Đúng {correct}/{qs.length}. Câu sai đã vào Sổ lỗi sai.{diagnostic && ' '}{diagnostic && <button className="underline" onClick={() => navigate('/diagnostic')}>Quay lại bài kiểm tra đầu vào</button>}</Notice>}
      <ol className="space-y-4">
        {qs.map(({ q, e }) => {
          const r = res?.[q.id];
          return (
            <li key={q.id} className={cx('card p-4', r && (r.correct ? 'border-emerald-300 dark:border-emerald-900' : 'border-rose-300 dark:border-rose-900'))}>
              {!point && <p className="mb-1 text-xs text-slate-500">{e.point.titleVi}</p>}
              {e.it.context && <p className="mb-1 text-xs italic text-slate-500">{e.it.context}</p>}
              <p className="whitespace-pre-line font-medium">{q.number}. {q.prompt}{e.it.hint && !q.prompt.includes('(') && <span className="ml-1 text-sm font-normal text-slate-500">({e.it.hint})</span>}</p>
              {q.format === 'text' ? (
                <input className="input mt-2 max-w-sm" value={ans[q.id] ?? ''} disabled={!!res} onChange={(ev) => setAns({ ...ans, [q.id]: ev.target.value })} aria-label={`Đáp án câu ${q.number}`} autoCapitalize="off" spellCheck={false} />
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {q.options!.map((o) => (
                    <button key={o.key} disabled={!!res} onClick={() => setAns({ ...ans, [q.id]: o.key })}
                      className={cx('rounded-lg border px-3 py-1.5 text-sm', r ? (q.accepted.includes(o.key) ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' : ans[q.id] === o.key ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-800') : ans[q.id] === o.key ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60')}>
                      {o.text}
                    </button>
                  ))}
                </div>
              )}
              {r && (
                <div className="mt-3 space-y-1 rounded bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                  <p>{r.correct ? <b className="text-emerald-700 dark:text-emerald-300">Đúng.</b> : <b className="text-rose-700 dark:text-rose-300">Sai.</b>} Đáp án: <b>{q.format === 'text' ? q.accepted.join(' / ') : q.options!.find((o) => o.key === q.accepted[0])?.text}</b></p>
                  {!r.correct && q.format === 'text' && r.diagnoses.filter((x) => x !== 'wrong').map((x) => <p key={x} className="text-rose-700 dark:text-rose-300">• {DIAGNOSIS_VI[x]}</p>)}
                  <p className="text-slate-700 dark:text-slate-300"><b>Quy tắc:</b> {e.point.ruleVi}</p>
                  <p className="text-slate-600 dark:text-slate-400">{e.it.why}{e.it.tip ? ` ${e.it.tip}` : ''}</p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-6 flex gap-2">
        {!res ? <button className="btn btn-primary" onClick={submit} disabled={!Object.keys(ans).length}><Send className="h-4 w-4" />Chấm điểm</button>
          : <><button className="btn btn-outline" onClick={() => { setAns({}); setRes(null); }}>Làm lại</button><button className="btn btn-primary" onClick={() => navigate(back)}>Xong</button></>}
      </div>
    </FocusShell>
  );
}
