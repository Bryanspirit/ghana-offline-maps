// Lending Planner, step 1: choose a market and read its profile as interactive
// infographics before targeting districts. Data: /api/countries, written by
// server/ml/notebooks/05_compare_countries.ipynb (Findex 2025, IMF FAS, WDI).
// District targeting, assessments and plans exist for Ghana only (the prototype),
// and this step says so instead of pretending otherwise.
import { useMemo, useState } from "react";

export const PROTOTYPE = "GHA";
const C = { country: "#047857", ssa: "#0f172a", world: "#94a3b8", track: "#e2e8f0", empty: "#e7e5e4" };
const pct = (v) => (v == null ? "n/a" : `${Math.round(v)}%`);
const one = (v) => (v == null ? "n/a" : v.toFixed(1));
const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

/** Rank of a country among Sub-Saharan economies with data (1 = highest value). */
const rankIn = (list, code, key) => {
  const vals = list.filter((c) => c[key] != null).sort((a, b) => b[key] - a[key]);
  const i = vals.findIndex((c) => c.code === code);
  return i < 0 ? null : { rank: i + 1, of: vals.length };
};

/** Market type from the data, so the headline is never hand-written per country. */
const archetype = (c) => {
  if (c.account_mob != null && c.account_fin != null && c.account_mob > c.account_fin + 15)
    return { label: "Connected but unbanked", tone: "bg-amber-100 text-amber-900",
      line: `${pct(c.account_mob)} of adults use mobile money, but only ${pct(c.account_fin)} have a formal account. Lenders can reach people by phone long before a branch.` };
  if (c.account_fin != null && c.account_fin >= 60)
    return { label: "Bank-led market", tone: "bg-sky-100 text-sky-900",
      line: `${pct(c.account_fin)} of adults already hold a formal account; the gap is in reaching farmers and rural adults within it.` };
  return { label: "Low access on every channel", tone: "bg-rose-100 text-rose-900",
    line: `Only ${pct(c.account_fin)} have a formal account and ${c.account_mob == null ? "mobile money data is missing" : `${pct(c.account_mob)} use mobile money`}: the first step is getting people connected.` };
};

/** Lender takeaways generated from the country's own numbers vs the regional average. */
const takeaways = (c, ssa) => {
  const out = [];
  if (c.account_mob != null && c.account_fin != null && c.account_mob > c.account_fin)
    out.push(["Channel", "Go mobile-first: disburse and collect through mobile money, and use agents for onboarding."]);
  else out.push(["Channel", "Partner with banks or MFIs for branch reach, and add mobile money where agents exist."]);
  if (c.gender_gap_pp != null && c.gender_gap_pp > (ssa.gender_gap_pp ?? 0))
    out.push(["Inclusion", `The gender gap (${one(c.gender_gap_pp)} pts) is wider than the regional average: design products and outreach for women farmers.`]);
  if (c.farmer_digital_info != null && c.farmer_digital_info < (ssa.farmer_digital_info ?? 0))
    out.push(["Sustainability", `Few farmers use digital weather or farm advice (${pct(c.farmer_digital_info)}): bundle advisory services with green loans.`]);
  if (c.climate_shock != null && c.climate_shock > (ssa.climate_shock ?? 0))
    out.push(["Risk", `${pct(c.climate_shock)} were hit by severe weather recently: favour weather-resilient practices and flexible repayment.`]);
  if (c.food_on_credit != null && c.food_on_credit > (ssa.food_on_credit ?? 0))
    out.push(["Affordability", `${pct(c.food_on_credit)} buy food on credit: size first loans cautiously and pair them with savings.`]);
  return out;
};

// ------------------------------------------------------------ small visuals

/** One metric: the country's bar with ticks for the Sub-Saharan and world averages. */
const CompareRow = ({ label, value, ssa, world, onHover }) => (
  <div className="group" onMouseEnter={() => onHover?.({ label, value, ssa, world })} onMouseLeave={() => onHover?.(null)}>
    <div className="flex items-baseline justify-between text-sm">
      <span className="text-gray-700">{label}</span>
      <span className="font-semibold tabular-nums text-gray-900">{pct(value)}</span>
    </div>
    <div className="relative mt-1 h-3 rounded-full" style={{ background: C.track }}>
      {value != null && <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${value}%`, background: C.country }} />}
      {ssa != null && <span className="absolute -top-1 h-5 w-0.5" style={{ left: `${ssa}%`, background: C.ssa }} title={`Sub-Saharan Africa ${pct(ssa)}`} />}
      {world != null && <span className="absolute -top-1 h-5 w-0.5 opacity-80" style={{ left: `${world}%`, background: C.world }} title={`World ${pct(world)}`} />}
    </div>
  </div>
);

const Legend = () => (
  <div className="flex flex-wrap gap-4 text-xs text-gray-600">
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-full" style={{ background: C.country }} />This country</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-0.5" style={{ background: C.ssa }} />Sub-Saharan Africa average</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-0.5" style={{ background: C.world }} />World average</span>
  </div>
);

const DotLegend = () => (
  <div className="flex flex-wrap gap-4 text-xs text-gray-600">
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: C.country }} />This country</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C.ssa }} />Sub-Saharan Africa average</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C.world }} />World average</span>
  </div>
);

const Waffle = ({ value }) => (
  <svg viewBox="0 0 109 109" className="w-full max-w-[150px]" role="img" aria-label={`${pct(value)} of adults sell farm produce`}>
    {Array.from({ length: 100 }, (_, i) => (
      <rect key={i} x={(i % 10) * 11} y={Math.floor(i / 10) * 11} width="9" height="9" rx="1.5"
        fill={value != null && i < Math.round(value) ? C.country : C.empty} />
    ))}
  </svg>
);

/** Gap in points for the country vs regional and world averages, on one scale. */
const GapRow = ({ label, value, ssa, world }) => {
  const max = Math.max(20, value ?? 0, ssa ?? 0, world ?? 0);
  const x = (v) => `${(Math.max(v, 0) / max) * 100}%`;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-gray-700">{label}</span>
        <span className="font-semibold tabular-nums text-gray-900">{value == null ? "n/a" : `${one(value)} pts`}</span>
      </div>
      <div className="relative mt-2 h-4">
        <div className="absolute inset-x-0 top-1/2 h-px bg-gray-200" />
        {world != null && <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: x(world), background: C.world }} title={`World ${one(world)} pts`} />}
        {ssa != null && <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: x(ssa), background: C.ssa }} title={`Sub-Saharan Africa ${one(ssa)} pts`} />}
        {value != null && <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white" style={{ left: x(value), background: C.country }} />}
      </div>
    </div>
  );
};

const Card = ({ title, subtitle, children, className = "" }) => (
  <section className={`rounded-xl border border-gray-200 bg-white p-5 ${className}`}>
    <h3 className="font-semibold text-gray-900">{title}</h3>
    {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

// ------------------------------------------------------------ the step

export const MarketStep = ({ countries, market, onMarket, onContinue }) => {
  const [query, setQuery] = useState("");
  const [allRegions, setAllRegions] = useState(false);
  const [hover, setHover] = useState(null);

  const list = useMemo(() => countries?.countries ?? [], [countries]);
  const ssaList = useMemo(() => list.filter((c) => c.ssa), [list]);
  const shown = useMemo(() => {
    const pool = allRegions ? list : ssaList;
    const q = query.trim().toLowerCase();
    return [...pool].filter((c) => !q || c.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  }, [list, ssaList, allRegions, query]);

  if (!countries) return <p className="text-sm text-gray-500">Loading country data…</p>;

  const c = list.find((x) => x.code === market) ?? list.find((x) => x.code === PROTOTYPE);
  const ssa = countries.aggregates.ssa;
  const world = countries.aggregates.world;
  const type = archetype(c);
  const rMob = c.ssa ? rankIn(ssaList, c.code, "account_mob") : null;
  const rFin = c.ssa ? rankIn(ssaList, c.code, "account_fin") : null;
  const ready = c.code === PROTOTYPE;
  const ratio = (k) => (c[k] != null && ssa[k] ? c[k] / ssa[k] : null);

  return (
    <div className="space-y-5">
      {/* ---- 1. Choose a market ---- */}
      <Card title="Which country are you lending in?" subtitle={`Pick a market to load its profile. ${list.length} economies from World Bank Findex 2025.`}>
        <div className="flex flex-wrap items-center gap-3">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a country…"
            className="w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm" />
          <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5 text-xs">
            {[[false, `Sub-Saharan Africa (${ssaList.length})`], [true, `All (${list.length})`]].map(([v, label]) => (
              <button key={label} type="button" onClick={() => setAllRegions(v)} aria-pressed={allRegions === v}
                className={`rounded px-2.5 py-1 ${allRegions === v ? "bg-emerald-600 text-white" : "text-gray-700 hover:bg-gray-100"}`}>{label}</button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
          {shown.map((x) => (
            <button key={x.code} type="button" onClick={() => onMarket(x.code)} aria-pressed={x.code === c.code}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                x.code === c.code ? "bg-emerald-600 text-white shadow" : "bg-gray-100 text-gray-800 hover:bg-emerald-50 hover:text-emerald-900"
              }`}>
              {x.name}
              {x.code === PROTOTYPE && <span className={`ml-1.5 rounded px-1 text-[10px] ${x.code === c.code ? "bg-white/20" : "bg-emerald-100 text-emerald-800"}`}>Prototype ready</span>}
            </button>
          ))}
          {shown.length === 0 && <p className="text-xs text-gray-500">No country matches “{query}”.</p>}
        </div>
      </Card>

      {/* ---- 2. Verdict ---- */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-2xl font-bold text-gray-900">{c.name}</h3>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${type.tone}`}>{type.label}</span>
          {ready
            ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">District data ready</span>
            : <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">Country profile only</span>}
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-gray-700">{type.line}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Formal account", pct(c.account_fin), rFin ? `${ordinal(rFin.rank)} of ${rFin.of} in SSA` : `SSA avg ${pct(ssa.account_fin)}`],
            ["Mobile money", pct(c.account_mob), rMob ? `${ordinal(rMob.rank)} of ${rMob.of} in SSA` : `SSA avg ${pct(ssa.account_mob)}`],
            ["Adults who farm", pct(c.farmer_share), `SSA avg ${pct(ssa.farmer_share)}`],
            ["Farmers banked", pct(c.farmer_account_fin), `SSA avg ${pct(ssa.farmer_account_fin)}`],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs text-gray-600">{label}</p>
              <p className="text-2xl font-bold tabular-nums text-gray-900">{value}</p>
              <p className="text-[11px] text-gray-500">{sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---- 3. Infographics ---- */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Access to finance" subtitle="% of adults · hover a row to compare">
          <Legend />
          <div className="mt-4 space-y-4">
            {[["account", "Any account"], ["account_fin", "Formal financial account"], ["account_mob", "Mobile money account"],
              ["borrowed_formal", "Borrowed formally"], ["saved_formal", "Saved at a formal institution"]].map(([k, label]) => (
              <CompareRow key={k} label={label} value={c[k]} ssa={ssa[k]} world={world[k]} onHover={setHover} />
            ))}
          </div>
          <p className="mt-3 h-4 text-xs text-gray-600" aria-live="polite">
            {hover && `${hover.label}: ${c.name} ${pct(hover.value)} · Sub-Saharan Africa ${pct(hover.ssa)} · World ${pct(hover.world)}`}
          </p>
        </Card>

        <Card title="Farmers" subtitle="Adults who sold farm produce in the past year, and how they're served">
          <div className="grid gap-5 sm:grid-cols-5">
            <div className="sm:col-span-2">
              <Waffle value={c.farmer_share} />
              <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900">{pct(c.farmer_share)}</p>
              <p className="text-xs text-gray-600">of adults farm · SSA {pct(ssa.farmer_share)}</p>
            </div>
            <div className="space-y-4 sm:col-span-3">
              {[["farmer_account_fin", "Have a formal account"], ["farmer_paid_digitally", "Paid into an account or phone"],
                ["farmer_digital_info", "Use digital weather or farm info"]].map(([k, label]) => (
                <CompareRow key={k} label={label} value={c[k]} ssa={ssa[k]} world={world[k]} onHover={setHover} />
              ))}
            </div>
          </div>
        </Card>

        <Card title="Who is left behind" subtitle="Gap in formal accounts, percentage points (further right = wider gap)">
          <div className="space-y-5">
            <GapRow label="Men minus women" value={c.gender_gap_pp} ssa={ssa.gender_gap_pp} world={world.gender_gap_pp} />
            <GapRow label="Urban minus rural" value={c.rural_gap_pp} ssa={ssa.rural_gap_pp} world={world.rural_gap_pp} />
          </div>
          <div className="mt-4"><DotLegend /></div>
        </Card>

        <Card title="Infrastructure & risk" subtitle="Access points per 100,000 adults (IMF) and exposure (Findex)">
          <div className="grid grid-cols-3 gap-3">
            {[["bank_branches_per_100k", "Bank branches"], ["atms_per_100k", "ATMs"], ["mobile_money_agents_per_100k", "Mobile-money agents"]].map(([k, label]) => {
              const r = ratio(k);
              return (
                <div key={k} className="rounded-lg bg-gray-50 p-3">
                  <p className="text-[11px] text-gray-600">{label}</p>
                  <p className="text-xl font-bold tabular-nums text-gray-900">{c[k] == null ? "n/a" : Math.round(c[k]).toLocaleString()}</p>
                  <p className="text-[11px] text-gray-500">{r == null ? `SSA ${ssa[k] == null ? "n/a" : Math.round(ssa[k])}` : `${r.toFixed(1)}× the SSA average`}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 space-y-4">
            <CompareRow label="Hit by a natural disaster or severe weather" value={c.climate_shock} ssa={ssa.climate_shock} world={world.climate_shock} onHover={setHover} />
            <CompareRow label="Bought food on credit" value={c.food_on_credit} ssa={ssa.food_on_credit} world={world.food_on_credit} onHover={setHover} />
          </div>
          {c.gdp_pc_ppp != null && (
            <p className="mt-3 text-xs text-gray-600">GDP per capita (PPP): <span className="font-semibold">${Math.round(c.gdp_pc_ppp).toLocaleString()}</span> · SSA avg ${Math.round(ssa.gdp_pc_ppp).toLocaleString()}</p>
          )}
        </Card>
      </div>

      {/* ---- 4. What it means + next step ---- */}
      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
        <h3 className="font-semibold text-emerald-950">What this means for a lender in {c.name}</h3>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {takeaways(c, ssa).map(([tag, text]) => (
            <li key={tag} className="rounded-lg bg-white/70 p-3 text-sm text-gray-800">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-emerald-700">{tag}</span>{text}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {ready ? (
            <button type="button" onClick={onContinue} className="rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
              Target Ghana&apos;s districts →
            </button>
          ) : (
            <>
              <p className="text-sm text-emerald-950">
                District targeting needs a country&apos;s census by district. It&apos;s built for <b>Ghana</b> so far; {c.name} can be added when its census cross-tabs are available.
              </p>
              <button type="button" onClick={() => { onMarket(PROTOTYPE); onContinue(); }}
                className="rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
                Continue with Ghana →
              </button>
            </>
          )}
        </div>
      </section>
      <p className="text-[11px] text-gray-500">
        Sources: World Bank Global Findex 2025 (country rates), IMF Financial Access Survey, World Bank WDI · regional figures are simple country averages · notebook 05.
      </p>
    </div>
  );
};
