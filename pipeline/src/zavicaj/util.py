"""Small helpers for writing the web app's JSON files."""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import mapping


def clean(v, decimals: int | None = None):
    """A value JSON can hold: NaN and None become null, numpy numbers become Python ones, floats optionally rounded."""
    if v is None:
        return None
    if isinstance(v, np.integer):
        return int(v)
    if isinstance(v, (float, np.floating)):
        v = float(v)
        if math.isnan(v):
            return None
        return v if decimals is None else round(v, decimals)
    return v


def geometry(geom, decimals: int = 5) -> dict:
    """GeoJSON geometry with coordinates rounded (5 decimals ~ 1 m)."""
    return mapping(shapely.transform(geom, lambda xy: np.round(xy, decimals)))


def features(items: list[dict]) -> dict:
    return {"type": "FeatureCollection", "features": items}


def write_json(obj, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
