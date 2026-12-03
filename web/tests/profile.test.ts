import { describe, expect, it } from "vitest";
import { anchorAt } from "../src/legend";
import { groupLenses, profileRows } from "../src/profile";
import type { Lens } from "../src/types";

const mk = (id: string, group: Lens["group"], national: number | null = 50): Lens => ({
  id, group, unit: "pct", scale: "linear", decimals: 1, level: "sec", year: 2024, sources: [],
  national, domain: { mun: [0, 200], city: [0, 50], dis: [0, 50] }, coverage: { mun: 1, city: 1, dis: 1 },
});

describe("groupLenses", () => {
  it("orders groups canonically, keeps lens order inside a group, drops empty groups", () => {
    const lenses = [mk("wage", "economy"), mk("dens", "people"), mk("pay2", "economy"), mk("age", "people")];
    const g = groupLenses(lenses);
    expect(g.map((x) => x.group)).toEqual(["people", "economy"]);
    expect(g[0].lenses.map((l) => l.id)).toEqual(["dens", "age"]);
    expect(g[1].lenses.map((l) => l.id)).toEqual(["wage", "pay2"]);
  });
});

describe("group order", () => {
  it("orders groups: people, households, housing, farming, economy, land, history", () => {
    const g = groupLenses([mk("y1948", "history"), mk("empty", "housing"), mk("farm", "farming"), mk("pay", "economy"), mk("hh", "households"), mk("alt", "land")]);
    expect(g.map((x) => x.group)).toEqual(["households", "housing", "farming", "economy", "land", "history"]);
  });
});

describe("profileRows", () => {
  const lenses = [mk("a", "people"), mk("b", "people", null)];

  it("places the dot at the place's value and the tick at Serbia's, on the layer's domain", () => {
    const rows = profileRows(lenses, { a: 25, b: 10 }, "mun");
    expect(rows[0].value).toBe(25);
    expect(rows[0].dot).toBeCloseTo(0.125);
    expect(rows[0].tick).toBeCloseTo(0.25);
    expect(profileRows(lenses, { a: 25 }, "city")[0].dot).toBeCloseTo(0.5);
  });

  it("keeps missing values missing: no dot, no tick", () => {
    const rows = profileRows(lenses, { a: null, b: 10 }, "mun");
    expect(rows[0].value).toBeNull();
    expect(rows[0].dot).toBeNull();
    expect(rows[1].tick).toBeNull();
  });

  it("Serbia view uses the national value and draws no dot", () => {
    const rows = profileRows(lenses, null, "mun");
    expect(rows[0].value).toBe(50);
    expect(rows[0].dot).toBeNull();
    expect(rows[1].value).toBeNull();
  });
});

describe("legend label anchoring", () => {
  it("keeps labels inside the strip", () => {
    expect(anchorAt(160, 10)).toBe("middle");
    expect(anchorAt(10, 10)).toBe("start");
    expect(anchorAt(254, 26)).toBe("end"); // "Kragujevac 211 people/km²" near the right edge
    expect(anchorAt(300, 4)).toBe("middle");
  });
});

describe("profile rows before a lens group loads", () => {
  it("marks values not loaded yet as pending, and loaded nulls as missing", () => {
    const rows = profileRows([mk("a", "people"), mk("b", "land")], { a: null }, "mun");
    expect(rows.map((r) => r.pending)).toEqual([false, true]);
    expect(profileRows([mk("a", "people")], null, "mun")[0].pending).toBe(false);  // Serbia: national values are always there
  });
});
