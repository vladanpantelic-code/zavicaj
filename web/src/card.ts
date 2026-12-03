import { districtName, esc, rankOf, regionOf, sourceLabel, type Ctx } from "./context";
import { formatInt, formatNumber, formatValue } from "./format";
import { t } from "./i18n";
import { groupLenses, profileRows } from "./profile";
import { colorFor, valueColor } from "./scale";
import type { Kind, Lang, Lens, Props, Selection } from "./types";

export interface CardHandlers {
  onLens: (id: string) => void;
  onPlace: (code: string) => void;
  onDistrict: (code: string) => void;
  onClose: () => void;
}

/** What the panel shows for a selection; props null while its layer loads. */
export interface Subject {
  kind: Kind;
  props: Props | null;
  name: string;
  kicker: string;
}

/** The name and context for the tooltip: a 1 km cell is named after its settlement. */
export function placeLabel(ctx: Ctx, kind: Kind, props: Props): { name: string; context: string } {
  const munName = (code: unknown) => ctx.placeByCode.get(String(code ?? ""))?.name ?? "";
  if (kind === "mun") return { name: String(props.n), context: "" };
  if (kind === "dis") return { name: String(props.n ?? districtName(ctx, String(props.c))), context: munName(props.m) };
  return { name: props.dd ? districtName(ctx, String(props.dd)) : munName(props.m), context: munName(props.m) };
}

export function subjectOf(ctx: Ctx, sel: Selection | null, lang: Lang): Subject | null {
  if (!sel) return null;
  if (sel.kind === "dis") {
    const mun = ctx.placeByCode.get(sel.key.slice(0, 5));
    return { kind: "dis", props: ctx.districts?.props.get(sel.key) ?? null, name: districtName(ctx, sel.key),
      kicker: t("card.disKicker", lang, { mun: mun?.name ?? "" }) };
  }
  if (sel.kind === "city") {
    const props = ctx.cities?.props.get(sel.key) ?? null;
    const l = props ? placeLabel(ctx, "city", props) : { name: "—", context: "" };
    return { kind: "city", props, name: l.name, kicker: `${t("card.cityTitle", lang)}${l.context ? ` · ${l.context}` : ""}` };
  }
  const place = ctx.placeByCode.get(sel.key);
  const props = ctx.muns?.props.get(sel.key) ?? null;
  return { kind: "mun", props, name: props ? String(props.n) : (place?.name ?? sel.key), kicker: place ? regionOf(ctx, place.region) : "" };
}

/** The big value with its colour swatch: a place's, or Serbia's when props is null. */
function hero(props: Props | null, lens: Lens, kind: Kind, lang: Lang): string {
  const raw = props ? props[lens.id] : lens.national;
  const v = typeof raw === "number" ? raw : null;
  const color = props ? valueColor(props, lens, lens.domain[kind]) : colorFor(v, lens, lens.domain.mun);
  return `<div class="card-hero">
      <span class="swatch ${v === null ? "nodata" : ""}" style="background:${color}"></span>
      <div><div class="hero-value">${esc(formatValue(v, lens, lang))}</div>
      <div class="hero-label">${esc(t(`lens.${lens.id}.label` as never, lang))}</div></div>
    </div>`;
}

/** Top of the panel: the selected place, or Serbia when nothing is selected. */
export function renderHeadline(el: HTMLElement, ctx: Ctx, sel: Selection | null, lens: Lens, lang: Lang, h: CardHandlers): void {
  const s = subjectOf(ctx, sel, lang);
  if (!s) {
    el.innerHTML = `
      <div class="card-kicker">${esc(t("country.kicker", lang))}</div>
      <h2 class="card-title">${esc(t("country.title", lang))}</h2>
      <p class="card-meta">${esc(t("card.population", lang))}: <strong>${esc(formatInt(ctx.meta.totals.population, lang))}</strong></p>
      ${hero(null, lens, "mun", lang)}
      <p class="card-hint">${esc(t("card.empty", lang))}</p>`;
    return;
  }
  const close = `<button class="card-close" aria-label="${esc(t("card.close", lang))}">×</button>`;
  if (!s.props) {
    el.innerHTML = `${close}<div class="card-kicker">${esc(s.kicker)}</div><h2 class="card-title">${esc(s.name)}</h2>
      <p class="card-hint">${esc(t("loading", lang))}</p>`;
    el.querySelector(".card-close")?.addEventListener("click", h.onClose);
    return;
  }
  const p = s.props;
  const v = typeof p[lens.id] === "number" ? (p[lens.id] as number) : null;
  let compare = esc(t("card.country", lang, { v: formatValue(lens.national, lens, lang) }));
  if (s.kind === "mun" && v !== null && ctx.muns) {
    const sorted = ctx.muns.sorted.get(lens.id)!;
    compare += ` · ${esc(t("card.rank", lang, { r: formatInt(rankOf(v, sorted), lang), n: formatInt(sorted.length, lang) }))}`;
  }
  if (s.kind === "dis" && v !== null && ctx.districts) {
    const mun = sel!.key.slice(0, 5);
    const sorted = [...ctx.districts.props.values()].filter((q) => q.m === mun).map((q) => q[lens.id])
      .filter((x): x is number => typeof x === "number").sort((a, b) => b - a);
    compare += ` · ${esc(t("card.disRank", lang, { r: formatInt(rankOf(v, sorted), lang), n: formatInt(sorted.length, lang), mun: ctx.placeByCode.get(mun)?.name ?? "" }))}`;
  }
  const munLink = (code: string) => `<button class="link" data-place="${esc(code)}">${esc(ctx.placeByCode.get(code)?.name ?? code)}</button>`;
  let extra = "";
  if (s.kind === "dis") {
    extra = `<p class="card-meta">${esc(t("card.land", lang))}: ${esc(formatNumber(Number(p.land), 1, lang))} km² · ${munLink(sel!.key.slice(0, 5))}</p>`;
  } else if (s.kind === "city" && p.dd) {
    extra = `<p class="card-meta">${esc(t("card.district", lang))}: <button class="link" data-dis="${esc(p.dd)}">${esc(districtName(ctx, String(p.dd)))}</button></p>`;
  }
  el.innerHTML = `${close}
    <div class="card-kicker">${esc(s.kicker)}</div>
    <h2 class="card-title">${esc(s.name)}</h2>
    <p class="card-meta">${esc(t("card.population", lang))}: <strong>${esc(p.pop === null ? t("nodata", lang) : formatInt(Number(p.pop), lang))}</strong></p>
    ${hero(p, lens, s.kind, lang)}
    <p class="card-compare">${compare}</p>
    ${extra}`;
  el.querySelector(".card-close")?.addEventListener("click", h.onClose);
  el.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => b.addEventListener("click", () => h.onPlace(b.dataset.place!)));
  el.querySelectorAll<HTMLElement>("[data-dis]").forEach((b) => b.addEventListener("click", () => h.onDistrict(b.dataset.dis!)));
}

function sourceLine(ctx: Ctx, lens: Lens, lang: Lang): string {
  const links = lens.sources.map((id) => ctx.meta.sources.find((s) => s.id === id)).filter((s) => s !== undefined)
    .map((s) => `<a href="${esc(s.page)}" target="_blank" rel="noopener">${esc(lang === "sr" ? s.title_sr : s.title_en)}</a>`);
  return `<p class="card-source">${esc(t("card.source", lang))} (${esc(t(`lens.${lens.id}.label` as never, lang))}): ${esc(sourceLabel(ctx, lens))}. ${links.join(" · ")}</p>`;
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

/** Every indicator for the place (dot) against Serbia (tick); clicking a row maps it. */
export function renderProfile(el: HTMLElement, ctx: Ctx, sel: Selection | null, lens: Lens, lang: Lang, h: CardHandlers): void {
  const s = subjectOf(ctx, sel, lang);
  if (s && !s.props) { el.innerHTML = ""; return; }
  const kind = s?.kind ?? "mun";
  const lenses = ctx.meta.lenses.filter((l) => l.group !== "history");
  const rows = new Map(profileRows(lenses, s?.props ?? null, kind).map((r) => [r.lens.id, r]));
  const key = s
    ? `<div class="profile-key"><span><i class="key-dot"></i>${esc(s.name)}</span><span><i class="key-tick"></i>${esc(t("legend.country", lang))}</span></div>`
    : "";
  const groups = groupLenses(lenses).map(({ group, lenses: ls }) => `
    <div class="group-label">${esc(t(`group.${group}` as never, lang))}</div>
    <table class="profile-table"><tbody>${ls.map((l) => {
      const r = rows.get(l.id)!;
      const strip = !s ? "" : `<td class="strip-cell"><span class="strip">${
        r.tick === null ? "" : `<i class="tick" style="left:${pct(r.tick)}"></i>`}${
        r.dot === null ? "" : `<i class="dot" style="left:${pct(r.dot)};background:${valueColor(s.props, l, l.domain[kind])}"></i>`}</span></td>`;
      return `<tr class="${l.id === lens.id ? "on" : ""}" data-lens="${l.id}" tabindex="0">
        <th scope="row">${esc(t(`lens.${l.id}.label` as never, lang))}</th>
        <td class="num">${r.pending ? "…" : esc(formatValue(r.value, l, lang))}</td>${strip}</tr>`;
    }).join("")}</tbody></table>`).join("");
  el.innerHTML = `<h3>${esc(t("profile.title", lang))}</h3><p class="profile-hint">${esc(t("profile.hint", lang))}</p>${key}${groups}
    ${s?.kind === "city" ? `<p class="card-note">${esc(t("card.cellNote", lang))}</p>` : ""}
    ${s?.kind === "dis" ? `<p class="card-note">${esc(t("card.disNote", lang))}</p>` : ""}
    ${sourceLine(ctx, lens, lang)}`;
  el.querySelectorAll<HTMLElement>("tr[data-lens]").forEach((tr) => {
    const go = () => h.onLens(tr.dataset.lens!);
    tr.addEventListener("click", go);
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  });
}
