import { t } from "./i18n";
import type { Lang, Lens } from "./types";

const LOCALE: Record<Lang, string> = { sr: "sr-Latn-RS", en: "en-GB" };
const MINUS = "−";

const UNITS: Record<string, Record<Lang, (n: string) => string>> = {
  per_km2: { sr: (n) => `${n} st./km²`, en: (n) => `${n} people/km²` },
  m: { sr: (n) => `${n} m`, en: (n) => `${n} m` },
  pct: { sr: (n) => `${n}%`, en: (n) => `${n}%` },
  years: { sr: (n) => `${n} god.`, en: (n) => `${n} years` },
  people: { sr: (n) => `${n} osoba`, en: (n) => `${n} people` },
  per100: { sr: (n) => `${n} na 100`, en: (n) => `${n} per 100` },
  rsd: { sr: (n) => `${n} din.`, en: (n) => `RSD ${n}` },
};

export function formatNumber(v: number, decimals: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    .format(v)
    .replace("-", MINUS);
}

export function formatInt(v: number, lang: Lang): string {
  return formatNumber(Math.round(v), 0, lang);
}

/** An indicator's value with its unit; a missing value reads "no data", never 0. */
export function formatValue(v: number | null | undefined, lens: Lens, lang: Lang, withUnit = true): string {
  if (v === null || v === undefined || Number.isNaN(v)) return t("nodata", lang);
  let n = formatNumber(v, lens.decimals, lang);
  if (lens.scale === "diverging" && v > 0) n = "+" + n;
  if (!withUnit) return n;
  const unit = UNITS[lens.unit];
  return unit ? unit[lang](n) : n;
}
