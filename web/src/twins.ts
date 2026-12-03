import type { Props } from "./types";

/** What "similar" means: shape of the place, not its size. Density is compared on a log scale. */
export const TWIN_LENSES = ["density", "change48", "peak", "age", "over65", "hhsize", "single", "empty", "holiday", "farms"];

/** The n places on the same layer closest to `key` in standardised indicator space (needs most indicators present). */
export function twins(all: Map<string, Props>, key: string, n = 5, lenses = TWIN_LENSES): string[] {
  const val = (p: Props, id: string) => {
    const v = p[id];
    if (typeof v !== "number" || !Number.isFinite(v)) return null;
    return id === "density" ? Math.log10(Math.max(v, 0.1)) : v;
  };
  const stats = lenses.map((id) => {
    const xs = [...all.values()].map((p) => val(p, id)).filter((x): x is number => x !== null);
    const mean = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, xs.length)) || 1;
    return { id, mean, sd };
  });
  const me = all.get(key);
  if (!me) return [];
  const mine = stats.map((s) => val(me, s.id));
  const out: [string, number][] = [];
  for (const [k, p] of all) {
    if (k === key) continue;
    let d = 0, used = 0;
    stats.forEach((s, i) => {
      const a = mine[i], b = val(p, s.id);
      if (a === null || b === null) return;
      d += ((a - b) / s.sd) ** 2; used++;
    });
    if (used >= Math.ceil(lenses.length * 0.7)) out.push([k, Math.sqrt(d / used)]);
  }
  return out.sort((a, b) => a[1] - b[1]).slice(0, n).map(([k]) => k);
}
