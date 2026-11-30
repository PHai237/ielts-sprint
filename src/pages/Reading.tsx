import { BookOpen, ClipboardCheck, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { PassageView } from '../components/Passage';
import { QuestionGroupView, QuestionNav, ScoreSummary } from '../components/Questions';
import { TimerChip } from '../components/TimerChip';
import { Badge, Empty, ErrorBox, Loading, Modal, Notice, PageHeader, Tabs, cx } from '../components/ui';
import { readingBand } from '../lib/bands';
import { reviewedQuestions } from '../lib/contentQuality';
import { useData } from '../lib/data';
import { recordAttempt } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link, navigate, useRoute } from '../lib/router';
import type { Question, ReadingPassage } from '../lib/schema';
import { gradeAll, type SectionScore } from '../lib/scoring';
import { useCountdown, useElapsed, useSession } from '../lib/session';
import { setState, useAppState } from '../lib/store';
import type { Attempt, TestFormat } from '../lib/storage';
import { saveMockPart } from './mockStore';

const LEVEL_VI = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' } as const;
const qCount = (p: ReadingPassage) => p.groups.reduce((n, g) => n + g.questions.length, 0);

export function ReadingList() {
  const d = useData('reading');
  const s = useAppState();
  const { query } = useRoute();
  const [format, setFormat] = useState<TestFormat>(s.settings.format);
  const [level, setLevel] = useState<string>(query.get('level') ?? 'all');
  const type = query.get('type');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const passages = d.data.passages.filter((p) => p.format === format && (level === 'all' || p.difficulty === level) && (!type || p.groups.some((g) => g.qtype === type)) && (!query.has('reviewed') || reviewedQuestions(p.groups.flatMap((g) => g.questions))));
  const best = (id: string) => s.attempts.filter((a) => a.skill === 'reading' && a.refId === id).sort((a, b) => b.correct / b.total - a.correct / a.total)[0];
  const order = { easy: 0, medium: 1, hard: 2 };
  passages.sort((a, b) => order[a.difficulty] - order[b.difficulty] || a.bandTarget - b.bandTarget);
  const tests = d.data.tests.filter((t) => t.format === format);
  return (
    <div>
      <PageHeader title="Reading" subtitle="Luyện từng bài đọc (không giới hạn thời gian, có giải thích) hoặc làm cả đề 40 câu / 60 phút." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={format} onChange={setFormat} items={[{ value: 'academic', label: 'Academic' }, { value: 'general_training', label: 'General Training' }]} />
        <Tabs value={level} onChange={setLevel} items={[{ value: 'all', label: 'Tất cả' }, { value: 'easy', label: 'Dễ' }, { value: 'medium', label: 'Trung bình' }, { value: 'hard', label: 'Khó' }]} />
      </div>
      {type && <Notice className="mb-4">Đang lọc các bài có dạng <b>{qtypeVi(type)}</b>. <Link className="underline" to="/reading">Bỏ lọc</Link></Notice>}
      <Notice className="mb-5">Mục tiêu 5.5–6.0: bắt đầu từ bài <b>Dễ</b> (band mục tiêu 5.0–6.0), sau đó lên <b>Trung bình</b>. Bài <b>Khó</b> dùng để làm quen đề thật. Tất cả bài đọc là đề luyện tập nguyên bản (không phải đề thi thật), xem nguồn ở trang Tài liệu.</Notice>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {passages.map((p) => {
          const b = best(p.id);
          return (
            <Link key={p.id} to={`/reading/p/${p.id}`} className="card block p-4 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium text-slate-900 dark:text-white">{p.title}</h3>
                <Badge tone={p.difficulty === 'easy' ? 'green' : p.difficulty === 'medium' ? 'amber' : 'red'}>{LEVEL_VI[p.difficulty]}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">{qCount(p)} câu · {p.wordCount} từ · chủ đề {p.topic}</p>
              <div className="mt-2 flex flex-wrap gap-1">{[...new Set(p.groups.map((g) => g.qtype))].map((t) => <Badge key={t}>{qtypeVi(t)}</Badge>)}</div>
              {b && <p className="mt-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">Tốt nhất: {b.correct}/{b.total}</p>}
            </Link>
          );
        })}
      </div>
      {!passages.length && <Empty title="Không có bài phù hợp bộ lọc" />}
      <h2 className="mb-3 mt-10 text-lg font-semibold">Đề đầy đủ (3 bài, 60 phút)</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {tests.map((t) => (
          <div key={t.id} className="card flex items-center justify-between gap-3 p-4">
            <div><p className="font-medium">{t.title}</p><p className="text-xs text-slate-500">{t.questionCount} câu{t.questionCount !== 40 ? ' (thiếu câu do loại bỏ khi kiểm tra — không quy đổi band)' : ''}</p></div>
            <Link to={`/reading/t/${t.id}?mode=mock`} className="btn btn-primary"><ClipboardCheck className="h-4 w-4" />Làm đề</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReadingPassagePage({ id }: { id: string }) {
  const d = useData('reading');
  const { query } = useRoute();
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const p = d.data.passages.find((x) => x.id === id);
  if (!p) return <Empty title="Không tìm thấy bài đọc" />;
  const mode = (query.get('mode') === 'diagnostic' ? 'diagnostic' : 'practice') as Attempt['mode'];
  return <ReadingWorkspace sessionKey={`reading:${p.id}`} passages={[p]} title={p.title} refId={p.id} mode={mode} back={mode === 'diagnostic' ? '/diagnostic' : '/reading'} />;
}

export function ReadingTestPage({ id }: { id: string }) {
  const d = useData('reading');
  const { query } = useRoute();
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const t = d.data.tests.find((x) => x.id === id);
  if (!t) return <Empty title="Không tìm thấy đề" />;
  const ps = t.passageIds.map((pid) => d.data.passages.find((p) => p.id === pid)!);
  const mockId = query.get('mock') ?? undefined;
  return <ReadingWorkspace sessionKey={`reading-test:${t.id}${mockId ? `:${mockId}` : ''}`} passages={ps} title={t.title} refId={t.id} mode="mock" durationSec={3600} mockId={mockId} format={t.format} back={mockId ? '/mock' : '/reading'} />;
}

function ReadingWorkspace({ sessionKey, passages, title, refId, mode, durationSec, mockId, format, back }: {
  sessionKey: string; passages: ReadingPassage[]; title: string; refId: string; mode: Attempt['mode'];
  durationSec?: number; mockId?: string; format?: TestFormat; back: string;
}) {
  const st = useAppState();
  const sess = useSession(sessionKey, { route: location.hash.slice(1), title: `Reading: ${title}` });
  const [active, setActive] = useState(0);
  const [mobileView, setMobileView] = useState<'passage' | 'questions'>('passage');
  const [hlMode, setHlMode] = useState(false);
  const [result, setResult] = useState<{ score: SectionScore; band: number | null } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [evidence, setEvidence] = useState<{ pid?: string; text: string } | null>(null);
  const questions = useMemo(() => passages.flatMap((p) => p.groups.flatMap((g) => g.questions)), [passages]);
  const passageOf = (q: Question) => passages.findIndex((p) => p.groups.some((g) => g.questions.includes(q)));
  const isTimed = !!durationSec;
  const started = sess.exists;
  const remaining = useCountdown(sess.deadline, () => { if (!result) submit(); });
  const elapsed = useElapsed(sess.startedAt);

  function start() {
    if (durationSec) sess.startTimer(durationSec); else sess.begin();
  }

  function submit() {
    const score = gradeAll(questions, sess.answers);
    const full = questions.length === 40 && passages.length === 3;
    const band = full && format && reviewedQuestions(questions) ? readingBand(score.correct, format) : null;
    setState((s) => recordAttempt(s, { skill: 'reading', refId, title, mode, ...(band !== null ? { band } : {}) }, questions.map((q) => ({ q, result: score.results[q.id]! }))));
    if (mockId) saveMockPart(mockId, 'reading', { testId: refId, raw: score.correct, total: questions.length, band, format: format ?? 'academic' });
    sess.clear();
    setResult({ score, band });
    setConfirm(false);
    window.scrollTo({ top: 0 });
  }

  const answers = result ? Object.fromEntries(Object.entries(result.score.results).map(([k, r]) => [k, r.given])) : sess.answers;
  const jump = (q: Question) => {
    const pi = passageOf(q);
    if (pi >= 0) setActive(pi);
    setMobileView('questions');
    setTimeout(() => document.getElementById(`q-${q.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  const showEvidence = (q: Question) => {
    const pi = passageOf(q);
    if (pi >= 0) setActive(pi);
    setEvidence({ ...(q.anchors?.length === 1 ? { pid: q.anchors[0] } : {}), text: q.evidence ?? '' });
    setMobileView('passage');
    setTimeout(() => document.querySelector('[data-evidence="1"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  };

  if (!started && !result) {
    return (
      <FocusShell title={title} back={back}>
        <div className="card mx-auto max-w-xl p-6">
          <h1 className="text-xl font-semibold">{title}</h1>
          {!reviewedQuestions(questions) && <Notice tone="warn" className="mt-3">Bài luyện bổ sung chưa kiểm định đủ đáp án. Vẫn chấm số câu đúng theo key hiện có, nhưng không quy đổi band.</Notice>}
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            <li>• {passages.length} bài đọc · {questions.length} câu hỏi</li>
            <li>• {isTimed ? `Thời gian: ${Math.round(durationSec! / 60)} phút, tự nộp khi hết giờ. Không xem đáp án trước khi nộp.` : 'Chế độ luyện tập: không giới hạn thời gian (nên đặt mục tiêu ~20 phút/bài).'}</li>
            <li>• Bài làm tự động lưu — tải lại trang vẫn giữ đáp án{isTimed ? ' và thời gian' : ''}.</li>
            <li>• Dùng nút <b>Tô sáng</b> để đánh dấu từ khóa, nút cờ để đánh dấu câu cần xem lại.</li>
          </ul>
          <button className="btn btn-primary mt-5 w-full" onClick={start}><BookOpen className="h-4 w-4" />Bắt đầu</button>
        </div>
      </FocusShell>
    );
  }

  const p = passages[active]!;
  const groupProps = {
    answers, setAnswer: sess.setAnswer, flags: sess.flags, toggleFlag: sess.toggleFlag,
    ...(result ? { review: result.score.results } : {}), explainLang: st.settings.explainLang, onEvidence: showEvidence,
  };
  const unanswered = questions.filter((q) => !sess.answers[q.id]?.trim()).length;
  return (
    <FocusShell wide title={title} back={back} right={!result && (isTimed ? <TimerChip seconds={remaining} mode="down" /> : <TimerChip seconds={elapsed} mode="up" />)}>
      {passages.length > 1 && (
        <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">
          <Tabs value={String(active)} onChange={(v) => setActive(Number(v))} items={passages.map((_, i) => ({ value: String(i), label: `Passage ${i + 1}` }))} />
        </div>
      )}
      <div className="flex gap-1 border-b border-slate-200 p-2 lg:hidden dark:border-slate-800">
        {(['passage', 'questions'] as const).map((v) => (
          <button key={v} className={cx('btn flex-1', mobileView === v ? 'btn-primary' : 'btn-outline')} onClick={() => setMobileView(v)}>{v === 'passage' ? 'Bài đọc' : `Câu hỏi (${p.groups.reduce((n, g) => n + g.questions.length, 0)})`}</button>
        ))}
      </div>
      <div className="lg:grid lg:h-[calc(100vh-7.5rem)] lg:grid-cols-2 lg:divide-x lg:divide-slate-200 dark:lg:divide-slate-800">
        <div className={cx('overflow-y-auto px-4 py-4 sm:px-6 lg:block', mobileView === 'passage' ? 'block' : 'hidden')}>
          <PassageView passage={p} highlightMode={hlMode} setHighlightMode={setHlMode} evidence={evidence} />
        </div>
        <div className={cx('overflow-y-auto px-4 py-4 sm:px-6 lg:block', mobileView === 'questions' ? 'block' : 'hidden')}>
          {result && (
            <ScoreSummary correct={result.score.correct} total={result.score.total} extra={
              <div>
                <div className="text-xs font-medium uppercase text-slate-500">Band ước lượng</div>
                <div className="text-3xl font-semibold">{result.band ?? '—'}</div>
                <div className="max-w-xs text-xs text-slate-500">{result.band !== null ? 'Theo bảng quy đổi tham khảo; ngưỡng thật thay đổi theo từng đề.' : 'Chỉ quy đổi band cho đề đủ 40 câu và đã kiểm định đáp án.'}</div>
              </div>
            } />
          )}
          {result && <Notice tone="ok" className="mb-4">Các câu sai đã được lưu vào <Link to="/mistakes" className="underline">Sổ lỗi sai</Link>. Bấm “Xem bằng chứng trong bài” để thấy câu chứa đáp án được tô xanh.</Notice>}
          {p.groups.map((g) => <QuestionGroupView key={g.id} group={g} {...groupProps} />)}
        </div>
      </div>
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 flex-1 overflow-x-auto"><QuestionNav questions={questions} answers={answers} flags={sess.flags} {...(result ? { review: result.score.results } : {})} onJump={jump} /></div>
        {!result ? (
          <button className="btn btn-primary" onClick={() => setConfirm(true)}><Send className="h-4 w-4" />Nộp bài</button>
        ) : (
          <button className="btn btn-outline" onClick={() => navigate(back)}>Xong</button>
        )}
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Nộp bài?">
        <p className="text-sm">{unanswered ? `Bạn còn ${unanswered} câu chưa trả lời.` : 'Bạn đã trả lời tất cả các câu.'} {sess.flags.length ? `${sess.flags.length} câu đang được đánh dấu xem lại.` : ''}</p>
        <div className="mt-4 flex justify-end gap-2"><button className="btn btn-outline" onClick={() => setConfirm(false)}>Làm tiếp</button><button className="btn btn-primary" onClick={submit}>Nộp bài</button></div>
      </Modal>
    </FocusShell>
  );
}
