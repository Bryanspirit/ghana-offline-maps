import { useState } from "react";
import Tooltip from "./Tooltip";
import { COLORS, useElementWidth } from "./chartUtils";

const ROW = 34;
const LABEL_W = 210;

/**
 * Diverging bars for standardised regression effects: blue right of zero for
 * positive associations, red left for negative, with a 90% interval whisker.
 * Effects whose interval crosses zero are drawn hollow — not distinguishable
 * from no effect.
 *
 * @param {object} props
 * @param {Array<{driver: string, label: string, effect_pp: number, ci90: [number, number]}>} props.effects
 */
const DriverBars = ({ effects }) => {
  const [ref, width] = useElementWidth();
  const [tip, setTip] = useState(null);
  const extent = Math.max(5, ...effects.flatMap((e) => e.ci90.map(Math.abs))) * 1.1;
  const plotW = Math.max(120, width - LABEL_W - 16);
  const sx = (v) => ((v + extent) / (2 * extent)) * plotW;
  const height = effects.length * ROW + 22;

  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Estimated effect of each factor">
        <g transform={`translate(${LABEL_W},0)`}>
          <line x1={sx(0)} x2={sx(0)} y1={0} y2={effects.length * ROW} stroke={COLORS.axis} />
          {[-extent, 0, extent].map((t) => (
            <text key={t} x={sx(t)} y={effects.length * ROW + 16} textAnchor={t < 0 ? "start" : t > 0 ? "end" : "middle"} fontSize={11} fill={COLORS.textMuted}>
              {t === 0 ? "0" : `${t > 0 ? "+" : "−"}${Math.abs(t).toFixed(0)} pts`}
            </text>
          ))}
          {effects.map((e, i) => {
            const y = i * ROW;
            const color = e.effect_pp >= 0 ? COLORS.positive : COLORS.negative;
            const uncertain = e.ci90[0] < 0 && e.ci90[1] > 0;
            const x0 = Math.min(sx(0), sx(e.effect_pp));
            const w = Math.max(1, Math.abs(sx(e.effect_pp) - sx(0)));
            return (
              <g
                key={e.driver}
                onMouseEnter={() =>
                  setTip({
                    x: LABEL_W + sx(e.effect_pp),
                    y: y + 6,
                    title: e.label,
                    lines: [
                      `${e.effect_pp > 0 ? "+" : ""}${e.effect_pp} pts per 1 SD`,
                      `90% interval: ${e.ci90[0]} to ${e.ci90[1]}`,
                      uncertain ? "Interval crosses zero: not a clear effect" : "Clear association",
                    ],
                  })
                }
                onMouseLeave={() => setTip(null)}
              >
                <rect x={-LABEL_W} y={y} width={LABEL_W + plotW} height={ROW} fill="transparent" />
                <text x={-10} y={y + ROW / 2} dy="0.32em" textAnchor="end" fontSize={12} fill={COLORS.text}>
                  {e.label}
                </text>
                <rect
                  x={x0}
                  y={y + 9}
                  width={w}
                  height={ROW - 18}
                  rx={2}
                  fill={uncertain ? "#fff" : color}
                  stroke={color}
                  strokeWidth={uncertain ? 1.5 : 0}
                />
                <line x1={sx(e.ci90[0])} x2={sx(e.ci90[1])} y1={y + ROW / 2} y2={y + ROW / 2} stroke={COLORS.text} strokeWidth={1.5} />
                <line x1={sx(e.ci90[0])} x2={sx(e.ci90[0])} y1={y + ROW / 2 - 4} y2={y + ROW / 2 + 4} stroke={COLORS.text} strokeWidth={1.5} />
                <line x1={sx(e.ci90[1])} x2={sx(e.ci90[1])} y1={y + ROW / 2 - 4} y2={y + ROW / 2 + 4} stroke={COLORS.text} strokeWidth={1.5} />
              </g>
            );
          })}
        </g>
      </svg>
      <Tooltip tip={tip} />
    </div>
  );
};

export default DriverBars;
