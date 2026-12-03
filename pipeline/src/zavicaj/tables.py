"""Read RZS census Excel tables that list settlements under their municipality, by name only.

The tables nest rows Republic > half > region > area > municipality > settlements, with
"Градска"/"Остала" (urban/other) subtotal rows in between and no codes. We walk the rows
and match names against the official code lists (SIFOPS municipalities, SIFNAS settlements):
a row is a settlement when its name is a not-yet-seen settlement of the current municipality;
otherwise, when it names a municipality not yet visited, that municipality starts.
Every settlement code must be found exactly once; anything else is reported.
"""

from __future__ import annotations

import csv
import re
from pathlib import Path

import pandas as pd

SUBTOTALS = {"градска", "остала"}


# Latin letters that look like Cyrillic ones, sometimes mixed into names
_HOMOGLYPHS = str.maketrans({"a": "а", "e": "е", "o": "о", "p": "р", "c": "с", "x": "х", "y": "у", "j": "ј", "i": "і"})


def norm(name: str) -> str:
    s = str(name).replace("\xa0", " ").strip().lower()
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r" ii$", " 2", s)  # "Засавица II" is listed as "Засавица 2"
    s = re.sub(r" i$", " 1", s)
    return s.translate(_HOMOGLYPHS).replace("і", "и")


def census_lists(settlement_pages: list[Path], municipality_pages: list[Path]):
    """Names from the census map layers themselves: (mun code -> name, mun code -> {norm name: code})."""
    import json
    mun = {}
    for p in municipality_pages:
        for f in json.loads(Path(p).read_bytes())["features"]:
            a = f["attributes"]
            mun[a["idter"].strip()] = a["ter_imec"].strip()
    sett: dict[str, dict[str, str]] = {}
    for p in settlement_pages:
        for f in json.loads(Path(p).read_bytes())["features"]:
            a = f["attributes"]
            sett.setdefault(a["parentid"].strip(), {})[norm(a["ter_imec"])] = a["idter"].strip()
    return mun, sett


def code_lists(settlement_csv: Path, municipality_csv: Path):
    """(municipality code -> name, municipality code -> {norm name: settlement code})."""
    mun = {}
    with open(municipality_csv, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r.get("idjezik", "1") == "1":
                mun[r["MBOPS"].strip()] = r["nOPS"].strip()
    sett: dict[str, dict[str, str]] = {}
    with open(settlement_csv, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r.get("idjezik", "1") == "1":
                sett.setdefault(r["MBOPS"].strip(), {})[norm(r["nNAS"])] = r["MBNAS"].strip()
    return mun, sett


def walk(df: pd.DataFrame, mun: dict[str, str], sett: dict[str, dict[str, str]], first_row: int,
         name_col: int = 0, row_filter=None) -> tuple[dict[str, int], list[str]]:
    """Map settlement code -> row index. row_filter(row) -> bool keeps only rows of one kind
    (e.g. the 'С' total rows of an age table); rows failing it are skipped for naming."""
    by_name: dict[str, list[str]] = {}
    for code, name in mun.items():
        full = norm(name)
        by_name.setdefault(full, []).append(code)
        short = re.sub(r"\s*\(.*?\)$", "", full)  # "палилула (београд)" is listed as "палилула"
        if short != full:
            by_name.setdefault(short, []).append(code)

    def next_name(i: int) -> str | None:
        for j in range(i + 1, min(i + 12, len(df))):
            v = df.iat[j, name_col]
            if isinstance(v, str) and v.strip() and (row_filter is None or row_filter(df.iloc[j])) and norm(v) not in SUBTOTALS:
                return norm(v)
        return None
    visited: set[str] = set()
    current: str | None = None
    other_seen = False
    seen: set[str] = set()
    found: dict[str, int] = {}
    notes: list[str] = []
    for i in range(first_row, len(df)):
        raw = df.iat[i, name_col]
        if not isinstance(raw, str) or not raw.strip():
            continue
        if row_filter is not None and not row_filter(df.iloc[i]):
            continue
        n = norm(raw)
        if n in SUBTOTALS:
            # a settlement may itself be called "Градска" (Crna Trava): only after the "Остала" subtotal
            code = sett.get(current, {}).get(n) if current is not None and other_seen else None
            if code and code not in seen:
                found[code] = i
                seen.add(code)
            elif n == "остала":
                other_seen = True
            continue
        if current is not None:
            code = sett.get(current, {}).get(n)
            if code and code not in seen:
                found[code] = i
                seen.add(code)
                continue
        cands = [c for c in dict.fromkeys(by_name.get(n, [])) if c not in visited]
        if len(cands) > 1:  # same name twice: pick the one whose settlements follow
            nxt = next_name(i)
            cands = [c for c in cands if nxt in sett.get(c, {})] or cands
        if cands:
            current = cands[0]
            other_seen = False
            visited.add(current)
            continue
    all_codes = {c for d in sett.values() for c in d.values()}
    missing = sorted(all_codes - set(found))
    if missing:
        notes.append(f"{len(missing)} settlement codes not found, e.g. {missing[:5]}")
    unvisited = sorted(set(mun) - visited)
    if unvisited:
        notes.append(f"{len(unvisited)} municipalities never started: {[mun[c] for c in unvisited[:8]]}")
    return found, notes
