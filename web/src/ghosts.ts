import { esc, type Ctx } from "./context";
import { formatInt } from "./format";
import { t } from "./i18n";
import type { Lang } from "./types";

/** data/ghosts.json: [key, name, municipality, people 2022, peak, peak year, lon, lat] */
export type GhostRow = [string, string, string, number, number, number, number, number];
export interface GhostsFile { rule: { under: number; fromPeak: number }; g: GhostRow[] }

export function ghostFeatures(f: GhostsFile) {
  return {
    type: "FeatureCollection",
    features: f.g.map((r) => ({ type: "Feature", properties: { c: r[0], n: r[1], m: r[2], now: r[3], peak: r[4], y: r[5] },
      geometry: { type: "Point", coordinates: [r[6], r[7]] } })),
  };
}

/** The list: emptiest first, biggest fall first among equals. */
export function renderGhosts(el: HTMLElement, f: GhostsFile, ctx: Ctx, lang: Lang, shown: number,
  on: { pick: (key: string) => void; more: () => void; close: () => void }): void {
  const rows = f.g.slice(0, shown).map((r) => `<li><button class="link" data-ghost="${esc(r[0])}">${esc(r[1])}</button>
      <span class="muted">${esc(ctx.placeByCode.get(r[2])?.name ?? "")}</span>
      <span class="num">${esc(formatInt(r[4], lang))} <span class="muted">(${r[5]})</span> → <strong>${esc(formatInt(r[3], lang))}</strong></span></li>`).join("");
  el.innerHTML = `<button class="card-close" aria-label="${esc(t("ghosts.close", lang))}">×</button>
    <h3>${esc(t("ghosts.title", lang))}</h3>
    <p class="muted">${esc(t("ghosts.note", lang, { n: formatInt(f.g.length, lang), z: formatInt(f.g.filter((r) => r[3] === 0).length, lang) }))}</p>
    <ol class="ghost-list">${rows}</ol>
    ${shown < f.g.length ? `<button class="chip ghost-more">${esc(t("ghosts.more", lang))}</button>` : ""}`;
  el.querySelectorAll<HTMLElement>("[data-ghost]").forEach((b) => b.addEventListener("click", () => on.pick(b.dataset.ghost!)));
  el.querySelector(".ghost-more")?.addEventListener("click", on.more);
  el.querySelector(".card-close")?.addEventListener("click", on.close);
}
