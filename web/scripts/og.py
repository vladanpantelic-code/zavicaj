"""Draw the share images (web/public/og-sr.png, og-en.png): Serbia's settlements coloured by density,
the neighbouring countries, and the name. Run from the repo root:
  uv run --project pipeline --with matplotlib --with fonttools --with brotli python web/scripts/og.py
"""
import json
from pathlib import Path

import geopandas as gpd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from fontTools.ttLib import TTFont
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap, LogNorm

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web" / "public" / "data"
FONTS = ROOT / "web" / "node_modules" / "@fontsource-variable"
TMP = Path("/tmp/zavicaj-fonts"); TMP.mkdir(exist_ok=True)


def font(pkg: str, file: str, weight: int = 400) -> str:
    """A static TTF at one weight from the app's variable WOFF2 font, registered with matplotlib."""
    from fontTools.varLib import instancer
    out = TMP / (file.replace(".woff2", f"-{weight}.ttf"))
    f = TTFont(FONTS / pkg / "files" / file); f.flavor = None
    if "fvar" in f:
        f = instancer.instantiateVariableFont(f, {"wght": weight})
    tag = file.split("-wght")[0]  # subsets share a family name: give each its own, so both can be listed
    for rec in f["name"].names:
        if rec.nameID in (1, 4, 16):
            rec.string = tag
    f.save(out)
    font_manager.fontManager.addfont(str(out))
    return font_manager.FontProperties(fname=str(out)).get_name()


# each font comes in subsets: basic Latin, then Latin Extended (š, č, ć, ž, đ) as a fallback
SERIF = [font("source-serif-4", f"source-serif-4-{s}-wght-normal.woff2", 700) for s in ("latin", "latin-ext")]
SANS = [font("ibm-plex-sans", f"ibm-plex-sans-{s}-wght-normal.woff2") for s in ("latin", "latin-ext")]
SEQ = ["#d8f0ec", "#a6dcd3", "#6fc2b6", "#3aa396", "#1f8174", "#136055", "#0a3f38"]

s = gpd.read_file(DATA / "districts.geojson")
dens = json.loads((DATA / "v" / "people-dis.json").read_text())["values"]["density"]
s["d"] = dens
nb = gpd.read_file(DATA / "countries.geojson")
kim = gpd.read_file(DATA / "nodata.geojson")
CRS = "+proj=laea +lat_0=44 +lon_0=20.8 +ellps=GRS80 +units=m"
s, nb, kim = s.to_crs(CRS), nb.to_crs(CRS), kim.to_crs(CRS)

TEXT = {
    "sr": ("Srbija, selo po selo,\nod 1948. do danas", "Vremeplov popisa · sela koja nestaju\nnoćna svetla · stranica za svako naselje", "Podaci: Republički zavod za statistiku"),
    "en": ("Serbia, village by village,\n1948 to today", "A census time machine · disappearing villages\nnight lights · a page for every settlement", "Data: Statistical Office of Serbia"),
}

for lang, (tag, feats, data) in TEXT.items():
    fig = plt.figure(figsize=(12, 6.3), dpi=100, facecolor="#f3f2ee")
    ax = fig.add_axes([0.47, 0.0, 0.53, 1.0]); ax.set_axis_off(); ax.set_facecolor("#f3f2ee")
    nb.plot(ax=ax, color="#e4e1d8", edgecolor="#b9b5aa", linewidth=0.5)
    s.plot(ax=ax, column="d", cmap=LinearSegmentedColormap.from_list("t", SEQ), norm=LogNorm(12, 5400),
           edgecolor="none", missing_kwds={"color": "#e1e0d9"})
    kim.plot(ax=ax, color="#e1e0d9", hatch="////", edgecolor="#a9a79f", linewidth=0.6)
    x0, y0, x1, y1 = s.total_bounds
    cx, cy, half = (x0 + x1) / 2, (y0 + y1) / 2 - 30000, 330000
    ax.set_xlim(cx - half * 1.01, cx + half * 1.01); ax.set_ylim(cy - half, cy + half)
    # left: flag, house, name, tagline
    fig.patches.extend([
        plt.Rectangle((0.06, 0.80), 0.04, 0.025, color="#c6363c", transform=fig.transFigure),
        plt.Rectangle((0.06, 0.775), 0.04, 0.025, color="#0c4076", transform=fig.transFigure),
        plt.Rectangle((0.06, 0.75), 0.04, 0.025, color="#ffffff", transform=fig.transFigure, ec="#d0cec6", lw=0.5),
    ])
    fig.text(0.06, 0.585, "Zavičaj", fontfamily=SERIF, fontsize=66, color="#0b0b0b")
    fig.text(0.06, 0.555, tag, fontfamily=SANS, fontsize=25, color="#1f8174", linespacing=1.25, va="top")
    fig.text(0.06, 0.19, feats, fontfamily=SANS, fontsize=15, color="#52514e", linespacing=1.5, va="bottom")
    fig.text(0.06, 0.08, data, fontfamily=SANS, fontsize=13, color="#898781")
    out = ROOT / "web" / "public" / f"og-{lang}.png"
    fig.savefig(out, dpi=100, facecolor="#f3f2ee"); plt.close(fig)
    print("wrote", out)
