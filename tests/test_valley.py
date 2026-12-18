import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh
from shapely import LineString

from pipeline.valley import SIZE, M, sections

city = json.loads(gzip.decompress(Path("public/scene/city.json.gz").read_bytes()))


def test_valley_at_boundary():
    crossings = []
    for r in city["roads"]:
        if r["tunnel"] or r["width"] < 8.4:
            continue
        for x, _, z in r["points"][:: len(r["points"]) - 1]:
            if max(abs(x), abs(z)) >= 999:
                crossings.append((x, z, r["id"]))
    # The lane north of Samnyang-ro has only one lane.
    # 33 before the 노포사송로 and 청운로 ramps were surveyed (group 3): 170417852, 915405620 and
    # 915405641 were mapped 10.6 m wide and are 6.7, 6.5 and 5.7 m between their kerbs, so they fall
    # under the 8.4 m filter and no longer count as major roads leaving the square.
    # Group 5 (청운로) leaves 30 as it was: 659444612 is surveyed 24.6 to 32.7 m wide (22.2 m before) and its
    # end is fixed on the border node (-1000, 174.32), so it still crosses the square once, and it was
    # already above 8.4 m. The count of the trees below (16995) is the same before and after for the same reason.
    # Group 6 (메기로·신주로): 31. 668874503, the 9.8 m stub that 신주로 starts with on the west border (-1000, -993.46),
    # was mapped 6.2 m wide and is now surveyed 18.2 m wide (the mid-block width of 신주로), so it passes the 8.4 m
    # filter and leaves the square as one more major road. The other two border ends of the group (메기로 at
    # (-968, 1000) and (-292, -1000)) were already above 8.4 m (13.4 m).
    # Alley group (B3, c128 양산역5길): 229418564 is surveyed 10.8 m wide (median kerb to kerb, parked rows included), so it
    # passes the 8.4 m filter and leaves the square on the north border (162, -1000) as one more road: 32. Its end is fixed
    # at today's 6.2 m (valley.bin.gz and valley-low.bin.gz stay byte-identical, the tree count below is the same).
    # Alley group (B4, c086 금오14길): 279969663 is surveyed 8.5 m wide (median kerb to kerb), so it passes the 8.4 m filter and
    # leaves the square on the south border (284, 1000) as one more road: 33. Its end is fixed at today's 6.2 m (valley files
    # byte-identical, the tree count below is the same).
    assert len(crossings) == 33
    assert {229543651, 672601505, 170472149, 471832255, 229418544}.issubset(
        way for _, _, way in crossings
    )
    for scale, suffix in [(1, ""), (2, "-low")]:
        n = SIZE // scale
        buf = gzip.decompress(Path(f"public/scene/valley{suffix}.bin.gz").read_bytes())
        links = np.frombuffer(buf, dtype="uint8", count=n * n).reshape(n, n)
        contact = np.frombuffer(
            buf, dtype="uint8", count=n * n // 4, offset=n * n
        ).reshape(n // 2, n // 2)
        assert contact.max() > 200 and not contact[n // 4, n // 4]
        trees = np.frombuffer(buf, dtype="<i2", offset=n * n * 5 // 4).reshape(-1, 2)
        # 17008 since the motorway deck beyond the map edge follows its surveyed heading (D4: the trees that stood
        # under the old, bent deck are back, 13 more than the 16995 before). The user approved this change on 2026-12-17.
        # 17011 before the trees within the width of the edgeways decks were cleared (16 trees: the
        # surveyed EAST deck beyond the cut is 16.3 m wide, not 10.8 m).
        assert len(trees) == (17008 + scale - 1) // scale
        assert np.all(abs(trees).max(axis=1) > 10000)
        for x, z, way in crossings:
            i, j = int(z / (M * scale) + n / 2), int(x / (M * scale) + n / 2)
            assert links[i, j] > 38, way


def test_surface_sections():
    line = LineString([(0, 0), (100, 0)])
    flags = [
        {"values": ["is_tunnel"], "between": [0.25, 0.7]},
        {"values": ["is_under_construction"], "between": [0.1, 0.3]},
        {"values": ["is_bridge"], "between": [0.82, 0.9]},
    ]
    assert [(g.bounds[0], g.bounds[2]) for g in sections(line, flags)] == [
        (0.0, 10.0),
        (70.0, 100.0),
    ]
    flags.append({"values": ["is_disused"], "between": None})
    assert list(sections(line, flags)) == []


def test_exterior_plans_and_roofs():
    root = Path("public/scene")
    table = np.frombuffer(
        gzip.decompress((root / "skyline.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 7) * [0.25, 0.25, 0.1, 0.1, 0.1, 0.001, 1]
    plans = json.loads(gzip.decompress((root / "outlines.json.gz").read_bytes()))
    assert len(plans) == len(table) == 6448
    assert set((table[:, 6].astype(int) >> 2) & 7) == set(range(5))
    shapes = []
    areas = []
    for row, outline in zip(table, plans, strict=True):
        pts = np.reshape(outline[0], (-1, 2)) * 0.05 + row[:2]
        tri = outline[1] if len(outline) > 1 else []
        rings = outline[2] if len(outline) > 2 else []
        outside, *courts = np.split(pts, rings)
        plan = sh.Polygon(outside, courts)
        shapes.append(plan)
        faces = pts[np.reshape(tri or [0, 1, 2, 2, 3, 0], (-1, 3))]
        a, b, c = faces.transpose(1, 0, 2)
        twice_area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (
            c[:, 0] - a[:, 0]
        )
        assert np.all(twice_area >= -1e-6)
        areas.append(twice_area.sum() * 0.5)
        if len(outline) > 3:
            x, z, r = outline[3]
            centre = sh.Point(row[:2] + np.array([x, z]) * 0.05)
            assert plan.contains(centre) and plan.boundary.distance(centre) > r * 0.094
    assert np.all(sh.is_valid(shapes))
    assert np.allclose(sh.area(shapes), areas)
    index = sh.STRtree(shapes)
    a, b = index.query(shapes, predicate="intersects")
    assert np.all(a == b)
    core = sh.box(-1000, -1000, 1000, 1000)
    clipped = index.query(core, predicate="intersects")
    # NGII places one corner of Kukdong 105 four metres inside the cut.
    assert len(clipped) == 1 and shapes[clipped[0]].intersection(core).area < 24
    assert table[clipped[0], 6] >= 32 and table[clipped[0], 0] > 1000
    features = table[:, 6].astype(int)
    assert np.count_nonzero(features & 32) == 33
    assert np.count_nonzero(features & 64) == 5
    assert not np.any(((features & 32) > 0) & ((features & 64) > 0))
    for building in city["buildings"]:
        if "outer" in building:
            plan = sh.Polygon(building["outer"][0])
            assert not len(index.query(plan, predicate="intersects")), building["id"]
    for seg in json.loads(gzip.decompress((root / "edgeways.json.gz").read_bytes())):
        route = LineString(np.array(seg["points"])[:, ::2])
        assert not len(index.query(route, predicate="dwithin", distance=seg["w"] * 0.5))
    data = gzip.decompress((root / "valley.bin.gz").read_bytes())
    trees = (
        np.frombuffer(data, dtype="<i2", offset=SIZE * SIZE * 5 // 4).reshape(-1, 2)
        * 0.1
    )
    assert not index.query(sh.points(trees), predicate="dwithin", distance=2.0).size
    network = json.loads(gzip.decompress((root / "regional-rail.json.gz").read_bytes()))
    for key, routes in network.items():
        for track in routes:
            path = LineString(np.asarray(track)[:, ::2])
            r = 3.2 if key == "central" else 5.0
            nearby = index.query(path, predicate="dwithin", distance=r)
            assert np.all(features[nearby] & 64)
            assert not np.any(sh.dwithin(path, sh.points(trees), r))
    north = np.asarray(city["yangsanLine"]["northern"])
    route = LineString(north[:, ::2])
    assert 875 < route.length < 876
    assert np.array_equal(north[-1], city["yangsanLine"]["points"][0])
    assert not index.query(route, predicate="dwithin", distance=5.0).size
    assert not np.any(sh.dwithin(route, sh.points(trees), 5.0))
    spacing = np.linalg.norm(np.diff(north[:, ::2], axis=0), axis=1)
    assert max(abs(np.diff(north[:, 1])) / spacing) < 0.011


def test_outer_homes_at_the_cut():
    from pipeline.survey import HOMES, surveyed_shape

    homes = json.loads(Path("data/overrides/outer-homes.json").read_text())
    assert len({q["source"] for q in homes.values()}) == len(homes) == 33
    assert len({q["register"] for q in homes.values()}) == 33
    assert (homes["dv301"]["levels"], homes["dv302"]["levels"]) == (36, 37)
    assert (homes["dv301"]["height"], homes["dv302"]["height"]) == (103.2, 106.05)
    plan = []
    for row in homes.values():
        shape = surveyed_shape(row)
        assert shape.is_valid and shape.exterior.is_ccw
        assert row["source"].startswith("ngii:")
        assert 2.58 < row["height"] / row["levels"] < 3.27
        assert shape.centroid.distance(sh.Point(row["center"])) < 9
        assert HOMES[row["home"]]["theme"]
        plan.append(shape)
    u, v = sh.STRtree(plan).query(plan, predicate="dwithin", distance=2.0)
    assert (u == v).all()
    inner = [sh.Polygon(b.get("outer", b["rings"])[0]) for b in city["buildings"]]
    assert not sh.STRtree(inner).query(plan, predicate="intersects").size
    near = np.frombuffer(
        gzip.decompress(Path("public/scene/trees.bin.gz").read_bytes()), "<i2"
    ).reshape(-1, 5)
    assert (
        not sh.STRtree(plan)
        .query(sh.points(near[:, [0, 2]] * 0.1), predicate="dwithin", distance=0.65)
        .size
    )


def test_outer_rail_splices_and_clearance():
    root = Path("public/scene")
    rails = json.loads(gzip.decompress((root / "regional-rail.json.gz").read_bytes()))
    a, b = [
        r["points"]
        for r in json.loads(gzip.decompress((root / "alignment.json.gz").read_bytes()))
        if r["mode"] == "rail"
    ]
    # The external points 180 m away are for acceleration only.
    assert [v[0] for v in rails["north"]] == [a[-2], b[1]]
    assert [v[0] for v in rails["south"]] == [a[1], b[-2]]
    main, branch = rails["central"]
    assert main[0] == branch[0] == city["yangsanLine"]["northern"][0]
    assert branch[-1] in main
    for section, paths in rails.items():
        if section != "central":
            left, right = map(np.array, paths)
            gaps = np.linalg.norm(left[:, ::2] - right[:, ::2], axis=1)
            assert 3.35 < min(gaps) and max(gaps) < 12.7
        for path in paths:
            p = np.array(path)
            spacing = np.linalg.norm(np.diff(p[:, ::2], axis=0), axis=1)
            assert min(spacing) > 2.7 and max(spacing) < 10.6
            # Line 2 climbs north of the bridges at up to 3.4 %.
            assert np.all(abs(np.diff(p[:, 1])) / spacing < 0.035)
            radius = np.abs(p[:, ::2]).max(axis=1)
            assert radius.min() >= 1000


def test_three_bridges_are_not_roads_on_the_riverbed():
    for scale, suffix in [(1, ""), (2, "-low")]:
        n = SIZE // scale
        buf = gzip.decompress(Path(f"public/scene/valley{suffix}.bin.gz").read_bytes())
        roads = np.frombuffer(buf, "u1", n * n).reshape(n, n)
        trees = sh.MultiPoint(
            np.frombuffer(buf, "<i2", offset=n * n * 5 // 4).reshape(-1, 2) * 0.1
        )
        for x, z, degrees, left, right, margin in [
            (427.66, -1957.12, 20.62, -107, 134, 17),
            (589.29, -2184.95, 12.02, -119, 138, 4),
            (30.56, -1334.2, 29.94, -142, 141, 4.1),
        ]:
            i, j = np.int32(np.array([x, z]) / (M * scale) + n / 2)
            assert not roads[j - 4 : j + 4, i - 4 : i + 4].any()
            a = np.radians(degrees)
            centre = LineString(
                [[x + u * np.cos(a), z + u * np.sin(a)] for u in [left, right]]
            )
            assert centre.distance(trees) > margin


def test_channel_profiles_reach_the_rendered_limits():
    from pipeline.geo import District
    from pipeline.terrain import water_outline
    from pipeline.valley import river_exclusion, river_profiles

    profiles = json.loads(
        gzip.decompress(Path("public/scene/riverbeds.json.gz").read_bytes())
    )
    assert profiles == river_profiles(water_outline(District()))
    banks = np.asarray(profiles) * 0.1
    # Both edges of the channel and the level of the water.
    assert banks.shape == (3, 409, 3)
    assert (banks[:, :, 1] - banks[:, :, 0]).min() > 9
    for scale, suffix in [(1, ""), (2, "-low")]:
        n = SIZE // scale
        buf = gzip.decompress(Path(f"public/scene/valley{suffix}.bin.gz").read_bytes())
        plants = np.frombuffer(buf, "<i2", offset=n * n * 5 // 4).reshape(-1, 2) * 0.1
        assert not river_exclusion(profiles, plants).any()


def outer_streets():
    return json.loads(
        gzip.decompress(Path("public/scene/outer-streets.json.gz").read_bytes())
    )["paths"]


def test_vector_extensions_and_riverside_surfaces():
    from pipeline.edgeways import SEAMS
    from pipeline.outer_streets import CROSSINGS

    paths = outer_streets()
    endpoints = set()
    core = {
        (r["id"], *pt)
        for r in city["roads"]
        for pt in (r["points"][0], r["points"][-1])
    }
    for path in paths:
        assert len(path["p"]) >= 2 and path["w"] > 0
        assert path["k"] >= 3 if path["n"] == 0 else path["k"] < 3
        for key, j in (("start", 0), ("end", -1)):
            if key in path:
                i, y = path[key]
                x, z = path["p"][j]
                # Clipping can split the same OSM way into several runs.
                assert (i, x, y, z) in core
                endpoints.add(i)
    major = [
        road
        for road in city["roads"]
        if not road["tunnel"]
        and road["width"] >= 8.4
        and max(abs(n) for p in road["points"] for n in p[::2]) >= 999
    ]
    municipal = {170472141, 664947823, 664947824, 664947825}
    # 33 before group 3: 170417852, 915405620 and 915405641 are now 5.7-6.7 m wide (see above).
    # Group 5 (청운로): 30 before and after (659444612 is 27.7 m wide, was 22.2, and ends on the border).
    # Group 6 (메기로·신주로): 31 (668874503 is 18.2 m wide, was 6.2; see the first test).
    # Alley group B3: c128 (229418564, 10.8 m wide) is the 32nd (the same crossing as in the first test; valley files unchanged).
    # Alley group B4: c086 (279969663, 8.5 m wide) is the 33rd (the same crossing as in the first test; valley files unchanged).
    assert len(major) == 33
    assert {r["id"] for r in major} - endpoints == set(SEAMS) | municipal
    assert {p["seam"] for p in paths if "seam" in p} == set(SEAMS) - {1177509841}
    assert {p["id"] for p in paths if "crossings" in p} == set(CROSSINGS)
    assert len(CROSSINGS) == 6
    # An uneven split of a surveyed road carries on outside the square: the centre line lies
    # between the groups of lanes, counted to the left of the path's own direction.
    # 170417863 has 4 + 3 lanes and 612148951 has 1 + 2; both paths end at the border.
    uneven = {p["id"]: p for p in paths if "l" in p}
    assert {k: (v["n"], v["l"]) for k, v in uneven.items()} == {
        "0006f459": (7, 4),
        "51f0b419": (3, 1),
    }
    assert all("end" in p for p in uneven.values())
    # The split must also lie where the inner road's centre line is: the yellow (or the block
    # line that stands in for it) a little way in from the border, within 0.6 m of it.
    from pipeline.road_survey import AXES, ROADS, chainage, spot

    for p in uneven.values():
        way, _ = p["end"]
        xz = np.array(p["p"])
        # Offset of the split to the right of the path's own direction, then as a point.
        offset = -p["w"] / 2 + p["l"] * p["w"] / p["n"]
        along = (xz[-1] - xz[-2]) / np.linalg.norm(xz[-1] - xz[-2])
        right = np.array([-along[1], along[0]])
        split = xz[-1] + offset * right
        s = float(chainage(way, xz[-1:])[0])
        probe = s + 10 if s < AXES[way].length / 2 else s - 10
        centre = [
            line
            for kind, line in ROADS[way]["lines"]
            if kind in ("yellow", "block") and line[0][0] - 3 < probe < line[-1][0] + 3
        ]
        nearest = min(abs(line[0][0] - probe) for line in centre)
        t = np.mean(
            [
                np.interp(probe, *np.transpose(line))
                for line in centre
                if abs(line[0][0] - probe) < nearest + 2
            ]
        )
        inner = spot(way, [s], [t])[0]
        # Compare across the road: the axis may start a little short of the border.
        gap = float((split - inner) @ right)
        assert abs(gap) < 0.6, (p["id"], gap)
    green, red = [
        sh.union_all([LineString(p["p"]) for p in paths if p["k"] == k]) for k in (4, 5)
    ]
    assert green.length > 3050 and red.length > 2020
    assert red.distance(sh.Point(-346.54, 1000)) < 0.01
    assert red.distance(sh.Point(648.4, -2140)) < 1.1
    assert green.distance(sh.Point(-502.41, 1000)) < 0.05
    assert green.distance(sh.Point(-258.1, -1000)) < 0.01


def test_outer_verges_and_piers_are_clear_of_roadways():
    from shapely.ops import substring

    paths = outer_streets()
    lines = [LineString(p["p"]) for p in paths]
    strip = sh.STRtree(lines)
    trees = np.frombuffer(
        gzip.decompress(Path("public/scene/valley.bin.gz").read_bytes()),
        "<i2",
        offset=SIZE * SIZE * 5 // 4,
    ).reshape(-1, 2)
    index = sh.STRtree(sh.points(trees * 0.1))
    for i, (r, line) in enumerate(zip(paths, lines, strict=True)):
        assert not len(
            index.query(line, predicate="dwithin", distance=r["w"] / 2 + 1.6)
        )
        for d in r.get("piers", []):
            base = line.interpolate(d)
            for j in strip.query(base, predicate="dwithin", distance=20):
                if j != i:
                    assert base.distance(lines[j]) > paths[j]["w"] / 2 + 1.5
            if r["id"] == "d3fd950a":
                assert base.distance(substring(line, 0, 240)) > r["w"] / 2 + 1.5
    loop = next(p for p in paths if p["id"] == "d3fd950a")
    lo, a, b, hi, h = loop["rise"]
    trace = LineString(loop["p"])
    assert 650 < trace.length < 653 and hi < trace.length and not trace.is_simple
    assert h > 8 and substring(trace, 0, lo).crosses(substring(trace, a, b))


def test_lanes_inward_follows_the_direction_of_the_points():
    from pipeline.road_survey import AXES, lanes_inward

    # 170417863 carries 4 lanes on the left of its chainage and 3 on the right; 612148951 has 1 and 2.
    for way, (left, right) in {170417863: (4, 3), 612148951: (1, 2)}.items():
        xz = sh_coords(AXES[way])
        forward = np.column_stack([xz[:, 0], np.zeros(len(xz)), xz[:, 1]])
        # Walking into the road from the first end, the left hand is the survey's left.
        assert lanes_inward(way, forward, 0) == left
        assert lanes_inward(way, forward, -1) == right
        # The same points listed from the other end: the ends swap.
        assert lanes_inward(way, forward[::-1], 0) == right
        assert lanes_inward(way, forward[::-1], -1) == left
    # Even roads (170417861, 3 and 3) and one-way roads (659444610) have no left count, whichever way the points run.
    for way in (170417861, 659444610):
        xz = sh_coords(AXES[way])
        points = np.column_stack([xz[:, 0], np.zeros(len(xz)), xz[:, 1]])
        for line in (points, points[::-1]):
            assert lanes_inward(way, line, 0) is None
            assert lanes_inward(way, line, -1) is None


def sh_coords(line):
    return np.asarray(sh.get_coordinates(line))
