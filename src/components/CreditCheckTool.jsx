import { useEffect, useMemo, useRef, useState } from "react";
import DistrictsData from "../geoData/District_272.json";
import { apiUrl } from "../utils/api";
import {
  AGE_BINS,
  GREEN_THRESHOLD,
  LADDER,
  MODEL_META,
  PRACTICES,
  explain,
  recommend,
  scoreTarget,
  sustainabilityScore,
  toFeatures,
} from "../utils/creditCheck";

const EMPTY_PRACTICES = Object.fromEntries(PRACTICES.map((p) => [p.id, false]));

const BLANK = {
  name: "",
  district: "",
  female: false,
  ageBin: "35-44",
  educ: 1,
  urban: false,
  hasPhone: true,
  farmer: true,
  finance: { mobileMoney: false, bankAccount: false, repaidLoan: false, foodOnCredit: false },
  practices: EMPTY_PRACTICES,
};

// Illustrative farmers for the demo, not real people.
const EXAMPLES = [
  {
    ...BLANK,
    name: "Akosua (cocoa)",
    district: "Asunafo South",
    female: true,
    ageBin: "35-44",
    finance: { ...BLANK.finance, mobileMoney: true },
    practices: { ...EMPTY_PRACTICES, weather_info: true, storage: true },
  },
  {
    ...BLANK,
    name: "Kwame (maize)",
    district: "Karaga",
    ageBin: "25-34",
    hasPhone: false,
    finance: { ...BLANK.finance, foodOnCredit: true },
  },
  {
    ...BLANK,
    name: "Ama (vegetables)",
    district: "Techiman Municipal",
    female: true,
    ageBin: "45-54",
    educ: 2,
    finance: { ...BLANK.finance, mobileMoney: true, bankAccount: true, repaidLoan: true },
    practices: { ...EMPTY_PRACTICES, weather_info: true, efficient_water: true, soil_care: true, improved_seed: true },
  },
];

const DISTRICTS = DistrictsData.features
  .map((f) => ({ name: f.properties.District, region: f.properties.Region }))
  .sort((a, b) => a.region.localeCompare(b.region) || a.name.localeCompare(b.name));
const REGIONS = [...new Set(DISTRICTS.map((d) => d.region))];

const LIKELIHOODS = [
  { target: "account_fin", label: "Formal financial account" },
  { target: "account", label: "Any account (incl. mobile money)" },
  { target: "borrowed_formal", label: "Borrowed formally last year" },
];

const scrollParent = (el) => {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n;
  }
  return null;
};

// Short names for the "Add ..." suggestion buttons (the practice labels are full sentences).
const SHORT_NAMES = {
  weather_info: "weather advice",
  efficient_water: "drip irrigation",
  soil_care: "composting",
  improved_seed: "improved seed",
  storage: "hermetic storage",
  no_burning: "agroforestry",
};

const pct = (p) => `${Math.round(p * 100)}%`;

const Fieldset = ({ title, hint, children }) => (
  <fieldset className="rounded-xl border border-gray-200 bg-white p-4">
    <legend className="px-1 text-sm font-semibold text-gray-900">{title}</legend>
    {hint && <p className="-mt-1 mb-3 text-xs text-gray-500">{hint}</p>}
    <div className="space-y-3">{children}</div>
  </fieldset>
);

const Toggle = ({ label, checked, onChange, hint, note }) => (
  <label className="flex cursor-pointer items-start gap-3">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" />
    <span className="text-sm text-gray-800">
      {label}
      {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      {note && <span className="block text-[11px] text-gray-500">{note}</span>}
    </span>
  </label>
);

const Segmented = ({ label, value, onChange, options }) => (
  <div>
    <p className="mb-1 text-xs font-medium text-gray-600">{label}</p>
    <div className="inline-flex flex-wrap rounded-md border border-gray-300 bg-white p-0.5">
      {options.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`rounded px-2.5 py-1 text-xs ${value === v ? "bg-emerald-600 text-white" : "text-gray-700 hover:bg-gray-100"}`}
        >
          {text}
        </button>
      ))}
    </div>
  </div>
);

/** Profile likelihood vs. the average Ghanaian adult, as a meter with a tick. */
const LikelihoodMeter = ({ label, value, average }) => (
  <div>
    <div className="flex items-baseline justify-between text-sm">
      <span className="text-gray-700">{label}</span>
      <span className="font-semibold text-gray-900">{pct(value)}</span>
    </div>
    <div className="relative mt-1 h-2 rounded bg-gray-100">
      <div className="absolute inset-y-0 left-0 rounded bg-[#257de0]" style={{ width: `${value * 100}%` }} />
      <div className="absolute -top-1 h-4 w-0.5 bg-gray-800" style={{ left: `${average * 100}%` }} title={`Average Ghanaian adult: ${pct(average)}`} />
    </div>
    <p className="mt-0.5 text-[11px] text-gray-500">Average Ghanaian adult: {pct(average)}</p>
  </div>
);

const DistrictContext = ({ district }) => {
  const [ctx, setCtx] = useState(null);
  useEffect(() => {
    if (!district) {
      setCtx(null);
      return undefined;
    }
    let cancelled = false;
    fetch(apiUrl(`/api/districts/insights?name=${encodeURIComponent(district.name)}&region=${encodeURIComponent(district.region)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !cancelled && setCtx(d))
      .catch(() => !cancelled && setCtx({ status: "offline" }));
    return () => {
      cancelled = true;
    };
  }, [district]);

  if (!district) return null;
  const preds = Object.fromEntries((ctx?.predictions || []).map((p) => [p.model_code, p]));
  const access = preds.finance_access_v1?.inputs?.estimated;
  const green = preds.green_finance_opportunity_v1;
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-gray-900">
        {district.name} <span className="font-normal text-gray-500">· {district.region}</span>
      </h3>
      {!ctx && <p className="mt-2 text-xs text-gray-500">Loading district estimates…</p>}
      {ctx && !access && (
        <p className="mt-2 text-xs text-gray-500">
          District estimates aren&apos;t available right now (the backend may be offline). The farmer check above still works.
        </p>
      )}
      {access && (
        <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-gray-500">Farmers with a formal account</dt>
            <dd className="font-semibold text-gray-900">{Math.round(access.farmer_formal_account_pct)}%</dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">Farmers reachable by phone, unbanked</dt>
            <dd className="font-semibold text-gray-900">{Number(green?.inputs?.reachable_unbanked_farmers ?? 0).toLocaleString()}</dd>
          </div>
        </dl>
      )}
      {green && (
        <p className="mt-2 text-xs text-gray-600">
          Green farm-finance opportunity: <span className="font-semibold">{Math.round(green.score)}th percentile</span>{" "}
          nationally.
        </p>
      )}
    </section>
  );
};

/**
 * The farmer assessment itself: form + recommendation. Used standalone on the
 * Credit Check page and embedded in the Lending Planner.
 *
 * @param {object} props
 * @param {string} [props.initialDistrict] - pre-selects a district (and re-selects it if it changes)
 * @param {string[]} [props.shortlist] - district names listed first in the district picker
 * @param {(record: object) => void} [props.onSave] - shows "Add to plan" and receives the assessment
 * @param {boolean} [props.stickyScore] - on lg+, pins the score card to the top of the scrolling page
 */
const CreditCheckTool = ({ initialDistrict = "", shortlist = [], onSave, stickyScore = false }) => {
  const validDistrict = (d) => (d && DISTRICTS.some((x) => x.name === d) ? d : "");
  const [form, setForm] = useState(() => ({ ...BLANK, district: validDistrict(initialDistrict) }));
  const [savedFlash, setSavedFlash] = useState(false);
  const scoreRef = useRef(null);
  const [scoreStuck, setScoreStuck] = useState(false);
  // The card is "stuck" once its top edge is pushed 1px past the scroller's top.
  useEffect(() => {
    const el = scoreRef.current;
    if (!stickyScore || !el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => setScoreStuck(e.intersectionRatio < 1), {
      root: scrollParent(el),
      rootMargin: "-1px 0px 0px 0px",
      threshold: [1],
    });
    io.observe(el);
    return () => io.disconnect();
  }, [stickyScore]);
  useEffect(() => {
    if (validDistrict(initialDistrict)) setForm((f) => ({ ...f, district: initialDistrict }));
  }, [initialDistrict]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setFinance = (patch) => setForm((f) => ({ ...f, finance: { ...f.finance, ...patch } }));
  const setPractice = (id, v) => setForm((f) => ({ ...f, practices: { ...f.practices, [id]: v } }));

  const x = useMemo(() => toFeatures(form), [form]);
  const averages = useMemo(
    () =>
      Object.fromEntries(
        LIKELIHOODS.map(({ target }) => {
          const t = MODEL_META.targets[target];
          return [target, scoreTarget(target, t.focus_means)];
        })
      ),
    []
  );
  const likelihoods = LIKELIHOODS.map((l) => ({ ...l, value: scoreTarget(l.target, x), average: averages[l.target] }));
  const reasons = explain("account_fin", x).slice(0, 4);
  const rec = recommend({ hasPhone: form.hasPhone, finance: form.finance, practices: form.practices });
  const score = sustainabilityScore(form.practices);
  // Unticked practices, biggest points first (stable, so ties keep list order); top 3.
  const suggestions = PRACTICES.filter((p) => !form.practices[p.id])
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
  const district = DISTRICTS.find((d) => d.name === form.district) ?? null;
  const step = LADDER[rec.stepIndex];
  // What still stands between a green-ready score and the green asset loan (mirrors recommend()).
  const missing = [
    ...(form.finance.mobileMoney || form.finance.bankAccount ? [] : ["a mobile money or bank account"]),
    ...(form.finance.repaidLoan ? [] : ["a repaid loan"]),
  ];

  return (
    <div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-500">Try an example:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex.name}
                type="button"
                // Embedded in the planner, an example keeps the district the officer picked.
                onClick={() => setForm({ ...ex, district: validDistrict(initialDistrict) || ex.district })}
                className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
              >
                {ex.name}
              </button>
            ))}
            <button type="button" onClick={() => setForm(BLANK)} className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800">
              Reset
            </button>
          </div>

        {/* One column below lg (profile, finances, practices, results). From lg up the
            inputs sit left and the results right, with practices directly under the score. */}
        <div className="mt-5 grid gap-x-5 gap-y-4 lg:grid-cols-2 lg:items-start">
          {/* ---- Inputs ---- */}
          <div className="space-y-4 lg:col-start-1 lg:row-start-1">
            <Fieldset title="Farmer profile">
              <label className="block text-xs font-medium text-gray-600">
                Farmer name or ID (optional)
                <input
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                  placeholder="e.g. Akosua, or a member number"
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
                />
              </label>
              <label className="block text-xs font-medium text-gray-600">
                District
                <select
                  value={form.district}
                  onChange={(e) => set({ district: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
                >
                  <option value="">Choose a district (optional)</option>
                  {shortlist.length > 0 && (
                    <optgroup label="Your shortlist">
                      {shortlist.map((n) => (
                        <option key={`s-${n}`} value={n}>
                          {n}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {REGIONS.map((r) => (
                    <optgroup key={r} label={r}>
                      {DISTRICTS.filter((d) => d.region === r).map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-4">
                <Segmented label="Sex" value={form.female} onChange={(v) => set({ female: v })} options={[[false, "Man"], [true, "Woman"]]} />
                <Segmented label="Lives in" value={form.urban} onChange={(v) => set({ urban: v })} options={[[false, "Rural area"], [true, "Town / city"]]} />
              </div>
              <Segmented label="Age" value={form.ageBin} onChange={(v) => set({ ageBin: v })} options={AGE_BINS.map((a) => [a, a])} />
              <Segmented
                label="Highest education"
                value={form.educ}
                onChange={(v) => set({ educ: v })}
                options={[[1, "Primary or less"], [2, "Secondary"], [3, "Tertiary"]]}
              />
              <Toggle label="Owns a mobile phone" checked={form.hasPhone} onChange={(v) => set({ hasPhone: v })} />
              <Toggle label="Sells farm produce" checked={form.farmer} onChange={(v) => set({ farmer: v })} />
            </Fieldset>

            <Fieldset title="Finances today">
              <Toggle label="Has a mobile money account" checked={form.finance.mobileMoney} onChange={(v) => setFinance({ mobileMoney: v })} />
              <Toggle label="Has a bank, savings & loans or credit union account" checked={form.finance.bankAccount} onChange={(v) => setFinance({ bankAccount: v })} />
              <Toggle label="Has borrowed and fully repaid a loan" checked={form.finance.repaidLoan} onChange={(v) => setFinance({ repaidLoan: v })} />
              <Toggle
                label="Sometimes buys food on credit"
                hint="A sign of cash-flow stress, used to size loans responsibly"
                checked={form.finance.foodOnCredit}
                onChange={(v) => setFinance({ foodOnCredit: v })}
              />
            </Fieldset>
          </div>

          {/* Right column. DOM order is practices, recommendation, score, context (inputs
              before outputs when stacked); from lg up `order` puts the results first. */}
          <div className="flex flex-col gap-4 lg:col-start-2 lg:row-start-1">
          <div className="order-1 lg:order-3">
            <Fieldset title="Farm practices" hint={`Each practice earns points. ${GREEN_THRESHOLD}+ unlocks green loan terms.`}>
              {PRACTICES.map((p) => (
                <Toggle
                  key={p.id}
                  label={`${p.label} (+${p.points})`}
                  hint={p.why}
                  note={p.effect && `${p.effect} (${p.source})`}
                  checked={form.practices[p.id]}
                  onChange={(v) => setPractice(p.id, v)}
                />
              ))}
            </Fieldset>
          </div>

          {/* ---- Results ---- */}
            <section className="order-2 rounded-xl border-2 border-emerald-500 bg-white p-4 lg:order-1" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Recommended next step{form.name ? ` for ${form.name.split(" ")[0]}` : ""}
              </p>
              {/* Every rung's text is stacked in one grid cell and only the current one is visible,
                  so the card keeps the height of the tallest and doesn't jump when the rung changes. */}
              <div className="grid">
                {LADDER.map((l) => (
                  <div key={l.id} className={`col-start-1 row-start-1 ${l.id === step.id ? "" : "invisible"}`}>
                    <h2 className="mt-1 text-xl font-bold text-gray-900">{l.product}</h2>
                    <p className="mt-1 text-sm text-gray-600">{l.detail}</p>
                  </div>
                ))}
              </div>

              <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Financial product ladder">
                {LADDER.map((l, i) => {
                  const state = i < rec.stepIndex ? "done" : i === rec.stepIndex ? "current" : "later";
                  return (
                    <li
                      key={l.id}
                      aria-current={state === "current" ? "step" : undefined}
                      className={`rounded-md px-2 py-1.5 text-center text-[11px] font-medium leading-tight ${
                        state === "current"
                          ? "bg-emerald-600 text-white"
                          : state === "done"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {state === "done" ? "✓ " : `${i + 1}. `}
                      {l.title}
                    </li>
                  );
                })}
              </ol>

              {onSave && (
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={!form.district}
                    onClick={() => {
                      onSave({
                        id: `${Date.now()}`,
                        label: form.name.trim() || "Unnamed farmer",
                        district: form.district,
                        step: rec.step,
                        stepTitle: step.title,
                        product: step.product,
                        score,
                        greenTerms: rec.greenTerms,
                        pFormal: likelihoods[0].value,
                        foodOnCredit: form.finance.foodOnCredit,
                      });
                      setSavedFlash(true);
                      setTimeout(() => setSavedFlash(false), 1800);
                    }}
                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    Add to plan
                  </button>
                  <span className="text-xs text-gray-500" role="status">
                    {savedFlash ? "✓ Added to the plan" : !form.district ? "Choose a district to add this farmer" : ""}
                  </span>
                </div>
              )}
              <ul className="mt-3 min-h-10 space-y-1 text-sm text-gray-800">
                {rec.reasons.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    {r}
                  </li>
                ))}
              </ul>
            </section>

            <section
              ref={scoreRef}
              aria-live="polite"
              className={`order-3 rounded-xl border border-gray-200 bg-white p-4 lg:order-2 ${
                stickyScore ? "lg:sticky lg:top-0 lg:z-10" : ""
              } ${stickyScore && scoreStuck ? "lg:rounded-t-none lg:border-b-gray-300 lg:shadow-sm" : ""}`}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Sustainability score</h3>
                <span className="text-2xl font-bold text-gray-900">
                  {score}
                  <span className="text-sm font-normal text-gray-500">/100</span>
                </span>
              </div>
              <div className="relative mt-2 h-2 rounded bg-gray-100">
                <div
                  className="absolute inset-y-0 left-0 rounded bg-emerald-600 transition-[width] duration-300 ease-out motion-reduce:transition-none"
                  style={{ width: `${score}%` }}
                />
                <div className="absolute -top-1 h-4 w-0.5 bg-gray-800" style={{ left: `${GREEN_THRESHOLD}%` }} />
              </div>
              {/* The suggestions and the message share one grid cell, so the card keeps its height
                  when the score crosses the bar and the practices list below doesn't shift. */}
              <div className="mt-2 grid">
                <div className={`col-start-1 row-start-1 ${rec.greenTerms ? "invisible" : ""}`}>
                  <p className="text-xs text-gray-600">{Math.max(0, GREEN_THRESHOLD - score)} points to green terms:</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {suggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPractice(p.id, true)}
                        className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
                      >
                        Add {SHORT_NAMES[p.id]}, +{p.points}
                      </button>
                    ))}
                  </div>
                </div>
                {rec.greenTerms && (
                  <p className="col-start-1 row-start-1 text-xs font-medium text-emerald-700">
                    {rec.step === "green_asset"
                      ? "✓ Qualifies for green loan terms"
                      : `✓ Farm practices meet the green bar. Green terms unlock after: ${missing.join(" and ")}.`}
                  </p>
                )}
              </div>
            </section>

            <div className="order-4 space-y-4" aria-live="polite">
            <section className="rounded-xl border border-gray-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-gray-900">How likely are people like this to be banked?</h3>
              <p className="mt-0.5 text-xs text-gray-500">
                From the AgriPulse model, trained on World Bank Findex 2025 survey data. This describes people with the same
                profile, not this farmer.
              </p>
              <div className="mt-3 space-y-3">
                {likelihoods.map((l) => (
                  <LikelihoodMeter key={l.target} label={l.label} value={l.value} average={l.average} />
                ))}
              </div>
              {reasons.length > 0 && (
                <>
                  <p className="mt-4 text-xs font-semibold text-gray-700">What moves the formal-account likelihood</p>
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {reasons.map((r) => (
                      <li key={r.id} className="flex justify-between gap-2">
                        <span className="text-gray-700">{r.label}</span>
                        <span className={`font-mono text-xs font-semibold ${r.effect_pp >= 0 ? "text-[#1b64be]" : "text-[#c62f30]"}`}>
                          {r.effect_pp >= 0 ? "+" : "−"}
                          {Math.abs(r.effect_pp).toFixed(0)} pts
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[11px] text-gray-500">Compared with the average Ghanaian adult.</p>
                </>
              )}
            </section>

            <DistrictContext district={district} />

            <p className="text-[11px] leading-relaxed text-gray-500">
              <span className="font-semibold text-gray-700">How this works.</span> The likelihoods come from logistic
              regression models (formal account: AUC {MODEL_META.targets.account_fin.auc_ghana.toFixed(2)} on held-out
              Ghanaian respondents). The sustainability points and product ladder are lending rules that a lender can
              configure. They are not model predictions. Example farmers are illustrative.
            </p>
            </div>
          </div>
        </div>
    </div>
  );
};

export default CreditCheckTool;
