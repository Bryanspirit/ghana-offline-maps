import { describe, it, expect } from "vitest";
import { ordinal, fmtInt } from "./populationPressure";

describe("ordinal", () => {
  it("uses st/nd/rd/th correctly", () => {
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(2)).toBe("2nd");
    expect(ordinal(3)).toBe("3rd");
    expect(ordinal(4)).toBe("4th");
    expect(ordinal(21)).toBe("21st");
    expect(ordinal(22)).toBe("22nd");
  });

  it("special-cases the 11th/12th/13th teens", () => {
    expect(ordinal(11)).toBe("11th");
    expect(ordinal(12)).toBe("12th");
    expect(ordinal(13)).toBe("13th");
    expect(ordinal(111)).toBe("111th");
  });

  it("rounds non-integer percentiles before formatting", () => {
    expect(ordinal(1.6)).toBe("2nd");
    expect(ordinal(0.4)).toBe("0th");
  });
});

describe("fmtInt", () => {
  it("adds thousands separators", () => {
    expect(fmtInt(1000)).toBe("1,000");
    expect(fmtInt(308697)).toBe("308,697");
  });

  it("handles numeric strings from Postgres NUMERIC columns", () => {
    expect(fmtInt("66808")).toBe("66,808");
  });
});
