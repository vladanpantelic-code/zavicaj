import { esc } from "./context";
import { formatInt } from "./format";
import { t } from "./i18n";
import type { Lang } from "./types";

/** A municipality's 36 counts: 18 age groups of men, then of women. */
export interface PyramidFile { year: number; ages: string[]; m: Record<string, number[]> }

const MEN = "#256abf";
const WOMEN = "#c2620a";
const ROW = 9;
const GAP = 1;
const W = 320;
const MID = 26; // room for the age labels between the halves

/** The place's pyramid as shares of its own population, so a village and a city compare, with Serbia's shape as a line. */
export function renderPyramid(el: HTMLElement, counts: number[], country: number[], ages: string[], year: number, name: string, lang: Lang): void {
  const n = ages.length;
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const total = sum(counts);
  if (!total) { el.innerHTML = ""; return; }
  const ref = sum(country);
  const share = (a: number[], i: number, tot: number) => (100 * a[i]) / tot;
  const max = Math.max(...counts.map((_, i) => share(counts, i, total)), ...country.map((_, i) => share(country, i, ref)));
  const half = (W - MID) / 2;
  const x = (p: number) => (p / max) * half;
  const H = n * (ROW + GAP);
  const y = (i: number) => H - (i + 1) * (ROW + GAP);
  const bars = ages.map((age, i) => {
    const m = x(share(counts, i, total)), w = x(share(counts, n + i, total));
    const tip = t("pyramid.tip", lang, { age, m: formatInt(counts[i], lang), w: formatInt(counts[n + i], lang) });
    return `<g><title>${esc(tip)}</title>
      <rect x="${half - m}" y="${y(i)}" width="${m}" height="${ROW}" fill="${MEN}"></rect>
      <rect x="${half + MID}" y="${y(i)}" width="${w}" height="${ROW}" fill="${WOMEN}"></rect>
      ${i % 2 === 0 ? `<text x="${half + MID / 2}" y="${y(i) + ROW - 1}" text-anchor="middle" class="py-age">${esc(age.replace(/-\d+$/, ""))}</text>` : ""}</g>`;
  }).join("");
  const outline = (side: 0 | 1) => ages.map((_, i) => {
    const px = side === 0 ? half - x(share(country, i, ref)) : half + MID + x(share(country, n + i, ref));
    return `${i ? "L" : "M"}${px.toFixed(1)},${(y(i) + ROW + GAP / 2).toFixed(1)} L${px.toFixed(1)},${(y(i) - GAP / 2).toFixed(1)}`;
  }).join(" ");
  el.innerHTML = `<h3>${esc(t("pyramid.title", lang))}</h3>
    <svg class="pyramid" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="${esc(t("pyramid.title", lang))}: ${esc(name)}">
      ${bars}<path d="${outline(0)}" class="py-country"></path><path d="${outline(1)}" class="py-country"></path>
      <text x="${half}" y="${H + 12}" text-anchor="end" class="py-sex">${esc(t("pyramid.men", lang))}</text>
      <text x="${half + MID}" y="${H + 12}" class="py-sex">${esc(t("pyramid.women", lang))}</text>
    </svg>
    <div class="py-key"><span><i style="background:${MEN}"></i>${esc(t("pyramid.men", lang))}</span><span><i style="background:${WOMEN}"></i>${esc(t("pyramid.women", lang))}</span>
      <span><i class="py-line"></i>${esc(t("legend.country", lang))}</span></div>
    <p class="card-source">${esc(t("pyramid.source", lang, { year: String(year) }))}</p>`;
}
