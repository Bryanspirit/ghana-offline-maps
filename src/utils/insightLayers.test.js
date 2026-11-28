import { describe, expect, it } from "vitest";
import { INSIGHT_LAYERS, bandIndicator, legendFor } from "./insightLayers";

describe("bandIndicator", () => {
  it("splits values into quartile bands", () => {
    const layer = { valueOf: (r) => r.value, breaks: "quartile" };
    const rows = [1, 2, 3, 4, 5, 6, 7, 8].map((v) => ({ name: `d${v}`, value: v }));
    const { byName, breaks } = bandIndicator(layer, rows);
    expect(breaks).toEqual([2.75, 4.5, 6.25]);
    expect(byName.d1.band).toBe("low");
    expect(byName.d4.band).toBe("moderate");
    expect(byName.d6.band).toBe("elevated");
    expect(byName.d8.band).toBe("high");
  });

  it("uses fixed breaks so shrinking districts are always 'low'", () => {
    const { byName } = bandIndicator(INSIGHT_LAYERS.population_growth, [
      { name: "a", value: -1.2 },
      { name: "b", value: 1.0 },
      { name: "c", value: 2.5 },
      { name: "d", value: 5.0 },
    ]);
    expect(["a", "b", "c", "d"].map((n) => byName[n].band)).toEqual(["low", "moderate", "elevated", "high"]);
  });

  it("drops rows whose value can't be computed", () => {
    const layer = { valueOf: (r) => r.value, breaks: [1, 2, 3] };
    const { byName } = bandIndicator(layer, [{ name: "x", value: null }, { name: "y", value: 2 }]);
    expect(Object.keys(byName)).toEqual(["y"]);
  });
});

describe("legendFor", () => {
  it("prints real value ranges for indicator layers", () => {
    const items = legendFor("population_growth", [0, 2, 3])[0].items.map((i) => i.label);
    expect(items.slice(0, 4)).toEqual(["Shrinking (under 0)", "Slow (0–2)", "Moderate (2–3)", "Fast (3+)"]);
  });

  it("keeps percentile ranges for model layers", () => {
    expect(legendFor("finance_access_v1")[0].items[0].label).toBe("Low (0–25th)");
  });
});
