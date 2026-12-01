import { Check, Flag, Lightbulb, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { asset } from '../lib/base';
import { qtypeTip, qtypeVi } from '../lib/qtypes';
import type { Layout, Question, QuestionGroup } from '../lib/schema';
import { DIAGNOSIS_VI, type GradeResult } from '../lib/scoring';
import { Badge, cx } from './ui';

export interface QuestionUIProps {
  answers: Record<string, string>;
  setAnswer: (id: string, v: string) => void;
  flags: string[];
  toggleFlag: (id: string) => void;
  review?: Record<string, GradeResult>;
  explainLang: 'vi' | 'en';
  locked?: boolean;
  /** reading: jump to the evidence in the passage */
  onEvidence?: (q: Question) => void;
  /** listening: text of the line where the answer is heard */
  cueText?: (q: Question) => string | undefined;
}

const sameOptions = (qs: Question[]) => qs.length > 1 && qs.every((q) => JSON.stringify(q.options) === JSON.stringify(qs[0]!.options));
const SEGMENTED = new Set(['true_false_not_given', 'yes_no_not_given']);

export function wordLimitLabel(q: Question) {
  if (!q.wordLimit) return null;
  const n = q.wordLimit.maxWords;
  return `Tối đa ${n} từ${q.wordLimit.numbersAllowed ? ' và/hoặc 1 số' : ''}`;
}

export function QuestionGroupView({ group, ...ui }: { group: QuestionGroup } & QuestionUIProps) {
  const first = group.questions[0]!;
  const last = group.questions[group.questions.length - 1]!;
  const shared = !SEGMENTED.has(group.qtype) && first.format === 'choice' && sameOptions(group.questions) && group.qtype !== 'multiple_choice';
  const tip = qtypeTip(group.qtype);
  return (
    <section className="mb-8" aria-label={`Câu ${first.number}–${last.number}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Questions {first.number}{last.number !== first.number ? `–${last.number}` : ''}</h3>
        <Badge tone="indigo">{qtypeVi(group.qtype)}</Badge>
      </div>
      {group.instructions && <p className="mb-2 text-sm italic text-slate-600 dark:text-slate-400">{group.instructions}</p>}
      {tip && !ui.locked && (
        <details className="mb-3 text-sm">
          <summary className="inline-flex cursor-pointer items-center gap-1 text-indigo-700 dark:text-indigo-300"><Lightbulb className="h-3.5 w-3.5" /> Mẹo làm dạng này</summary>
          <p className="mt-1 rounded-md bg-slate-100 px-3 py-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{tip}</p>
        </details>
      )}
      {group.layout && <LayoutView layout={group.layout} />}
      {shared && first.options && (
        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-900/60">
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {first.options.map((o) => (
              <li key={o.key} className="flex gap-2"><span className="w-8 shrink-0 font-semibold">{o.key}</span><span>{o.text !== o.key ? o.text : ''}</span></li>
            ))}
          </ul>
        </div>
      )}
      <ol className="space-y-3">
        {group.questions.map((q) => <QuestionItem key={q.id} q={q} shared={shared} qtype={group.qtype} {...ui} />)}
      </ol>
    </section>
  );
}

function QuestionItem({ q, shared, qtype, answers, setAnswer, flags, toggleFlag, review, explainLang, locked, onEvidence, cueText }: { q: Question; shared: boolean; qtype: string } & QuestionUIProps) {
  const value = answers[q.id] ?? '';
  const res = review?.[q.id];
  const flagged = flags.includes(q.id);
  const disabled = !!review || locked;
  let control: ReactNode;
  if (q.format === 'choice' && SEGMENTED.has(qtype)) {
    control = (
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={`Câu ${q.number}`}>
        {q.options!.map((o) => (
          <button key={o.key} role="radio" aria-checked={value === o.key} disabled={disabled}
            onClick={() => setAnswer(q.id, value === o.key ? '' : o.key)}
            className={cx('rounded-md border px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors', value === o.key ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500' : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300')}>
            {o.key}
          </button>
        ))}
      </div>
    );
  } else if (q.format === 'choice' && shared) {
    control = (
      <select className="input mt-2 max-w-xs" value={value} disabled={disabled} onChange={(e) => setAnswer(q.id, e.target.value)} aria-label={`Đáp án câu ${q.number}`}>
        <option value="">— Chọn —</option>
        {q.options!.map((o) => <option key={o.key} value={o.key}>{o.key}{o.text !== o.key && o.text.length < 60 ? ` · ${o.text}` : ''}</option>)}
      </select>
    );
  } else if (q.format === 'choice') {
    control = (
      <div className="mt-2 space-y-1.5" role="radiogroup" aria-label={`Câu ${q.number}`}>
        {q.options!.map((o) => (
          <label key={o.key} className={cx('flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm', value === o.key ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/40' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60', disabled && 'cursor-default')}>
            <input type="radio" className="mt-1 accent-indigo-600" name={q.id} checked={value === o.key} disabled={disabled} onChange={() => setAnswer(q.id, o.key)} />
            <span className="w-5 shrink-0 font-semibold">{o.key}</span>
            <span>{o.text}</span>
          </label>
        ))}
      </div>
    );
  }

  const textInput = (
    <input
      className={cx('input inline-block w-48 max-w-full px-2 py-1', res && (res.correct ? 'border-emerald-500' : 'border-rose-500'))}
      value={value}
      disabled={disabled}
      autoComplete="off" autoCapitalize="off" spellCheck={false}
      onChange={(e) => setAnswer(q.id, e.target.value)}
      aria-label={`Đáp án câu ${q.number}`}
    />
  );
  const gapCount = q.prompt.split('______').length - 1;
  const promptNode = q.format === 'text' && gapCount === 1
    ? <span className="whitespace-pre-line">{q.prompt.split('______')[0]}{textInput}{q.prompt.split('______')[1]}</span>
    : <span className="whitespace-pre-line">{q.prompt}</span>;

  return (
    <li id={`q-${q.id}`} className={cx('scroll-mt-24 rounded-lg border p-3', res ? (res.correct ? 'border-emerald-300 dark:border-emerald-900' : 'border-rose-300 dark:border-rose-900') : 'border-transparent')}>
      <div className="flex items-start gap-3">
        <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold', res ? (res.correct ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white') : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300')}>
          {res ? (res.correct ? <Check className="h-4 w-4" aria-label="Đúng" /> : <X className="h-4 w-4" aria-label="Sai" />) : q.number}
        </span>
        <div className="min-w-0 flex-1 text-[15px] leading-7">
          {promptNode}
          {q.format === 'text' && gapCount !== 1 && <div className="mt-2">{textInput}</div>}
          {control}
          {q.format === 'text' && wordLimitLabel(q) && !res && <div className="mt-1 text-xs text-slate-500">{wordLimitLabel(q)}</div>}
          {res && <ReviewBlock q={q} res={res} explainLang={explainLang} onEvidence={onEvidence} cue={cueText?.(q)} />}
        </div>
        {!res && !locked && (
          <button className={cx('btn btn-ghost px-2', flagged && 'text-amber-600 dark:text-amber-400')} onClick={() => toggleFlag(q.id)} aria-pressed={flagged} title="Đánh dấu xem lại" aria-label={`Đánh dấu câu ${q.number}`}>
            <Flag className={cx('h-4 w-4', flagged && 'fill-current')} />
          </button>
        )}
      </div>
    </li>
  );
}

function ReviewBlock({ q, res, explainLang, onEvidence, cue }: { q: Question; res: GradeResult; explainLang: 'vi' | 'en'; onEvidence?: (q: Question) => void; cue?: string }) {
  const correctText = q.accepted.map((a) => {
    const o = q.options?.find((x) => x.key === a);
    return o && o.text !== o.key ? `${a} (${o.text})` : a;
  });
  const wrongChoices = q.format === 'choice' ? (q.distractors ?? []).filter((d) => !q.accepted.includes(d.key)) : [];
  const viWrong = q.format === 'choice' ? (q.vi?.distractors ?? []).filter((d) => !q.accepted.includes(d.key)) : [];
  const v = q.vi;
  const vi = (
    <div className="space-y-1">
      {!res.correct && res.diagnoses.map((d) => <p key={d} className="text-rose-700 dark:text-rose-300">• {DIAGNOSIS_VI[d]}</p>)}
      {v && (
        <div className="space-y-1.5 rounded-md border border-indigo-200 bg-indigo-50/60 p-2 dark:border-indigo-900 dark:bg-indigo-950/30">
          <p>{v.explanation}</p>
          {v.evidenceMeaning && <p><b>Nghĩa của bằng chứng:</b> {v.evidenceMeaning}</p>}
          {v.keywords?.length ? <ul className="list-disc pl-5">{v.keywords.map((k) => <li key={k.en}><b>{k.en}</b>: {k.vi}</li>)}</ul> : null}
          {v.trap && <p><b>Bẫy:</b> {v.trap}</p>}
          {v.tip && <p><b>Mẹo:</b> {v.tip}</p>}
          <p className="text-[11px] text-slate-500">Lời giải tiếng Việt do AI hỗ trợ biên soạn, không phải bản chữa chính thức.</p>
        </div>
      )}
      {q.anchors?.length ? <p>Thông tin nằm ở <b>đoạn {q.anchors.map((a) => a.replace(/^p(\d+)$/, '$1')).join(', ')}</b>.</p> : null}
      {q.evidence && <p>Câu chứa đáp án: <q className="italic">{q.evidence}</q></p>}
      {cue && <p>Nghe ở câu thoại: <q className="italic">{cue}</q></p>}
      {q.accepted.length > 1 && q.format === 'text' && <p className="text-xs text-slate-500">Các cách viết được chấp nhận: {q.accepted.join(' / ')}</p>}
    </div>
  );
  const en = (q.explanation || q.trap) && (
    <div className="space-y-1 text-slate-600 dark:text-slate-400">
      {q.explanation && <p>{q.explanation}</p>}
      {q.trap && <p><b>Bẫy:</b> {q.trap}</p>}
    </div>
  );
  return (
    <div className="mt-2 space-y-2 rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-900/70">
      <p>
        {res.given ? <>Bạn trả lời: <b className={res.correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 line-through dark:text-rose-300'}>{res.given}</b> · </> : <span className="text-rose-700 dark:text-rose-300">Bỏ trống · </span>}
        Đáp án: <b className="text-emerald-700 dark:text-emerald-300">{correctText.join(' / ')}</b>
      </p>
      {q.format === 'choice' && qtypeTip(q.qtype) && q.qtype !== 'multiple_choice' && <p className="text-xs text-slate-500"><b>Dạng câu: {qtypeVi(q.qtype)}.</b> {qtypeTip(q.qtype)}</p>}
      {explainLang === 'vi' ? vi : en}
      {explainLang === 'vi' ? en && <details><summary className="cursor-pointer text-xs font-medium text-slate-500">Giải thích chi tiết từ nguồn (tiếng Anh)</summary><div className="mt-1">{en}</div></details> : <details><summary className="cursor-pointer text-xs font-medium text-slate-500">Tóm tắt tiếng Việt</summary><div className="mt-1">{vi}</div></details>}
      {(viWrong.length > 0 || wrongChoices.length > 0) && (
        <details>
          <summary className="cursor-pointer text-xs font-medium text-slate-500">Vì sao các phương án khác sai</summary>
          {viWrong.length > 0 && <ul className="mt-1 space-y-1">{viWrong.map((d) => <li key={d.key}><b>{d.key}:</b> {d.why}</li>)}</ul>}
          {wrongChoices.length > 0 && <ul className={viWrong.length ? 'mt-2 space-y-1 text-slate-500' : 'mt-1 space-y-1'}>{viWrong.length > 0 && <li className="text-xs">Bản gốc tiếng Anh:</li>}{wrongChoices.map((d) => <li key={d.key}><b>{d.key}:</b> {d.whyWrong}</li>)}</ul>}
        </details>
      )}
      {onEvidence && q.evidence && <button className="btn btn-outline px-2 py-1 text-xs" onClick={() => onEvidence(q)}>Xem bằng chứng trong bài</button>}
    </div>
  );
}

export function LayoutView({ layout }: { layout: Layout }) {
  const box = 'mb-4 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900';
  if (layout.kind === 'table') {
    return (
      <div className={cx(box, 'md-table overflow-x-auto')}>
        {layout.title && <p className="mb-2 font-semibold">{layout.title}</p>}
        <table><thead><tr>{layout.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{layout.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>
      </div>
    );
  }
  if (layout.kind === 'note') return <div className={box}>{layout.title && <p className="mb-1 font-semibold">{layout.title}</p>}<ul className="list-disc space-y-1 pl-5">{layout.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></div>;
  if (layout.kind === 'flow_chart') {
    return (
      <div className={box}>
        {layout.title && <p className="mb-2 font-semibold">{layout.title}</p>}
        <ol className="space-y-1">{layout.steps.map((s, i) => <li key={i} className="rounded border border-slate-200 px-2 py-1 text-center dark:border-slate-700">{s}{i < layout.steps.length - 1 && <div className="text-slate-400">↓</div>}</li>)}</ol>
      </div>
    );
  }
  if (layout.kind === 'diagram' || layout.kind === 'image') {
    return <figure className={box}>{'title' in layout && layout.title && <figcaption className="mb-2 font-semibold">{layout.title}</figcaption>}<img src={asset(layout.image)} alt={layout.alt} className="mx-auto max-h-96 w-full bg-white object-contain" /></figure>;
  }
  return <div className={cx(box, 'md-table overflow-x-auto')}><MarkdownTable text={layout.text} /></div>;
}

/** Renders the small markdown tables used by listening table-completion prompts. */
export function MarkdownTable({ text }: { text: string }) {
  const rows = text.trim().split('\n').filter((l) => l.trim().startsWith('|') && !/^\|\s*-/.test(l.trim()));
  const cells = rows.map((r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const bold = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i} className="text-indigo-700 dark:text-indigo-300">({part})</b> : part));
  return (
    <table>
      <thead><tr>{cells[0]?.map((c, i) => <th key={i}>{bold(c)}</th>)}</tr></thead>
      <tbody>{cells.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{bold(c)}</td>)}</tr>)}</tbody>
    </table>
  );
}

export function QuestionNav({ questions, answers, flags, review, onJump }: { questions: Question[]; answers: Record<string, string>; flags: string[]; review?: Record<string, GradeResult>; onJump: (q: Question) => void }) {
  return (
    <div className="flex flex-nowrap gap-1.5 lg:flex-wrap" aria-label="Chuyển nhanh giữa các câu">
      {questions.map((q) => {
        const r = review?.[q.id];
        const answered = !!answers[q.id]?.trim();
        return (
          <button key={q.id} onClick={() => onJump(q)} title={`Câu ${q.number}`}
            className={cx('relative h-8 min-w-8 shrink-0 rounded-md border px-1 text-xs font-semibold',
              r ? (r.correct ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-rose-600 bg-rose-600 text-white')
                : answered ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500' : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300')}>
            {q.number}
            {flags.includes(q.id) && !r && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500" aria-label="đã đánh dấu" />}
          </button>
        );
      })}
    </div>
  );
}

export function ScoreSummary({ correct, total, extra }: { correct: number; total: number; extra?: ReactNode }) {
  const pct = total ? Math.round((correct / total) * 100) : 0;
  return (
    <div className="card mb-6 flex flex-wrap items-center gap-6 p-5">
      <div><div className="text-xs font-medium uppercase text-slate-500">Số câu đúng</div><div className="text-3xl font-semibold">{correct}/{total}</div></div>
      <div><div className="text-xs font-medium uppercase text-slate-500">Tỷ lệ</div><div className="text-3xl font-semibold">{pct}%</div></div>
      {extra}
    </div>
  );
}
