import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { coverageOf, summarizeArea } from "../utils/areaInsights";
import { apiUrl } from "../utils/api";

const fmt = (n) => (n == null ? "—" : Math.round(n).toLocaleString());
const pct = (n) => (n == null ? "—" : `${Math.round(n)}%`);
const SHORTLIST_KEY = "agripulse.shortlist";

// District figures are fetched once per page load and shared by every drawing.
let dataPromise = null;
const loadDistrictData = () => {
  dataPromise ??= Promise.all([
    fetch(apiUrl("/api/districts/finance")).then((r) => (r.ok ? r.json() : [])),
    fetch(apiUrl("/api/districts/indicator?code=population_total&year=2021")).then((r) => (r.ok ? r.json() : [])),
  ])
    .then(([finance, population]) => {
      const byName = {};
      finance.forEach((f) => {
        byName[f.name] = { ...f };
      });
      population.forEach((p) => {
        byName[p.name] = { ...(byName[p.name] || {}), population: p.value };
      });
      return byName;
    })
    .catch(() => {
      dataPromise = null;
      return null;
    });
  return dataPromise;
};

const Stat = ({ label, value, sub }) => (
  <div className="rounded-lg bg-slate-900/70 p-2">
    <p className="text-base font-bold text-slate-50">{value}</p>
    <p className="text-[11px] leading-tight text-slate-400">{label}</p>
    {sub && <p className="text-[10px] text-slate-500">{sub}</p>}
  </div>
);

/**
 * Insights for a drawn area: people, farmers and unbanked farmers inside it,
 * which districts it covers, and a shortcut into the Lending Planner.
 *
 * @param {object} props
 * @param {Array<[number, number]>} props.ring - closed [lng, lat] ring
 * @param {string} props.title - e.g. "Drawn area" or "10 km radius"
 * @param {(district: {name: string, region: string}) => void} props.onOpenDistrict
 * @param {() => void} props.onClear
 */
const AreaInsightCard = ({ ring, title, onOpenDistrict, onClear }) => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState(null);

  useEffect(() => {
    loadDistrictData().then((d) => (d ? setData(d) : setFailed(true)));
  }, []);
  useEffect(() => setAdded(null), [ring]);

  const coverage = useMemo(() => coverageOf(ring), [ring]);
  const summary = useMemo(() => (data ? summarizeArea(coverage, data) : null), [coverage, data]);
  // Districts that make up a meaningful part of the drawn area.
  const main = coverage.districts.filter((d) => d.coveredKm2 / coverage.areaKm2 >= 0.05);

  const addToPlan = () => {
    try {
      const current = JSON.parse(localStorage.getItem(SHORTLIST_KEY) || "[]");
      const names = main.map((d) => d.name).filter((n) => !current.includes(n));
      localStorage.setItem(SHORTLIST_KEY, JSON.stringify([...current, ...names]));
      setAdded(names.length);
    } catch {
      setAdded(-1);
    }
  };

  return (
    <div className="max-h-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-slate-100 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">Area insights</p>
          <p className="text-sm font-semibold">
            {title} · {fmt(coverage.areaKm2)} km²
          </p>
        </div>
        <button type="button" onClick={onClear} className="text-xs text-slate-400 hover:text-slate-100" aria-label="Clear area">
          ✕ Clear
        </button>
      </div>

      {coverage.districts.length === 0 && <p className="mt-2 text-xs text-slate-400">This area is outside Ghana&apos;s districts.</p>}
      {failed && <p className="mt-2 text-xs text-rose-300">Couldn&apos;t load district figures. Is the backend running?</p>}
      {!data && !failed && coverage.districts.length > 0 && <p className="mt-2 text-xs text-slate-400">Calculating…</p>}

      {summary && coverage.districts.length > 0 && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="people live here (est.)" value={fmt(summary.population)} sub={`${fmt(summary.density)} per km²`} />
            <Stat label="adults work in agriculture" value={fmt(summary.farmers)} />
            <Stat label="farmers with a phone but no formal account" value={fmt(summary.reachableUnbanked)} />
            <Stat
              label="adults with a formal account"
              value={pct(summary.formalAccountPct)}
              sub={`${pct(summary.phoneOwnershipPct)} own a phone`}
            />
          </div>

          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Districts covered ({coverage.districts.length})
          </p>
          <ul className="mt-1 space-y-1">
            {coverage.districts.slice(0, 6).map((d) => (
              <li key={d.name}>
                <button
                  type="button"
                  onClick={() => onOpenDistrict({ name: d.name, region: d.region })}
                  className="flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-slate-800"
                >
                  <span className="truncate">{d.name}</span>
                  <span className="shrink-0 text-slate-400">
                    {Math.round((d.coveredKm2 / coverage.areaKm2) * 100)}% of area · {Math.round(d.share * 100)}% of district
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {coverage.districts.length > 6 && <p className="text-[11px] text-slate-500">+ {coverage.districts.length - 6} more</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addToPlan}
              disabled={main.length === 0}
              className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              Add {main.length} district{main.length === 1 ? "" : "s"} to lending plan
            </button>
            {added != null && added >= 0 && (
              <Link to="/plan?step=districts" className="text-xs font-semibold text-emerald-300 hover:text-emerald-200">
                {added === 0 ? "Already in plan" : `✓ Added ${added}`} · open planner →
              </Link>
            )}
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-500">
            Estimates assume people are spread evenly within each district: each district&apos;s census and model figures are
            scaled by the share of its area inside the shape.
          </p>
        </>
      )}
    </div>
  );
};

export default AreaInsightCard;
