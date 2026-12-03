import json

import pytest

from zavicaj import fetch
from zavicaj.sources import SOURCES


def _layer(cache, sid, n, bump=0):
    d = cache / "raw" / sid
    d.mkdir(parents=True, exist_ok=True)
    (d / "count.txt").write_text(f"{n}\n")
    for p, off in enumerate(range(0, n, 1000)):
        feats = [{"attributes": {"objectid": i, "vrednost": i + bump}} for i in range(off, min(off + 1000, n))]
        (d / f"page_{p:04d}.json").write_text(json.dumps({"features": feats}))


def test_registers_paged_layer(tmp_path):
    cache, man = tmp_path / "c", tmp_path / "m.json"
    _layer(cache, "settlements_pop", 4721)
    files = fetch.register("settlements_pop", cache=cache, manifest=man)
    assert len(files) == 5
    (e,) = json.loads(man.read_text())
    assert e["features"] == 4721 and e["pages"] == 5 and len(e["sha256"]) == 64 and e["publisher"]


def test_wrong_count_is_refused(tmp_path):
    cache = tmp_path / "c"
    _layer(cache, "settlements_pop", 4700)
    with pytest.raises(fetch.SourceChanged):
        fetch.register("settlements_pop", cache=cache, manifest=tmp_path / "m.json")


def test_missing_page_is_incomplete(tmp_path):
    cache = tmp_path / "c"
    _layer(cache, "settlements_pop", 4721)
    (cache / "raw" / "settlements_pop" / "page_0003.json").unlink()
    with pytest.raises(fetch.SourceIncomplete):
        fetch.register("settlements_pop", cache=cache, manifest=tmp_path / "m.json")


def test_changed_data_stops_until_accepted(tmp_path):
    cache, man = tmp_path / "c", tmp_path / "m.json"
    _layer(cache, "municipalities_pop", 170)
    fetch.register("municipalities_pop", cache=cache, manifest=man)
    _layer(cache, "municipalities_pop", 170, bump=1)
    with pytest.raises(fetch.SourceChanged):
        fetch.register("municipalities_pop", cache=cache, manifest=man)
    fetch.register("municipalities_pop", cache=cache, manifest=man, accept_changes=True)


def test_excel_file_and_unchanged_rerun(tmp_path):
    cache, man = tmp_path / "c", tmp_path / "m.json"
    src = SOURCES["xlsx_pop_1948_2022"]
    f = cache / "raw" / src.id / src.filename
    f.parent.mkdir(parents=True)
    f.write_bytes(b"PK fake xlsx")
    fetch.register(src.id, cache=cache, manifest=man)
    before = man.read_text()
    fetch.register(src.id, cache=cache, manifest=man)
    assert man.read_text() == before


def test_missing_file_is_incomplete(tmp_path):
    with pytest.raises(fetch.SourceIncomplete):
        fetch.register("xlsx_age_sex", cache=tmp_path / "c", manifest=tmp_path / "m.json")
