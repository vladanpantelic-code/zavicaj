import type { Place, PlaceRow } from "./types";

/** Lower case, no diacritics (š -> s, đ -> d), letters and digits only: "Požarevac" -> "pozarevac". */
export function normalize(s: string): string {
  return s.replace(/[đĐ]/g, "d").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const row = ([code, name, region, lon, lat, minx, miny, maxx, maxy, pop]: PlaceRow) =>
  ({ code, name, region, lon, lat, bbox: [minx, miny, maxx, maxy] as [number, number, number, number], pop });

/** Municipalities, found by name. */
export function makePlaces(rows: PlaceRow[]): Place[] {
  return rows.map((r) => ({ ...row(r), keys: [normalize(r[1])] }));
}

/** Settlements, found by name or by "municipality name" ("cacak preljina"). */
export function makeSettlements(rows: PlaceRow[], munName: (code: string) => string = () => ""): Place[] {
  return rows.map((r) => {
    const n = normalize(r[1]);
    return { ...row(r), parent: r[2], keys: [n, `${normalize(munName(r[2]))} ${n}`] };
  });
}

function score(p: Place, q: string): number {
  let best = 3;
  for (const k of p.keys) {
    if (k.startsWith(q)) return 0;
    best = Math.min(best, k.includes(" " + q) ? 1 : k.includes(q) ? 2 : 3);
  }
  return best;
}

/** Name starts first, then word starts, then anywhere; ties go to the bigger place. */
export function searchPlaces(query: string, places: Place[], limit = 8): Place[] {
  const q = normalize(query);
  if (!q) return [];
  return places.map((p) => ({ p, s: score(p, q) })).filter((x) => x.s < 3)
    .sort((x, y) => x.s - y.s || (y.p.pop ?? 0) - (x.p.pop ?? 0) || x.p.name.localeCompare(y.p.name))
    .slice(0, limit).map((x) => x.p);
}
