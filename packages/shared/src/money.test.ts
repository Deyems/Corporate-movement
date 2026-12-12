import { describe, expect, it } from "vitest";
import { applyBasisPoints, assertKobo, formatKobo, nairaToKobo, splitFare, sumKobo } from "./money.js";

describe("nairaToKobo", () => {
  it.each([
    ["3000", 300_000],
    ["3,000", 300_000],
    ["₦3,000.50", 300_050],
    ["NGN 1,250.75", 125_075],
    ["0.5", 50],
    ["0.05", 5],
    ["-200", -20_000],
    ["1,000,000", 100_000_000],
  ])("%s → %i kobo", (input, expected) => {
    expect(nairaToKobo(input)).toBe(expected);
  });

  it("parses amounts that float arithmetic gets wrong", () => {
    // 0.1 + 0.2 style traps: 1.15 * 100 === 114.99999999999999 in floats.
    expect(nairaToKobo("1.15")).toBe(115);
    expect(nairaToKobo("4.35")).toBe(435);
  });

  it.each(["", "abc", "3.005", "1,00", "3,000.", "₦", "1e5"])("rejects %j", (input) => {
    expect(() => nairaToKobo(input)).toThrow(RangeError);
  });

  it("never returns negative zero", () => {
    expect(Object.is(nairaToKobo("-0"), 0)).toBe(true);
  });
});

describe("formatKobo", () => {
  it.each([
    [300_000, "₦3,000.00"],
    [300_050, "₦3,000.50"],
    [5, "₦0.05"],
    [0, "₦0.00"],
    [-27_000, "-₦270.00"],
    [123_456_789_00, "₦123,456,789.00"],
  ])("%i → %s", (kobo, expected) => {
    expect(formatKobo(kobo)).toBe(expected);
  });

  it("hides .00 when asked", () => {
    expect(formatKobo(300_000, { decimals: "whenNeeded" })).toBe("₦3,000");
    expect(formatKobo(300_050, { decimals: "whenNeeded" })).toBe("₦3,000.50");
    expect(formatKobo(300_000, { symbol: false })).toBe("3,000.00");
  });

  it("is exact at the edge of the safe integer range", () => {
    expect(formatKobo(Number.MAX_SAFE_INTEGER)).toBe("₦90,071,992,547,409.91");
  });

  it("round-trips with nairaToKobo", () => {
    for (const kobo of [0, 1, 99, 100, 101, 300_000, 987_654_321]) {
      expect(nairaToKobo(formatKobo(kobo))).toBe(kobo);
    }
  });

  it("refuses floats", () => {
    expect(() => formatKobo(3000.5)).toThrow(TypeError);
  });
});

describe("arithmetic", () => {
  it("assertKobo rejects floats, NaN and unsafe integers", () => {
    for (const bad of [1.5, Number.NaN, Infinity, 2 ** 53, "100"]) {
      expect(() => assertKobo(bad)).toThrow(TypeError);
    }
  });

  it("sumKobo adds integers and refuses floats", () => {
    expect(sumKobo(300_000, -30_000, -270_000)).toBe(0);
    expect(() => sumKobo(1, 0.1)).toThrow(TypeError);
  });

  it("applyBasisPoints rounds half away from zero", () => {
    expect(applyBasisPoints(300_000, 1_000)).toBe(30_000); // 10% of ₦3,000
    expect(applyBasisPoints(5, 1_000)).toBe(1); // 0.5 kobo → 1
    expect(applyBasisPoints(4, 1_000)).toBe(0); // 0.4 kobo → 0
    expect(applyBasisPoints(-5, 1_000)).toBe(-1);
    expect(() => applyBasisPoints(100, 10_001)).toThrow(RangeError);
    expect(() => applyBasisPoints(100, 2.5)).toThrow(RangeError);
  });

  it("splitFare always sums to the fare", () => {
    for (const fare of [1, 3, 99, 300_000, 333_333]) {
      for (const bps of [0, 1, 999, 1_000, 3_333, 10_000]) {
        const { platform, driver } = splitFare(fare, bps);
        expect(platform + driver).toBe(fare);
        expect(Number.isInteger(platform) && Number.isInteger(driver)).toBe(true);
      }
    }
    expect(splitFare(300_000, 1_000)).toEqual({ platform: 30_000, driver: 270_000 });
  });
});
