import { describe, expect, it } from "vitest";
import { formatNumber, formatValue } from "../src/format";
import type { Lens } from "../src/types";

const lens = (over: Partial<Lens>): Lens => ({
  id: "x", group: "people", unit: "pct", scale: "linear", decimals: 1, level: "sec", year: 2022, sources: [],
  national: 0, domain: { mun: [0, 1], city: [0, 1], dis: [0, 1] }, coverage: { mun: 1, city: 1, dis: 1 }, ...over,
});

describe("formatNumber", () => {
  it("uses Serbian separators", () => {
    expect(formatNumber(1234.5, 1, "sr")).toMatch(/^1\.?234,5$/);
    expect(formatNumber(12345.6, 0, "sr")).toBe("12.346");
  });
  it("uses English separators", () => expect(formatNumber(1234.5, 1, "en")).toBe("1,234.5"));
});

describe("formatValue", () => {
  it("adds units per language", () => {
    expect(formatValue(19033.4, lens({ unit: "per_km2", decimals: 0, scale: "log" }), "sr")).toBe("19.033 st./km²");
    expect(formatValue(105306, lens({ unit: "rsd", decimals: 0 }), "en")).toBe("RSD 105,306");
    expect(formatValue(105306, lens({ unit: "rsd", decimals: 0 }), "sr")).toBe("105.306 din.");
    expect(formatValue(17.5, lens({ unit: "pct" }), "sr")).toBe("17,5%");
    expect(formatValue(17.5, lens({ unit: "pct" }), "en")).toBe("17.5%");
  });
  it("signs diverging lenses", () => {
    expect(formatValue(50.38, lens({ scale: "diverging" }), "sr")).toBe("+50,4%");
    expect(formatValue(-15.02, lens({ scale: "diverging" }), "en")).toBe("−15.0%");
  });
  it("shows missing as no data, never 0", () => {
    expect(formatValue(null, lens({}), "sr")).toBe("nema podataka");
    expect(formatValue(undefined, lens({}), "en")).toBe("no data");
  });
});
