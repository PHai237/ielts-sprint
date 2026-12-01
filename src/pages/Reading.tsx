import { BookOpen, ClipboardCheck, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FocusShell } from '../components/Layout';
import { PassageView } from '../components/Passage';
import { QuestionGroupView, QuestionNav, ScoreSummary } from '../components/Questions';
import { TimerChip } from '../components/TimerChip';
import { Badge, Empty, ErrorBox, Loading, Modal, Notice, PageHeader, Tabs, cx } from '../components/ui';
import { reviewedQuestions } from '../lib/contentQuality';
import { useData } from '../lib/data';
import { readingScore, EXAM } from '../lib/vstep';
import { recordAttempt } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link, navigate, useRoute } from '../lib/router';
import type { Question, ReadingPassage } from '../lib/schema';
import { gradeAll, type SectionScore } from '../lib/scoring';
import { useCountdown, useElapsed, useSession } from '../lib/session';
import { setState, useAppState } from '../lib/store';
import type { Attempt } from '../lib/storage';
import { saveMockPart } from './mockStore';

const qCount = (p: ReadingPassage) => p.groups.reduce((n, g) => n + g.questions.length, 0);

export function ReadingList() {
  const d = useData('reading');
  const s = useAppState();
  const { query } = useRoute();
  const type = query.get('type');
  if (d.status === 'loading') return <Loading />;
  if (d.status === 'error') return <ErrorBox message={d.error} />;
  const best = (id: string) => s.attempts.filter((a) => a.skill === 'reading' && a.refId === id).sort((a, b) => b.correct / b.total - a.correct / a.total)[0];
  const tests = d.data.tests.filter((t) => t.questionCount === EXAM.reading.questions);
  const passages = d.data.passages.filter((p) => !p.id.includes('_dx') && (!type || p.groups.some((g) => g.questions.some((q) => q.qtype === type))));
  const byTest = (id: string) => tests.find((t) => t.passageIds.includes(id));
  return (
    <div>
      <PageHeader title="Reading" subtitle="VSTEP.3-5 Reading: 4 bài đọc, 40 câu trắc nghiệm A/B/C/D, 60 phút. Luyện từng bài (có giải thích) hoặc thi thử cả đề." />
      {type && <Notice className="mb-4">Đang lọc các bài có dạng câu hỏi <b>{qtypeVi(type)}</b>. <Link className="underline" to="/reading">Bỏ lọc</Link></Notice>}
      <Notice className="mb-5">Các bài đọc là văn bản luyện tập <b>tự soạn</b> ở mức B1–B2 (không phải đề VSTEP chính thức). Tên riêng, số liệu và “nghiên cứu” trong bài có thể là hư cấu, chỉ dùng để luyện kỹ năng đọc. Dạng câu hỏi: ý chính, thông tin chi tiết, từ trong ngữ cảnh, quy chiếu, suy luận, mục đích, thái độ. Xem nguồn ở trang Tài liệu.</Notice>
      <h2 className="mb-3 text-lg font-semibold">Đề thi thử đầy đủ (4 bài, 40 câu, 60 phút)</h2>
      <div className="mb-8 grid grid-cols-1 gap-3 md:grid-cols-2">
        {tests.map((t) => {
          const words = t.passageIds.reduce((n, id) => n + (d.data.passages.find((p) => p.id === id)?.wordCount ?? 0), 0);
          return (
            <div key={t.id} className="card flex items-center justify-between gap-3 p-4">
              <div><p className="font-medium">{t.title}</p><p className="text-xs text-slate-500">{t.questionCount} câu · {t.passageIds.length} bài · {words} từ</p></div>
              <Link to={`/reading/t/${t.id}?mode=mock`} className="btn btn-primary"><ClipboardCheck className="h-4 w-4" />Làm đề</Link>
            </div>
          );
        })}
      </div>
      <h2 className="mb-3 text-lg font-semibold">Luyện từng bài (không giới hạn thời gian)</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {passages.map((p) => {
          const b = best(p.id);
          const t = byTest(p.id);
          return (
            <Link key={p.id} to={`/reading/p/${p.id}`} className="card block p-4 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium text-slate-900 dark:text-white">{p.title}</h3>
                <Badge>{p.topic}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">{qCount(p)} câu · {p.wordCount} từ{t ? ` · thuộc ${t.title}` : ''}</p>
              <div className="mt-2 flex flex-wrap gap-1">{[...new Set(p.groups.flatMap((g) => g.questions.map((q) => q.qtype)))].map((qt) => <Badge key={qt}>{qtypeVi(qt)}</Badge>)}</div>
              {b && <p className="mt-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">Tốt nhất: {b.correct}/{b.total}</p>}
            </Link>
          );
        })}
      </div>
      {!passages.length && <Empty title="Không có bài phù hợp bộ lọc" />}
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
  return <ReadingWorkspace sessionKey={`reading-test:${t.id}${mockId ? `:${mockId}` : ''}`} passages={ps} title={t.title} refId={t.id} mode="mock" durationSec={EXAM.reading.minutes * 60} mockId={mockId} back={mockId ? '/mock' : '/reading'} />;
}

function ReadingWorkspace({ sessionKey, passages, title, refId, mode, durationSec, mockId, back }: {
  sessionKey: string; passages: ReadingPassage[]; title: string; refId: string; mode: Attempt['mode'];
  durationSec?: number; mockId?: string; back: string;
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
    const full = questions.length === EXAM.reading.questions && passages.length === EXAM.reading.passages;
    const band = full && reviewedQuestions(questions) ? readingScore(score.correct, questions.length) : null;
    setState((s) => recordAttempt(s, { skill: 'reading', refId, title, mode, ...(band !== null ? { band } : {}) }, questions.map((q) => ({ q, result: score.results[q.id]! }))));
    if (mockId) saveMockPart(mockId, 'reading', { testId: refId, raw: score.correct, total: questions.length, band });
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
          {!reviewedQuestions(questions) && <Notice tone="warn" className="mt-3">Bài luyện bổ sung chưa kiểm định đủ đáp án. Vẫn chấm số câu đúng theo key hiện có, nhưng không quy đổi điểm.</Notice>}
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            <li>• {passages.length} bài đọc · {questions.length} câu hỏi</li>
            <li>• {isTimed ? `Thời gian: ${Math.round(durationSec! / 60)} phút, tự nộp khi hết giờ. Không xem đáp án trước khi nộp.` : 'Chế độ luyện tập: không giới hạn thời gian (nên đặt mục tiêu ~20 phút/bài).'}</li>
            <li>• Bài làm tự động lưu — tải lại trang vẫn giữ đáp án{isTimed ? ' và thời gian' : ''}.</li>
            <li>• Dùng nút <b>Tô sáng</b> để đánh dấu từ khóa, nút cờ để đánh dấu câu cần xem lại.</li>
            <li>• Bài đọc tự soạn (không phải đề VSTEP chính thức); mỗi bài 10 câu A/B/C/D.</li>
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
                <div className="text-xs font-medium uppercase text-slate-500">Điểm ước lượng (thang 10)</div>
                <div className="text-3xl font-semibold">{result.band ?? '—'}</div>
                <div className="max-w-xs text-xs text-slate-500">{result.band !== null ? 'Tỷ lệ đúng quy về thang 10, làm tròn 0.5 — điểm luyện tập, không phải điểm thi chính thức.' : 'Chỉ ước lượng điểm cho đề đủ 40 câu; bài ngắn chỉ có số câu đúng.'}</div>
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
