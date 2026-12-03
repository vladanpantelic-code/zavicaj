import { esc } from "./context";
import { formatInt, formatNumber } from "./format";
import { t } from "./i18n";
import type { Lang } from "./types";

/** data/history.json: population in every census since 1948 (today's boundaries). */
export interface HistoryFile {
  years: number[];
  rs: number[];
  m: Record<string, number[]>;
  s: Record<string, number[]>;
}

const W = 340;
const H = 120;
const PAD = { l: 6, r: 6, t: 14, b: 18 };
const TEAL = "#1f8174";

/** Highest count and its year, and 2022 against it (percent, <= 0). */
export function peakOf(years: number[], counts: number[]): { peak: number; year: number; since: number | null } {
  let i = 0;
  counts.forEach((c, j) => { if (c > counts[i]) i = j; });
  const peak = counts[i];
  return { peak, year: years[i], since: peak > 0 ? ((counts[counts.length - 1] - peak) / peak) * 100 : null };
}

function points(years: number[], counts: number[], w: number, h: number, pad = PAD) {
  const x0 = years[0], x1 = years[years.length - 1];
  const max = Math.max(1, ...counts);
  return counts.map((c, i) => [pad.l + ((years[i] - x0) / (x1 - x0)) * (w - pad.l - pad.r), pad.t + (1 - c / max) * (h - pad.t - pad.b)] as const);
}

/** The curve for a place (or Serbia), with the census years under it and the time machine's year marked. */
export function renderHistory(el: HTMLElement, o: {
  name: string; years: number[]; counts: number[]; lang: Lang; activeYear: number | null; onShare: (() => void) | null;
}): void {
  const { years, counts, lang } = o;
  const pts = points(years, counts, W, H);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${H - PAD.b} L${pts[0][0].toFixed(1)},${H - PAD.b} Z`;
  const pk = peakOf(years, counts);
  const marks = pts.map(([x, y], i) => {
    const on = years[i] === o.activeYear;
    return `<g><title>${years[i]}: ${esc(formatInt(counts[i], lang))}</title>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${on ? 4.5 : 2.6}" class="${on ? "h-dot on" : "h-dot"}"></circle>
      <text x="${x.toFixed(1)}" y="${H - 4}" text-anchor="middle" class="h-year${on ? " on" : ""}">${String(years[i]).slice(2)}</text></g>`;
  }).join("");
  const since = pk.since === null ? "" : ` · ${esc(t("hist.since", lang, { p: `${pk.since < 0 ? "−" : ""}${formatNumber(Math.abs(pk.since), 0, lang)}%` }))}`;
  el.innerHTML = `<h3>${esc(t("hist.title", lang))}</h3>
    <svg class="history" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("hist.title", lang))}: ${esc(o.name)}">
      <path d="${area}" class="h-area"></path><path d="${line}" class="h-line"></path>${marks}
    </svg>
    <p class="h-stats">${esc(t("hist.peak", lang, { n: formatInt(pk.peak, lang), y: pk.year }))}${since}</p>
    ${o.onShare ? `<button class="chip h-share">${esc(t("hist.share", lang))}</button>` : ""}
    <p class="card-source">${esc(t("hist.source", lang))}</p>`;
  el.querySelector(".h-share")?.addEventListener("click", () => o.onShare?.());
}

/** A 1200x630 picture of a place's story, to share; text goes through `tx` (Cyrillic when that is on). */
export function shareCard(o: { name: string; kicker: string; years: number[]; counts: number[]; lang: Lang; tx: (s: string) => string }): void {
  const w = 1200, h = 630;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f3f2ee"; g.fillRect(0, 0, w, h);
  g.fillStyle = TEAL; g.fillRect(0, 0, 14, h);
  const serif = '"Source Serif 4 Variable", Georgia, serif';
  const sans = '"IBM Plex Sans Variable", system-ui, sans-serif';
  g.fillStyle = "#52514e"; g.font = `500 26px ${sans}`; g.fillText(o.tx(o.kicker), 72, 92);
  g.fillStyle = "#0b0b0b"; g.font = `700 76px ${serif}`; g.fillText(o.tx(o.name), 72, 172);
  const pk = peakOf(o.years, o.counts);
  const now = o.counts[o.counts.length - 1];
  g.font = `600 44px ${sans}`; g.fillStyle = TEAL;
  g.fillText(`${formatInt(pk.peak, o.lang)} → ${formatInt(now, o.lang)}`, 72, 250);
  g.font = `400 26px ${sans}`; g.fillStyle = "#52514e";
  const since = pk.since === null ? "" : ` · ${pk.since < 0 ? "−" : ""}${formatNumber(Math.abs(pk.since), 0, o.lang)}%`;
  g.fillText(o.tx(`${pk.year} → 2022${since}`), 72, 292);
  // the curve
  const box = { x: 72, y: 330, w: w - 144, h: 210 };
  const pts = points(o.years, o.counts, box.w, box.h, { l: 0, r: 0, t: 10, b: 34 }).map(([x, y]) => [x + box.x, y + box.y] as const);
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineTo(pts[pts.length - 1][0], box.y + box.h - 34); g.lineTo(pts[0][0], box.y + box.h - 34); g.closePath();
  g.fillStyle = "rgba(31,129,116,0.16)"; g.fill();
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = TEAL; g.lineWidth = 5; g.lineJoin = "round"; g.stroke();
  g.font = `500 22px ${sans}`; g.textAlign = "center";
  pts.forEach(([x, y], i) => {
    g.beginPath(); g.arc(x, y, 7, 0, 2 * Math.PI); g.fillStyle = TEAL; g.fill();
    g.fillStyle = "#52514e"; g.fillText(String(o.years[i]), x, box.y + box.h);
  });
  g.textAlign = "left"; g.font = `500 22px ${sans}`; g.fillStyle = "#898781";
  g.fillText(o.tx(t("share.footer", o.lang)), 72, h - 40);
  const a = document.createElement("a");
  a.download = `zavicaj-${o.name.toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-")}.png`;
  a.href = c.toDataURL("image/png");
  document.body.appendChild(a); a.click(); a.remove();
}
