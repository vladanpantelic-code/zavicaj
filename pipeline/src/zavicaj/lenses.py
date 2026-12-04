"""Zavičaj's indicators. Every indicator is num / den x factor over additive terms, so a settlement,
a municipality and Serbia are always valued as sum(num) / sum(den), never as an average of averages.

level: 'sec' = settlement (the finest unit with data),
       'mun' = municipality only (spread to hexes by population), 'dem' = elevation pixels.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from dataclasses import dataclass


@dataclass(frozen=True)
class LensDef:
    id: str
    group: str
    unit: str
    scale: str  # 'log' | 'linear' | 'diverging'
    decimals: int
    level: str  # 'sec' | 'mun' | 'dem'
    year: int
    sources: tuple[str, ...]
    factor: float = 1.0


CENSUS = ("settlements_pop",)
LENSES: list[LensDef] = [
    LensDef("density", "people", "per_km2", "log", 0, "sec", 2022, ("settlements_pop",)),
    LensDef("change", "people", "pct", "diverging", 1, "sec", 2022, ("xlsx_pop_1948_2022",), factor=100.0),    # since 1991
    LensDef("change48", "people", "pct", "diverging", 1, "sec", 2022, ("xlsx_pop_1948_2022",), factor=100.0),  # since 1948
    LensDef("peak", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_pop_1948_2022",), factor=100.0),     # since own peak
    LensDef("age", "people", "years", "linear", 1, "sec", 2022, ("xlsx_age_sex",)),
    LensDef("over65", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("under18", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("kids", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("young", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("working", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("oldest", "people", "pct", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("ageing", "people", "per100", "log", 0, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("masc", "people", "per100", "linear", 1, "sec", 2022, ("xlsx_age_sex",), factor=100.0),
    LensDef("hhsize", "households", "people", "linear", 2, "sec", 2022, ("xlsx_households_size",)),
    LensDef("single", "households", "pct", "linear", 1, "sec", 2022, ("xlsx_households_size",), factor=100.0),
    LensDef("bighh", "households", "pct", "linear", 1, "sec", 2022, ("xlsx_households_size",), factor=100.0),
    LensDef("empty", "housing", "pct", "linear", 1, "sec", 2022, ("xlsx_housing_units",), factor=100.0),
    LensDef("holiday", "housing", "pct", "linear", 1, "sec", 2022, ("xlsx_housing_units",), factor=100.0),
    LensDef("farms", "farming", "per100", "linear", 1, "sec", 2023, ("agri_settlements_4", "xlsx_households_size"), factor=100.0),
    LensDef("wage", "economy", "rsd", "linear", 0, "mun", 2025, ("od_net_wage_by_residence_annual",)),
    LensDef("elevation", "land", "m", "linear", 0, "dem", 2014, ("copernicus_dem_glo90",)),
    LensDef("slope", "land", "pct", "linear", 1, "dem", 2014, ("copernicus_dem_glo90",)),
]
# the time machine: population density in every census, 1948-2022, on the same colour scale
YEARS = ("1948", "1953", "1961", "1971", "1981", "1991", "2002", "2011", "2022")
LENSES += [LensDef(f"y{y}", "history", "per_km2", "log", 0, "sec", int(y), ("xlsx_pop_1948_2022",)) for y in YEARS]
BY_ID = {l.id: l for l in LENSES}


def finalize(agg: pd.DataFrame, key: str) -> pd.DataFrame:
    """[key, lens, num, den] -> [key, lens, value], dropping places without data."""
    factor = agg.lens.map({l.id: l.factor for l in LENSES}).fillna(1.0)
    ok = agg.den.notna() & (agg.den > 0) & agg.num.notna()
    value = np.where(ok, agg.num / agg.den.where(ok, 1.0) * factor, np.nan)
    out = pd.DataFrame({key: agg[key].values, "lens": agg.lens.values, "value": value})
    return out[out.value.notna()].reset_index(drop=True)
