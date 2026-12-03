import { describe, expect, it } from "vitest";
import { toCyrillic } from "../src/translit";

describe("toCyrillic", () => {
  it("maps digraphs to single letters", () => {
    expect(toCyrillic("Ljubovija, Njegoševa, Džep")).toBe("Љубовија, Његошева, Џеп");
    expect(toCyrillic("Zavičaj: Srbija, selo po selo")).toBe("Завичај: Србија, село по село");
  });
  it("keeps names, addresses and numbers", () => {
    expect(toCyrillic("Hexpaña i Copernicus, 1.064 st./km²")).toBe("Hexpaña и Copernicus, 1.064 ст./км²");
    expect(toCyrillic("vidi https://stat.gov.rs/x")).toBe("види https://stat.gov.rs/x");
    expect(toCyrillic("Mali Iđoš")).toBe("Мали Иђош");
  });
});
