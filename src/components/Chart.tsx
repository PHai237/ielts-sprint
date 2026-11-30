import { useState } from 'react';
import type { ChartSpecT } from '../lib/schema';
import { cx } from './ui';

/**
 * Renders the Writing Task 1 visuals (bar, grouped/stacked bar, line, pie, table, process, map)
 * from the source chart specs. Every chart has a legend for >= 2 series and a table view,
 * and each mark carries a native tooltip with its exact value.
 */
const color = (i: number) => `var(--series-${(i % 8) + 1})`;
const fmt = (v: number) => (Math.abs(v) >= 100 || Number.isInteger(v) ? v.toLocaleString('en-GB') : v.toLocaleString('en-GB', { maximumFractionDigits: 2 }));

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function Legend({ names }: { names: string[] }) {
  if (names.length < 2) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
      {names.map((n, i) => <li key={n} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color(i) }} />{n}</li>)}
    </ul>
  );
}

type XY = Extract<ChartSpecT, { categories: string[] }>;

function Cartesian({ spec }: { spec: XY }) {
  const W = 640; const H = 300; const L = 48; const R = 12; const T = 12; const B = 56;
  const cats = spec.categories;
  const stacked = spec.kind === 'stacked_bar';
  const maxRaw = stacked ? Math.max(...cats.map((_, i) => spec.series.reduce((n, s) => n + (s.values[i] ?? 0), 0))) : Math.max(...spec.series.flatMap((s) => s.values));
  const max = niceMax(maxRaw);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const band = (W - L - R) / cats.length;
  const ticks = Array.from({ length: 5 }, (_, i) => (max / 4) * i);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={spec.title}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--chart-muted)">{fmt(t)}</text>
        </g>
      ))}
      {cats.map((c, i) => (
        <text key={c} x={L + band * i + band / 2} y={H - B + 16} textAnchor="middle" fontSize="11" fill="var(--chart-text)">
          {c.length > 14 ? `${c.slice(0, 13)}…` : c}<title>{c}</title>
        </text>
      ))}
      {spec.kind === 'line'
        ? spec.series.map((s, si) => {
            const pts = s.values.map((v, i) => [L + band * i + band / 2, y(v)] as const);
            return (
              <g key={s.name}>
                <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color(si)} strokeWidth={2} />
                {pts.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={4} fill={color(si)} stroke="var(--chart-surface)" strokeWidth={2}><title>{`${s.name} · ${cats[i]}: ${fmt(s.values[i]!)}`}</title></circle>)}
              </g>
            );
          })
        : cats.map((c, i) => {
            const n = spec.series.length;
            const gw = band * 0.7;
            let acc = 0;
            return spec.series.map((s, si) => {
              const v = s.values[i] ?? 0;
              if (stacked) {
                const y0 = y(acc); acc += v; const y1 = y(acc);
                return <rect key={`${c}-${si}`} x={L + band * i + (band - gw) / 2} y={y1} width={gw} height={Math.max(0, y0 - y1 - 2)} fill={color(si)}><title>{`${s.name} · ${c}: ${fmt(v)}`}</title></rect>;
              }
              const bw = gw / n;
              const x = L + band * i + (band - gw) / 2 + bw * si;
              return <rect key={`${c}-${si}`} x={x + 1} y={y(v)} width={Math.max(1, bw - 2)} height={Math.max(0, y(0) - y(v))} rx={Math.min(4, bw / 4)} fill={color(si)}><title>{`${n > 1 ? `${s.name} · ` : ''}${c}: ${fmt(v)}`}</title></rect>;
            });
          })}
      <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--chart-muted)" />
    </svg>
  );
}

function Pie({ spec }: { spec: XY }) {
  const s = spec.series[0]!;
  const total = s.values.reduce((a, b) => a + b, 0) || 1;
  let a0 = -Math.PI / 2;
  const cx0 = 110; const cy0 = 110; const r = 100;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 220 220" className="h-56 w-56 shrink-0" role="img" aria-label={spec.title}>
        {s.values.map((v, i) => {
          const a1 = a0 + (v / total) * Math.PI * 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M${cx0},${cy0} L${cx0 + r * Math.cos(a0)},${cy0 + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${cx0 + r * Math.cos(a1)},${cy0 + r * Math.sin(a1)} Z`;
          a0 = a1;
          return <path key={i} d={d} fill={color(i)} stroke="var(--chart-surface)" strokeWidth={2}><title>{`${spec.categories[i]}: ${fmt(v)}`}</title></path>;
        })}
      </svg>
      <ul className="space-y-1 text-sm">
        {spec.categories.map((c, i) => <li key={c} className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: color(i) }} />{c}: <b>{fmt(s.values[i] ?? 0)}{spec.unit?.includes('%') ? '%' : ''}</b></li>)}
      </ul>
    </div>
  );
}

function DataTable({ spec }: { spec: XY }) {
  return (
    <div className="md-table mt-2 overflow-x-auto">
      <table>
        <thead><tr><th />{spec.series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
        <tbody>{spec.categories.map((c, i) => <tr key={c}><th>{c}</th>{spec.series.map((s) => <td key={s.name}>{fmt(s.values[i] ?? 0)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function ProcessView({ spec }: { spec: Extract<ChartSpecT, { kind: 'process' }> }) {
  const label = new Map(spec.steps.map((s) => [s.id, s.label]));
  return (
    <ol className="space-y-2">
      {spec.steps.map((s, i) => (
        <li key={s.id} className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/60">
          <span className="mr-2 font-semibold text-indigo-700 dark:text-indigo-300">{i + 1}.</span>{s.label}
          {s.next.length > 1 && <div className="mt-1 text-xs text-slate-500">→ tách thành: {s.next.map((n) => label.get(n) ?? n).join(' | ')}</div>}
        </li>
      ))}
    </ol>
  );
}

const SHAPE_STYLE: Record<string, string> = {
  river: 'fill-sky-300/70 stroke-sky-500', road: 'fill-slate-400/70 stroke-slate-500', tree: 'fill-emerald-300/60 stroke-emerald-600',
  rect: 'fill-white stroke-slate-500 dark:fill-slate-800', water: 'fill-sky-300/70 stroke-sky-500', field: 'fill-lime-200/60 stroke-lime-600',
};
function MapView({ spec }: { spec: Extract<ChartSpecT, { kind: 'map' }> }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {spec.snapshots.map((snap) => (
        <figure key={snap.label}>
          <figcaption className="mb-1 text-center text-sm font-semibold">{snap.label}</figcaption>
          <svg viewBox="0 0 100 100" className="h-auto w-full rounded border border-slate-300 bg-amber-50/40 dark:border-slate-700 dark:bg-slate-900" role="img" aria-label={snap.label}>
            {snap.features.map((f, i) => (
              <g key={i}>
                <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={f.shape === 'tree' ? 4 : 0.8} className={cx(SHAPE_STYLE[f.shape] ?? SHAPE_STYLE.rect)} strokeWidth={0.4}><title>{f.label}</title></rect>
                <text x={f.x + f.w / 2} y={f.y + f.h / 2 + 1.2} textAnchor="middle" fontSize={f.w < 16 ? 2.4 : 3.2} fill="var(--chart-text)">{f.label.length > Math.max(6, f.w / 1.6) ? `${f.label.slice(0, Math.max(5, Math.floor(f.w / 1.6)) - 1)}…` : f.label}</text>
              </g>
            ))}
          </svg>
          <ul className="mt-1 columns-2 text-[11px] leading-4 text-slate-600 dark:text-slate-400">{snap.features.map((f, i) => <li key={i}>• {f.label}</li>)}</ul>
        </figure>
      ))}
    </div>
  );
}

export function ChartView({ spec }: { spec: ChartSpecT }) {
  const [table, setTable] = useState(false);
  const xy = 'categories' in spec;
  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <figcaption className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900 dark:text-white">{spec.title}{'unit' in spec && spec.unit ? <span className="ml-1 font-normal text-slate-500">({spec.unit})</span> : null}</span>
        {xy && <button className="btn btn-ghost px-2 py-0.5 text-xs" onClick={() => setTable(!table)}>{table ? 'Xem biểu đồ' : 'Xem dạng bảng'}</button>}
      </figcaption>
      {spec.kind === 'mixed' ? <div className="space-y-4">{spec.panels.map((p, i) => <ChartView key={i} spec={p} />)}</div>
        : spec.kind === 'table' ? (
          <div className="md-table overflow-x-auto"><table><thead><tr>{spec.rows[0]!.map((c, i) => <th key={i}>{c}</th>)}</tr></thead><tbody>{spec.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{typeof c === 'number' ? fmt(c) : c}</td>)}</tr>)}</tbody></table></div>
        ) : spec.kind === 'process' ? <ProcessView spec={spec} />
          : spec.kind === 'map' ? <MapView spec={spec} />
            : table ? <DataTable spec={spec} />
              : spec.kind === 'pie' ? <Pie spec={spec} />
                : <><Cartesian spec={spec} /><Legend names={spec.series.map((s) => s.name)} /></>}
    </figure>
  );
}
