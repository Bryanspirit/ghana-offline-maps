import { describe, expect, it } from "vitest";
import { channelFor, entryProductFor, planNarrative, planToCsv, summarizeImpact, summarizePipeline, summarizePlan } from "./lendingPlan";

const a = {
  name: "Asunafo South", region: "Ahafo", opportunity_pct: 85.4, farmers: 22000, reachable_unbanked_farmers: 10000,
  farmer_formal_account_pct: 44, formal_account_pct: 39, phone_ownership_pct: 88, farmer_digital_info_pct: 20,
};
const b = {
  name: "Karaga", region: "Northern", opportunity_pct: 50, farmers: 18000, reachable_unbanked_farmers: 7000,
  farmer_formal_account_pct: 30, formal_account_pct: 24, phone_ownership_pct: 62, farmer_digital_info_pct: 12,
};

describe("lending plan", () => {
  it("totals farmers and weights rates by farmers", () => {
    const s = summarizePlan([a, b]);
    expect(s.farmers).toBe(40000);
    expect(s.reachableUnbanked).toBe(17000);
    expect(s.farmerFormalAccountPct).toBeCloseTo((44 * 22000 + 30 * 18000) / 40000);
    expect(s.regions).toEqual(["Ahafo", "Northern"]);
  });

  it("picks channels by phone ownership and products by banking level", () => {
    expect(channelFor(a)).toBe("Mobile money app & USSD");
    expect(channelFor(b)).toBe("Agent-assisted field officers");
    expect(entryProductFor(a)).toBe("Input credit, then green asset pilot");
    expect(entryProductFor(b)).toBe("Digital savings + crop payments");
  });

  it("exports a CSV with a header row and quotes fields containing commas", () => {
    const csv = planToCsv([{ ...a, name: "Ho, West" }]).split("\n");
    expect(csv[0]).toMatch(/^District,Region/);
    expect(csv[1]).toMatch(/^"Ho, West",Ahafo/);
  });

  it("handles an empty shortlist", () => {
    expect(summarizePlan([]).farmerFormalAccountPct).toBeNull();
  });
});

describe("farmer pipeline and narrative", () => {
  const farmers = [
    { step: "connect", greenTerms: false, foodOnCredit: true },
    { step: "green_asset", greenTerms: true, foodOnCredit: false },
  ];

  it("counts farmers by ladder step", () => {
    const p = summarizePipeline(farmers);
    expect(p.byStep).toEqual({ connect: 1, save: 0, input_credit: 0, green_asset: 1 });
    expect(p.greenTerms).toBe(1);
    expect(p.cautions).toBe(1);
  });

  it("writes a narrative naming districts, totals and the pipeline", () => {
    const text = planNarrative([a, b], farmers);
    expect(text).toContain("2 districts");
    expect(text).toContain("17,000");
    expect(text).toContain("Asunafo South (10,000)");
    expect(text).toContain("2 farmers");
    expect(text).toContain("cash-flow stress");
  });

  it("is empty with no districts", () => {
    expect(planNarrative([], [])).toBe("");
  });
});

describe("portfolio impact", () => {
  it("sums recorded practices and counts farmers saved without them", () => {
    const farmers = [
      { practices: ["storage"], hectares: 2 },
      { practices: ["efficient_water", "improved_seed"], hectares: 1 },
      { step: "save" }, // saved before practices were recorded
    ];
    const i = summarizeImpact(farmers);
    expect(i.farmers).toBe(2);
    expect(i.unrecorded).toBe(1);
    expect(i.hectares).toBe(3);
    expect(i.grainLossAvoidedT).toBeGreaterThan(0);
    expect(i.waterSavedL).toBeGreaterThan(0);
    expect(i.sources.map((s) => s.id).sort()).toEqual(["efficient_water", "improved_seed", "storage"]);
  });
});

describe("summarizeImpact(farmers, avgHarvestTonnes)", () => {
  const farmers = [{ practices: ["storage", "improved_seed"], hectares: 2 }];

  it("uses Ghana's average yield × hectares when no harvest is given", () => {
    const i = summarizeImpact(farmers);
    expect(i.harvestBasis).toBe("yield");
    expect(i.extraHarvestT).toBeCloseTo(2.77 * 2 * 0.12, 5);
  });

  it("scales harvest-based effects to avgHarvestTonnes but keeps water per hectare", () => {
    const base = summarizeImpact([{ practices: ["storage", "efficient_water"], hectares: 2 }], 3);
    const doubled = summarizeImpact([{ practices: ["storage", "efficient_water"], hectares: 2 }], 6);
    expect(base.harvestBasis).toBe("average");
    expect(doubled.grainLossAvoidedT).toBeCloseTo(base.grainLossAvoidedT * 2, 6);
    expect(doubled.waterSavedL).toBe(base.waterSavedL);
  });

  it("prefers a farmer's own recorded harvest over the average", () => {
    const i = summarizeImpact([{ practices: ["storage"], hectares: 1, harvestTonnes: 5 }], 1);
    expect(i.harvestBasis).toBe("recorded");
    expect(i.grainLossAvoidedT).toBeCloseTo(5 * 0.1 * (1 - 1.2 / 4.2), 6);
  });
});
