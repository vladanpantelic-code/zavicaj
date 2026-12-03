import type { Lens, Meta, Place, PlaceRow, PlacesFile, Props } from "./types";

/** Everything the panels read. Settlements and 1 km cells arrive when first needed. */
export interface Ctx {
  meta: Meta;
  lenses: Map<string, Lens>;
  placeByCode: Map<string, Place>;
  placesFile: PlacesFile;
  muns: LayerData | null;
  cities: LayerData | null;
  districts: LayerData | null;
  /** every settlement by its 11-digit key, from places.json */
  districtRows: Map<string, PlaceRow>;
  /** municipalities and settlements, for the search box */
  searchable: Place[];
}

export type Value = number | null;

/** A loaded layer: properties by key, and per indicator its values (feature order) and sorted high to low. */
export interface LayerData {
  props: Map<string, Props>;
  sorted: Map<string, number[]>;
  values: Map<string, Value[]>;
}

export const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function buildLayerData(features: { properties: Props }[], lenses: Lens[], key: "c" | "h"): LayerData {
  const props = new Map(features.map((f) => [String(f.properties[key]), f.properties]));
  const values = new Map<string, Value[]>();
  const sorted = new Map<string, number[]>();
  for (const l of lenses) {
    const v = features.map((f) => (typeof f.properties[l.id] === "number" ? (f.properties[l.id] as number) : null));
    values.set(l.id, v);
    sorted.set(l.id, v.filter((x): x is number => x !== null).sort((a, b) => b - a));
  }
  return { props, sorted, values };
}

/** Rank from the top, 1-based: one more than the number of larger values. */
export function rankOf(v: number, sortedDesc: number[]): number {
  let lo = 0;
  let hi = sortedDesc.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sortedDesc[mid] > v) lo = mid + 1;
    else hi = mid;
  }
  return lo + 1;
}

export function districtName(ctx: Ctx, code: string): string {
  return ctx.districtRows.get(code)?.[1] ?? code;
}

/** "RZS · 2022": who publishes an indicator's data, and its year. */
export function sourceLabel(ctx: Ctx, lens: Lens): string {
  const pubs = [...new Set(lens.sources.map((id) => ctx.meta.sources.find((s) => s.id === id)?.publisher).filter(Boolean))];
  return `${pubs.join(", ") || "RZS"} · ${lens.year}`;
}

/** A municipality's region ("Region Vojvodine"). */
export function regionOf(ctx: Ctx, regionCode: string): string {
  return ctx.placesFile.regions[regionCode] ?? "";
}
