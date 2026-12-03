/**
 * The last map position and selected place, remembered in this browser only (localStorage),
 * so the next visit opens where you left off. A shared link always wins over it.
 * Nothing leaves the browser.
 */

export interface SavedView {
  lng: number;
  lat: number;
  zoom: number;
  /** municipality, settlement or 1 km cell id */
  place?: string;
}

const KEY = "zavicaj:last-view";
const PLACE_RE = /^(\d{5}|\d{11}|CRS3035RES1000mN\d+E\d+)$/;

/** Parse and check a stored view; anything malformed or outside Serbia's surroundings is ignored. */
export function parseSavedView(raw: string | null): SavedView | null {
  let v: unknown;
  try {
    v = JSON.parse(raw ?? "null");
  } catch {
    return null;
  }
  if (!v || typeof v !== "object") return null;
  const { lng, lat, zoom, place } = v as Record<string, unknown>;
  const num = (x: unknown, lo: number, hi: number) => typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi;
  if (!num(lng, 16, 26) || !num(lat, 40, 48) || !num(zoom, 3.5, 12.5)) return null;
  const out: SavedView = { lng: lng as number, lat: lat as number, zoom: zoom as number };
  if (typeof place === "string" && PLACE_RE.test(place)) out.place = place;
  return out;
}

export function loadSavedView(storage: Pick<Storage, "getItem"> = localStorage): SavedView | null {
  try {
    return parseSavedView(storage.getItem(KEY));
  } catch {
    return null; // storage disabled (private mode, blocked cookies)
  }
}

export function saveView(v: SavedView, storage: Pick<Storage, "setItem"> = localStorage): void {
  const rounded: SavedView = { lng: +v.lng.toFixed(5), lat: +v.lat.toFixed(5), zoom: +v.zoom.toFixed(2) };
  if (v.place) rounded.place = v.place;
  try {
    storage.setItem(KEY, JSON.stringify(rounded));
  } catch {
    /* storage full or disabled: remembering is a nicety, never an error */
  }
}
