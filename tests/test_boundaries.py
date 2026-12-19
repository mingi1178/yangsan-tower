import json
from pathlib import Path

import shapely as sh
from shapely.geometry import LineString, Polygon, box

from pipeline.boundaries import boundary_layer
from pipeline.ingest import ORIGIN

snap = json.loads(Path("data/snapshot/boundaries.json").read_text())
scene = json.loads(Path("public/scene/boundaries.json").read_text())
credits = json.loads(Path("data/credits.json").read_text())
UNITS = {
    "물금읍": ("4833025300", "38100120"),
    "동면": ("4833031000", "38100310"),
    "중앙동": ("4833051000", "38100580"),
    "양주동": ("4833051500", "38100590"),
}
ATTRIBUTION = (
    "본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 "
    "개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), "
    "CC BY 4.0으로 배포됩니다."
)


def test_snapshot_source():
    s = snap["source"]
    assert s["version"] == "2026-10-01"
    assert len(s["sha256"]) == 64 and set(s["sha256"]) <= set("0123456789abcdef")
    assert "CC BY 4.0" in s["license"] and "공공누리 제1유형" in s["license"]
    assert s["attribution"] == ATTRIBUTION
    assert snap["origin"] == list(ORIGIN)
    assert len(Path("data/snapshot/boundaries.json").read_bytes()) < 20_000
    assert snap["legal"] == []


def test_snapshot_units():
    got = {a["name"]: (a["code"], a["stats"]) for a in snap["admin"]}
    assert got == UNITS
    for a in snap["admin"]:
        for ring in a["rings"]:
            assert ring[0] == ring[-1]
            assert Polygon(ring).is_valid
            for x, z in ring:
                assert abs(x) <= 1300 and abs(z) <= 1300
                assert (
                    abs(round(x * 10) - x * 10) < 1e-6
                    and abs(round(z * 10) - z * 10) < 1e-6
                )


def polys():
    return {
        a["name"]: sh.unary_union([Polygon(r) for r in a["rings"]])
        for a in scene["admin"]
    }


def test_scene_coverage():
    p = polys()
    board = box(-1000, -1000, 1000, 1000)
    assert abs(sh.unary_union(list(p.values())).area - board.area) < 1
    names = list(p)
    for i, a in enumerate(names):
        for b in names[i + 1 :]:
            assert p[a].intersection(p[b]).area < 1
    for name, km2 in {
        "물금읍": 1.330,
        "동면": 1.621,
        "양주동": 1.022,
        "중앙동": 0.027,
    }.items():
        assert abs(p[name].area / 1e6 - km2) < 0.001
    for a in scene["admin"]:
        for ring in a["rings"]:
            assert all(abs(x) <= 1000 and abs(z) <= 1000 for x, z in ring)
    assert p["동면"].contains(sh.Point(0, 0))


def test_scene_lines():
    assert len(scene["lines"]) == 5
    total = 0
    frame = box(-1000, -1000, 1000, 1000).exterior
    codes = {c for c, _ in UNITS.values()}
    for ln in scene["lines"]:
        a, b = ln["between"]
        assert a != b and {a, b} <= codes
        g = LineString(ln["points"])
        total += g.length
        assert g.intersection(frame.buffer(0.2)).length < 1
    assert abs(total - 4120.5) < 1


def test_scene_labels():
    p = polys()
    for a in scene["admin"]:
        assert a["labels"]
        for x, z, r in a["labels"]:
            assert p[a["name"]].buffer(0.5).contains(sh.Point(x, z))
            assert r >= 25
    assert scene["legal"] == [] and scene["legalLines"] == []


def test_synthetic_layer():
    a = {
        "code": "A",
        "stats": "1",
        "name": "가",
        "rings": [
            [[-1300, -1300], [0, -1300], [0, 1300], [-1300, 1300], [-1300, -1300]]
        ],
    }
    b = {
        "code": "B",
        "stats": "2",
        "name": "나",
        "rings": [[[0, -1300], [1300, -1300], [1300, 1300], [0, 1300], [0, -1300]]],
    }
    out = boundary_layer({"source": {}, "admin": [a, b]})
    assert len(out["lines"]) == 1
    assert out["lines"][0]["between"] == ["A", "B"]
    ys = sorted(z for _, z in out["lines"][0]["points"])
    assert (
        all(x == 0 for x, _ in out["lines"][0]["points"])
        and abs(ys[0] + 1000) < 0.1
        and abs(ys[-1] - 1000) < 0.1
    )


def test_credits():
    tagged = [r for r in credits if len(r) == 3]
    assert [r[2] for r in tagged] == ["map-layers", "map-layers"]
    urls = {u for _, u in snap["source"]["links"]}
    assert {r[1] for r in tagged} <= urls
    public = json.loads(Path("public/scene/credits.json").read_text())
    assert public == [r for r in credits if len(r) == 2]
    assert scene["source"] == snap["source"]
