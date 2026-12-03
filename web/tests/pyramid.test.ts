import { describe, expect, it } from "vitest";
import { renderPyramid } from "../src/pyramid";

describe("renderPyramid", () => {
  it("draws one bar per age group for each sex, and nothing for an empty place", () => {
    const el = { innerHTML: "" } as HTMLElement;
    renderPyramid(el, [10, 20, 11, 21], [100, 200, 110, 210], ["0-4", "5-9"], 2022, "Ub", "en");
    expect((el.innerHTML.match(/<rect/g) ?? []).length).toBe(4);
    renderPyramid(el, [0, 0, 0, 0], [1, 1, 1, 1], ["0-4", "5-9"], 2022, "Ub", "en");
    expect(el.innerHTML).toBe("");
  });
});
