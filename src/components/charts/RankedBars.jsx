import { useState } from "react";
import Tooltip from "./Tooltip";
import { COLORS, formatValue, useElementWidth } from "./chartUtils";

const ROW = 18;
const GAP = 2;
const LABEL_W = 132;
const VALUE_W = 64;

/**
 * Horizontal bars ranking every country on one metric, highest first. The
 * focus country is orange and carries its value label; the rest are blue with
 * values on hover. Signed metrics (gaps) grow left/right from a zero line.
 *
 * @param {object} props
 * @param {Array<object>} props.rows
 * @param {{key: string, label: string, unit: string}} props.metric
 * @param {string} props.focusCode
 */
const RankedBars = ({ rows, metric, focusCode }) => {
  const [ref, width] = useElementWidth();
  const [tip, setTip] = useState(null);
  const data = rows.filter((r) => r[metric.key] != null).sort((a, b) => b[metric.key] - a[metric.key]);
  if (data.length === 0) return <p className="text-sm text-gray-500 py-6 text-center">No data for this measure.</p>;

  const values = data.map((r) => r[metric.key]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const plotW = Math.max(80, width - LABEL_W - VALUE_W);
  const sx = (v) => ((v - min) / (max - min || 1)) * plotW;
  const zero = sx(0);
  const height = data.length * (ROW + GAP);
  const focusRank = data.findIndex((r) => r.code === focusCode) + 1;

  return (
    <div ref={ref} className="relative w-full">
      {focusRank > 0 && (
        <p className="text-xs text-gray-600 mb-2">
          Ghana ranks <span className="font-semibold text-gray-900">{focusRank}</span> of {data.length}
        </p>
      )}
      <svg width={width} height={height} role="img" aria-label={`Countries ranked by ${metric.label}`}>
        <line x1={LABEL_W + zero} x2={LABEL_W + zero} y1={0} y2={height} stroke={COLORS.axis} />
        {data.map((r, i) => {
          const v = r[metric.key];
          const isFocus = r.code === focusCode;
          const x0 = Math.min(sx(v), zero);
          const w = Math.max(1, Math.abs(sx(v) - zero));
          const y = i * (ROW + GAP);
          return (
            <g
              key={r.code}
              onMouseEnter={() =>
                setTip({ x: LABEL_W + x0 + w / 2, y, title: `${i + 1}. ${r.name}`, lines: [formatValue(v, metric.unit)] })
              }
              onMouseLeave={() => setTip(null)}
            >
              <rect x={0} y={y} width={width} height={ROW} fill={isFocus ? "#fff4ed" : "transparent"} />
              <text
                x={LABEL_W - 8}
                y={y + ROW / 2}
                dy="0.32em"
                textAnchor="end"
                fontSize={11}
                fontWeight={isFocus ? 700 : 400}
                fill={isFocus ? COLORS.text : COLORS.textMuted}
              >
                {r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name}
              </text>
              <rect x={LABEL_W + x0} y={y + 3} width={w} height={ROW - 6} rx={2} fill={isFocus ? COLORS.ghana : COLORS.peer} />
              {isFocus && (
                <text
                  x={LABEL_W + (v >= 0 ? x0 + w + 6 : x0 - 6)}
                  y={y + ROW / 2}
                  dy="0.32em"
                  textAnchor={v >= 0 ? "start" : "end"}
                  fontSize={11}
                  fontWeight={700}
                  fill={COLORS.text}
                >
                  {formatValue(v, metric.unit)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <Tooltip tip={tip} />
    </div>
  );
};

export default RankedBars;
