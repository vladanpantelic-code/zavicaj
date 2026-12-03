import { districtName, esc, regionOf, type Ctx } from "./context";
import { formatValue } from "./format";
import { t } from "./i18n";
import { groupLenses } from "./profile";
import { searchPlaces } from "./search";
import type { Lang, Lens, View } from "./types";

const RANK_MIN_POP = 10_000;

/** The indicator picker: one section per group; the time machine's nine years are a single entry. */
export function renderLensSelect(el: HTMLSelectElement, ctx: Ctx, active: string, lang: Lang, onPick: (id: string) => void): void {
  const years = ctx.meta.lenses.filter((l) => l.group === "history");
  const timeId = years.some((l) => l.id === active) ? active : years[0]?.id;
  const time = years.length ? `<optgroup label="${esc(t("group.history", lang))}"><option value="${timeId}">${esc(t("time.option", lang))}</option></optgroup>` : "";
  el.innerHTML = time + groupLenses(ctx.meta.lenses.filter((l) => l.group !== "history")).map(({ group, lenses }) =>
    `<optgroup label="${esc(t(`group.${group}` as never, lang))}">${lenses.map((l) =>
      `<option value="${l.id}">${esc(t(`lens.${l.id}.label` as never, lang))}</option>`).join("")}</optgroup>`).join("");
  el.value = active;
  el.setAttribute("aria-label", t("lens.select", lang));
  el.onchange = () => onPick(el.value);
}

export function renderViewSeg(el: HTMLElement, view: View, lang: Lang, onPick: (v: View) => void): void {
  el.innerHTML = (["auto", "mun", "lights"] as const).map((v) =>
    `<button role="radio" aria-checked="${v === view}" class="${v === view ? "on" : ""}" data-view="${v}">${esc(t(`view.${v}`, lang))}</button>`).join("");
  el.setAttribute("aria-label", t("view.label", lang));
  el.querySelectorAll<HTMLElement>("[data-view]").forEach((b) => b.addEventListener("click", () => onPick(b.dataset.view as View)));
}

/** Highest and lowest municipalities (10,000+ people) for the current indicator. */
export function renderRanking(el: HTMLElement, ctx: Ctx, lens: Lens, lang: Lang, onPlace: (code: string) => void): void {
  if (!ctx.muns) {
    el.innerHTML = `<h3>${esc(t("rank.title", lang))}</h3><p class="muted">${esc(t("loading", lang))}</p>`;
    return;
  }
  const rows = [...ctx.muns.props.values()]
    .filter((p) => (Number(p.pop) || 0) >= RANK_MIN_POP && typeof p[lens.id] === "number")
    .sort((a, b) => Number(b[lens.id]) - Number(a[lens.id]));
  const item = (p: (typeof rows)[number]) =>
    `<li><button class="link" data-place="${esc(p.c)}">${esc(p.n)}</button><span class="num">${esc(formatValue(p[lens.id] as number, lens, lang))}</span></li>`;
  el.innerHTML = `<h3>${esc(t("rank.title", lang))}</h3><p class="muted">${esc(t("rank.note", lang))}</p>
    <div class="rank-cols">
      <div><div class="rank-head">${esc(t("rank.top", lang))}</div><ol>${rows.slice(0, 5).map(item).join("")}</ol></div>
      <div><div class="rank-head">${esc(t("rank.bottom", lang))}</div><ol>${rows.slice(-5).reverse().map(item).join("")}</ol></div>
    </div>`;
  el.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => b.addEventListener("click", () => onPlace(b.dataset.place!)));
}

/** Search box over municipalities and settlements, with keyboard navigation. */
export function setupSearch(input: HTMLInputElement, list: HTMLUListElement, ctx: Ctx, getLang: () => Lang, onPick: (code: string) => void): void {
  let results: ReturnType<typeof searchPlaces> = [];
  let idx = -1;
  const close = () => { list.hidden = true; idx = -1; input.setAttribute("aria-expanded", "false"); };
  const draw = () => {
    const lang = getLang();
    list.innerHTML = results.length
      ? results.map((p, i) => `<li role="option" id="opt-${i}" aria-selected="${i === idx}" data-code="${p.code}">
          <span>${esc(p.parent ? districtName(ctx, p.code) : p.name)}</span><span class="muted">${esc(p.parent
            ? (ctx.placeByCode.get(p.parent)?.name ?? "") : `${t("search.municipality", lang)} · ${regionOf(ctx, p.region)}`)}</span></li>`).join("")
      : `<li class="muted">${esc(t("search.none", lang))}</li>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    if (idx >= 0) input.setAttribute("aria-activedescendant", `opt-${idx}`);
  };
  const pick = (code: string) => { close(); input.value = ""; input.blur(); onPick(code); };
  input.addEventListener("input", () => {
    results = searchPlaces(input.value, ctx.searchable);
    idx = results.length ? 0 : -1;
    if (input.value.trim()) draw(); else close();
  });
  input.addEventListener("keydown", (e) => {
    if (list.hidden) return;
    if (e.key === "ArrowDown") { idx = Math.min(results.length - 1, idx + 1); draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); }
    else if (e.key === "Enter" && results[idx]) { pick(results[idx].code); e.preventDefault(); }
    else if (e.key === "Escape") close();
  });
  list.addEventListener("mousedown", (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>("li[data-code]");
    if (li) { e.preventDefault(); pick(li.dataset.code!); }
  });
  input.addEventListener("blur", () => setTimeout(close, 120));
}
