import { describe, expect, it } from "vitest";
import DistrictsData from "../geoData/District_272.json";
import { districtAreaKm2, findDistrictAt, findDistrictByName, pointInPolygon } from "./districtLookup";

const square = [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]];
const withHole = [...square, [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]];

describe("pointInPolygon", () => {
  it("detects points inside and outside", () => {
    expect(pointInPolygon([5, 5], square)).toBe(true);
    expect(pointInPolygon([15, 5], square)).toBe(false);
  });

  it("treats points inside a hole as outside", () => {
    expect(pointInPolygon([5, 5], withHole)).toBe(false);
    expect(pointInPolygon([2, 2], withHole)).toBe(true);
  });
});

describe("findDistrictAt", () => {
  it("finds the district for a point in the bundled GeoJSON", () => {
    // Kumasi city centre (Kejetia) — in Ashanti.
    const hit = findDistrictAt([-1.6244, 6.6966]);
    expect(hit?.region).toBe("Ashanti");
  });

  it("looks districts up by name with the GeoJSON's region spelling", () => {
    expect(findDistrictByName("AMA-Ablekuma South")?.region).toBeTruthy();
    expect(findDistrictByName("Not A District")).toBeNull();
  });

  it("returns null offshore", () => {
    expect(findDistrictAt([-1.0, 3.0])).toBeNull();
  });
});

describe("districtAreaKm2", () => {
  it("measures a 1°×1° square at the equator as ~12,392 km²", () => {
    const square = { features: [{ properties: { District: "Sq" }, geometry: { type: "Polygon", coordinates: [[[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5], [0, -0.5]]] } }] };
    expect(districtAreaKm2("Sq", square)).toBeCloseTo(111.32 * 111.32, -1);
  });

  it("sums to Ghana's official land area (238,533 km²) within 2%", () => {
    const total = DistrictsData.features.reduce((sum, f) => sum + districtAreaKm2(f.properties.District), 0);
    expect(Math.abs(total - 238533) / 238533).toBeLessThan(0.02);
  });
});
