import { describe, expect, it } from "vitest";
import { circleRing, coverageOf, summarizeArea } from "./areaInsights";
import { ringAreaKm2 } from "./districtLookup";

// Two side-by-side 1°×1° test districts near the equator.
const sq = (x0) => [[x0, 0], [x0 + 1, 0], [x0 + 1, 1], [x0, 1], [x0, 0]];
const collection = {
  features: [
    { properties: { District: "West", Region: "R" }, geometry: { type: "Polygon", coordinates: [sq(0)] } },
    { properties: { District: "East", Region: "R" }, geometry: { type: "Polygon", coordinates: [sq(1)] } },
  ],
};
const areaOf = (name) => ringAreaKm2(sq(name === "West" ? 0 : 1));

describe("coverageOf", () => {
  it("splits a shape straddling two districts by area", () => {
    // Covers the eastern half of West and the western half of East.
    const ring = [[0.5, 0], [1.5, 0], [1.5, 1], [0.5, 1], [0.5, 0]];
    const { districts } = coverageOf(ring, { collection, areaOf, samples: 2000 });
    const share = Object.fromEntries(districts.map((d) => [d.name, d.share]));
    expect(share.West).toBeCloseTo(0.5, 1);
    expect(share.East).toBeCloseTo(0.5, 1);
  });

  it("finds nothing outside every district", () => {
    expect(coverageOf(sq(10), { collection, areaOf }).districts).toEqual([]);
  });
});

describe("summarizeArea", () => {
  it("scales district totals by the share covered and weights rates by people", () => {
    const coverage = { areaKm2: 100, districts: [{ name: "West", share: 0.5 }, { name: "East", share: 0.25 }] };
    const s = summarizeArea(coverage, {
      West: { population: 1000, farmers: 200, reachable_unbanked_farmers: 80, formal_account_pct: 40, phone_ownership_pct: 90 },
      East: { population: 2000, farmers: 400, reachable_unbanked_farmers: 100, formal_account_pct: 20, phone_ownership_pct: 70 },
    });
    expect(s.population).toBe(1000);
    expect(s.farmers).toBe(200);
    expect(s.reachableUnbanked).toBe(65);
    expect(s.formalAccountPct).toBeCloseTo(30); // 500 people at 40% + 500 at 20%
    expect(s.density).toBe(10);
  });
});

describe("circleRing", () => {
  it("draws a circle with roughly πr² area", () => {
    expect(ringAreaKm2(circleRing([-1, 7], 10))).toBeCloseTo(Math.PI * 100, -1);
  });
});
