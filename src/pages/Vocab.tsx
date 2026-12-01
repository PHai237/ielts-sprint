import { Check, RotateCcw, Shuffle, Volume2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Empty, ErrorBox, Loading, Notice, PageHeader, Progress, Tabs, cx } from '../components/ui';
import { useData } from '../lib/data';
import { recordAttempt } from '../lib/progress';
import type { VocabEntry } from '../lib/schema';
import { gradeAnswer } from '../lib/scoring';
import { speak, speechSupported } from '../lib/speech';
import { setState, useAppState } from '../lib/store';

const DAY = 86_400_000;
/** Leitner boxes: 1 → review now, 2 → +10 min, 3 → +1 day, 4 → +3 days (known). */
const INTERVAL = [0, 0, 10 * 60_000, DAY, 3 * DAY];

function shuffle<T>(xs: T[], seed = Date.now()): T[] {
  const a = [...xs];
  let s = seed % 2147483647 || 1;
  for (let i = a.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

export function VocabPage() {
  const d = useData('vocab');
  const st = useAppState();
  const [topic, setTopic] = useState('all');
  const [mode, setMode] = useState<'cards' | 'list' | 'quiz'>('cards');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const topics = [...new Set(d.data.map((v) => v.topic))];
  const list = d.data.filter((v) => topic === 'all' || v.topic === topic);
  const known = list.filter((v) => (st.vocab[v.id]?.box ?? 0) >= 4).length;
  return (
    <div>
      <PageHeader title="Từ vựng" subtitle={`${d.data.length} từ & cụm từ thường gặp (mức A2–B2, hợp mục tiêu VSTEP B1), nghĩa tiếng Việt, ví dụ, collocation.`} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={mode} onChange={setMode} items={[{ value: 'cards', label: 'Flashcard' }, { value: 'quiz', label: 'Trắc nghiệm' }, { value: 'list', label: 'Danh sách' }]} />
        <select className="input w-auto py-1.5" value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Chủ đề"><option value="all">Tất cả chủ đề</option>{topics.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        <span className="text-sm text-slate-500">Đã thuộc {known}/{list.length}</span>
      </div>
      <Progress value={(known / Math.max(1, list.length)) * 100} className="mb-5" label="Tiến độ từ vựng" />
      {!speechSupported() && <Notice tone="warn" className="mb-4">Trình duyệt không hỗ trợ phát âm (Speech Synthesis).</Notice>}
      {mode === 'cards' && <Flashcards key={topic} list={list} />}
      {mode === 'quiz' && <Quiz key={topic} list={list} all={d.data} />}
      {mode === 'list' && <WordList list={list} />}
    </div>
  );
}

function SpeakBtn({ text }: { text: string }) {
  if (!speechSupported()) return null;
  return <button className="btn btn-ghost px-2" onClick={(e) => { e.stopPropagation(); speak(text); }} aria-label={`Phát âm ${text}`} title="Phát âm (giọng đọc máy)"><Volume2 className="h-4 w-4" /></button>;
}

function Flashcards({ list }: { list: VocabEntry[] }) {
  const st = useAppState();
  const now = Date.now();
  const queue = useMemo(() => {
    const due = list.filter((v) => (st.vocab[v.id]?.due ?? 0) <= now && (st.vocab[v.id]?.box ?? 0) < 4);
    return due.length ? due : list.filter((v) => (st.vocab[v.id]?.box ?? 0) < 4);
    // re-evaluate only when the list changes so the card does not jump while answering
     
  }, [list]);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const v = queue[i % Math.max(1, queue.length)];
  if (!v) return <Empty title="Bạn đã thuộc hết từ trong chủ đề này">Chuyển sang Trắc nghiệm để kiểm tra lại.</Empty>;
  const grade = (knew: boolean) => {
    setState((s) => {
      const box = knew ? Math.min(4, (s.vocab[v.id]?.box ?? 0) + 1) : 1;
      return { ...s, vocab: { ...s.vocab, [v.id]: { box, due: Date.now() + INTERVAL[box]! } } };
    });
    setFlip(false);
    setI(i + 1);
  };
  return (
    <div className="mx-auto max-w-xl">
      <p className="mb-2 text-center text-xs text-slate-500">Thẻ {(i % queue.length) + 1}/{queue.length} · bấm thẻ để lật</p>
      <div role="button" tabIndex={0} onClick={() => setFlip(!flip)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlip(!flip); } }}
        className="card flex min-h-64 cursor-pointer flex-col justify-center p-6 text-center">
        {!flip ? (
          <>
            <div className="flex items-center justify-center gap-1"><span className="text-3xl font-semibold text-slate-900 dark:text-white">{v.word}</span><SpeakBtn text={v.word} /></div>
            <p className="mt-1 text-sm text-slate-500">{v.pos}{v.ipa ? ` · /${v.ipa}/` : ''}</p>
            <p className="mt-4 text-sm italic text-slate-600 dark:text-slate-400">{v.examples[0]}</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-semibold text-indigo-700 dark:text-indigo-300">{v.vi}</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{v.definition}</p>
            <p className="mt-3 text-sm"><b>Collocation:</b> {v.collocations.slice(0, 3).join(' · ')}</p>
            <p className="mt-2 text-sm italic">{v.examples[1] ?? v.examples[0]}</p>
          </>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button className="btn btn-outline" onClick={() => grade(false)}><X className="h-4 w-4" />Chưa nhớ</button>
        <button className="btn btn-primary" onClick={() => grade(true)}><Check className="h-4 w-4" />Đã nhớ</button>
      </div>
    </div>
  );
}

interface QuizQ { id: string; v: VocabEntry; reverse: boolean; options: string[]; answer: string }
function makeQuiz(list: VocabEntry[], all: VocabEntry[], n = 10): QuizQ[] {
  const seed = Date.now();
  return shuffle(list, seed).slice(0, n).map((v, k) => {
    const reverse = k % 2 === 1;
    const pool = shuffle(all.filter((x) => x.id !== v.id && (x.topic === v.topic || all.length < 20)), seed + k).slice(0, 3);
    const answer = reverse ? v.word : v.vi;
    const options = shuffle([answer, ...pool.map((x) => (reverse ? x.word : x.vi))], seed + 7 * k);
    return { id: `vocab-${v.id}-${reverse ? 'en' : 'vi'}`, v, reverse, options, answer };
  });
}

function Quiz({ list, all }: { list: VocabEntry[]; all: VocabEntry[] }) {
  const [qs, setQs] = useState(() => makeQuiz(list, all));
  const [ans, setAns] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  if (!qs.length) return <Empty title="Không có từ để kiểm tra" />;
  const submit = () => {
    const items = qs.map((q) => {
      const keys = q.options.map((_, i) => String.fromCharCode(65 + i));
      const correctKey = keys[q.options.indexOf(q.answer)]!;
      const question = { id: q.id, qtype: q.reverse ? 'vocab_reverse' : 'vocab_meaning', prompt: q.reverse ? `Từ tiếng Anh nghĩa là “${q.v.vi}”` : `Nghĩa của “${q.v.word}”`, accepted: [correctKey], format: 'choice' as const, options: q.options.map((o, i) => ({ key: keys[i]!, text: o })), explanation: `${q.v.word} = ${q.v.vi}. Ví dụ: ${q.v.examples[0]}` };
      return { q: question, result: gradeAnswer(question, ans[q.id]) };
    });
    setState((s) => recordAttempt(s, { skill: 'vocab', refId: 'vocab-quiz', title: 'Trắc nghiệm từ vựng', mode: 'practice' }, items));
    setDone(true);
  };
  const score = qs.filter((q) => ans[q.id] && q.options[ans[q.id]!.charCodeAt(0) - 65] === q.answer).length;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {qs.map((q, n) => {
        const picked = ans[q.id];
        return (
          <div key={q.id} className="card p-4">
            <p className="mb-2 font-medium">{n + 1}. {q.reverse ? <>Từ nào nghĩa là “<b>{q.v.vi}</b>”?</> : <>“<b>{q.v.word}</b>” nghĩa là gì?</>} {!q.reverse && <SpeakBtn text={q.v.word} />}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => {
                const key = String.fromCharCode(65 + i);
                const isRight = o === q.answer;
                return (
                  <button key={o} disabled={done} onClick={() => setAns({ ...ans, [q.id]: key })}
                    className={cx('rounded-lg border px-3 py-2 text-left text-sm', done ? (isRight ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' : picked === key ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-800') : picked === key ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60')}>
                    {o}
                  </button>
                );
              })}
            </div>
            {done && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400"><b>{q.v.word}</b> — {q.v.vi}. <i>{q.v.examples[0]}</i></p>}
          </div>
        );
      })}
      <div className="flex items-center gap-3">
        {!done ? <button className="btn btn-primary" onClick={submit} disabled={Object.keys(ans).length === 0}>Chấm điểm</button>
          : <><Badge tone={score >= 8 ? 'green' : 'amber'}>{score}/{qs.length} đúng</Badge><button className="btn btn-outline" onClick={() => { setQs(makeQuiz(list, all)); setAns({}); setDone(false); }}><Shuffle className="h-4 w-4" />Làm bộ mới</button></>}
      </div>
      {done && <p className="text-sm text-slate-500">Câu sai đã được lưu vào Sổ lỗi sai.</p>}
    </div>
  );
}

function WordList({ list }: { list: VocabEntry[] }) {
  const st = useAppState();
  return (
    <div className="card divide-y divide-slate-200 dark:divide-slate-800">
      {list.map((v) => (
        <div key={v.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 p-3">
          <div className="w-48 shrink-0"><div className="flex items-center"><b>{v.word}</b><SpeakBtn text={v.word} /></div><div className="text-xs text-slate-500">{v.pos}{v.ipa ? ` · /${v.ipa}/` : ''} · {v.cefr}</div></div>
          <div className="min-w-0 flex-1 text-sm"><p className="font-medium text-indigo-700 dark:text-indigo-300">{v.vi}</p><p className="italic text-slate-600 dark:text-slate-400">{v.examples[0]}</p><p className="text-xs text-slate-500">{v.collocations.slice(0, 3).join(' · ')}</p></div>
          {(st.vocab[v.id]?.box ?? 0) >= 4 && <Badge tone="green">Đã thuộc</Badge>}
        </div>
      ))}
      <div className="p-3 text-right"><button className="btn btn-ghost text-xs" onClick={() => setState((s) => ({ ...s, vocab: {} }))}><RotateCcw className="h-3.5 w-3.5" />Đặt lại tiến độ flashcard</button></div>
      <p className="p-3 text-xs text-slate-500">Từ, định nghĩa, phiên âm IPA, ví dụ và collocation: BandReady (CC0). Nghĩa tiếng Việt: viết cho dự án này. IPA lấy nguyên từ nguồn, chưa được kiểm tra độc lập.</p>
    </div>
  );
}
