// Editorial infographics for the landing page: takeaway titles, a source line
// under every graphic, thin marks, one accent hue plus Ghana's highlight.
// All values come from src/data/landingStory.json (notebook 00).
import { useMemo, useRef, useState } from "react";

const C = {
  focus: "#257de0",
  highlight: "#f47230",
  context: "#a3a3a3",
  empty: "#e7e5e4",
  grid: "#e5e7eb",
  axis: "#6b7280",
  text: "#1f2937",
};
// Sequential blue ramp (light → dark) for the district map.
const RAMP = ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"];
const fmt = (n) => Math.round(n).toLocaleString("en-US");

/** Figure frame: a takeaway headline, the graphic, a source line. */
export const Figure = ({ title, subtitle, source, children, className = "" }) => (
  <figure className={`border-t-2 border-slate-900 pt-3 ${className}`}>
    <figcaption>
      <p className="font-display text-lg font-semibold leading-snug text-slate-900">{title}</p>
      {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
    </figcaption>
    <div className="mt-4">{children}</div>
    {source && <p className="mt-3 text-[11px] text-slate-500">Source: {source}</p>}
  </figure>
);

const useTip = () => {
  const ref = useRef(null);
  const [tip, setTip] = useState(null);
  const show = (e, content) => {
    const b = ref.current?.getBoundingClientRect();
    if (b) setTip({ x: e.clientX - b.left, y: e.clientY - b.top, w: b.width, content });
  };
  return { ref, tip, show, hide: () => setTip(null) };
};
const Tip = ({ tip }) =>
  tip && (
    <div role="status" className="pointer-events-none absolute z-10 max-w-[220px] rounded bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow"
      style={{ left: Math.min(tip.x + 12, tip.w - 200), top: Math.max(tip.y - 44, 0) }}>
      {tip.content}
    </div>
  );

// ------------------------------------------------------------ waffle

/** Two 10×10 unit charts: share of adults who sell farm produce. */
export const FarmerWaffle = ({ ssa, rest }) => {
  const grid = (value, color) => {
    const filled = Math.round(value);
    return (
      <svg viewBox="0 0 109 109" className="w-full max-w-[180px]" role="img" aria-label={`${value}% of adults`}>
        {Array.from({ length: 100 }, (_, i) => (
          <rect key={i} x={(i % 10) * 11} y={Math.floor(i / 10) * 11} width="9" height="9" rx="1.5"
            fill={i < filled ? color : C.empty} />
        ))}
      </svg>
    );
  };
  return (
    <div className="grid grid-cols-2 gap-6">
      {[["Sub-Saharan Africa", ssa, C.focus], ["Rest of the world", rest, C.context]].map(([label, v, color]) => (
        <div key={label}>
          {grid(v, color)}
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{Math.round(v)}<span className="text-base">%</span></p>
          <p className="text-xs text-slate-600">{label}</p>
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------ dumbbell

/** Dumbbell: Sub-Saharan Africa vs rest of world per indicator, gap drawn as a line. */
export const GapDumbbell = ({ rows }) => {
  const { ref, tip, show, hide } = useTip();
  const max = Math.max(...rows.flatMap((r) => [r.ssa, r.rest]));
  const top = Math.ceil(max / 10) * 10;
  const W = 620, labelW = 290, rowH = 38, H = rows.length * rowH + 26;
  const x = (v) => labelW + (v / top) * (W - labelW - 30);
  return (
    <div ref={ref} className="relative" onMouseLeave={hide}>
      <div className="mb-2 flex gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C.focus }} />Sub-Saharan Africa</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C.context }} />Rest of world</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Sub-Saharan Africa compared with the rest of the world">
        {[0, top / 2, top].map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={0} y2={H - 22} stroke={C.grid} />
            <text x={x(t)} y={H - 6} fontSize="11" fill={C.axis} textAnchor="middle">{t}{rows[0].unit === "%" ? "%" : ""}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const y = i * rowH + 22;
          return (
            <g key={r.label} onMouseMove={(e) => show(e, <><b>{r.label}</b><br />Sub-Saharan Africa {r.ssa}{r.unit} · Rest of world {r.rest}{r.unit}</>)}>
              <rect x={0} y={y - 14} width={W} height={rowH - 4} fill="transparent" />
              <text x={0} y={y + 4} fontSize="12.5" fill={C.text}>{r.label}</text>
              <line x1={x(r.ssa)} x2={x(r.rest)} y1={y} y2={y} stroke="#cbd5e1" strokeWidth="3" />
              <circle cx={x(r.rest)} cy={y} r="6" fill={C.context} stroke="#fff" strokeWidth="2" />
              <circle cx={x(r.ssa)} cy={y} r="6" fill={C.focus} stroke="#fff" strokeWidth="2" />
              {/* Value sits above its dot so it can never collide with the row label. */}
              <text x={x(r.ssa)} y={y - 10} fontSize="11" fontWeight="600" fill={C.text} textAnchor="middle">
                {r.unit === "%" ? Math.round(r.ssa) : r.ssa}{r.unit}
              </text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  );
};

// ------------------------------------------------------------ exposure

/** When severe weather hits: farmers vs non-farmers, three consequences. */
export const ExposureBars = ({ exposure }) => (
  <div className="space-y-4">
    {Object.entries(exposure).map(([label, v]) => (
      <div key={label}>
        <p className="text-sm text-slate-800">{label}</p>
        {[["Farmers", v.farmers, C.focus], ["Non-farmers", v["non-farmers"], C.context]].map(([who, val, color]) => (
          <div key={who} className="mt-1 flex items-center gap-2">
            <span className="w-20 shrink-0 text-xs text-slate-500">{who}</span>
            <div className="h-3 flex-1 rounded-sm bg-slate-100">
              <div className="h-3 rounded-sm" style={{ width: `${val}%`, background: color }} />
            </div>
            <span className="w-10 text-right text-xs font-semibold tabular-nums text-slate-800">{Math.round(val)}%</span>
          </div>
        ))}
      </div>
    ))}
  </div>
);

// ------------------------------------------------------------ rank strips

/** Where Ghana ranks among Sub-Saharan economies on a few metrics (one dot per country). */
export const RankStrips = ({ countries, metrics }) => {
  const { ref, tip, show, hide } = useTip();
  const W = 560, labelW = 170, rowH = 46;
  const H = metrics.length * rowH + 4;
  return (
    <div ref={ref} className="relative" onMouseLeave={hide}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ghana's rank among Sub-Saharan economies">
        {metrics.map((m, i) => {
          const vals = countries.filter((c) => c[m.key] != null);
          const lo = Math.min(...vals.map((c) => c[m.key])), hi = Math.max(...vals.map((c) => c[m.key]));
          const x = (v) => labelW + ((v - lo) / (hi - lo || 1)) * (W - labelW - 16);
          const sorted = [...vals].sort((a, b) => b[m.key] - a[m.key]);
          const gha = vals.find((c) => c.code === "GHA");
          const rank = sorted.findIndex((c) => c.code === "GHA") + 1;
          const y = i * rowH + 26;
          return (
            <g key={m.key}>
              <text x={0} y={y - 4} fontSize="12.5" fill={C.text}>{m.label}</text>
              <text x={0} y={y + 12} fontSize="11" fill={C.axis}>Ghana: {rank} of {vals.length}{m.note ? ` · ${m.note}` : ""}</text>
              <line x1={labelW} x2={W - 16} y1={y} y2={y} stroke={C.grid} />
              {vals.map((c) => (
                <circle key={c.code} cx={x(c[m.key])} cy={y} r={c.code === "GHA" ? 7 : 4.5}
                  fill={c.code === "GHA" ? C.highlight : C.focus} fillOpacity={c.code === "GHA" ? 1 : 0.45}
                  stroke="#fff" strokeWidth="1.5"
                  onMouseMove={(e) => show(e, <><b>{c.name}</b><br />{m.label}: {c[m.key]}{m.unit}</>)} />
              ))}
              {gha && <text x={x(gha[m.key])} y={y - 11} fontSize="11" fontWeight="700" fill={C.text} textAnchor="middle">Ghana</text>}
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  );
};

// ------------------------------------------------------------ funnel

/** Ghana's farmers narrowed to the reachable, unbanked market. */
export const FarmerFunnel = ({ stages }) => {
  const first = stages[0].value;
  return (
    <div className="space-y-2">
      {stages.map((s, i) => {
        const last = i === stages.length - 1;
        const share = (s.value / first) * 100;
        return (
          <div key={s.stage}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-slate-700">{s.stage}</span>
              <span className="tabular-nums font-semibold text-slate-900">
                ≈{(s.value / 1e6).toFixed(2)}M <span className="text-xs font-normal text-slate-500">{i ? `${Math.round(share)}%` : ""}</span>
              </span>
            </div>
            <div className="mt-1 h-7 rounded-sm bg-slate-100">
              <div className="flex h-7 items-center rounded-sm pl-2 text-xs font-medium text-white"
                style={{ width: `${share}%`, background: last ? C.highlight : C.focus }}>
                {last ? "The market lenders can't see" : ""}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------ district map

const MAP_METRICS = {
  reachable_unbanked_farmers: { label: "Reachable, unbanked farmers", format: (v) => fmt(v) },
  account_fin_pct: { label: "Adults with a formal account", format: (v) => `${v}%` },
};

/** Choropleth of Ghana's 272 districts (quintile classes), hover for detail, click to select. */
export const DistrictMap = ({ map, points, selected, onSelect }) => {
  const { ref, tip, show, hide } = useTip();
  const [metric, setMetric] = useState("reachable_unbanked_farmers");
  const byKey = useMemo(() => new Map(points.map((p) => [`${p.name}|${p.region}`, p])), [points]);
  const breaks = useMemo(() => {
    const v = points.map((p) => p[metric]).filter((x) => x != null).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((q) => v[Math.floor(q * (v.length - 1))]);
  }, [points, metric]);
  const colorFor = (v) => (v == null ? C.empty : RAMP[breaks.filter((b) => v > b).length]);
  const M = MAP_METRICS[metric];
  return (
    <div>
      <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-xs">
        {Object.entries(MAP_METRICS).map(([k, m]) => (
          <button key={k} type="button" onClick={() => setMetric(k)} aria-pressed={metric === k}
            className={`rounded px-2.5 py-1 ${metric === k ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
            {m.label}
          </button>
        ))}
      </div>
      <div ref={ref} className="relative mt-3" onMouseLeave={hide}>
        <svg viewBox={`-4 -4 ${map.width + 8} ${map.height + 8}`} className="mx-auto w-full max-w-[360px]" role="img"
          aria-label={`Map of Ghana's districts: ${M.label}`}>
          {map.districts.map((d) => {
            const p = byKey.get(`${d.name}|${d.region}`);
            const isSel = selected === d.name;
            return (
              <path key={`${d.region}-${d.name}`} d={d.d} fill={colorFor(p?.[metric])}
                stroke={isSel ? C.highlight : "#fff"} strokeWidth={isSel ? 2 : 0.4} style={{ cursor: "pointer" }}
                onClick={() => onSelect?.(d.name)}
                onMouseMove={(e) => show(e, <><b>{d.name}</b> ({d.region})<br />{M.label}: {p ? M.format(p[metric]) : "n/a"}</>)} />
            );
          })}
          {map.regions.map((r) => (
            <text key={r.region} x={r.x} y={r.y} fontSize="8" fill="#0f172a" fillOpacity="0.55" textAnchor="middle" pointerEvents="none">
              {r.region}
            </text>
          ))}
        </svg>
        <Tip tip={tip} />
      </div>
      <div className="mx-auto mt-2 flex max-w-[360px] items-center gap-1 text-[11px] text-slate-600">
        <span>Fewer</span>
        {RAMP.map((c) => <span key={c} className="h-2.5 flex-1" style={{ background: c }} />)}
        <span>More</span>
      </div>
      <p className="mx-auto mt-1 max-w-[360px] text-center text-[11px] text-slate-500">Each colour holds a fifth of districts. Click a district for its figures.</p>
    </div>
  );
};

// ------------------------------------------------------------ method flow

/** Data sources → analysis → what the lender gets, as a three-column flow. */
export const MethodFlow = ({ steps }) => (
  <ol className="grid gap-0 md:grid-cols-3">
    {steps.map((col, i) => (
      <li key={col.heading} className={`relative border-slate-300 p-4 md:p-5 ${i < steps.length - 1 ? "border-b md:border-b-0 md:border-r" : ""}`}>
        <p className="text-xs font-medium text-emerald-700">Step {i + 1}</p>
        <p className="font-display text-lg font-semibold text-slate-900">{col.heading}</p>
        <ul className="mt-3 space-y-2.5">
          {col.items.map((it) => (
            <li key={it.title} className="text-sm">
              <span className="font-medium text-slate-900">{it.title}</span>
              <span className="block text-xs leading-relaxed text-slate-600">{it.body}</span>
            </li>
          ))}
        </ul>
        {i < steps.length - 1 && (
          <span aria-hidden className="absolute -right-2.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-300 bg-white text-xs text-slate-600 md:flex">→</span>
        )}
      </li>
    ))}
  </ol>
);

// ------------------------------------------------------------ bag pictogram

/** Grain saved per hectare by hermetic storage, drawn as 50 kg sacks. */
export const SackPictogram = ({ kg }) => {
  const sacks = kg / 50;
  const whole = Math.floor(sacks), part = sacks - whole;
  const Sack = ({ fill }) => (
    <svg viewBox="0 0 40 52" className="h-14 w-11" aria-hidden>
      <defs><clipPath id={`sack-${fill}`}><path d="M8 10 Q4 30 6 46 Q20 52 34 46 Q36 30 32 10 Z" /></clipPath></defs>
      <path d="M8 10 Q4 30 6 46 Q20 52 34 46 Q36 30 32 10 Z" fill={C.empty} />
      <rect x="0" y={52 - 52 * fill} width="40" height="52" fill="#a16207" clipPath={`url(#sack-${fill})`} />
      <path d="M8 10 Q4 30 6 46 Q20 52 34 46 Q36 30 32 10 Z" fill="none" stroke="#78350f" strokeWidth="1.2" />
      <path d="M12 10 Q20 4 28 10" fill="none" stroke="#78350f" strokeWidth="1.5" />
    </svg>
  );
  return (
    <div className="flex flex-wrap items-end gap-1.5" role="img" aria-label={`About ${Math.round(kg)} kg, ${sacks.toFixed(1)} sacks of 50 kg`}>
      {Array.from({ length: whole }, (_, i) => <Sack key={i} fill={1} />)}
      {part > 0.05 && <Sack fill={Math.round(part * 100) / 100} />}
    </div>
  );
};
