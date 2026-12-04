import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/ibm-plex-sans";
import "./styles.css";
import { ABOUT, type AboutKey } from "./about-text";
import { esc } from "./context";
import { formatInt, formatNumber, formatValue } from "./format";
import { detectLang, t } from "./i18n";
import type { Lang, Meta } from "./types";
import { readState } from "./url";
import { groupLenses } from "./profile";
import { CyrillicPage } from "./translit";

function fill(s: string, vars: Record<string, string>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => esc(vars[k] ?? `{${k}}`));
}

const cyrPage = new CyrillicPage(document.body);

function render(meta: Meta, lang: Lang): void {
  const A = (k: AboutKey) => ABOUT[lang][k];
  const date = new Intl.DateTimeFormat(lang === "sr" ? "sr-Latn-RS" : "en-GB", { dateStyle: "long" }).format(new Date(meta.generated));
  const vars = {
    muns: formatInt(meta.totals.municipalities, lang),
    dcount: formatInt(meta.districts.count, lang),
    cities: formatInt(meta.city.count, lang),
    ghosts: formatInt(meta.ghosts, lang),
    pyear: String(meta.pyramid.year),
    d: date,
  };
  const P = (k: AboutKey) => `<p>${fill(A(k), vars)}</p>`;
  const src = (id: string) => meta.sources.find((s) => s.id === id);
  const lensRows = meta.lenses.map((l) => `<tr>
      <th scope="row">${esc(t(`lens.${l.id}.label` as never, lang))}</th>
      <td class="num">${l.year}</td>
      <td class="num">${esc(formatValue(l.national, l, lang))}</td>
      <td class="num">${esc(formatInt(l.coverage.mun, lang))} / ${esc(formatInt(meta.totals.municipalities, lang))}</td>
      <td>${l.sources.map((id) => src(id)).filter((s) => s).map((s) => `<a href="${esc(s!.page)}" target="_blank" rel="noopener">${esc(s!.id)}</a>`).join(", ")}</td>
    </tr>`).join("");
  // indicators in short: one line per group (the time machine's nine years as one entry)
  const indicatorList = groupLenses(meta.lenses).map(({ group, lenses }) => `<li><strong>${esc(t(`group.${group}` as never, lang))}</strong>: ${
    group === "history" ? esc(A("historyShort")) : lenses.map((l) => esc(t(`lens.${l.id}.label` as never, lang))).join(", ")}.</li>`).join("");
  const sourceRows = meta.sources.map((s) => `<tr>
      <td><a href="${esc(s.page)}" target="_blank" rel="noopener">${esc(lang === "sr" ? s.title_sr : s.title_en)}</a><div class="muted mono">${esc(s.id)}</div></td>
      <td>${esc(s.retrieved)}</td>
      <td class="num">${esc(formatNumber(s.bytes / 1e6, 1, lang))} MB</td>
      <td class="mono" title="${esc(s.sha256)}">${esc(s.sha256.slice(0, 16))}…</td>
      <td>${esc(s.license)}</td>
    </tr>`).join("");

  document.documentElement.lang = lang;
  cyrPage.set(false);
  document.title = `${A("title")} · ${t("app.title", lang)}`;
  document.getElementById("about")!.innerHTML = `
    <nav class="about-nav"><a href="index.html?lang=${lang}">${esc(A("back"))}</a>
      <button id="lang-btn" class="chip" aria-label="${esc(t("lang.switchLabel", lang))}">${esc(t("lang.switch", lang))}</button></nav>
    <h1>${esc(A("title"))}</h1>
    <p class="lead">${fill(A("intro"), vars)}</p>
    <h2>${esc(A("featTitle"))}</h2><ul>${(["feat1", "feat2", "feat3", "feat4", "feat5", "feat6"] as const).map((k) => `<li>${fill(A(k), vars)}</li>`).join("")}</ul>
    <h2>${esc(A("authorTitle"))}</h2><p>${A("author")}</p>
    <h2>${esc(A("creditTitle"))}</h2><p>${A("credit")}</p>
    <h2>${esc(A("howTitle"))}</h2>${(["how1", "how2", "how3", "how4", "how5", "how6", "how7", "how8", "how10"] as const).map(P).join("")}
    <h2>${esc(A("sourcesTitle"))}</h2><ul class="refs">${A("sources")}</ul>
    <p><strong>${esc(A("lensesTitle"))}</strong></p><ul class="refs">${indicatorList}</ul>
    <details class="full-sources"><summary>${esc(A("fullLenses"))} · ${meta.lenses.length}</summary>
    <div class="table-wrap"><table class="data-table"><thead><tr>
      <th>${esc(A("colLens"))}</th><th class="num">${esc(A("colYear"))}</th><th class="num">${esc(A("colCountry"))}</th>
      <th class="num">${esc(A("colCoverage"))}</th><th>${esc(A("colSource"))}</th>
    </tr></thead><tbody>${lensRows}</tbody></table></div>
    <p class="muted table-note">${esc(A("imputedNote"))}</p></details>
    <details class="full-sources"><summary>${esc(A("fullList"))} · ${meta.sources.length}</summary><p>${esc(A("sourcesIntro"))}</p>
    <div class="table-wrap"><table class="data-table"><thead><tr>
      <th>${esc(A("colTitle"))}</th><th>${esc(A("colRetrieved"))}</th><th class="num">${esc(A("colSize"))}</th>
      <th>${esc(A("colSha"))}</th><th>${esc(A("colLicense"))}</th>
    </tr></thead><tbody>${sourceRows}</tbody></table></div></details>
    <h2>${esc(A("limitsTitle"))}</h2><ul>${(["limit1", "limit2", "limit3", "limit4", "limit5", "limit6", "limit7", "limit8"] as const).map((k) => `<li>${fill(A(k), vars)}</li>`).join("")}</ul>
    <h2>${esc(A("techTitle"))}</h2>${P("tech")}
    <h2>${esc(A("licenseTitle"))}</h2>${P("license")}
    <h2>${esc(A("citeTitle"))}</h2><p class="cite">${A("cite")}</p>
    <p class="muted">${fill(A("generated"), vars)}</p>`;
  // the script chosen on the map carries over (Serbian only)
  const url = readState(location.search);
  if (lang === "sr" && (url.cyr ?? localStorage.getItem("pismo") === "cyr")) { cyrPage.set(true); document.documentElement.lang = "sr-Cyrl"; }
  document.getElementById("lang-btn")!.addEventListener("click", () => {
    const next: Lang = lang === "sr" ? "en" : "sr";
    localStorage.setItem("lang", next);
    history.replaceState(null, "", `?lang=${next}`);
    render(meta, next);
  });
}

const lang = readState(location.search).lang ?? detectLang(navigator.languages ?? [navigator.language], localStorage.getItem("lang"));
fetch("data/meta.json", { cache: "no-cache" })
  .then((r) => r.json() as Promise<Meta>)
  .then((meta) => render(meta, lang))
  .catch((e: unknown) => {
    document.getElementById("about")!.textContent = String(e);
  });
