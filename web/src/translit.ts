/**
 * Serbian Latin -> Cyrillic, one-to-one (lj, nj, dž are single letters), and a page-wide switch that keeps
 * every text node in Cyrillic while it is on. Names and words that are not Serbian stay in Latin.
 */
const PAIRS: [string, string][] = [
  ["Dž", "Џ"], ["DŽ", "Џ"], ["dž", "џ"], ["Lj", "Љ"], ["LJ", "Љ"], ["lj", "љ"], ["Nj", "Њ"], ["NJ", "Њ"], ["nj", "њ"],
];
const SINGLE: Record<string, string> = {
  A: "А", B: "Б", V: "В", G: "Г", D: "Д", Đ: "Ђ", E: "Е", Ž: "Ж", Z: "З", I: "И", J: "Ј", K: "К", L: "Л", M: "М", N: "Н",
  O: "О", P: "П", R: "Р", S: "С", T: "Т", Ć: "Ћ", U: "У", F: "Ф", H: "Х", C: "Ц", Č: "Ч", Š: "Ш",
};
for (const [k, v] of Object.entries({ ...SINGLE })) SINGLE[k.toLowerCase()] = v.toLowerCase();

/** Words kept in Latin: names of projects, tools and sources, and anything with letters Serbian does not use. */
const KEEP = new Set(["Copernicus", "OpenStreetMap", "Hexpaña", "Karpathy", "usaciv", "Claude", "Anthropic", "GitHub", "MIT",
  "DOI", "MapLibre", "Mapterhorn", "Zenodo", "CC", "BY", "GLO-90", "DEM", "OSM", "PNG", "URL", "Opus", "Code", "Vite", "GoatCounter"]);
const FOREIGN = /[qwxyñQWXY]/;

function word(w: string): string {
  if (KEEP.has(w) || FOREIGN.test(w)) return w;
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const two = w.slice(i, i + 2);
    const pair = PAIRS.find(([l]) => l === two);
    if (pair) { out += pair[1]; i++; continue; }
    out += SINGLE[w[i]] ?? w[i];
  }
  return out;
}

/** Transliterate running text; web addresses and e-mail stay as they are. */
export function toCyrillic(s: string): string {
  return s.replace(/https?:\/\/\S+|\S+@\S+|[\p{L}\-]+/gu, (m) => (/^https?:|@/.test(m) ? m : word(m)));
}

const ATTRS = ["placeholder", "title", "aria-label"];
const SKIP = "script, style, .mono, [translate='no']";

function convert(root: Node): void {
  const el = root.nodeType === Node.ELEMENT_NODE ? (root as Element) : root.parentElement;
  if (!el || el.closest(SKIP)) return;
  if (root.nodeType === Node.TEXT_NODE) {
    const v = root.nodeValue ?? "";
    const c = toCyrillic(v);
    if (c !== v) root.nodeValue = c;
    return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = root; n; n = walker.nextNode()) {
    if (n.nodeType === Node.ELEMENT_NODE) {
      const e = n as Element;
      if (e.matches(SKIP)) continue;
      for (const a of ATTRS) {
        const v = e.getAttribute(a);
        if (v) { const c = toCyrillic(v); if (c !== v) e.setAttribute(a, c); }
      }
    } else if (!(n.parentElement?.closest(SKIP))) {
      const v = n.nodeValue ?? "";
      const c = toCyrillic(v);
      if (c !== v) n.nodeValue = c;
    }
  }
}

/** Keeps the page in Cyrillic while on: everything already there now, and everything drawn later. */
export class CyrillicPage {
  private obs: MutationObserver;
  private on = false;
  constructor(private root: HTMLElement) {
    this.obs = new MutationObserver((records) => {
      this.obs.disconnect();
      for (const r of records) {
        if (r.type === "characterData") convert(r.target);
        else if (r.type === "attributes") convert(r.target);
        else r.addedNodes.forEach(convert);
      }
      this.watch();
    });
  }
  private watch(): void {
    this.obs.observe(this.root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (on) { convert(this.root); this.watch(); } else this.obs.disconnect();
  }
  get enabled(): boolean { return this.on; }
}
