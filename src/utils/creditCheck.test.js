import { describe, expect, it } from "vitest";
import { explain, recommend, scoreTarget, sustainabilityScore, toFeatures, PRACTICES, practiceImpact } from "./creditCheck";

const base = { female: false, urban: false, hasPhone: true, farmer: true, educ: 1, ageBin: "35-44" };
const noPractices = Object.fromEntries(PRACTICES.map((p) => [p.id, false]));
const allPractices = Object.fromEntries(PRACTICES.map((p) => [p.id, true]));
const finance = { mobileMoney: false, bankAccount: false, repaidLoan: false, foodOnCredit: false };

describe("model scoring", () => {
  it("matches scikit-learn for a known profile (parity checked in 01_credit_check.ipynb)", () => {
    // Profile from the Python parity check: female, rural, phone, farmer, 35-44, secondary.
    const x = toFeatures({ female: true, urban: false, hasPhone: true, farmer: true, ageBin: "35-44", educ: 2 });
    expect(scoreTarget("account_fin", x)).toBeCloseTo(0.5152, 3);
  });

  it("owning a phone raises the likelihood of a formal account", () => {
    const withPhone = scoreTarget("account_fin", toFeatures(base));
    const without = scoreTarget("account_fin", toFeatures({ ...base, hasPhone: false }));
    expect(withPhone).toBeGreaterThan(without);
  });

  it("explanations name the profile's own attributes", () => {
    const labels = explain("account_fin", toFeatures({ ...base, hasPhone: false })).map((e) => e.label);
    expect(labels).toContain("Has no mobile phone");
  });
});

describe("product ladder", () => {
  it("starts with connecting when there is no phone and no account", () => {
    expect(recommend({ hasPhone: false, finance, practices: noPractices }).step).toBe("connect");
  });

  it("recommends savings when there is a phone but no account", () => {
    expect(recommend({ hasPhone: true, finance, practices: noPractices }).step).toBe("save");
  });

  it("holds back the green asset loan until practices reach the threshold", () => {
    const f = { ...finance, mobileMoney: true, repaidLoan: true };
    expect(recommend({ hasPhone: true, finance: f, practices: noPractices }).step).toBe("input_credit");
    expect(recommend({ hasPhone: true, finance: f, practices: allPractices }).step).toBe("green_asset");
  });

  it("sustainability points sum to 100 when every practice is used", () => {
    expect(sustainabilityScore(allPractices)).toBe(100);
  });

  it("flags food bought on credit as a caution", () => {
    const r = recommend({ hasPhone: true, finance: { ...finance, foodOnCredit: true }, practices: noPractices });
    expect(r.reasons.some((s) => s.includes("food on credit"))).toBe(true);
  });
});

describe("practice impact (sourced effects from 04_lending_planner.ipynb)", () => {
  it("every practice carries a source and a per-hectare effect", () => {
    PRACTICES.forEach((p) => {
      expect(p.url).toMatch(/^https?:\/\//);
      expect(Object.keys(p.per_ha)).toHaveLength(1);
    });
  });

  it("scales linearly with hectares and ignores unchosen practices", () => {
    const one = practiceImpact(["storage"], 1);
    const two = practiceImpact(["storage"], 2);
    expect(one.grainLossAvoidedT).toBeGreaterThan(0);
    expect(two.grainLossAvoidedT).toBeCloseTo(one.grainLossAvoidedT * 2);
    expect(one.waterSavedL).toBe(0);
    expect(practiceImpact([], 5)).toEqual({ grainLossAvoidedT: 0, waterSavedL: 0, extraHarvestT: 0 });
  });

  it("treats a missing or invalid farm size as zero", () => {
    expect(practiceImpact(["efficient_water"], "").waterSavedL).toBe(0);
  });
});
