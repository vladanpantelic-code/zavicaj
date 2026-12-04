import { describe, expect, it } from "vitest";
import { ABOUT } from "../src/about-text";
import { detectLang, STRINGS, t } from "../src/i18n";
import { GROUP_ORDER } from "../src/profile";

describe("string tables", () => {
  it("SR and EN define exactly the same keys, none empty", () => {
    expect(Object.keys(STRINGS.en).sort()).toEqual(Object.keys(STRINGS.sr).sort());
    for (const lang of ["sr", "en"] as const) {
      for (const [k, v] of Object.entries(STRINGS[lang])) expect(v.trim(), `${lang}.${k}`).not.toBe("");
    }
  });

  it("About page text is complete in both languages", () => {
    expect(Object.keys(ABOUT.en).sort()).toEqual(Object.keys(ABOUT.sr).sort());
    for (const lang of ["sr", "en"] as const) {
      for (const [k, v] of Object.entries(ABOUT[lang])) expect(String(v).trim(), `${lang}.${k}`).not.toBe("");
    }
  });

  it("every Serbian lens id has a label and a description", () => {
    const ids = ["density", "change", "change48", "peak", "age", "over65", "under18", "kids", "young", "working", "oldest", "ageing", "masc", "hhsize", "single", "bighh",
      "empty", "holiday", "farms", "wage", "elevation", "slope", "y1948", "y1991", "y2022"];
    for (const id of ids) for (const lang of ["sr", "en"] as const) {
      expect(t(`lens.${id}.label` as never, lang)).not.toMatch(/^lens\./);
      expect(t(`lens.${id}.desc` as never, lang)).not.toMatch(/^lens\./);
    }
  });

  it("every lens group has a name", () => {
    for (const g of GROUP_ORDER) expect(t(`group.${g}` as never, "sr")).not.toMatch(/^group\./);
  });

  it("interpolates variables", () => {
    expect(t("card.rank", "en", { r: 3, n: "168" })).toBe("Ranked 3 of 168 municipalities");
  });
});

describe("detectLang", () => {
  it("prefers a stored choice", () => expect(detectLang(["en-US"], "sr")).toBe("sr"));
  it("maps Serbian and neighbouring languages to sr", () => {
    for (const l of ["sr-RS", "sr-Latn", "hr", "bs-BA"]) expect(detectLang([l], null)).toBe("sr");
  });
  it("uses English for English browsers", () => expect(detectLang(["en-GB"], null)).toBe("en"));
  it("defaults to Serbian otherwise", () => expect(detectLang(["fr-FR", "de"], null)).toBe("sr"));
});
