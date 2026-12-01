import { ArrowRight, CalendarDays, CircleCheck, Circle, ClipboardCheck, ExternalLink, Play, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Empty, Notice, PageHeader, Progress, Stat, cx } from '../components/ui';
import { buildPlan, countdown, currentDay, examTimestamp, formatVnDate, isTaskDone, vnDate, type PlanDay } from '../lib/plan';
import { skillSummaries, weaknesses } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link } from '../lib/router';
import { OFFICIAL_IDS, RESOURCES, resourceById, type Resource } from '../content/resources';
import { setState, useAppState } from '../lib/store';
import type { State } from '../lib/storage';
import { CEFR_VI, EXAM, LEVELS, classify, overallScore } from '../lib/vstep';
import { SKILL_VI } from './Mistakes';

function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** Latest mock score per skill (from any mock that has it), used for the skill cards only. */
function latestScores(s: State) {
  const mocks = [...s.mocks].sort((a, b) => b.startedAt - a.startedAt);
  const pick = <K extends 'listening' | 'reading' | 'writing' | 'speaking'>(k: K) => mocks.find((m) => m[k] && (m[k] as { band: number | null }).band !== null)?.[k] as { band: number } | undefined;
  return { listening: pick('listening')?.band, reading: pick('reading')?.band, writing: pick('writing')?.band, speaking: pick('speaking')?.band };
}

export function Dashboard() {
  const s = useAppState();
  const now = useNow();
  const cd = countdown(now, examTimestamp(s.settings));
  const plan = buildPlan(s, now);
  const today = currentDay(plan, now);
  const sums = skillSummaries(s);
  const weak = weaknesses(s, 4);
  const inProgress = Object.values(s.inProgress).sort((a, b) => b.startedAt - a.startedAt);
  const openMistakes = Object.values(s.mistakes).filter((m) => m.status === 'open').length;
  const scores = latestScores(s);
  const latestMock = [...s.mocks].sort((a, b) => b.startedAt - a.startedAt)[0];
  const overall = overallScore({ listening: latestMock?.listening?.band, reading: latestMock?.reading?.band, writing: latestMock?.writing?.band, speaking: latestMock?.speaking?.band });
  const diagDone = s.attempts.some((a) => a.mode === 'diagnostic');
  const pct = (k: keyof typeof sums) => (sums[k].answered ? `${Math.round((sums[k].correct / sums[k].answered) * 100)}%` : '—');
  const level = LEVELS[s.settings.level];
  return (
    <div>
      <PageHeader title={`Xin chào${s.settings.name ? `, ${s.settings.name}` : ''}`} subtitle={`VSTEP.3-5 · chuẩn đầu ra ${level.label} · thi ngày ${s.settings.examDate.split('-').reverse().join('/')} lúc ${s.settings.examTime} (giờ Việt Nam)`} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <div className="card col-span-2 p-5 md:col-span-1">
          <Stat label="Còn lại đến ngày thi" value={cd.ms > 0 ? <>{cd.days} <span className="text-base font-normal">ngày</span> {cd.hours} <span className="text-base font-normal">giờ</span></> : vnDate(now) === s.settings.examDate ? 'Hôm nay thi!' : 'Đã qua ngày thi'} hint={`${cd.minutes} phút · đếm theo giờ Việt Nam`} />
        </div>
        <div className="card p-4 md:p-5"><Stat label="Mục tiêu luyện" value={<span className="inline-flex items-center gap-2"><Target className="h-5 w-5 text-indigo-600" />{s.settings.targetScore.toFixed(1)}<span className="text-base font-normal">/10</span></span>} hint={`Cần ≥ ${level.min.toFixed(1)} để đạt ${s.settings.level}; mục tiêu luyện cao hơn để có biên an toàn`} /></div>
        <div className="card p-4 md:p-5"><Stat label="Điểm TB gần nhất (thi thử)" value={overall ?? '—'} hint={overall === null ? 'Cần đủ điểm 4 kỹ năng của một lần thi thử' : `${CEFR_VI[classify(overall)!]} · ước lượng, không chính thức`} /></div>
      </div>

      {!diagDone && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
          <div><p className="font-semibold text-indigo-900 dark:text-indigo-200">Bước đầu tiên: bài kiểm tra đầu vào (~50 phút)</p><p className="text-sm text-indigo-800/80 dark:text-indigo-300/80">Để biết dạng bài nào bạn hay sai và ưu tiên luyện đúng chỗ. Có thể làm từng phần, tạm dừng và quay lại.</p></div>
          <Link to="/diagnostic" className="btn btn-primary">Bắt đầu<ArrowRight className="h-4 w-4" /></Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {inProgress.length > 0 && (
            <div className="card p-4">
              <h2 className="mb-2 text-sm font-semibold">Tiếp tục bài đang làm</h2>
              <ul className="space-y-2">{inProgress.slice(0, 3).map((p) => (
                <li key={p.key}><Link to={p.route} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-indigo-300 dark:border-slate-800"><span className="truncate">{p.title}</span><span className="flex shrink-0 items-center gap-1 text-indigo-700 dark:text-indigo-300"><Play className="h-4 w-4" />{Object.keys(p.answers).length} câu đã làm</span></Link></li>
              ))}</ul>
            </div>
          )}
          <TodayCard day={today} state={s} />
          <div className="card p-4">
            <h2 className="mb-3 text-sm font-semibold">Kỹ năng</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(['listening', 'reading', 'writing', 'speaking', 'grammar', 'vocab'] as const).map((k) => (
                <Link key={k} to={`/${k}`} className="rounded-lg border border-slate-200 p-3 hover:border-indigo-300 dark:border-slate-800">
                  <div className="text-xs font-medium uppercase text-slate-500">{SKILL_VI[k]}</div>
                  <div className="mt-1 text-lg font-semibold">
                    {sums[k].attempts === 0 && (k !== 'vocab' || Object.keys(s.vocab).length === 0) && scores[k as keyof typeof scores] === undefined ? '—' : k === 'writing' || k === 'speaking' ? (scores[k] !== undefined ? `Điểm ${scores[k]}` : `${sums[k].attempts} buổi`) : k === 'vocab' ? `${Object.values(s.vocab).filter((v) => v.box >= 4).length} từ đã thuộc` : scores[k as 'listening' | 'reading'] !== undefined ? `Điểm ${scores[k as 'listening' | 'reading']} ước lượng` : pct(k)}
                  </div>
                  <div className="text-xs text-slate-500">{k === 'writing' || k === 'speaking' ? 'điểm nhập từ đánh giá bên ngoài' : sums[k].answered === 0 ? 'Chưa làm bài' : k === 'vocab' ? `${sums.vocab.answered} câu trắc nghiệm` : `${sums[k].answered} câu đã làm${scores[k as 'listening' | 'reading'] !== undefined ? ' · điểm từ thi thử' : ''}`}</div>
                </Link>
              ))}
            </div>
            {s.attempts.length === 0 && <p className="mt-3 text-sm text-slate-500">Chưa có dữ liệu — số liệu chỉ xuất hiện sau khi bạn làm bài.</p>}
          </div>
        </div>
        <div className="space-y-6">
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold">Điểm yếu cần xử lý</h2>
            {weak.length ? <ul className="space-y-2 text-sm">{weak.map((w) => (
              <li key={w.skill + w.qtype}><Link to={w.skill === 'reading' || w.skill === 'listening' ? `/${w.skill}?type=${encodeURIComponent(w.qtype)}` : '/mistakes/retry'} className="flex justify-between gap-2 hover:text-indigo-700"><span>{SKILL_VI[w.skill]} · {qtypeVi(w.qtype)}</span><Badge tone="red">sai {Math.round(w.errorRate * 100)}%</Badge></Link></li>
            ))}</ul> : <p className="text-sm text-slate-500">Chưa đủ dữ liệu (cần ≥3 câu mỗi dạng).</p>}
            <Link to="/mistakes" className="btn btn-outline mt-3 w-full">Sổ lỗi sai · {openMistakes} câu chưa sửa</Link>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold">Lịch sử luyện tập</h2>
            {s.attempts.length ? <ul className="space-y-1.5 text-sm">{[...s.attempts].reverse().slice(0, 6).map((a) => (
              <li key={a.id} className="flex justify-between gap-2"><span className="truncate">{a.title}</span><span className="shrink-0 tabular-nums text-slate-500">{a.total ? `${a.correct}/${a.total}` : 'xong'}</span></li>
            ))}</ul> : <p className="text-sm text-slate-500">Chưa có bài nào.</p>}
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold">Đề và định dạng chính thức</h2>
            <ul className="space-y-1.5 text-sm">{OFFICIAL_IDS.slice(0, 2).map((id) => resourceById(id)).filter((r): r is Resource => !!r).map((l) => <li key={l.url}><a className="inline-flex items-center gap-1 text-indigo-700 hover:underline dark:text-indigo-300" href={l.url} target="_blank" rel="noreferrer">{l.title}<ExternalLink className="h-3.5 w-3.5" /></a></li>)}</ul>
            <Link to="/format" className="mt-2 mr-3 inline-block text-xs text-slate-500 underline">Cấu trúc đề & thang điểm</Link>
            <Link to="/sources" className="mt-2 inline-block text-xs text-slate-500 underline">Tất cả tài liệu & nguồn dữ liệu</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function TaskRow({ day, t, state }: { day: PlanDay; t: PlanDay['tasks'][number]; state: State }) {
  const done = isTaskDone(state, day, t);
  return (
    <li className="flex items-start gap-3 py-2">
      <button className="mt-0.5 shrink-0" aria-label={done ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'} aria-pressed={done}
        onClick={() => setState((s) => ({ ...s, planDone: { ...s.planDone, [t.id]: !s.planDone[t.id] } }))}>
        {done ? <CircleCheck className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-slate-400" />}
      </button>
      <div className="min-w-0 flex-1">
        <Link to={t.route} className={cx('text-sm font-medium hover:text-indigo-700 dark:hover:text-indigo-300', done && 'text-slate-400 line-through')}>{t.title}</Link>
        {t.detail && <p className="text-xs text-slate-500">{t.detail}</p>}
        {t.extras?.length ? <p className="mt-0.5 text-xs text-slate-500">Luyện thêm (ngoài, cần internet): {t.extras.map((id) => resourceById(id)).filter((r): r is Resource => !!r).map((r, i) => <span key={r.id}>{i > 0 && ' · '}<a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a></span>)}</p> : null}
      </div>
      {t.adaptive && <Badge tone="amber">ưu tiên</Badge>}
      {t.minutes > 0 && <span className="shrink-0 text-xs tabular-nums text-slate-500">{t.minutes}′</span>}
    </li>
  );
}

function TodayCard({ day, state }: { day: PlanDay | undefined; state: State }) {
  if (!day) return <div className="card p-4"><h2 className="text-sm font-semibold">Hôm nay</h2><p className="mt-2 text-sm text-slate-500">Hôm nay nằm ngoài lộ trình cấp tốc (đã qua ngày thi hoặc chưa tới ngày bắt đầu). Kiểm tra ngày thi trong Cài đặt.</p></div>;
  const done = day.tasks.filter((t) => isTaskDone(state, day, t)).length;
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Nhiệm vụ hôm nay · {day.index > 6 ? 'Ngày thi' : `Ngày ${day.index}`}: {day.title}</h2>
        <Link to="/plan" className="text-xs text-indigo-700 underline dark:text-indigo-300">Xem cả lộ trình</Link>
      </div>
      <p className="mt-1 text-xs text-slate-500">{day.focus} · khoảng {Math.round(day.totalMinutes / 6) / 10} giờ</p>
      <Progress value={(done / day.tasks.length) * 100} className="mt-3" label="Tiến độ hôm nay" />
      <ul className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">{day.tasks.map((t) => <TaskRow key={t.id} day={day} t={t} state={state} />)}</ul>
    </div>
  );
}

const EXAM_CHECKLIST = [
  'CCCD/hộ chiếu đúng loại đã dùng khi đăng ký (bản gốc, còn hạn)',
  'Xác nhận lại ngày, giờ, địa điểm, phòng thi và giờ phải có mặt với đơn vị tổ chức/trường của bạn (mỗi đơn vị công bố lịch riêng)',
  'Đến sớm 30–45 phút; để điện thoại, đồng hồ ở khu gửi đồ theo quy định phòng thi',
  'Mang bút và dụng cụ theo hướng dẫn của đơn vị tổ chức (thi giấy hay thi trên máy tính)',
  'Listening: đọc trước câu hỏi khi có thời gian, gạch từ khóa; chuyển đáp án sang phiếu đúng ô',
  'Reading: ~13–14 phút mỗi bài, chừa vài phút chuyển đáp án; không dừng quá lâu ở một câu; điền đáp án cho mọi câu',
  'Writing: Task 2 chiếm 2/3 điểm Writing nên dành ~40 phút; Task 1 ~20 phút; kiểm tra số từ (~120 và ~250)',
  'Speaking: trả lời đủ ý, mở rộng bằng lý do + ví dụ; Part 2 chọn một giải pháp và giải thích vì sao hai cái còn lại kém hơn; xin nhắc lại câu hỏi nếu chưa nghe rõ',
];

export function PlanPage() {
  const s = useAppState();
  const now = useNow();
  const plan = buildPlan(s, now);
  const today = vnDate(now);
  return (
    <div>
      <PageHeader title="Lộ trình cấp tốc VSTEP" subtitle="Tính theo ngày hôm nay và ngày thi bạn đã đặt; tự điều chỉnh theo thời gian học mỗi ngày và các dạng bài bạn hay sai." />
      <div className="card mb-6 flex flex-wrap items-center gap-4 p-4">
        <label className="flex items-center gap-3 text-sm">Thời gian học mỗi ngày
          <input type="range" min={60} max={300} step={15} value={s.settings.dailyMinutes} onChange={(e) => setState((st) => ({ ...st, settings: { ...st.settings, dailyMinutes: Number(e.target.value) } }))} className="accent-indigo-600" aria-label="Thời gian học mỗi ngày" />
          <b className="tabular-nums">{(s.settings.dailyMinutes / 60).toFixed(2).replace(/\.?0+$/, '')} giờ</b>
        </label>
        <span className="text-xs text-slate-500">Khi thời gian ít, các việc phụ bị bỏ trước. Ngày trước thi luôn tối đa 2,5 giờ. Còn ít ngày thì các ngày được gộp lại.</span>
      </div>
      {plan.length === 1 && <Notice tone="warn" className="mb-4">Ngày thi đã đến hoặc đã qua nên không còn ngày học. Nếu ngày thi thay đổi, sửa trong Cài đặt.</Notice>}
      <ol className="space-y-4">
        {plan.map((d) => {
          const done = d.tasks.filter((t) => isTaskDone(s, d, t)).length;
          const isToday = d.date === today;
          return (
            <li key={d.date} id={d.index === 7 ? 'exam' : undefined} className={cx('card p-4', isToday && 'border-indigo-400 ring-1 ring-indigo-400 dark:border-indigo-500 dark:ring-indigo-500')}>
              <div className="flex flex-wrap items-center gap-2">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <h2 className="font-semibold">{d.index === 7 ? 'Ngày thi' : `Ngày ${d.index}`} · {formatVnDate(d.date)} — {d.title}</h2>
                {isToday && <Badge tone="indigo">Hôm nay</Badge>}
                {d.date < today && d.index < 7 && <Badge>{done}/{d.tasks.length} xong</Badge>}
                <span className="ml-auto text-xs text-slate-500">{d.totalMinutes ? `~${Math.round(d.totalMinutes / 6) / 10} giờ` : ''}{d.droppedForTime ? ` · bớt ${d.droppedForTime} nhiệm vụ` : ''}</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">{d.focus}</p>
              {d.index === 7 ? (
                <ul className="mt-3 space-y-1.5 text-sm">{EXAM_CHECKLIST.map((c) => <li key={c} className="flex gap-2"><ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />{c}</li>)}</ul>
              ) : (
                <ul className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">{d.tasks.map((t) => <TaskRow key={t.id} day={d} t={t} state={s} />)}</ul>
              )}
            </li>
          );
        })}
      </ol>
      <Notice className="mt-6">Lộ trình là gợi ý ôn tập, không đảm bảo đạt một điểm cụ thể. Ngày trước thi cố ý nhẹ để bạn nghỉ ngơi. Link “Luyện thêm” mở trang bên ngoài (cần internet); ứng dụng không sao chép nội dung của họ.</Notice>
    </div>
  );
}

export function FormatPage() {
  const rows = [
    ['Listening', `Khoảng ${EXAM.listening.minutes} phút (gồm thời gian chuyển đáp án sang phiếu)`, `${EXAM.listening.parts} phần, ${EXAM.listening.questions} câu trắc nghiệm`, 'Thông báo/hướng dẫn ngắn, hội thoại dài hơn, bài nói/bài giảng. Kiểm tra: nghe chi tiết, ý chính, ý kiến/mục đích, suy luận.'],
    ['Reading', `${EXAM.reading.minutes} phút (gồm thời gian chuyển đáp án)`, `${EXAM.reading.passages} bài đọc, ${EXAM.reading.questions} câu trắc nghiệm (10 câu mỗi bài)`, 'Tổng 1.900–2.050 từ (theo Học viện Ngân hàng; trang VNU ghi 1.900–2.500). Chi tiết, ý chính, thái độ tác giả, suy luận, từ trong ngữ cảnh.'],
    ['Writing', `${EXAM.writing.minutes} phút`, '2 bài', 'Task 1: thư/email ≥ ~120 từ, chiếm 1/3 điểm Writing. Task 2: essay ~250 từ, chiếm 2/3.'],
    ['Speaking', `${EXAM.speaking.minutes} phút`, '3 phần', 'Part 1 tương tác xã hội (3–6 câu, 2 chủ đề); Part 2 thảo luận giải pháp (1 tình huống, 3 giải pháp, chọn cái tốt nhất); Part 3 phát triển chủ đề (ý gợi ý + câu hỏi thêm).'],
  ];
  return (
    <div>
      <PageHeader title="Cấu trúc đề VSTEP.3-5 và thang điểm" subtitle="Đối chiếu từ các trang chính thức/đối tác đã đọc ngày 01/12/2026." />
      <div className="overflow-x-auto"><table className="card w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="p-3">Kỹ năng</th><th className="p-3">Thời gian</th><th className="p-3">Số câu / nhiệm vụ</th><th className="p-3">Nội dung</th></tr></thead>
        <tbody>{rows.map(([a, b, c, d]) => <tr key={a} className="border-t border-slate-100 align-top dark:border-slate-800"><td className="p-3 font-medium">{a}</td><td className="p-3">{b}</td><td className="p-3">{c}</td><td className="p-3">{d}</td></tr>)}</tbody></table></div>
      <h2 className="mb-2 mt-8 text-lg font-semibold">Thang điểm</h2>
      <div className="card p-4 text-sm leading-6">
        <p>Mỗi kỹ năng chấm theo thang <b>0–10</b>, bước 0.5. Điểm trung bình của 4 kỹ năng được làm tròn đến 0.5 rồi đối chiếu bậc:</p>
        <ul className="mt-2 list-disc pl-5"><li>Dưới 4.0: chưa đạt bậc 3</li><li>4.0 – 5.5: <b>B1 (bậc 3)</b></li><li>6.0 – 8.0: B2 (bậc 4)</li><li>8.5 – 10.0: C1 (bậc 5)</li></ul>
        <p className="mt-2">Quy ước làm tròn trong ứng dụng: .25 làm tròn lên .5, .75 làm tròn lên số nguyên kế tiếp (ví dụ 5.625 → 5.5, 5.875 → 6.0). Hãy đối chiếu cách làm tròn chính xác với đơn vị tổ chức thi của bạn.</p>
        <p className="mt-2">Listening/Reading: chưa có bảng quy đổi số câu đúng chính thức cho đề luyện tập này, nên ứng dụng chỉ dùng tỷ lệ câu đúng quy về thang 10 (ví dụ 28/35 → 8.0) làm điểm <b>ước lượng</b>. Writing/Speaking: ứng dụng không chấm; bạn nhập điểm từ giáo viên hoặc công cụ bên ngoài.</p>
      </div>
      <h2 className="mb-2 mt-8 text-lg font-semibold">Chiến lược nhanh theo kỹ năng (mục tiêu B1)</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[
          ['Listening', 'Đọc nhanh câu hỏi và gạch từ khóa trước khi nghe. Gặp từ “but, however, actually, instead” hãy chú ý: ý đúng thường đứng sau. Nghe xong phải chọn ngay rồi sang câu sau; không bỏ trống.'],
          ['Reading', 'Đọc câu hỏi trước, tìm đoạn chứa từ khóa, đọc kỹ câu quanh đó. Loại phương án dùng đúng từ trong bài nhưng sai ý. Câu từ vựng: đọc câu trước và sau.'],
          ['Writing', 'Dành vài phút lập dàn ý. Task 1: đủ 3 ý, đúng giọng người nhận. Task 2: quan điểm rõ, 2 ý có lý do + ví dụ. Câu đơn giản và đúng tốt hơn câu phức dài và sai.'],
          ['Speaking', 'Trả lời thẳng câu hỏi rồi thêm lý do và ví dụ. Part 2: chọn 1 giải pháp, nêu 2 lý do, giải thích vì sao hai cái còn lại kém hơn. Part 3: dùng sơ đồ ý, thêm ý riêng, trả lời follow-up bằng “I think… because…”.'],
        ].map(([k, v]) => <div key={k} className="card p-4 text-sm"><p className="font-semibold">{k}</p><p className="mt-1 text-slate-600 dark:text-slate-400">{v}</p></div>)}
      </div>
      <p className="mt-4 text-xs text-slate-500">Nguồn đối chiếu: <a className="underline" href="https://vstep.vnu.edu.vn/test-format/" target="_blank" rel="noreferrer">VNU · Test format</a>, <a className="underline" href="https://hvnh.edu.vn/bavts/vi/tieng-anh-vstep/dinh-dang-de-thi-129.html" target="_blank" rel="noreferrer">Học viện Ngân hàng · Định dạng đề thi</a> (theo Quyết định 729/QĐ-BGDĐT ngày 11/03/2015), <a className="underline" href="https://aceofenglish.com/vstep/thang-diem-vstep-b1-b2-c1" target="_blank" rel="noreferrer">Ace of English · Thang điểm</a>.</p>
    </div>
  );
}

const KIND_VI: Record<Resource['kind'], string> = { official: 'Chính thức / đơn vị tổ chức', practice: 'Trang luyện VSTEP', esl: 'Nghe B1 bổ trợ (ESL)', unreachable: 'Không mở được khi kiểm tra' };

export function SourcesPage() {
  const groups = (['official', 'practice', 'esl', 'unreachable'] as const).map((k) => ({ k, items: RESOURCES.filter((r) => r.kind === k) }));
  return (
    <div>
      <PageHeader title="Tài liệu & nguồn dữ liệu" />
      <Notice className="mb-4">Mọi liên kết ngoài chỉ là link: ứng dụng không sao chép đề, audio hay transcript của trang khác và không gọi API riêng của họ. Mô tả dựa trên những gì công cụ kiểm tra đọc được ngày 01/12/2026; chưa ai làm hay nghe thử từng bài.</Notice>
      {groups.map(({ k, items }) => (
        <section key={k} className="mb-8">
          <h2 className="mb-2 text-lg font-semibold">{KIND_VI[k]} ({items.length})</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map((r) => (
              <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="card block p-4 text-sm hover:border-indigo-300 dark:hover:border-indigo-700">
                <p className="flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-300">{r.title}<ExternalLink className="h-3.5 w-3.5" /></p>
                <p className="mt-1 flex flex-wrap gap-1"><Badge tone={r.kind === 'official' ? 'green' : r.kind === 'unreachable' ? 'red' : 'slate'}>{r.kind === 'official' ? 'chính thức' : r.kind === 'unreachable' ? 'không mở được' : r.kind === 'practice' ? 'luyện VSTEP' : 'bổ trợ ESL'}</Badge><Badge>{r.provider}</Badge><Badge>{r.level}</Badge>{r.minutes ? <Badge>~{r.minutes} phút</Badge> : null}<Badge>{r.audio === true ? 'có audio' : r.audio === false ? 'không audio' : 'audio: chưa xác nhận'}</Badge><Badge>{r.vietnamese ? 'có tiếng Việt' : 'không có tiếng Việt'}</Badge></p>
                <p className="mt-2"><b>Mục tiêu:</b> {r.goalVi}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-400"><b>Vì sao hợp:</b> {r.whyVi}</p>
                <p className="mt-1 text-xs text-slate-500"><b>Truy cập:</b> {r.access}</p>
                <p className="text-xs text-slate-500"><b>Bản quyền:</b> {r.reuse}</p>
                <p className="text-xs text-slate-500"><b>Đã kiểm tra:</b> {r.check}</p>
              </a>
            ))}
          </div>
        </section>
      ))}
      <h2 className="mb-2 mt-8 text-lg font-semibold">Nguồn học liệu trong website</h2>
      <div className="card space-y-3 p-4 text-sm leading-6">
        <p><b>Học liệu VSTEP viết riêng cho dự án (CC0)</b>: 2 đề Listening (35 câu), 2 đề Reading (40 câu), 10 đề Writing Task 1, 10 đề Writing Task 2 (chủ đề điều chỉnh từ kho đề IELTS cũ), 10 bộ Speaking đủ 3 phần, bài kiểm tra đầu vào, lời giải tiếng Việt, hướng dẫn. Soạn với hỗ trợ của AI; kiểm tra tự động (đáp án, bằng chứng, định dạng) nhưng <b>chưa có giáo viên hay người bản ngữ duyệt</b>. Đây <b>không phải đề thi VSTEP chính thức</b> và không do đơn vị tổ chức thi xác nhận.</p>
        <p><b>Audio Listening</b>: tạo bằng Kokoro-82M (Apache-2.0) từ kịch bản tự soạn — giọng đọc máy, chưa có người nghe và duyệt chất lượng.</p>
        <p><b>Từ vựng, ngữ pháp, câu hỏi Speaking Part 1 (tái sử dụng)</b>: <a className="underline" href="https://github.com/Luxshan2000/ielts-prep" target="_blank" rel="noreferrer">BandReady core-en pack</a> (Luxshan2000/ielts-prep, <b>CC0-1.0</b>), kèm nghĩa tiếng Việt viết riêng. Nguồn tự công bố soạn với hỗ trợ mô hình ngôn ngữ lớn.</p>
        <p><b>Kho IELTS lưu trữ</b>: dữ liệu IELTS (BandReady CC0 và <a className="underline" href="https://github.com/LuchoBazz/ielts-ai-dataset" target="_blank" rel="noreferrer">IELTS AI Dataset</a>, <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, tác giả LuchoBazz và cộng sự) vẫn nằm trong thư mục dữ liệu của dự án và trong tag <code>ielts-v1.1</code> nhưng không xuất hiện trong lộ trình VSTEP. Giấy phép và ghi nguồn được giữ nguyên trong thư mục <code>licenses/</code>.</p>
        <p className="text-slate-500">VSTEP là kỳ thi của Việt Nam do các đơn vị được Bộ Giáo dục và Đào tạo cho phép tổ chức. Website này độc lập, không liên kết hay được các đơn vị đó xác nhận. Mọi điểm hiển thị là ước lượng phục vụ luyện tập.</p>
      </div>
    </div>
  );
}

export function NotFound() {
  return <Empty title="Không tìm thấy trang"><Link to="/" className="underline">Về trang tổng quan</Link></Empty>;
}
