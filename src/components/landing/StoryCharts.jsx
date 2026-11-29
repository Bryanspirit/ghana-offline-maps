// Landing-page evidence charts. Every value comes from src/data/landingStory.json,
// exported by server/ml/notebooks/00_problem_discovery.ipynb.
// Inline SVG (no chart library): thin marks, recessive axes, a hover tooltip
// on every mark, and a table view for screen readers and print.
import { useRef, useState } from "react";

const C = {
  focus: "#257de0", // Sub-Saharan Africa / districts (categorical slot 1)
  highlight: "#f47230", // Ghana (slot 2; always direct-labelled)
  context: "#a3a3a3", // rest of world (comparison context)
  grid: "#e5e7eb",
  axis: "#6b7280",
  text: "#1f2937",
};

/** Tooltip state + a handler that positions it relative to the chart wrapper. */
const useTip = () => {
  const ref = useRef(null);
  const [tip, setTip] = useState(null);
  const show = (e, content) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, content, width: box.width });
  };
  return { ref, tip, show, hide: () => setTip(null) };
};

const Tooltip = ({ tip }) =>
  tip ? (
    <div
      role="status"
      className="pointer-events-none absolute z-10 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
      style={{
        left: Math.min(tip.x + 12, tip.width - 180),
        top: Math.max(tip.y - 40, 0),
        maxWidth: 200,
      }}
    >
      {tip.content}
    </div>
  ) : null;

const TableView = ({ caption, head, rows }) => (
  <details className="mt-3 text-xs text-slate-600">
    <summary className="cursor-pointer select-none text-emerald-800 hover:underline">Show data table</summary>
    <div className="mt-2 max-h-60 overflow-auto">
      <table className="w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-slate-200">
            {head.map((h) => <th key={h} className="py-1 pr-3 font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-100">
              {r.map((c, j) => <td key={j} className="py-1 pr-3 tabular-nums">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);

const Legend = ({ items }) => (
  <div className="flex flex-wrap gap-4 text-xs text-slate-600">
    {items.map(({ label, color }) => (
      <span key={label} className="inline-flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
        {label}
      </span>
    ))}
  </div>
);

/** Paired horizontal bars: Sub-Saharan Africa vs rest of world, per indicator. */
export const RegionComparison = ({ rows }) => {
  const { ref, tip, show, hide } = useTip();
  // Labels sit above each bar pair, so long indicator names never collide with the bars.
  const W = 640, labelW = 0, rowH = 58, barH = 14, top = 18, pad = 24;
  const H = rows.length * rowH + pad;
  const x = (v) => labelW + (v / 100) * (W - labelW - 44);
  return (
    <figure>
      <Legend items={[{ label: "Sub-Saharan Africa", color: C.focus }, { label: "Rest of world", color: C.context }]} />
      <div ref={ref} className="relative mt-3" onMouseLeave={hide}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
          aria-label="Sub-Saharan Africa compared with the rest of the world on six indicators">
          {[0, 25, 50, 75, 100].map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={0} y2={H - pad} stroke={C.grid} />
              <text x={x(t)} y={H - 6} fontSize="11" fill={C.axis} textAnchor={t === 0 ? "start" : "middle"}>{t}%</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const y0 = i * rowH + top;
            return (
              <g key={r.key}>
                <text x={0} y={y0 - 5} fontSize="13" fontWeight="500" fill={C.text}>{r.label}</text>
                {[["ssa", C.focus, 0, "Sub-Saharan Africa"], ["rest", C.context, barH + 2, "Rest of world"]].map(([k, color, dy, name]) => (
                  <g key={k}>
                    <rect x={labelW} y={y0 + dy} width={Math.max(x(r[k]) - labelW, 2)} height={barH} rx="4" fill={color} />
                    <text x={x(r[k]) + 4} y={y0 + dy + barH - 3} fontSize="11" fill={C.text}>{r[k].toFixed(0)}%</text>
                    <rect x={labelW} y={y0 + dy} width={W - labelW} height={barH} fill="transparent"
                      onMouseMove={(e) => show(e, <><b>{name}</b><br />{r.label}: {r[k].toFixed(1)}%</>)} />
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
        <Tooltip tip={tip} />
      </div>
      <TableView caption="Sub-Saharan Africa vs rest of world" head={["Indicator", "Sub-Saharan Africa", "Rest of world"]}
        rows={rows.map((r) => [r.label, `${r.ssa}%`, `${r.rest}%`])} />
    </figure>
  );
};

/** Scatter: formal account (x) vs mobile money (y) per Sub-Saharan economy, Ghana highlighted. */
export const ReachVsVisibility = ({ points, ahead, of, selected, onSelect }) => {
  const { ref, tip, show, hide } = useTip();
  const W = 520, H = 400, m = { l: 48, r: 16, t: 16, b: 44 };
  const x = (v) => m.l + (v / 100) * (W - m.l - m.r);
  const y = (v) => H - m.b - (v / 100) * (H - m.t - m.b);
  const ghana = points.find((p) => p.code === "GHA");
  const picked = selected && selected !== "GHA" ? points.find((p) => p.code === selected) : null;
  return (
    <figure>
      <div ref={ref} className="relative" onMouseLeave={hide}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
          aria-label={`Mobile money vs formal accounts: mobile money is ahead in ${ahead} of ${of} economies`}>
          {[0, 25, 50, 75, 100].map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={m.t} y2={H - m.b} stroke={C.grid} />
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke={C.grid} />
              <text x={x(t)} y={H - m.b + 16} fontSize="11" fill={C.axis} textAnchor="middle">{t}%</text>
              <text x={m.l - 6} y={y(t) + 4} fontSize="11" fill={C.axis} textAnchor="end">{t}%</text>
            </g>
          ))}
          <line x1={x(0)} y1={y(0)} x2={x(100)} y2={y(100)} stroke={C.axis} strokeDasharray="4 4" />
          <text x={x(64)} y={y(70)} fontSize="11" fill={C.axis} transform={`rotate(-37 ${x(64)} ${y(70)})`}>equal</text>
          <text x={x(4)} y={y(94)} fontSize="11" fill={C.axis}>Mobile money ahead ↑</text>
          <text x={W / 2 + 10} y={H - 6} fontSize="12" fill={C.text} textAnchor="middle">Formal account (% of adults)</text>
          <text transform={`translate(13 ${H / 2}) rotate(-90)`} fontSize="12" fill={C.text} textAnchor="middle">Mobile money account (% of adults)</text>
          {points.map((p) => (
            <g key={p.code}>
              <circle cx={x(p.account_fin)} cy={y(p.account_mob)} r={p.code === "GHA" ? 7 : 5}
                fill={p.code === "GHA" ? C.highlight : C.focus} stroke="#fff" strokeWidth="2" />
              <circle cx={x(p.account_fin)} cy={y(p.account_mob)} r="11" fill="transparent" style={{ cursor: onSelect ? "pointer" : undefined }}
                onClick={() => onSelect?.(p.code)}
                onMouseMove={(e) => show(e, <><b>{p.name}</b><br />Formal {p.account_fin}% · Mobile money {p.account_mob}%</>)} />
            </g>
          ))}
          {picked && (
            <g pointerEvents="none">
              <circle cx={x(picked.account_fin)} cy={y(picked.account_mob)} r="9" fill="none" stroke={C.text} strokeWidth="2" />
              <text x={x(picked.account_fin) + 12} y={y(picked.account_mob) - 8} fontSize="12" fontWeight="600" fill={C.text}>{picked.name}</text>
            </g>
          )}
          {ghana && (
            <text x={x(ghana.account_fin) + 11} y={y(ghana.account_mob) + 4} fontSize="12" fontWeight="600" fill={C.text}>Ghana</text>
          )}
        </svg>
        <Tooltip tip={tip} />
      </div>
      <TableView caption="Formal and mobile-money accounts by economy" head={["Economy", "Formal account", "Mobile money"]}
        rows={points.map((p) => [p.name, `${p.account_fin}%`, `${p.account_mob}%`])} />
    </figure>
  );
};

/** Strip plot: estimated formal-account rate for every Ghana district, with the national line. */
export const DistrictSpread = ({ points, national, selected, onSelect }) => {
  const { ref, tip, show, hide } = useTip();
  const W = 640, H = 150, m = { l: 12, r: 12, t: 30, b: 34 };
  const lo = 15, hi = 65;
  const x = (v) => m.l + ((v - lo) / (hi - lo)) * (W - m.l - m.r);
  // Deterministic jitter so the strip reads as a cloud without moving between renders.
  const jitter = (i) => {
    const v = Math.sin((i + 1) * 12.9898) * 43758.5453;
    return v - Math.floor(v) - 0.5;
  };
  const mid = (m.t + H - m.b) / 2, band = (H - m.t - m.b) * 0.9;
  return (
    <figure>
      <div ref={ref} className="relative" onMouseLeave={hide}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
          aria-label={`Estimated formal-account rate across ${points.length} districts, national average ${national}%`}>
          {[20, 30, 40, 50, 60].map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={m.t} y2={H - m.b} stroke={C.grid} />
              <text x={x(t)} y={H - m.b + 16} fontSize="11" fill={C.axis} textAnchor="middle">{t}%</text>
            </g>
          ))}
          {points.map((p, i) => {
            const isSel = p.name === selected;
            return (
              <circle key={`${p.region}-${p.name}`} cx={x(p.account_fin_pct)} cy={mid + jitter(i) * band} r={isSel ? 7 : 3.5}
                fill={isSel ? C.highlight : C.focus} fillOpacity={isSel ? 1 : 0.75} stroke={isSel ? C.text : "#fff"} strokeWidth={isSel ? 2 : 1}
                style={{ cursor: onSelect ? "pointer" : undefined }}
                onClick={() => onSelect?.(p.name)}
                onMouseMove={(e) => show(e, <><b>{p.name}</b> ({p.region})<br />{p.account_fin_pct}% of adults (est.)</>)} />
            );
          })}
          <line x1={x(national)} x2={x(national)} y1={m.t - 8} y2={H - m.b} stroke={C.highlight} strokeWidth="2" />
          <text x={x(national) + 6} y={m.t - 12} fontSize="12" fontWeight="600" fill={C.text}>Model&apos;s Ghana average {national}%</text>
          <text x={W / 2} y={H - 4} fontSize="12" fill={C.text} textAnchor="middle">Adults with a formal account, estimated per district</text>
        </svg>
        <Tooltip tip={tip} />
      </div>
      <TableView caption="Estimated formal-account rate by district" head={["District", "Region", "Formal account (est.)"]}
        rows={points.map((p) => [p.name, p.region, `${p.account_fin_pct}%`])} />
    </figure>
  );
};
