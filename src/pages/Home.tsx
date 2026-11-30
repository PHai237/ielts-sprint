import { ArrowRight, CalendarDays, CircleCheck, Circle, ClipboardCheck, ExternalLink, Play, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Empty, Notice, PageHeader, Progress, Stat, cx } from '../components/ui';
import { overallBand } from '../lib/bands';
import { buildPlan, countdown, currentDay, examTimestamp, formatVnDate, isTaskDone, vnDate, type PlanDay } from '../lib/plan';
import { skillSummaries, weaknesses } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link } from '../lib/router';
import { RESOURCES, resourceById, type Resource } from '../content/resources';
import { setState, useAppState } from '../lib/store';
import type { State } from '../lib/storage';
import { SKILL_VI } from './Mistakes';

export const OFFICIAL_LINKS = [
  { title: 'British Council — đề luyện thi miễn phí', url: 'https://takeielts.britishcouncil.org/prepare/ielts-free-practice-mock-tests', note: 'Đề mẫu chính thức của British Council (làm trên website của họ).' },
  { title: 'IDP — đề luyện thi miễn phí', url: 'https://ielts.idp.com/prepare/article-free-practice-tests', note: 'Đề mẫu và bài luyện của IDP.' },
  { title: 'IELTS.org — chấm điểm chi tiết', url: 'https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail', note: 'Cách tính band, quy tắc làm tròn Overall, tiêu chí Writing/Speaking.' },
  { title: 'IELTS.org — tài liệu ôn luyện', url: 'https://ielts.org/take-a-test/preparation-resources', note: 'Tổng hợp tài liệu chính thức.' },
];

function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

function latestBands(s: State) {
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
  const bands = latestBands(s);
  const latestMock = [...s.mocks].sort((a, b) => b.startedAt - a.startedAt)[0];
  const overall = overallBand({ listening: latestMock?.listening?.band, reading: latestMock?.reading?.band, writing: latestMock?.writing?.band, speaking: latestMock?.speaking?.band });
  const diagDone = s.attempts.some((a) => a.mode === 'diagnostic');
  const pct = (k: keyof typeof sums) => (sums[k].answered ? `${Math.round((sums[k].correct / sums[k].answered) * 100)}%` : '—');
  return (
    <div>
      <PageHeader title={`Xin chào${s.settings.name ? `, ${s.settings.name}` : ''}`} subtitle={`IELTS ${s.settings.format === 'academic' ? 'Academic' : 'General Training'} · thi ngày ${s.settings.examDate.split('-').reverse().join('/')} lúc ${s.settings.examTime} (giờ Việt Nam)`} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <div className="card col-span-2 p-5 md:col-span-1">
          <Stat label="Còn lại đến ngày thi" value={cd.ms > 0 ? <>{cd.days} <span className="text-base font-normal">ngày</span> {cd.hours} <span className="text-base font-normal">giờ</span></> : vnDate(now) === s.settings.examDate ? 'Hôm nay thi!' : 'Đã qua ngày thi'} hint={`${cd.minutes} phút · đếm theo giờ Việt Nam`} />
        </div>
        <div className="card p-4 md:p-5"><Stat label="Mục tiêu" value={<span className="inline-flex items-center gap-2"><Target className="h-5 w-5 text-indigo-600" />{s.settings.targetBand.toFixed(1)}</span>} hint="Hiện tại khoảng 4.5 · mục tiêu luyện tập 5.5–6.0" /></div>
        <div className="card p-4 md:p-5"><Stat label="Overall gần nhất (thi thử)" value={overall ?? '—'} hint={overall === null ? 'Cần đủ band 4 kỹ năng' : 'Ước lượng, không chính thức'} /></div>
      </div>

      {!diagDone && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
          <div><p className="font-semibold text-indigo-900 dark:text-indigo-200">Bước đầu tiên: bài kiểm tra đầu vào (~60–90 phút)</p><p className="text-sm text-indigo-800/80 dark:text-indigo-300/80">Để biết dạng bài nào bạn hay sai và ưu tiên luyện đúng chỗ. Có thể làm từng phần, tạm dừng và quay lại.</p></div>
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
                    {sums[k].attempts === 0 && (k !== 'vocab' || Object.keys(s.vocab).length === 0) && bands[k as keyof typeof bands] === undefined ? '—' : k === 'writing' || k === 'speaking' ? (bands[k] !== undefined ? `Band ${bands[k]}` : `${sums[k].attempts} buổi`) : k === 'vocab' ? `${Object.values(s.vocab).filter((v) => v.box >= 4).length} từ đã thuộc` : bands[k as 'listening' | 'reading'] !== undefined ? `Band ${bands[k as 'listening' | 'reading']} ước lượng` : pct(k)}
                  </div>
                  <div className="text-xs text-slate-500">{k === 'writing' || k === 'speaking' ? 'band nhập từ đánh giá bên ngoài' : sums[k].answered === 0 ? 'Chưa làm bài' : k === 'vocab' ? `${sums.vocab.answered} câu trắc nghiệm` : `${sums[k].answered} câu đã làm${bands[k as 'listening' | 'reading'] !== undefined ? ' · band từ thi thử' : ''}`}</div>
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
            <h2 className="mb-2 text-sm font-semibold">Đề luyện chính thống</h2>
            <ul className="space-y-1.5 text-sm">{OFFICIAL_LINKS.slice(0, 2).map((l) => <li key={l.url}><a className="inline-flex items-center gap-1 text-indigo-700 hover:underline dark:text-indigo-300" href={l.url} target="_blank" rel="noreferrer">{l.title}<ExternalLink className="h-3.5 w-3.5" /></a></li>)}</ul>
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
  if (!day) return <div className="card p-4"><h2 className="text-sm font-semibold">Hôm nay</h2><p className="mt-2 text-sm text-slate-500">Ngày hôm nay nằm ngoài lộ trình 6 ngày. Kiểm tra ngày thi trong Cài đặt.</p></div>;
  const done = day.tasks.filter((t) => isTaskDone(state, day, t)).length;
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Nhiệm vụ hôm nay · Ngày {day.index > 6 ? 'thi' : day.index}: {day.title}</h2>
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
  'Xác nhận lại giờ thi, địa điểm, phòng thi và giờ phải có mặt trong email của trung tâm',
  'Đến sớm 30–45 phút; để điện thoại, đồng hồ ở khu gửi đồ',
  'Bút chì, tẩy (thi giấy) — kiểm tra quy định của trung tâm',
  'Listening: đọc trước câu hỏi, viết đúng chính tả, chú ý số ít/số nhiều',
  'Reading: không dừng quá lâu ở một câu; luôn điền đáp án, không bỏ trống',
  'Writing: làm Task 2 kỹ hơn (trọng số lớn hơn), kiểm tra số từ',
  'Speaking: trả lời đủ ý, mở rộng bằng lý do + ví dụ; xin nhắc lại câu hỏi nếu chưa nghe rõ',
];

export function PlanPage() {
  const s = useAppState();
  const now = useNow();
  const plan = buildPlan(s, now);
  const today = vnDate(now);
  return (
    <div>
      <PageHeader title="Lộ trình 6 ngày" subtitle="Tự điều chỉnh theo thời gian học mỗi ngày và các dạng bài bạn hay sai." />
      <div className="card mb-6 flex flex-wrap items-center gap-4 p-4">
        <label className="flex items-center gap-3 text-sm">Thời gian học mỗi ngày
          <input type="range" min={60} max={300} step={15} value={s.settings.dailyMinutes} onChange={(e) => setState((st) => ({ ...st, settings: { ...st.settings, dailyMinutes: Number(e.target.value) } }))} className="accent-indigo-600" aria-label="Thời gian học mỗi ngày" />
          <b className="tabular-nums">{(s.settings.dailyMinutes / 60).toFixed(2).replace(/\.?0+$/, '')} giờ</b>
        </label>
        <span className="text-xs text-slate-500">Khi thời gian ít, các việc phụ bị bỏ trước. Ngày trước thi luôn tối đa 2,5 giờ.</span>
      </div>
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
      <Notice className="mt-6">Lộ trình là gợi ý ôn tập, không đảm bảo đạt một band cụ thể. Ngày 6 cố ý nhẹ để bạn nghỉ ngơi trước ngày thi.</Notice>
    </div>
  );
}

export function SourcesPage() {
  return (
    <div>
      <PageHeader title="Tài liệu chính thống & nguồn dữ liệu" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {OFFICIAL_LINKS.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="card block p-4 hover:border-indigo-300 dark:hover:border-indigo-700">
            <p className="flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-300">{l.title}<ExternalLink className="h-3.5 w-3.5" /></p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{l.note}</p>
          </a>
        ))}
      </div>
      <h2 className="mb-2 mt-8 text-lg font-semibold">Bài luyện nghe bổ sung đã chọn lọc ({RESOURCES.length})</h2>
      <Notice className="mb-3">Chỉ là link và mô tả do dự án viết; không sao chép audio hay đề. Mục tiêu bài được gợi ý từ tiêu đề/mô tả trên trang, chưa nghe từng bài. Mức CEFR (A2, B1…) là nhãn của nhà cung cấp, <b>không</b> tương đương một band IELTS cố định. Bài chưa xác minh được ghi rõ.</Notice>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {RESOURCES.map((r) => (
          <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="card block p-4 text-sm hover:border-indigo-300 dark:hover:border-indigo-700">
            <p className="flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-300">{r.title}<ExternalLink className="h-3.5 w-3.5" /></p>
            <p className="mt-1 flex flex-wrap gap-1"><Badge tone={r.kind === 'official' ? 'green' : 'slate'}>{r.kind === 'official' ? 'chính thống' : 'bổ trợ ESL'}</Badge><Badge>{r.provider}</Badge><Badge>{r.level}</Badge>{r.minutes ? <Badge>~{r.minutes} phút</Badge> : null}<Badge>{r.audio === true ? 'có audio' : r.audio === false ? 'không audio' : 'audio: chưa xác nhận'}</Badge><Badge>{r.vietnamese ? 'có tiếng Việt' : 'không có lời giải tiếng Việt'}</Badge></p>
            <p className="mt-2"><b>Mục tiêu:</b> {r.goalVi}</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400"><b>Vì sao hợp:</b> {r.whyVi}</p>
            <p className="mt-1 text-xs text-slate-500"><b>Truy cập:</b> {r.access}</p>
            <p className="text-xs text-slate-500"><b>Bản quyền:</b> {r.reuse}</p>
            <p className="text-xs text-slate-500"><b>Đã kiểm tra:</b> {r.check}</p>
          </a>
        ))}
      </div>
      <Notice className="mt-6">Nên làm ít nhất một đề mẫu chính thức trên các trang trên trước ngày thi để quen giao diện và độ khó thật. Website này không sao chép đề có bản quyền.</Notice>
      <h2 className="mb-2 mt-8 text-lg font-semibold">Nguồn học liệu trong website</h2>
      <div className="card space-y-3 p-4 text-sm leading-6">
        <p><b>BandReady core-en pack</b> — <a className="underline" href="https://github.com/Luxshan2000/ielts-prep" target="_blank" rel="noreferrer">Luxshan2000/ielts-prep</a>, thư mục <code>content/</code>, giấy phép <b>CC0-1.0</b>. Bài đọc, kịch bản nghe, đề Writing + bài mẫu, câu hỏi Speaking, từ vựng, ngữ pháp. Nguồn tự công bố: soạn với sự hỗ trợ của mô hình ngôn ngữ lớn và được người biên tập lại; là nội dung luyện tập nguyên bản, <b>không phải đề thi IELTS thật</b>.</p>
        <p><b>IELTS AI Dataset</b> — <a className="underline" href="https://github.com/LuchoBazz/ielts-ai-dataset" target="_blank" rel="noreferrer">LuchoBazz/ielts-ai-dataset</a>, giấy phép <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, tác giả LuchoBazz và cộng sự. Dùng phần Listening có file MP3 (giọng đọc tổng hợp). Thay đổi: chuyển định dạng JSON, nén audio 64 kbps mono, bỏ nhóm câu hỏi bản đồ không có hình, bỏ section thiếu audio, bổ sung và sửa vị trí câu chứa đáp án. Đây là <b>dữ liệu do AI tạo</b>, không phải đề thật. Nguồn cung cấp nội dung theo giấy phép, không bảo đảm độ chính xác.</p>
        <p><b>Nội dung viết riêng cho dự án (CC0)</b>: nghĩa tiếng Việt của từ vựng, tóm tắt ngữ pháp tiếng Việt, hướng dẫn Writing/Speaking, mẹo theo dạng câu hỏi, lộ trình.</p>
        <p className="text-slate-500">IELTS là nhãn hiệu của British Council, IDP: IELTS Australia và Cambridge University Press & Assessment. Website này độc lập, không liên kết hay được các đơn vị trên xác nhận. Mọi band hiển thị là ước lượng phục vụ luyện tập.</p>
      </div>
      <h2 className="mb-2 mt-8 text-lg font-semibold">Quy đổi điểm</h2>
      <div className="card p-4 text-sm leading-6">
        <p>Overall = trung bình 4 kỹ năng, làm tròn đến 0.5 gần nhất; .25 làm tròn lên .5, .75 làm tròn lên số nguyên kế tiếp (theo ielts.org).</p>
        <p className="mt-2">Bảng quy đổi Listening/Reading đi qua đúng các mốc ielts.org công bố (Listening 16→5, 23→6, 30→7, 35→8; Academic Reading 15→5, 23→6, 30→7, 35→8; General Training Reading 15→4, 23→5, 30→6, 35→7). Các mức ở giữa theo bảng tham khảo phổ biến — ngưỡng thật thay đổi theo từng đề, nên kết quả chỉ là ước lượng.</p>
      </div>
    </div>
  );
}

export function NotFound() {
  return <Empty title="Không tìm thấy trang"><Link to="/" className="underline">Về trang tổng quan</Link></Empty>;
}
