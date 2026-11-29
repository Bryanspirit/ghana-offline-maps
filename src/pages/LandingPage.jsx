// AgriPulse landing page: problem → evidence → why Ghana → solution → impact → team.
// Every figure is read from src/data/landingStory.json, exported by
// server/ml/notebooks/00_problem_discovery.ipynb. None are typed in here.
// Visual language is editorial (data journalism): takeaway headlines, a source
// line under every graphic, hairline rules, no decorative icons.
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaGithub, FaArrowRight } from "react-icons/fa6";
import STORY from "../data/landingStory.json";
import { DistrictSpread, ReachVsVisibility } from "../components/landing/StoryCharts";
import { CountryExplorer, DistrictExplorer, ImpactCalculator, SdgCards, SectionNav } from "../components/landing/Interactive";
import {
  DistrictMap, ExposureBars, FarmerFunnel, FarmerWaffle, Figure, GapDumbbell, MethodFlow, RankStrips, SackPictogram,
} from "../components/landing/Infographics";

const REPO = "https://github.com/Bryanspirit/ghana-offline-maps";
const NOTEBOOKS = `${REPO}/tree/main/server/ml/notebooks`;
const P = STORY.problem;
const G = STORY.ghana;
const S = STORY.solution;
const D = STORY.districts;
const PI = STORY.practices;
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const pct = (n) => `${Math.round(n)}%`;
const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};
const FINDEX = "World Bank Global Findex 2025 microdata · AgriPulse analysis (notebook 00)";

const Section = ({ id, n, label, title, children, tint }) => (
  <section id={id} className={`scroll-mt-2 px-4 py-16 sm:px-6 lg:py-20 ${tint ? "bg-stone-50/80" : "bg-transparent"}`}>
    <div className="mx-auto max-w-6xl">
      <p className="text-sm font-medium text-emerald-700">{n} · {label}</p>
      <h2 className="mt-1 max-w-3xl font-display text-3xl font-semibold leading-tight text-slate-900 sm:text-4xl">{title}</h2>
      <div className="mt-10">{children}</div>
    </div>
  </section>
);

/** A headline number with a rule above it: no card, no shadow. */
const KeyNumber = ({ value, label, context }) => (
  <div className="border-t-2 border-emerald-700 pt-3">
    <p className="font-display text-4xl font-semibold tabular-nums text-slate-900">{value}</p>
    <p className="mt-1 text-sm text-slate-800">{label}</p>
    {context && <p className="mt-0.5 text-xs text-slate-500">{context}</p>}
  </div>
);

/** Collapsed by default: the takeaway stays visible; the charts open on click. */
const Collapsible = ({ title, summary, children, className = "mt-14" }) => (
  <details className={`group border-t-2 border-slate-900 pt-3 ${className}`}>
    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden">
      <span>
        <span className="block font-display text-lg font-semibold text-slate-900">{title}</span>
        <span className="mt-1 block text-sm text-slate-600">{summary}</span>
      </span>
      <span aria-hidden className="mt-1 shrink-0 rounded-full border border-slate-300 px-2.5 py-0.5 text-xs text-slate-700 group-open:hidden">Expand +</span>
      <span aria-hidden className="mt-1 hidden shrink-0 rounded-full border border-slate-300 px-2.5 py-0.5 text-xs text-slate-700 group-open:inline">Collapse −</span>
    </summary>
    {children}
  </details>
);

const Panel = ({ children, className = "" }) => (
  <div className={`rounded-lg border border-slate-200 bg-white/90 p-5 ${className}`}>{children}</div>
);

const Prose = ({ children, className = "" }) => (
  <div className={`space-y-4 text-justify hyphens-auto text-base leading-relaxed text-slate-700 ${className}`}>{children}</div>
);

const FLOW = [
  {
    heading: "Collect open data",
    items: [
      { title: "World Bank Findex 2025", body: `Survey microdata, ${fmt(S.n_train)} Sub-Saharan respondents; rates for ${P.n_economies} economies` },
      { title: "IMF Financial Access Survey", body: "Bank branches, ATMs and mobile-money agents per 100,000 adults" },
      { title: "Ghana Statistical Service", body: "2021 & 2010 census cross-tabs by district, sex, age, education, locality" },
    ],
  },
  {
    heading: "Model with machine learning",
    items: [
      { title: "Who is likely to qualify", body: `Logistic regression vs gradient boosting, 5-fold CV (AUC ${S.auc_formal_account})` },
      { title: "Every district estimated", body: `MRP over ${fmt(S.n_census_cells)} census cells; ${S.mrp_national_pct}% vs ${S.findex_observed_pct}% measured` },
      { title: "Sustainable potential", body: `Digital farm-info model (AUC ${S.auc_digital_farm_info}) + sourced practice effects` },
    ],
  },
  {
    heading: "Give lenders decisions",
    items: [
      { title: "Where to lend", body: "Districts ranked by reachable, unbanked farmers" },
      { title: "Whom to lend to", body: "Profile-based access likelihood, no credit history needed" },
      { title: "What to finance", body: "Green loans for practices that cut loss and water use" },
    ],
  },
];

const PILLARS = [
  { n: "01", title: "Find", target: "ghana",
    body: `District-level estimates locate about ${(S.reachable_unbanked_farmers / 1e6).toFixed(2)} million farmers who own a phone but have no formal account, ranked into a lending shortlist.` },
  { n: "02", title: "Assess", target: "ml-approach",
    body: `A model trained on ${fmt(S.n_train)} Findex respondents estimates a farmer's likely access to finance with no credit history needed (AUC ${S.auc_formal_account} on Ghanaians it never saw).` },
  { n: "03", title: "Reward", target: "impact",
    body: "Sustainable practices such as water-saving irrigation, soil care and hermetic storage earn a sustainability score that unlocks green loan terms." },
];

const RANKS = [
  { key: "account_mob", label: "Mobile money account", unit: "%", note: "connected" },
  { key: "account_fin", label: "Formal account", unit: "%", note: "but unbanked" },
  { key: "gender_gap_pp", label: "Gender gap (men − women)", unit: " pts", note: "wider than most" },
  { key: "farmer_account_fin", label: "Farmers with a formal account", unit: "%" },
];

const TEAM = [
  { name: "Bryan", handle: "Bryanspirit" },
  { name: "Yasmin", handle: "yasmincreates" },
  { name: "Dami", handle: "damiinsights" },
];

const SECTIONS = [
  { id: "problem", label: "Problem" },
  { id: "evidence", label: "Evidence" },
  { id: "ghana", label: "Why Ghana" },
  { id: "solution", label: "Solution" },
  { id: "impact", label: "Impact" },
  { id: "team", label: "Team" },
];
const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

const LandingPage = () => {
  const scrollRef = useRef(null);
  const [country, setCountry] = useState("GHA");
  const [district, setDistrict] = useState(null);
  return (
  // Same scroll-container pattern as the other long pages (viewport minus the 2.5rem navbar):
  // the layout's flex child has no fixed height, so h-full would not scroll.
  <div ref={scrollRef} lang="en" className="relative isolate h-[calc(100vh-2.5rem)] w-full overflow-y-auto bg-white text-slate-800">
    {/* The former hero photo, blurred and washed out, sits fixed behind the whole page body. */}
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 top-10 -z-10 overflow-hidden">
      <img src={`${import.meta.env.BASE_URL}landing_bg.jpg`} alt="" className="h-full w-full scale-110 object-cover blur-md" />
      <div className="absolute inset-0 bg-white/80" />
    </div>
    <SectionNav sections={SECTIONS} scrollRoot={scrollRef} />

    {/* The only way into the app from here: the tab links are hidden on the landing page. */}
    <Link to="/plan"
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-3 text-sm font-semibold text-white shadow-lg ring-4 ring-white/70 transition hover:bg-emerald-900 sm:bottom-8 sm:right-8 sm:text-base">
      View the application <FaArrowRight />
    </Link>

    {/* ---------- Project title ---------- */}
    <header className="px-4 pt-14 sm:px-6 lg:pt-16">
      <div className="mx-auto max-w-6xl border-b border-slate-300 pb-10 text-center">
        <p className="text-sm font-medium text-emerald-700">AgriPulse · Finance track project</p>
        <h1 className="mx-auto mt-3 max-w-5xl font-display text-3xl font-semibold leading-snug text-slate-900 sm:text-4xl lg:text-[2.6rem] lg:leading-[1.2]">
          A Web-Based Approach to Supporting Lenders&apos; Credit Decisions for Smallholder Farmers Using Machine Learning
          Algorithms: Advancing Financial Inclusion <span className="text-emerald-700">(SDG 8.10)</span> and Sustainable
          Production <span className="text-emerald-700">(SDG 12)</span> in Sub-Saharan Africa
        </h1>
        <p className="mt-3 font-display text-xl italic text-emerald-800">A Ghana Prototype</p>
      </div>
    </header>

    {/* ---------- 1. The problem ---------- */}
    <Section id="problem" n="1" label="The problem"
      title={<>Who qualifies, and who farms sustainably? <span className="italic text-emerald-800">Africa&apos;s unanswered finance question.</span></>}>
      <div className="grid gap-12 lg:grid-cols-5">
        <Prose className="lg:col-span-3">
          <p>
            Financial institutions shape how Africa&apos;s farmers produce and invest, yet they make lending decisions
            without seeing either inclusion or sustainability. Across Sub-Saharan Africa, only <b>{pct(P.adults_formal_account_pct)} of adults</b> and{" "}
            <b>{pct(P.farmers_formal_account_pct)} of farmers</b> hold a formal account, and women and rural adults trail by{" "}
            <b>{P.gender_gap_pp}</b> and <b>{P.rural_gap_pp} points</b>.
          </p>
          <p>
            At the same time, <b>{pct(P.climate_shock_pct)}</b> of adults face climate shocks and <b>{pct(P.food_on_credit_pct)}</b> buy food on credit.
            Lenders have no reliable way to identify which farmers are likely to qualify for finance, or which show the
            resource-efficient practices that make them more resilient borrowers.
          </p>
          <p>
            Without that visibility, credit cannot reward sustainable production, and the region&apos;s SDG commitments to
            inclusive finance, responsible production and climate resilience remain out of reach.
          </p>
        </Prose>
        <div className="grid gap-6 sm:grid-cols-3 lg:col-span-2 lg:grid-cols-1">
          <KeyNumber value={pct(P.farmers_formal_account_pct)} label="of farmers hold a formal account" context={`${pct(P.farmers_formal_account_rest_pct)} in the rest of the world`} />
          <KeyNumber value={`${P.gender_gap_pp} / ${P.rural_gap_pp}`} label="point gaps for women and rural adults" context={`${P.gender_gap_rest_pp} / ${P.rural_gap_rest_pp} elsewhere`} />
          <KeyNumber value={pct(P.climate_shock_pct)} label="hit by a natural disaster or severe weather" context={`${pct(P.climate_shock_rest_pct)} elsewhere`} />
        </div>
      </div>
    </Section>

    {/* ---------- 2. Evidence ---------- */}
    <Section id="evidence" n="2" label="Our data approach" title="How the data led us to this problem" tint>
      <Panel className="p-0">
        <MethodFlow steps={FLOW} />
      </Panel>

      <Collapsible
        title="Farming is central to the region, yet it trails on inclusion and leads on exposure"
        summary={`${pct(P.farmer_share_pct)} of adults sell farm produce (${pct(P.farmer_share_rest_pct)} elsewhere) · show the two charts`}>
        <div className="mt-8 grid gap-12 lg:grid-cols-5">
          <Figure className="lg:col-span-2" title="One adult in four sells farm produce: two and a half times the rest of the world"
            subtitle="Share of adults who received payment for agricultural produce, past year" source={FINDEX}>
            <FarmerWaffle ssa={P.farmer_share_pct} rest={P.farmer_share_rest_pct} />
          </Figure>
          <Figure className="lg:col-span-3" title="The region trails on inclusion and leads on exposure"
            subtitle="Country averages, % of adults (farmers where stated)" source={FINDEX}>
            <GapDumbbell rows={STORY.comparison.map((r) => ({ label: r.label, ssa: r.ssa, rest: r.rest, unit: "%" }))} />
          </Figure>
        </div>
      </Collapsible>

      <Collapsible
        title="Women and rural adults trail on access; farmers bear more of the weather's cost"
        summary={`Gender gap ${P.gender_gap_pp} pts and urban–rural gap ${P.rural_gap_pp} pts (${P.gender_gap_rest_pp} and ${P.rural_gap_rest_pp} elsewhere); farmers lose more when severe weather strikes · show the two charts`}>
        <div className="mt-8 grid gap-12 lg:grid-cols-2">
          <Figure title="Women and rural adults are left furthest behind"
            subtitle="Gap in formal account ownership, percentage points" source={FINDEX}>
            <GapDumbbell rows={[
              { label: "Men minus women", ssa: P.gender_gap_pp, rest: P.gender_gap_rest_pp, unit: " pts" },
              { label: "Urban minus rural", ssa: P.rural_gap_pp, rest: P.rural_gap_rest_pp, unit: " pts" },
            ]} />
          </Figure>
          <Figure title="When severe weather strikes, farmers lose more"
            subtitle="Among adults hit by a natural disaster or severe weather in the past three years" source={`${FINDEX} · questions fin24d1–d3`}>
            <ExposureBars exposure={STORY.exposure} />
          </Figure>
        </div>
      </Collapsible>

      <Collapsible
        title={`Reach isn't the barrier. Visibility is: mobile money has overtaken banks in ${P.mobile_ahead_countries} of ${P.mobile_ahead_of} countries`}
        summary={`Phone ownership is ${pct(P.phone_ownership_pct)}, but there are only ${P.branches_per_100k} bank branches per 100,000 adults (${P.branches_rest_per_100k} elsewhere) · show the chart and country explorer`}>
        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <ReachVsVisibility points={STORY.scatter} ahead={P.mobile_ahead_countries} of={P.mobile_ahead_of} selected={country} onSelect={setCountry} />
          </div>
          <div className="lg:col-span-2">
            <CountryExplorer countries={STORY.scatter} average={STORY.ssa_average} selected={country} onSelect={setCountry} />
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">Source: {FINDEX} · IMF Financial Access Survey</p>
      </Collapsible>
      <p className="mt-6 max-w-3xl text-xs text-slate-500">
        {STORY.notes.averages} No survey records farm practices such as water use or storage; digital weather and farm-information use is
        the closest proxy for climate-smart readiness ({pct(P.farmer_digital_info_pct)} of the region&apos;s farmers, {pct(P.farmer_digital_info_rest_pct)} elsewhere).
      </p>
    </Section>

    {/* ---------- 3. Why Ghana ---------- */}
    <Section id="ghana" n="3" label="Our prototype" title="Why we narrowed the prototype to Ghana">
      <Collapsible className=""
        title={`Ghana ranks ${ordinal(G.mobile_money_rank)} for mobile money but ${ordinal(G.formal_account_rank)} for formal accounts, and publishes the census data a prototype needs`}
        summary={`Connected but unbanked, a ${G.gender_gap_pp}-point gender gap (${ordinal(G.gender_gap_rank)}-largest in the region), and open district census tables from GSS StatsBank · show why, with the rankings`}>
        <div className="mt-8 grid gap-12 lg:grid-cols-5">
          <Prose className="lg:col-span-2">
            <p>
              Ghana makes the problem unusually visible: near the top of the region for mobile money, mid-table for formal
              accounts, and among the widest gender gaps.
            </p>
            <p>
              Ghana also publishes what a prototype needs. The <b>Ghana Statistical Service StatsBank</b> releases the 2021
              census as district × sex × age × education × urban/rural cross-tabs for phone ownership and farm employment,
              through an open API. That lets a model trained on survey respondents be applied to every one of its {S.map_districts} districts.
            </p>
            <p className="text-sm text-slate-500">
              Ghana sits in the region&apos;s higher-access group with {G.cluster_peers.length - 1} peers, including{" "}
              {G.cluster_peers.filter((c) => ["Kenya", "Nigeria", "Senegal", "South Africa"].includes(c)).join(", ")}: the natural next markets.
            </p>
          </Prose>
          <Figure className="lg:col-span-3" title={`Ghana ranks ${ordinal(G.mobile_money_rank)} for mobile money, but ${ordinal(G.formal_account_rank)} for formal accounts`}
            subtitle="Each dot is a Sub-Saharan economy with data on that measure; further right is higher. Hover for names" source={FINDEX}>
            <RankStrips countries={STORY.scatter} metrics={RANKS} />
          </Figure>
        </div>
      </Collapsible>

      <div className="mt-14 grid gap-12 lg:grid-cols-2">
        <Figure title="Where Ghana's reachable, unbanked farmers are"
          subtitle="Estimated per district. Switch the measure, hover for figures, click to select"
          source="GSS PHC 2021 census × Findex 2025 models (MRP) · notebooks 02–04">
          <DistrictMap map={STORY.map} points={D.points} selected={district} onSelect={setDistrict} />
        </Figure>
        <div className="space-y-12">
          <Figure title={`${(STORY.funnel.at(-1).value / 1e6).toFixed(2)} million farmers own a phone but have no formal account`}
            subtitle="Ghana's farming adults, narrowed to the market lenders can reach but can't yet see"
            source="GSS PHC 2021 census cells × Findex 2025 models · notebooks 02–03">
            <FarmerFunnel stages={STORY.funnel} />
          </Figure>
          <Panel>
            <DistrictExplorer points={D.points} selected={district} onSelect={setDistrict} national={D.national_formal_account_pct} />
          </Panel>
        </div>
      </div>

      <Figure className="mt-14" title={`A national average hides the problem: ${pct(D.farmers_in_below_national_pct)} of farmers live in districts below it`}
        subtitle={`Estimated adults with a formal account, by district: ${D.min_pct}% to ${D.max_pct}%. ${D.districts_below_national} of ${D.districts_total} districts fall below the national rate`}
        source="GSS PHC 2021 × Findex 2025 models (MRP) · notebook 03">
        <DistrictSpread points={D.points} national={D.national_formal_account_pct} selected={district} onSelect={setDistrict} />
      </Figure>
    </Section>

    {/* ---------- 4. Solution ---------- */}
    <Section id="solution" n="4" label="Our solution" title="AgriPulse: find, assess and reward the farmers lenders can't see" tint>
      <Collapsible className=""
        title="Three steps from data to a green loan: find, assess, reward"
        summary="Find the reachable, unbanked farmers; assess them without a credit history; reward sustainable practice with green terms · show the three steps">
        <Panel className="mt-8 p-0">
          <div className="grid md:grid-cols-3">
            {PILLARS.map((p, i) => (
              <button key={p.title} type="button" onClick={() => scrollTo(p.target)}
                className={`flex flex-col p-6 text-left transition hover:bg-emerald-50/60 ${i < 2 ? "border-b border-slate-200 md:border-b-0 md:border-r" : ""}`}>
                <span className="font-display text-sm text-emerald-700">{p.n}</span>
                <span className="font-display text-2xl font-semibold text-slate-900">{p.title}</span>
                <span className="mt-2 flex-1 text-justify hyphens-auto text-sm leading-relaxed text-slate-700">{p.body}</span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800">See it below <FaArrowRight size={11} /></span>
              </button>
            ))}
          </div>
        </Panel>
      </Collapsible>

      <div id="ml-approach" className="mt-14 grid scroll-mt-16 gap-8 border-t-2 border-slate-900 pt-6 text-sm text-slate-700 md:grid-cols-3">
        {[
          ["Predict who qualifies", `Regularised logistic regression vs gradient boosting, trained on ${fmt(S.n_train)} respondents from ${S.n_train_countries} countries with partial pooling. 5-fold cross-validated: AUC ${S.auc_formal_account} for formal accounts, ${S.auc_digital_farm_info} for digital farm-info use.`],
          ["Estimate every district", `Multilevel regression and poststratification (MRP) applies the models to the census population. Validated: the model gives ${S.mrp_national_pct}% nationally vs ${S.findex_observed_pct}% measured by the World Bank.`],
          ["Rank & act", "A green-opportunity index ranks districts by reachable, unbanked farmers and digital readiness, tested for weight sensitivity. Lending channels follow transparent rules."],
        ].map(([h, body]) => (
          <div key={h}>
            <p className="font-display text-lg font-semibold text-slate-900">{h}</p>
            <p className="mt-1 text-justify hyphens-auto">{body}</p>
          </div>
        ))}
      </div>
      <a href={NOTEBOOKS} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-emerald-800 hover:underline">
        <FaGithub /> Every figure is reproducible in our Jupyter notebooks
      </a>
    </Section>

    {/* ---------- 5. Impact & SDGs ---------- */}
    <Section id="impact" n="5" label="Potential impact" title="What AgriPulse makes possible, aligned to the SDGs">
      <div className="grid gap-8 sm:grid-cols-3">
        <KeyNumber value={`${(STORY.impact.reachable_unbanked_farmers / 1e6).toFixed(2)}M`} label="reachable, unbanked farmers located in Ghana" context="Own a phone, no formal account" />
        <KeyNumber value={STORY.impact.districts_covered} label="districts with finance-access estimates" context="Where no survey measured it before" />
        <KeyNumber value={STORY.impact.transferable_countries} label="African countries in the training data" context="The method transfers wherever census cross-tabs exist" />
      </div>
      <p className="mt-3 text-xs text-slate-500">{STORY.notes.impact}</p>

      <div className="mt-14 grid gap-12 lg:grid-cols-2">
        <Figure title={`Hermetic storage saves about ${Math.round(PI.storage.per_ha.grain_loss_avoided_t * 1000)} kg of grain per hectare each season`}
          subtitle={`≈ ${(PI.storage.per_ha.grain_loss_avoided_t * 1000 / 50).toFixed(1)} sacks of 50 kg that would otherwise be lost in storage (SDG 12.3)`}
          source={`${PI.storage.source}; baseline loss ${Math.round(PI.baseline.storage_loss_share.value * 100)}% (APHLIS via World Bank); Ghana maize yield ${PI.baseline.maize_yield_t_ha.value} t/ha (FAO)`}>
          <SackPictogram kg={PI.storage.per_ha.grain_loss_avoided_t * 1000} />
        </Figure>
        <Figure title={`Drip irrigation needs about a third less water: ≈${(PI.water.per_ha.water_saved_l / 1e6).toFixed(1)} million litres saved per hectare`}
          subtitle="Water applied to meet a maize crop's 500 mm need, per hectare per season (SDG 12.2)"
          source={`${PI.water.source} (field efficiency: furrow 60%, drip 90%)`}>
          <div className="space-y-3">
            {[["Furrow irrigation", 500 / 0.6, "#a3a3a3"], ["Drip irrigation", 500 / 0.9, "#257de0"]].map(([label, mm, color]) => (
              <div key={label}>
                <div className="flex justify-between text-sm"><span className="text-slate-700">{label}</span>
                  <span className="font-semibold tabular-nums text-slate-900">{(mm / 100).toFixed(1)}M L</span></div>
                <div className="mt-1 h-4 rounded-sm bg-slate-100"><div className="h-4 rounded-sm" style={{ width: `${(mm / (500 / 0.6)) * 100}%`, background: color }} /></div>
              </div>
            ))}
          </div>
        </Figure>
      </div>

      <Collapsible
        title="Impact calculator: size a green-loan programme"
        summary="Choose how many of Ghana's reachable, unbanked farmers a lender finances and which practices the loans fund; see grain, water and harvest saved · open the calculator">
        <div className="mt-8">
          <ImpactCalculator reachableUnbanked={STORY.impact.reachable_unbanked_farmers} />
        </div>
        <p className="mt-3 text-[11px] text-slate-500">Source: Sourced effect per practice (FAO, World Bank, Nature Food, Science, Frontiers) · notebook 04</p>
      </Collapsible>

      <Collapsible
        title={`The SDG targets we address: ${STORY.sdgs.length} goals, led by 8.10 (financial inclusion) and 12 (sustainable production)`}
        summary={`Goals ${STORY.sdgs.map((g) => g.goal).join(", ")}: the gap each one faces and what AgriPulse makes possible · show the goals`}>
        <p className="mt-6 text-sm text-slate-600">Each card shows the gap AgriPulse targets; open “How we measure it” for the data behind it.</p>
        <div className="mt-4"><SdgCards sdgs={STORY.sdgs} /></div>
      </Collapsible>
    </Section>

    {/* ---------- 6. Team ---------- */}
    <Section id="team" n="6" label="The team" title="Built by" tint>
      <div className="grid gap-6 sm:grid-cols-3">
        {TEAM.map((t) => (
          <a key={t.handle} href={`https://github.com/${t.handle}`} target="_blank" rel="noreferrer"
            className="group border-t-2 border-emerald-700 pt-3">
            <span className="block font-display text-2xl font-semibold text-slate-900 group-hover:text-emerald-800">{t.name}</span>
            <span className="inline-flex items-center gap-1 text-sm text-slate-500"><FaGithub /> @{t.handle}</span>
          </a>
        ))}
      </div>
    </Section>

    {/* ---------- Footer ---------- */}
    <footer className="bg-slate-900 px-4 py-10 text-slate-300 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-display text-lg text-white">AgriPulse Ghana</p>
          <p className="mt-1 text-xs text-slate-400">
            Data: World Bank Global Findex 2025, IMF Financial Access Survey, World Bank WDI, Ghana Statistical Service (PHC 2021 & 2010, Census of Agriculture).
          </p>
        </div>
        <div className="flex gap-4">
          <a href={NOTEBOOKS} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-white"><FaGithub /> Notebooks</a>
          <Link to="/plan" className="hover:text-white">Lending Planner</Link>
          <Link to="/countries" className="hover:text-white">Compare Countries</Link>
        </div>
      </div>
    </footer>
  </div>
  );
};

export default LandingPage;
