import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/ibm-plex-sans";
import "./styles.css";
import { Marker } from "maplibre-gl";
import { placeLabel, renderHeadline, renderProfile, subjectOf } from "./card";
import { buildLayerData, districtName, esc, sourceLabel, type Ctx } from "./context";
import { formatInt, formatValue } from "./format";
import { detectLang, t, type Key } from "./i18n";
import { GroupLoader, type ValuesFile } from "./groups";
import { renderPyramid, type PyramidFile } from "./pyramid";
import { setupMobileNotice } from "./notice";
import { renderLegend } from "./legend";
import { AtlasMap, BALKANS } from "./map";
import { renderLensSelect, renderRanking, renderViewSeg, setupSearch } from "./panel";
import { makePlaces, makeSettlements } from "./search";
import type { Kind, Lang, Meta, PlacesFile, Props, Selection, View } from "./types";
import { colorFor, valueColor } from "./scale";
import { loadSavedView, saveView } from "./lastview";
import { setupSheet } from "./sheet";
import { readState, writeState } from "./url";
import { CyrillicPage, toCyrillic } from "./translit";
import { renderHistory, shareCard, type HistoryFile } from "./history";
import { TWIN_LENSES, twins } from "./twins";
import { ghostFeatures, renderGhosts, type GhostsFile } from "./ghosts";

type FC = { type: "FeatureCollection"; features: { id: number; properties: Props; geometry: { coordinates: number[][][] } }[] };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

async function getJSON<T>(path: string): Promise<T> {
  // "no-cache": the browser keeps its copy but asks the server whether it changed (a cheap 304 if not),
  // so a new data release shows up at once instead of after the host's 10-minute cache.
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

const isMobile = () => matchMedia("(max-width: 760px)").matches;
const padding = () =>
  isMobile()
    ? { top: 64, bottom: 164, left: 12, right: 12 } // one-row top bar; collapsed sheet + colour bar
    : { top: 76, bottom: 64, left: 424, right: 48 };


/** The language a page itself declares (only en.html does). */
function pageLang(): Lang | undefined {
  const v = document.querySelector<HTMLMetaElement>('meta[name="zavicaj-lang"]')?.content;
  return v === "en" || v === "sr" ? v : undefined;
}

async function boot(): Promise<void> {
  const url = readState(location.search);
  const sharedView = location.hash.length > 1; // MapLibre writes its own hash on load, so read it first
  // A shared link (position or place in the URL) wins; otherwise reopen where this browser left off.
  const saved = !sharedView && !url.place ? loadSavedView() : null;
  const state: { lang: Lang; lens: string; view: View; sel: Selection | null; cyr: boolean } = {
    cyr: url.cyr ?? localStorage.getItem("pismo") === "cyr",
    // /en (en.html) opens in English; the root page follows the link, then the stored choice, then the browser.
    lang: url.lang ?? pageLang() ?? detectLang(navigator.languages ?? [navigator.language], localStorage.getItem("lang")),
    lens: url.lens ?? "density",
    view: url.view ?? "auto",
    sel: null,
  };
  const [meta, muns, boundaries, placesFile] = await Promise.all([
    getJSON<Meta>("data/meta.json"),
    getJSON<FC>("data/municipalities.geojson"),
    getJSON<FC>("data/boundaries.geojson"),
    getJSON<PlacesFile>("data/places.json"),
  ]);
  if (!meta.lenses.some((l) => l.id === state.lens)) state.lens = "density";
  const places = makePlaces(placesFile.places);
  const ctx: Ctx = {
    meta,
    lenses: new Map(meta.lenses.map((l) => [l.id, l])),
    placeByCode: new Map(places.map((p) => [p.code, p])),
    placesFile,
    muns: null,
    cities: null,
    districts: null,
    districtRows: new Map(placesFile.settlements.map((r) => [r[0], r])),
    searchable: [...places, ...makeSettlements(placesFile.settlements, (c) => places.find((p) => p.code === c)?.name ?? "")],
  };
  const lens = () => ctx.lenses.get(state.lens)!;

  // --- lens values load one group at a time (data/v/{group}-{kind}.json) ------------
  const features: Partial<Record<Kind, FC["features"]>> = { mun: muns.features };
  const layerFC: Partial<Record<Kind, FC>> = { mun: muns };
  const pendingRefresh = new Set<Kind>();
  const groups = new GroupLoader((path) => getJSON<ValuesFile>(path), (kind) => {
    const f = features[kind]!;
    ctx[kind === "mun" ? "muns" : kind === "dis" ? "districts" : "cities"] = buildLayerData(f, meta.lenses, kind === "city" ? "h" : "c");
    // One setData per layer per frame, however many groups arrive together.
    if (!pendingRefresh.size) requestAnimationFrame(() => {
      for (const k of pendingRefresh) atlas.refreshData(k, layerFC[k] as never);
      pendingRefresh.clear();
    });
    pendingRefresh.add(kind);
  });
  const loadedKinds = () => (Object.keys(features) as Kind[]);
  /** The current lens's values on every layer loaded so far. */
  const ensureLens = () => Promise.all(loadedKinds().map((k) => groups.ensure(k, lens().group, features[k]!)));
  /** Every group for one layer: what a place's profile lists. */
  const ensureProfile = (kind: Kind) =>
    features[kind] ? Promise.all([...new Set(meta.lenses.map((l) => l.group))].map((g) => groups.ensure(kind, g, features[kind]!))) : Promise.resolve([]);

  const atlas = new AtlasMap({
    container: $("map"),
    muns: muns as never,
    boundaries: boundaries as never,
    lang: state.lang,
    padding,
    homePadding: padding, // home: centred in the map area beside the panel
    initialView: saved ? { center: [saved.lng, saved.lat], zoom: saved.zoom } : undefined,
    onSelect: (sel) => select(sel, false),
    onHover: tooltip,
    onActiveChange: () => drawLegend(),
    onGhostHover: (p, point) => {
      if (!p || isMobile()) return;
      const tip = $("tooltip");
      tip.innerHTML = `<strong>${esc(String(p.n))}</strong> <span class="muted">· ${esc(ctx.placeByCode.get(String(p.m))?.name ?? "")}</span><br>${
        esc(t("ghosts.tip", state.lang, { peak: formatInt(Number(p.peak), state.lang), y: String(p.y), now: formatInt(Number(p.now), state.lang) }))}`;
      tip.hidden = false;
      const box = $("map").getBoundingClientRect();
      tip.style.left = `${Math.min(point.x + 14, box.width - tip.offsetWidth - 8)}px`;
      tip.style.top = `${Math.min(point.y + 14, box.height - tip.offsetHeight - 8)}px`;
    },
  });
  const cyr = new CyrillicPage(document.body);
  const YEARS = meta.lenses.filter((l) => l.group === "history").map((l) => l.year);
  // Kosovo and Metohija: a label over the hatched "no data" area (its text follows the language like the rest of the page)
  const kim = document.createElement("div");
  kim.className = "nodata-label";
  kim.dataset.i18n = "nodata.kim";
  kim.textContent = t("nodata.kim", state.lang);
  new Marker({ element: kim }).setLngLat([20.9, 42.55]).addTo(atlas.map);
  // names of the countries around Serbia (small HTML labels, so they follow the language and the script)
  const countryLabels: { el: HTMLElement; sr: string; en: string }[] = [];
  void getJSON<{ sr: string; en: string; near: boolean; at: [number, number] }[]>("data/country-labels.json").then((rows) => {
    for (const r of rows) {
      const el = document.createElement("div");
      el.className = r.near ? "country-label near" : "country-label";
      el.textContent = r[state.lang];
      new Marker({ element: el }).setLngLat(r.at).addTo(atlas.map);
      countryLabels.push({ el, sr: r.sr, en: r.en });
    }
  }).catch(() => undefined);
  const sheet = setupSheet($("panel"), [$("sheet-handle"), $("peek")]);
  if (import.meta.env.DEV) Object.assign(window, { __zavicaj: { atlas, ctx, state } });

  // --- rendering -----------------------------------------------------------------
  function drawChrome(): void {
    document.documentElement.lang = state.lang;
    document.title = `${t("app.title", state.lang)} · ${t("app.tagline", state.lang)}`;
    document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n as Key, state.lang)));
    const search = $<HTMLInputElement>("search");
    search.placeholder = t("search.placeholder", state.lang);
    search.setAttribute("aria-label", t("search.label", state.lang));
    $("reset-btn").title = t("reset.label", state.lang);
    $("reset-btn").setAttribute("aria-label", t("reset.label", state.lang));
    const lb = $("lang-btn");
    lb.textContent = t("lang.switch", state.lang);
    lb.setAttribute("aria-label", t("lang.switchLabel", state.lang));
    $<HTMLAnchorElement>("about-link").href = `about.html?lang=${state.lang}`;
    $("nav-serbia").title = t("nav.serbiaLabel", state.lang);
    atlas.setReliefLabel(t("relief.label", state.lang));
    for (const c of countryLabels) c.el.textContent = c[state.lang];
    $("more-btn").setAttribute("aria-label", t("menu.more", state.lang));
    $("sheet-handle").setAttribute("aria-label", t("sheet.toggle", state.lang));
  }

  function drawLegend(): void {
    if (state.view === "lights") {
      const n = lights?.c.length ?? 0;
      const withheld = lights?.c.filter((x) => x[2] < 0).length ?? 0;
      $("legend").innerHTML = `<div class="legend-head"><span class="legend-name">${esc(t("lights.title", state.lang))}</span>
        <span class="legend-src">RZS · 2022</span></div><p class="legend-desc">${esc(t("lights.desc", state.lang))}</p>
        <div class="lights-key"><i style="width:4px;height:4px"></i><i style="width:8px;height:8px"></i><i style="width:14px;height:14px"></i>
        <span>${n ? esc(t("lights.count", state.lang, { n: formatInt(n, state.lang) })) : esc(t("loading", state.lang))}</span></div>
        ${withheld ? `<p class="legend-caption">${esc(t("lights.withheld", state.lang, { n: formatInt(withheld, state.lang) }))}</p>` : ""}`;
      return;
    }
    const kind = atlas.active();
    const layer = kind === "mun" ? ctx.muns : kind === "city" ? ctx.cities : ctx.districts;
    const values = layer?.values.get(state.lens) ?? [];
    const s = subjectOf(ctx, state.sel, state.lang);
    const v = s?.props?.[state.lens];
    const place = s?.props ? { name: s.name, value: typeof v === "number" ? v : null } : null;
    renderLegend({ el: $("legend"), lens: lens(), kind, values, lang: state.lang, source: sourceLabel(ctx, lens()), place,
      onHover: (range) => atlas.highlight(range) });
  }

  const cardHandlers = {
    onLens: setLens,
    onPlace: (code: string) => select({ kind: "mun", key: code }, true),
    onClose: () => select(null, false),
    onDistrict: (code: string) => select({ kind: "dis", key: code }, true),
  };

  /** Headline, rankings (only for Serbia), profile and the legend's place marker. */
  function drawSelection(): void {
    renderHeadline($("headline"), ctx, state.sel, lens(), state.lang, cardHandlers);
    renderProfile($("profile"), ctx, state.sel, lens(), state.lang, cardHandlers);
    $("ranking").hidden = state.sel !== null;
    drawHistory();
    drawTwins();
    drawGhosts();
    drawPeek();
    drawLegend();
    void drawPyramid();
  }

  const pyramids = new Map<string, Promise<PyramidFile>>();
  /** Serbia's pyramid when nothing is selected, a municipality's when one is (each file loads once). */
  async function drawPyramid(): Promise<void> {
    const el = $("pyramid");
    const sel = state.sel;
    if (sel && sel.kind !== "mun") { el.hidden = true; return; }
    const py = meta.pyramid;
    let counts = py.country;
    let name = t("country.title", state.lang);
    if (sel) {
      const prov = sel.key.slice(0, 2);
      if (!pyramids.has(prov)) pyramids.set(prov, getJSON<PyramidFile>(`data/pyramid/${prov}.json`));
      const file = await pyramids.get(prov)!.catch(() => null);
      if (state.sel !== sel) return; // the selection changed while the file loaded
      if (!file?.m[sel.key]) { el.hidden = true; return; }
      counts = file.m[sel.key];
      name = ctx.placeByCode.get(sel.key)?.name ?? sel.key;
    }
    renderPyramid(el, counts, py.country, py.ages, py.year, name, state.lang);
    el.hidden = false;
  }

  /** The phone's collapsed sheet: the place (or Serbia) and its value, plus a search button. */
  function drawPeek(): void {
    const l = lens();
    const s = subjectOf(ctx, state.sel, state.lang);
    const raw = s ? s.props?.[l.id] : l.national;
    const v = typeof raw === "number" ? raw : null;
    const color = s ? valueColor(s.props, l, l.domain[s.kind]) : colorFor(v, l, l.domain.mun);
    const name = s ? s.name : t("country.title", state.lang);
    const where = s ? s.kicker : t("country.kicker", state.lang);
    $("peek").innerHTML = `<div class="peek-text">
        <div class="peek-name"><strong>${esc(name)}</strong>${where ? ` <span class="muted">· ${esc(where)}</span>` : ""}</div>
        <div class="peek-value"><span class="swatch-sm${v === null ? " nodata" : ""}" style="background:${color}"></span>
          <strong>${esc(formatValue(v, l, state.lang))}</strong> <span class="muted">${esc(t(`lens.${l.id}.label` as Key, state.lang))}</span></div>
      </div>
      <button class="peek-search" aria-label="${esc(t("search.open", state.lang))}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button>`;
    $("peek").querySelector(".peek-search")?.addEventListener("click", () => {
      sheet.set("half");
      setTimeout(() => $<HTMLInputElement>("search").focus(), 280);
    });
  }

  function drawRanking(): void {
    renderRanking($("ranking"), ctx, lens(), state.lang, (code) => select({ kind: "mun", key: code }, true));
  }

  // --- population history, twins, disappearing villages, night lights, time machine ---
  let historyFile: HistoryFile | null = null;
  function drawHistory(): void {
    const el = $("history");
    const h = historyFile;
    const sel = state.sel;
    const counts = !h ? null : !sel ? h.rs : sel.kind === "mun" ? h.m[sel.key] : sel.kind === "dis" ? h.s[sel.key] : null;
    if (!h || !counts) { el.hidden = true; return; }
    const s = subjectOf(ctx, sel, state.lang);
    renderHistory(el, {
      name: s ? s.name : t("hist.serbia", state.lang), years: h.years, counts, lang: state.lang,
      activeYear: lens().group === "history" ? lens().year : null,
      onShare: s ? () => shareCard({ name: s.name, kicker: s.kicker, years: h.years, counts, lang: state.lang,
        tx: (x) => (cyr.enabled ? toCyrillic(x) : x) }) : null,
    });
    el.hidden = false;
  }

  function drawTwins(): void {
    const el = $("twins");
    const sel = state.sel;
    const layer = sel?.kind === "mun" ? ctx.muns : sel?.kind === "dis" ? ctx.districts : null;
    const me = sel && layer?.props.get(sel.key);
    if (!sel || !layer || !me || !["farms", "hhsize", "age", "empty"].every((k) => k in me)) { el.hidden = true; return; }
    const keys = twins(layer.props, sel.key, 5, sel.kind === "mun" ? [...TWIN_LENSES, "wage"] : TWIN_LENSES);
    const label = (k: string) => sel.kind === "mun"
      ? { n: String(layer.props.get(k)?.n ?? k), c: "" }
      : { n: districtName(ctx, k), c: ctx.placeByCode.get(k.slice(0, 5))?.name ?? "" };
    el.innerHTML = `<h3>${esc(t("twins.title", state.lang))}</h3><p class="profile-hint">${esc(t("twins.note", state.lang))}</p>
      <ol class="twin-list">${keys.map((k) => { const l = label(k); return `<li><button class="link" data-twin="${esc(k)}">${esc(l.n)}</button>${l.c ? ` <span class="muted">· ${esc(l.c)}</span>` : ""}</li>`; }).join("")}</ol>`;
    el.querySelectorAll<HTMLElement>("[data-twin]").forEach((b) => b.addEventListener("click", () => select({ kind: sel.kind, key: b.dataset.twin! }, true)));
    el.hidden = false;
  }

  let ghostsFile: GhostsFile | null = null;
  let ghostShown = 0;
  async function toggleGhosts(on: boolean): Promise<void> {
    if (on && !ghostsFile) {
      ghostsFile = await getJSON<GhostsFile>("data/ghosts.json");
      atlas.setGhosts(ghostFeatures(ghostsFile) as never);
    }
    ghostShown = on ? 60 : 0;
    atlas.showGhosts(on);
    $("ghost-chip").setAttribute("aria-pressed", String(on));
    drawGhosts();
  }
  function drawGhosts(): void {
    const el = $("ghosts");
    if (!ghostShown || !ghostsFile || state.sel) { el.hidden = true; return; }
    renderGhosts(el, ghostsFile, ctx, state.lang, ghostShown, {
      pick: (k) => openPlace(k, true),
      more: () => { ghostShown += 100; drawGhosts(); },
      close: () => void toggleGhosts(false),
    });
    el.hidden = false;
  }

  let lights: { c: [number, number, number][] } | null = null;
  let lightsPromise: Promise<void> | null = null;
  function ensureLights(): Promise<void> {
    lightsPromise ??= getJSON<{ c: [number, number, number][] }>("data/lights.json").then((f) => {
      lights = f;
      atlas.setLights({ type: "FeatureCollection", features: f.c.map(([x, y, p]) => ({ type: "Feature", properties: { p }, geometry: { type: "Point", coordinates: [x, y] } })) } as never);
      drawLegend();
    });
    return lightsPromise;
  }

  let playing: number | null = null;
  function stopPlay(): void {
    if (playing !== null) clearInterval(playing);
    playing = null;
    $("timebar").classList.remove("playing");
    $("time-play").setAttribute("aria-label", t("time.play", state.lang));
  }
  function play(): void {
    if (playing !== null) return stopPlay();
    let i = YEARS.indexOf(lens().year);
    if (i < 0 || i === YEARS.length - 1) { i = -1; }
    const step = () => {
      i++;
      if (i >= YEARS.length) return stopPlay();
      void setLens(`y${YEARS[i]}`);
      if (i === YEARS.length - 1) stopPlay();
    };
    $("timebar").classList.add("playing");
    $("time-play").setAttribute("aria-label", t("time.pause", state.lang));
    step();
    playing = window.setInterval(step, 1300);
  }
  function drawTimebar(): void {
    const on = lens().group === "history" && state.view !== "lights";
    $("timebar").hidden = !on;
    if (!on) { stopPlay(); return; }
    const r = $<HTMLInputElement>("time-range");
    r.max = String(YEARS.length - 1);
    r.value = String(YEARS.indexOf(lens().year));
    r.setAttribute("aria-label", t("time.label", state.lang));
    $("time-year").textContent = String(lens().year);
    if (playing === null) $("time-play").setAttribute("aria-label", t("time.play", state.lang));
  }

  /** Cyrillic is a way of writing Serbian: on only with Serbian; the map's own labels follow. */
  function applyScript(): void {
    const on = state.cyr && state.lang === "sr";
    const b = $("script-btn");
    b.hidden = state.lang !== "sr";
    b.textContent = state.cyr ? "Latinica" : "Ћирилица";
    b.setAttribute("translate", "no");
    if (!on && cyr.enabled) { cyr.set(false); drawChrome(); drawPanel(); }
    else cyr.set(on);
    document.documentElement.lang = on ? "sr-Cyrl" : state.lang;
    atlas.setLang(state.lang, on);
  }

  function drawPanel(): void {
    drawTimebar();
    renderLensSelect($<HTMLSelectElement>("lens-select"), ctx, state.lens, state.lang, setLens);
    renderViewSeg($("view-seg"), state.view, state.lang, setView);
    drawRanking();
    drawSelection();
  }

  function syncUrl(): void {
    const q = writeState({ lang: state.lang, lens: state.lens, place: state.sel?.key, view: state.view === "auto" ? undefined : state.view,
      cyr: state.cyr && state.lang === "sr" ? true : undefined });
    // Absolute path: on /en the page has <base href="/">, and a bare "?…" would resolve to the root page.
    history.replaceState(history.state, "", `${location.pathname}${q ? "?" + q : ""}${location.hash}`);
  }

  // --- actions -------------------------------------------------------------------
  async function setLens(id: string): Promise<void> {
    state.lens = id;
    renderLensSelect($<HTMLSelectElement>("lens-select"), ctx, state.lens, state.lang, setLens);
    await ensureLens();
    if (state.lens !== id) return; // another lens was picked while this one loaded
    atlas.setLens(lens());
    drawPanel();
    syncUrl();
  }

  /** Load the finer layers this zoom and view need: settlements, then 1 km cells. */
  function loadFiner(): void {
    const z = atlas.map.getZoom();
    if (z >= 8.3) void ensureDistricts();
    if (z >= 9.5 && state.view !== "mun") void ensureCities();
  }

  function setView(v: View): void {
    state.view = v;
    if (v === "lights") void ensureLights();
    loadFiner(); // switching view without moving the map must still bring in its layers
    atlas.setView(v);
    renderViewSeg($("view-seg"), state.view, state.lang, setView);
    drawTimebar();
    drawLegend();
    syncUrl();
  }

  function setLang(l: Lang): void {
    state.lang = l;
    localStorage.setItem("lang", l);
    stopPlay();
    drawChrome();
    drawPanel();
    applyScript();
    syncUrl();
  }

  function select(sel: Selection | null, fly: boolean): void {
    state.sel = sel;
    atlas.select(sel);
    if (sel?.kind === "dis") {
      void ensureDistricts().then(drawSelection);
      const r = ctx.districtRows.get(sel.key);
      if (fly && r) atlas.fitBbox([r[5], r[6], r[7], r[8]], 12);
    } else if (sel?.kind === "mun") {
      const p = ctx.placeByCode.get(sel.key);
      if (fly && p) atlas.fitBbox(p.bbox);
    } else if (sel && fly) {
      const f = cityFeatures.find((x) => x.properties.h === sel.key);
      if (f) {
        const xs = f.geometry.coordinates[0].map((c) => c[0]);
        const ys = f.geometry.coordinates[0].map((c) => c[1]);
        atlas.fitBbox([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 11.5);
      }
    }
    drawSelection();
    if (sel) void layerReady(sel.kind).then(() => ensureProfile(sel.kind)).then(() => { if (state.sel === sel) drawSelection(); });
    $("panel").querySelector(".panel-body")?.scrollTo({ top: 0 });
    remember();
    syncUrl();
  }

  /** A layer's features, loaded (with the current lens's group) when first needed. */
  function layerReady(kind: Kind): Promise<void> {
    return kind === "dis" ? ensureDistricts() : kind === "city" ? ensureCities() : Promise.resolve();
  }

  let districtsPromise: Promise<void> | null = null;
  /** Settlements load the first time the map zooms in (or a link or the search names one). */
  function ensureDistricts(): Promise<void> {
    districtsPromise ??= getJSON<FC>("data/districts.geojson").then(async (fc) => {
      features.dis = fc.features;
      layerFC.dis = fc;
      await groups.ensure("dis", lens().group, fc.features);
      ctx.districts = buildLayerData(fc.features, meta.lenses, "c");
      const labels = {
        type: "FeatureCollection",
        features: [...ctx.districtRows.values()].filter((r) => r[1]).map((r) => ({
          type: "Feature", properties: { n: r[1], pop: r[9] ?? 0 }, geometry: { type: "Point", coordinates: [r[3], r[4]] },
        })),
      };
      atlas.setDistricts(fc as never, labels as never);
      drawSelection();
    });
    return districtsPromise;
  }

  let cityFeatures: FC["features"] = [];
  let citiesPromise: Promise<void> | null = null;
  /** The 1 km cells load the first time the map zooms in close (or a link names one). */
  function ensureCities(): Promise<void> {
    citiesPromise ??= getJSON<FC>("data/cities.geojson").then(async (fc) => {
      cityFeatures = fc.features;
      features.city = fc.features;
      layerFC.city = fc;
      await groups.ensure("city", lens().group, fc.features);
      ctx.cities = buildLayerData(fc.features, meta.lenses, "h");
      atlas.setCities(fc as never);
      drawSelection();
    });
    return citiesPromise;
  }

  /** Select a place by id, loading the layer it lives in first. */
  function openPlace(key: string, fly: boolean): void {
    if (/^\d{11}$/.test(key)) void ensureDistricts().then(() => { if (ctx.districts?.props.has(key)) select({ kind: "dis", key }, fly); });
    else if (/^CRS/.test(key)) void ensureCities().then(() => { if (ctx.cities?.props.has(key)) select({ kind: "city", key }, fly); });
    else if (/^\d{5}$/.test(key)) select({ kind: "mun", key }, fly);
  }

  /** Remember the map position and selected place in this browser, for the next visit. */
  function remember(): void {
    const c = atlas.map.getCenter();
    saveView({ lng: c.lng, lat: c.lat, zoom: atlas.map.getZoom(), place: state.sel?.key });
  }

  function tooltip(props: Props | null, kind: Kind, point: { x: number; y: number }): void {
    const tip = $("tooltip");
    if (!props || isMobile()) { tip.hidden = true; return; }
    const l = placeLabel(ctx, kind, props);
    const v = props[state.lens];
    tip.innerHTML = `<strong>${esc(l.name)}</strong>${l.context ? ` <span class="muted">· ${esc(l.context)}</span>` : ""}`
      + `<br>${esc(formatValue(typeof v === "number" ? v : null, lens(), state.lang))}`
      + (kind === "city" ? `<div class="muted tip-size">${esc(t("card.cityTitle", state.lang))}</div>` : "");
    tip.hidden = false;
    const box = $("map").getBoundingClientRect();
    tip.style.left = `${Math.min(point.x + 14, box.width - tip.offsetWidth - 8)}px`;
    tip.style.top = `${Math.min(point.y + 14, box.height - tip.offsetHeight - 8)}px`;
  }

  // --- wiring --------------------------------------------------------------------
  $("lang-btn").addEventListener("click", () => setLang(state.lang === "sr" ? "en" : "sr"));
  $("script-btn").addEventListener("click", () => {
    state.cyr = !state.cyr;
    localStorage.setItem("pismo", state.cyr ? "cyr" : "lat");
    applyScript();
    syncUrl();
  });
  $("ghost-chip").addEventListener("click", () => void toggleGhosts($("ghost-chip").getAttribute("aria-pressed") !== "true"));
  $("time-play").addEventListener("click", play);
  $<HTMLInputElement>("time-range").addEventListener("input", (e) => {
    stopPlay();
    void setLens(`y${YEARS[Number((e.target as HTMLInputElement).value)]}`);
  });
  void getJSON<HistoryFile>("data/history.json").then((h) => { historyFile = h; drawHistory(); }).catch(() => undefined);
  $("nav-serbia").addEventListener("click", () => atlas.goTo(BALKANS));
  // Start over: the app as on a first visit (Serbia, no place, default indicator, normal view, no extra layers).
  // Language and script are personal choices and stay.
  let startedOver = false; // a click before the page has finished loading must not be undone by the link's place
  $("reset-btn").addEventListener("click", () => {
    startedOver = true;
    stopPlay();
    const search = $<HTMLInputElement>("search");
    search.value = "";
    search.dispatchEvent(new Event("input"));
    if ($("ghost-chip").getAttribute("aria-pressed") === "true") void toggleGhosts(false);
    if (state.view !== "auto") setView("auto");
    select(null, false);
    void setLens("density");
    atlas.goTo(BALKANS);
    if (isMobile()) sheet.set("peek");
  });
  setupSearch($<HTMLInputElement>("search"), $<HTMLUListElement>("search-results"), ctx, () => state.lang, (code) => {
    select({ kind: code.length === 5 ? "mun" : "dis", key: code }, true);
    if (isMobile()) sheet.set("peek"); // show the place on the map; its value stays in the bar
  });
  // Phone options menu (view, regions, relief): one ⋯ button instead of a second row of chips.
  const mapTop = document.querySelector<HTMLElement>(".map-top")!;
  const setMenu = (open: boolean) => { mapTop.classList.toggle("open", open); $("more-btn").setAttribute("aria-expanded", String(open)); };
  $("more-btn").addEventListener("click", (e) => { e.stopPropagation(); setMenu(!mapTop.classList.contains("open")); });
  $("map-ui").addEventListener("click", (e) => { if ((e.target as HTMLElement).closest(".chip")) setMenu(false); });
  document.addEventListener("click", (e) => { if (!mapTop.contains(e.target as Node)) setMenu(false); });
  const syncRelief = () => $("relief-chip").setAttribute("aria-pressed", String(atlas.reliefOn()));
  $("relief-chip").addEventListener("click", () => { atlas.setRelief(!atlas.reliefOn()); syncRelief(); });
  syncRelief();

  await groups.ensure("mun", lens().group, muns.features);
  ctx.muns = buildLayerData(muns.features, meta.lenses, "c");
  drawChrome();
  drawPanel();
  setupMobileNotice($("mobile-notice"), $<HTMLButtonElement>("mn-continue"), isMobile());
  await atlas.ready;
  applyScript();
  if (state.view === "lights") void ensureLights();
  atlas.setLens(lens());
  atlas.setView(state.view);
  atlas.map.on("moveend", loadFiner);
  atlas.map.on("moveend", remember);
  loadFiner();
  // Reopen the place from a shared link (flying to it unless the link also fixes the view),
  // or the place remembered in this browser (the camera is already where it was).
  if (startedOver) { /* the visitor already chose to start over */ }
  else if (url.place) openPlace(url.place, !sharedView);
  else if (saved?.place) openPlace(saved.place, false);
  document.body.classList.add("ready");
}

boot().catch((err: unknown) => {
  console.error(err);
  const el = document.getElementById("card");
  if (el) el.innerHTML = `<p class="card-empty">⚠️ ${esc(err instanceof Error ? err.message : String(err))}</p>`;
});
