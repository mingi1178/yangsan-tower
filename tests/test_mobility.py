"""Round-trip the scene independently of the renderer and the traffic integrator."""

import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.ops import nearest_points

scene = Path("public/scene")
city = json.loads(gzip.decompress((scene / "city.json.gz").read_bytes()))
routes = json.loads((scene / "mobility.json").read_text())
paths = {r["id"]: r for r in routes["paths"]}
lines = {k: sh.LineString(np.array(v["points"])[:, [0, 2]]) for k, v in paths.items()}


def level(path, point):
    """Height of a path at the place on it nearest to a point in plan."""
    p = paths[path]
    return np.interp(
        lines[path].project(sh.Point(point)), p["sM"], np.array(p["points"])[:, 1]
    )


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
                # A side path may join between two vertices of the other.
                a, b = (g.coords[0] for g in nearest_points(lines[k], lines[j]))
                assert np.hypot(a[0] - b[0], a[1] - b[1]) < 0.02, (k, j)
                assert abs(level(k, a) - level(j, b)) < 0.15, (k, j)
            else:
                assert np.linalg.norm(p[-1] - q[0]) < 0.09, (k, j)
    assert all(e["id"] in paths for e in routes["entries"])


def test_mapped_building_clearance():
    footprints = [sh.Polygon(v["rings"][0], v["rings"][1:]) for v in city["buildings"]]
    tree = sh.STRtree(footprints)
    for k, r in paths.items():
        half = {"car": 1.25, "rail": 1.56, "walk": 0.56, "cycle": 1.27}[r["mode"]]
        assert not tree.query(lines[k], predicate="dwithin", distance=half).size, k


def test_split_shares():
    """A car lane with two or more successors carries one non-negative share each, summing to 1."""
    for k, v in paths.items():
        if v["mode"] != "car":
            continue
        if len(v["next"]) >= 2:
            w = v.get("split")
            assert (
                w
                and len(w) == len(v["next"])
                and min(w) >= 0
                and abs(sum(w) - 1) < 1e-9
            ), (k, w)
        else:
            assert "split" not in v, (k, v.get("split"))
    # The explicit shares are data, not the 0.6 / 0.4 default.
    for k, want in (
        ("toll-out", [0.5, 0.5]),
        ("toll-in", [0.5, 0.5]),
        ("west-in", [0.67, 0.33]),
    ):
        assert paths[k].get("split") == want, (k, paths[k].get("split"))


def test_phase_kinds():
    """Every phase has a kind; only veh phases move cars; clear is a short all-red."""
    for sig in routes["signals"]:
        kinds = [p["kind"] for p in sig["phases"]]
        for p in sig["phases"]:
            assert p["kind"] in {"veh", "clear", "side", "walk"}, (sig["id"], p)
            assert (p["kind"] == "veh") == bool(p["allow"]), (sig["id"], p)
            if p["kind"] == "clear":
                assert p["seconds"] <= 6, (sig["id"], p)
        assert "veh" in kinds, sig["id"]
        assert kinds.count("walk") == (1 if sig["id"] == "station-square" else 0), sig[
            "id"
        ]
    # Every phase that is not a vehicle phase, pinned by signal, kind and seconds.
    long_phases = sorted(
        (sig["id"], p["kind"], p["seconds"])
        for sig in routes["signals"]
        for p in sig["phases"]
        if p["kind"] in {"side", "walk"}
    )
    assert long_phases == [
        ("beomgu", "side", 24),
        ("geumo-market", "side", 14),
        ("leaders", "side", 15),
        ("station-square", "walk", 28),
        ("terminal", "side", 22),
        ("yangju-school", "side", 12),
    ]
    # Any empty phase of six seconds or less is an all-red clearance.
    for sig in routes["signals"]:
        for p in sig["phases"]:
            if not p["allow"] and p["seconds"] <= 6:
                assert p["kind"] == "clear", (sig["id"], p)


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
    for high, low, floor in [
        ("track-A", "sapa", 7.7),
        ("track-B", "sapb", 7.7),
        # Posted height limit of 4.1 m below the girders.
        ("track-A", "west-out", 6.8),
        ("track-B", "east", 6.8),
        ("sapa", "rivera", 6.5),
        ("sapb", "bank-n", 6.5),
        ("overa", "track-A", 10),
        ("overb", "track-B", 10),
    ]:
        cross = lines[high].intersection(lines[low])
        assert not cross.is_empty, (high, low)
        for p in sh.get_parts(cross):
            assert level(high, p) - level(low, p) > floor, (high, low)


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
        # The ramps over the levees and below the expressway are steep.
        assert np.max(np.abs(grade)) < 0.125
        centre = np.array(roads[bike["sourceWayIds"][0]]["points"])
        for i in bike["sourceWayIds"][1:]:
            nxt = np.array(roads[i]["points"])
            assert np.allclose(centre[-1], nxt[0], atol=0.001)
            centre = np.vstack([centre, nxt[1:]])
        assert np.allclose(centre, points, atol=0.001)


def test_into_bank_shares_one_phase():
    """Rivera and Geumo-n share one phase because their bodies never come within 1 m.

    tests/body-gaps.test.ts measures that gap from this data. Geumo-school's Geumo-s
    and Seoksan-n stay in conflict: a canary there measures 0.235 m.
    """
    signals = {x["id"]: x for x in routes["signals"]}
    junctions = {x["id"]: x for x in routes["junctions"]}
    moves = {m["id"]: m for m in junctions["into-bank"]["movements"]}
    assert {k: (m["group"], sorted(m["conflicts"])) for k, m in moves.items()} == {
        "into-bank-rivera": ("city-east", ["into-bank-bank-approach"]),
        "into-bank-geumo-n": ("city-east", ["into-bank-bank-approach"]),
        "into-bank-bank-approach": (
            "from-south",
            ["into-bank-geumo-n", "into-bank-rivera"],
        ),
    }
    phases = [
        (p["seconds"], p["kind"], sorted(p["allow"]))
        for p in signals["into-bank"]["phases"]
    ]
    assert phases == [
        (24, "veh", ["into-bank-geumo-n", "into-bank-rivera"]),
        (3, "clear", []),
        (13, "veh", ["into-bank-bank-approach"]),
        (3, "clear", []),
    ]
    school = {m["id"]: m for m in junctions["geumo-school"]["movements"]}
    assert "geumo-school-seoksan-n" in school["geumo-school-geumo-s"]["conflicts"]
    assert "geumo-school-geumo-s" in school["geumo-school-seoksan-n"]["conflicts"]
    # The deliberate empty phases: every phase with no allowed movement, by signal.
    empty = sorted(
        (sig["id"], p["kind"], p["seconds"])
        for sig in routes["signals"]
        for p in sig["phases"]
        if not p["allow"]
    )
    assert empty == EMPTY_PHASES


EMPTY_PHASES = [
    ("beomeo", "clear", 3),
    ("beomeo", "clear", 3),
    ("beomeo-sap", "clear", 3),
    ("beomeo-sap", "clear", 3),
    ("beomgu", "side", 24),
    ("cheongun", "clear", 4),
    ("cheongun", "clear", 4),
    ("city-hall", "clear", 3),
    ("city-hall", "clear", 3),
    ("geumo-market", "side", 14),
    ("geumo-school", "clear", 3),
    ("geumo-school", "clear", 3),
    ("geumo-school", "clear", 4),
    ("geumo-south", "clear", 3),
    ("geumo-south", "clear", 3),
    ("geumo-south", "clear", 3),
    ("gok", "clear", 3),
    ("gok", "clear", 3),
    ("into-bank", "clear", 3),
    ("into-bank", "clear", 3),
    ("leaders", "side", 15),
    ("sapyang", "clear", 4),
    ("sapyang", "clear", 5),
    ("sinju", "clear", 3),
    ("sinju", "clear", 3),
    ("sinju", "clear", 3),
    ("station-square", "walk", 28),
    ("terminal", "side", 22),
    ("yangju-sap", "clear", 3),
    ("yangju-sap", "clear", 3),
    ("yangju-sap", "clear", 3),
    ("yangju-school", "clear", 5),
    ("yangju-school", "clear", 5),
    ("yangju-school", "side", 12),
    ("yangju-station", "clear", 5),
    ("yangju-station", "clear", 5),
]


def kinks(points, reach=1.0):
    """Heading change (degrees) at each vertex between the chords of `reach` m on either side."""
    q = np.array(points)[:, [0, -1]]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    out = []
    for i in range(1, len(q) - 1):
        a, b = i, i
        while a > 0 and s[i] - s[a] < reach:
            a -= 1
        while b < len(q) - 1 and s[b] - s[i] < reach:
            b += 1
        u, v = q[i] - q[a], q[b] - q[i]
        if np.hypot(*u) > 1e-6 and np.hypot(*v) > 1e-6:
            out.append(
                (abs(np.degrees(np.arctan2(u[0] * v[1] - u[1] * v[0], u @ v))), s[i])
            )
    return out


def test_cheongun_signals_and_turn_pockets():
    from pipeline.streets import road_line

    roads = {r["id"]: r for r in city["roads"]}
    r = roads[659444612]
    axis = road_line(r)
    # 청운로 west of the Y is surveyed: 3 + 3 lanes, kerb to kerb 24.6 to 32.7 m (the generic
    # road was 22.2 m). `width` is the median of the measured widths.
    assert r["lanes"] == 6 and abs(r["width"] - 27.71) < 0.01
    assert min(r["widths"]) == 24.6 and max(r["widths"]) == 32.67
    chain = np.r_[
        0, np.cumsum(np.hypot(*np.diff(np.array(r["points"])[:, [0, 2]], axis=0).T))
    ]
    half = lambda s: np.interp(s, chain, r["widths"]) / 2
    movements = {
        j["id"]: j["movements"] for j in routes["junctions"] if j["kind"] == "signal"
    }
    survey_drive = {
        k: np.transpose(v)
        for k, v in json.loads(
            Path("data/overrides/road-lanes.json").read_text(encoding="utf-8")
        )["ways"]["672601505"]["drive"].items()
    }
    # The 8 main gates stand at the painted stop lines (c034 s, measured: right-hand stops
    # 54.6, 149.7 and 216.5, left-hand stops 99.3, 164.2 and 258), 0.6 to 1.1 m from them
    # because a drive line crosses the slanted line away from the axis. clearM is twice the
    # setback plus the shift to the painted line (-2.3 to +2.2 m, at most 3 m).
    for key, west, east, stop in [
        ("beomeo", 54.6, 99.3, 21.1),
        ("leaders", 149.7, 164.2, 6.65),
        ("beomgu", 216.5, 258.0, 21.1),
    ]:
        main = {"west-out", "east"}
        side = {"beomeo-se", "beomeo-nw"} if key == "beomeo" else set()
        assert {m["enter"] for m in movements[key]} == main | side
        for m in movements[key]:
            p = lines[m["enter"]].interpolate(m["sM"])
            s = axis.project(p)
            if m["enter"] in side:
                # 범어로 is surveyed (c019): the side arms leave the sim lane on the survey's drive line, which
                # is 5.9 m (right, kerb lane) and 1.9 m (left, through lane) from the axis at the stop lines, no
                # longer the platform offset 3.94. The lines the survey painted at s 393.1 (se) and 445.6 (nw)
                # carry the gates there (4.5 and 9.9 m before the old gate points, which stood on the zebras).
                # Their setback keeps the old 18.46 plus that shift (clearM 36.92 + 5.0 and + 10.6).
                beomeo = road_line(roads[672601505])
                drive = survey_drive[m["enter"] == "beomeo-nw" and "left" or "right"]
                assert (
                    abs(beomeo.distance(p) - abs(np.interp(beomeo.project(p), *drive)))
                    < 0.15
                )
                assert m["clearM"] > 36.92 and m["clearM"] - 36.92 < 12
                # kerbM 2.29 (se) and 4.76 (nw), halfM 8.15 and 6.67 after the kerbs moved in 0.2 m (they were 2.39 and 4.95, 8.35 and 6.87).
                assert 2 < m["kerbM"] < 5 and 6 < m["halfM"] < 8.5
                assert (
                    abs(
                        beomeo.project(p)
                        - (393.1 if m["enter"] == "beomeo-se" else 446.0)
                    )
                    < 1.5
                )
                continue
            want = west if m["enter"] == "west-out" else east
            assert abs(s - want) < 1.5, (m["id"], s)
            # Right drive line 6.1 to 8.8 m right of the axis (middle lane), left 9 to 11 m left.
            d = axis.distance(p)
            assert (6.0 < d < 8.9) if m["enter"] == "west-out" else (8.9 < d < 11), m[
                "id"
            ]
            assert abs(m["clearM"] - 2 * stop) < 3, m["id"]
            assert 1.5 < m["kerbM"] < 9 and abs(m["kerbM"] - (half(s) - d)) < 1.5, m[
                "id"
            ]
    # 청운로 at the Y of 양산역로 (c017 stop 508.4, c016 stop 245): painted lines found, with kerbM.
    gates = {m["id"]: m for m in movements["cheongun"]}
    west_in, east = gates["cheongun-west-in"], gates["cheongun-east"]
    assert abs(west_in["sM"] - 507.1) < 1.5 and abs(east["sM"] - 1523.0) < 1.5
    assert 6.5 < west_in["kerbM"] < 8.5 and 1.5 < east["kerbM"] < 3.5
    assert gates["cheongun-yangsan-s"]["clearM"] == 42
    assert all("kerbM" not in m for m in routes_by_enter("yangsan-s", "yangsan-n"))
    assert roads[229543651]["lanes"] == 4 and roads[229543651]["width"] == 12.9
    # 범어로 is surveyed: 4 lanes, kerb to kerb 10.65 to 22.29 m (the border start is fixed at 12.9), median 13.07.
    # Re-pinned from 13.47, 11.01 and 22.68: the first c019 build put the kerbs 0.2 m outside the read faces (the 0.2 m gap
    # between the yellow edge line and the kerb was added to faces that were already kerbs). The faces are now moved 0.2 m
    # inward as in c038, so the width equals the reading within 0.05 m (checked at s 80 to 690), 0.4 m less than before.
    assert roads[672601505]["lanes"] == 4 and roads[672601505]["width"] == 13.07
    assert (
        min(roads[672601505]["widths"]) == 10.65
        and max(roads[672601505]["widths"]) == 22.29
    )
    for i in (672601505, 229543651):
        assert any(flag & 8 == 0 for flag in roads[i]["edge"])


def routes_by_enter(*lanes):
    return [
        m
        for j in routes["junctions"]
        if j["id"] in ("sapyang", "cheongun")
        for m in j["movements"]
        if m["enter"] in lanes
    ]


def test_cheongun_lanes_are_smooth():
    """The eight 청운로 lanes follow the drive lines, meet at the Y and bend without kinks."""
    names = ["west-in", "west-mid", "west-out", "east", "yangsan-s", "yangsan-n"]
    # Heading change at one vertex between 1 m chords: before this build the lanes held 27.2
    # (east, 610 to c016), 25.1 (west-out, c017 to 609), 12.6 at the Y and 21.1 in turn-n.
    for k in names:
        assert max([a for a, _ in kinks(paths[k]["points"])], default=0) < 10, k
        assert zigzag(paths[k]["points"])[0] < 15, k
    # The Y: the two river lanes are eased onto 659444612's lane over 35 m (0 to 8 m apart).
    for k, x, z in [("west-out", -663.0, -154.0), ("east", -650.8, -141.1)]:
        pts = np.array(paths[k]["points"])
        near = np.hypot(pts[:, 0] - x, pts[:, 2] - z) < 12
        # an empty or tiny window would pass the kink test without looking at anything (6 today)
        assert near.sum() >= 5, (k, int(near.sum()))
        assert all(a < 6 for a, _ in kinks(pts[near])), k
    # The turns leave and enter their lanes within 4 degrees and stay under 12 between.
    for k in ("turn-w", "turn-n"):
        assert max(a for a, _ in kinks(paths[k]["points"])) < 12, k

    def heading(lane, end):
        p = np.array(paths[lane]["points"])[:, [0, 2]]
        u = p[-1] - p[-2] if end else p[1] - p[0]
        return np.arctan2(u[1], u[0])

    for lane, turn in [
        ("west-in", "turn-n"),
        ("turn-n", "yangsan-n"),
        ("yangsan-s", "turn-w"),
        ("turn-w", "west-out"),
    ]:
        d = heading(turn, False) - heading(lane, True)
        assert abs(np.degrees((d + np.pi) % (2 * np.pi) - np.pi)) < 4, (lane, turn)


def test_cheongun_lanes_keep_off_the_lines():
    """The 청운로 car lanes keep their distance from the painted lines and kerbs of the surveyed ways.

    Clearance as in work/lanes-tools/lanes/lanecheck.py: the lane sampled every 2 m, against every
    painted line and the two kerbs of the way. The floors are the dev numbers (2026-12-16) less
    0.1 m. West-out and east pass 0.86 m from the c034 kerb at its far end (s 470), by design.
    """
    from pipeline import road_survey as survey

    floors = {
        ("west-in", 170417862): 1.2,
        ("west-mid", 170417862): 7.0,
        ("west-mid", 800631678): 5.0,
        ("west-out", 800631678): 1.4,
        ("west-out", 659444609): 1.4,
        ("west-out", 659444612): 0.75,
        ("east", 659444612): 0.75,
        ("east", 659444610): 1.1,
        ("east", 488866617): 1.0,
        ("east", 275735653): 1.1,
    }
    for lane in ("west-in", "west-mid", "west-out", "east"):
        line = lines[lane]
        pts = sh.get_coordinates(
            sh.line_interpolate_point(line, np.arange(0, line.length, 2.0))
        )
        for way in paths[lane]["sourceWayIds"]:
            axis, row = survey.AXES[way], survey.ROADS[way]
            s = sh.line_locate_point(axis, sh.points(pts))
            near = (sh.distance(axis, sh.points(pts)) < 16) & (s > 0.5)
            near &= s < axis.length - 0.5
            if near.sum() < 5:
                continue
            s = s[near]
            base = survey.spot(way, s, np.zeros(len(s)))
            right = survey.spot(way, s, np.ones(len(s))) - base
            t = ((pts[near] - base) * right).sum(axis=1)
            half = np.interp(s, *np.transpose(row["width"])) / 2
            marks = [np.transpose(v) for _, v in row.get("lines", [])]
            gaps = []
            for S, T, H in zip(s, t, half):
                at = [np.interp(S, *v) for v in marks if v[0][0] <= S <= v[0][-1]]
                gaps.append(min([abs(T - x) for x in at] + [H - abs(T)]))
            floor = floors.pop((lane, way))
            assert min(gaps) > floor, (lane, way, round(min(gaps), 2), floor)
            # at most 2 % of the samples of a stretch within 1 m of a line or kerb
            assert np.mean(np.array(gaps) < 1.0) <= 0.02, (lane, way)
    assert not floors, floors  # a stretch that no lane runs on any more


def test_geumo_shop_frontage():
    from pipeline.profiles import GEUMO_SITE
    from pipeline.streets import road_line

    roads = {r["id"]: r for r in city["roads"]}
    way = roads[GEUMO_SITE["way"]]
    assert (way["lanes"], way["width"]) == (4, 13.2)
    axis = road_line(way)
    trees = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    trees = sh.points(trees[trees[:, 4] == 3][:, [0, 2]] * 0.1)
    for s in GEUMO_SITE["beds"]:
        p = axis.interpolate(s)
        x, z = np.subtract(
            axis.interpolate(s + 1.25).coords[0], axis.interpolate(s - 1.25).coords[0]
        )
        centre = np.array(p.coords[0]) + np.array([-z, x]) * GEUMO_SITE[
            "offset"
        ] / np.hypot(x, z)
        assert np.sum(sh.distance(trees, sh.Point(centre)) < 0.09) == 1
    signals = [j for j in routes["junctions"] if j["id"].startswith("geumo-")]
    assert len(signals) == 3
    for j in signals:
        expected = {
            "geumo-school": {"market-n", "geumo-s", "seoksan-n"},
            "geumo-market": {"market-n", "market-s"},
            "geumo-south": {"market-n", "market-s", "geumo15-e", "seoksan-s"},
        }
        assert {m["enter"] for m in j["movements"]} == expected[j["id"]]
        for m in j["movements"]:
            stop = lines[m["enter"]].interpolate(m["sM"])
            centre = min(sh.points(GEUMO_SITE["junctions"]), key=stop.distance)
            arm = m["enter"]
            offset = 2.03 if arm.startswith(("geumo15-", "seoksan-")) else 4.72
            distance = 14.7 if arm == "seoksan-s" else 12.6
            assert abs(stop.distance(centre) - np.hypot(distance, offset)) < 0.36
    # No vehicle is introduced or removed in front of the shops. The
    # branch touches the river road on real right turns at both ends.
    assert paths["geumo-n"]["next"] == ["riverb"]
    assert paths["bank-in"]["next"] == ["bank-approach", "geumo15-e"]
    assert paths["bank-approach"]["next"] == ["bank-mid", "bend-out"]
    assert paths["rivera"]["next"] == ["river-s", "bend-in"]
    assert paths["geumo-s"]["next"] == ["market-s", "seoksan-s"]
    merge = next(j for j in routes["junctions"] if j["id"] == "into-bank")
    assert all(m["sM"] > 6.1 for m in merge["movements"])
    towers = {q["id"]: q for q in city["buildings"]}
    for i, h, n in [
        ("659441466", 4.7, 1),
        ("659441469", 10.45, 2),
        ("1546198299", 24.7, 5),
    ]:
        b = towers[i]
        assert b["levels"] == n and b["method"] == "register"
        assert h - 0.45 < b["h"] - b["base"] - 0.85 < h + 1
    door = sh.Point(98.4, 642.86)
    assert all(door.distance(sh.Point(x, z)) > 3.8 for x, z, _ in city["bays"])


def test_yangju_school_frontage():
    from pipeline.geo import District
    from pipeline.profiles import YANGJU_SITE as site
    from pipeline.streets import road_line

    roads = {r["id"]: r for r in city["roads"]}
    way = roads[site["way"]]
    axis = road_line(way)
    assert way["lanes"] == 4 and way["width"] == 11.8
    back = roads[471714701]
    # c027 is surveyed lane by lane (user approved on 2026-12-17, with one kind-4 tree
    # re-snapping 1 cm in y); the width is the surveyed carriageway, not the old 6.2.
    assert (back["lanes"], back["width"]) == (2, 7.04)
    assert paths["yangju-w"]["next"] == paths["bank-school"]["next"] == ["bank-n"]
    assert paths["riverb"]["next"] == ["bank-school", "yangju-e"]
    assert abs(lines["yangju-in"].coords[0][1] + 1000) < 1
    assert abs(lines["yangju-e"].coords[-1][1] + 1000) < 1
    for b in city["buildings"]:
        if b["id"] in {"488850003", "490248912", "660880404", "488805178", "488805175"}:
            assert b["method"] == "register"
            assert 13.75 < sh.Polygon(b["rings"][0]).distance(axis) < 15.61

    def offset(s, t):
        p = np.array(axis.interpolate(s).coords[0])
        a, b = np.subtract(
            axis.interpolate(s + 1.25).coords[0], axis.interpolate(s - 1.25).coords[0]
        )
        return sh.Point(p + np.array([-b, a]) * t / np.hypot(a, b))

    trees = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    street = sh.points(trees[trees[:, 4] == 4][:, [0, 2]] * 0.1)
    assert len(street) == len(site["beds"]) + len(site["school"])
    for key, sign in [("beds", 1), ("school", -1)]:
        for s in site[key]:
            assert (
                np.sum(sh.distance(street, offset(s, sign * site["offset"])) < 0.09)
                == 1
            )
            assert min(abs(n - s) for n in site["crossings"]) > 3.02
    # The moving lane accommodates a 2.47 m bus. Check all three loading
    # positions against the simulated lane, the kerb and zebra bars.
    for s, kind, _ in site["stops"]:
        half = (1.83, 1.92, 2.19)[kind] / 2
        end = (4.58, 4.76, 6.54)[kind] / 2
        body = sh.LineString(
            [offset(s - end, site["stopOffset"]), offset(s + end, site["stopOffset"])]
        )
        assert body.distance(lines["yangju-e"]) > half + 1.235 + 0.32
        assert site["stopOffset"] + half < way["width"] / 2
        assert min(abs(s - k) for k in site["crossings"]) > end + 2.04
    d = District()
    nodes = [j for j in routes["junctions"] if j["id"].startswith("yangju-")]
    assert len(nodes) == 3
    for j, s in zip(nodes, site["corners"], strict=True):
        center = sh.Point(d.nodes[j["node"]])
        assert abs(axis.project(center) - s) < 0.12
        for m in j["movements"]:
            assert (
                abs(m["clearM"] / 2 + m["sM"] - lines[m["enter"]].project(center))
                < 0.03
            )


def test_sapnyang_frontage():
    from shapely.affinity import rotate

    from pipeline.geo import District
    from pipeline.profiles import SAP_SITE as site
    from pipeline.streets import road_line

    d = District()
    way = next(r for r in city["roads"] if r["id"] == site["way"])
    line = road_line(way)
    assert (way["lanes"], way["width"]) == (6, 20.4)
    assert 820 < line.length < 826
    terrain = np.frombuffer(
        gzip.decompress((scene / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((801, 801))
    for x, y, z in way["points"]:
        if 203 < x < 500:
            assert (
                abs(
                    y - terrain[round((z + 1000) / 2.5), round((x + 1000) / 2.5)] * 0.01
                )
                < 0.34
            )
    crossings = {
        "terminal": {"sapa": 6877736774, "sapb": 6877736775},
        "sapyang": {
            "sapa": 6877736773,
            "sapb": 6877736776,
            "yangsan-s": 6877736777,
            "yangsan-n": 8292520154,
        },
        "yangju-sap": {
            "sapa": 6877736770,
            "sap-ne": 6877736771,
            "yangju-in": 6877736772,
            "yangju-e": 6877736769,
        },
    }
    for name, targets in crossings.items():
        j = next(q for q in routes["junctions"] if q["id"] == name)
        assert len(j["movements"]) == len(targets) and j["kind"] == "signal"
        for m in j["movements"]:
            foot = sh.Point(d.nodes[targets[m["enter"]]])
            assert 4.68 < lines[m["enter"]].project(foot) - m["sM"] < 4.94

    def locate(s, t):
        p = np.array(line.interpolate(s).coords[0])
        a, b = np.subtract(
            line.interpolate(s + 1.25).coords[0], line.interpolate(s - 1.25).coords[0]
        )
        return sh.Point(p + t * np.array([-b, a]) / np.hypot(a, b))

    trees = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    grates = sh.points(trees[trees[:, 4] == 6][:, [0, 2]] * 0.1)
    assert len(grates) == len(site["beds"])
    for bed in site["beds"]:
        assert min(sh.distance(grates, locate(bed, site["offset"]))) < 0.075
        assert not site["pumpAccess"][0] - 2.5 < bed < site["pumpAccess"][1] + 2.5
    ids = json.loads(Path("data/overrides/14-terminal.json").read_text())
    stores = {
        b["id"]: sh.Polygon(b["rings"][0])
        for b in city["buildings"]
        if b["id"] in ids and b["method"] == "register"
    }
    assert len(stores) == 12
    built = sh.union_all(list(stores.values()))
    for node, s, side, t in site["stops"]:
        assert locate(s, side * t).distance(sh.Point(d.nodes[node])) < 0.085
        platform = sh.LineString([locate(s + ds, side * t) for ds in [-2.95, 2.95]])
        assert platform.distance(built) > 1.9
        assert min(sh.distance(grates, platform)) > 5.3
        assert platform.distance(line) > 14.6
    # Check the entire rectangular stall, including car overhang, against
    # the original parking polygon, instead of testing only the centre.
    parking = d.areas[494788040].shape
    stalls = []
    for x, z, angle in city["bays"]:
        if not parking.contains(sh.Point(x, z)):
            continue
        stall = rotate(
            sh.box(x - 2.43, z - 1.212, x + 2.43, z + 1.212), angle, use_radians=True
        )
        assert parking.buffer(0.12).covers(stall) and stall.distance(built) > 0.41
        assert all(stall.distance(other) > 0.09 for other in stalls)
        stalls.append(stall)
    assert len(stalls) == 16


def test_sinju_shopping_street():
    from pipeline.profiles import SINJU_SITE as site
    from pipeline.streets import road_line

    blocks = {q["id"]: q for q in city["buildings"]}
    assert not blocks.keys() & {"1369845986", "1369817968"}
    assert blocks["672510326"]["finish"]["style"] == "sinju-cafe"
    assert blocks["672510328"]["finish"]["style"] == "community"
    stores = [blocks[str(i)] for i in range(672510334, 672510340)]
    assert [b["levels"] for b in stores] == [2, 5, 5, 2, 5, 5]
    assert all(b["method"] == "register" for b in stores)
    shops = sh.union_all([sh.Polygon(b["rings"][0]) for b in stores])
    roads = {r["id"]: r for r in city["roads"]}
    road = roads[site["way"]]
    line = road_line(road)
    # Group 6 surveyed 신주로 (aerial, 2+2 through lanes, 15-21.6 m between the kerbs). Before: the mapped
    # 17.8 m and 6 lanes, shops more than half the width + 5.8 m from the axis (nearest 14.6 m).
    # Now: the survey's median width and through lanes; the shops are measured from the local kerb
    # (nearest 5.38 m from it; they stood 14.08 m from the axis, 0.5 m closer than the old axis).
    assert road["width"] == 17.63 and road["lanes"] == 4
    local = np.array(road["widths"]) / 2
    nearest = [
        shops.distance(sh.Point(x, z)) - h
        for (x, _, z), h in zip(road["points"], local, strict=True)
    ]
    assert min(nearest) > 5.3
    assert shops.distance(road_line(roads[672510333])) > 1.62
    p = np.diff(np.array(road["points"]), axis=0)
    assert (abs(p[:, 1]) / np.linalg.norm(p[:, [0, 2]], axis=1)).max() < 0.041
    paths = [
        672601552,
        672601549,
        672601553,
        672601554,
        672601558,
        672601559,
        672809497,
    ]
    for s, way in zip(site["crossings"], paths, strict=True):
        path = road_line(roads[way])
        # was < 0.018 m from the mapped line; the surveyed axis lies up to 0.23 m beside it (0.17-0.23 m here),
        # and each crossing path still ends on it
        assert path.distance(line.interpolate(s)) < 0.25
    trees = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    grates = sh.points(trees[trees[:, 4] == 7][:, [0, 2]] * 0.1)
    assert len(grates) == len(site["beds"]) + len(site["school"]) == 30
    # was > 4.5 m: the surveyed axis moved toward the shops, the grates keep their chainage and offset from it
    # (nearest 4.157 m now; tree positions are stored in 0.1 m steps). Street view (2026-01) found the shop-side
    # trunks 0.45-0.8 m from the kerb at s 379-420 and trunk to wall 4.4-6.4 m at one storefront (s 405-411),
    # which neither confirms nor refutes the old 4.5 m
    assert min(sh.distance(grates, shops)) > 4.1
    near_shops = line.offset_curve(site["offset"])
    for point in grates:
        s = line.project(point)
        beds = site["beds"] if point.distance(near_shops) < 1.0 else site["school"]
        assert min(abs(s - bed) for bed in beds) < 0.09
        assert abs(line.distance(point) - abs(site["offset"])) < 0.082
        assert min(abs(s - cross) for cross in site["crossings"]) > 5.3


def test_city_bus_stops():
    from pipeline.geo import District
    from pipeline.stops import BIS, DESIGN, frame
    from pipeline.streets import footprint, half_width, road_line

    d = District()
    osm = {
        node
        for node, tags in d.tags.items()
        if tags.get("highway") == "bus_stop"
        and node in d.nodes
        and max(map(abs, d.nodes[node])) <= 1000
    }
    assert set(map(int, DESIGN["osm"])) == osm
    assert len(set(DESIGN["osm"].values())) == len(osm) == 16
    trees = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    solids = sh.STRtree(
        [
            *(sh.Polygon(b["rings"][0]) for b in city["buildings"]),
            *(sh.Point(x, z).buffer(2.52) for x, z, _ in city["bays"]),
            *sh.points(trees[:, [0, 2]] * 0.1),
        ]
    )
    streets = [r for r in city["roads"] if not r["tunnel"] and r["lanes"] > 0]
    carriageways = sh.STRtree([footprint(r, quad_segs=2) for r in streets])
    models = {}
    shifts = []
    for i, r in enumerate(streets):
        if not r.get("platforms"):
            continue
        axis = road_line(r)
        for record in r["platforms"]:
            code, side, s = record["id"], record["side"], record["sM"]
            assert code not in models and side in (-1, 1)
            assert not r["one"] or side > 0
            assert 8.3 < s < axis.length - 8.3
            ref = BIS["stops"][str(code)]
            assert record["lines"] == ref["lines"] and record["lines"]
            assert record["name"] == ref["name"].replace(".", "·")
            p, u, n = frame(axis, s)
            center = p + n * side * record["offset"]
            assert np.dot(np.array(ref["xz"]) - p, n) * side > 0
            shifts.append(np.linalg.norm(ref["xz"] - center))
            # Photographs put the shelter of 4314 10.6 m west of its BIS point.
            # 4484 stands 3 m behind its BIS point, ahead of which the survey paints the stop bar (c010 s 316).
            limit = 18 if code in (3393, 3396, 4314) else 7.5 if code == 4484 else 7.0
            assert shifts[-1] < limit
            gap = record["offset"] - half_width(r, s) - record["bay"]
            assert gap > (0.98 if record["post"] else 1.62)
            limit = 0.41 if record["post"] else 2.978
            roof = sh.LineString([center - u * limit, center + u * limit])
            assert not len(solids.query(roof, predicate="dwithin", distance=1.21)), code
            assert not set(
                carriageways.query(roof, predicate="dwithin", distance=1.179)
            ) - {i}, code
            if not record["post"]:
                pole = sh.Point(center + u * side * 3.97)
                assert not len(
                    solids.query(pole, predicate="dwithin", distance=0.48)
                ), code
            models[code] = record
    assert set(models) == set(map(int, BIS["stops"])) and len(models) == 51
    assert sum(item["post"] for item in models.values()) == 7
    assert len([s for s in models.values() if s["bay"]]) == 2
    # 4630 stays at BIS chainage 432.8; the c009 left lamp was moved inside its ±2 m reading to s 428.4 so the stop's step and queue clear it.
    # The median of the 51 shifts was 2.58 and is 2.84 with the measured 양산대로 kerbs. The old limit was 2.7.
    # Stops 1429 (c022), 5139 (c033) and 2808 (c021) stand 2.7, 3.7 and 1.7 m further out, beside the measured
    # kerbs instead of the nominal 10.45 m road: their shifts went 2.88 -> 4.00, 1.70 -> 4.67, 1.16 -> 2.14.
    # BIS marks 1429 and 5139 on the carriageway, so their shifts grow with the width. For 2808 the BIS point (t 7.36)
    # lies 0.41 m beyond its kerb (6.95): its shift comes from the platform moving out with the kerb. None is near the 7.0 m limit.
    assert np.median(shifts) < 2.9
    assert (models[4544]["side"], models[4737]["side"]) == (1, -1)
    assert len(BIS["links"]) == 50
    for u, v, lines_for_link in BIS["links"]:
        assert set(lines_for_link) <= set(models[u]["lines"]) & set(models[v]["lines"])
    assert {(u, v) for u, v, ls in BIS["links"] if "8" in ls} >= {
        (4629, 4544),
        (4737, 4630),
    }


def test_bus_service_sources():
    from itertools import pairwise

    from pipeline.buses import services
    from pipeline.stops import BIS

    roads = {r["id"]: r for r in city["roads"]}
    assert routes["buses"] == services(paths, roads, routes["entries"])
    links = {(a, b): lines for a, b, lines in BIS["links"]}
    visited = set()
    for bus in routes["buses"]:
        line, path = bus["line"], bus["path"]
        assert all(paths[p]["mode"] == "car" for p in path)
        assert all(b in paths[a]["next"] for a, b in pairwise(path))
        assert all(not p.startswith(("toll-", "join-", "exit-")) for p in path)
        codes = [c["id"] for c in bus["calls"]]
        visited.update(codes)
        for a, b in pairwise(codes):
            assert line in links[a, b]
        for c in codes:
            assert line in BIS["stops"][str(c)]["lines"]
    assert {4544, 4737, 3393, 3396} <= visited
    assert visited == set(map(int, BIS["stops"]))


def test_gangbyeon_footway_and_motor_bridge_landings():
    from pipeline import road_survey
    from pipeline.profiles import chain

    roads = {r["id"]: r for r in city["roads"]}
    # The footway is not a separate cantilever: it lies on the west pavement of the
    # surveyed deck, between the guard rail (kerb + 0.55 m) and the deck edge.
    assert roads[659818714]["carried"]
    walk = np.array(roads[659818714]["points"])
    road = np.array(roads[170472156]["points"])
    axis = road_survey.AXES[170472156]
    s = road_survey.chainage(170472156, walk[:, [0, 2]])
    p = sh.get_coordinates(sh.line_interpolate_point(axis, s))
    ahead = road_survey.spot(170472156, s, np.ones(len(s))) - p
    off = ((walk[:, [0, 2]] - p) * ahead).sum(1)
    kerb = road_survey.widths(170472156, walk[:, [0, 2]]) / 2
    edge = np.interp(s, *np.transpose(road_survey.ROADS[170472156]["deck"]["right"]))
    assert np.all(off > kerb + 0.55) and np.all(off < edge)
    at = road_survey.chainage(170472156, road[:, [0, 2]])
    level = np.interp(s, at, road[:, 1])
    assert np.allclose(walk[:, 1] - level, road_survey.PAVEMENT, atol=0.02)
    assert np.linalg.norm(walk[0] - roads[659818712]["points"][0]) < 0.01
    # South of the bridge the footway starts where the deck pavement of 279969682
    # ends (s >= 15), so it joins the bridge in height only; the first 15 m are
    # the deck's own pavement and nothing pokes through it.
    first = np.array(roads[659818715]["points"][0])
    assert abs(first[1] - walk[-1][1]) < 0.01
    assert road_survey.chainage(279969682, first[None, [0, 2]])[0] >= 14.9
    for i, direction in [
        (170472136, -1),
        (1500221270, 1),
        (1500221269, 1),
        (305952962, 1),
    ]:
        p = np.array(roads[i]["points"])[::direction]
        s = chain(p[:, [0, 2]])
        grade = np.diff(p[:, 1]) / np.diff(s)
        assert max(abs(grade[s[:-1] < 26])) < 0.06, i


def test_sinju_junction():
    from pipeline import road_survey
    from pipeline.profiles import SINJU_SITE
    from pipeline.streets import road_line

    junction = next(q for q in routes["junctions"] if q["id"] == "sinju")
    moves = {m["enter"]: m for m in junction["movements"]}
    assert set(moves) == {"sap-in", "sapb", "sinju-se"}
    assert set(paths["sinju-se"]["next"]) == {"sinju-left", "sinju-right"}
    assert paths["sinju-left"]["next"] == ["sapa"]
    assert paths["sinju-right"]["next"] == ["sap-out"]
    assert paths["sap-left"]["next"] == paths["sap-right"]["next"] == ["sinju-nw"]
    road = next(r for r in city["roads"] if r["id"] == SINJU_SITE["way"])
    bar = lines["sinju-se"].interpolate(moves["sinju-se"]["sM"])
    location = road_line(road).project(bar)
    # Group 6 surveyed 신주로. The gate used to be 4.826 m before the mapped crossing node (439.12), at 434.30. It now
    # snaps to the painted stop bar of the survey (c010 s 441.6, way chainage 431.7), 2.47 m earlier, with the
    # painted kerb distance and road half width in the gate.
    assert abs(location - (441.6 - 9.9)) < 0.3, location
    assert abs(SINJU_SITE["crossings"][-2] - 4.826 - location - 2.47) < 0.3
    assert moves["sinju-se"]["kerbM"] > 1 and moves["sinju-se"]["halfM"] > 6
    bay = next(p for p in road["platforms"] if p["id"] == 4484)
    # Include paint half-widths at the front of the bay and at the bar.
    outer = bay["sM"] + 6.85 + 0.056
    # The painted stop bar of the survey that this bus must stay behind (right side, ahead of the bay).
    ahead = [
        row[0]
        for row in road_survey.ROADS[SINJU_SITE["way"]]["stop"]
        if row[1] + row[3] > 0 and row[0] > bay["sM"]
    ]
    assert min(ahead) - 0.2 > outer, (min(ahead), outer)
    for gate in moves.values():
        assert set(gate["conflicts"]) == {g["id"] for g in moves.values() if g != gate}


def test_seoksan_village_links():
    from pipeline.profiles import GOK
    from pipeline.streets import road_line

    roads = {r["id"]: r for r in city["roads"]}
    circle = roads[GOK["way"]]
    assert circle["one"] and circle["drive"]
    assert np.allclose(np.array(circle["points"])[:, 1], GOK["center"][1], atol=0.03)
    for lane in ("village-s", "village-n"):
        # The short roundabout chords should never cause a sudden reversal.
        xy = np.array(lines[lane].coords)
        d = np.diff(xy, axis=0)
        angles = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        ds = np.linalg.norm(d, axis=1)
        assert np.max(np.abs(np.diff(angles)) / ((ds[1:] + ds[:-1]) * 0.5)) < 0.13
    west = next(q for q in routes["junctions"] if q["id"] == "gok")
    assert {g["enter"] for g in west["movements"]} == {"daero-n", "south3"}
    assert paths["gok-link"]["next"] == paths["daero-n"]["next"] == ["north1"]
    assert paths["south3"]["next"] == ["daero-s", "gok-left"]
    # The pad ends before the side street starts on the northbound side.
    village = roads[GOK["south"]]
    sign = next(p for p in village["platforms"] if p["id"] == 4413)
    edge = road_line(village).offset_curve(-village["width"] / 2)
    junction = road_line(roads[661315095])
    end = edge.interpolate(sign["sM"] + 6.38)
    assert junction.distance(end) > roads[661315095]["width"] / 2


def test_city_hall_stop():
    approach = paths["city-in"]
    assert approach["sourceWayIds"] == [664947823]
    zone = next(j for j in routes["junctions"] if j["id"] == "city-hall")
    bar = next(m["sM"] for m in zone["movements"] if m["enter"] == "city-in")
    services = {b["line"]: b for b in routes["buses"] if b["calls"][0]["id"] == 5230}
    for line, turn, stop in [("10", "sap-yangju", 3397), ("11", "sap-centre", 4526)]:
        bus = services[line]
        assert bus["path"][:4] == ["city-in", "city-turn", "sap-ne", turn]
        assert bus["calls"][1]["id"] == stop
        # Even the fastest permitted entry needs its full braking distance.
        d = bus["calls"][0]["sM"]
        assert 10 + (approach["speedMps"] * 1.07) ** 2 / (2 * 1.81) < d < bar - 6


def test_single_guideway():
    from pipeline.geo import District
    from pipeline.streets import ground_line

    site = city["yangsanLine"]
    d = District()
    a, b = site["inside"]
    q = np.asarray(site["points"])
    path = sh.LineString(q[a : b + 1][:, [0, 2]])
    assert site["way"] == 659862294
    assert abs(path.length - 176) < 0.2
    assert q[a, 0] == q[b, 0] == 1000 and np.all(q[a + 1 : b, 0] < 1000)
    assert (
        max(sh.distance(sh.points(q[a : b + 1][:, [0, 2]]), d.ways[site["way"]].shape))
        < 0.53
    )
    assert min(q[a : b + 1, 1]) > 8.95
    assert (
        np.max(
            np.abs(np.diff(q[:, 1]))
            / np.linalg.norm(np.diff(q[:, [0, 2]], axis=0), axis=1)
        )
        < 0.046
    )
    roads = sh.union_all(
        [
            ground_line(r).buffer(r["width"] / 2)
            for r in city["roads"]
            if not r["tunnel"] and r["lanes"] > 0
        ]
    )
    buildings = sh.union_all(
        [sh.Polygon(t.get("outer", t["rings"])[0]) for t in city["buildings"]]
    )
    assert path.distance(buildings) > 3.51
    for x, _, z, _ in site["supports"]:
        p = sh.Point(x, z)
        assert min(roads.distance(p), buildings.distance(p)) > 1.17
    station = sh.Point(site["station"][:2])
    assert station.distance(d.ways[1089038345].shape.centroid) < 0.02
    skyline = np.frombuffer(
        gzip.decompress((scene / "skyline.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 7)
    assert min(sh.distance(station, sh.points(skyline[:, :2] * 0.25))) > 5.0


def test_geumo16_shopfronts_and_bus_clearance():
    from pipeline.streets import road_line

    root = Path("data/overrides")
    road = json.loads((root / "geumo16-road.json").read_text())
    ids = json.loads((root / "14-geumo16.json").read_text())
    rows = [b for b in city["buildings"] if b["id"] in ids]
    assert len(rows) == 12
    assert all(b["method"] == "register" and b["use"] == "commercial" for b in rows)
    blocks = [sh.Polygon(b["rings"][0]) for b in rows]
    shops = sh.union_all(blocks)
    assert sum(p.area for p in blocks) - shops.area < 0.01
    roads = {r["id"]: r for r in city["roads"]}
    main = roads[road["way"]]
    line = road_line(main)
    assert shops.distance(line) > main["width"] * 0.5 + 4.9
    assert shops.distance(road_line(roads[1323085243])) > 5.8
    trees = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    pits = sh.points(trees[trees[:, 4] == 8][:, [0, 2]] * 0.1)
    assert len(pits) == len(road["beds"]) == 13
    assert min(sh.distance(pits, shops)) > 4.0
    kerb = line.offset_curve(road["offset"])
    for hole in pits:
        s = line.project(hole)
        assert hole.distance(kerb) < 0.09
        assert min(abs(s - bed) for bed in road["beds"]) < 0.09
        assert abs(s - road["rack"]) > 4
        for stop in main["platforms"]:
            if stop["side"] == 1:
                assert abs(s - stop["sM"]) > 9


def test_outer_continuations():
    records = json.loads(gzip.decompress((scene / "edgeways.json.gz").read_bytes()))
    outside = {v["id"]: v for v in records}
    inner = {
        q["id"]: q
        for q in city["roads"]
        # Other streets reach the border on an embankment.
        if (q["raised"] and q["id"] != 279969682 or q["kind"] == "motorway_link")
        and any(
            max(abs(x), abs(z)) >= 999.92
            for x, _, z in (q["points"][0], q["points"][-1])
        )
    }
    assert set(outside) == set(inner) and len(inner) == 7
    decks = {}
    for key, r in outside.items():
        p = np.array(r["points"])
        assert r["w"] == inner[key]["width"]
        assert (
            min(np.linalg.norm(p[0] - np.asarray(q)) for q in inner[key]["points"])
            < 0.001
        )
        d = np.linalg.norm(np.diff(p[:, ::2], axis=0), axis=1)
        assert d.min() > 5 and d.max() < 7
        assert np.max(np.abs(np.diff(p[:, 1])) / d) < 0.061
        decks[key] = sh.LineString(p[:, ::2])
        assert len(r["open"]) == len(p)
    top = 1177509841
    assert decks[1177509830].distance(decks[1177509831]) > 11
    assert decks[305952967].distance(decks[305952968]) > 11

    def elevation(key, pt):
        p = np.array(outside[key]["points"])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, ::2], axis=0), axis=1))]
        return np.interp(decks[key].project(pt), s, p[:, 1])

    for k in [1177509830, 1177509831]:
        junction = decks[k].intersection(decks[top])
        assert junction.geom_type == "Point"
        assert elevation(top, junction) - elevation(k, junction) - 1.747 > 4.9
        for high, low in [(k, top), (top, k)]:
            for j in outside[high]["piers"]:
                x, _, z = outside[high]["points"][j]
                assert decks[low].distance(sh.Point(x, z)) > outside[low]["w"] / 2 + 4
    # Exact same Vehicle passes the cut. The outer pieces have no stop
    # offsets and run only over the known, untapered part of a deck.
    for lane, key, end in [
        ("ne1", 305952968, 0),
        ("ne-fast", 305952968, 0),
        ("ne-fast", 1177509831, -1),
        ("ne3", 1177509831, -1),
        ("sw1", 1177509830, 0),
        ("sw-fast", 1177509830, 0),
        ("sw3", 305952967, -1),
        ("sw-fast", 305952967, -1),
        ("overa", 170417861, -1),
        ("overb", 170417861, 0),
    ]:
        p = np.asarray(paths[lane]["points"])
        if end:
            p = p[::-1]
        assert max(abs(p[0, ::2])) > 1062
        stop = int(
            np.argmin(
                np.linalg.norm(
                    p[:, ::2] - np.array(outside[key]["points"][0][::2]), axis=1
                )
            )
        )
        assert stop >= 16
        for x, y, z in p[:stop]:
            q = sh.Point(x, z)
            assert decks[key].distance(q) + 1.34 < outside[key]["w"] / 2
            assert abs(y - elevation(key, q)) < 0.047


# Car lanes must not wobble: inside any 10 m of a path the turns may cancel out by
# at most this many degrees (sum of |turn| minus |net turn|). Zigzags like this came
# from joints that left a short stub (c028, south1) and are cheap to catch here.
ZIGZAG = 15.0
# Paths that wobble today, with the value measured on the scene of 2026-12-16 (the test
# allows 0.5 degree more). Lower them when the cause is fixed; the last check below insists.
ZIGZAG_TODAY = {
    "village-s": 19.7,  # s 41 of 석산마을 방면 (village_flow link onto mapped lines)
    "village-n": 15.6,  # s 100 of 곡리 북행 (same village link, other direction)
    # Group 3: ramp lanes without a drive line ride the kerb middle of the surveyed ramp (the mainline lanes
    # follow drive lines since option B and are no longer near the limit):
    "join-w": 21.6,  # s 56: 468186414 where it takes over c040's lanes; its kerb middle swings 5 m in 25 m
}


def zigzag(points, window=10.0):
    q = np.array(points)[:, [0, 2]]
    step = np.diff(q, axis=0)
    length = np.linalg.norm(step, axis=1)
    step, length = step[length > 1e-9], length[length > 1e-9]
    if len(step) < 3:
        return 0.0, None
    turn = np.diff(np.unwrap(np.arctan2(step[:, 1], step[:, 0])))
    s = np.cumsum(length)[:-1]  # chainage of the vertex that each turn belongs to
    worst, at, j = 0.0, None, 0
    for i in range(len(turn)):
        while s[i] - s[j] > window:
            j += 1
        w = turn[j : i + 1]
        z = np.degrees(np.abs(w).sum() - abs(w.sum()))
        if z > worst:
            worst, at = z, s[i]
    return worst, at


def test_car_lane_zigzag():
    bad = {}
    for k, v in paths.items():
        if v["mode"] != "car":
            continue
        z, at = zigzag(v["points"])
        if z >= ZIGZAG and z > ZIGZAG_TODAY.get(k, 0) + 0.5:
            bad[k] = (round(z, 1), at and round(at, 1))
    assert not bad, bad
    for k in ZIGZAG_TODAY:  # an entry that no longer wobbles must leave the list
        assert zigzag(paths[k]["points"])[0] >= ZIGZAG, k


def test_motorway_lanes_turn_gently_at_the_joins():
    """No motorway lane turns more than 0.06 rad per metre at a vertex (before the fillets: sw1 0.18).

    The seams between a survey way and the extension beyond the border, and the joins of two
    surveyed ways, used to leave corners of 4 to 29 degrees on segments of a metre or two.
    """
    from pipeline.lanes import turn_per_metre

    bad = {}
    for k, v in paths.items():
        if v["mode"] != "car":
            continue
        if k in (
            "sw1",
            "sw2",
            "sw3",
            "ne1",
            "ne2",
            "ne3",
            "sw-fast",
            "ne-fast",
            "join-n",
        ):
            worst = float(turn_per_metre(v["points"]).max())
            if worst > 0.06:
                bad[k] = round(worst, 3)
    assert not bad, bad


def test_motorway_lanes_keep_off_the_lines():
    """The mainline lanes follow the drive lines of the one-way carriageways.

    Clearance is the distance to the nearest painted line or kerb of the surveyed way. Where a
    lane begins or ends beside a gore, a lane moves over a dash line, so only the worst few per
    cent may come close.
    """
    from pipeline import road_survey as survey

    lanes = [f"{k}{i}" for k in ("ne", "sw") for i in (1, 2, 3)] + [
        "ne-fast",
        "sw-fast",
    ]
    for k in lanes:
        line = lines[k]
        pts = sh.get_coordinates(
            sh.line_interpolate_point(line, np.arange(0, line.length, 2.0))
        )
        gaps, seen = [], np.zeros(len(pts), bool)
        for way in paths[k]["sourceWayIds"]:
            axis, row = survey.AXES[way], survey.ROADS[way]
            s = sh.line_locate_point(axis, sh.points(pts))
            near = (sh.distance(axis, sh.points(pts)) < 12) & (s > 0.5)
            near &= s < axis.length - 0.5
            seen |= near
            if near.sum() < 5:
                continue
            s = s[near]
            base = survey.spot(way, s, np.zeros(len(s)))
            right = survey.spot(way, s, np.ones(len(s))) - base
            t = ((pts[near] - base) * right).sum(axis=1)
            half = np.interp(s, *np.transpose(row["width"])) / 2
            marks = [np.transpose(v) for _, v in row.get("lines", [])]
            for S, T, H in zip(s, t, half):
                at = [np.interp(S, *v) for v in marks if v[0][0] <= S <= v[0][-1]]
                gaps.append(min([abs(T - x) for x in at] + [H - abs(T)]))
        assert gaps, k
        # Points more than 12 m from every surveyed axis are not checked above. They may only be
        # the outer decks beyond the survey (the first and last run of the lane, each under 300 m,
        # which edgeways.extend_traffic added). Inside the surveyed stretch a skipped point must
        # lie within 12 m of an axis (it sits in the 0.5 m margin at a joint), never in a hole.
        hit = np.flatnonzero(seen)
        assert hit.size, k
        assert 2.0 * hit[0] < 300 and 2.0 * (len(pts) - 1 - hit[-1]) < 300, (
            k,
            hit[0],
            hit[-1],
        )
        inside = np.arange(hit[0], hit[-1] + 1)
        nearest = np.min(
            [
                sh.distance(survey.AXES[w], sh.points(pts[inside]))
                for w in paths[k]["sourceWayIds"]
            ],
            axis=0,
        )
        assert np.all(nearest[~seen[inside]] < 12), k
        low, five = min(gaps), np.percentile(gaps, 5)
        assert low > 0.5 and five > 0.9, (k, round(low, 2), round(float(five), 2))


def test_ramp_joints_leave_and_join_the_main_line_tangentially():
    """D6: the sim lane of a ramp leaves or joins its main line along the main line's heading (no kink at the
    joint, so exiting cars brake on the ramp and not on the main line). The heading change at the vertices of the joint stays under 4 degrees (it was 13 to 26 degrees before)."""
    import json
    from pathlib import Path

    from pipeline.edgeways import vertex_jumps

    net = json.loads(
        (Path(__file__).resolve().parents[1] / "public/scene/mobility.json").read_text()
    )
    lanes = {p["id"]: p for p in net["paths"]}
    joints = [
        ("north1", "exit-n"),
        ("south1", "exit-s"),
        ("join-n", "north3"),
        ("join-s", "south3"),
        ("join-w", "sw3"),
        ("exit-s", "toll-in"),
        ("exit-e", "toll-out"),
        ("toll-out", "join-s"),
        ("toll-in", "join-e"),
        ("sw1", "exit-w"),
        ("ne1", "exit-e"),
        ("join-e", "ne3"),
    ]
    worst = {}
    for a, b in joints:
        assert b in lanes[a]["next"], (a, b)
        pa, pb = np.array(lanes[a]["points"]), np.array(lanes[b]["points"])
        route = np.vstack([pa, pb[1:]])
        k = len(pa) - 1
        # The vertex nearest the joint on each side counts as the joint (the lanes may share or not share a point).
        jumps = vertex_jumps(route)
        worst[(a, b)] = max(abs(jumps[i - 1]) for i in (k - 1, k, k + 1))
    bad = {k: round(v, 1) for k, v in worst.items() if v > 4.0}
    assert not bad, bad


MERGE_APPROACHES = {
    "into-school": ("bank-school", "yangju-w"),
    "ramp-out": ("exit-e", "exit-w"),
    "ramp-in": ("exit-n", "exit-s"),
    "into-sw": ("sw2", "join-w"),
    "into-ne": ("ne2", "join-e"),
    "into-n": ("north2", "join-n"),
    "into-s": ("south2", "join-s"),
}


def test_merge_gates_stand_where_the_approaches_part():
    """A merge gate stands as far before the lane ends as the two approaches are nearer than a body width apart."""
    from pipeline.mobility import merge_reach

    zones = {j["id"]: j for j in routes["junctions"] if j["kind"] == "merge"}
    for key, (a, b) in MERGE_APPROACHES.items():
        moves = {m["enter"]: m for m in zones[key]["movements"]}
        assert set(moves) == {a, b}, key
        margin = {k: paths[k]["sM"][-1] - moves[k]["sM"] for k in (a, b)}
        assert abs(margin[a] - margin[b]) < 0.01, (key, margin)
        for k in (a, b):
            assert abs(moves[k]["clearM"] - (margin[a] + 5)) < 0.01, (key, k)
        reach = merge_reach(paths[a]["points"], paths[b]["points"])
        assert margin[a] >= reach - 0.01, (key, margin[a], reach)


def _along(k, a, b):
    p = np.asarray(paths[k]["points"], float)[:, [0, 2]]
    s = np.asarray(paths[k]["sM"], float)
    t = np.arange(max(0.0, a), min(s[-1], b) + 1e-9, 0.25)
    return np.column_stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])])


def _closest(own, other, a, b):
    p, q = _along(own, a, b), _along(other, 0.0, 1e9)
    return float(np.sqrt(((p[:, None] - q[None]) ** 2).sum(-1)).min())


def test_merge_gates_keep_the_design_values_written_here():
    """The gate rule with its design values spelled out (the test above asks the pipeline's own defaults).

    3.6 m between centre lines from 60 m before each gate to 1 m past it, with the reach at 3.6 m and the 45 m cap. At
    into-ne, which stands at the cap, the lines may be nearer than 3.6 m at the gate but never nearer than 3.1 m."""
    from pipeline.mobility import merge_reach

    apart, cap = 3.6, 45.0
    zones = {j["id"]: j for j in routes["junctions"] if j["kind"] == "merge"}
    bad = []
    for key, (a, b) in MERGE_APPROACHES.items():
        moves = {m["enter"]: m for m in zones[key]["movements"]}
        margin = paths[a]["sM"][-1] - moves[a]["sM"]
        reach = merge_reach(
            paths[a]["points"], paths[b]["points"], apart=apart, cap=cap
        )
        if margin < reach - 0.01:
            bad.append((key, "margin", margin, "reach", reach))
        for own, other in ((a, b), (b, a)):
            g = moves[own]["sM"]
            if margin >= cap + 1 - 0.01:
                d, need = _closest(own, other, g - 60, g), 3.1
            else:
                d, need = _closest(own, other, g - 60, g + 1), apart
            if d < need:
                bad.append((key, own, round(d, 3), "<", need))
    assert not bad, bad
