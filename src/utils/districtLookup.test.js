import { describe, expect, it } from "vitest";
import { findDistrictAt, findDistrictByName, pointInPolygon } from "./districtLookup";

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
