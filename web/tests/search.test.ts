import { describe, expect, it } from "vitest";
import { makePlaces, makeSettlements, normalize, searchPlaces } from "../src/search";
import type { PlaceRow } from "../src/types";

const row = (code: string, name: string, region: string, pop: number): PlaceRow => [code, name, region, 0, 0, 0, 0, 0, 0, pop];
const muns = makePlaces([
  row("70947", "Čačak", "RS21", 106453), row("80217", "Novi Sad", "RS12", 368967), row("70386", "Požarevac", "RS22", 71541),
  row("70033", "Aranđelovac", "RS21", 41297), row("80438", "Novi Bečej", "RS12", 21143),
]);
const sets = makeSettlements([row("70947731234", "Preljina", "70947", 1850), row("80217800001", "Novi Sad", "80217", 260000)],
  (c) => muns.find((m) => m.code === c)?.name ?? "");

describe("normalize", () => {
  it("drops diacritics, case and punctuation; đ becomes d", () => {
    expect(normalize("  Čačak ")).toBe("cacak");
    expect(normalize("Aranđelovac")).toBe("arandelovac");
    expect(normalize("Požarevac")).toBe("pozarevac");
  });
});

describe("searchPlaces", () => {
  const all = [...muns, ...sets];
  it("finds names typed without diacritics", () => {
    expect(searchPlaces("cacak", all)[0].code).toBe("70947");
    expect(searchPlaces("arandj", all)).toEqual([]);
    expect(searchPlaces("arand", all)[0].code).toBe("70033");
  });
  it("puts the bigger place first among equal matches", () => {
    expect(searchPlaces("novi", all).map((p) => p.code).slice(0, 2)).toEqual(["80217", "80217800001"]);
  });
  it("finds a settlement by its municipality and name", () => {
    expect(searchPlaces("cacak prelj", all)[0].code).toBe("70947731234");
    expect(searchPlaces("prelj", all)[0].parent).toBe("70947");
  });
  it("returns nothing for an empty query", () => expect(searchPlaces("  ", all)).toEqual([]));
});
