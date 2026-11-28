import { useMemo, useState } from "react";
import Tooltip from "./Tooltip";
import { COLORS, formatValue, linearTicks, logTicks, useElementWidth } from "./chartUtils";

const M = { top: 26, right: 20, bottom: 44, left: 52 };
const HEIGHT = 380;

/**
 * Country scatter: x = a driver, y = an outcome. Context economies are grey,
 * peer-group economies blue, the focus country orange with a direct label.
 *
 * @param {object} props
 * @param {Array<object>} props.rows - country records
 * @param {{key: string, label: string, unit: string, log?: boolean}} props.x
 * @param {{key: string, label: string, unit: string}} props.y
 * @param {(row) => "focus"|"peer"|"context"} props.roleOf
 */
const ScatterPlot = ({ rows, x, y, roleOf }) => {
  const [ref, width] = useElementWidth();
  const [tip, setTip] = useState(null);
  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;

  const points = useMemo(
    () =>
      rows
        .filter((r) => r[x.key] != null && r[y.key] != null && (!x.log || r[x.key] > 0))
        .map((r) => ({ row: r, role: roleOf(r) }))
        // Draw order: context under peers under the focus country.
        .sort((a, b) => ["context", "peer", "focus"].indexOf(a.role) - ["context", "peer", "focus"].indexOf(b.role)),
    [rows, x, y, roleOf]
  );

  const xs = points.map((p) => p.row[x.key]);
  const ys = points.map((p) => p.row[y.key]);
  const xMin = x.log ? Math.min(...xs) * 0.8 : Math.min(0, ...xs);
  const xMax = Math.max(...xs) * (x.log ? 1.25 : 1.05);
  const yMax = Math.min(100, Math.max(...ys) * 1.05);
  const yMin = Math.min(0, ...ys);

  const sx = (v) =>
    x.log
      ? ((Math.log(v) - Math.log(xMin)) / (Math.log(xMax) - Math.log(xMin))) * innerW
      : ((v - xMin) / (xMax - xMin || 1)) * innerW;
  const sy = (v) => innerH - ((v - yMin) / (yMax - yMin || 1)) * innerH;

  const xTicks = x.log ? logTicks(xMin, xMax) : linearTicks(xMin, xMax);
  const yTicks = linearTicks(yMin, yMax);
  const focus = points.find((p) => p.role === "focus");

  if (points.length === 0) {
    return <p className="text-sm text-gray-500 py-10 text-center">No countries have both measures.</p>;
  }

  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={HEIGHT} role="img" aria-label={`${y.label} against ${x.label}, by country`}>
        <g transform={`translate(${M.left},${M.top})`}>
          {yTicks.map((t) => (
            <g key={`y${t}`}>
              <line x1={0} x2={innerW} y1={sy(t)} y2={sy(t)} stroke={COLORS.grid} />
              <text x={-8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={COLORS.textMuted}>
                {formatValue(t, y.unit).replace(".0", "")}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={`x${t}`} x={sx(t)} y={innerH + 18} textAnchor="middle" fontSize={11} fill={COLORS.textMuted}>
              {formatValue(t, x.unit).replace(".0", "")}
            </text>
          ))}
          <line x1={0} x2={innerW} y1={innerH} y2={innerH} stroke={COLORS.axis} />
          <text x={innerW / 2} y={innerH + 38} textAnchor="middle" fontSize={12} fill={COLORS.text}>
            {x.label}
            {x.log ? " (log scale)" : ""}
          </text>

          {points.map(({ row, role }) => {
            const cx = sx(row[x.key]);
            const cy = sy(row[y.key]);
            const fill = role === "focus" ? COLORS.ghana : role === "peer" ? COLORS.peer : COLORS.context;
            const r = role === "focus" ? 7 : 5;
            return (
              <g key={row.code}>
                <circle cx={cx} cy={cy} r={r} fill={fill} stroke="#fff" strokeWidth={2} />
                {/* Invisible, larger hit target so small dots are easy to hover. */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={11}
                  fill="transparent"
                  onMouseEnter={() =>
                    setTip({
                      x: cx + M.left,
                      y: cy + M.top,
                      title: row.name,
                      lines: [`${y.label}: ${formatValue(row[y.key], y.unit)}`, `${x.label}: ${formatValue(row[x.key], x.unit)}`],
                    })
                  }
                  onMouseLeave={() => setTip(null)}
                />
              </g>
            );
          })}

          {focus && (
            <text
              x={sx(focus.row[x.key]) + 11}
              y={sy(focus.row[y.key])}
              dy="0.32em"
              fontSize={12}
              fontWeight={700}
              fill={COLORS.text}
              pointerEvents="none"
            >
              {focus.row.name}
            </text>
          )}
        </g>
      </svg>
      <span className="absolute left-0 top-0 text-[11px] font-medium text-gray-600">{y.label}</span>
      <Tooltip tip={tip} />
    </div>
  );
};

export default ScatterPlot;
