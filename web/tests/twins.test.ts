import { describe, expect, it } from "vitest";
import { twins } from "../src/twins";

describe("twins", () => {
  it("finds the closest places and skips the place itself", () => {
    const m = new Map([
      ["a", { density: 100, age: 40 }], ["b", { density: 110, age: 41 }], ["c", { density: 5, age: 60 }], ["d", { density: 1000, age: 35 }],
    ] as [string, Record<string, number>][]);
    expect(twins(m as never, "a", 2, ["density", "age"])).toEqual(["b", "d"]);
  });
});
