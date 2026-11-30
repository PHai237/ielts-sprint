import { ArrowRight, CircleCheck, Circle, Download, GraduationCap, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Badge, Modal, Notice, PageHeader, cx } from '../components/ui';
import { isValidBand, overallBand, percent } from '../lib/bands';
import { reviewedQuestions } from '../lib/contentQuality';
import { useData } from '../lib/data';
import { weaknesses } from '../lib/progress';
import { qtypeVi } from '../lib/qtypes';
import { Link, navigate } from '../lib/router';
import { setState, useAppState } from '../lib/store';
import { exportState, lastSaveError, parseImport, replaceState, resetState, type Settings, type Skill } from '../lib/storage';
import { SKILL_VI } from './Mistakes';
import { createMock, deleteMock, saveMockPart } from './mockStore';

const updateSettings = (patch: Partial<Settings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));

function SettingsFields() {
  const { settings } = useAppState();
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className="text-sm">Tên hiển thị (tuỳ chọn)<input className="input mt-1" value={settings.name} onChange={(e) => updateSettings({ name: e.target.value })} placeholder="Ví dụ: Minh" /></label>
      <fieldset className="text-sm"><legend className="mb-1">Loại bài thi</legend>
        <div className="flex gap-2">{(['academic', 'general_training'] as const).map((f) => (
          <button key={f} type="button" onClick={() => updateSettings({ format: f })} className={cx('btn flex-1', settings.format === f ? 'btn-primary' : 'btn-outline')} aria-pressed={settings.format === f}>{f === 'academic' ? 'Academic' : 'General Training'}</button>
        ))}</div>
      </fieldset>
      <label className="text-sm">Ngày thi<input type="date" className="input mt-1" value={settings.examDate} onChange={(e) => e.target.value && updateSettings({ examDate: e.target.value })} /></label>
      <label className="text-sm">Giờ bắt đầu thi (giờ Việt Nam)<input type="time" className="input mt-1" value={settings.examTime} onChange={(e) => e.target.value && updateSettings({ examTime: e.target.value })} /></label>
      <label className="text-sm">Band mục tiêu
        <select className="input mt-1" value={settings.targetBand} onChange={(e) => updateSettings({ targetBand: Number(e.target.value) })}>{[5, 5.5, 6, 6.5].map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}</select>
      </label>
      <label className="text-sm">Thời gian học mỗi ngày
        <select className="input mt-1" value={settings.dailyMinutes} onChange={(e) => updateSettings({ dailyMinutes: Number(e.target.value) })}>{[90, 120, 150, 180, 210, 240, 300].map((m) => <option key={m} value={m}>{(m / 60).toString().replace('.', ',')} giờ</option>)}</select>
      </label>
    </div>
  );
}

export function Onboarding() {
  const finish = (to: string) => { setState((s) => ({ ...s, onboarded: true })); navigate(to, true); };
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-2xl p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white"><GraduationCap className="h-5 w-5" /></span>
          <div><h1 className="text-xl font-semibold">IELTS Sprint 5.5</h1><p className="text-sm text-slate-500">Ôn cấp tốc 6 ngày · mục tiêu 5.5–6.0</p></div></div>
        <SettingsFields />
        <Notice className="mt-5">Tiến độ chỉ lưu trên trình duyệt này (không có tài khoản, không gửi dữ liệu đi đâu). Có thể xuất/nhập file tiến độ trong Cài đặt.</Notice>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="btn btn-outline" onClick={() => finish('/')}>Vào trang tổng quan</button>
          <button className="btn btn-primary" onClick={() => finish('/diagnostic')}>Làm bài kiểm tra đầu vào<ArrowRight className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const s = useAppState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const manifest = useData('manifest');
  const download = () => {
    const blob = new Blob([exportState(s)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ielts-sprint-tien-do-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try { replaceState(parseImport(await f.text())); setMsg({ tone: 'ok', text: 'Đã nhập tiến độ.' }); } catch (e) { setMsg({ tone: 'warn', text: e instanceof Error ? e.message : 'Lỗi nhập file' }); }
  };
  return (
    <div>
      <PageHeader title="Cài đặt" />
      <div className="card mb-6 p-5"><SettingsFields />
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-sm">Giao diện<select className="input mt-1" value={s.settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as Settings['theme'] })}><option value="system">Theo hệ thống</option><option value="light">Sáng</option><option value="dark">Tối</option></select></label>
          <label className="text-sm">Ngôn ngữ giải thích đáp án<select className="input mt-1" value={s.settings.explainLang} onChange={(e) => updateSettings({ explainLang: e.target.value as 'vi' | 'en' })}><option value="vi">Tiếng Việt (kèm bản tiếng Anh)</option><option value="en">Tiếng Anh (kèm tóm tắt tiếng Việt)</option></select></label>
        </div>
      </div>
      <div className="card mb-6 p-5">
        <h2 className="font-semibold">Dữ liệu tiến độ</h2>
        <p className="mt-1 text-sm text-slate-500">Lưu trên thiết bị này ({s.attempts.length} bài đã làm, {Object.keys(s.mistakes).length} lỗi sai). Không đồng bộ giữa các thiết bị — dùng xuất/nhập file để chuyển.</p>
        {lastSaveError() && <Notice tone="warn" className="mt-2">Không lưu được: {lastSaveError()}</Notice>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-outline" onClick={download}><Download className="h-4 w-4" />Xuất file JSON</button>
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" />Nhập file JSON</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          <button className="btn btn-ghost text-rose-600" onClick={() => setConfirmReset(true)}><Trash2 className="h-4 w-4" />Xoá toàn bộ tiến độ</button>
        </div>
        {msg && <Notice tone={msg.tone} className="mt-3">{msg.text}</Notice>}
      </div>
      {manifest.status === 'ready' && (
        <div className="card p-5 text-sm">
          <h2 className="mb-2 font-semibold">Ngân hàng học liệu (đã kiểm tra khi import)</h2>
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <li>Reading: <b>{manifest.data.counts.readingQuestions}</b> câu / {manifest.data.counts.readingPassages} bài</li>
            <li>Listening: <b>{manifest.data.counts.listeningQuestions}</b> câu / {manifest.data.counts.listeningParts} part ({manifest.data.counts.listeningQuestionsWithAudioFile} câu có file audio)</li>
            <li>Writing: <b>{manifest.data.counts.writingPrompts}</b> đề</li>
            <li>Speaking: <b>{manifest.data.counts.speakingSets}</b> bộ câu hỏi</li>
            <li>Từ vựng: <b>{manifest.data.counts.vocabEntries}</b> mục</li>
            <li>Ngữ pháp: <b>{manifest.data.counts.grammarItems}</b> câu / {manifest.data.counts.grammarPoints} chủ điểm</li>
          </ul>
          <p className="mt-2 text-xs text-slate-500">Đã loại {manifest.data.excluded.length} mục không đạt kiểm tra. Dữ liệu tạo lúc {new Date(manifest.data.builtAt).toLocaleString('vi-VN')}. <Link to="/sources" className="underline">Nguồn & giấy phép</Link></p>
        </div>
      )}
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Xoá toàn bộ tiến độ?">
        <p className="text-sm">Mọi bài làm, sổ lỗi sai, bài viết và cài đặt trên thiết bị này sẽ bị xoá. Nên xuất file trước.</p>
        <div className="mt-4 flex justify-end gap-2"><button className="btn btn-outline" onClick={() => setConfirmReset(false)}>Huỷ</button><button className="btn bg-rose-600 text-white hover:bg-rose-700" onClick={() => { resetState(); setConfirmReset(false); navigate('/', true); }}>Xoá</button></div>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ diagnostic */
export function DiagnosticPage() {
  const s = useAppState();
  const reading = useData('reading');
  const writing = useData('writing');
  const speaking = useData('speaking');
  const diag = s.attempts.filter((a) => a.mode === 'diagnostic');
  const has = (k: Skill) => diag.some((a) => a.skill === k);
  const gt = s.settings.format === 'general_training';
  const rp = reading.status === 'ready' ? reading.data.passages.find((p) => p.format === s.settings.format && p.difficulty === 'easy' && p.groups.reduce((n, g) => n + g.questions.length, 0) <= 15) ?? reading.data.passages.find((p) => p.format === s.settings.format && p.difficulty === 'easy') : undefined;
  const wp = writing.status === 'ready' ? writing.data.find((w) => w.task === 'task2' && w.difficulty <= 1) ?? writing.data.find((w) => w.task === 'task2') : undefined;
  const sp = speaking.status === 'ready' ? speaking.data[0] : undefined;
  const steps = [
    { skill: 'listening' as Skill, title: 'Listening · Part 1 (10 câu)', detail: 'Điền form: tên, số, ngày tháng. ~10 phút.', to: '/listening/lt_test_1?part=1&mode=diagnostic' },
    { skill: 'reading' as Skill, title: `Reading · 1 bài ${gt ? 'General Training' : 'Academic'} dễ`, detail: `${rp ? rp.groups.reduce((n, g) => n + g.questions.length, 0) : '~13'} câu. ~20 phút.`, to: rp ? `/reading/p/${rp.id}?mode=diagnostic` : '/reading' },
    { skill: 'grammar' as Skill, title: 'Ngữ pháp & từ vựng · 15 câu', detail: 'Mạo từ, số nhiều, thì, giới từ, từ nối. ~10 phút.', to: '/grammar/mix?mode=diagnostic' },
    { skill: 'writing' as Skill, title: 'Writing · 1 đoạn essay ngắn', detail: 'Viết 20 phút, tự đánh giá bằng checklist hoặc gửi AI chấm.', to: wp ? `/writing/${wp.id}?mode=diagnostic` : '/writing' },
    { skill: 'speaking' as Skill, title: 'Speaking · Part 1 (4–5 câu, ghi âm)', detail: 'Nghe lại và tự đánh giá. ~10 phút.', to: sp ? `/speaking/${sp.id}?part=1&mode=diagnostic` : '/speaking' },
  ];
  const done = steps.filter((x) => has(x.skill)).length;
  const scored = (['listening', 'reading', 'grammar'] as Skill[]).map((k) => {
    const as = diag.filter((a) => a.skill === k);
    const c = as.reduce((n, a) => n + a.correct, 0);
    const t = as.reduce((n, a) => n + a.total, 0);
    return { k, c, t };
  });
  const weak = weaknesses({ ...s, attempts: diag }, 4);
  return (
    <div>
      <PageHeader title="Kiểm tra đầu vào" subtitle="5 phần ngắn, làm theo thứ tự nào cũng được. Có thể dừng và quay lại — bài đang làm được lưu tự động." />
      <Notice className="mb-5">Đây là đánh giá <b>sơ bộ</b> để chọn trọng tâm ôn tập. Kết quả không được quy đổi thành band IELTS, vì một bài ngắn không đủ để ước lượng band một cách đáng tin cậy.</Notice>
      <ol className="space-y-3">
        {steps.map((x, i) => (
          <li key={x.skill}>
            <Link to={x.to} className="card flex items-center gap-4 p-4 hover:border-indigo-300 dark:hover:border-indigo-700">
              {has(x.skill) ? <CircleCheck className="h-6 w-6 shrink-0 text-emerald-600" /> : <Circle className="h-6 w-6 shrink-0 text-slate-300" />}
              <div className="min-w-0 flex-1"><p className="font-medium">Bước {i + 1}: {x.title}</p><p className="text-sm text-slate-500">{x.detail}</p></div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </li>
        ))}
      </ol>
      <div className="card mt-6 p-5">
        <h2 className="font-semibold">Kết quả sơ bộ ({done}/5 phần)</h2>
        {done === 0 ? <p className="mt-2 text-sm text-slate-500">Chưa có kết quả — hãy làm ít nhất một phần.</p> : (
          <>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {scored.map(({ k, c, t }) => <div key={k} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><p className="text-xs uppercase text-slate-500">{SKILL_VI[k]}</p><p className="text-xl font-semibold">{t ? `${c}/${t} · ${percent(c, t)}%` : '—'}</p></div>)}
            </div>
            <h3 className="mb-1 mt-4 text-sm font-semibold">Dạng bài sai nhiều nhất</h3>
            {weak.length ? <ul className="space-y-1 text-sm">{weak.map((w) => <li key={w.skill + w.qtype}>{SKILL_VI[w.skill]} · {qtypeVi(w.qtype)} — sai {w.total - w.correct}/{w.total}</li>)}</ul> : <p className="text-sm text-slate-500">Chưa đủ câu để xếp hạng.</p>}
            <h3 className="mb-1 mt-4 text-sm font-semibold">Gợi ý ưu tiên</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {scored.filter((x) => x.t).sort((a, b) => a.c / a.t - b.c / b.t).slice(0, 1).map((x) => <li key={x.k}>Kỹ năng yếu nhất trong phần có chấm: <b>{SKILL_VI[x.k]}</b> — lộ trình đã thêm bài luyện ưu tiên cho dạng bài bạn sai nhiều.</li>)}
              <li>Writing và Speaking: dùng checklist tự đánh giá; muốn có band ước lượng thì gửi bài/bản ghi cho giáo viên hoặc công cụ AI.</li>
              <li>Xem chi tiết từng câu sai trong <Link to="/mistakes" className="underline">Sổ lỗi sai</Link>.</li>
            </ul>
            <Link to="/plan" className="btn btn-primary mt-4">Xem lộ trình đã điều chỉnh</Link>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ mock hub */
export function MockHub() {
  const s = useAppState();
  const listening = useData('listening');
  const reading = useData('reading');
  const mocks = [...s.mocks].sort((a, b) => b.startedAt - a.startedAt);
  const current = mocks[0];
  const lTests = listening.status === 'ready' ? listening.data.tests.filter((t) => t.questionCount === 40) : [];
  const rTests = reading.status === 'ready' ? reading.data.tests.filter((t) => t.format === s.settings.format && t.questionCount === 40) : [];
  const lReviewed = (id: string) => listening.status === 'ready' && reviewedQuestions(listening.data.parts.filter((p) => listening.data.tests.find((t) => t.id === id)?.partIds.includes(p.id)).flatMap((p) => p.groups.flatMap((g) => g.questions)));
  const rReviewed = (id: string) => reading.status === 'ready' && reviewedQuestions(reading.data.passages.filter((p) => reading.data.tests.find((t) => t.id === id)?.passageIds.includes(p.id)).flatMap((p) => p.groups.flatMap((g) => g.questions)));
  lTests.sort((a, b) => Number(lReviewed(b.id)) - Number(lReviewed(a.id)));
  rTests.sort((a, b) => Number(rReviewed(b.id)) - Number(rReviewed(a.id)));
  const [lPick, setLPick] = useState('');
  const [rPick, setRPick] = useState('');
  const [wBand, setWBand] = useState('');
  const [sBand, setSBand] = useState('');
  const usedL = new Set(s.mocks.map((m) => m.listening?.testId));
  const usedR = new Set(s.mocks.map((m) => m.reading?.testId));
  const lId = lPick || lTests.find((t) => !usedL.has(t.id))?.id || lTests[0]?.id || '';
  const rId = rPick || rTests.find((t) => !usedR.has(t.id))?.id || rTests[0]?.id || '';
  return (
    <div>
      <PageHeader title="Thi thử" subtitle="Một bài thi thử đủ 4 kỹ năng, bấm giờ theo format thật. Không hiện đáp án trước khi nộp." actions={<button className="btn btn-primary" onClick={() => createMock()}>Bắt đầu bài thi thử mới</button>} />
      <Notice className="mb-5">Listening/Reading được chấm tự động; chỉ đề đủ 40 câu đã kiểm định đáp án mới quy đổi band ước lượng. Đề bổ sung chưa kiểm định đủ chỉ có số câu đúng. Writing/Speaking: nhập band từ đánh giá bên ngoài (giáo viên, AI). Overall chỉ hiện khi đủ cả 4 kỹ năng.</Notice>
      {!current ? <div className="card p-6 text-center"><p className="font-medium">Chưa có bài thi thử nào.</p><p className="mt-1 text-sm text-slate-500">Nên làm vào Ngày 5 của lộ trình, trong một buổi liên tục ~3 giờ.</p></div> : (
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Bài thi thử · {new Date(current.startedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</h2>
            <Badge tone={overallBand({ listening: current.listening?.band, reading: current.reading?.band, writing: current.writing?.band, speaking: current.speaking?.band }) !== null ? 'green' : 'slate'}>
              Overall: {overallBand({ listening: current.listening?.band, reading: current.reading?.band, writing: current.writing?.band, speaking: current.speaking?.band }) ?? 'chưa đủ 4 kỹ năng'}
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <MockStep title="1 · Listening (40 câu, ~30–40 phút)" result={current.listening ? `${current.listening.raw}/${current.listening.total} → band ước lượng ${current.listening.band ?? '—'}` : undefined}>
              <select className="input py-1.5" value={lId} onChange={(e) => setLPick(e.target.value)} aria-label="Chọn đề Listening">{lTests.map((t) => <option key={t.id} value={t.id}>{t.title}{!lReviewed(t.id) ? ' (bổ sung, không band)' : ''}{usedL.has(t.id) ? ' (đã làm)' : ''}</option>)}</select>
              <Link className="btn btn-primary" to={`/listening/${lId}?mode=mock&mock=${current.id}`}>Làm</Link>
            </MockStep>
            <MockStep title="2 · Reading (40 câu, 60 phút)" result={current.reading ? `${current.reading.raw}/${current.reading.total} → band ước lượng ${current.reading.band ?? '—'} (${current.reading.format === 'academic' ? 'Academic' : 'GT'})` : undefined}>
              <select className="input py-1.5" value={rId} onChange={(e) => setRPick(e.target.value)} aria-label="Chọn đề Reading">{rTests.map((t) => <option key={t.id} value={t.id}>{t.title}{!rReviewed(t.id) ? ' (bổ sung, không band)' : ''}{usedR.has(t.id) ? ' (đã làm)' : ''}</option>)}</select>
              <Link className="btn btn-primary" to={`/reading/t/${rId}?mode=mock&mock=${current.id}`}>Làm</Link>
            </MockStep>
            <MockStep title="3 · Writing (2 tasks, 60 phút)" result={current.writing ? `band ${current.writing.band} (nhập ngoài)` : undefined}>
              <Link className="btn btn-primary" to={`/mock/writing?mock=${current.id}`}>Làm</Link>
              <BandInput value={wBand} onChange={setWBand} onSave={(b) => saveMockPart(current.id, 'writing', { band: b })} label="hoặc nhập band" />
            </MockStep>
            <MockStep title="4 · Speaking (3 parts, 11–14 phút)" result={current.speaking ? `band ${current.speaking.band} (nhập ngoài)` : undefined}>
              <Link className="btn btn-primary" to={`/mock/speaking?mock=${current.id}`}>Làm</Link>
              <BandInput value={sBand} onChange={setSBand} onSave={(b) => saveMockPart(current.id, 'speaking', { band: b })} label="hoặc nhập band" />
            </MockStep>
          </div>
          <button className="btn btn-ghost mt-4 text-xs text-rose-600" onClick={() => deleteMock(current.id)}><Trash2 className="h-3.5 w-3.5" />Xoá bài thi thử này</button>
        </div>
      )}
      {mocks.length > 1 && (
        <div className="card mt-6 p-4">
          <h2 className="mb-2 text-sm font-semibold">Các lần thi thử trước</h2>
          <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th>Ngày</th><th>L</th><th>R</th><th>W</th><th>S</th><th>Overall</th></tr></thead>
            <tbody>{mocks.slice(1).map((m) => <tr key={m.id} className="border-t border-slate-100 dark:border-slate-800"><td className="py-1">{new Date(m.startedAt).toLocaleDateString('vi-VN')}</td><td>{m.listening?.band ?? '—'}</td><td>{m.reading?.band ?? '—'}</td><td>{m.writing?.band ?? '—'}</td><td>{m.speaking?.band ?? '—'}</td><td>{overallBand({ listening: m.listening?.band, reading: m.reading?.band, writing: m.writing?.band, speaking: m.speaking?.band }) ?? '—'}</td></tr>)}</tbody></table>
        </div>
      )}
    </div>
  );
}

function MockStep({ title, result, children }: { title: string; result?: string | undefined; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
      <div className="mb-2 flex items-center justify-between gap-2"><p className="font-medium">{title}</p>{result ? <CircleCheck className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-slate-300" />}</div>
      {result && <p className="mb-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300">{result}</p>}
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function BandInput({ value, onChange, onSave, label }: { value: string; onChange: (v: string) => void; onSave: (b: number) => void; label: string }) {
  const b = Number(value);
  const ok = value !== '' && isValidBand(b);
  return (
    <span className="flex items-center gap-1 text-xs text-slate-500">{label}
      <input className="input w-20 py-1" inputMode="decimal" placeholder="5.5" value={value} onChange={(e) => onChange(e.target.value.replace(',', '.'))} aria-label={label} />
      <button className="btn btn-outline px-2 py-1 text-xs" disabled={!ok} onClick={() => { onSave(b); onChange(''); }}>Lưu</button>
    </span>
  );
}
