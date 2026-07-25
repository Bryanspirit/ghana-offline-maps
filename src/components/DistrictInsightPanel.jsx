import { useEffect, useState } from "react";
import { BAND_COLORS, BAND_COPY, fmtInt, ordinal } from "../utils/populationPressure";

/**
 * Slide-in panel that fetches and displays the Insights API response for one
 * district. Self-contained: give it a district and it handles the request.
 *
 * @param {object} props
 * @param {{name: string, region: string} | null} props.district
 * @param {() => void} props.onClose
 */
const DistrictInsightPanel = ({ district, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!district) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setData(null);

    fetch(`/api/districts/insights?name=${encodeURIComponent(district.name)}&region=${encodeURIComponent(district.region)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        console.error("Failed to load district insights:", err);
        if (!cancelled) setData({ district, status: "error" });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [district?.name, district?.region]);

  if (!district) return null;

  const prediction = data?.predictions?.[0];
  const populationSeries = data?.indicators?.filter((i) => i.code === "population_total") || [];
  const growthIndicator = data?.indicators?.find((i) => i.code === "population_growth_cagr");

  return (
    <div className="absolute top-0 right-0 h-full w-full sm:w-[380px] bg-slate-950 border-l border-slate-800 text-slate-100 z-20 overflow-y-auto shadow-2xl">
      <div className="p-5">
        <button onClick={onClose} className="block text-xs text-slate-400 hover:text-slate-200 mb-4 font-semibold">
          ✕ Close
        </button>

        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">{district.region}</span>
        <h2 className="text-2xl font-extrabold mt-0.5 mb-4">{district.name}</h2>

        {loading && (
          <div className="flex items-center justify-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500" />
          </div>
        )}

        {!loading && data?.status === "error" && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl text-sm">
            Could not load insights for this district. Is the backend running?
          </div>
        )}

        {!loading && data?.status === "no_data" && (
          <div className="bg-slate-900/60 border border-slate-800 border-dashed p-4 rounded-xl text-sm text-slate-400">
            No indicators have been ingested for this district yet.
          </div>
        )}

        {!loading && prediction && (
          <>
            <div
              className="rounded-xl p-4 mb-4 border"
              style={{
                backgroundColor: `${BAND_COLORS[prediction.band]}1a`,
                borderColor: `${BAND_COLORS[prediction.band]}55`,
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: BAND_COLORS[prediction.band] }}>
                  {prediction.band} pressure
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {ordinal(prediction.score)} percentile
                </span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">{BAND_COPY[prediction.band]}</p>
            </div>

            {growthIndicator && (
              <div className="mb-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
                  Annual growth rate (CAGR)
                </p>
                <p className="text-3xl font-extrabold text-cyan-400">
                  {Number(growthIndicator.value) >= 0 ? "+" : ""}
                  {Number(growthIndicator.value).toFixed(2)}%
                  <span className="text-sm text-slate-500 font-normal ml-1">/ year</span>
                </p>
              </div>
            )}

            {populationSeries.length > 0 && (
              <div className="mb-5">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-2">Population</p>
                <div className="flex items-end gap-4">
                  {populationSeries
                    .sort((a, b) => a.year - b.year)
                    .map((p) => (
                      <div key={p.year}>
                        <p className="text-lg font-bold">{fmtInt(p.value)}</p>
                        <p className="text-xs text-slate-500">{p.year} census</p>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="border-t border-slate-800 pt-4 mt-4">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mb-2">
                Methodology &amp; source
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Growth rate is the real compound annual growth rate between the 2010 and 2021 Population &amp;
                Housing Censuses (Ghana Statistical Service StatsBank). The percentile ranks this district's growth
                rate against all 272 districts nationally — it is a relative population-pressure signal, not a
                validated food-insecurity probability. Agriculture and infrastructure indicators will layer in as
                later inputs to this model.
              </p>
              <p className="text-[10px] text-slate-600 mt-2">
                Computed {new Date(prediction.computed_at).toLocaleString()}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DistrictInsightPanel;
