import { useCallback, useEffect, useMemo, useState } from "react";
import ScatterPlot from "../components/charts/ScatterPlot";
import RankedBars from "../components/charts/RankedBars";
import DriverBars from "../components/charts/DriverBars";
import { COLORS, formatValue } from "../components/charts/chartUtils";
import { apiUrl } from "../utils/api";

const FOCUS = "GHA";

const X_OPTIONS = [
  { key: "gdp_pc_ppp", log: true },
  { key: "bank_branches_per_100k", log: true },
  { key: "phone_ownership" },
  { key: "mobile_money_agents_per_100k", log: true },
  { key: "secondary_plus" },
];
const Y_OPTIONS = ["account_fin", "account_mob", "farmer_account_fin", "farmer_paid_digitally", "farmer_digital_info"];
const HEADLINES = ["account_fin", "account_mob", "farmer_account_fin", "farmer_paid_digitally"];
const RANK_GROUPS = [
  { id: "access", label: "Access" },
  { id: "farming", label: "Farmers & sustainability" },
  { id: "equity", label: "Equity gaps" },
  { id: "drivers", label: "Infrastructure & context" },
];

const Select = ({ label, value, onChange, options }) => (
  <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
    {label}
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-emerald-500 focus:outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </label>
);

const Card = ({ title, subtitle, children, className = "" }) => (
  <section className={`rounded-xl border border-gray-200 bg-white p-4 sm:p-5 ${className}`}>
    <h2 className="text-base font-semibold text-gray-900">{title}</h2>
    {subtitle && <p className="mt-0.5 text-sm text-gray-600">{subtitle}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

const LegendDot = ({ color, label }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-gray-700">
    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
    {label}
  </span>
);

/** Plain-language findings computed from the data, so they stay true if it's rebuilt. */
const buildFindings = (ghana, ssa, world, drivers) => {
  const out = [];
  const gap = ghana.account_mob - ghana.account_fin;
  out.push(
    `Mobile money reaches ${formatValue(ghana.account_mob, "%")} of Ghanaian adults, but only ${formatValue(ghana.account_fin, "%")} have a formal account: a ${gap.toFixed(0)}-point gap that formal lenders aren't reaching.`
  );
  if (ghana.farmer_account_fin != null && ssa.farmer_account_fin != null) {
    out.push(
      `${formatValue(ghana.farmer_account_fin, "%")} of Ghana's farmers have a formal account (Sub-Saharan Africa average ${formatValue(ssa.farmer_account_fin, "%")}), and ${formatValue(ghana.farmer_paid_digitally, "%")} are paid for their produce into an account or phone. Every cash payment is a missed credit history.`
    );
  }
  if (ghana.gender_gap_pp != null) {
    out.push(
      `Men in Ghana are ${ghana.gender_gap_pp.toFixed(0)} points more likely than women to have a formal account (Sub-Saharan Africa average ${ssa.gender_gap_pp?.toFixed(0)} points, world ${world.gender_gap_pp?.toFixed(0)} points).`
    );
  }
  const mob = drivers?.account_mob?.effects?.find((e) => e.driver === "log_branches");
  if (mob && mob.effect_pp < 0 && mob.ci90[1] < 0) {
    out.push(
      "Across countries, mobile money is more widespread where bank branches are scarce. It fills the gap banks leave, which makes it the natural channel for reaching rural farmers."
    );
  }
  return out;
};

const CountryComparison = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [peers, setPeers] = useState("ssa");
  const [xKey, setXKey] = useState("gdp_pc_ppp");
  const [yKey, setYKey] = useState("account_fin");
  const [rankKey, setRankKey] = useState("farmer_account_fin");
  const [driverTarget, setDriverTarget] = useState("account_fin");
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    fetch(apiUrl("/api/countries"))
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const metric = useCallback((key) => ({ key, ...(data?.metrics?.[key] ?? { label: key, unit: "" }) }), [data]);
  const isPeer = useCallback((r) => (peers === "ssa" ? r.region?.includes("Sub-Saharan") : true), [peers]);
  const roleOf = useCallback((r) => (r.code === FOCUS ? "focus" : isPeer(r) ? "peer" : "context"), [isPeer]);

  const peerRows = useMemo(() => (data ? data.countries.filter(isPeer) : []), [data, isPeer]);

  if (error) {
    return (
      <div className="p-6 text-sm text-rose-700">
        Could not load the country dataset ({error}). Is the backend running, and has{" "}
        <code>server/ml/notebooks/05_compare_countries.ipynb</code> been run?
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex h-[calc(100vh-2.5rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-emerald-600" />
      </div>
    );
  }

  const ghana = data.countries.find((c) => c.code === FOCUS);
  const { ssa, world } = data.aggregates;
  const peerLabel = peers === "ssa" ? "Sub-Saharan Africa" : "All economies";
  const xOpt = X_OPTIONS.find((o) => o.key === xKey);
  const drivers = data.drivers[driverTarget];
  const findings = buildFindings(ghana, ssa, world, data.drivers);
  const tableMetrics = Object.keys(data.metrics);

  return (
    <div className="h-[calc(100vh-2.5rem)] overflow-y-auto bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <header>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">AgriPulse · Compare countries</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">How Ghana compares on financial inclusion</h1>
          <p className="mt-2 max-w-3xl text-sm text-gray-600">
            {data.countries.length} economies from the World Bank Global Findex 2025, with banking infrastructure from the
            IMF Financial Access Survey and income from the World Bank. Ghana is in orange.
          </p>
        </header>

        <div className="mt-5 flex flex-wrap items-end gap-3" role="group" aria-label="Filters">
          <div className="flex flex-col gap-1 text-xs font-medium text-gray-600">
            Compare against
            <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5">
              {[
                ["ssa", "Sub-Saharan Africa"],
                ["all", "All economies"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setPeers(id)}
                  aria-pressed={peers === id}
                  className={`rounded px-3 py-1 text-sm ${peers === id ? "bg-emerald-600 text-white" : "text-gray-700 hover:bg-gray-100"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {HEADLINES.map((key) => {
            const m = metric(key);
            const ranked = peerRows.filter((r) => r[key] != null).sort((a, b) => b[key] - a[key]);
            const rank = ranked.findIndex((r) => r.code === FOCUS) + 1;
            return (
              <div key={key} className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs font-medium text-gray-600">{m.label}</p>
                <p className="mt-1 text-3xl font-bold text-gray-900">{formatValue(ghana[key], m.unit)}</p>
                <p className="mt-1 text-xs text-gray-600">
                  Sub-Saharan Africa {formatValue(ssa[key], m.unit)} · World {formatValue(world[key], m.unit)}
                </p>
                {rank > 0 && (
                  <p className="mt-1 text-xs text-gray-500">
                    Rank {rank} of {ranked.length} ({peerLabel})
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <section className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
          <h2 className="text-base font-semibold text-emerald-950">What the data says</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-emerald-950">
            {findings.map((f) => (
              <li key={f} className="flex gap-2">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                {f}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-5 grid gap-5 lg:grid-cols-5">
          <Card
            className="lg:col-span-3"
            title="Where Ghana sits"
            subtitle="Each dot is a country. Pick an outcome and a factor that might explain it."
          >
            <div className="mb-3 flex flex-wrap gap-3">
              <Select
                label="Outcome (vertical)"
                value={yKey}
                onChange={setYKey}
                options={Y_OPTIONS.map((k) => ({ value: k, label: metric(k).label }))}
              />
              <Select
                label="Factor (horizontal)"
                value={xKey}
                onChange={setXKey}
                options={X_OPTIONS.map((o) => ({ value: o.key, label: metric(o.key).label }))}
              />
            </div>
            <div className="mb-2 flex flex-wrap gap-4">
              <LegendDot color={COLORS.ghana} label="Ghana" />
              <LegendDot color={COLORS.peer} label={peers === "ssa" ? "Sub-Saharan Africa" : "Other economies"} />
              {peers === "ssa" && <LegendDot color={COLORS.context} label="Rest of world" />}
            </div>
            <ScatterPlot rows={data.countries} x={{ ...metric(xKey), log: xOpt?.log }} y={metric(yKey)} roleOf={roleOf} />
          </Card>

          <Card
            className="lg:col-span-2"
            title={`What explains ${driverTarget === "account_fin" ? "formal account" : "mobile money"} ownership across countries?`}
            subtitle={`Standardised regression across ${drivers.n_countries} countries. The model explains ${Math.round(
              drivers.cv_r2 * 100
            )}% of the variation between countries, measured on held-out countries.`}
          >
            <div className="mb-3 inline-flex rounded-md border border-gray-300 bg-white p-0.5">
              {[
                ["account_fin", "Formal account"],
                ["account_mob", "Mobile money"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setDriverTarget(id)}
                  aria-pressed={driverTarget === id}
                  className={`rounded px-3 py-1 text-sm ${driverTarget === id ? "bg-emerald-600 text-white" : "text-gray-700 hover:bg-gray-100"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <DriverBars effects={drivers.effects} />
            <p className="mt-2 text-xs text-gray-500">
              Bar = change in {drivers.target_label.toLowerCase()} (percentage points) when a factor rises by one standard
              deviation, holding the others fixed. Whisker = 90% interval; hollow bars cross zero. These are associations,
              not proven causes.
              {drivers.cv_r2 < 0.4 && " This model explains little of the variation, so read it as a hint, not a finding."}
            </p>
          </Card>
        </div>

        <Card className="mt-5" title="Country ranking" subtitle={`${peerLabel}, highest first. Hover a bar for its value.`}>
          <div className="mb-3">
            <Select
              label="Measure"
              value={rankKey}
              onChange={setRankKey}
              options={RANK_GROUPS.flatMap((g) =>
                Object.entries(data.metrics)
                  .filter(([, m]) => m.group === g.id)
                  .map(([k, m]) => ({ value: k, label: `${g.label}: ${m.label}` }))
              )}
            />
          </div>
          <div className={peers === "all" ? "max-h-[560px] overflow-y-auto pr-1" : ""}>
            <RankedBars rows={peerRows} metric={metric(rankKey)} focusCode={FOCUS} />
          </div>
        </Card>

        <section className="mt-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
          <button onClick={() => setShowTable((s) => !s)} className="text-sm font-semibold text-emerald-700 hover:text-emerald-900" aria-expanded={showTable}>
            {showTable ? "Hide" : "Show"} the data table ({peerRows.length} economies)
          </button>
          {showTable && (
            <div className="mt-3 max-h-[480px] overflow-auto">
              <table className="min-w-full text-left text-xs">
                <thead className="sticky top-0 bg-gray-100 text-gray-700">
                  <tr>
                    <th className="px-2 py-2 font-semibold">Economy</th>
                    {tableMetrics.map((k) => (
                      <th key={k} className="px-2 py-2 font-semibold whitespace-nowrap" title={data.metrics[k].label}>
                        {data.metrics[k].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...peerRows]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((r) => (
                      <tr key={r.code} className={`border-t border-gray-100 ${r.code === FOCUS ? "bg-orange-50 font-semibold" : ""}`}>
                        <td className="px-2 py-1.5 whitespace-nowrap">{r.name}</td>
                        {tableMetrics.map((k) => (
                          <td key={k} className="px-2 py-1.5 tabular-nums whitespace-nowrap">
                            {formatValue(r[k], data.metrics[k].unit)}
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="mt-5 pb-6 text-xs text-gray-500">
          <p className="font-semibold text-gray-700">Sources</p>
          <ul className="mt-1 space-y-0.5">
            {Object.entries(data.sources).map(([k, v]) => (
              <li key={k}>
                <span className="font-medium text-gray-700">{k}:</span> {v}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            Regional and world figures are simple averages of country rates. Rates based on fewer than 30 survey
            responses are not shown.
          </p>
        </footer>
      </div>
    </div>
  );
};

export default CountryComparison;
