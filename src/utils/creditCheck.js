// Green Farm-Credit Check: scores one farmer in the browser.
//
// Two clearly separated layers:
//   1. DATA-DRIVEN: logistic regression models trained on World Bank Findex 2025
//      (exported by server/ml/notebooks/01_credit_check.ipynb to src/data/creditModel.json). They say
//      how likely adults with this profile are to be banked / borrowing.
//   2. POLICY RULES: the sustainability score and the product ladder below are
//      rules a lender configures. No dataset scores farm practices for credit,
//      so these are presented as rules, never as model output.
import CREDIT_MODEL from "../data/creditModel.json";
import PRACTICE_IMPACT from "../data/practiceImpact.json";

export const AGE_BINS = ["15-24", "25-34", "35-44", "45-54", "55-64", "65+"];

/** Profile (form state) -> model feature vector, matching server/ml/agripulse_ml/features.py. */
export const toFeatures = (profile) => {
  const x = {
    female: profile.female ? 1 : 0,
    urban: profile.urban ? 1 : 0,
    has_phone: profile.hasPhone ? 1 : 0,
    farmer: profile.farmer ? 1 : 0,
    educ_2: profile.educ === 2 ? 1 : 0,
    educ_3: profile.educ === 3 ? 1 : 0,
  };
  AGE_BINS.slice(1).forEach((b) => {
    x[`age_${b}`] = profile.ageBin === b ? 1 : 0;
  });
  return x;
};

const sigmoid = (z) => 1 / (1 + Math.exp(-z));

/** P(target | profile) from an exported logistic model. */
export const scoreTarget = (target, x, model = CREDIT_MODEL) => {
  const t = model.targets[target];
  const z = t.intercept + model.features.reduce((sum, f) => sum + t.coef[f] * x[f], 0);
  return sigmoid(z);
};

// The age/education dummies describe one choice each, so they are explained as
// a group ("Aged 45-54", "Secondary education") rather than dummy by dummy.
const GROUPS = [
  { id: "phone", features: ["has_phone"], label: (x) => (x.has_phone ? "Owns a mobile phone" : "Has no mobile phone") },
  {
    id: "educ",
    features: ["educ_2", "educ_3"],
    label: (x) => (x.educ_3 ? "Tertiary education" : x.educ_2 ? "Secondary education" : "Primary education or less"),
  },
  {
    id: "age",
    features: AGE_BINS.slice(1).map((b) => `age_${b}`),
    label: (x) => `Aged ${AGE_BINS.slice(1).find((b) => x[`age_${b}`]) ?? "15-24"}`,
  },
  { id: "female", features: ["female"], label: (x) => (x.female ? "Woman" : "Man") },
  { id: "urban", features: ["urban"], label: (x) => (x.urban ? "Lives in a town or city" : "Lives in a rural area") },
  { id: "farmer", features: ["farmer"], label: (x) => (x.farmer ? "Sells farm produce" : "Does not sell farm produce") },
];

/**
 * Why this profile scores as it does, relative to the average Ghanaian adult:
 * each factor's contribution to the log-odds is coef * (x - Ghana mean), turned
 * into a percentage-point change by comparing against the average profile.
 */
export const explain = (target, x, model = CREDIT_MODEL) => {
  const t = model.targets[target];
  const base = t.intercept + model.features.reduce((s, f) => s + t.coef[f] * t.focus_means[f], 0);
  return GROUPS.map((g) => {
    const delta = g.features.reduce((s, f) => s + t.coef[f] * (x[f] - t.focus_means[f]), 0);
    return { id: g.id, label: g.label(x), effect_pp: (sigmoid(base + delta) - sigmoid(base)) * 100 };
  })
    .filter((e) => Math.abs(e.effect_pp) >= 1)
    .sort((a, b) => Math.abs(b.effect_pp) - Math.abs(a.effect_pp));
};

// ---- Policy layer: sustainability practices (configurable by the lender) ----

// Practices, their points (lender policy) and their sourced effect sizes (evidence)
// come from server/ml/notebooks/04_lending_planner.ipynb via practiceImpact.json.
// Points decide green-loan eligibility; effects only estimate potential impact.
export const PRACTICES = PRACTICE_IMPACT.practices;
export const IMPACT_BASELINE = PRACTICE_IMPACT.baseline;

export const sustainabilityScore = (practices) =>
  PRACTICES.reduce((s, p) => s + (practices[p.id] ? p.points : 0), 0);

export const GREEN_THRESHOLD = PRACTICE_IMPACT.green_threshold;

/**
 * Potential resource & waste impact per season of a farmer's practices on
 * `hectares` of land: grain loss avoided (t), irrigation water saved (L) and
 * extra harvest from the same land (t). Per-practice effects are summed, so
 * overlapping practices make this an upper-bound estimate.
 */
export const practiceImpact = (practiceIds, hectares, harvestTonnes) => {
  const ha = Number(hectares) > 0 ? Number(hectares) : 0;
  // Harvest the effects apply to: the officer's figure when known, else Ghana's
  // average yield × farm size. Water savings are per hectare, so they use `ha`.
  const harvest = Number(harvestTonnes) > 0 ? Number(harvestTonnes) : IMPACT_BASELINE.maize_yield_t_ha.value * ha;
  const out = { grainLossAvoidedT: 0, waterSavedL: 0, extraHarvestT: 0 };
  PRACTICES.filter((p) => practiceIds.includes(p.id)).forEach((p) => {
    if (p.impact === "loss") out.grainLossAvoidedT += harvest * IMPACT_BASELINE.storage_loss_share.value * p.effect;
    else if (p.impact === "water") out.waterSavedL += (p.per_ha.water_saved_l ?? 0) * ha;
    else out.extraHarvestT += harvest * p.effect;
  });
  return out;
};

export const LADDER = [
  {
    id: "connect",
    title: "Get connected",
    product: "Agent-assisted mobile money registration",
    detail: "Register with a mobile money agent (a shared or family phone works) so crop payments can be received digitally.",
  },
  {
    id: "save",
    title: "Digital savings",
    product: "Mobile money savings wallet + digital crop payments",
    detail: "Build a transaction history: get paid for produce into the wallet and save a little each harvest.",
  },
  {
    id: "input_credit",
    title: "Seasonal input credit",
    product: "Small input loan (seed, fertiliser) repaid at harvest",
    detail: "A first loan sized to one season, disbursed and repaid by mobile money.",
  },
  {
    id: "green_asset",
    title: "Green asset loan",
    product: "Solar pump, drip kit or storage loan on green terms",
    detail: "Larger, longer loan for equipment that saves water, energy or harvest, with better terms for sustainable practices.",
  },
];

/**
 * Picks the farmer's next rung. What the farmer *actually* has (stated by the
 * officer) decides the rung; the model's likelihoods are context, shown beside it.
 */
export const recommend = ({ hasPhone, finance, practices }) => {
  const score = sustainabilityScore(practices);
  const hasAccount = finance.mobileMoney || finance.bankAccount;
  const reasons = [];
  let step;

  if (!hasPhone && !hasAccount) {
    step = "connect";
    reasons.push("No phone or account yet, so the first step is getting onto mobile money.");
  } else if (!hasAccount) {
    step = "save";
    reasons.push("Has a phone but no account: start with savings and digital crop payments.");
  } else if (!finance.repaidLoan || score < GREEN_THRESHOLD) {
    step = "input_credit";
    reasons.push(
      finance.repaidLoan
        ? `Has repaid a loan, but the sustainability score is ${score}/100. Green asset loans need ${GREEN_THRESHOLD}+.`
        : "Has an account but no repayment record yet: a small seasonal loan builds one."
    );
  } else {
    step = "green_asset";
    reasons.push(`Has an account, a repayment record and a sustainability score of ${score}/100.`);
  }

  if (finance.foodOnCredit) {
    reasons.push("Buys food on credit: size any loan cautiously and pair it with savings, to avoid over-borrowing.");
  }
  const greenTerms = score >= GREEN_THRESHOLD;
  return { step, stepIndex: LADDER.findIndex((l) => l.id === step), score, greenTerms, reasons };
};

export const MODEL_META = {
  source: CREDIT_MODEL.source,
  generatedAt: CREDIT_MODEL.generated_at,
  targets: CREDIT_MODEL.targets,
};
