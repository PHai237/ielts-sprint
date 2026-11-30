import { ChevronRight, Lightbulb, Mic } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { Recorder, recorderSupported } from '../components/Recorder';
import { TimerChip } from '../components/TimerChip';
import { Badge, Collapsible, Empty, ErrorBox, Loading, Notice, PageHeader, Tabs, cx } from '../components/ui';
import { isValidBand } from '../lib/bands';
import { useData } from '../lib/data';
import { Link, navigate, useRoute } from '../lib/router';
import type { SpeakingSet } from '../lib/schema';
import { setState } from '../lib/store';
import { uid } from '../lib/storage';
import { saveMockPart } from './mockStore';

/** Original guidance (CC0). */
const EXPAND = [
  { k: 'A – Answer', v: 'Trả lời thẳng câu hỏi trong 1 câu. “Yes, I do. I play badminton most weekends.”' },
  { k: 'R – Reason', v: 'Thêm lý do: because / the main reason is … “because it helps me relax after work.”' },
  { k: 'E – Example', v: 'Thêm ví dụ hoặc chi tiết cá nhân: “For example, last Sunday I played for two hours with my colleagues.”' },
  { k: 'Part 2', v: 'Nói theo 4 gạch đầu dòng, mỗi ý ~25–30 giây. Dùng thì quá khứ nếu kể chuyện đã xảy ra.' },
  { k: 'Part 3', v: 'Nêu ý kiến → giải thích → so sánh (in the past / nowadays) hoặc nói về hai phía (some people… while others…).' },
  { k: 'Khi bí ý', v: '“That’s an interesting question. I’ve never really thought about it, but I guess…” — được dùng 1–2 lần, không lạm dụng.' },
];
const SELF = [
  ['Fluency & Coherence', ['Nói liên tục, ít ngập ngừng dài', 'Câu trả lời có lý do / ví dụ', 'Dùng từ nối: because, so, but, actually']],
  ['Lexical Resource', ['Dùng từ đúng chủ đề', 'Không lặp một từ quá nhiều', 'Biết diễn đạt lại khi quên từ']],
  ['Grammar', ['Đúng thì (quá khứ khi kể chuyện)', 'Có câu ghép/câu phức', 'Chủ–vị và số nhiều đúng']],
  ['Pronunciation', ['Phát âm rõ âm cuối (-s, -ed, -t)', 'Nhấn trọng âm từ đúng', 'Người nghe hiểu được không cần đoán']],
] as const;

export function SpeakingList() {
  const d = useData('speaking');
  const [topic, setTopic] = useState('all');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const topics = [...new Set(d.data.map((s) => s.topic))].sort();
  const list = d.data.filter((s) => topic === 'all' || s.topic === topic);
  return (
    <div>
      <PageHeader title="Speaking" subtitle="Bộ câu hỏi liên kết Part 1 → Part 2 → Part 3. Ghi âm, nghe lại, so với câu trả lời mẫu band 5–6 và tự đánh giá." />
      <Notice className="mb-4">Website <b>không chấm phát âm hay band Speaking</b> (không có cơ sở đáng tin cậy khi chạy offline). Bản ghi chỉ nằm trong trình duyệt của bạn, không được tải lên đâu cả; tải lại trang sẽ xoá bản ghi — bấm nút tải về nếu muốn giữ.</Notice>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="text-sm">Chủ đề <select className="input ml-1 inline-block w-auto py-1" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="all">Tất cả ({d.data.length})</option>{topics.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((s) => (
          <Link key={s.id} to={`/speaking/${s.id}`} className="card block p-4 hover:border-indigo-300 dark:hover:border-indigo-700">
            <div className="mb-1 flex items-center justify-between gap-2"><h3 className="font-medium">{s.title}</h3><Badge>{s.topic}</Badge></div>
            <p className="text-sm text-slate-600 dark:text-slate-400">Part 2: {s.part2.topic}</p>
            <p className="mt-1 text-xs text-slate-500">Part 1: {s.part1.map((p) => p.topic).join(', ')} · {s.part1.reduce((n, p) => n + p.items.length, 0) + 1 + s.part3.reduce((n, p) => n + p.questions.length, 0)} câu hỏi</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SpeakingSetPage({ id }: { id: string }) {
  const d = useData('speaking');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const set = d.data.find((s) => s.id === id);
  if (!set) return <Empty title="Không tìm thấy bộ câu hỏi" />;
  return <SpeakingPractice set={set} />;
}

function markDone(set: SpeakingSet, mode: 'practice' | 'diagnostic' | 'mock') {
  setState((s) => ({ ...s, attempts: [...s.attempts, { id: uid(), skill: 'speaking', refId: set.id, title: set.title, mode, at: Date.now(), correct: 0, total: 0, byType: {} }] }));
}

function SpeakingPractice({ set }: { set: SpeakingSet }) {
  const { query } = useRoute();
  const diagnostic = query.get('mode') === 'diagnostic';
  const [part, setPart] = useState<'1' | '2' | '3'>((query.get('part') as '1' | '2' | '3') ?? '1');
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);
  const back = diagnostic ? '/diagnostic' : '/speaking';
  return (
    <FocusShell title={`Speaking: ${set.title}`} back={back}>
      {!recorderSupported() && <Notice tone="warn" className="mb-4">Trình duyệt không hỗ trợ ghi âm. Bạn vẫn có thể luyện nói to theo câu hỏi và câu mẫu.</Notice>}
      {!diagnostic && <Tabs className="mb-4" value={part} onChange={setPart} items={[{ value: '1', label: 'Part 1' }, { value: '2', label: 'Part 2 · Cue card' }, { value: '3', label: 'Part 3' }]} />}
      {diagnostic && <Notice className="mb-4">Bài kiểm tra đầu vào: trả lời 4–5 câu Part 1, mỗi câu khoảng 20–30 giây, rồi tự đánh giá ở cuối trang.</Notice>}
      <Collapsible title={<span className="inline-flex items-center gap-1"><Lightbulb className="h-4 w-4" />Cách mở rộng câu trả lời (A-R-E)</span>}>
        <ul className="space-y-1">{EXPAND.map((e) => <li key={e.k}><b>{e.k}:</b> {e.v}</li>)}</ul>
      </Collapsible>
      <div className="mt-5">
        {part === '1' && <Part1 set={set} limit={diagnostic ? 5 : undefined} />}
        {part === '2' && <Part2 set={set} />}
        {part === '3' && <Part3 set={set} />}
      </div>
      <div className="card mt-8 p-4">
        <h3 className="mb-1 font-semibold">Tự đánh giá sau khi nghe lại bản ghi</h3>
        <p className="mb-3 text-xs text-slate-500">Checklist dùng để tự soát — không quy đổi ra band. Muốn có band ước lượng, hãy gửi bản ghi cho giáo viên hoặc người chấm.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SELF.map(([c, items]) => (
            <div key={c}><p className="mb-1 text-sm font-medium">{c}</p>
              {items.map((i) => <label key={i} className="flex items-start gap-2 py-0.5 text-sm"><input type="checkbox" className="mt-1 accent-indigo-600" checked={!!checks[i]} onChange={() => setChecks({ ...checks, [i]: !checks[i] })} />{i}</label>)}
            </div>
          ))}
        </div>
        <button className="btn btn-primary mt-4" disabled={saved} onClick={() => { markDone(set, diagnostic ? 'diagnostic' : 'practice'); setSaved(true); if (diagnostic) navigate('/diagnostic'); }}>{saved ? 'Đã ghi nhận buổi luyện' : 'Hoàn thành buổi luyện'}</button>
      </div>
    </FocusShell>
  );
}

function Part1({ set, limit }: { set: SpeakingSet; limit?: number | undefined }) {
  const items = set.part1.flatMap((c) => c.items.map((it, i) => ({ ...it, topic: c.topic, key: `${set.id}-p1-${c.topic}-${i}` }))).slice(0, limit ?? 99);
  return (
    <ol className="space-y-4">
      {items.map((it, i) => (
        <li key={it.key} className="card p-4">
          <p className="text-xs font-medium uppercase text-slate-500">Part 1 · {it.topic} · câu {i + 1}</p>
          <p className="mt-1 text-[16px] font-medium text-slate-900 dark:text-white">{it.q}</p>
          <Recorder id={it.key} maxSec={45} />
          {(it.shape || it.extend || it.error) && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-indigo-700 dark:text-indigo-300">Gợi ý & câu mẫu</summary>
              <div className="mt-2 space-y-1 rounded bg-slate-50 p-3 dark:bg-slate-800/60">
                {it.shape && <p><b>Cách trả lời:</b> {it.shape}</p>}
                {it.extend && <p><b>Câu mẫu mở rộng:</b> <i>{it.extend}</i></p>}
                {it.error && <p><b>Lỗi hay gặp:</b> <span className="text-rose-700 line-through dark:text-rose-300">{it.error.wrong}</span> → <span className="text-emerald-700 dark:text-emerald-300">{it.error.right}</span> <span className="text-slate-500">({it.error.why})</span></p>}
              </div>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}

function Part2({ set }: { set: SpeakingSet }) {
  const p = set.part2;
  const [phase, setPhase] = useState<'idle' | 'prep' | 'talk' | 'done'>('idle');
  const [left, setLeft] = useState(60);
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (phase !== 'prep') return;
    const end = Date.now() + 60_000;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { clearInterval(t); setPhase('talk'); }
    }, 250);
    return () => clearInterval(t);
  }, [phase]);
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <p className="text-xs font-medium uppercase text-slate-500">Cue card</p>
        <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{p.topic}</p>
        <p className="mt-2 text-sm">You should say:</p>
        <ul className="ml-5 list-disc text-[15px]">{p.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {phase === 'idle' && <button className="btn btn-primary" onClick={() => { setLeft(60); setPhase('prep'); }}><Mic className="h-4 w-4" />Bắt đầu: 1 phút chuẩn bị</button>}
          {phase === 'prep' && <><TimerChip seconds={left} mode="down" label="Thời gian chuẩn bị" /><span className="text-sm">Ghi chú nhanh các ý chính…</span><button className="btn btn-outline" onClick={() => setPhase('talk')}>Nói ngay<ChevronRight className="h-4 w-4" /></button></>}
          {phase !== 'idle' && phase !== 'prep' && <span className="text-sm font-medium">Nói tối đa 2 phút — ghi âm tự dừng ở 2:00.</span>}
        </div>
        {phase !== 'idle' && <textarea className="input mt-3 h-24" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi chú (từ khoá, không viết câu hoàn chỉnh)" aria-label="Ghi chú chuẩn bị" />}
        {(phase === 'talk' || phase === 'done') && <Recorder id={`${set.id}-p2`} maxSec={120} autoStart={phase === 'talk'} onDone={() => setPhase('done')} />}
        {p.followUps.length > 0 && phase === 'done' && <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Câu hỏi thêm của giám khảo: {p.followUps.join(' / ')}</p>}
      </div>
      {p.trap && <Notice>Bẫy hay gặp (tiếng Anh, từ nguồn): {p.trap}</Notice>}
      {p.notes.length > 0 && <Collapsible title="Ví dụ ghi chú 1 phút"><ul className="list-disc pl-5">{p.notes.map((n) => <li key={n}>{n}</li>)}</ul></Collapsible>}
      {p.models.map((m) => (
        <Collapsible key={m.bandTarget} title={`Câu trả lời mẫu · mức band ~${m.bandTarget}${m.label ? ` — ${m.label}` : ''}`}>
          <p className="whitespace-pre-line leading-6">{m.text}</p>
          {m.limits.length > 0 && <div className="mt-2 text-xs text-slate-500"><b>Điểm còn hạn chế:</b><ul className="list-disc pl-5">{m.limits.map((l) => <li key={l}>{l}</li>)}</ul></div>}
        </Collapsible>
      ))}
    </div>
  );
}

function Part3({ set }: { set: SpeakingSet }) {
  return (
    <div className="space-y-6">
      {set.part3.map((th) => (
        <div key={th.title}>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{th.title}</h3>
          <ol className="space-y-3">
            {th.questions.map((q, i) => (
              <li key={q} className="card p-4"><p className="text-[16px] font-medium">{q}</p><Recorder id={`${set.id}-p3-${th.title}-${i}`} maxSec={90} /></li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ mock speaking: one question at a time */
export function MockSpeakingPage() {
  const d = useData('speaking');
  const { query } = useRoute();
  const mockId = query.get('mock') ?? '';
  const [setId] = useState(() => query.get('set'));
  const [step, setStep] = useState(0);
  const [band, setBand] = useState('');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  // deterministic pick per mock so re-renders and refreshes show the same set
  const hash = [...mockId].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const set = d.data.find((s) => s.id === setId) ?? d.data[hash % d.data.length]!;
  const p1 = set.part1.flatMap((c) => c.items.map((x) => x.q)).slice(0, 8);
  const p3 = set.part3.flatMap((t) => t.questions).slice(0, 5);
  const steps = [...p1.map((q) => ({ part: 1, q, max: 40 })), { part: 2, q: set.part2.topic, max: 120 }, ...p3.map((q) => ({ part: 3, q, max: 75 }))];
  const cur = steps[step];
  const b = Number(band);
  return (
    <FocusShell title="Thi thử Speaking (11–14 phút)" back="/mock">
      {cur ? (
        <div className="card mx-auto max-w-2xl p-6">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500"><span>Part {cur.part}</span><span>Câu {step + 1}/{steps.length}</span></div>
          {cur.part === 2 ? <MockCue set={set} /> : <p className="text-xl font-medium">{cur.q}</p>}
          {cur.part !== 2 && <Recorder key={step} id={`mock-${mockId}-${step}`} maxSec={cur.max} />}
          <button className="btn btn-primary mt-6" onClick={() => setStep(step + 1)}>Câu tiếp theo<ChevronRight className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="card mx-auto max-w-2xl p-6">
          <h2 className="text-lg font-semibold">Hoàn thành phần Speaking</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Website không tự chấm Speaking. Nghe lại các bản ghi (có nút tải về ở mỗi câu khi quay lại), nhờ giáo viên/bạn học hoặc công cụ chấm có nghe audio đánh giá, rồi nhập band ước lượng.</p>
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="text-sm">Band Speaking<input className="input mt-1 w-32" inputMode="decimal" placeholder="vd 5.5" value={band} onChange={(e) => setBand(e.target.value.replace(',', '.'))} /></label>
            <button className="btn btn-primary" disabled={!(band !== '' && isValidBand(b))} onClick={() => { saveMockPart(mockId, 'speaking', { band: b, note: 'nhập từ đánh giá bên ngoài' }); markDone(set, 'mock'); navigate('/mock'); }}>Lưu band</button>
            <button className="btn btn-outline" onClick={() => { markDone(set, 'mock'); navigate('/mock'); }}>Để sau</button>
          </div>
          <button className="btn btn-ghost mt-3" onClick={() => setStep(0)}>Xem lại từ đầu</button>
        </div>
      )}
    </FocusShell>
  );
}

function MockCue({ set }: { set: SpeakingSet }) {
  const [phase, setPhase] = useState<'prep' | 'talk'>('prep');
  const [left, setLeft] = useState(60);
  useEffect(() => {
    if (phase !== 'prep') return;
    const end = Date.now() + 60_000;
    const t = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s) { clearInterval(t); setPhase('talk'); } }, 250);
    return () => clearInterval(t);
  }, [phase]);
  return (
    <div>
      <p className="text-lg font-semibold">{set.part2.topic}</p>
      <ul className="ml-5 mt-2 list-disc">{set.part2.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
      <div className={cx('mt-4')}>{phase === 'prep' ? <div className="flex items-center gap-2"><TimerChip seconds={left} mode="down" label="Chuẩn bị" /><button className="btn btn-outline" onClick={() => setPhase('talk')}>Nói ngay</button></div> : <Recorder id={`mock-p2-${set.id}`} maxSec={120} autoStart />}</div>
    </div>
  );
}
