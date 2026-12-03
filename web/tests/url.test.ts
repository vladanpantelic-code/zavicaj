import { describe, expect, it } from "vitest";
import { readState, writeState } from "../src/url";

describe("URL state", () => {
  it("round-trips every field", () => {
    const s = { lang: "en", lens: "peak", place: "70947", view: "lights", cyr: true } as const;
    expect(readState("?" + writeState(s))).toEqual(s);
  });
  it("ignores unknown or invalid values", () => {
    expect(readState("?lang=fr&view=3d&lens=density&x=1")).toEqual({ lens: "density" });
  });
  it("accepts municipalities, settlements and 1 km cells as places", () => {
    expect(readState("?place=70947").place).toBe("70947");
    expect(readState("?place=70947731234").place).toBe("70947731234");
    expect(readState("?place=CRS3035RES1000mN2205000E5280000").place).toBe("CRS3035RES1000mN2205000E5280000");
    expect(readState("?place=<script>").place).toBeUndefined();
  });
  it("omits empty fields", () => expect(writeState({ lens: "age" })).toBe("lens=age"));
});
