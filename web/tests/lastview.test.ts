import { describe, expect, it } from "vitest";
import { loadSavedView, parseSavedView, saveView } from "../src/lastview";

describe("last view", () => {
  it("round-trips position and place through storage", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveView({ lng: 20.457123456, lat: 44.817123456, zoom: 11.2345, place: "70947731234" }, storage);
    expect(loadSavedView(storage)).toEqual({ lng: 20.45712, lat: 44.81712, zoom: 11.23, place: "70947731234" });
  });

  it("ignores anything malformed or far from Serbia", () => {
    expect(parseSavedView(null)).toBeNull();
    expect(parseSavedView("not json")).toBeNull();
    expect(parseSavedView(JSON.stringify({ lng: 20.4, lat: 44.8 }))).toBeNull(); // no zoom
    expect(parseSavedView(JSON.stringify({ lng: 139.7, lat: 35.7, zoom: 9 }))).toBeNull(); // Tokyo
    expect(parseSavedView(JSON.stringify({ lng: 20.4, lat: 44.8, zoom: 40 }))).toBeNull();
  });

  it("keeps a valid position but drops an unknown place id", () => {
    expect(parseSavedView(JSON.stringify({ lng: 20.4, lat: 44.8, zoom: 9, place: "<script>" }))).toEqual({ lng: 20.4, lat: 44.8, zoom: 9 });
    expect(parseSavedView(JSON.stringify({ lng: 20.4, lat: 44.8, zoom: 9, place: "70947" }))?.place).toBe("70947");
  });

  it("never throws when storage is unavailable", () => {
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
    expect(loadSavedView(broken)).toBeNull();
    expect(() => saveView({ lng: 20, lat: 44, zoom: 6 }, broken)).not.toThrow();
  });
});
