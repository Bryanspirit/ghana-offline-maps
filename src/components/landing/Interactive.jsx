// Interactive pieces of the landing page. Visitors explore the problem, try the
// model and size the impact without leaving the page. Data: landingStory.json
// (notebook 00), creditModel.json (notebook 01), practiceImpact.json (notebook 04).
import { useEffect, useMemo, useState } from "react";
import { AGE_BINS, MODEL_META, PRACTICES, practiceImpact, scoreTarget, toFeatures } from "../../utils/creditCheck";

const fmt = (n) => Math.round(n).toLocaleString("en-US");

// ------------------------------------------------------------ section menu

/** Sticky in-page menu; highlights the section in view inside the page's scroll container. */
export const SectionNav = ({ sections, scrollRoot }) => {
  const [active, setActive] = useState(sections[0].id);
  useEffect(() => {
    const root = scrollRoot.current;
    if (!root) return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { root, rootMargin: "-20% 0px -70% 0px" }
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [sections, scrollRoot]);

  // Sits in the app's green top bar (where the app tabs are on other pages), so it
  // stays visible while the page scrolls. The bar is 2.5rem tall; the brand is on the left.
  return (
    <nav aria-label="On this page" className="fixed left-32 right-2 top-0 z-50 flex h-10 items-center justify-end">
      <div className="flex gap-1 overflow-x-auto">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" })}
            aria-current={active === s.id ? "true" : undefined}
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium transition ${
              active === s.id ? "bg-emerald-500 text-white shadow" : "text-emerald-100 hover:bg-emerald-800"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </nav>
  );
};

// ------------------------------------------------------------ country explorer

const COUNTRY_METRICS = [
  ["account_fin", "Formal account"],
  ["account_mob", "Mobile money account"],
  ["farmer_account_fin", "Farmers with a formal account"],
  ["phone_ownership", "Own a mobile phone"],
  ["climate_shock", "Hit by severe weather"],
  ["food_on_credit", "Bought food on credit"],
];

/** Pick a Sub-Saharan economy (or click its dot on the scatter) and compare it with the regional average. */
export const CountryExplorer = ({ countries, average, selected, onSelect }) => {
  const c = countries.find((x) => x.code === selected) ?? countries[0];
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600">
        Explore a country
        <select
          value={c.code}
          onChange={(e) => onSelect(e.target.value)}
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900"
        >
          {countries.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
        </select>
      </label>
      <p className="mt-1 text-[11px] text-slate-500">Or click any dot on the chart.</p>
      <ul className="mt-4 space-y-3">
        {COUNTRY_METRICS.map(([k, label]) => (
          <li key={k}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-slate-700">{label}</span>
              <span className="tabular-nums font-semibold text-slate-900">
                {c[k] == null ? "n/a" : `${Math.round(c[k])}%`}
                <span className="ml-1 text-xs font-normal text-slate-500">vs {Math.round(average[k])}% avg</span>
              </span>
            </div>
            <div className="relative mt-1 h-2 rounded bg-slate-100">
              {c[k] != null && <div className="absolute inset-y-0 left-0 rounded bg-[#257de0]" style={{ width: `${c[k]}%` }} />}
              <div className="absolute -top-1 h-4 w-0.5 bg-slate-800" style={{ left: `${average[k]}%` }} title="Sub-Saharan average" />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-slate-500">Tick = Sub-Saharan Africa average · Source: Findex 2025</p>
    </div>
  );
};

// ------------------------------------------------------------ district explorer

const BAND_LABEL = { low: "Low", moderate: "Moderate", elevated: "Strong", high: "Top" };

/** Search any of Ghana's 272 districts (or click it on the strip) to see its estimates. */
export const DistrictExplorer = ({ points, selected, onSelect, national }) => {
  const [query, setQuery] = useState("");
  const d = points.find((p) => p.name === selected);
  const choose = (value) => {
    setQuery(value);
    const hit = points.find((p) => p.name.toLowerCase() === value.trim().toLowerCase());
    if (hit) onSelect(hit.name);
  };
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600">
        Find a district
        <input
          list="landing-districts"
          value={query}
          onChange={(e) => choose(e.target.value)}
          placeholder="Type a district, e.g. Karaga"
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900"
        />
        <datalist id="landing-districts">
          {points.map((p) => <option key={`${p.region}-${p.name}`} value={p.name}>{p.region}</option>)}
        </datalist>
      </label>
      {d ? (
        <div className="mt-4 rounded-lg bg-emerald-50 p-4">
          <p className="font-semibold text-emerald-950">{d.name} <span className="font-normal text-slate-500">· {d.region}</span></p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-slate-500">Adults with a formal account (est.)</dt>
              <dd className="font-semibold">{d.account_fin_pct}% <span className="text-xs font-normal text-slate-500">({d.account_fin_pct >= national ? "above" : "below"} {national}%)</span></dd></div>
            <div><dt className="text-xs text-slate-500">Farmers (15+)</dt><dd className="font-semibold">{fmt(d.farmers_15plus)}</dd></div>
            <div><dt className="text-xs text-slate-500">Reachable, unbanked farmers</dt><dd className="font-semibold">{fmt(d.reachable_unbanked_farmers)}</dd></div>
            <div><dt className="text-xs text-slate-500">Green-finance opportunity</dt>
              <dd className="font-semibold">{d.green_finance_band ? `${BAND_LABEL[d.green_finance_band]} · ${Math.round(d.green_finance_opportunity)}th pct` : "n/a"}</dd></div>
          </dl>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">Type a district, or click one on the map or the chart, to see its estimates.</p>
      )}
    </div>
  );
};

// ------------------------------------------------------------ try the model

const LIKELIHOODS = [
  ["account_fin", "Formal financial account"],
  ["account", "Any account (incl. mobile money)"],
  ["borrowed_formal", "Borrowed formally last year"],
];

const Choice = ({ label, value, options, onChange }) => (
  <div>
    <p className="mb-1 text-xs font-medium text-slate-600">{label}</p>
    <div className="inline-flex flex-wrap rounded-md border border-slate-300 bg-white p-0.5">
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={`rounded px-2.5 py-1 text-xs ${value === v ? "bg-emerald-700 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
          {text}
        </button>
      ))}
    </div>
  </div>
);

/** Change a profile and watch the Findex-trained model's predictions move. */
export const ProfileScorer = ({ nTrain }) => {
  const [p, setP] = useState({ female: true, urban: false, hasPhone: true, farmer: true, educ: 1, ageBin: "35-44" });
  const set = (patch) => setP((s) => ({ ...s, ...patch }));
  const x = toFeatures(p);
  const averages = useMemo(
    () => Object.fromEntries(LIKELIHOODS.map(([t]) => [t, scoreTarget(t, MODEL_META.targets[t].focus_means)])),
    []
  );
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex flex-wrap gap-4">
        <Choice label="Sex" value={p.female} onChange={(v) => set({ female: v })} options={[[false, "Man"], [true, "Woman"]]} />
        <Choice label="Lives in" value={p.urban} onChange={(v) => set({ urban: v })} options={[[false, "Rural"], [true, "Town"]]} />
        <Choice label="Mobile phone" value={p.hasPhone} onChange={(v) => set({ hasPhone: v })} options={[[true, "Owns one"], [false, "None"]]} />
        <Choice label="Sells farm produce" value={p.farmer} onChange={(v) => set({ farmer: v })} options={[[true, "Yes"], [false, "No"]]} />
        <Choice label="Education" value={p.educ} onChange={(v) => set({ educ: v })} options={[[1, "Primary"], [2, "Secondary"], [3, "Tertiary"]]} />
        <Choice label="Age" value={p.ageBin} onChange={(v) => set({ ageBin: v })} options={AGE_BINS.map((a) => [a, a])} />
      </div>
      <div className="space-y-4" aria-live="polite">
        {LIKELIHOODS.map(([t, label]) => {
          const v = scoreTarget(t, x);
          return (
            <div key={t}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-slate-700">{label}</span>
                <span className="text-lg font-bold tabular-nums text-slate-900">{Math.round(v * 100)}%</span>
              </div>
              <div className="relative mt-1 h-2.5 rounded bg-slate-100">
                <div className="absolute inset-y-0 left-0 rounded bg-[#257de0] transition-all" style={{ width: `${v * 100}%` }} />
                <div className="absolute -top-1 w-0.5 bg-slate-800" style={{ left: `${averages[t] * 100}%`, height: 18 }} />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">Average Ghanaian adult: {Math.round(averages[t] * 100)}%</p>
            </div>
          );
        })}
        <p className="text-[11px] text-slate-500">
          Likelihood for people with this profile in Ghana, from logistic regression trained on {fmt(nTrain)} Findex 2025 respondents.
          It describes a profile, not one person.
        </p>
      </div>
    </div>
  );
};

// ------------------------------------------------------------ impact calculator

/**
 * Size the potential impact of a green-loan programme. The effects are sourced
 * per practice (notebook 04); reach, farm size and irrigated share are the
 * visitor's own assumptions and are labelled that way.
 */
export const ImpactCalculator = ({ reachableUnbanked }) => {
  const [sharePct, setSharePct] = useState(5);
  const [hectares, setHectares] = useState(2);
  const [irrigatedPct, setIrrigatedPct] = useState(10);
  const [chosen, setChosen] = useState(["storage", "improved_seed", "efficient_water"]);
  // Rounded to the nearest hundred: the reachable-farmer total is itself a model estimate.
  const farmers = Math.round((reachableUnbanked * sharePct) / 100 / 100) * 100;
  const perFarm = practiceImpact(chosen, hectares);
  const grain = perFarm.grainLossAvoidedT * farmers;
  const harvest = perFarm.extraHarvestT * farmers;
  const water = perFarm.waterSavedL * farmers * (irrigatedPct / 100);
  const toggle = (id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const big = (t) => (t >= 1000 ? `${(t / 1000).toFixed(1)}k t` : `${Math.round(t).toLocaleString()} t`);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-2">
        <label className="block text-sm text-slate-700">
          <span className="flex justify-between font-medium"><span>Farmers financed</span><span className="tabular-nums">{fmt(farmers)}</span></span>
          <input type="range" min="1" max="25" value={sharePct} onChange={(e) => setSharePct(Number(e.target.value))} className="mt-2 w-full accent-emerald-700" />
          <span className="text-xs text-slate-500">{sharePct}% of Ghana&apos;s ≈{(reachableUnbanked / 1e6).toFixed(2)}M reachable, unbanked farmers</span>
        </label>
        <label className="block text-sm text-slate-700">
          <span className="flex justify-between font-medium"><span>Average farm size</span><span className="tabular-nums">{hectares} ha</span></span>
          <input type="range" min="0.5" max="5" step="0.5" value={hectares} onChange={(e) => setHectares(Number(e.target.value))} className="mt-2 w-full accent-emerald-700" />
          <span className="text-xs text-slate-500">Most Ghanaian holdings are under 2 ha (FAO)</span>
        </label>
        <label className="block text-sm text-slate-700">
          <span className="flex justify-between font-medium"><span>Share of farms irrigated</span><span className="tabular-nums">{irrigatedPct}%</span></span>
          <input type="range" min="0" max="50" step="5" value={irrigatedPct} onChange={(e) => setIrrigatedPct(Number(e.target.value))} className="mt-2 w-full accent-emerald-700" />
          <span className="text-xs text-slate-500">Your assumption: water savings apply to irrigated plots only</span>
        </label>
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Practices the loans finance</legend>
          <div className="mt-2 space-y-2">
            {PRACTICES.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={chosen.includes(p.id)} onChange={() => toggle(p.id)} className="mt-0.5 h-4 w-4 accent-emerald-700" />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="lg:col-span-3">
        <div className="grid gap-3 sm:grid-cols-3" aria-live="polite">
          {[
            ["Grain loss avoided", grain ? big(grain) : "–", "per season · SDG 12.3"],
            ["Irrigation water saved", water ? `${(water / 1e9).toFixed(2)} bn L` : "–", "per season · SDG 12.2"],
            ["Extra harvest, same land", harvest ? big(harvest) : "–", "per season · SDG 2.3"],
          ].map(([label, value, sub]) => (
            <div key={label} className="border-t-2 border-emerald-700 pt-3">
              <p className="font-display text-3xl font-semibold tabular-nums text-slate-900">{value}</p>
              <p className="mt-1 text-sm text-slate-800">{label}</p>
              <p className="text-[11px] text-slate-500">{sub}</p>
            </div>
          ))}
        </div>
        <ul className="mt-4 space-y-2 text-xs text-slate-600">
          {PRACTICES.filter((p) => chosen.includes(p.id)).map((p) => (
            <li key={p.id}>
              <span className="font-medium text-slate-800">{p.label}:</span> {p.claim}.{" "}
              <a href={p.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">{p.source}</a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-slate-500">
          Potential impact, not measured results. Uses Ghana&apos;s average maize yield and each practice&apos;s published average effect.
          Effects can overlap, so totals are an upper bound.
        </p>
      </div>
    </div>
  );
};

// ------------------------------------------------------------ SDG cards

// Official UN SDG colours. `ink` keeps text legible on the lighter gold goals.
const SDG_STYLE = {
  1: { bg: "#E5243B", ink: "#ffffff" },
  2: { bg: "#DDA63A", ink: "#1f1300" },
  5: { bg: "#FF3A21", ink: "#ffffff" },
  8: { bg: "#A21942", ink: "#ffffff" },
  10: { bg: "#DD1367", ink: "#ffffff" },
  12: { bg: "#BF8B2E", ink: "#1f1300" },
  13: { bg: "#3F7E44", ink: "#ffffff" },
};

// Hand-drawn line illustrations (our own, not the UN icon set), one per goal.
const ART = {
  1: ( // coins and a phone wallet: access to an account
    <>
      <ellipse cx="24" cy="46" rx="14" ry="5" /><path d="M10 46v-6c0 3 6 5 14 5s14-2 14-5v6" />
      <path d="M10 40v-6c0 3 6 5 14 5s14-2 14-5v6" /><ellipse cx="24" cy="34" rx="14" ry="5" />
      <rect x="44" y="18" width="16" height="30" rx="3" /><path d="M49 22h6M52 43h0" />
      <path d="M30 18l6-6 6 6M36 12v14" />
    </>
  ),
  2: ( // wheat stalk
    <>
      <path d="M32 58V14" />
      {[18, 26, 34, 42].map((y) => (
        <g key={y}><path d={`M32 ${y + 6} C24 ${y + 4} 22 ${y - 2} 24 ${y - 4} C30 ${y - 2} 32 ${y + 2} 32 ${y + 6}`} />
          <path d={`M32 ${y + 6} C40 ${y + 4} 42 ${y - 2} 40 ${y - 4} C34 ${y - 2} 32 ${y + 2} 32 ${y + 6}`} /></g>
      ))}
      <path d="M32 14c-2-4 0-8 0-8s2 4 0 8" />
    </>
  ),
  5: ( // two farmers, equal height
    <>
      <circle cx="22" cy="16" r="6" /><path d="M12 52V34c0-6 4-10 10-10s10 4 10 10v18" /><path d="M16 52h12" />
      <circle cx="44" cy="16" r="6" /><path d="M34 52l4-20c1-5 3-8 6-8s5 3 6 8l4 20z" />
      <path d="M26 58h12M26 62h12" />
    </>
  ),
  8: ( // phone with a rising chart
    <>
      <rect x="18" y="8" width="28" height="50" rx="4" /><path d="M28 13h8" />
      <path d="M24 44l7-8 6 5 9-12" /><path d="M41 29h5v5" /><circle cx="32" cy="52" r="1.5" />
    </>
  ),
  10: ( // balance scale
    <>
      <path d="M32 10v44M20 58h24M14 20h36" /><circle cx="32" cy="10" r="2" />
      <path d="M14 20l-7 16h14zM50 20l-7 16h14z" /><path d="M7 36c0 4 3 6 7 6s7-2 7-6M43 36c0 4 3 6 7 6s7-2 7-6" />
    </>
  ),
  12: ( // grain sack and a water drop
    <>
      <path d="M14 20c-4 10-4 26-2 34 8 4 20 4 28 0 2-8 2-24-2-34z" /><path d="M18 20c4-6 12-6 16 0" />
      <path d="M20 34h12M20 42h12" />
      <path d="M50 30c-5 7-7 11-7 14a7 7 0 0014 0c0-3-2-7-7-14z" />
    </>
  ),
  13: ( // sun behind a rain cloud
    <>
      <circle cx="40" cy="20" r="8" /><path d="M40 6v3M52 20h3M49 11l2-2M31 11l-2-2" />
      <path d="M16 42a9 9 0 011-18 12 12 0 0123 3 8 8 0 01-1 15z" />
      <path d="M20 48l-3 7M29 48l-3 7M38 48l-3 7" />
    </>
  ),
};

/** Illustrated SDG cards: a colour band with the goal and a drawing, the headline number, then the detail. */
export const SdgCards = ({ sdgs }) => {
  const [open, setOpen] = useState(null);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {sdgs.map((g) => {
        const st = SDG_STYLE[g.goal] ?? { bg: "#334155", ink: "#ffffff" };
        const isOpen = open === g.goal;
        return (
          <article key={g.goal} className="group flex flex-col overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg">
            <header className="relative h-24 overflow-hidden px-4 pt-3" style={{ background: st.bg, color: st.ink }}>
              {/* Oversized goal number as a watermark */}
              <span aria-hidden className="absolute -bottom-6 -left-1 font-display text-[6rem] font-bold leading-none opacity-15">{g.goal}</span>
              <svg viewBox="0 0 64 64" aria-hidden className="absolute right-3 top-1/2 h-14 w-14 -translate-y-1/2 transition group-hover:scale-105"
                fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                {ART[g.goal]}
              </svg>
              <p className="relative text-[10px] font-semibold uppercase tracking-wider opacity-85">Goal {g.goal} · Target {g.target}</p>
              <p className="relative mt-0.5 max-w-[70%] font-display text-base font-semibold leading-tight">{g.name}</p>
            </header>
            <div className="relative flex flex-1 flex-col p-4">
              <p className="font-display text-2xl font-semibold tabular-nums text-slate-900">{g.stat}</p>
              <p className="text-xs text-slate-800">{g.stat_label}</p>
              <p className="text-[11px] text-slate-500">{g.stat_context}</p>
              <p className="mt-3 flex-1 text-xs leading-relaxed text-slate-700">
                <span className="font-semibold" style={{ color: st.bg === "#DDA63A" || st.bg === "#BF8B2E" ? "#7a5200" : st.bg }}>AgriPulse: </span>
                {g.potential}
              </p>
              <button type="button" onClick={() => setOpen(isOpen ? null : g.goal)} aria-expanded={isOpen}
                className="mt-3 self-start text-[11px] font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700">
                How we measure it
              </button>
              {/* Shown over the card body, so opening it never changes the card's (or the row's) height. */}
              {isOpen && (
                <div className="absolute inset-0 flex flex-col bg-white p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: st.bg === "#DDA63A" || st.bg === "#BF8B2E" ? "#7a5200" : st.bg }}>
                    How we measure it
                  </p>
                  <p className="mt-2 flex-1 overflow-auto text-xs leading-relaxed text-slate-700">{g.measure}</p>
                  <button type="button" onClick={() => setOpen(null)}
                    className="mt-3 self-start text-[11px] font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700">
                    Close
                  </button>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
