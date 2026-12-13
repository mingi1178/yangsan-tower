"""Round-trip the scene independently of the renderer and the traffic integrator."""

import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh

scene = Path("public/scene")
city = json.loads(gzip.decompress((scene / "city.json.gz").read_bytes()))
routes = json.loads((scene / "mobility.json").read_text())
paths = {r["id"]: r for r in routes["paths"]}
lines = {k: sh.LineString(np.array(v["points"])[:, [0, 2]]) for k, v in paths.items()}


def test_path_continuity():
    assert len(paths) == len(routes["paths"])
    for k, v in paths.items():
        p = np.array(v["points"])
        s = np.array(v["sM"])
        assert len(s) == len(p) and s[0] == 0 and np.all(np.diff(s) > 0), k
        assert (
            np.max(
                np.abs(
                    s[1:]
                    - np.cumsum(np.linalg.norm(np.diff(p[:, [0, 2]], axis=0), axis=1))
                )
            )
            < 0.025
        )
        for j in v["next"]:
            assert v["mode"] == paths[j]["mode"]
            q = np.array(paths[j]["points"])
            if v["mode"] == "walk":
                assert k in paths[j]["next"]
                assert np.min(np.linalg.norm(p[:, None] - q[None, :], axis=2)) < 0.2
            else:
                assert np.linalg.norm(p[-1] - q[0]) < 0.09, (k, j)
    assert all(e["id"] in paths for e in routes["entries"])


def test_mapped_building_clearance():
    footprints = [sh.Polygon(v["rings"][0], v["rings"][1:]) for v in city["buildings"]]
    tree = sh.STRtree(footprints)
    for k, r in paths.items():
        half = {"car": 1.25, "rail": 1.56, "walk": 0.56, "cycle": 1.27}[r["mode"]]
        assert not tree.query(lines[k], predicate="dwithin", distance=half).size, k


def test_conflicts():
    signals = {x["id"]: x for x in routes["signals"]}
    for j in routes["junctions"]:
        moves = {m["id"]: m for m in j["movements"]}
        for k, m in moves.items():
            assert 0 < m["sM"] < lines[m["enter"]].length
            for other in m["conflicts"]:
                assert k in moves[other]["conflicts"]
        if j["kind"] != "signal":
            continue
        allowed = set()
        for phase in signals[j["id"]]["phases"]:
            assert phase["seconds"] > 0
            allowed.update(phase["allow"])
            for k in phase["allow"]:
                assert not set(moves[k]["conflicts"]).intersection(phase["allow"])
        assert allowed == set(moves)


def test_two_level_crossings():
    def y(k, point):
        p = paths[k]
        return np.interp(lines[k].project(point), p["sM"], np.array(p["points"])[:, 1])

    for high, low, floor in [
        ("track-A", "sapa", 7.7),
        ("track-B", "sapb", 7.7),
        ("track-A", "west-out", 8.6),
        ("track-B", "east", 8.6),
        ("sapa", "rivera", 6.5),
        ("sapb", "riverb", 6.5),
        ("overa", "track-A", 10),
        ("overb", "track-B", 10),
    ]:
        cross = lines[high].intersection(lines[low])
        assert not cross.is_empty, (high, low)
        for p in sh.get_parts(cross):
            assert y(high, p) - y(low, p) > floor, (high, low)


def test_cycleways_match_paint_and_exclude_pedestrians():
    bikes = [v for v in paths.values() if v["mode"] == "cycle"]
    bike_ids = {i for v in bikes for i in v["sourceWayIds"]}
    walk_ids = {
        i for v in paths.values() if v["mode"] == "walk" for i in v["sourceWayIds"]
    }
    roads = {r["id"]: r for r in city["roads"]}
    assert bike_ids == {i for i, r in roads.items() if r["kind"] == "cycleway"}
    assert {490344069, 892174898, 1446179072} <= bike_ids
    assert not bike_ids.intersection(walk_ids)
    assert {892174888, 1381404489} <= walk_ids
    for bike in bikes:
        points = np.array(bike["points"])
        grade = np.diff(points[:, 1]) / np.diff(bike["sM"])
        assert np.max(np.abs(grade)) < 0.07
        centre = np.array(roads[bike["sourceWayIds"][0]]["points"])
        for i in bike["sourceWayIds"][1:]:
            nxt = np.array(roads[i]["points"])
            assert np.allclose(centre[-1], nxt[0], atol=0.001)
            centre = np.vstack([centre, nxt[1:]])
        assert np.allclose(centre, points, atol=0.001)


def test_cheongun_signals_and_turn_pockets():
    from pipeline.streets import road_line

    roads = {r["id"]: r for r in city["roads"]}
    r = roads[659444612]
    axis = road_line(r)
    assert r["lanes"] == 6 and r["width"] == 22.2
    movements = {
        j["id"]: j["movements"] for j in routes["junctions"] if j["kind"] == "signal"
    }
    for key, s, stop in [
        ("beomeo", 77.5, 21.1),
        ("leaders", 155.3, 6.65),
        ("beomgu", 236.6, 21.1),
    ]:
        assert {m["enter"] for m in movements[key]} == {"west-out", "east"}
        for m in movements[key]:
            p = lines[m["enter"]].interpolate(m["sM"])
            assert abs(axis.distance(p) - 5.82) < 0.14
            d = stop if m["enter"] == "east" else -stop
            assert abs(axis.project(p) - (s + d)) < 0.49
            assert m["clearM"] == stop * 2
    for i in (672601505, 229543651):
        assert roads[i]["lanes"] == 4 and roads[i]["width"] == 12.9
        assert any(flag & 8 == 0 for flag in roads[i]["edge"])
