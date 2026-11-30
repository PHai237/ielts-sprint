import { Download, Headphones, Pause, Play, RotateCcw, Send, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { QuestionGroupView, QuestionNav, ScoreSummary } from '../components/Questions';
import { TimerChip } from '../components/TimerChip';
import { Badge, Empty, ErrorBox, Loading, Modal, Notice, PageHeader, cx } from '../components/ui';
import { listeningBand } from '../lib/bands';
import { reviewedQuestions } from '../lib/contentQuality';
import { asset } from '../lib/base';
import { useData } from '../lib/data';
import { audioCacheState, downloadAudio, type AudioCacheState } from '../lib/offlineAudio';
import { recordAttempt } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link, navigate, useRoute } from '../lib/router';
import type { ListeningPart, ListeningTest, Question } from '../lib/schema';
import { gradeAll, type SectionScore } from '../lib/scoring';
import { useCountdown, useSession } from '../lib/session';
import { ScriptPlayer, speak, speechSupported } from '../lib/speech';
import { setState, useAppState } from '../lib/store';
import type { Attempt } from '../lib/storage';
import { formatClock } from '../lib/timer';
import { saveMockPart } from './mockStore';

const REVIEW_SEC = 120; // computer-delivered IELTS: 2 minutes to check answers after the audio

export function ListeningList() {
  const d = useData('listening');
  const s = useAppState();
  const { query } = useRoute();
  const partFilter = query.get('part');
  const type = query.get('type');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const partById = new Map(d.data.parts.map((p) => [p.id, p]));
  const best = (id: string) => s.attempts.filter((a) => a.skill === 'listening' && a.refId === id).sort((a, b) => b.correct / b.total - a.correct / a.total)[0];
  const partMatches = (p: ListeningPart) => (!partFilter || String(p.part) === partFilter) && (!type || p.groups.some((g) => g.qtype === type)) && (!query.has('reviewed') || reviewedQuestions(p.groups.flatMap((g) => g.questions)));
  const isAid = (t: ListeningTest) => t.partIds.every((id) => { const a = partById.get(id)?.audio; return a?.kind === 'file' && a.engine === 'ielts-ai-dataset'; });
  const fileTests = d.data.tests.filter((t) => t.audioKind === 'file' && (t.partIds.length > 1 || isAid(t)) && t.partIds.some((id) => partMatches(partById.get(id)!)));
  const speechTests = d.data.tests.filter((t) => t.audioKind !== 'file' && t.partIds.length > 1 && t.partIds.some((id) => partMatches(partById.get(id)!)));
  const singles = d.data.tests.filter((t) => t.partIds.length === 1 && !isAid(t) && partMatches(partById.get(t.partIds[0]!)!));
  const engineOf = (p: ListeningPart) => (p.audio.kind === 'file' ? (p.audio.engine === 'kokoro' ? 'MP3 Kokoro' : 'MP3 band 8') : 'giọng trình duyệt');
  const sourceLabel = (t: ListeningTest) => {
    const ps = t.partIds.map((id) => partById.get(id)!);
    const n = ps.filter((p) => p.audio.kind === 'file').length;
    return n === ps.length ? (ps.every((p) => p.audio.kind === 'file' && p.audio.engine === 'kokoro') ? 'audio MP3 tổng hợp (Kokoro)' : 'audio MP3 tổng hợp (TTS)') : n === 0 ? 'giọng đọc của trình duyệt' : `${n}/${ps.length} part có MP3 tổng hợp, còn lại giọng đọc trình duyệt`;
  };
  const kokoroUrls = (t: ListeningTest) => t.partIds.map((id) => partById.get(id)!).flatMap((p) => (p.audio.kind === 'file' && p.audio.engine === 'kokoro' ? [{ src: p.audio.src, bytes: p.audio.bytes ?? 0 }] : []));
  const row = (t: ListeningTest) => (
    <div key={t.id} className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium text-slate-900 dark:text-white">{t.title}</h3>
          <p className="text-xs text-slate-500">{t.questionCount} câu · {sourceLabel(t)}</p>
          <OfflineAudioButton files={kokoroUrls(t)} />
        </div>
        {t.partIds.length === 4 && (
          <Link to={`/listening/${t.id}?mode=mock`} className="btn btn-outline text-xs">Thi thử cả đề</Link>
        )}
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {t.partIds.map((pid) => partById.get(pid)!).filter(partMatches).map((p) => {
          const b = best(`${t.id}#${p.part}`);
          return (
            <Link key={p.id} to={`/listening/${t.id}?part=${p.part}`} className="min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-indigo-300 dark:border-slate-800 dark:hover:border-indigo-700">
              <div className="flex items-center justify-between gap-2"><span className="font-medium">Part {p.part} <span className="text-[11px] font-normal text-slate-500">· {engineOf(p)}</span></span>{p.bandTarget && <span className="text-xs text-slate-500">band ~{p.bandTarget}</span>}</div>
              <div className="truncate text-slate-600 dark:text-slate-400">{p.title}</div>
              <div className="mt-1 flex flex-wrap gap-1">{[...new Set(p.groups.map((g) => g.qtype))].map((q) => <Badge key={q}>{qtypeVi(q)}</Badge>)}</div>
              {b && <div className="mt-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">Tốt nhất: {b.correct}/{b.total}</div>}
            </Link>
          );
        })}
      </div>
    </div>
  );
  return (
    <div>
      <PageHeader title="Listening" subtitle="Luyện từng part (nghe lại, chỉnh tốc độ, xem transcript sau khi nộp) hoặc thi thử cả đề (chỉ phát một lần)." />
      <div className="mb-4 flex flex-wrap gap-2">
        {['', '1', '2', '3', '4'].map((p) => (
          <Link key={p} to={p ? `/listening?part=${p}` : '/listening'} className={cx('btn text-xs', (partFilter ?? '') === p ? 'btn-primary' : 'btn-outline')}>{p ? `Part ${p}` : 'Tất cả'}</Link>
        ))}
      </div>
      {type && <Notice className="mb-4">Đang lọc dạng <b>{qtypeVi(type)}</b>. <Link className="underline" to="/listening">Bỏ lọc</Link></Notice>}
      {!speechSupported() && <Notice tone="warn" className="mb-4">Trình duyệt này không có giọng đọc (Web Speech API), nên chỉ dùng được các đề có file audio. Hãy dùng Chrome, Edge hoặc Safari bản mới.</Notice>}
      <h2 className="mb-2 mt-2 text-lg font-semibold">Đề có file audio</h2>
      <Notice className="mb-3">Audio MP3 là giọng đọc máy (synthetic TTS), <b>không phải bản thu IELTS chính thức</b>. Nhãn “Kokoro” = tạo bằng mô hình Kokoro-82M (Apache-2.0) cho bộ luyện tập; đề band 8 của ielts-ai-dataset (CC BY 4.0) khó hơn: dùng để làm quen tốc độ, đừng nản nếu điểm thấp.</Notice>
      <div className="grid grid-cols-1 gap-3">{fileTests.map(row)}</div>
      <h2 className="mb-2 mt-8 text-lg font-semibold">Đề luyện tập · MP3 tổng hợp hoặc giọng đọc trình duyệt</h2>
      <Notice className="mb-3">Kịch bản nhiều vai (CC0). Part có nhãn “MP3 Kokoro” chạy từ file tĩnh nên nghe giống nhau trên mọi thiết bị; part còn lại dùng giọng đọc có sẵn của trình duyệt (chất lượng phụ thuộc máy). Part 1–2 phù hợp nhất với mục tiêu 5.5.</Notice>
      <div className="grid grid-cols-1 gap-3">{speechTests.map(row)}</div>
      {singles.length > 0 && (
        <>
          <h2 className="mb-2 mt-8 text-lg font-semibold">Part luyện thêm</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {singles.map((t) => {
              const p = partById.get(t.partIds[0]!)!;
              const b = best(`${t.id}#${p.part}`);
              return (
                <div key={t.id} className="card px-4 py-3 text-sm hover:border-indigo-300 dark:hover:border-indigo-700">
                  <Link to={`/listening/${t.id}?part=${p.part}`} className="block">
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">Part {p.part} · {p.title}</span>{p.bandTarget && <span className="shrink-0 text-xs text-slate-500">band ~{p.bandTarget}</span>}</div>
                    <div className="mt-1 flex flex-wrap gap-1">{[...new Set(p.groups.map((g) => g.qtype))].map((q) => <Badge key={q}>{qtypeVi(q)}</Badge>)}<span className="text-xs text-slate-500">{t.questionCount} câu · {engineOf(p)}</span></div>
                    {b && <div className="mt-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">Tốt nhất: {b.correct}/{b.total}</div>}
                  </Link>
                  <OfflineAudioButton files={kokoroUrls(t)} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function ListeningSessionPage({ testId }: { testId: string }) {
  const d = useData('listening');
  const { query } = useRoute();
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const test = d.data.tests.find((t) => t.id === testId);
  if (!test) return <Empty title="Không tìm thấy đề" />;
  const partNo = query.get('part');
  const all = test.partIds.map((id) => d.data.parts.find((p) => p.id === id)!);
  const parts = partNo ? all.filter((p) => String(p.part) === partNo) : all;
  if (!parts.length) return <Empty title="Không tìm thấy part" />;
  const qm = query.get('mode');
  const mode: Attempt['mode'] = qm === 'mock' ? 'mock' : qm === 'diagnostic' ? 'diagnostic' : 'practice';
  const mockId = query.get('mock') ?? undefined;
  const refId = partNo ? `${test.id}#${partNo}` : test.id;
  const title = `${test.title}${partNo ? ` · Part ${partNo}` : ''}`;
  return <ListeningSession key={refId + mode} test={test} parts={parts} mode={mode} mockId={mockId} refId={refId} title={title} back={mockId ? '/mock' : mode === 'diagnostic' ? '/diagnostic' : '/listening'} />;
}

function ListeningSession({ test, parts, mode, mockId, refId, title, back }: { test: ListeningTest; parts: ListeningPart[]; mode: Attempt['mode']; mockId?: string; refId: string; title: string; back: string }) {
  const st = useAppState();
  const { query } = useRoute();
  const exam = mode === 'mock';
  const sess = useSession(`listening:${refId}:${mode}${mockId ? `:${mockId}` : ''}`, { route: location.hash.slice(1), title: `Listening: ${title}` });
  const [result, setResult] = useState<SectionScore | null>(null);
  const [confirm, setConfirm] = useState(false);
  const questions = useMemo(() => parts.flatMap((p) => p.groups.flatMap((g) => g.questions)), [parts]);
  const remaining = useCountdown(sess.deadline, () => { if (!result) submit(); });
  const needsSpeech = parts.some((p) => p.audio.kind === 'speech') || query.get('audio') === 'speech';

  function submit() {
    const score = gradeAll(questions, sess.answers);
    const band = questions.length === 40 && reviewedQuestions(questions) ? listeningBand(score.correct) : null;
    setState((s) => recordAttempt(s, { skill: 'listening', refId, title, mode, ...(band !== null && exam ? { band } : {}) }, questions.map((q) => ({ q, result: score.results[q.id]! }))));
    if (mockId) saveMockPart(mockId, 'listening', { testId: test.id, raw: score.correct, total: questions.length, band });
    sess.clear();
    setResult(score);
    setConfirm(false);
    window.scrollTo({ top: 0 });
  }

  const partOf = (q: Question) => parts.find((p) => p.groups.some((g) => g.questions.includes(q)));
  const cueText = (q: Question) => { const p = partOf(q); return q.cueLine !== undefined ? p?.lines[q.cueLine]?.text : undefined; };
  const answers = result ? Object.fromEntries(Object.entries(result.results).map(([k, r]) => [k, r.given])) : sess.answers;
  const jump = (q: Question) => document.getElementById(`q-${q.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  if (!sess.exists && !result) {
    return (
      <FocusShell title={title} back={back}>
        <div className="card mx-auto max-w-xl p-6">
          <h1 className="text-xl font-semibold">{title}</h1>
          {!reviewedQuestions(questions) && <Notice tone="warn" className="mt-3">Bài luyện bổ sung chưa kiểm định đủ đáp án. Vẫn chấm số câu đúng theo key hiện có, nhưng không quy đổi band.</Notice>}
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            <li>• {parts.length} part · {questions.length} câu{questions.length === 40 && reviewedQuestions(questions) ? ' (đủ đề, có quy đổi band ước lượng)' : ''}</li>
            {exam ? <>
              <li>• <b>Chế độ thi thử:</b> audio chỉ phát <b>một lần</b>, không tua, không xem transcript.</li>
              <li>• Sau khi audio kết thúc, bạn có {REVIEW_SEC / 60} phút kiểm tra rồi bài tự nộp.</li>
            </> : <li>• <b>Chế độ luyện tập:</b> nghe lại, chỉnh tốc độ; transcript và giải thích hiện sau khi nộp.</li>}
            <li>• Đáp án tự động lưu. {needsSpeech ? (parts.some((p) => p.audio.kind === 'file') ? 'Một số part là file MP3 tổng hợp, part khác là giọng đọc máy của trình duyệt (synthetic).' : 'Âm thanh là giọng đọc máy của trình duyệt (synthetic).') : 'Âm thanh là file MP3 tổng hợp (synthetic TTS), không phải bản thu IELTS chính thức.'}</li>
            <li>• Đeo tai nghe và kiểm tra âm lượng trước khi bắt đầu.</li>
          </ul>
          {needsSpeech && !speechSupported() && <Notice tone="warn" className="mt-3">Trình duyệt không hỗ trợ giọng đọc. {exam ? 'Không thể thi thử đề này.' : 'Bạn vẫn có thể làm bài bằng cách đọc transcript sau khi nộp, nhưng sẽ không luyện được kỹ năng nghe.'}</Notice>}
          <button className="btn btn-primary mt-5 w-full" disabled={exam && needsSpeech && !speechSupported()} onClick={() => sess.begin()}><Headphones className="h-4 w-4" />Bắt đầu</button>
        </div>
      </FocusShell>
    );
  }

  const groupProps = { answers, setAnswer: sess.setAnswer, flags: sess.flags, toggleFlag: sess.toggleFlag, ...(result ? { review: result.results } : {}), explainLang: st.settings.explainLang, cueText };
  return (
    <FocusShell title={title} back={back} right={!result && remaining !== null && <TimerChip seconds={remaining} mode="down" label="Thời gian kiểm tra còn lại" />}>
      {!result && (
        <ListeningPlayer
          parts={parts} exam={exam} forceSpeech={query.get('audio') === 'speech'} extra={sess.extra} setExtra={sess.setExtra}
          onAllEnded={() => { if (exam) sess.startTimer(REVIEW_SEC); }}
        />
      )}
      {result && (
        <>
          <ScoreSummary correct={result.correct} total={result.total} extra={
            <div><div className="text-xs font-medium uppercase text-slate-500">Band ước lượng</div><div className="text-3xl font-semibold">{questions.length === 40 && reviewedQuestions(questions) ? listeningBand(result.correct) : '—'}</div>
              <div className="max-w-xs text-xs text-slate-500">{questions.length === 40 && reviewedQuestions(questions) ? 'Theo bảng quy đổi tham khảo; ngưỡng thật thay đổi theo đề.' : 'Chỉ quy đổi band cho đề đủ 40 câu và đã kiểm định đáp án.'}</div></div>
          } />
          <Notice tone="ok" className="mb-4">Câu sai đã vào <Link to="/mistakes" className="underline">Sổ lỗi sai</Link>. Transcript ở cuối trang, câu chứa đáp án được đánh dấu số câu.</Notice>
        </>
      )}
      {parts.map((p) => (
        <div key={p.id}>
          <h2 className="mb-3 mt-6 text-base font-semibold">Part {p.part}{!exam || result ? ` · ${p.title}` : ''}</h2>
          {p.groups.map((g) => <QuestionGroupView key={g.id} group={g} {...groupProps} />)}
        </div>
      ))}
      {result && parts.map((p) => <Transcript key={p.id} part={p} />)}
      <div className="sticky bottom-0 z-20 -mx-4 mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white px-3 py-2 sm:-mx-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 flex-1 overflow-x-auto"><QuestionNav questions={questions} answers={answers} flags={sess.flags} {...(result ? { review: result.results } : {})} onJump={jump} /></div>
        {!result ? <button className="btn btn-primary" onClick={() => setConfirm(true)}><Send className="h-4 w-4" />Nộp bài</button> : <button className="btn btn-outline" onClick={() => navigate(back)}>Xong</button>}
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Nộp bài?">
        <p className="text-sm">Còn {questions.filter((q) => !sess.answers[q.id]?.trim()).length} câu chưa trả lời. {exam && !sess.extra.finished ? 'Audio vẫn chưa phát xong.' : ''}</p>
        <div className="mt-4 flex justify-end gap-2"><button className="btn btn-outline" onClick={() => setConfirm(false)}>Làm tiếp</button><button className="btn btn-primary" onClick={() => { window.speechSynthesis?.cancel(); submit(); }}>Nộp bài</button></div>
      </Modal>
    </FocusShell>
  );
}

function OfflineAudioButton({ files }: { files: { src: string; bytes: number }[] }) {
  const key = files.map((f) => f.src).join('|');
  const [state, setStateLocal] = useState<AudioCacheState | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    const refresh = () => { if (files.length) void audioCacheState(files.map((f) => f.src)).then((v) => { if (alive) setStateLocal(v); }); };
    refresh();
    navigator.serviceWorker?.addEventListener('controllerchange', refresh);
    return () => { alive = false; navigator.serviceWorker?.removeEventListener('controllerchange', refresh); };
  }, [key]);
  if (!files.length || !state) return null;
  const mb = (files.reduce((n, f) => n + f.bytes, 0) / 1_048_576).toFixed(1);
  if (state.cached === state.total) return <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">Đã tải về máy — nghe được khi không có mạng.</p>;
  return (
    <div className="mt-1">
      <button type="button" className="btn btn-outline px-2 py-1 text-xs" disabled={done !== null}
        onClick={() => {
          setErr(''); setDone(state.cached);
          downloadAudio(files.map((f) => f.src), (n) => setDone(n))
            .then(() => audioCacheState(files.map((f) => f.src)))
            .then((v) => { setStateLocal(v); setDone(null); })
            .catch((e: unknown) => { setErr(e instanceof Error ? e.message : String(e)); setDone(null); });
        }}>
        <Download className="h-3.5 w-3.5" />{done !== null ? `Đang tải ${done}/${state.total}…` : `Tải về để nghe offline (${mb} MB)`}
      </button>
      <span className="ml-2 text-xs text-slate-500">Chưa tải: cần internet để nghe.</span>
      {err && <span className="ml-2 text-xs text-rose-600">{err}</span>}
    </div>
  );
}

function Transcript({ part }: { part: ListeningPart }) {
  const cues = new Map<number, number[]>();
  for (const q of part.groups.flatMap((g) => g.questions)) if (q.cueLine !== undefined) cues.set(q.cueLine, [...(cues.get(q.cueLine) ?? []), q.number]);
  const name = (id: string) => part.speakers.find((s) => s.id === id)?.name ?? id;
  const file = part.audio.kind === 'file' ? part.audio : null;
  const times = file?.lineTimes;
  const audioRef = useRef<HTMLAudioElement>(null);
  const stopAt = useRef<number | null>(null);
  const clipSeek = useRef<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const lineAt = (t: number) => (times ? times.findIndex(([a, b]) => t >= a - 0.05 && t < b + 0.35) : -1);
  const playLine = (i: number) => {
    const a = audioRef.current;
    const span = times?.[i];
    if (!a || !span) return;
    stopAt.current = span[1] + 0.25;
    clipSeek.current = span[0];
    a.currentTime = span[0];
    void a.play();
  };
  return (
    <section className="card mt-6 p-4">
      <h3 className="mb-3 font-semibold">Transcript · Part {part.part}: {part.title}</h3>
      {file && (
        <audio ref={audioRef} src={asset(file.src)} controls preload="none" className="mb-3 w-full" aria-label={`Nghe lại Part ${part.part}`}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            if (stopAt.current !== null && t >= stopAt.current) { e.currentTarget.pause(); stopAt.current = null; }
            const i = lineAt(t);
            setNow(i >= 0 && !e.currentTarget.paused ? i : null);
          }}
          onPause={() => setNow(null)} onSeeked={(e) => {
            // The seek initiated by playLine must retain its stop boundary.
            if (clipSeek.current === null || Math.abs(e.currentTarget.currentTime - clipSeek.current) > 0.5) stopAt.current = null;
            clipSeek.current = null;
          }} />
      )}
      <div className="space-y-2 text-sm leading-6">
        {part.lines.map((l, i) => (
          <p key={i} data-line={i} data-playing={now === i ? 'true' : undefined} className={cx('rounded px-2 py-1', cues.has(i) && 'bg-emerald-50 dark:bg-emerald-950/40', now === i && 'ring-2 ring-indigo-500')}>
            <span className="mr-2 font-semibold text-slate-500">{name(l.speaker)}:</span>{l.text}
            {cues.has(i) && <span className="ml-2 chip bg-emerald-600 text-white">Câu {cues.get(i)!.join(', ')}</span>}
            {cues.has(i) && part.audio.kind === 'speech' && speechSupported() && <button className="ml-2 inline-flex align-middle text-indigo-600 dark:text-indigo-300" onClick={() => speak(l.text, 0.9)} aria-label="Nghe lại câu này"><Volume2 className="h-4 w-4" /></button>}
            {cues.has(i) && times?.[i] && <button className="ml-2 inline-flex align-middle text-indigo-600 dark:text-indigo-300" onClick={() => playLine(i)} aria-label="Nghe lại câu này"><Volume2 className="h-4 w-4" /></button>}
          </p>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ player */
function ListeningPlayer({ parts, exam, extra, setExtra, onAllEnded, forceSpeech }: {
  parts: ListeningPart[]; exam: boolean; forceSpeech: boolean; extra: Record<string, unknown>; setExtra: (p: Record<string, unknown>) => void; onAllEnded: () => void;
}) {
  const savedPart = Number(extra.partIndex ?? 0);
  const [partIndex, setPartIndex] = useState(Math.min(savedPart, parts.length - 1));
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState(Number(extra.line ?? 0));
  const [time, setTime] = useState(Number(extra.time ?? 0));
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const finished = !!extra.finished;
  const started = !!extra.started;
  const [fallback, setFallback] = useState<string[]>([]);
  const part = parts[partIndex]!;
  /** MP3 parts fall back to the browser voice when forced (?audio=speech) or when the file cannot be loaded. */
  const isSpeech = (q: ListeningPart) => q.audio.kind === 'speech' || forceSpeech || fallback.includes(q.id);
  const audioRef = useRef<HTMLAudioElement>(null);
  const playerRef = useRef<ScriptPlayer | null>(null);
  const lastSave = useRef(0);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const heldRef = useRef(new Set<string>(Array.isArray(extra.held) ? extra.held.filter((v): v is string => typeof v === 'string') : []));
  const [holdLeft, setHoldLeft] = useState<number | null>(null);

  const advance = () => {
    setPlaying(false);
    if (partIndex < parts.length - 1 && exam) {
      const next = partIndex + 1;
      setPartIndex(next); setLine(0); setTime(0);
      setExtra({ partIndex: next, line: 0, time: 0 });
      advanceTimer.current = setTimeout(() => startPart(next, 0, 0), 600);
    } else if (exam) {
      setExtra({ finished: true });
      onAllEnded();
    }
  };

  function startPart(idx: number, fromLine: number, fromTime: number) {
    const p = parts[idx]!;
    setError(null);
    if (isSpeech(p)) {
      playerRef.current?.stop();
      const pl = new ScriptPlayer(p.lines, p.speakers, {
        rate, maxPauseMs: exam ? 30000 : 1200,
        onLine: (i) => { setLine(i); setExtra({ line: i, partIndex: idx }); },
        onEnd: () => advanceRef.current(),
        onError: (m) => { setError(m); setPlaying(false); },
      });
      playerRef.current = pl;
      void pl.play(fromLine);
      setPlaying(true);
    } else {
      const a = audioRef.current;
      if (!a) return;
      a.playbackRate = rate;
      if (fromTime) a.currentTime = fromTime;
      a.play().then(() => setPlaying(true), (e: unknown) => setError(`Không phát được audio: ${e instanceof Error ? e.message : String(e)}`));
    }
  }
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  useEffect(() => () => {
    playerRef.current?.stop();
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (holdTimer.current) clearInterval(holdTimer.current);
  }, []);
  /** Exam mode: the MP3 only carries a short silence where the script asks for question-reading time; the rest is held here. */
  const startHold = (ms: number, el: HTMLAudioElement) => {
    if (holdTimer.current) clearInterval(holdTimer.current);
    const end = Date.now() + ms;
    setHoldLeft(Math.ceil(ms / 1000));
    holdTimer.current = setInterval(() => {
      const left = end - Date.now();
      if (left <= 0) {
        if (holdTimer.current) clearInterval(holdTimer.current);
        holdTimer.current = null; setHoldLeft(null); setExtra({ holdEnd: 0 });
        void el.play().then(() => setPlaying(true), () => setError('Không phát tiếp được audio.'));
      } else setHoldLeft(Math.ceil(left / 1000));
    }, 250);
  };
  useEffect(() => { playerRef.current?.setRate(rate); if (audioRef.current) audioRef.current.playbackRate = rate; }, [rate]);

  const toggle = () => {
    if (playing) {
      if (isSpeech(part)) playerRef.current?.pause(); else audioRef.current?.pause();
      setPlaying(false);
      return;
    }
    if (!started) setExtra({ started: true });
    if (exam && !isSpeech(part) && Number(extra.holdEnd) > Date.now() && audioRef.current) {
      audioRef.current.currentTime = time;
      startHold(Number(extra.holdEnd) - Date.now(), audioRef.current);
      return;
    }
    if (isSpeech(part)) {
      const position = playerRef.current ? playerRef.current.position : line;
      startPart(partIndex, position >= part.lines.length ? 0 : position, 0);
    }
    else startPart(partIndex, 0, time);
  };
  const back = () => {
    if (isSpeech(part)) { const to = Math.max(0, line - 2); setLine(to); if (playing) startPart(partIndex, to, 0); else { playerRef.current?.stop(); playerRef.current = null; } setExtra({ line: to }); }
    else if (audioRef.current) {
      const a = audioRef.current;
      const times = part.audio.kind === 'file' ? part.audio.lineTimes : undefined;
      if (times) {
        const i = times.findIndex(([, e]) => a.currentTime < e + 0.3);
        const to = times[Math.max(0, (i < 0 ? times.length - 1 : i) - 2)]![0];
        a.currentTime = to; setTime(to);
      } else a.currentTime = Math.max(0, a.currentTime - 10);
    }
  };
  const choosePart = (i: number) => {
    playerRef.current?.stop(); audioRef.current?.pause();
    setPlaying(false); setPartIndex(i); setLine(0); setTime(0); setExtra({ partIndex: i, line: 0, time: 0 });
  };

  const progress = isSpeech(part) ? (line / Math.max(1, part.lines.length)) * 100 : duration ? (time / duration) * 100 : 0;
  return (
    <div className="card sticky top-14 z-20 mb-4 p-4">
      {part.audio.kind === 'file' && !isSpeech(part) && (
        <audio
          ref={audioRef}
          src={asset(part.audio.src)}
          preload="auto"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setTime(t);
            const times = part.audio.kind === 'file' ? part.audio.lineTimes : undefined;
            const currentLine = times?.findIndex(([, end]) => t < end);
            if (currentLine !== undefined && currentLine >= 0) setLine(currentLine);
            const holds = part.audio.kind === 'file' ? part.audio.holds : undefined;
            if (exam && holds) {
              const k = holds.findIndex((h, i) => t >= h.at && !heldRef.current.has(`${part.id}:${i}`));
              if (k >= 0) {
                heldRef.current.add(`${part.id}:${k}`);
                e.currentTarget.pause();
                setExtra({ held: [...heldRef.current], holdEnd: Date.now() + holds[k]!.ms, time: t, partIndex });
                startHold(holds[k]!.ms, e.currentTarget);
              }
            }
            if (Date.now() - lastSave.current > 2000) { lastSave.current = Date.now(); setExtra({ time: t, partIndex, ...(currentLine !== undefined && currentLine >= 0 ? { line: currentLine } : {}) }); }
          }}
          onEnded={(e) => { if (!exam) { e.currentTarget.currentTime = 0; setTime(0); } setExtra({ time: 0 }); advance(); }}
          onPause={() => setPlaying(false)}
          onError={() => { setFallback((f) => [...f, part.id]); setError(`${navigator.onLine ? 'Không tải được file audio.' : 'Bạn đang ngoại tuyến và audio này chưa tải về máy.'} Đã chuyển sang giọng đọc của trình duyệt; giọng có sẵn trên máy mới dùng được ngoại tuyến. Bấm Phát để nghe tiếp.`); setPlaying(false); }}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {exam ? (
          finished ? <Badge tone="green">Đã phát xong — kiểm tra lại đáp án</Badge>
            : holdLeft !== null ? <Badge tone="indigo">Thời gian đọc câu hỏi — còn {holdLeft} giây (audio tự phát tiếp)</Badge>
            : playing ? <Badge tone="indigo">Đang phát Part {part.part} (chỉ phát một lần)</Badge>
              : <button className="btn btn-primary" onClick={toggle}><Play className="h-4 w-4" />{started ? 'Tiếp tục phát (bị gián đoạn khi tải lại trang)' : 'Bắt đầu nghe'}</button>
        ) : (
          <>
            <button className="btn btn-primary" onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Phát'}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? 'Tạm dừng' : 'Phát'}</button>
            <button className="btn btn-outline" onClick={back} title={isSpeech(part) || (part.audio.kind === 'file' && part.audio.lineTimes) ? 'Lùi 2 câu thoại' : 'Lùi 10 giây'}><RotateCcw className="h-4 w-4" />{isSpeech(part) || (part.audio.kind === 'file' && part.audio.lineTimes) ? 'Lùi 2 câu' : '−10s'}</button>
            <label className="flex items-center gap-1 text-sm">Tốc độ
              <select className="input w-auto py-1" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                {[0.75, 0.9, 1, 1.1, 1.25].map((r) => <option key={r} value={r}>{r}×</option>)}
              </select>
            </label>
            {parts.length > 1 && (
              <select className="input w-auto py-1" value={partIndex} onChange={(e) => choosePart(Number(e.target.value))} aria-label="Chọn part">
                {parts.map((p, i) => <option key={p.id} value={i}>Part {p.part}</option>)}
              </select>
            )}
          </>
        )}
        <span className="ml-auto text-xs tabular-nums text-slate-500">
          {isSpeech(part) ? `Câu thoại ${Math.min(line + 1, part.lines.length)}/${part.lines.length}` : `${formatClock(time)} / ${formatClock(duration || (part.audio.kind === 'file' ? part.audio.durationSec : 0))}`}
        </span>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full bg-indigo-600 dark:bg-indigo-400" style={{ width: `${progress}%` }} /></div>
      <p className="mt-2 text-xs text-slate-500">{isSpeech(part) ? 'Synthetic practice audio: giọng đọc máy của trình duyệt.' : part.audio.kind === 'file' && part.audio.engine === 'kokoro' ? 'Synthetic practice audio (Kokoro-82M, tạo sẵn thành file MP3) — không phải bản thu IELTS chính thức.' : 'Synthetic practice audio (TTS) — không phải audio thi chính thức.'}{!exam && part.scenario ? ` Tình huống: ${part.scenario}` : ''}</p>
      {error && <Notice tone="warn" className="mt-2">{error}</Notice>}
    </div>
  );
}
