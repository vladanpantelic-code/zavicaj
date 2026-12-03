"""Check, fingerprint and record downloaded sources in pipeline/manifest.json.

Raw files arrive in the cache via pipeline/fetch.sh and fetch_tables.sh. For each source this module
checks the files are complete, computes SHA-256 (for paged ArcGIS layers: one hash over
the ordered page hashes) and writes a manifest entry. If a source's
fingerprint differs from the recorded one, it stops with SourceChanged unless
accept_changes=True, so changed figures never slip in silently.

    uv run python -m zavicaj.fetch            # register everything in the cache
    uv run python -m zavicaj.fetch --accept-changes
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path

from .sources import SOURCES, Source

PIPELINE = Path(__file__).resolve().parents[2]
MANIFEST = PIPELINE / "manifest.json"


class SourceChanged(RuntimeError):
    pass


class SourceIncomplete(RuntimeError):
    pass


def cache_dir() -> Path:
    return Path(os.environ.get("ZAVICAJ_CACHE", PIPELINE / ".cache" / "zavicaj"))


def raw_dir(source_id: str, cache: Path | None = None) -> Path:
    return (cache or cache_dir()) / "raw" / source_id


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _load(manifest: Path) -> dict[str, dict]:
    if not manifest.exists():
        return {}
    return {e["id"]: e for e in json.loads(manifest.read_text(encoding="utf-8"))}


def _save(manifest: Path, entries: dict[str, dict]) -> None:
    text = json.dumps([entries[k] for k in sorted(entries)], indent=2, ensure_ascii=False) + "\n"
    if not manifest.exists() or manifest.read_text(encoding="utf-8") != text:
        manifest.write_text(text, encoding="utf-8")


def files_for(src: Source, cache: Path | None = None) -> list[Path]:
    """The cached files of a source, checked for completeness."""
    d = raw_dir(src.id, cache)
    if src.kind == "file":
        f = d / src.filename
        if not f.exists() or f.stat().st_size == 0:
            raise SourceIncomplete(f"{src.id}: {f} is missing; run fetch.sh")
        return [f]
    count_file = d / "count.txt"
    if not count_file.exists():
        raise SourceIncomplete(f"{src.id}: no count.txt in {d}; run fetch.sh")
    count = int(count_file.read_text().strip())
    if src.expected_count is not None and count != src.expected_count:
        raise SourceChanged(f"{src.id}: server reported {count} features, expected {src.expected_count}")
    pages = sorted(d.glob("page_*.json"))
    expected_pages = (count + 999) // 1000
    if len(pages) != expected_pages or list(d.glob("*.error")):
        raise SourceIncomplete(f"{src.id}: {len(pages)} of {expected_pages} pages present; re-run fetch.sh")
    n = 0
    for p in pages:
        body = json.loads(p.read_bytes())
        if "error" in body or "features" not in body:
            raise SourceIncomplete(f"{src.id}: {p.name} is not a valid result page")
        n += len(body["features"])
    if n != count:
        raise SourceIncomplete(f"{src.id}: {n} features in pages, server said {count}")
    return pages


def register(source_id: str, *, cache: Path | None = None, manifest: Path = MANIFEST,
             accept_changes: bool = False) -> list[Path]:
    if source_id not in SOURCES:
        raise KeyError(f"unknown source id: {source_id!r}")
    src = SOURCES[source_id]
    files = files_for(src, cache)
    hashes = [_sha256(f) for f in files]
    sha = hashes[0] if len(files) == 1 else hashlib.sha256("\n".join(hashes).encode()).hexdigest()
    entries = _load(manifest)
    old = entries.get(src.id)
    if old and old["sha256"] != sha and not accept_changes:
        raise SourceChanged(f"{src.id} changed since {old['retrieved']} "
                            f"(sha256 {old['sha256'][:12]} -> {sha[:12]}): check it, then use --accept-changes")
    if not old or old["sha256"] != sha or old["url"] != src.url:
        entry = {
            "id": src.id,
            "url": src.url,
            "page": src.page,
            "retrieved": dt.date.fromtimestamp(max(f.stat().st_mtime for f in files)).isoformat(),
            "bytes": sum(f.stat().st_size for f in files),
            "sha256": sha,
            "license": src.license,
            "publisher": src.publisher,
            "title_sr": src.title_sr,
            "title_en": src.title_en,
        }
        if src.kind == "arcgis":
            entry["features"] = int((raw_dir(src.id, cache) / "count.txt").read_text().strip())
            entry["pages"] = len(files)
            entry["query"] = "where=idjezik=2, orderByFields=objectid, outSR=32634, 1000 per page"
        entries[src.id] = entry
    _save(manifest, entries)
    return files


def main() -> None:
    ap = argparse.ArgumentParser(description="Register downloaded Serbian sources in manifest_serbia.json")
    ap.add_argument("ids", nargs="*", help="source ids (default: all)")
    ap.add_argument("--accept-changes", action="store_true")
    args = ap.parse_args()
    problems = 0
    for sid in args.ids or list(SOURCES):
        try:
            files = register(sid, accept_changes=args.accept_changes)
            e = _load(MANIFEST)[sid]
            print(f"ok    {sid:28} {len(files):3} file(s) {e['bytes'] / 1e6:8.1f} MB  {e['sha256'][:12]}")
        except (SourceChanged, SourceIncomplete) as err:
            problems += 1
            print(f"FAIL  {err}")
    raise SystemExit(1 if problems else 0)


if __name__ == "__main__":
    main()
