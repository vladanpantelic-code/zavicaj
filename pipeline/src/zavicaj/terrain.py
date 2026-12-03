"""Mean elevation and slope per place from the Copernicus GLO-90 elevation model (90 m).

Tiles (1x1 degree GeoTIFFs) are downloaded once into the cache. For every set of zones
(municipalities, settlements, 1 km cells) each pixel inside a zone adds its value with
weight cos(latitude), its true area, so every result is an area-weighted mean kept as
two additive terms, num and den, like every other indicator.
"""

from __future__ import annotations

import hashlib
import json
import math
import shutil
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import geopandas as gpd
import numpy as np
import pandas as pd

ID = "copernicus_dem_glo90"
BUCKET = "https://copernicus-dem-90m.s3.amazonaws.com"
PAGE = "https://registry.opendata.aws/copernicus-dem/"
LICENSE = ("© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS "
           "by the European Union and ESA; free use under the Copernicus DEM licence")
TILE_LIST = Path(__file__).resolve().parents[2] / "dem_tiles.json"
M_PER_ARCSEC = 30.87


def tiles_for(bounds) -> list[str]:
    """Names of the tiles covering a (minx, miny, maxx, maxy) box in degrees."""
    minx, miny, maxx, maxy = bounds
    out = []
    for lat in range(math.floor(miny), math.floor(maxy) + 1):
        for lon in range(math.floor(minx), math.floor(maxx) + 1):
            out.append(f"Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM")
    return out


def download(names: list[str], folder: Path) -> list[Path]:
    """Fetch any tile not yet in the folder; tiles that do not exist (404) are skipped."""
    folder.mkdir(parents=True, exist_ok=True)
    have = []
    for n in names:
        dest = folder / f"{n}.tif"
        if not dest.exists():
            try:
                req = Request(f"{BUCKET}/{n}/{n}.tif", headers={"User-Agent": "zavicaj-pipeline"})
                with urlopen(req, timeout=600) as r, open(dest.with_suffix(".part"), "wb") as f:
                    shutil.copyfileobj(r, f, 1 << 20)
                dest.with_suffix(".part").rename(dest)
            except HTTPError as e:
                if e.code not in (403, 404):
                    raise
                continue
        have.append(dest)
    return have


def fingerprint(paths: list[Path], sha256) -> tuple[str, int]:
    """One SHA-256 over the sorted 'tile hash' lines; the per-tile list goes to dem_tiles.json."""
    rows = [{"tile": p.stem, "bytes": p.stat().st_size, "sha256": sha256(p)} for p in sorted(paths)]
    TILE_LIST.write_text(json.dumps(rows, indent=1) + "\n")
    tree = hashlib.sha256("".join(f"{r['tile']} {r['sha256']}\n" for r in rows).encode()).hexdigest()
    return tree, sum(r["bytes"] for r in rows)


def _slope(elev: np.ndarray, lats: np.ndarray, step_deg: float) -> np.ndarray:
    """Slope in percent; rows run north to south."""
    dy = step_deg * 3600 * M_PER_ARCSEC
    dx = dy * np.cos(np.radians(lats))[:, None]
    gy, gx = np.gradient(elev)
    return 100.0 * np.hypot(gx / dx, gy / dy)


def zone_terms(zones: dict[str, gpd.GeoDataFrame], land: gpd.GeoDataFrame, tiles: list[Path]) -> dict[str, pd.DataFrame]:
    """{set name: DataFrame[key, lens, num, den]} for each zone set (EPSG:4326, column 'key'), plus 'RS' for the country."""
    import rasterio
    from rasterio.features import rasterize
    from shapely.geometry import box

    sums = {k: {m: np.zeros((2, len(z))) for m in ("elevation", "slope")} for k, z in zones.items()}
    country = {m: np.zeros(2) for m in ("elevation", "slope")}
    for path in tiles:
        with rasterio.open(path) as src:
            elev = src.read(1, masked=True).filled(np.nan).astype(float)
            tr, (h, w), b = src.transform, elev.shape, src.bounds
        lats = tr.f + tr.e * (np.arange(h) + 0.5)
        weight = np.repeat(np.cos(np.radians(lats))[:, None], w, axis=1)
        value = {"elevation": elev, "slope": _slope(np.nan_to_num(elev), lats, abs(tr.e))}
        tile = box(b.left, b.bottom, b.right, b.top)
        here = land[land.intersects(tile)]
        if here.empty:
            continue
        inside = rasterize(((g, 1) for g in here.geometry), out_shape=(h, w), transform=tr, fill=0, dtype="uint8") == 1
        inside &= ~np.isnan(elev)
        for m in value:
            country[m] += [(weight * value[m])[inside].sum(), weight[inside].sum()]
        for k, z in zones.items():
            idx = np.flatnonzero(z.intersects(tile).values)
            if not len(idx):
                continue
            zid = rasterize(((z.geometry.iloc[i], i + 1) for i in idx), out_shape=(h, w), transform=tr, fill=0, dtype="int32")
            ok = inside & (zid > 0)
            for m in value:
                sums[k][m][0] += np.bincount(zid[ok] - 1, weights=(weight * value[m])[ok], minlength=len(z))
                sums[k][m][1] += np.bincount(zid[ok] - 1, weights=weight[ok], minlength=len(z))
    out = {k: _tiny(pd.concat([pd.DataFrame({"key": z["key"].values, "lens": m, "num": sums[k][m][0], "den": sums[k][m][1]})
                               for m in sums[k]], ignore_index=True), z, tiles) for k, z in zones.items()}
    out["RS"] = pd.DataFrame({"key": "RS", "lens": list(country), "num": [v[0] for v in country.values()],
                              "den": [v[1] for v in country.values()]})
    return out


def _tiny(terms: pd.DataFrame, z: gpd.GeoDataFrame, tiles: list[Path]) -> pd.DataFrame:
    """A zone smaller than a pixel takes the elevation under its middle point (its slope stays unknown)."""
    import rasterio

    missing = set(terms[(terms.lens == "elevation") & (terms.den <= 0)].key)
    if not missing:
        return terms
    pts = {k: g.representative_point() for k, g in zip(z["key"], z.geometry) if k in missing and not g.is_empty}
    got = {}
    for path in tiles:
        with rasterio.open(path) as src:
            b = src.bounds
            todo = [(k, p) for k, p in pts.items() if k not in got and b.left <= p.x < b.right and b.bottom <= p.y < b.top]
            for (k, _), v in zip(todo, src.sample([(p.x, p.y) for _, p in todo], masked=True)):
                if not np.ma.is_masked(v[0]):
                    got[k] = float(v[0])
    sel = (terms.lens == "elevation") & terms.key.isin(got)
    terms.loc[sel, "num"] = terms.loc[sel, "key"].map(got)
    terms.loc[sel, "den"] = 1.0
    return terms
