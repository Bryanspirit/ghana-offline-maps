import { useEffect, useMemo, useRef, useState } from "react";
import DistrictsData from "../geoData/District_272.json";
import { apiUrl } from "../utils/api";
import {
  AGE_BINS,
  GREEN_THRESHOLD,
  IMPACT_BASELINE,
  LADDER,
  MODEL_META,
  PRACTICES,
  explain,
  practiceImpact,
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
  hectares: IMPACT_BASELINE.typical_farm_ha.value,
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

const pct = (p) => `${Math.round(p * 100)}%`;

const tonnes = (t) => (t >= 1 ? `${t.toFixed(1)} t` : `${Math.round(t * 1000).toLocaleString()} kg`);
const litres = (l) => (l >= 1e6 ? `${(l / 1e6).toFixed(1)} million L` : `${Math.round(l / 1000).toLocaleString()},000 L`);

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

// ---- Guided-form and visual pieces (assessment view) ----

const TABS = [
  ["who", "Who"],
  ["money", "Finances"],
  ["farm", "Farm practices"],
];

/** A large tap-to-toggle tile: easier on a phone in the field than a small checkbox. */
const ToggleCard = ({ label, hint, checked, onChange }) => (
  <button type="button" onClick={() => onChange(!checked)} aria-pressed={checked}
    className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
      checked ? "border-emerald-500 bg-emerald-50" : "border-gray-200 bg-white hover:border-emerald-300"
    }`}>
    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
      checked ? "border-emerald-600 bg-emerald-600 text-white" : "border-gray-300 text-transparent"}`}>✓</span>
    <span>
      <span className="block text-sm font-medium text-gray-900">{label}</span>
      {hint && <span className="block text-xs text-gray-500">{hint}</span>}
    </span>
  </button>
);

/** A farm-practice tile: points, why it matters, and the evidence on demand. */
const PracticeTile = ({ practice: p, checked, onChange }) => {
  const [showEvidence, setShowEvidence] = useState(false);
  return (
    <div className={`flex flex-col rounded-lg border px-2.5 py-2 transition ${checked ? "border-emerald-500 bg-emerald-50" : "border-gray-200 bg-white hover:border-emerald-300"}`}>
      <button type="button" onClick={() => onChange(!checked)} aria-pressed={checked} className="flex items-start gap-2 text-left">
        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
          checked ? "border-emerald-600 bg-emerald-600 text-white" : "border-gray-300 text-transparent"}`}>✓</span>
        <span className="flex-1">
          <span className="block text-sm font-medium leading-snug text-gray-900">{p.label}</span>
          <span className="block text-xs text-gray-500">{p.why}</span>
        </span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${checked ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700"}`}>+{p.points}</span>
      </button>
      <button type="button" onClick={() => setShowEvidence((v) => !v)} aria-expanded={showEvidence}
        className="mt-1 self-start pl-7 text-[11px] font-medium text-emerald-700 hover:underline">
        {showEvidence ? "Hide evidence" : "Evidence"}
      </button>
      {showEvidence && (
        <p className="mt-1 pl-7 text-[11px] leading-relaxed text-gray-600">
          {p.claim}.{" "}
          <a href={p.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">{p.source}</a>
        </p>
      )}
    </div>
  );
};

/** Eases a displayed integer towards `target` over ~300ms; jumps straight there under reduced motion. */
const useAnimatedNumber = (target) => {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      current.current = target;
      setValue(target);
      return undefined;
    }
    const from = current.current;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const t = Math.min((now - start) / 300, 1);
      current.current = from + (target - from) * (1 - (1 - t) ** 3);
      setValue(Math.round(current.current));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
};

/** Semicircle gauge for the 0–100 sustainability score, with the green-terms threshold marked. */
const ScoreGauge = ({ score, threshold }) => {
  const r = 52, cx = 64, cy = 64;
  const point = (v) => {
    const a = Math.PI * (1 - v / 100);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  };
  const [tx1, ty1] = point(threshold);
  const ok = score >= threshold;
  const shown = useAnimatedNumber(score);
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return (
    <svg viewBox="0 0 128 76" className="w-28" role="img" aria-label={`Sustainability score ${score} of 100; ${threshold} unlocks green terms`}>
      <path d={arc} fill="none" stroke="#e5e7eb" strokeWidth="12" strokeLinecap="round" />
      {/* One full-length arc revealed by dash offset, so the fill can transition. */}
      <path d={arc} pathLength="100" fill="none" stroke={ok ? "#059669" : "#f59e0b"} strokeWidth="12" strokeLinecap="round"
        strokeDasharray="100" strokeDashoffset={100 - score} opacity={score > 0 ? 1 : 0}
        className="transition-[stroke-dashoffset,stroke] duration-300 ease-out motion-reduce:transition-none" />
      <line x1={tx1} y1={ty1} x2={cx + (tx1 - cx) * 0.72} y2={cy + (ty1 - cy) * 0.72} stroke="#111827" strokeWidth="2" />
      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="22" fontWeight="700" fill="#111827">{shown}</text>
      <text x={cx} y={cy + 9} textAnchor="middle" fontSize="8" fill="#6b7280">of 100 · {threshold} unlocks green</text>
    </svg>
  );
};

/** The product ladder as a connected stepper. */
const Ladder = ({ stepIndex }) => (
  <ol className="relative mt-3 grid grid-cols-4" aria-label="Financial product ladder">
    <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-2.5 h-0.5 bg-gray-200" />
    <span aria-hidden className="absolute left-[12.5%] top-2.5 h-0.5 bg-emerald-500 transition-all"
      style={{ width: `${(stepIndex / (LADDER.length - 1)) * 75}%` }} />
    {LADDER.map((l, i) => {
      const state = i < stepIndex ? "done" : i === stepIndex ? "current" : "later";
      return (
        <li key={l.id} aria-current={state === "current" ? "step" : undefined} className="relative flex flex-col items-center text-center">
          <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ring-4 ring-white ${
            state === "current" ? "bg-emerald-600 text-white" : state === "done" ? "bg-emerald-200 text-emerald-900" : "bg-gray-200 text-gray-500"}`}>
            {state === "done" ? "✓" : i + 1}
          </span>
          <span className={`mt-1 text-[10px] leading-tight ${state === "current" ? "font-semibold text-gray-900" : "text-gray-500"}`}>{l.title}</span>
        </li>
      );
    })}
  </ol>
);

/** What pushes this profile's formal-account likelihood up or down, as diverging bars. */
const DriverBars = ({ reasons }) => {
  const max = Math.max(...reasons.map((r) => Math.abs(r.effect_pp)), 1);
  return (
    <ul className="mt-2 space-y-1.5">
      {reasons.map((r) => {
        const w = (Math.abs(r.effect_pp) / max) * 50;
        const up = r.effect_pp >= 0;
        return (
          <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-2 text-xs">
            <div>
              <span className="text-gray-700">{r.label}</span>
              <div className="relative mt-0.5 h-2 rounded bg-gray-100">
                <span className="absolute inset-y-0 left-1/2 w-px bg-gray-400" />
                <span className={`absolute inset-y-0 rounded ${up ? "bg-emerald-500" : "bg-rose-500"}`}
                  style={up ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
              </div>
            </div>
            <span className={`w-14 text-right font-mono font-semibold ${up ? "text-emerald-700" : "text-rose-700"}`}>
              {up ? "+" : "−"}{Math.abs(r.effect_pp).toFixed(0)} pts
            </span>
          </li>
        );
      })}
    </ul>
  );
};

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
    <section className="rounded-lg bg-gray-50 p-3">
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
 */
const CreditCheckTool = ({ initialDistrict = "", shortlist = [], onSave }) => {
  const validDistrict = (d) => (d && DISTRICTS.some((x) => x.name === d) ? d : "");
  const [form, setForm] = useState(() => ({ ...BLANK, district: validDistrict(initialDistrict) }));
  const [savedFlash, setSavedFlash] = useState(false);
  const [tab, setTab] = useState("who");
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
  const activePractices = PRACTICES.filter((p) => form.practices[p.id]).map((p) => p.id);
  const impact = practiceImpact(activePractices, form.hectares);
  const district = DISTRICTS.find((d) => d.name === form.district) ?? null;
  const step = LADDER[rec.stepIndex];
  const isGreen = rec.step === "green_asset";
  const reasonLines = isGreen ? ["Qualifies for green loan terms.", ...rec.reasons] : rec.reasons;
  // Unticked practices, biggest points first: the quickest ways to close the score gap.
  const gapClosers = PRACTICES.filter((p) => !form.practices[p.id])
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
  // What still stands between a farmer who meets the score bar and the green rung.
  const missingForGreen = [
    !(form.finance.mobileMoney || form.finance.bankAccount) && "a mobile money or bank account",
    !form.finance.repaidLoan && "a repaid loan",
  ].filter(Boolean);

  const tabIndex = TABS.findIndex(([id]) => id === tab);
  const counts = {
    who: [form.name, form.district].filter(Boolean).length,
    money: Object.values(form.finance).filter(Boolean).length,
    farm: activePractices.length,
  };
  const save = () => {
    onSave({
      id: `${Date.now()}`,
      label: form.name.trim() || "Unnamed farmer",
      district: form.district,
      step: rec.step,
      stepTitle: step.title,
      product: step.product,
      score,
      // Saved records count as "qualifies for green terms" only when the farmer actually
      // reaches the green asset loan, not merely when practices score 50+ (matches the card).
      greenTerms: rec.step === "green_asset",
      pFormal: likelihoods[0].value,
      foodOnCredit: form.finance.foodOnCredit,
      practices: activePractices,
      hectares: Number(form.hectares) || 0,
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-gray-500">Examples:</span>
        {EXAMPLES.map((ex) => (
          <button key={ex.name} type="button"
            // Embedded in the planner, an example keeps the district the officer picked.
            onClick={() => setForm({ ...ex, district: validDistrict(initialDistrict) || ex.district })}
            className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50">
            {ex.name}
          </button>
        ))}
        <button type="button" onClick={() => { setForm(BLANK); setTab("who"); }} className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800">
          Reset
        </button>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-5">
        {/* ---- Inputs: a guided form in three tabs ---- */}
        <div className="lg:col-span-3">
          <div className="rounded-xl border border-gray-200 bg-white">
            <div role="tablist" aria-label="Assessment sections" className="grid grid-cols-3 border-b border-gray-200">
              {TABS.map(([id, label], i) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  className={`flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium transition ${
                    tab === id ? "border-b-2 border-emerald-600 text-emerald-800" : "text-gray-500 hover:text-gray-800"}`}>
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    tab === id ? "bg-emerald-600 text-white" : "bg-gray-200 text-gray-600"}`}>{i + 1}</span>
                  {label}
                  {counts[id] > 0 && <span className="rounded-full bg-emerald-100 px-1.5 text-[10px] font-semibold text-emerald-800">{counts[id]}</span>}
                </button>
              ))}
            </div>

            <div className="space-y-3 p-3">
              {tab === "who" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-gray-600">
                      Farmer name or ID (optional)
                      <input value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Akosua, or a member number"
                        className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900" />
                    </label>
                    <label className="block text-xs font-medium text-gray-600">
                      District
                      <select value={form.district} onChange={(e) => set({ district: e.target.value })}
                        className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900">
                        <option value="">Choose a district (optional)</option>
                        {shortlist.length > 0 && (
                          <optgroup label="Your shortlist">
                            {shortlist.map((n) => <option key={`s-${n}`} value={n}>{n}</option>)}
                          </optgroup>
                        )}
                        {REGIONS.map((r) => (
                          <optgroup key={r} label={r}>
                            {DISTRICTS.filter((d) => d.region === r).map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                    <Segmented label="Sex" value={form.female} onChange={(v) => set({ female: v })} options={[[false, "Man"], [true, "Woman"]]} />
                    <Segmented label="Lives in" value={form.urban} onChange={(v) => set({ urban: v })} options={[[false, "Rural"], [true, "Town / city"]]} />
                    <Segmented label="Age" value={form.ageBin} onChange={(v) => set({ ageBin: v })} options={AGE_BINS.map((a) => [a, a])} />
                    <Segmented label="Highest education" value={form.educ} onChange={(v) => set({ educ: v })}
                      options={[[1, "Primary"], [2, "Secondary"], [3, "Tertiary"]]} />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ToggleCard label="Owns a mobile phone" checked={form.hasPhone} onChange={(v) => set({ hasPhone: v })} />
                    <ToggleCard label="Sells farm produce" checked={form.farmer} onChange={(v) => set({ farmer: v })} />
                  </div>
                </>
              )}

              {tab === "money" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <ToggleCard label="Has a mobile money account" checked={form.finance.mobileMoney} onChange={(v) => setFinance({ mobileMoney: v })} />
                  <ToggleCard label="Has a bank, savings & loans or credit union account" checked={form.finance.bankAccount} onChange={(v) => setFinance({ bankAccount: v })} />
                  <ToggleCard label="Has borrowed and fully repaid a loan" checked={form.finance.repaidLoan} onChange={(v) => setFinance({ repaidLoan: v })} />
                  <ToggleCard label="Sometimes buys food on credit" hint="A sign of cash-flow stress, used to size loans responsibly"
                    checked={form.finance.foodOnCredit} onChange={(v) => setFinance({ foodOnCredit: v })} />
                </div>
              )}

              {tab === "farm" && (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="text-xs text-gray-600">Tap each practice the farmer uses. {GREEN_THRESHOLD}+ points unlock green loan terms.</p>
                    <label className="text-xs font-medium text-gray-600">
                      Farm size (ha)
                      <input type="number" min="0" step="0.1" value={form.hectares} onChange={(e) => set({ hectares: e.target.value })}
                        className="ml-2 w-20 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900"
                        title={`${IMPACT_BASELINE.typical_farm_ha.note}. Used for the impact estimate only.`} />
                    </label>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {PRACTICES.map((p) => (
                      <PracticeTile key={p.id} practice={p} checked={form.practices[p.id]} onChange={(v) => setPractice(p.id, v)} />
                    ))}
                  </div>
                </>
              )}

              <div className="flex items-center justify-between border-t border-gray-100 pt-2">
                <button type="button" disabled={tabIndex === 0} onClick={() => setTab(TABS[tabIndex - 1][0])}
                  className="rounded-md px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-30">← Back</button>
                {tabIndex < TABS.length - 1 ? (
                  <button type="button" onClick={() => setTab(TABS[tabIndex + 1][0])}
                    className="rounded-md bg-gray-900 px-3 py-1 text-xs font-medium text-white hover:bg-gray-700">
                    Next: {TABS[tabIndex + 1][1]} →
                  </button>
                ) : (
                  <span className="text-xs text-gray-500">The recommendation updates as you go →</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ---- Results ---- */}
        <div className="space-y-3 lg:sticky lg:top-4 lg:col-span-2 lg:self-start" aria-live="polite">
          <section className={`rounded-xl border-2 p-3 transition-colors duration-300 motion-reduce:transition-none ${
            isGreen ? "border-emerald-600 bg-emerald-50/50 ring-4 ring-emerald-100" : "border-emerald-500 bg-white"}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              Recommended next step{form.name ? ` for ${form.name.split(" ")[0]}` : ""}
            </p>
            <h2 className="mt-0.5 text-base font-bold leading-snug text-gray-900">{step.product}</h2>
            <p className="mt-0.5 text-xs text-gray-600">{step.detail}</p>
            <Ladder stepIndex={rec.stepIndex} />
            <ul className="mt-3 space-y-1 text-xs text-gray-800">
              {reasonLines.map((r) => (
                <li key={r} className="flex gap-2">
                  <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  {r}
                </li>
              ))}
            </ul>
            {onSave && (
              <div className="mt-3 flex items-center gap-3 border-t border-gray-100 pt-2">
                <button type="button" disabled={!form.district} onClick={save}
                  className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40">
                  Add to plan
                </button>
                <span className="text-xs text-gray-500" role="status">
                  {savedFlash ? "✓ Added to the plan" : !form.district ? "Choose a district (tab 1) to add this farmer" : ""}
                </span>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-3">
            <div className="flex items-center gap-3">
              <ScoreGauge score={score} threshold={GREEN_THRESHOLD} />
              <div>
                <h3 className="text-sm font-semibold text-gray-900">Sustainability score</h3>
                {rec.greenTerms && (
                  <p className="mt-1 text-xs text-gray-600">
                    {rec.step === "green_asset"
                      ? "Farm practices meet the green bar."
                      : `Farm practices meet the green bar. Green terms unlock after: ${missingForGreen.join(", ")}.`}
                  </p>
                )}
                {!rec.greenTerms && tab !== "farm" && (
                  <button type="button" onClick={() => setTab("farm")} className="mt-1 text-xs font-medium text-emerald-700 hover:underline">
                    Record farm practices →
                  </button>
                )}
              </div>
            </div>
            {!rec.greenTerms && (
              <div className="mt-2">
                <p className="text-xs text-gray-600">{GREEN_THRESHOLD - score} more points unlock green terms:</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {gapClosers.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPractice(p.id, true)}
                      className="rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1">
                      Add {p.label.split(",")[0].toLowerCase()}, +{p.points}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {activePractices.length > 0 && (
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-emerald-50 p-3 text-sm">
                <div><dt className="text-[11px] text-emerald-900/70">Grain loss avoided</dt>
                  <dd className="font-semibold text-emerald-950">{impact.grainLossAvoidedT ? tonnes(impact.grainLossAvoidedT) : "–"}</dd></div>
                <div><dt className="text-[11px] text-emerald-900/70">Water saved</dt>
                  <dd className="font-semibold text-emerald-950">{impact.waterSavedL ? litres(impact.waterSavedL) : "–"}</dd></div>
                <div><dt className="text-[11px] text-emerald-900/70">Extra harvest</dt>
                  <dd className="font-semibold text-emerald-950">{impact.extraHarvestT ? tonnes(impact.extraHarvestT) : "–"}</dd></div>
                <p className="col-span-3 text-[10px] leading-relaxed text-emerald-900/80">
                  Per season for {Number(form.hectares) || 0} ha at Ghana&apos;s average maize yield; published effects, upper bound.
                </p>
              </dl>
            )}
          </section>


        </div>
      </div>

      {/* Full width: model view of the profile, and the district it sits in. */}
      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-900">How likely are people like this to be banked?</h3>
          <p className="text-xs text-gray-500">From the AgriPulse model (World Bank Findex 2025). It describes people with this profile, not this farmer.</p>
        </div>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          <div className="space-y-3">
            {likelihoods.map((l) => <LikelihoodMeter key={l.target} label={l.label} value={l.value} average={l.average} />)}
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-700">What moves the formal-account likelihood</p>
            {reasons.length > 0
              ? <DriverBars reasons={reasons} />
              : <p className="mt-2 text-xs text-gray-500">This profile is close to the average Ghanaian adult.</p>}
            <p className="mt-1 text-[11px] text-gray-500">Compared with the average Ghanaian adult.</p>
          </div>
          <div>
            {district
              ? <DistrictContext district={district} />
              : <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">Choose a district to see how many reachable, unbanked farmers live there.</p>}
          </div>
        </div>
        <p className="mt-4 border-t border-gray-100 pt-3 text-[11px] leading-relaxed text-gray-500">
          <span className="font-semibold text-gray-700">How this works.</span> The likelihoods come from logistic
          regression models (formal account: AUC {MODEL_META.targets.account_fin.auc_ghana.toFixed(2)} on held-out
          Ghanaian respondents). The sustainability points and product ladder are lending rules that a lender can
          configure. They are not model predictions. Example farmers are illustrative.
        </p>
      </section>
    </div>
  );
};

export default CreditCheckTool;
