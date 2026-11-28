import { describe, expect, it } from "vitest";
import { channelFor, entryProductFor, planNarrative, planToCsv, summarizePipeline, summarizePlan } from "./lendingPlan";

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
