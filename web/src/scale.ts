import type { Domain, Lens } from "./types";

/** Sequential ramp, light to dark ("Danube teal"). */
export const SEQ = ["#d8f0ec", "#a6dcd3", "#6fc2b6", "#3aa396", "#1f8174", "#136055", "#0a3f38"];
/** Diverging: red (loss), neutral, teal (gain); three steps each way. */
export const DIV = ["#9c2626", "#e34948", "#f4a9a7", "#f0efec", "#a6dcd3", "#3aa396", "#136055"];
export const NODATA = "#e1e0d9";

export const ramp = (lens: Lens) => (lens.scale === "diverging" ? DIV : SEQ);

const fwd = (lens: Lens, v: number) => (lens.scale === "log" ? Math.log(v) : v);
const inv = (lens: Lens, x: number) => (lens.scale === "log" ? Math.exp(x) : x);

/** The domain in scale space (logs for a log scale). */
function span(lens: Lens, [lo, hi]: Domain): [number, number] {
  return [fwd(lens, lens.scale === "log" ? Math.max(lo, 1e-9) : lo), fwd(lens, hi)];
}

/** Where a value sits on the colour scale, 0..1 (clamped); null when missing. */
export function scaleT(v: number | string | null | undefined, lens: Lens, domain: Domain): number | null {
  if (typeof v !== "number" || Number.isNaN(v)) return null;
  if (lens.scale === "log" && v <= 0) return 0;
  const [a, b] = span(lens, domain);
  return Math.min(1, Math.max(0, (fwd(lens, v) - a) / (b - a)));
}

function blend(c1: string, c2: string, f: number): string {
  const ch = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(ch(c1, i) + (ch(c2, i) - ch(c1, i)) * f).toString(16).padStart(2, "0")).join("");
}

export function colorAt(t: number, stops: string[]): string {
  const x = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return blend(stops[i], stops[i + 1], x - i);
}

export function colorFor(v: number | null | undefined, lens: Lens, domain: Domain): string {
  const t = scaleT(v, lens, domain);
  return t === null ? NODATA : colorAt(t, ramp(lens));
}

/** A place's colour for an indicator, from its feature properties. */
export function valueColor(props: Record<string, unknown> | null, lens: Lens, domain: Domain): string {
  const v = props?.[lens.id];
  return colorFor(typeof v === "number" ? v : null, lens, domain);
}

/** MapLibre fill-color: grey where missing, else the ramp across the domain. */
export function fillColorExpression(lens: Lens, domain: Domain): unknown[] {
  const stops = ramp(lens);
  const [a, b] = span(lens, domain);
  const v = ["to-number", ["get", lens.id]];
  const input = lens.scale === "log" ? ["ln", ["max", v, inv(lens, a)]] : v;
  return ["case", ["==", ["get", lens.id], null], NODATA,
    ["interpolate", ["linear"], input, ...stops.flatMap((c, i) => [a + ((b - a) * i) / (stops.length - 1), c])]];
}

/** Cross-fade colour expressions across zoom stops: [[zoom, expression], …], zooms ascending. */
export function zoomStops(pairs: [number, unknown[]][]): unknown[] {
  return ["interpolate", ["linear"], ["zoom"], ...pairs.flat()];
}

/** How many values fall in each of `bins` equal steps of the (clamped) scale. */
export function histogram(values: Iterable<number | null | undefined>, lens: Lens, domain: Domain, bins = 24): number[] {
  const counts = new Array<number>(bins).fill(0);
  for (const v of values) {
    const t = scaleT(v, lens, domain);
    if (t !== null) counts[Math.min(bins - 1, Math.floor(t * bins))]++;
  }
  return counts;
}

/** The value range of bin i; the end bins are open-ended so clamped extremes fall in them. */
export function binRange(i: number, bins: number, lens: Lens, domain: Domain): [number, number] {
  const [a, b] = span(lens, domain);
  return [i === 0 ? -Infinity : inv(lens, a + ((b - a) * i) / bins), i === bins - 1 ? Infinity : inv(lens, a + ((b - a) * (i + 1)) / bins)];
}
