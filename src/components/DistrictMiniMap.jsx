import { useMemo, useState } from "react";
import DistrictsData from "../geoData/District_272.json";
import { INSIGHT_LAYERS } from "../utils/insightLayers";
import { useElementWidth } from "./charts/chartUtils";
import Tooltip from "./charts/Tooltip";

const GREEN = INSIGHT_LAYERS.green_finance_opportunity_v1;
const NO_DATA = "#e5e7eb";

// Ghana spans ~4.5-11.2°N; scaling longitude by cos(8°) keeps shapes true
// without pulling in a projection library.
const LON_SCALE = Math.cos((8 * Math.PI) / 180);

/**
 * Lightweight SVG map of all districts (no tiles, works offline), coloured by
 * green-finance opportunity. Shortlisted districts get a dark outline; click
 * a district to add or remove it.
 *
 * @param {object} props
 * @param {Record<string, {opportunity_band: string, opportunity_pct: number, reachable_unbanked_farmers: number}>} props.byName
 * @param {string[]} props.shortlist
 * @param {(name: string) => void} props.onToggle
 */
const DistrictMiniMap = ({ byName, shortlist, onToggle }) => {
  const [ref, width] = useElementWidth(360);
  const [tip, setTip] = useState(null);

  const { shapes, aspect } = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    DistrictsData.features.forEach((f) =>
      f.geometry.coordinates.forEach((ring) =>
        ring.forEach(([lon, lat]) => {
          minX = Math.min(minX, lon * LON_SCALE); maxX = Math.max(maxX, lon * LON_SCALE);
          minY = Math.min(minY, lat); maxY = Math.max(maxY, lat);
        })
      )
    );
    const unit = 1000 / (maxX - minX); // project into a 1000-wide box, scaled by the viewBox
    const shapesOut = DistrictsData.features.map((f) => {
      const d = f.geometry.coordinates
        .map((ring) => {
          let last = null;
          const pts = [];
          ring.forEach(([lon, lat]) => {
            const x = (lon * LON_SCALE - minX) * unit;
            const y = (maxY - lat) * unit;
            // Drop points closer than ~1.5 units to the previous one: invisible at this size.
            if (!last || Math.abs(x - last[0]) + Math.abs(y - last[1]) > 1.5) {
              pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
              last = [x, y];
            }
          });
          return `M${pts.join("L")}Z`;
        })
        .join("");
      return { name: f.properties.District, region: f.properties.Region, d };
    });
    return { shapes: shapesOut, aspect: ((maxY - minY) * unit) / 1000 };
  }, []);

  const height = Math.round(width * aspect);
  const selected = new Set(shortlist);
  // Shortlisted outlines drawn last so they sit on top of neighbours.
  const ordered = [...shapes].sort((a, b) => Number(selected.has(a.name)) - Number(selected.has(b.name)));

  return (
    <div ref={ref} className="relative w-full">
      <svg viewBox={`0 0 1000 ${Math.round(1000 * aspect)}`} width={width} height={height} role="img" aria-label="Map of districts; click to shortlist">
        {ordered.map((s) => {
          const row = byName[s.name];
          const on = selected.has(s.name);
          return (
            <path
              key={s.name}
              d={s.d}
              fill={row ? GREEN.colors[row.opportunity_band] : NO_DATA}
              stroke={on ? "#111827" : "#ffffff"}
              strokeWidth={on ? 3 : 0.8}
              className="cursor-pointer hover:opacity-80"
              onClick={() => onToggle(s.name)}
              onMouseMove={(e) => {
                const box = ref.current.getBoundingClientRect();
                setTip({
                  x: e.clientX - box.left,
                  y: e.clientY - box.top,
                  title: s.name,
                  lines: [
                    s.region,
                    row ? `Opportunity: ${Math.round(row.opportunity_pct)}th percentile` : "No estimate",
                    row ? `${Math.round(row.reachable_unbanked_farmers).toLocaleString()} reachable unbanked farmers` : "",
                    on ? "Click to remove from shortlist" : "Click to shortlist",
                  ].filter(Boolean),
                });
              }}
              onMouseLeave={() => setTip(null)}
            />
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-600">
        {["low", "moderate", "elevated", "high"].map((b) => (
          <span key={b} className="inline-flex items-center gap-1">
            <span className="h-2.5 w-3 rounded-sm" style={{ backgroundColor: GREEN.colors[b] }} />
            {GREEN.bandLabel[b]}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-3 rounded-sm border-2 border-gray-900" />
          Shortlisted
        </span>
      </div>
      <Tooltip tip={tip} />
    </div>
  );
};

export default DistrictMiniMap;
