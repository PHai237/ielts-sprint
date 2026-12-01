import { ChevronRight, Lightbulb, Mic } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { Recorder, recorderSupported } from '../components/Recorder';
import { TimerChip } from '../components/TimerChip';
import { Badge, Collapsible, Empty, ErrorBox, Loading, Notice, PageHeader, Tabs, cx } from '../components/ui';
import { useData } from '../lib/data';
import { Link, navigate, useRoute } from '../lib/router';
import type { VstepSpeakingSet } from '../lib/schema';
import { setState } from '../lib/store';
import { uid } from '../lib/storage';
import { isValidScore } from '../lib/vstep';
import { saveMockPart } from './mockStore';

/** Original guidance (CC0) for VSTEP.3-5 Speaking. The 3/4/5-minute split is a practice suggestion, not an official rule. */
const EXPAND = [
  { k: 'Part 1 (khoảng 3 phút)', v: 'Trả lời thẳng câu hỏi trong 1 câu, thêm 1 lý do hoặc ví dụ. Mỗi câu khoảng 20–30 giây. “Yes, I do. I play badminton most weekends because it helps me relax.”' },
  { k: 'Part 2 (khoảng 4 phút, gồm ~1 phút chuẩn bị)', v: 'Có một tình huống và 3 giải pháp. Chọn giải pháp tốt nhất, nêu 2 lý do, rồi giải thích vì sao hai giải pháp còn lại kém phù hợp hơn.' },
  { k: 'Part 3 (khoảng 5 phút, gồm ~1 phút chuẩn bị)', v: 'Nói về một chủ đề, dùng các ý gợi ý hoặc ý riêng của bạn; sau đó trả lời câu hỏi thêm (follow-up). Mở rộng mỗi ý bằng lý do + ví dụ.' },
  { k: 'Khi bí ý', v: '“That’s an interesting question. Let me think… I think …” — dùng 1–2 lần. Có thể xin nhắc lại: “Could you repeat the question, please?”' },
];
const PART2_FRAME = [
  ['Mở đầu', 'In my opinion, the best option is … / I think … is the best choice because …'],
  ['Lý do 1', 'First of all, … / The main reason is that …'],
  ['Lý do 2', 'Second, … / In addition, …'],
  ['Phản biện hai lựa chọn còn lại', 'I think … is not as good because … / … is a good idea, but … '],
  ['Kết luận', 'So, I believe … is the best solution. / In conclusion, …'],
];
const SELF = [
  ['Trôi chảy & mạch lạc', ['Nói liên tục, ít ngập ngừng dài', 'Câu trả lời có lý do / ví dụ', 'Dùng từ nối: because, so, but, also']],
  ['Từ vựng', ['Dùng từ đúng chủ đề', 'Không lặp một từ quá nhiều', 'Biết diễn đạt lại khi quên từ']],
  ['Ngữ pháp', ['Đúng thì (quá khứ khi kể chuyện)', 'Có câu ghép/câu phức đơn giản', 'Chủ–vị và số nhiều đúng']],
  ['Phát âm', ['Phát âm rõ âm cuối (-s, -ed, -t)', 'Nhấn trọng âm từ đúng', 'Người nghe hiểu được không cần đoán']],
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
      <PageHeader title="Speaking" subtitle="VSTEP.3-5 Speaking: 12 phút, 3 phần — Part 1 tương tác xã hội, Part 2 thảo luận giải pháp, Part 3 phát triển chủ đề." />
      <Notice className="mb-4">Website <b>không chấm phát âm hay điểm Speaking</b> (không có cơ sở đáng tin cậy khi chạy offline). Bản ghi chỉ nằm trong trình duyệt của bạn, không được tải lên đâu cả; tải lại trang sẽ xoá bản ghi — bấm nút tải về nếu muốn giữ. Thời gian 3/4/5 phút cho ba phần chỉ là gợi ý luyện tập; hãy đối chiếu hướng dẫn của đơn vị tổ chức thi.</Notice>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="text-sm">Chủ đề <select className="input ml-1 inline-block w-auto py-1" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="all">Tất cả ({d.data.length})</option>{topics.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((s) => (
          <Link key={s.id} to={`/speaking/${s.id}`} className="card block p-4 hover:border-indigo-300 dark:hover:border-indigo-700">
            <div className="mb-1 flex items-center justify-between gap-2"><h3 className="font-medium">{s.title}</h3><Badge>{s.topic}</Badge></div>
            <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">Part 2: {s.part2.situation}</p>
            <p className="mt-1 text-xs text-slate-500">Part 1: {s.part1.map((p) => p.topic).join(', ')} · Part 3: {s.part3.topic}</p>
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

function markDone(set: VstepSpeakingSet, mode: 'practice' | 'diagnostic' | 'mock') {
  setState((s) => ({ ...s, attempts: [...s.attempts, { id: uid(), skill: 'speaking', refId: set.id, title: set.title, mode, at: Date.now(), correct: 0, total: 0, byType: {} }] }));
}

function SpeakingPractice({ set }: { set: VstepSpeakingSet }) {
  const { query } = useRoute();
  const diagnostic = query.get('mode') === 'diagnostic';
  const [part, setPart] = useState<'1' | '2' | '3'>((query.get('part') as '1' | '2' | '3') ?? '1');
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);
  const back = diagnostic ? '/diagnostic' : '/speaking';
  return (
    <FocusShell title={`Speaking: ${set.title}`} back={back}>
      {!recorderSupported() && <Notice tone="warn" className="mb-4">Trình duyệt không hỗ trợ ghi âm. Bạn vẫn có thể luyện nói to theo câu hỏi và câu mẫu.</Notice>}
      {!diagnostic && <Tabs className="mb-4" value={part} onChange={setPart} items={[{ value: '1', label: 'Part 1 · Social interaction' }, { value: '2', label: 'Part 2 · Chọn giải pháp' }, { value: '3', label: 'Part 3 · Topic' }]} />}
      {diagnostic && <Notice className="mb-4">Bài kiểm tra đầu vào: trả lời các câu Part 1, mỗi câu khoảng 20–30 giây, rồi tự đánh giá ở cuối trang.</Notice>}
      <Collapsible title={<span className="inline-flex items-center gap-1"><Lightbulb className="h-4 w-4" />Cách làm từng phần</span>}>
        <ul className="space-y-1">{EXPAND.map((e) => <li key={e.k}><b>{e.k}:</b> {e.v}</li>)}</ul>
      </Collapsible>
      <div className="mt-5">
        {part === '1' && <Part1 set={set} />}
        {part === '2' && <Part2 set={set} />}
        {part === '3' && <Part3 set={set} />}
      </div>
      <div className="card mt-8 p-4">
        <h3 className="mb-1 font-semibold">Tự đánh giá sau khi nghe lại bản ghi</h3>
        <p className="mb-3 text-xs text-slate-500">Checklist dùng để tự soát — không quy đổi ra điểm. Muốn có điểm ước lượng, hãy gửi bản ghi cho giáo viên hoặc người chấm.</p>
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

function Part1({ set }: { set: VstepSpeakingSet }) {
  const items = set.part1.flatMap((c) => c.items.map((it, i) => ({ ...it, topic: c.topic, key: `${set.id}-p1-${c.topic}-${i}` })));
  return (
    <ol className="space-y-4">
      {items.map((it, i) => (
        <li key={it.key} className="card p-4">
          <p className="text-xs font-medium uppercase text-slate-500">Part 1 · {it.topic} · câu {i + 1}/{items.length}</p>
          <p className="mt-1 text-[16px] font-medium text-slate-900 dark:text-white">{it.q}</p>
          <Recorder id={it.key} maxSec={45} />
          {(it.hintVi || it.sample) && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-indigo-700 dark:text-indigo-300">Gợi ý</summary>
              <div className="mt-2 space-y-1 rounded bg-slate-50 p-3 dark:bg-slate-800/60">
                {it.hintVi && <p><b>Cách trả lời:</b> {it.hintVi} Công thức: trả lời thẳng + lý do + ví dụ.</p>}
                {it.sample && <p><b>Câu mẫu:</b> <i>{it.sample}</i></p>}
              </div>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}

function PrepTimer({ seconds, running, onDone }: { seconds: number; running: boolean; onDone: () => void }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!running) return;
    const end = Date.now() + seconds * 1000;
    setLeft(seconds);
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { clearInterval(t); onDone(); }
    }, 250);
    return () => clearInterval(t);

  }, [running, seconds]);
  return <TimerChip seconds={left} mode="down" label="Thời gian chuẩn bị" />;
}

function OptionCards({ set }: { set: VstepSpeakingSet }) {
  return (
    <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {set.part2.options.map((o) => (
        <li key={o.key} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
          <p className="font-semibold"><span className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded bg-indigo-600 text-xs text-white">{o.key}</span>{o.text}</p>
          <details className="mt-2"><summary className="cursor-pointer text-xs text-indigo-700 dark:text-indigo-300">Ưu / nhược điểm (tiếng Việt)</summary><p className="mt-1"><b>Ưu:</b> {o.prosVi}</p><p><b>Nhược:</b> {o.consVi}</p></details>
        </li>
      ))}
    </ul>
  );
}

function Part2({ set }: { set: VstepSpeakingSet }) {
  const p = set.part2;
  const [phase, setPhase] = useState<'idle' | 'prep' | 'talk' | 'done'>('idle');
  const [notes, setNotes] = useState('');
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <p className="text-xs font-medium uppercase text-slate-500">Part 2 · Solution discussion · khoảng 4 phút (gồm ~1 phút chuẩn bị)</p>
        <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{p.situation}</p>
        <OptionCards set={set} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {phase === 'idle' && <button className="btn btn-primary" onClick={() => setPhase('prep')}><Mic className="h-4 w-4" />Bắt đầu: 1 phút chuẩn bị</button>}
          {phase === 'prep' && <><PrepTimer seconds={60} running onDone={() => setPhase('talk')} /><span className="text-sm">Chọn một giải pháp, nghĩ 2 lý do và vì sao hai cái kia kém hơn…</span><button className="btn btn-outline" onClick={() => setPhase('talk')}>Nói ngay<ChevronRight className="h-4 w-4" /></button></>}
          {(phase === 'talk' || phase === 'done') && <span className="text-sm font-medium">Nói khoảng 2–3 phút — ghi âm tự dừng ở 3:00.</span>}
        </div>
        {phase !== 'idle' && <textarea className="input mt-3 h-24" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi chú (từ khoá, không viết câu hoàn chỉnh)" aria-label="Ghi chú chuẩn bị" />}
        {(phase === 'talk' || phase === 'done') && <Recorder id={`${set.id}-p2`} maxSec={180} autoStart={phase === 'talk'} onDone={() => setPhase('done')} />}
      </div>
      <Collapsible title="Cấu trúc bài nói: mở đầu – lựa chọn – lập luận – phản biện – kết luận" defaultOpen>
        <ul className="space-y-1">{PART2_FRAME.map(([k, v]) => <li key={k}><b>{k}:</b> {v}</li>)}</ul>
      </Collapsible>
      <Collapsible title="Ý tưởng bằng tiếng Việt và từ vựng cần dùng">
        <ul className="list-disc space-y-1 pl-5">{p.ideasVi.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="mt-2 font-medium">Từ vựng:</p>
        <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">{p.vocab.map((v) => <li key={v.en}><b>{v.en}</b> — {v.vi}</li>)}</ul>
      </Collapsible>
      <Collapsible title={`Bài nói mẫu B1 (chọn ${p.sample.best}) — tham khảo`}>
        <p className="whitespace-pre-line leading-6">{p.sample.text}</p>
        <p className="mt-2 text-sm"><b>Vì sao hai lựa chọn còn lại kém hơn:</b> {p.sample.whyNotVi}</p>
        <p className="mt-2 text-xs text-slate-500">Bài mẫu do dự án tự soạn ở mức B1, không phải bài đã được chấm. Bạn có thể chọn phương án khác miễn là có lý do hợp lý.</p>
      </Collapsible>
    </div>
  );
}

function IdeaMap({ topic, ideas }: { topic: string; ideas: { label: string; points: string[] }[] }) {
  return (
    <figure className="rounded-lg border border-slate-200 p-4 dark:border-slate-800" aria-label="Sơ đồ ý tưởng">
      <div className="mx-auto mb-3 w-fit rounded-full bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white">{topic}</div>
      <div className="mx-auto mb-2 h-4 w-px bg-slate-300 dark:bg-slate-700" aria-hidden />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ideas.map((i) => (
          <li key={i.label} className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 text-sm dark:border-indigo-900 dark:bg-indigo-950/30">
            <p className="font-semibold">{i.label}</p>
            <ul className="mt-1 list-disc pl-4 text-slate-700 dark:text-slate-300">{i.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </li>
        ))}
        <li className="rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-500 dark:border-slate-700">Ý riêng của bạn… (được phép thêm ý khác)</li>
      </ul>
    </figure>
  );
}

function Part3({ set }: { set: VstepSpeakingSet }) {
  const p = set.part3;
  const [phase, setPhase] = useState<'idle' | 'prep' | 'talk'>('idle');
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <p className="text-xs font-medium uppercase text-slate-500">Part 3 · Topic development · khoảng 5 phút (gồm ~1 phút chuẩn bị + câu hỏi thêm)</p>
        <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{p.prompt}</p>
        <div className="mt-3"><IdeaMap topic={p.topic} ideas={p.ideas} /></div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {phase === 'idle' && <button className="btn btn-primary" onClick={() => setPhase('prep')}><Mic className="h-4 w-4" />Bắt đầu: 1 phút chuẩn bị</button>}
          {phase === 'prep' && <><PrepTimer seconds={60} running onDone={() => setPhase('talk')} /><button className="btn btn-outline" onClick={() => setPhase('talk')}>Nói ngay<ChevronRight className="h-4 w-4" /></button></>}
        </div>
        {phase === 'talk' && <Recorder id={`${set.id}-p3`} maxSec={150} autoStart />}
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Câu hỏi thêm (follow-up) sau khi bạn nói xong</h3>
        <ol className="space-y-3">{p.followUps.map((q, i) => <li key={q} className="card p-4"><p className="text-[16px] font-medium">{q}</p><Recorder id={`${set.id}-p3-f${i}`} maxSec={60} /></li>)}</ol>
      </div>
      {p.sample && <Collapsible title="Bài nói mẫu B1 — tham khảo"><p className="leading-6">{p.sample}</p><p className="mt-2 text-xs text-slate-500">Bài mẫu tự soạn ở mức B1, không phải bài đã được chấm.</p></Collapsible>}
    </div>
  );
}

/* ------------------------------------------------------------------ mock speaking: one task at a time, 12 minutes */
type Step = { part: 1 | 2 | 3; kind: 'q' | 'p2' | 'p3'; q: string; max: number };

export function MockSpeakingPage() {
  const d = useData('speaking');
  const { query } = useRoute();
  const mockId = query.get('mock') ?? '';
  const [setId] = useState(() => query.get('set'));
  const [step, setStep] = useState(0);
  const [score, setScore] = useState('');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  // deterministic pick per mock so re-renders and refreshes show the same set
  const hash = [...mockId].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const set = d.data.find((s) => s.id === setId) ?? d.data[hash % d.data.length]!;
  const p1 = set.part1.flatMap((c) => c.items.map((x) => x.q));
  const steps: Step[] = [
    ...p1.map((q): Step => ({ part: 1, kind: 'q', q, max: 40 })),
    { part: 2, kind: 'p2', q: set.part2.situation, max: 180 },
    { part: 3, kind: 'p3', q: set.part3.prompt, max: 150 },
    ...set.part3.followUps.slice(0, 2).map((q): Step => ({ part: 3, kind: 'q', q, max: 60 })),
  ];
  const cur = steps[step];
  const b = Number(score);
  return (
    <FocusShell title="Thi thử Speaking (12 phút, 3 phần)" back="/mock">
      {cur ? (
        <div className="card mx-auto max-w-2xl p-6">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500"><span>Part {cur.part}</span><span>Mục {step + 1}/{steps.length}</span></div>
          {cur.kind === 'p2' ? <MockPart2 set={set} mockId={mockId} /> : cur.kind === 'p3' ? <MockPart3 set={set} mockId={mockId} /> : <p className="text-xl font-medium">{cur.q}</p>}
          {cur.kind === 'q' && <Recorder key={step} id={`mock-${mockId}-${step}`} maxSec={cur.max} />}
          <button className="btn btn-primary mt-6" onClick={() => setStep(step + 1)}>Mục tiếp theo<ChevronRight className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="card mx-auto max-w-2xl p-6">
          <h2 className="text-lg font-semibold">Hoàn thành phần Speaking</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Website không tự chấm Speaking. Nghe lại các bản ghi, nhờ giáo viên/bạn học hoặc công cụ chấm có nghe audio đánh giá, rồi nhập điểm ước lượng (thang 0–10, bước 0.5).</p>
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="text-sm">Điểm Speaking<input className="input mt-1 w-32" inputMode="decimal" placeholder="vd 5.5" value={score} onChange={(e) => setScore(e.target.value.replace(',', '.'))} /></label>
            <button className="btn btn-primary" disabled={!(score !== '' && isValidScore(b))} onClick={() => { saveMockPart(mockId, 'speaking', { band: b, note: 'nhập từ đánh giá bên ngoài' }); markDone(set, 'mock'); navigate('/mock'); }}>Lưu điểm</button>
            <button className="btn btn-outline" onClick={() => { markDone(set, 'mock'); navigate('/mock'); }}>Để sau</button>
          </div>
          <button className="btn btn-ghost mt-3" onClick={() => setStep(0)}>Xem lại từ đầu</button>
        </div>
      )}
    </FocusShell>
  );
}

function MockPart2({ set, mockId }: { set: VstepSpeakingSet; mockId: string }) {
  const [phase, setPhase] = useState<'prep' | 'talk'>('prep');
  return (
    <div>
      <p className="text-lg font-semibold">{set.part2.situation}</p>
      <ul className="ml-5 mt-2 list-disc">{set.part2.options.map((o) => <li key={o.key}><b>{o.key}.</b> {o.text}</li>)}</ul>
      <div className={cx('mt-4')}>{phase === 'prep' ? <div className="flex items-center gap-2"><PrepTimer seconds={60} running onDone={() => setPhase('talk')} /><button className="btn btn-outline" onClick={() => setPhase('talk')}>Nói ngay</button></div> : <Recorder id={`mock-${mockId}-p2`} maxSec={180} autoStart />}</div>
    </div>
  );
}

function MockPart3({ set, mockId }: { set: VstepSpeakingSet; mockId: string }) {
  const [phase, setPhase] = useState<'prep' | 'talk'>('prep');
  return (
    <div>
      <p className="text-lg font-semibold">{set.part3.prompt}</p>
      <ul className="ml-5 mt-2 list-disc">{set.part3.ideas.map((i) => <li key={i.label}>{i.label}</li>)}<li>…hoặc ý riêng của bạn</li></ul>
      <div className="mt-4">{phase === 'prep' ? <div className="flex items-center gap-2"><PrepTimer seconds={60} running onDone={() => setPhase('talk')} /><button className="btn btn-outline" onClick={() => setPhase('talk')}>Nói ngay</button></div> : <Recorder id={`mock-${mockId}-p3`} maxSec={150} autoStart />}</div>
    </div>
  );
}
