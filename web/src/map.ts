import {
  AttributionControl, Map as MLMap, NavigationControl, setWorkerUrl,
  type ExpressionSpecification, type GeoJSONSourceSpecification, type LngLatBoundsLike, type PaddingOptions,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { baseStyle, FIRST_LABEL_LAYER, LABEL_LAYERS, labelField, PILL, pillImage } from "./basemap";
import { fillColorExpression, zoomStops } from "./scale";
import type { Domain, Kind, Lang, Lens, Props, Selection, View } from "./types";

setWorkerUrl(workerUrl);

type FC = GeoJSONSourceSpecification["data"];

/** Serbia, Kosovo and Metohija (no 2022 census data) included. */
export const SERBIA: LngLatBoundsLike = [[18.8, 41.83], [23.05, 46.2]];
/** The home view: the Balkans, centred on Serbia (21.0E, 44.0N), so every neighbour shows around it. */
export const BALKANS: LngLatBoundsLike = [[15.0, 40.0], [27.0, 48.0]];
/** How far the map can pan and zoom out: room to keep Serbia central beside the panel, and no further. */
export const REGION: LngLatBoundsLike = [[8.5, 36.0], [33.5, 51.5]];

const FILL = 0.94;
const ZD0 = 9.2; // settlements start fading in
const ZD1 = 9.8;
const ZDMID = (ZD0 + ZD1) / 2;
const ZC0 = 11.0; // 1 km grid cells start fading in
const ZC1 = 11.6; // 1 km grid cells fully in
const ZCMID = (ZC0 + ZC1) / 2;
const SOURCE: Record<Kind, string> = { mun: "muns", dis: "districts", city: "cities" };
const BORDER_OPACITY = 0.55;

/** Open terrain tiles (terrarium-encoded) for the shaded relief; no key needed. */
const RELIEF_TILES = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp";
const RELIEF_ATTRIBUTION = '<a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Relieve / Relief: Mapterhorn</a>';
const MOUNTAIN_ICON =
  '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2 16 7.5 6l3.2 5.6L13 8l5 8z" fill="currentColor"/></svg>';

/** Opacity of a layer kind: a constant, or a ramp over a zoom range. */
type Base = number | { z0: number; z1: number; from: 0 | 1; to: 0 | 1 };
const DIM = 0.16;

export interface AtlasOptions {
  container: HTMLElement;
  muns: FC;
  boundaries: FC;
  lang: Lang;
  padding: () => PaddingOptions;
  /** framing for the whole country: the first view and the Serbia button */
  homePadding: () => PaddingOptions;
  /** open here instead of framing Serbia (the last view remembered in this browser) */
  initialView?: { center: [number, number]; zoom: number };
  onSelect: (sel: Selection | null, props: Props | null) => void;
  onHover: (props: Props | null, kind: Kind, point: { x: number; y: number }) => void;
  onActiveChange: (kind: Kind) => void;
  /** a disappearing village's dot under the pointer (props null: none) */
  onGhostHover?: (props: Props | null, point: { x: number; y: number }) => void;
}

/** Night lights: dot size and colour from the people living in each 1 km cell (withheld cells: -1, a token size). */
const LIGHT_P: ExpressionSpecification = ["max", ["to-number", ["get", "p"]], 3];
const LIGHT_F: ExpressionSpecification = ["min", 1.5, ["sqrt", ["/", LIGHT_P, 1200]]];
const LIGHT_COLOR: ExpressionSpecification = ["interpolate", ["linear"], LIGHT_P, 3, "#8a5214", 60, "#d0841f", 500, "#f4b846", 3000, "#ffe7a6", 15000, "#ffffff"];
const NIGHT = "#0c1015";

export class AtlasMap {
  readonly map: MLMap;
  readonly ready: Promise<void>;
  private lens: Lens | null = null;
  private view: View = "auto";
  private citiesLoaded = false;
  private districtsLoaded = false;
  /** legend hover: the value range to keep bright */
  private range: [number, number] | null = null;
  private hovered: { kind: Kind; id: number } | null = null;
  private lastActive: Kind = "mun";
  private sel: Selection | null = null;
  private relief = localStorage.getItem("relief") !== "0";
  private lightsLoaded = false;
  private ghostsLoaded = false;
  private ghostsOn = false;
  private reliefBtn = document.createElement("button");

  constructor(private o: AtlasOptions) {
    this.map = new MLMap({
      container: o.container,
      style: baseStyle(),
      ...(o.initialView
        ? { center: o.initialView.center, zoom: o.initialView.zoom }
        : { bounds: BALKANS, fitBoundsOptions: { padding: o.homePadding() } }),
      hash: true,
      maxBounds: REGION,
      minZoom: 3.5,
      maxZoom: 12.5,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
    });
    this.map.touchZoomRotate.disableRotation();
    this.map.on("styleimagemissing", (e) => {
      if (e.id !== PILL || this.map.hasImage(PILL)) return;
      const { data, options } = pillImage();
      this.map.addImage(PILL, data, options);
    });
    this.map.addControl(new AttributionControl({ compact: true, customAttribution: ["Podaci / Data: RZS", RELIEF_ATTRIBUTION] }), "bottom-right");
    this.map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    this.map.addControl({ onAdd: () => this.reliefControl(), onRemove: () => this.reliefBtn.parentElement?.remove() }, "top-right");
    let warned = false;
    this.map.on("error", (e) => {
      if (!warned) console.warn("Basemap unavailable; data layers still work.", (e as unknown as { error?: { message?: string } }).error?.message);
      warned = true;
    });
    this.ready = new Promise((resolve) => this.map.once("load", () => { this.addBaseLayers(); this.bindEvents(); resolve(); }));
  }

  private addBaseLayers(): void {
    const m = this.map;
    m.addImage("hatch", hatchImage(), { pixelRatio: 2 });
    m.addSource("muns", { type: "geojson", data: this.o.muns });
    m.addSource("bounds", { type: "geojson", data: this.o.boundaries });
    m.addSource("nodata-area", { type: "geojson", data: "data/nodata.geojson" });
    m.addSource("countries", { type: "geojson", data: "data/countries.geojson" });
    const before = FIRST_LABEL_LAYER;
    // the countries around Serbia, for context (Natural Earth): plain land with their borders
    m.addLayer({ id: "nb-fill", type: "fill", source: "countries", paint: { "fill-color": "#e4e1d8" } }, before);
    m.addLayer({ id: "nb-line", type: "line", source: "countries", layout: { "line-join": "round" },
      paint: { "line-color": "rgba(11,11,11,0.3)", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 9, 1.2] } }, before);
    m.addLayer({ id: "mun-fill", type: "fill", source: "muns", paint: { "fill-color": "#e1e0d9" } }, before);
    m.addLayer({ id: "mun-nodata", type: "fill", source: "muns", filter: ["boolean", false], paint: { "fill-pattern": "hatch" } }, before);
    m.addLayer({
      id: "mun-line", type: "line", source: "muns",
      paint: { "line-color": "#fcfcfb", "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.3, 10, 0.8, 12, 1.2] },
    }, before);
    // Kosovo and Metohija: no 2022 census data, shown in the "no data" grey with hatching
    m.addLayer({ id: "nodata-fill", type: "fill", source: "nodata-area", paint: { "fill-color": "#e1e0d9" } }, before);
    m.addLayer({ id: "nodata-hatch", type: "fill", source: "nodata-area", paint: { "fill-pattern": "hatch" } }, before);
    m.addLayer({ id: "nodata-line", type: "line", source: "nodata-area", paint: { "line-color": "rgba(11,11,11,0.35)", "line-width": 0.8 } }, before);
    // Relief shading sits over the data fills (under borders and labels), so it reads through every colour.
    m.addSource("dem", { type: "raster-dem", tiles: [RELIEF_TILES], tileSize: 512, encoding: "terrarium", maxzoom: 12 });
    m.addLayer({
      id: "relief", type: "hillshade", source: "dem",
      layout: { visibility: this.relief ? "visible" : "none" },
      paint: {
        "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 10, 0.32],
        "hillshade-illumination-direction": 315,
        "hillshade-shadow-color": "rgba(11, 11, 11, 0.5)",
        "hillshade-highlight-color": "rgba(255, 255, 255, 0.38)",
        "hillshade-accent-color": "rgba(11, 11, 11, 0.12)",
      },
    }, before);
    m.addLayer({
      id: "prov-line", type: "line", source: "bounds", filter: ["==", ["get", "l"], "area"],
      paint: { "line-color": "rgba(11,11,11,0.22)", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 9, 1] },
    }, before);
    // Region borders: a light casing under a dark line, so they read over pale and dark fills alike.
    m.addLayer({
      id: "ca-casing", type: "line", source: "bounds", filter: ["==", ["get", "l"], "region"],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#fcfcfb", "line-opacity": 0.85, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 2.2, 7, 3.6, 10, 5] },
    }, before);
    m.addLayer({
      id: "ca-line", type: "line", source: "bounds", filter: ["==", ["get", "l"], "region"],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#0b0b0b", "line-opacity": 0.82, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.9, 7, 1.5, 10, 2.2] },
    }, before);
    m.addLayer(hoverLayer("mun-hover", "muns"), before);
    m.addLayer(selLayer("mun-sel", "muns"), before);
  }

  /** New lens values were merged into a layer's features: hand the source its data again. */
  refreshData(kind: Kind, data: FC): void {
    (this.map.getSource(SOURCE[kind]) as { setData?: (d: FC) => void } | undefined)?.setData?.(data);
  }

  /** Adds the 1 km grid cells (loaded when the map first zooms in far enough). */
  setCities(data: FC): void {
    if (this.citiesLoaded) return;
    const m = this.map;
    m.addSource("cities", { type: "geojson", data });
    m.addLayer({ id: "city-fill", type: "fill", source: "cities", paint: { "fill-color": "#e1e0d9", "fill-opacity": 0 } }, "relief");
    m.addLayer({ id: "city-nodata", type: "fill", source: "cities", filter: ["boolean", false], paint: { "fill-pattern": "hatch", "fill-opacity": 0 } }, "relief");
    m.addLayer({
      id: "city-gap", type: "line", source: "cities",
      paint: { "line-color": "#fcfcfb", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.25, 12, 1], "line-opacity": 0 },
    }, "relief");
    m.addLayer(hoverLayer("city-hover", "cities"), "mun-hover");
    m.addLayer(selLayer("city-sel", "cities"), FIRST_LABEL_LAYER);
    this.citiesLoaded = true;
    if (this.lens) this.setLens(this.lens);
    this.applySelection();
    this.checkActive();
  }

  /** Settlements, with their names as small labels. */
  setDistricts(data: FC, labels: FC): void {
    if (this.districtsLoaded) return;
    const m = this.map;
    m.addSource("districts", { type: "geojson", data });
    m.addSource("district-labels", { type: "geojson", data: labels });
    const under = this.firstLayer("city-fill");
    m.addLayer({ id: "dis-fill", type: "fill", source: "districts", paint: { "fill-color": "#e1e0d9", "fill-opacity": 0 } }, under);
    m.addLayer({ id: "dis-nodata", type: "fill", source: "districts", filter: ["boolean", false], paint: { "fill-pattern": "hatch", "fill-opacity": 0 } }, under);
    // Borders stay above the 1 km cells, so you can see where each settlement ends.
    m.addLayer({
      id: "dis-border", type: "line", source: "districts", layout: { "line-join": "round" },
      paint: { "line-color": "#0b0b0b", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.8, 12, 1.6], "line-opacity": 0 },
    }, "prov-line");
    m.addLayer(hoverLayer("dis-hover", "districts"), "mun-hover");
    m.addLayer(selLayer("dis-sel", "districts"), FIRST_LABEL_LAYER);
    m.addLayer({
      id: "dis-label", type: "symbol", source: "district-labels", minzoom: ZD0,
      layout: {
        "text-field": ["get", "n"], "text-font": ["Noto Sans Italic"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 9, 11, 12, 13],
        "symbol-sort-key": ["-", 0, ["to-number", ["get", "pop"]]], "text-padding": 3,
        "icon-image": PILL, "icon-text-fit": "both", "icon-text-fit-padding": [1, 5, 1, 5],
      },
      paint: { "text-color": "#33322f", "text-opacity": 0, "icon-opacity": 0 },
    }, FIRST_LABEL_LAYER);
    this.districtsLoaded = true;
    if (this.lens) this.setLens(this.lens);
    else this.applyOpacity();
    this.applySelection();
    this.checkActive();
  }

  /** The first of these layers that exists, else the relief layer (fills go under it). */
  private firstLayer(...ids: string[]): string {
    return ids.find((id) => this.map.getLayer(id)) ?? "relief";
  }

  private cityOn(): boolean {
    return this.citiesLoaded && this.view === "auto";
  }

  /** Settlements are drawn in Auto, for indicators that have settlement data (not wages). */
  private disOn(): boolean {
    return this.districtsLoaded && this.view === "auto" && (this.lens?.coverage.dis ?? 0) > 0;
  }

  private ghostAt(point: { x: number; y: number }): Props | null {
    if (!this.ghostsOn || !this.map.getLayer("ghost-dot")) return null;
    const box: [[number, number], [number, number]] = [[point.x - 4, point.y - 4], [point.x + 4, point.y + 4]];
    return (this.map.queryRenderedFeatures(box, { layers: ["ghost-dot"] })[0]?.properties as Props) ?? null;
  }

  /** The layers that can be under a point at this zoom, topmost first. */
  private stack(): Kind[] {
    if (this.view === "lights") return ["mun"]; // invisible, but a click still opens the place
    const z = this.map.getZoom();
    const kinds: Kind[] = [];
    if (this.cityOn() && z >= ZCMID) kinds.push("city");
    if (this.disOn() && z >= ZDMID) kinds.push("dis");
    kinds.push("mun");
    return kinds;
  }

  /** The feature under a point: the topmost layer that has one there. */
  private featureAt(point: { x: number; y: number }): { kind: Kind; props: Props; id: number } | null {
    for (const kind of this.stack()) {
      const layer = `${kind}-fill`;
      if (!this.map.getLayer(layer)) continue;
      const f = this.map.queryRenderedFeatures([point.x, point.y], { layers: [layer] })[0];
      if (f) return { kind, props: f.properties as Props, id: Number(f.id) };
    }
    return null;
  }

  private bindEvents(): void {
    const m = this.map;
    m.on("click", (e) => {
      const g = this.ghostAt(e.point);
      if (g) return this.o.onSelect({ kind: "dis", key: String(g.c) }, null);
      const f = this.featureAt(e.point);
      if (!f) return this.o.onSelect(null, null);
      this.o.onSelect({ kind: f.kind, key: String(f.kind === "city" ? f.props.h : f.props.c) }, f.props);
    });
    m.on("mousemove", (e) => {
      const g = this.ghostAt(e.point);
      this.o.onGhostHover?.(g, e.point);
      if (g) { m.getCanvas().style.cursor = "pointer"; this.setHover(null); this.o.onHover(null, "mun", e.point); return; }
      const f = this.featureAt(e.point);
      this.setHover(f ? { kind: f.kind, id: f.id } : null);
      m.getCanvas().style.cursor = f ? "pointer" : "";
      this.o.onHover(f ? f.props : null, f?.kind ?? "mun", e.point);
    });
    m.getCanvas().addEventListener("mouseleave", () => { this.setHover(null); this.o.onHover(null, "mun", { x: 0, y: 0 }); });
    m.on("zoomend", () => this.checkActive());
    m.on("zoom", () => this.checkActive());
  }

  private setHover(h: { kind: Kind; id: number } | null): void {
    const src = (k: Kind) => SOURCE[k];
    if (this.hovered && (!h || h.id !== this.hovered.id || h.kind !== this.hovered.kind)) {
      this.map.setFeatureState({ source: src(this.hovered.kind), id: this.hovered.id }, { hover: false });
    }
    if (h) this.map.setFeatureState({ source: src(h.kind), id: h.id }, { hover: true });
    this.hovered = h;
  }

  private checkActive(): void {
    const a = this.active();
    if (a !== this.lastActive) {
      this.lastActive = a;
      this.setHover(null);
      this.o.onActiveChange(a);
    }
  }

  /** The layer the legend and the colour scale follow at the current zoom. */
  active(): Kind {
    return this.stack()[0];
  }

  setLens(lens: Lens): void {
    this.lens = lens;
    const m = this.map;
    const nodata: ExpressionSpecification = ["==", ["get", lens.id], null];
    for (const [kind, loaded] of [["mun", true], ["dis", this.districtsLoaded], ["city", this.citiesLoaded]] as const) {
      if (!loaded) continue;
      m.setPaintProperty(`${kind}-fill`, "fill-color", this.colorOf(lens, kind));
      m.setFilter(`${kind}-nodata`, nodata);
    }
    this.range = null;
    this.applyOpacity();
  }

  /**
   * A layer's colour: its own scale, cross-fading to the scale of each finer layer that appears above it
   * (settlements, then 1 km cells), so everything on screen reads with one legend.
   */
  private colorOf(lens: Lens, own: Kind): ExpressionSpecification {
    const steps: [number, number, Kind][] = [];
    if (own === "mun" && this.disOn()) steps.push([ZD0, ZD1, "dis"]);
    if (own !== "city" && this.cityOn()) steps.push([ZC0, ZC1, "city"]);
    const expr = (k: Kind) => fillColorExpression(lens, lens.domain[k] as Domain);
    if (!steps.length) return expr(own) as ExpressionSpecification;
    const pairs: [number, unknown[]][] = [[steps[0][0], expr(own)]];
    steps.forEach(([, z1, k], i) => {
      pairs.push([z1, expr(k)]);
      if (steps[i + 1]) pairs.push([steps[i + 1][0], expr(k)]);
    });
    return zoomStops(pairs) as ExpressionSpecification;
  }

  setView(view: View): void {
    this.view = view;
    if (this.lens) this.setLens(this.lens); // the colour blend depends on the view
    else this.applyOpacity();
    this.applyNight();
    this.checkActive();
  }

  /** The 1 km cells as points ({p: people, -1 withheld}), drawn only in the Night lights view. */
  setLights(data: FC): void {
    if (this.lightsLoaded) return;
    const m = this.map;
    m.addSource("lights", { type: "geojson", data });
    const r = (k: number): ExpressionSpecification => ["interpolate", ["exponential", 2], ["zoom"],
      5, ["+", 0.35 * k, ["*", 1.1 * k, LIGHT_F]], 12, ["+", 1.5 * k, ["*", 30 * k, LIGHT_F]]];
    m.addLayer({ id: "lights-glow", type: "circle", source: "lights", layout: { visibility: "none" },
      paint: { "circle-radius": r(3.2), "circle-color": LIGHT_COLOR, "circle-blur": 1, "circle-opacity": 0.28 } }, FIRST_LABEL_LAYER);
    m.addLayer({ id: "lights-dot", type: "circle", source: "lights", layout: { visibility: "none" },
      paint: { "circle-radius": r(1), "circle-color": LIGHT_COLOR, "circle-blur": 0.35,
        "circle-opacity": ["interpolate", ["linear"], LIGHT_P, 3, 0.55, 500, 0.9, 3000, 1] } }, FIRST_LABEL_LAYER);
    this.lightsLoaded = true;
    this.applyNight();
  }

  /** Dark map with the lights on, or back to the day map. */
  private applyNight(): void {
    const m = this.map;
    const night = this.view === "lights";
    if (!m.getLayer("mun-fill")) return;
    if (night && !m.getLayer("night-bg")) m.addLayer({ id: "night-bg", type: "background", paint: { "background-color": NIGHT } }, "nb-fill");
    if (m.getLayer("night-bg")) m.setLayoutProperty("night-bg", "visibility", night ? "visible" : "none");
    for (const id of ["lights-glow", "lights-dot"]) if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", night ? "visible" : "none");
    m.setPaintProperty("nodata-fill", "fill-color", night ? "#161b22" : "#e1e0d9");
    m.setPaintProperty("nb-fill", "fill-color", night ? "#12161c" : "#e4e1d8");
    m.setPaintProperty("nb-line", "line-color", night ? "rgba(255,255,255,0.18)" : "rgba(11,11,11,0.3)");
    m.setPaintProperty("nodata-hatch", "fill-opacity", night ? 0.1 : 1);
    m.setPaintProperty("nodata-line", "line-color", night ? "rgba(255,255,255,0.25)" : "rgba(11,11,11,0.35)");
    m.setPaintProperty("prov-line", "line-color", night ? "rgba(255,255,255,0.10)" : "rgba(11,11,11,0.22)");
    m.setPaintProperty("ca-line", "line-color", night ? "rgba(255,255,255,0.35)" : "#0b0b0b");
    m.setPaintProperty("ca-casing", "line-opacity", night ? 0 : 0.85);
    m.setLayoutProperty("relief", "visibility", this.relief && !night ? "visible" : "none");
    for (const id of ["mun-sel", "dis-sel", "city-sel"]) if (m.getLayer(id)) m.setPaintProperty(id, "line-color", night ? "#ffffff" : "#0b0b0b");
    document.body.classList.toggle("night", night);
  }

  /** Disappearing villages as dots ({c: settlement key, n: name, ...}). */
  setGhosts(data: FC): void {
    if (this.ghostsLoaded) return;
    this.map.addLayer({
      id: "ghost-dot", type: "circle", source: { type: "geojson", data } as never, layout: { visibility: this.ghostsOn ? "visible" : "none" },
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, 2.6, 10, 5.5, 12, 7],
        "circle-color": ["case", ["==", ["get", "now"], 0], "#3b2a20", "#fcfcfb"],
        "circle-stroke-color": "#3b2a20", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 6, 1, 10, 1.6],
      },
    }, FIRST_LABEL_LAYER);
    this.ghostsLoaded = true;
  }

  showGhosts(on: boolean): void {
    this.ghostsOn = on;
    if (this.map.getLayer("ghost-dot")) this.map.setLayoutProperty("ghost-dot", "visibility", on ? "visible" : "none");
  }

  /** The relief on/off button, under the zoom buttons. */
  private reliefControl(): HTMLElement {
    const box = document.createElement("div");
    box.className = "maplibregl-ctrl maplibregl-ctrl-group relief-ctrl";
    const b = this.reliefBtn;
    b.type = "button";
    b.innerHTML = MOUNTAIN_ICON;
    b.setAttribute("aria-pressed", String(this.relief));
    b.addEventListener("click", () => this.setRelief(!this.relief));
    box.appendChild(b);
    return box;
  }

  setRelief(on: boolean): void {
    this.relief = on;
    localStorage.setItem("relief", on ? "1" : "0");
    this.reliefBtn.setAttribute("aria-pressed", String(on));
    if (this.map.getLayer("relief")) this.map.setLayoutProperty("relief", "visibility", on && this.view !== "lights" ? "visible" : "none");
  }

  reliefOn(): boolean {
    return this.relief;
  }

  setReliefLabel(label: string): void {
    this.reliefBtn.title = label;
    this.reliefBtn.setAttribute("aria-label", label);
  }

  setLang(lang: Lang, cyr = false): void {
    for (const id of LABEL_LAYERS) if (this.map.getLayer(id)) this.map.setLayoutProperty(id, "text-field", labelField(lang, cyr));
  }

  /** Dim everything outside [lo, hi) (legend hover); null clears. */
  highlight(range: [number, number] | null): void {
    this.range = range;
    this.applyOpacity();
  }

  select(sel: Selection | null): void {
    this.sel = sel;
    this.applySelection();
  }

  private applySelection(): void {
    const s = this.sel;
    this.map.setFilter("mun-sel", s?.kind === "mun" ? ["==", ["get", "c"], s.key] : ["boolean", false]);
    if (this.citiesLoaded) this.map.setFilter("city-sel", s?.kind === "city" ? ["==", ["get", "h"], s.key] : ["boolean", false]);
    if (this.districtsLoaded) this.map.setFilter("dis-sel", s?.kind === "dis" ? ["==", ["get", "c"], s.key] : ["boolean", false]);
  }

  fitBbox(bbox: [number, number, number, number], maxZoom = 10.5): void {
    this.map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: this.o.padding(), maxZoom, duration: 900 });
  }

  goTo(bounds: LngLatBoundsLike): void {
    this.map.fitBounds(bounds, { padding: this.o.homePadding(), duration: 900 });
  }

  /** Base visibility of a layer kind for the current view: a constant or a zoom ramp. */
  private base(kind: Kind): Base {
    if (this.view === "lights") return 0;
    if (kind === "city") return this.cityOn() ? { z0: ZC0, z1: ZC1, from: 0, to: 1 } : 0;
    if (kind === "dis") return this.disOn() ? { z0: ZD0, z1: ZD1, from: 0, to: 1 } : 0;
    return 1; // municipalities: always under everything
  }

  private opacity(kind: Kind, peak: number, dataDriven: boolean): ExpressionSpecification | number {
    let v: ExpressionSpecification | number = peak;
    if (dataDriven && this.range && this.lens) {
      const g: ExpressionSpecification = ["to-number", ["get", this.lens.id]];
      const [a, b] = this.range.map((x) => (Number.isFinite(x) ? x : Math.sign(x) * 1e15));
      v = ["case", ["all", ["!=", ["get", this.lens.id], null], [">=", g, a], ["<", g, b]], peak, peak * DIM];
    } else if (this.range) {
      v = peak * DIM;
    }
    const base = this.base(kind);
    if (typeof base === "number") return base === 0 ? 0 : v;
    return ["interpolate", ["linear"], ["zoom"], base.z0, base.from ? v : 0, base.z1, base.to ? v : 0] as ExpressionSpecification;
  }

  private applyOpacity(): void {
    const m = this.map;
    const set = (id: string, prop: Parameters<MLMap["setPaintProperty"]>[1], v: ExpressionSpecification | number) => {
      if (m.getLayer(id)) m.setPaintProperty(id, prop, v);
    };
    set("mun-fill", "fill-opacity", this.opacity("mun", FILL, true));
    set("mun-nodata", "fill-opacity", this.opacity("mun", FILL, false));
    set("mun-line", "line-opacity", this.opacity("mun", 1, false));
    set("dis-fill", "fill-opacity", this.opacity("dis", FILL, true));
    set("dis-nodata", "fill-opacity", this.opacity("dis", FILL, false));
    set("city-fill", "fill-opacity", this.opacity("city", FILL, true));
    set("city-nodata", "fill-opacity", this.opacity("city", FILL, false));
    set("city-gap", "line-opacity", this.opacity("city", 1, false));
    // Settlement borders and names help you find your way in every view and for every indicator,
    // even where districts are not drawn as fills.
    const showDis = this.districtsLoaded;
    const ramp = (peak: number): ExpressionSpecification | number =>
      showDis && this.view !== "lights" ? (["interpolate", ["linear"], ["zoom"], ZD0, 0, ZD1, peak] as ExpressionSpecification) : 0;
    set("dis-border", "line-opacity", ramp(BORDER_OPACITY));
    set("dis-label", "text-opacity", ramp(1));
    set("dis-label", "icon-opacity", ramp(1));
  }
}

function hoverLayer(id: string, source: string) {
  return {
    id, type: "line" as const, source,
    paint: {
      "line-color": "#0b0b0b",
      "line-width": 1.6,
      "line-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.75, 0] as ExpressionSpecification,
    },
  };
}

function selLayer(id: string, source: string) {
  return {
    id, type: "line" as const, source, filter: ["boolean", false] as ExpressionSpecification,
    paint: { "line-color": "#0b0b0b", "line-width": 2.6 },
  };
}

/** Diagonal hatch for "no data": a texture, so missing never reads as a low value. */
function hatchImage(): ImageData {
  const size = 16;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f0efec";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#a9a79f";
  ctx.lineWidth = 2;
  for (const o of [-size, 0, size]) {
    ctx.beginPath();
    ctx.moveTo(o, size);
    ctx.lineTo(o + size, 0);
    ctx.stroke();
  }
  return ctx.getImageData(0, 0, size, size);
}
