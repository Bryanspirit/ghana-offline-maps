import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BAND_COLORS, BAND_COPY, fmtInt, ordinal } from "../utils/populationPressure";
import { INSIGHT_LAYERS } from "../utils/insightLayers";
import { districtAreaKm2 } from "../utils/districtLookup";
import { apiUrl } from "../utils/api";

// Fetched once per page load and shared by every panel open — it's the same
// for all districts (training metrics, national drivers, validation).
let modelCardPromise = null;
const loadModelCard = () => {
  modelCardPromise ??= fetch(apiUrl("/api/models/finance"))
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
  return modelCardPromise;
};

const pct = (v, digits = 0) => (v == null || Number.isNaN(Number(v)) ? "—" : `${Number(v).toFixed(digits)}%`);

const SectionLabel = ({ children }) => (
  <p className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold mb-2">{children}</p>
);

const BandCard = ({ layer, prediction, scoreText }) => {
  const color = layer.colors[prediction.band];
  return (
    <div className="rounded-xl p-4 mb-4 border" style={{ backgroundColor: `${color}1a`, borderColor: `${color}66` }}>
      <div className="flex items-center justify-between mb-1 gap-2">
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color }}>
          {layer.bandLabel[prediction.band]} {layer.bandSuffix}
        </span>
        <span className="text-xs text-slate-400 font-mono">{scoreText}</span>
      </div>
      <p className="text-sm text-slate-200 leading-relaxed">{layer.copy[prediction.band]}</p>
    </div>
  );
};

/** District value vs national average, as a pair of thin bars. */
const CompareBar = ({ label, value, national }) => (
  <div className="mb-2">
    <div className="flex justify-between text-xs">
      <span className="text-slate-400">{label}</span>
      <span className="font-semibold text-slate-100">
        {pct(value)} <span className="text-slate-500 font-normal">vs {pct(national)} nat&apos;l</span>
      </span>
    </div>
    <div className="relative h-1.5 bg-slate-800 rounded mt-1">
      <div className="absolute inset-y-0 left-0 bg-emerald-500 rounded" style={{ width: `${Math.min(100, value ?? 0)}%` }} />
      <div className="absolute -top-0.5 h-2.5 w-0.5 bg-slate-200" style={{ left: `${Math.min(100, national ?? 0)}%` }} />
    </div>
  </div>
);

const PROFILE_ROWS = [
  { key: "phone_ownership_pct", label: "Own a mobile phone" },
  { key: "secondary_plus_pct", label: "Secondary education or higher" },
  { key: "urban_pct", label: "Live in urban areas" },
  { key: "farmer_share_pct", label: "Work in agriculture" },
];

const DistrictProfile = ({ inputs }) => (
  <div className="mb-5">
    <SectionLabel>District profile (adults 15+, 2021 census)</SectionLabel>
    {PROFILE_ROWS.map((r) => (
      <CompareBar key={r.key} label={r.label} value={inputs.profile?.[r.key]} national={inputs.national_profile?.[r.key]} />
    ))}
  </div>
);

const Drivers = ({ card }) => {
  const drivers = card?.targets?.account_fin?.drivers_ghana?.slice(0, 5);
  if (!drivers?.length) return null;
  return (
    <div className="mb-5 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
      <SectionLabel>What drives formal access in Ghana</SectionLabel>
      {drivers.map((d) => (
        <div key={d.feature} className="flex items-baseline justify-between text-xs py-0.5">
          <span className="text-slate-300">{d.label}</span>
          <span className={`font-mono font-bold ${d.effect_pp >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {d.effect_pp >= 0 ? "+" : ""}
            {d.effect_pp} pts
          </span>
        </div>
      ))}
      <p className="text-[10px] text-slate-500 mt-1.5">
        Average change in the chance of having a formal account, all else equal (model trained on Findex 2025).
      </p>
    </div>
  );
};

const GreenFinanceSection = ({ prediction }) => {
  const i = prediction.inputs || {};
  return (
    <section className="mb-6">
      <BandCard
        layer={INSIGHT_LAYERS.green_finance_opportunity_v1}
        prediction={prediction}
        scoreText={`${ordinal(prediction.score)} percentile`}
      />
      <SectionLabel>Addressable farmers</SectionLabel>
      <p className="text-3xl font-extrabold text-emerald-400">{fmtInt(i.reachable_unbanked_farmers ?? 0)}</p>
      <p className="text-xs text-slate-400 mb-3">
        farmers who own a phone but have no formal account ({pct(i.reachable_unbanked_farmers_pct, 1)} of adults), out of{" "}
        {fmtInt(i.farmers_15plus ?? 0)} farmers in total
      </p>
      <div className="flex items-baseline justify-between text-xs border-t border-slate-800 pt-2">
        <span className="text-slate-400">Farmers using digital weather/farming info</span>
        <span className="font-bold text-slate-100">{pct(i.farmer_digital_info_pct)}</span>
      </div>
      <p className="text-[10px] text-slate-500 mt-1">
        A readiness signal for climate-smart practices that green credit products can build on.
      </p>
    </section>
  );
};

const FinanceAccessSection = ({ prediction, card }) => {
  const i = prediction.inputs || {};
  const e = i.estimated || {};
  return (
    <section className="mb-6">
      <BandCard
        layer={INSIGHT_LAYERS.finance_access_v1}
        prediction={prediction}
        scoreText={`${ordinal(i.national_percentile ?? 0)} percentile`}
      />
      <div className="grid grid-cols-2 gap-3 mb-4">
        {[
          ["Formal account", e.formal_account_pct],
          ["Any account (incl. mobile money)", e.any_account_pct],
          ["Borrowed formally", e.formal_borrowing_pct],
          ["Farmers with formal account", e.farmer_formal_account_pct],
        ].map(([label, value]) => (
          <div key={label} className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5">
            <p className="text-xl font-extrabold text-slate-100">{pct(value)}</p>
            <p className="text-[11px] text-slate-400 leading-tight">{label}</p>
          </div>
        ))}
      </div>
      <DistrictProfile inputs={i} />
      <Drivers card={card} />
    </section>
  );
};

const FoodPressureSection = ({ prediction, indicators, district }) => {
  const populationSeries = indicators.filter((i) => i.code === "population_total");
  const growthIndicator = indicators.find((i) => i.code === "population_growth_cagr");
  const regionalIndicators = indicators.filter((i) => i.admin_level === "region");
  const color = BAND_COLORS[prediction.band];
  return (
    <section className="mb-6">
      <div className="rounded-xl p-4 mb-4 border" style={{ backgroundColor: `${color}1a`, borderColor: `${color}55` }}>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color }}>
            {prediction.band} food pressure
          </span>
          <span className="text-xs text-slate-400 font-mono">{ordinal(prediction.score)} percentile</span>
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">{BAND_COPY[prediction.band]}</p>
      </div>

      {growthIndicator && (
        <div className="mb-4">
          <SectionLabel>Annual population growth rate (CAGR)</SectionLabel>
          <p className="text-2xl font-extrabold text-cyan-400">
            {Number(growthIndicator.value) >= 0 ? "+" : ""}
            {Number(growthIndicator.value).toFixed(2)}%<span className="text-sm text-slate-500 font-normal ml-1">/ year</span>
          </p>
        </div>
      )}

      {populationSeries.length > 0 && (
        <div className="mb-4">
          <SectionLabel>Population</SectionLabel>
          <div className="flex items-end gap-4">
            {[...populationSeries]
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

      {regionalIndicators.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3">
          <SectionLabel>Regional context ({district.region})</SectionLabel>
          {regionalIndicators.map((ind) => (
            <div key={ind.code} className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-slate-400">{ind.name}</span>
              <span className="text-sm font-bold text-slate-100">
                {Number(ind.value).toFixed(1)}
                {ind.unit === "%" ? "%" : ` ${ind.unit}`}
              </span>
            </div>
          ))}
          <p className="text-[10px] text-slate-500 mt-1.5">
            Published at region level only. It applies to every district in {district.region} and was not measured in{" "}
            {district.name} itself.
          </p>
        </div>
      )}
    </section>
  );
};

/** Who lives here: census population, density, growth and how people make a living. */
const PeopleSection = ({ district, indicators, predictions }) => {
  const find = (code, year) => indicators.find((i) => i.code === code && (!year || Number(i.year) === year));
  const pop2021 = find("population_total", 2021);
  const pop2010 = find("population_total", 2010);
  const growth = find("population_growth_cagr");
  const area = districtAreaKm2(district.name);
  const farmers = predictions.find((p) => p.model_code === "green_finance_opportunity_v1")?.inputs?.farmers_15plus;
  const stats = [
    ["Farm for a living", find("farmer_share")?.value, "%"],
    ["Own a mobile phone", find("phone_ownership")?.value, "%"],
    ["Live in towns", find("urban_share")?.value, "%"],
    ["Secondary education+", find("secondary_plus_education")?.value, "%"],
  ].filter(([, v]) => v != null);
  if (!pop2021) return null;

  return (
    <section className="mb-6 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <SectionLabel>People (2021 census)</SectionLabel>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-3xl font-extrabold text-slate-50">{fmtInt(pop2021.value)}</p>
          <p className="text-xs text-slate-400">
            residents
            {pop2010
              ? `, ${Number(pop2021.value) >= Number(pop2010.value) ? "up" : "down"} from ${fmtInt(pop2010.value)} in 2010`
              : ""}
          </p>
        </div>
        {growth && (
          <div className="text-right">
            <p className={`text-lg font-bold ${Number(growth.value) < 0 ? "text-rose-300" : "text-sky-300"}`}>
              {Number(growth.value) >= 0 ? "+" : ""}
              {Number(growth.value).toFixed(1)}%
            </p>
            <p className="text-[11px] text-slate-500">a year</p>
          </div>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        {area && (
          <div className="rounded-lg bg-slate-950/60 p-2">
            <p className="text-base font-bold text-slate-100">{fmtInt(Math.round(pop2021.value / area))}</p>
            <p className="text-slate-400">people per km² ({fmtInt(Math.round(area))} km²)</p>
          </div>
        )}
        {farmers != null && (
          <div className="rounded-lg bg-slate-950/60 p-2">
            <p className="text-base font-bold text-slate-100">{fmtInt(Math.round(farmers))}</p>
            <p className="text-slate-400">adults working in agriculture</p>
          </div>
        )}
      </div>
      {stats.length > 0 && (
        <dl className="mt-3 space-y-1">
          {stats.map(([label, v]) => (
            <div key={label} className="flex items-center gap-2 text-xs">
              <dt className="w-36 shrink-0 text-slate-400">{label}</dt>
              <dd className="relative h-1.5 flex-1 rounded bg-slate-800">
                <span className="absolute inset-y-0 left-0 rounded bg-sky-400" style={{ width: `${Math.min(100, Number(v))}%` }} />
              </dd>
              <dd className="w-10 text-right font-semibold text-slate-100">{Math.round(Number(v))}%</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-[10px] text-slate-500">Shares are of adults aged 15+. Source: GSS 2021 Population &amp; Housing Census.</p>
    </section>
  );
};

const Methodology = ({ activeLayer, card, predictions }) => {
  if (INSIGHT_LAYERS[activeLayer]?.kind === "indicator") {
    return (
      <p className="text-xs text-slate-400 leading-relaxed">
        Census figures from the Ghana Statistical Service 2021 Population &amp; Housing Census (and 2010 for growth).
        Density divides the 2021 population by the district&apos;s area from its boundary file. Map colours split districts
        into four groups by their actual values; the legend shows the ranges.
      </p>
    );
  }
  if (activeLayer === "food_security_signal_v1") {
    const p = predictions.find((x) => x.model_code === "food_security_signal_v1");
    const w = p?.inputs?.weights || {};
    return (
      <p className="text-xs text-slate-400 leading-relaxed">
        A composite of two ranked signals: the district&apos;s population growth rate between the 2010 and 2021 censuses (
        {Math.round((w.population_growth ?? 0.6) * 100)}% weight), and its region&apos;s agricultural-household share, inverted (
        {Math.round((w.agricultural_coverage ?? 0.4) * 100)}% weight). It is a relative pressure signal, not a measured
        food-insecurity rate.
      </p>
    );
  }
  const t = card?.targets?.account_fin;
  const lr = t?.cv_metrics?.[t?.chosen_model];
  const v = card?.poststratification?.national_validation?.account_fin;
  return (
    <div className="text-xs text-slate-400 leading-relaxed space-y-2">
      <p>
        <span className="text-slate-200 font-semibold">Multilevel regression and poststratification (MRP).</span> A{" "}
        {t?.chosen_model?.replace("_", " ") ?? "classification model"} was trained on{" "}
        {t ? fmtInt(t.n_train) : "—"} World Bank Findex 2025 survey respondents across {card?.countries?.length ?? "—"}{" "}
        Sub-Saharan African countries ({t ? fmtInt(t.n_ghana) : "—"} of them in Ghana). It was then applied to every
        sex × age × education × urban/rural × phone × farming group in each district&apos;s 2021 census population.
      </p>
      {lr && (
        <p>
          Accuracy on held-out Ghanaian respondents: AUC {lr.auc_ghana?.toFixed(2)} (5-fold cross-validation).
          {v && ` The national roll-up is ${v.mrp_national_pct}%, against ${v.findex_observed_pct}% measured directly by Findex.`}
        </p>
      )}
      {activeLayer === "green_finance_opportunity_v1" && (
        <p>
          Opportunity score = 70% × national rank of farmers with a phone but no formal account (as a share of adults) +
          30% × national rank of farmers using digital weather/farming info.
        </p>
      )}
      <p className="text-[10px] text-slate-500">{card?.poststratification?.assumption}</p>
    </div>
  );
};

/**
 * Slide-in panel that fetches and displays the Insights API response for one
 * district. Leads with the section for the map layer the user is looking at.
 *
 * @param {object} props
 * @param {{name: string, region: string} | null} props.district
 * @param {string} props.activeLayer - an INSIGHT_LAYERS id
 * @param {() => void} props.onClose
 */
const DistrictInsightPanel = ({ district, activeLayer = "food_security_signal_v1", onClose }) => {
  const [data, setData] = useState(null);
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadModelCard().then(setCard);
  }, []);

  useEffect(() => {
    if (!district) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setData(null);

    fetch(apiUrl(`/api/districts/insights?name=${encodeURIComponent(district.name)}&region=${encodeURIComponent(district.region)}`))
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

  const predictions = data?.predictions || [];
  const indicators = data?.indicators || [];
  const byModel = Object.fromEntries(predictions.map((p) => [p.model_code, p]));

  const sections = {
    green_finance_opportunity_v1: byModel.green_finance_opportunity_v1 && (
      <GreenFinanceSection key="green" prediction={byModel.green_finance_opportunity_v1} />
    ),
    finance_access_v1: byModel.finance_access_v1 && (
      <FinanceAccessSection key="access" prediction={byModel.finance_access_v1} card={card} />
    ),
    food_security_signal_v1: byModel.food_security_signal_v1 && (
      <FoodPressureSection key="food" prediction={byModel.food_security_signal_v1} indicators={indicators} district={district} />
    ),
  };
  const order = [activeLayer, ...Object.keys(sections).filter((k) => k !== activeLayer)];
  // People layers are answered by the People section, which always shows.
  const activeMissing = data?.status === "ok" && INSIGHT_LAYERS[activeLayer]?.kind === "model" && !sections[activeLayer];

  return (
    <div className="absolute top-0 right-0 h-full w-full sm:w-[400px] bg-slate-950 border-l border-slate-800 text-slate-100 z-20 overflow-y-auto shadow-2xl">
      <div className="p-5">
        <button onClick={onClose} className="block text-xs text-slate-400 hover:text-slate-200 mb-4 font-semibold">
          ✕ Close
        </button>

        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">{district.region}</span>
        <h2 className="text-2xl font-extrabold mt-0.5">{district.name}</h2>
        <Link
          to={`/credit-check?district=${encodeURIComponent(district.name)}`}
          className="inline-block mt-2 mb-4 text-xs font-semibold text-emerald-300 hover:text-emerald-200"
        >
          Check a farmer in this district →
        </Link>

        {loading && (
          <div className="flex items-center justify-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
          </div>
        )}

        {!loading && data?.status === "error" && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl text-sm">
            Could not load insights for this district. Is the backend running?
          </div>
        )}

        {!loading && data?.status === "no_data" && (
          <div className="bg-slate-900/60 border border-slate-800 border-dashed p-4 rounded-xl text-sm text-slate-400">
            No indicators have been loaded for this district yet.
          </div>
        )}

        {!loading && activeMissing && (
          <div className="bg-slate-900/60 border border-slate-800 border-dashed p-3 rounded-xl text-xs text-slate-400 mb-4">
            No {INSIGHT_LAYERS[activeLayer].title.toLowerCase()} estimate for this district yet. The census name may not
            have matched.
          </div>
        )}

        {!loading && data?.status === "ok" && (
          <>
            <PeopleSection district={district} indicators={indicators} predictions={predictions} />
            {order.map((k) => sections[k])}
            <div className="border-t border-slate-800 pt-4 mt-2">
              <SectionLabel>Methodology &amp; sources</SectionLabel>
              <Methodology activeLayer={activeLayer} card={card} predictions={predictions} />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DistrictInsightPanel;
