import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SEARCH_INDEX from "../data/searchIndex.json";
import CreditCheckTool from "../components/CreditCheckTool";
import DistrictMiniMap from "../components/DistrictMiniMap";
import { findDistrictAt, findDistrictByName } from "../utils/districtLookup";
import { apiUrl } from "../utils/api";
import {
  PIPELINE_STEPS,
  channelFor,
  entryProductFor,
  planNarrative,
  planToCsv,
  summarizeImpact,
  summarizePipeline,
  summarizePlan,
} from "../utils/lendingPlan";

const STEPS = [
  { id: "context", title: "Understand the market", question: "Where does Ghana stand, and why?" },
  { id: "districts", title: "Target districts", question: "Which districts should we enter?" },
  { id: "farmers", title: "Assess farmers", question: "What should we offer each farmer?" },
  { id: "plan", title: "Lending plan", question: "What do we take to the credit committee?" },
];

// Per-viewer convenience only: the plan lives in this browser. Every access is
// guarded because storage can be unavailable (private mode, blocked storage).
const load = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* the plan still works for this visit */
  }
};

const fmt = (n) => (n == null ? "—" : Math.round(n).toLocaleString());
const pct = (n) => (n == null ? "—" : `${Math.round(n)}%`);

const Tile = ({ label, value, sub }) => (
  <div className="rounded-xl border border-gray-200 bg-white p-4">
    <p className="text-xs font-medium text-gray-600">{label}</p>
    <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
    {sub && <p className="mt-0.5 text-xs text-gray-500">{sub}</p>}
  </div>
);

// ---------------------------------------------------------------- Step 1

const ContextStep = ({ countries }) => {
  if (!countries) return <p className="text-sm text-gray-500">Loading country data…</p>;
  const g = countries.countries.find((c) => c.code === "GHA");
  const ssa = countries.aggregates.ssa;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Formal financial account" value={pct(g.account_fin)} sub={`Sub-Saharan Africa ${pct(ssa.account_fin)}`} />
        <Tile label="Mobile money account" value={pct(g.account_mob)} sub={`Sub-Saharan Africa ${pct(ssa.account_mob)}`} />
        <Tile label="Farmers with a formal account" value={pct(g.farmer_account_fin)} sub={`Sub-Saharan Africa ${pct(ssa.farmer_account_fin)}`} />
        <Tile label="Farmers paid digitally" value={pct(g.farmer_paid_digitally)} sub={`Sub-Saharan Africa ${pct(ssa.farmer_paid_digitally)}`} />
      </div>
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        <p className="font-semibold">The opportunity in one line</p>
        <p className="mt-1">
          Mobile money already reaches {pct(g.account_mob)} of Ghanaian adults, but only {pct(g.account_fin)} have a formal
          account. A lender can reach farmers through their phones long before they ever visit a bank.
        </p>
        <ul className="mt-2 space-y-1 text-emerald-900">
          <li>
            • Across {countries.drivers.account_fin.n_countries} countries, income explains most of the difference in formal
            access, and mobile money is more common where bank branches are scarce.
          </li>
          <li>• Men in Ghana are {Math.round(g.gender_gap_pp)} points more likely than women to have a formal account.</li>
        </ul>
      </div>
      <Link to="/countries" className="inline-block text-sm font-semibold text-emerald-700 hover:text-emerald-900">
        See the full country comparison →
      </Link>
    </div>
  );
};

// ---------------------------------------------------------------- Step 2

const SORTS = {
  opportunity: { label: "Green opportunity", fn: (a, b) => b.opportunity_pct - a.opportunity_pct },
  reachable: { label: "Most reachable unbanked farmers", fn: (a, b) => b.reachable_unbanked_farmers - a.reachable_unbanked_farmers },
  lowAccess: { label: "Lowest farmer access", fn: (a, b) => a.farmer_formal_account_pct - b.farmer_formal_account_pct },
};

/** Finds a town/village/district and reports which district it belongs to. */
const PlaceFinder = ({ byName, shortlist, toggle }) => {
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2 || found) return [];
    return SEARCH_INDEX.filter((e) => e.type !== "Region" && e.name.toLowerCase().includes(s)).slice(0, 6);
  }, [q, found]);

  const pick = (entry) => {
    const center = entry.center ?? [(entry.bbox[0] + entry.bbox[2]) / 2, (entry.bbox[1] + entry.bbox[3]) / 2];
    const district = (entry.type === "District" && findDistrictByName(entry.name)) || findDistrictAt(center);
    setFound({ place: entry.name, row: district && byName[district.name] });
    setQ(entry.name);
  };

  return (
    <div className="relative">
      <label htmlFor="place-find" className="text-xs font-medium text-gray-600">
        Find a town, village or district
      </label>
      <input
        id="place-find"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setFound(null);
        }}
        placeholder="e.g. Prabo, Techiman, Bolgatanga"
        className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm"
      />
      {results.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full rounded-md border border-gray-200 bg-white shadow-lg">
          {results.map((e, i) => (
            <li key={`${e.name}-${i}`}>
              <button type="button" onClick={() => pick(e)} className="flex w-full justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-gray-50">
                <span>{e.name}</span>
                <span className="text-xs text-gray-500">{e.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found && (
        <div className="mt-2 rounded-lg border border-gray-200 bg-white p-3 text-sm">
          {found.row ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {found.place !== found.row.name && <span className="text-gray-500">{found.place} is in </span>}
                <span className="font-semibold text-gray-900">{found.row.name}</span>
                <span className="text-gray-500">
                  {" "}
                  · {Math.round(found.row.opportunity_pct)}th pct · {fmt(found.row.reachable_unbanked_farmers)} reachable unbanked farmers
                </span>
              </span>
              <button
                type="button"
                onClick={() => toggle(found.row.name)}
                className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
              >
                {shortlist.includes(found.row.name) ? "Remove" : "Add to shortlist"}
              </button>
            </div>
          ) : (
            <span className="text-gray-600">No district estimate found for {found.place}.</span>
          )}
        </div>
      )}
    </div>
  );
};

const DistrictsStep = ({ rows, byName, shortlist, toggle, addMany }) => {
  const [region, setRegion] = useState("");
  const [sort, setSort] = useState("opportunity");
  const [showAll, setShowAll] = useState(false);
  const regions = useMemo(() => [...new Set(rows.map((r) => r.region))].sort(), [rows]);
  const list = rows.filter((r) => !region || r.region === region).sort(SORTS[sort].fn);
  const visible = showAll ? list : list.slice(0, 15);

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-sm font-semibold text-gray-900">Click districts to shortlist them</p>
          <p className="mb-3 text-xs text-gray-500">Darker green = bigger green-finance opportunity.</p>
          <DistrictMiniMap byName={byName} shortlist={shortlist} onToggle={toggle} />
        </div>
      </div>
      <div className="space-y-3 lg:col-span-3">
        <PlaceFinder byName={byName} shortlist={shortlist} toggle={toggle} />
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-gray-600">
            Region
            <select value={region} onChange={(e) => setRegion(e.target.value)} className="mt-1 block rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm">
              <option value="">All regions</option>
              {regions.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-gray-600">
            Rank by
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="mt-1 block rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm">
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => addMany(list.slice(0, 10).map((r) => r.name))}
            className="rounded-md border border-emerald-600 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            Add top 10{region ? ` in ${region}` : ""}
          </button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600">
              <tr>
                <th className="px-3 py-2">
                  <span className="sr-only">Shortlist</span>
                </th>
                <th className="px-3 py-2 font-semibold">District</th>
                <th className="px-3 py-2 font-semibold">Opportunity</th>
                <th className="px-3 py-2 font-semibold">Reachable unbanked farmers</th>
                <th className="px-3 py-2 font-semibold">Farmers banked</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const on = shortlist.includes(r.name);
                return (
                  <tr key={r.name} onClick={() => toggle(r.name)} className={`cursor-pointer border-t border-gray-100 hover:bg-gray-50 ${on ? "bg-emerald-50" : ""}`}>
                    <td className="px-3 py-1.5">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggle(r.name)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Shortlist ${r.name}`}
                        className="h-4 w-4 accent-emerald-600"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <span className="font-medium text-gray-900">{r.name}</span>
                      <span className="block text-xs text-gray-500">{r.region}</span>
                    </td>
                    <td className="px-3 py-1.5 tabular-nums">{Math.round(r.opportunity_pct)}th pct</td>
                    <td className="px-3 py-1.5 tabular-nums">{fmt(r.reachable_unbanked_farmers)}</td>
                    <td className="px-3 py-1.5 tabular-nums">{pct(r.farmer_formal_account_pct)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {list.length > 15 && (
          <button type="button" onClick={() => setShowAll((s) => !s)} className="text-sm font-semibold text-emerald-700">
            {showAll ? "Show top 15" : `Show all ${list.length} districts`}
          </button>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- Step 3

const FarmersStep = ({ selected, farmers, onSave, onRemove }) => {
  const [district, setDistrict] = useState(selected[0]?.name ?? "");
  // District data can arrive after this step mounts (e.g. opened from its URL).
  const first = selected[0]?.name;
  useEffect(() => {
    if (!district && first) setDistrict(first);
  }, [district, first]);
  const countFor = (name) => farmers.filter((f) => f.district === name).length;
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <p className="text-sm text-gray-700">
          Field officers assess each farmer they meet. Pick a shortlisted district, fill in the farmer&apos;s details, then
          press <span className="font-semibold">Add to plan</span>. Assessments are kept only in this browser.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {selected.map((r) => (
            <button
              key={r.name}
              type="button"
              onClick={() => setDistrict(r.name)}
              aria-pressed={district === r.name}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                district === r.name ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {r.name}
              {countFor(r.name) > 0 && <span className="ml-1 opacity-80">({countFor(r.name)})</span>}
            </button>
          ))}
        </div>
      </div>

      <CreditCheckTool initialDistrict={district} shortlist={selected.map((r) => r.name)} onSave={onSave} />

      {farmers.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-sm font-semibold text-gray-900">Assessed so far ({farmers.length})</p>
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {farmers.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <span>
                  <span className="font-medium text-gray-900">{f.label}</span>
                  <span className="text-gray-500"> · {f.district}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-gray-700">{f.stepTitle}</span>
                  {f.greenTerms && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">Green terms</span>}
                  <button type="button" onClick={() => onRemove(f.id)} className="text-xs text-gray-500 hover:text-rose-700">
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- Step 4

const PlanStep = ({ selected, farmers, onRemoveDistrict }) => {
  const [copied, setCopied] = useState(false);
  const s = summarizePlan(selected);
  const p = summarizePipeline(farmers);
  const impact = summarizeImpact(farmers);
  const narrative = planNarrative(selected, farmers);

  const download = () => {
    const blob = new Blob([planToCsv(selected)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agripulse-lending-plan.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const copy = () => {
    navigator.clipboard
      ?.writeText(narrative)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Districts" value={s.districts} sub={s.regions.join(", ")} />
        <Tile label="Farmers (15+)" value={fmt(s.farmers)} sub={`Farmers banked: ${pct(s.farmerFormalAccountPct)}`} />
        <Tile label="Reachable, unbanked farmers" value={fmt(s.reachableUnbanked)} sub="Own a phone, no formal account" />
        <Tile label="Farmers assessed" value={p.total} sub={`${p.greenTerms} qualify for green terms`} />
      </div>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-emerald-950">Summary for the credit committee</h3>
          <button type="button" onClick={copy} className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 print:hidden">
            {copied ? "✓ Copied" : "Copy text"}
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-emerald-950">{narrative}</p>
      </section>

      {p.total > 0 && (
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-gray-900">Farmer pipeline by product</h3>
          <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PIPELINE_STEPS.map(([id, label], i) => (
              <li key={id} className="rounded-lg bg-gray-50 p-3">
                <p className="text-[11px] text-gray-500">Step {i + 1}</p>
                <p className="text-sm font-medium text-gray-900">{label}</p>
                <p className="mt-1 text-2xl font-bold text-gray-900">{p.byStep[id]}</p>
              </li>
            ))}
          </ol>
          {p.cautions > 0 && (
            <p className="mt-2 text-xs text-amber-800">
              ⚠ {p.cautions} farmer{p.cautions === 1 ? " buys" : "s buy"} food on credit. Start with smaller loans paired with savings.
            </p>
          )}
        </section>
      )}

      {impact.farmers > 0 && (
        <section className="rounded-xl border border-emerald-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-gray-900">Potential resource &amp; waste impact (per season)</h3>
          <p className="mt-0.5 text-xs text-gray-500">
            From the practices recorded for {impact.farmers} assessed farmer{impact.farmers === 1 ? "" : "s"} on {impact.hectares.toFixed(1)} ha
            {impact.unrecorded > 0 ? ` (${impact.unrecorded} saved earlier without practices, not counted)` : ""}. Supports SDG 12.2 (resource efficiency) and 12.3 (food loss).
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Tile label="Grain loss avoided" value={`${(impact.grainLossAvoidedT).toFixed(2)} t`} sub="Hermetic bags, silos, cold storage" />
            <Tile label="Irrigation water saved" value={`${(impact.waterSavedL / 1e6).toFixed(1)}M L`} sub="Drip vs furrow, irrigated plots" />
            <Tile label="Extra harvest, same land" value={`${(impact.extraHarvestT).toFixed(2)} t`} sub="Seed, soil care, advice, agroforestry" />
          </div>
          {impact.sources.length > 0 && (
            <details className="mt-3 text-xs text-gray-600">
              <summary className="cursor-pointer font-medium text-emerald-800">Sources ({impact.sources.length})</summary>
              <ul className="mt-2 space-y-1.5">
                {impact.sources.map((src) => (
                  <li key={src.id}>
                    <span className="font-medium text-gray-800">{src.label}:</span> {src.claim}.{" "}
                    <a href={src.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">{src.source}</a>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="mt-2 text-[11px] text-gray-500">
            Estimates use Ghana&apos;s average maize yield and published average effects. They can overlap, so totals are an upper bound, not a measured result.
          </p>
        </section>
      )}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs text-gray-600">
            <tr>
              <th className="px-3 py-2 font-semibold">District</th>
              <th className="px-3 py-2 font-semibold">Reachable unbanked farmers</th>
              <th className="px-3 py-2 font-semibold">Channel</th>
              <th className="px-3 py-2 font-semibold">Entry product</th>
              <th className="px-3 py-2 font-semibold">Assessed</th>
              <th className="px-3 py-2 print:hidden">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {selected.map((r) => (
              <tr key={r.name} className="border-t border-gray-100">
                <td className="px-3 py-1.5">
                  <span className="font-medium text-gray-900">{r.name}</span>
                  <span className="block text-xs text-gray-500">{r.region}</span>
                </td>
                <td className="px-3 py-1.5 tabular-nums">{fmt(r.reachable_unbanked_farmers)}</td>
                <td className="px-3 py-1.5">{channelFor(r)}</td>
                <td className="px-3 py-1.5">{entryProductFor(r)}</td>
                <td className="px-3 py-1.5 tabular-nums">{farmers.filter((f) => f.district === r.name).length}</td>
                <td className="px-3 py-1.5 print:hidden">
                  <button type="button" onClick={() => onRemoveDistrict(r.name)} className="text-xs text-gray-500 hover:text-rose-700">
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={() => window.print()} className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">
          Print / save as PDF
        </button>
        <button type="button" onClick={download} className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50">
          Download districts (CSV)
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Channel and entry-product suggestions are lending rules based on phone ownership and how banked farmers already are.
        Farmer counts and access rates are model estimates, not measurements.
      </p>
    </div>
  );
};

// ---------------------------------------------------------------- Page

const LendingPlanner = () => {
  const [params, setParams] = useSearchParams();
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.id === params.get("step")));
  const goTo = (i) => setParams({ step: STEPS[i].id });

  const [rows, setRows] = useState([]);
  const [countries, setCountries] = useState(null);
  const [error, setError] = useState(null);
  const [shortlist, setShortlist] = useState(() => load("agripulse.shortlist"));
  const [farmers, setFarmers] = useState(() => load("agripulse.farmers"));

  useEffect(() => {
    fetch(apiUrl("/api/districts/finance"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setRows)
      .catch((e) => setError(e.message));
    fetch(apiUrl("/api/countries"))
      .then((r) => (r.ok ? r.json() : null))
      .then(setCountries)
      .catch(() => {});
  }, []);
  useEffect(() => save("agripulse.shortlist", shortlist), [shortlist]);
  useEffect(() => save("agripulse.farmers", farmers), [farmers]);

  const byName = useMemo(() => Object.fromEntries(rows.map((r) => [r.name, r])), [rows]);
  const selected = shortlist.map((n) => byName[n]).filter(Boolean);
  const toggle = (name) => setShortlist((s) => (s.includes(name) ? s.filter((n) => n !== name) : [...s, name]));
  const addMany = (names) => setShortlist((s) => [...s, ...names.filter((n) => !s.includes(n))]);
  const totals = summarizePlan(selected);

  // What each step needs before the next makes sense.
  const blocker =
    STEPS[stepIndex].id === "districts" && selected.length === 0
      ? "Shortlist at least one district to continue."
      : null;
  const needsShortlist = (i) => i >= 2 && selected.length === 0;
  const current = STEPS[stepIndex];

  const startOver = () => {
    setShortlist([]);
    setFarmers([]);
    goTo(0);
  };

  return (
    <div className="h-[calc(100vh-2.5rem)] overflow-y-auto bg-gray-50 print:h-auto print:overflow-visible">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">AgriPulse · Lending planner</p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">Plan green farm finance in four steps</h1>
          </div>
          {(shortlist.length > 0 || farmers.length > 0) && (
            <button type="button" onClick={startOver} className="text-xs text-gray-500 hover:text-rose-700">
              Start a new plan
            </button>
          )}
        </header>

        {/* Steps + running totals stay pinned while long steps scroll underneath. */}
        <div className="sticky top-0 z-30 mt-3 bg-gray-50/95 pb-2 pt-2 backdrop-blur print:hidden">
        <nav aria-label="Planner steps">
          <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {STEPS.map((s, i) => {
              const locked = needsShortlist(i);
              const state = i === stepIndex ? "current" : i < stepIndex ? "done" : "todo";
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => goTo(i)}
                    aria-current={state === "current" ? "step" : undefined}
                    title={locked ? "Shortlist a district first" : undefined}
                    className={`w-full rounded-md px-3 py-2 text-left text-xs font-medium leading-tight disabled:cursor-not-allowed disabled:opacity-50 ${
                      state === "current"
                        ? "bg-emerald-600 text-white"
                        : state === "done"
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-white text-gray-600 ring-1 ring-gray-200"
                    }`}
                  >
                    <span className="block opacity-80">
                      {state === "done" ? "✓ " : ""}Step {i + 1}
                    </span>
                    {s.title}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-gray-200">
          <span>
            <span className="font-semibold text-gray-900">{totals.districts}</span> districts shortlisted
          </span>
          <span>
            <span className="font-semibold text-gray-900">{fmt(totals.reachableUnbanked)}</span> reachable unbanked farmers
          </span>
          <span>
            <span className="font-semibold text-gray-900">{farmers.length}</span> farmers assessed
          </span>
        </div>
        </div>

        <section className="mt-5">
          <h2 className="text-lg font-semibold text-gray-900 print:hidden">
            {current.title}: <span className="font-normal text-gray-600">{current.question}</span>
          </h2>
          <h2 className="hidden text-xl font-bold text-gray-900 print:block">AgriPulse lending plan</h2>
          <div className="mt-4">
            {error && stepIndex > 0 && (
              <p className="mb-3 rounded-md bg-rose-50 p-3 text-sm text-rose-800">
                Could not load district estimates ({error}). Is the backend running?
              </p>
            )}
            {current.id === "context" && <ContextStep countries={countries} />}
            {current.id === "districts" && (
              <DistrictsStep rows={rows} byName={byName} shortlist={shortlist} toggle={toggle} addMany={addMany} />
            )}
            {needsShortlist(stepIndex) && (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center">
                <p className="text-sm text-gray-700">This step needs at least one shortlisted district.</p>
                <button
                  type="button"
                  onClick={() => goTo(1)}
                  className="mt-3 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Choose districts →
                </button>
              </div>
            )}
            {current.id === "farmers" && !needsShortlist(stepIndex) && (
              <FarmersStep
                selected={selected}
                farmers={farmers}
                onSave={(f) => setFarmers((list) => [...list, f])}
                onRemove={(id) => setFarmers((list) => list.filter((f) => f.id !== id))}
              />
            )}
            {current.id === "plan" && !needsShortlist(stepIndex) && <PlanStep selected={selected} farmers={farmers} onRemoveDistrict={toggle} />}
          </div>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 print:hidden">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => goTo(stepIndex - 1)}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 disabled:opacity-40"
          >
            ← Back
          </button>
          <div className="flex items-center gap-3">
            {blocker && <span className="text-xs text-amber-800">{blocker}</span>}
            {stepIndex === 2 && farmers.length === 0 && (
              <span className="text-xs text-gray-500">Optional: you can build the plan without assessments.</span>
            )}
            {stepIndex < STEPS.length - 1 && (
              <button
                type="button"
                disabled={Boolean(blocker)}
                onClick={() => goTo(stepIndex + 1)}
                className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                Next: {STEPS[stepIndex + 1].title} →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LendingPlanner;
