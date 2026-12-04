"""Build every file Zavičaj's web app reads.  Run:  uv run python -m zavicaj.build

Three layers: municipalities (168), settlements (naselja, 4,721, the finest unit with
census tables) and the RZS 1 km grid. Plus the population of every settlement in every
census since 1948, the disappearing villages and the night-lights points.
"""

from __future__ import annotations

import csv
import datetime as dt
import glob
import json
import time
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from shapely.geometry import Polygon

from . import fetch as fetch_mod
from . import terrain
from .util import clean, features as feature_collection, geometry as rounded_geometry, write_json
from .lenses import BY_ID, LENSES, YEARS, finalize
from .sources import SOURCES
from .tables import census_lists, walk

REPO = Path(__file__).resolve().parents[3]
OUT = REPO / "web" / "public" / "data"
AGES = ["0-4", "5-9", "10-14", "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54",
        "55-59", "60-64", "65-69", "70-74", "75-79", "80-84", "85+"]
WAGE_YEAR = "2025"
REGIONS = {"RS11": "Beogradski region", "RS12": "Region Vojvodine", "RS21": "Region Šumadije i Zapadne Srbije",
           "RS22": "Region Južne i Istočne Srbije"}
_t0 = time.time()


def log(msg: str) -> None:
    print(f"[{time.time() - _t0:6.1f}s] {msg}", flush=True)


def raw(sid: str) -> Path:
    return fetch_mod.raw_dir(sid)


def pages(sid: str) -> list[dict]:
    out = []
    for p in sorted(raw(sid).glob("page_*.json")):
        out += json.loads(p.read_bytes())["features"]
    return out


def esri_polygon(rings):
    g = None
    for r in rings:
        p = Polygon(r).buffer(0)
        g = p if g is None else g.symmetric_difference(p)
    return g


def num(v) -> float:
    try:
        return float(str(v).replace(",", ".").strip())
    except ValueError:
        return np.nan  # "-" (none) and "..." (not available)


# ---------------------------------------------------------------- inputs

SMALL = {"na", "kod", "pri", "u", "i", "od", "do", "nad", "pod", "pored", "uz", "kraj"}
ROMAN = {"I", "II", "III", "IV", "V"}


def nice(name: str) -> str:
    """'MALI BORAK' -> 'Mali Borak', 'BEOGRAD-PALILULA' -> 'Beograd-Palilula', 'DOBRIĆ KOD X' -> 'Dobrić kod X'."""
    out = []
    for i, w in enumerate(name.split(" ")):
        parts = []
        for p in w.split("-"):
            low = p.lower()
            if p in ROMAN or p.isdigit():
                parts.append(p)
            elif i and low in SMALL:
                parts.append(low)
            else:
                k = next((j for j, ch in enumerate(low) if ch.isalpha()), 0)
                parts.append(low[:k] + low[k:k + 1].upper() + low[k + 1:])
        out.append("-".join(parts))
    return " ".join(out).strip()


def load_settlements() -> gpd.GeoDataFrame:
    f = pages("settlements_pop")
    extra = {sid: {x["attributes"]["idter"].strip(): x["attributes"]["vrednost"] for x in pages(sid)}
             for sid in ("settlements_households", "settlements_dwellings")}
    g = gpd.GeoDataFrame({
        "code": [x["attributes"]["idter"].strip() for x in f],
        "mun": [x["attributes"]["parentid"].strip() for x in f],
        "name": [nice(x["attributes"]["ter_imel"].strip()) for x in f],
        "name_cyr": [x["attributes"]["ter_imec"].strip() for x in f],
        "pop": [float(x["attributes"]["vrednost"] or 0) for x in f],
    }, geometry=[esri_polygon(x["geometry"]["rings"]) for x in f], crs=32634)
    g["hh_gis"] = g.code.map(extra["settlements_households"]).astype(float)
    g["dw_gis"] = g.code.map(extra["settlements_dwellings"]).astype(float)
    g["key"] = g.mun + g.code  # web district key: 5-digit municipality + settlement
    return g


def load_municipalities() -> gpd.GeoDataFrame:
    f = pages("municipalities_pop")
    nstj = {}
    with open(raw("od_municipality_codes") / "SIFOPS.csv", encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            if r["idjezik"] == "1" and r["IDNSTJ"]:
                nstj[r["MBOPS"].strip()] = r["IDNSTJ"].strip()
    g = gpd.GeoDataFrame({
        "code": [x["attributes"]["idter"].strip() for x in f],
        "name": [nice(x["attributes"]["ter_imel"].strip()) for x in f],
        "name_cyr": [x["attributes"]["ter_imec"].strip() for x in f],
        "pop": [float(x["attributes"]["vrednost"] or 0) for x in f],
    }, geometry=[esri_polygon(x["geometry"]["rings"]) for x in f], crs=32634)
    g["area"] = g.code.map(nstj).str[:5]   # oblast, e.g. RS216
    g["region"] = g.code.map(nstj).str[:4]
    return g




def settlement_table(sid: str, first_row: int, cols: dict[str, int], kind=None, kind_col: int = 2,
                     mun_names=None, sett_names=None) -> pd.DataFrame:
    path = next(p for p in raw(sid).iterdir() if p.suffix in (".xlsx", ".xls"))
    df = pd.read_excel(path, header=None)
    flt = (lambda r: str(r.iloc[kind_col]).strip() == kind) if kind else None
    found, notes = walk(df, mun_names, sett_names, first_row, row_filter=flt)
    for n in notes:
        log(f"   {sid}: {n}")
    rows = {code: {k: num(df.iat[i, c]) for k, c in cols.items()} for code, i in found.items()}
    return pd.DataFrame.from_dict(rows, orient="index"), df, found


# ---------------------------------------------------------------- terms

def T(unit, lens, n, d) -> pd.DataFrame:
    return pd.DataFrame({"unit": unit, "lens": lens, "num": np.asarray(n, float), "den": np.asarray(d, float)})


def settlement_terms(s: gpd.GeoDataFrame, names) -> tuple[pd.DataFrame, dict, dict]:
    land = (s.set_index("code").geometry.area / 1e6)
    pop = s.set_index("code")["pop"]
    terms = [T(pop.index, "density", pop.values, land.reindex(pop.index).values)]

    years = ["1948", "1953", "1961", "1971", "1981", "1991", "2002", "2011", "2022"]
    hist, _, _ = settlement_table("xlsx_pop_1948_2022", 8, {y: 2 + i for i, y in enumerate(years)}, **names)
    for lens, y in (("change", "1991"), ("change48", "1948")):
        h = hist[[y, "2022"]].dropna()
        h = h[h[y] > 0]
        terms.append(T(h.index, lens, (h["2022"] - h[y]).values, h[y].values))
    hy = hist[years].fillna(0)
    pk = hy.max(axis=1)
    ok = pk > 0
    terms.append(T(hy.index[ok], "peak", (hy["2022"] - pk)[ok].values, pk[ok].values))
    for y in years:  # density in each census year, over today's settlement area
        terms.append(T(hy.index, f"y{y}", hy[y].values, land.reindex(hy.index).values))

    agecols = {a: 4 + i for i, a in enumerate(AGES)} | {"total": 3, "adults": 22, "avg": 23}
    age, adf, found = settlement_table("xlsx_age_sex", 3, agecols, kind="С", **names)
    a = age.dropna(subset=["total"])
    a = a[a.total > 0]
    old = a[["65-69", "70-74", "75-79", "80-84", "85+"]].sum(axis=1)
    kids = a[["0-4", "5-9", "10-14"]].sum(axis=1)
    terms += [T(a.index, "age", (a.avg * a.total).values, a.total.values),
              T(a.index, "over65", old.values, a.total.values),
              T(a.index, "under18", (a.total - a.adults).values, a.total.values),
              T(a.index, "kids", kids.values, a.total.values),
              T(a.index, "young", a[["20-24", "25-29", "30-34"]].sum(axis=1).values, a.total.values),
              T(a.index, "working", (a.adults - old).values, a.total.values),
              T(a.index, "oldest", a[["80-84", "85+"]].sum(axis=1).values, a.total.values),
              T(kids.index[kids > 0], "ageing", old[kids > 0].values, kids[kids > 0].values)]
    # men and women: the rows right after each settlement's total row
    sexes, pyr = {}, {}
    for code, i in found.items():
        m = [num(adf.iat[i + 1, c]) for c in [3] + list(range(4, 22))]
        w = [num(adf.iat[i + 2, c]) for c in [3] + list(range(4, 22))]
        if str(adf.iat[i + 1, 2]).strip() == "М" and str(adf.iat[i + 2, 2]).strip() == "Ж":
            sexes[code] = (m[0], w[0])
            pyr[code] = (np.nan_to_num(m[1:]), np.nan_to_num(w[1:]))
    sx = pd.DataFrame.from_dict(sexes, orient="index", columns=["m", "w"]).dropna()
    sx = sx[sx.w > 0]
    terms.append(T(sx.index, "masc", sx.m.values, sx.w.values))

    hh, _, _ = settlement_table("xlsx_households_size", 2, {"total": 2, "h1": 3, "h5": 7, "h6": 8, "avg": 9}, **names)
    h = hh.dropna(subset=["total"])
    h = h[h.total > 0]
    terms += [T(h.index, "hhsize", (h.avg * h.total).values, h.total.values),
              T(h.index, "single", h.h1.fillna(0).values, h.total.values),
              T(h.index, "bighh", (h.h5.fillna(0) + h.h6.fillna(0)).values, h.total.values)]

    hu, _, _ = settlement_table("xlsx_housing_units", 3, {"total": 3, "occ": 4, "temp": 5, "aband": 6, "holiday": 7},
                                kind="број", **names)
    u = hu.dropna(subset=["total"])
    u = u[u.total > 0]
    terms += [T(u.index, "empty", (u.temp.fillna(0) + u.aband.fillna(0)).values, u.total.values),
              T(u.index, "holiday", u.holiday.fillna(0).values, u.total.values)]

    farms = {x["attributes"]["ter_kod"].strip(): x["attributes"]["vrednost"] for x in pages("agri_settlements_4")
             if x["attributes"]["idvrpod"] == 1 and x["attributes"].get("idjezik") == 2}
    fr = pd.Series(farms, dtype=float).reindex(h.index).dropna()
    terms.append(T(fr.index, "farms", fr.values, h.total.reindex(fr.index).values))
    return pd.concat(terms, ignore_index=True), pyr, {"history": hist}


def wage_terms(muns: gpd.GeoDataFrame) -> pd.DataFrame:
    w = {}
    with open(raw("od_net_wage_by_residence_annual") / "2403040403IND01.csv", encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            if r["god"] == WAGE_YEAR:
                w[r["IDTer"].strip()] = num(r["vrednost"])
    m = muns.set_index("code")
    wage = pd.Series(w).reindex(m.index)
    # city municipalities of Belgrade, Niš etc. may only have the city's figure: fall back to it
    log(f"   wages {WAGE_YEAR}: {wage.notna().sum()} of {len(m)} municipalities")
    ok = wage.notna()
    return T(m.index[ok], "wage", (wage[ok] * m["pop"][ok]).values, m["pop"][ok].values)


# ---------------------------------------------------------------- grid

def load_grid() -> gpd.GeoDataFrame:
    rows = []
    for x in pages("grid_1"):
        a = x["attributes"]
        conf = a["idstatuspoverljivosti"] == "C"
        if not conf and not a["vrednost"]:
            continue
        rows.append((a["grd_id"], None if conf else float(a["vrednost"]), Polygon(x["geometry"]["rings"][0])))
    return gpd.GeoDataFrame({"cell": [r[0] for r in rows], "pop": [r[1] for r in rows]},
                            geometry=[r[2] for r in rows], crs=32634)




# ---------------------------------------------------------------- main

def terrain_tiles(bounds) -> list[Path]:
    """The elevation tiles over Serbia, downloaded once and recorded in the manifest like every other source."""
    paths = terrain.download(terrain.tiles_for(bounds), fetch_mod.raw_dir(terrain.ID))
    sha, size = terrain.fingerprint(paths, fetch_mod._sha256)
    entries = fetch_mod._load(fetch_mod.MANIFEST)
    if entries.get(terrain.ID, {}).get("sha256") != sha:
        entries[terrain.ID] = {
            "id": terrain.ID, "url": f"{terrain.BUCKET}/ ({len(paths)} tiles, listed in pipeline/dem_tiles.json)",
            "page": terrain.PAGE, "retrieved": dt.date.today().isoformat(), "bytes": size, "sha256": sha,
            "license": terrain.LICENSE, "publisher": "Copernicus",
            "title_sr": "Digitalni model visina Copernicus GLO-90 (90 m)", "title_en": "Copernicus DEM GLO-90 digital elevation model (90 m)",
        }
        fetch_mod._save(fetch_mod.MANIFEST, entries)
    return paths


def percentile_domain(values, scale: str) -> list[float]:
    v = np.asarray(values, dtype=float)
    v = v[~np.isnan(v)]
    if scale == "log":
        v = v[v > 0]
    if not v.size:
        return [0.0, 1.0]
    lo, hi = np.percentile(v, [2, 98])
    if scale == "diverging":
        m = max(abs(lo), abs(hi))
        return [-m, m]
    return [float(lo), float(hi)]


def main() -> None:
    for sid in SOURCES:
        fetch_mod.register(sid)
    log("sources verified against manifest_serbia.json")
    s = load_settlements()
    muns = load_municipalities()
    names = dict(zip(("mun_names", "sett_names"),
                     census_lists(sorted(raw("settlements_pop").glob("page_*.json")),
                                  sorted(raw("municipalities_pop").glob("page_*.json")))))
    grid = load_grid()
    log(f"{len(s)} settlements, {len(muns)} municipalities, {len(grid)} grid cells")

    sterms, pyr, extra = settlement_terms(s, names)
    sec_mun = s.set_index("code").mun
    mterms = wage_terms(muns)
    log(f"terms: {sterms.groupby('lens').size().to_dict()}")

    st_m = sterms.assign(unit=sterms.unit.map(sec_mun)).groupby(["unit", "lens"], as_index=False)[["num", "den"]].sum()
    mun_vals = finalize(pd.concat([st_m, mterms], ignore_index=True), "unit").pivot(index="unit", columns="lens", values="value")
    # a municipality's loss from its own peak (not the sum of its settlements' peaks)
    mh = extra["history"][list(YEARS)].fillna(0).groupby(sec_mun).sum()
    mun_vals["peak"] = (mh["2022"] - mh.max(axis=1)) / mh.max(axis=1).where(lambda x: x > 0) * 100
    sec_vals = finalize(sterms, "unit").pivot(index="unit", columns="lens", values="value")
    nat = pd.concat([sterms, mterms]).groupby("lens", as_index=False)[["num", "den"]].sum().assign(k="RS")
    national = finalize(nat, "k").set_index("lens").value.to_dict()
    rs = extra["history"][list(YEARS)].fillna(0).sum()
    national["peak"] = float((rs["2022"] - rs.max()) / rs.max() * 100)
    log("values computed")

    # grid cells: own density; the settlement's values otherwise; wage from the municipality
    cent = gpd.GeoDataFrame(grid[["cell"]], geometry=grid.geometry.centroid, crs=32634)
    cj = gpd.sjoin(cent, s[["code", "mun", "geometry"]], predicate="within", how="left").drop_duplicates("cell")
    cell_sec = cj.set_index("cell").code
    city_vals = sec_vals.reindex(cell_sec.values).set_index(cell_sec.index)
    city_vals["density"] = grid.set_index("cell")["pop"]
    city_vals["wage"] = cj.set_index("cell").mun.map(mun_vals.get("wage", pd.Series(dtype=float))).values
    city_pop = grid.set_index("cell")["pop"].fillna(0)

    # terrain on every layer
    s4326, m4326, g4326 = s.to_crs(4326), muns.to_crs(4326), grid.to_crs(4326)
    tiles = terrain_tiles(m4326.total_bounds)
    zones = {             "mun": gpd.GeoDataFrame({"key": muns.code.values}, geometry=m4326.geometry.values, crs=4326),
             "sec": gpd.GeoDataFrame({"key": s.code.values}, geometry=s4326.geometry.values, crs=4326),
             "city": gpd.GeoDataFrame({"key": grid.cell.values}, geometry=g4326.geometry.values, crs=4326)}
    terr = terrain.zone_terms(zones, m4326, tiles)
    tv = {k: finalize(v.rename(columns={"key": "key"}), "key").pivot(index="key", columns="lens", values="value")
          for k, v in terr.items()}
    mun_vals = mun_vals.join(tv["mun"], how="outer")
    sec_vals = sec_vals.join(tv["sec"], how="outer")
    city_vals = city_vals.drop(columns=[c for c in ("elevation", "slope") if c in city_vals]).join(tv["city"], how="outer")
    national.update(tv["RS"].iloc[0].to_dict())
    log(f"terrain from {len(tiles)} DEM tiles")

    write_all(s, muns, grid, mun_vals, sec_vals, city_vals, city_pop, sec_mun,
              national, pyr, extra)
    log(f"wrote {OUT}")


# ---------------------------------------------------------------- writers

# Countries around Serbia, in Serbian (Latin; the app transliterates to Cyrillic) and English
COUNTRY_SR = {
    "HUN": "Mađarska", "ROU": "Rumunija", "BGR": "Bugarska", "MKD": "Severna Makedonija", "ALB": "Albanija",
    "MNE": "Crna Gora", "BIH": "Bosna i Hercegovina", "HRV": "Hrvatska", "SVN": "Slovenija", "AUT": "Austrija",
    "SVK": "Slovačka", "UKR": "Ukrajina", "MDA": "Moldavija", "GRC": "Grčka", "ITA": "Italija", "TUR": "Turska",
    "CZE": "Češka", "POL": "Poljska", "DEU": "Nemačka",
}
NEAR = {"HUN", "ROU", "BGR", "MKD", "ALB", "MNE", "BIH", "HRV"}


def write_countries() -> None:
    """Neighbouring countries for context (Natural Earth). Serbia is drawn from RZS data, and Kosovo and
    Metohija from RZS's own outline, so Natural Earth's shapes for both are left out."""
    from shapely.geometry import box
    ne = gpd.read_file(raw("naturalearth_admin0") / "ne_10m_admin_0_countries.geojson")
    ne = ne[~ne.ADM0_A3.isin(["SRB", "KOS"])]
    frame = box(8, 34, 36, 52)
    ne = ne[ne.intersects(frame)].copy()
    ne["geometry"] = ne.geometry.intersection(frame).simplify(0.004)
    feats = [{"type": "Feature", "properties": {"a": r.ADM0_A3}, "geometry": rounded_geometry(r.geometry, 3)} for r in ne.itertuples()]
    labels = [{"a": r.ADM0_A3, "sr": COUNTRY_SR[r.ADM0_A3], "en": r.NAME_EN, "near": r.ADM0_A3 in NEAR,
               "at": [round(r.LABEL_X, 2), round(r.LABEL_Y, 2)]} for r in ne.itertuples() if r.ADM0_A3 in COUNTRY_SR]
    write_json(feature_collection(feats), OUT / "countries.geojson")
    write_json(labels, OUT / "country-labels.json")


def write_history(s, s4326, sec_mun, hist, grid, g4326) -> int:
    """history.json (every census per settlement and municipality), ghosts.json, lights.json."""
    years = list(YEARS)
    h = hist[years].fillna(0).round().astype(int)
    key = dict(zip(s.code, s.key))
    mh = h.groupby(sec_mun).sum()
    write_json({"years": [int(y) for y in years],
                "rs": h.sum().astype(int).tolist(),
                "m": {m: r.tolist() for m, r in mh.iterrows()},
                "s": {key[c]: r.tolist() for c, r in h.iterrows() if c in key}}, OUT / "history.json")
    # disappearing villages: under 50 people in 2022 and at least 80% below their peak
    pts = s4326.set_index("code").geometry.representative_point()
    name = s.set_index("code").name
    ghosts = []
    for c, r in h.iterrows():
        pk = int(r.max())
        if c not in key or pk <= 0 or r["2022"] >= 50 or r["2022"] > 0.2 * pk:
            continue
        p = pts[c]
        ghosts.append([key[c], name[c], sec_mun[c], int(r["2022"]), pk, int(years[int(np.argmax(r.values))]),
                       round(p.x, 4), round(p.y, 4)])
    ghosts.sort(key=lambda g: (g[3], -g[4]))
    write_json({"rule": {"under": 50, "fromPeak": 0.8}, "g": ghosts}, OUT / "ghosts.json")
    # night lights: every populated 1 km cell (withheld cells as -1)
    c = grid.geometry.centroid.to_crs(4326)
    write_json({"c": [[round(p.x, 4), round(p.y, 4), -1 if pd.isna(v) else int(v)]
                      for p, v in zip(c, grid["pop"])]}, OUT / "lights.json")
    log(f"history: {len(h)} settlements; {len(ghosts)} disappearing villages; {len(grid)} lit cells")
    return len(ghosts)


def write_values(kind: str, keys: list[str], vals: pd.DataFrame) -> None:
    v = vals.reindex(keys)
    groups: dict[str, dict] = {}
    for l in LENSES:
        groups.setdefault(l.group, {})[l.id] = [clean(x, l.decimals + 1) for x in (v[l.id].tolist() if l.id in v else [None] * len(keys))]
    for group, cols in groups.items():
        write_json({"n": len(keys), "values": cols}, OUT / "v" / f"{group}-{kind}.json")




def write_all(s, muns, grid, mun_vals, sec_vals, city_vals, city_pop, sec_mun,
              national, pyr, extra) -> None:
    import shutil
    if OUT.exists():
        shutil.rmtree(OUT)
    pop = s.set_index("code")["pop"]

    # grid cells in the 'city' slot, each tagged with its settlement ('dd') and municipality share
    g4326 = grid.to_crs(4326)
    cent = gpd.GeoDataFrame(grid[["cell"]], geometry=grid.geometry.centroid, crs=32634)
    cj = gpd.sjoin(cent, s[["code", "mun", "key", "geometry"]], predicate="within", how="left").drop_duplicates("cell").set_index("cell")
    feats = [{"type": "Feature", "id": i, "properties": {"h": r.cell, "land": 1.0, "pop": clean(round(city_pop.get(r.cell, 0.0))),
              "m": cj.mun.get(r.cell) if isinstance(cj.mun.get(r.cell), str) else "",
              "dd": cj.key.get(r.cell) if isinstance(cj.key.get(r.cell), str) else None},
              "geometry": rounded_geometry(g, 5)} for i, (r, g) in enumerate(zip(grid.itertuples(), g4326.geometry))]
    write_json(feature_collection(feats), OUT / "cities.geojson")
    write_values("city", list(grid.cell), city_vals)

    m4326 = muns.to_crs(4326)
    m4326["geometry"] = m4326.simplify(0.0008)
    feats = [{"type": "Feature", "id": int(r.code), "properties": {"c": r.code, "n": r.name, "p": r.code[:2], "pop": clean(r.pop)},
              "geometry": rounded_geometry(r.geometry, 4)} for r in m4326.itertuples()]
    write_json(feature_collection(feats), OUT / "municipalities.geojson")
    write_values("mun", list(muns.code), mun_vals)

    s4326 = s.to_crs(4326)
    s4326["geometry"] = s4326.simplify(0.0004)
    land = s.set_index("code").geometry.area / 1e6
    feats = [{"type": "Feature", "id": int(r.key), "properties": {"c": r.key, "n": r.name, "m": r.mun, "d": r.code,
              "pop": clean(r.pop), "land": clean(land[r.code], 2)}, "geometry": rounded_geometry(r.geometry, 4)}
             for r in s4326.itertuples()]
    write_json(feature_collection(feats), OUT / "districts.geojson")
    nghosts = write_history(s, s4326, sec_mun, extra["history"], grid, g4326)
    write_values("dis", list(s.key), sec_vals.rename(index=dict(zip(s.code, s.key))))

    # Kosovo and Metohija: drawn as "no data" (the 2022 census was not carried out there), as on RZS's own census map
    k = pages("kosovo_metohija")
    kg = gpd.GeoSeries([esri_polygon(x["geometry"]["rings"]) for x in k], crs=32634).to_crs(4326).simplify(0.001)
    write_json(feature_collection([{"type": "Feature", "properties": {"n": x["attributes"]["nstj2_imel"]},
                                    "geometry": rounded_geometry(g, 4)} for x, g in zip(k, kg)]), OUT / "nodata.geojson")

    write_countries()
    bfeats = []
    for level, col in (("area", "area"), ("region", "region")):
        d = muns.dissolve(by=col).to_crs(4326)
        d["geometry"] = d.simplify(0.001)
        bfeats += [{"type": "Feature", "properties": {"l": level}, "geometry": rounded_geometry(geom, 4)} for geom in d.geometry]
    write_json(feature_collection(bfeats), OUT / "boundaries.geojson")

    mp = muns.to_crs(4326)
    pts = mp.geometry.representative_point()
    places = [[r.code, r.name, r.region, round(p.x, 4), round(p.y, 4), *[round(float(b), 4) for b in r.geometry.bounds], clean(r.pop)]
              for r, p in zip(mp.itertuples(), pts)]
    spts = s4326.geometry.representative_point()
    districts = [[r.key, r.name, r.mun, round(p.x, 4), round(p.y, 4), *[round(float(b), 4) for b in r.geometry.bounds], clean(r.pop)]
                 for r, p in zip(s4326.itertuples(), spts)]
    write_json({"regions": REGIONS, "places": sorted(places, key=lambda p: p[0]), "settlements": sorted(districts, key=lambda d: d[0])},
               OUT / "places.json")

    # pyramids per municipality: 18 age groups of men, then 18 of women
    n = len(AGES)
    mpyr: dict[str, np.ndarray] = {}
    for code, (m, w) in pyr.items():
        mun = sec_mun.get(code)
        if mun is None:
            continue
        a = mpyr.setdefault(mun, np.zeros(2 * n))
        a[:n] += m
        a[n:] += w
    by_prov: dict[str, dict] = {}
    for code, a in mpyr.items():
        by_prov.setdefault(code[:2], {})[code] = a.astype(int).tolist()
    for prov, m in by_prov.items():
        write_json({"year": 2022, "ages": AGES, "m": m}, OUT / "pyramid" / f"{prov}.json")
    serbia = np.sum(np.array(list(mpyr.values())), axis=0).astype(int).tolist()

    manifest = {e["id"]: e for e in json.loads(fetch_mod.MANIFEST.read_text(encoding="utf-8"))}
    lenses = []
    for l in LENSES:
        lenses.append({
            "id": l.id, "group": l.group, "unit": l.unit, "scale": l.scale, "decimals": l.decimals, "level": l.level,
            "year": l.year, "sources": list(l.sources), "national": clean(national.get(l.id), l.decimals + 2),
            "domain": {k: [clean(x, l.decimals + 2) for x in percentile_domain(v.get(l.id, []), l.scale)]
                       for k, v in (("mun", mun_vals), ("city", city_vals), ("dis", sec_vals))},
            "coverage": {k: int(v[l.id].notna().sum()) if l.id in v else 0
                         for k, v in (("mun", mun_vals), ("city", city_vals), ("dis", sec_vals))},
        })
    # the time machine's years share one colour scale, so a village fading reads as fading
    ys = [l for l in lenses if l["id"].startswith("y") and l["group"] == "history"]
    for k in ("mun", "city", "dis"):
        lo = min(l["domain"][k][0] for l in ys); hi = max(l["domain"][k][1] for l in ys)
        for l in ys:
            l["domain"][k] = [lo, hi]
    write_json({
        "generated": dt.date.today().isoformat(),
        "city": {"sizeKm": 1.0, "areaKm2": 1.0, "count": len(grid), "minPop": 0, "parents": 0},
        "districts": {"count": len(s), "named": len(s), "municipalities": int(s.mun.nunique()), "all": len(s)},
        "census": {"sections": len(s), "people": int(s["pop"].sum()), "placedPeople": int(s["pop"].sum()),
                   "hiddenSections": 0, "hiddenPeople": 0, "municipalities": len(muns),
                   "gridPeople": int(grid["pop"].sum()), "gridWithheldCells": int(grid["pop"].isna().sum())},
        "pyramid": {"year": 2022, "ages": AGES, "country": serbia, "municipalities": len(mpyr)},
        "totals": {"population": int(s["pop"].sum()), "municipalities": len(muns), "settlements": len(s)},
        "ghosts": nghosts,
        "lenses": lenses,
        "sources": [manifest[sid] for sid in SOURCES if sid in manifest] + ([manifest[terrain.ID]] if terrain.ID in manifest else []),
    }, OUT / "meta.json")


if __name__ == "__main__":
    main()
