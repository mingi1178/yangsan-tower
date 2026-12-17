import gzip
import hashlib
import json
from itertools import pairwise
from pathlib import Path

import numpy as np
import shapely as sh
import trimesh

root = Path("public/scene")
manifest = json.loads((root / "manifest.json").read_text())
city = json.loads(gzip.decompress((root / "city.json.gz").read_bytes()))


def test_manifest():
    assert manifest["schemaVersion"] == 2
    for name, stats in manifest["files"].items():
        assert hashlib.sha256((root / name).read_bytes()).hexdigest() == stats["sha256"]
    assert len(city["buildings"]) == manifest["stats"]["buildings"]


def test_tower():
    scene = trimesh.load_scene(root / "tower.glb", process=False)
    bounds = scene.bounds
    assert np.isclose(bounds[0, 1], 0)
    assert np.isclose(bounds[1, 1], 160, atol=0.01)
    assert np.allclose(bounds.mean(0)[[0, 2]], 0, atol=0.01)
    assert len([o for o in scene.graph.nodes_geometry if o == "shaft"]) == 1
    assert not any(b["id"] == "659270446" for b in city["buildings"])
    assert sum(b["use"] == "plant" for b in city["buildings"]) == 1


def test_lobby_garden():
    plant = next(b for b in city["buildings"] if b["use"] == "plant")
    shape = sh.Polygon(plant["rings"][0])
    from pipeline.tower_site import X, Z, site

    assert shape.contains(sh.Point(X, Z))
    left = sh.Point(site(-15.6, 20.34))
    assert shape.distance(left) > 6
    assert all(not sh.Polygon(b["rings"][0]).contains(left) for b in city["buildings"])
    views = json.loads((root / "views.json").read_text())
    assert next(p["pivot"] for p in views["presets"] if p["id"] == "tower") == [
        X,
        116,
        Z,
    ]
    x, y, z = views["anchors"]["deck"]
    assert y == 120
    assert np.isclose(np.degrees(np.arctan2(x - X, Z - z)) % 360, 269.4, atol=0.005)
    assert np.isclose(
        np.linalg.norm(np.subtract(views["anchors"]["deck"][::2], (X, Z))),
        12.09,
        atol=0.004,
    )


def test_tower_foot_and_parking():
    from pipeline.tower_fit import check
    from pipeline.tower_site import LANE, ROAD, frame, rows, site

    fit = check()
    assert np.linalg.norm(np.subtract(fit["medianXZ"], fit["renderBaseXZ"])) < 0.05
    assert fit["northwestCentersWithinOSM"] == 15
    assert fit["heartOffsetM"] < 1 and fit["aisleOffsetM"] < 1.5
    positions = np.array([frame(x, z) for x, z, _ in city["bays"]])
    u, v = positions.T
    assert ((u > 6) & (u < 24) & (v > 15) & (v < 55)).sum() == 21
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    pts = sh.points(trees[:, [0, 2]] * 0.1)
    roads = {r["id"]: r for r in city["roads"]}
    bays = []
    for row, index, u, v, width in rows():
        assert np.min(np.linalg.norm(positions - [u, v], axis=1)) < 0.01
        p = sh.Polygon(
            [
                site(u + j * LANE["depth"] / 2, v + k * width / 2)
                for j, k in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
            ]
        )
        if row == "southeast" and not index:
            assert width > 3.4 and v < 34
        assert all(b.intersection(p).area < 0.0001 for b in bays)
        assert sh.distance(p, pts).min() > 0.4
        for road_id in [ROAD, 659270475]:
            road = roads[road_id]
            assert (
                sh.LineString([q[::2] for q in road["points"]]).distance(p)
                > road["width"] / 2 - 0.02
            )
        bays.append(p)
    aisle = sh.Polygon(
        [site(u, v) for u, v in [(12.3, 16.6), (18.3, 16.6), (18.3, 54), (12.3, 54)]]
    )
    assert sh.distance(aisle, pts).min() > 1.0
    assert max(p.intersection(aisle).area for p in bays) < 0.0001


def test_blocks():
    footprints = [sh.Polygon(b["rings"][0], b["rings"][1:]) for b in city["buildings"]]
    assert all(p.is_valid and not p.is_empty for p in footprints)
    tree = sh.STRtree(footprints)
    for i, p in enumerate(footprints):
        for j in tree.query(p):
            if j > i:
                assert p.intersection(footprints[j]).area < 0.01, (
                    city["buildings"][i]["id"],
                    city["buildings"][j]["id"],
                )


def test_terrain_and_trees():
    land = trimesh.load_scene(root / "overview.glb", process=False).to_geometry()
    assert land.faces.shape[0] == manifest["stats"]["groundTriangles"]
    assert np.allclose(land.bounds[:, [0, 2]], [[-1000, -1000], [1000, 1000]])
    assert np.min(land.face_normals[:, 1]) > 0
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    assert len(trees) == manifest["stats"]["trees"]
    # The lowest street trees stand on Jebang-ro, 1.3 m above sea level.
    assert trees[:, 1].min() > -585
    assert len(set(map(tuple, trees[:, [0, 2]]))) == len(trees)


def test_detail_tiles():
    assert len(manifest["tiles"]) == 16
    owners = []
    for tile in manifest["tiles"]:
        buf = (root / tile["url"]).read_bytes()
        assert hashlib.sha256(buf).hexdigest() == tile["sha256"]
        meta = json.loads(gzip.decompress(buf))
        assert meta["id"] == tile["id"]
        bounds = sh.box(*tile["boundsXZ"])
        for k in meta["members"]:
            p = sh.Polygon(city["buildings"][k]["rings"][0])
            assert bounds.covers(p)
            owners.append(k)
    assert sorted(owners) == list(range(len(city["buildings"])))


def test_static_alignment():
    alignment = json.loads(gzip.decompress((root / "alignment.json.gz").read_bytes()))
    paths = json.loads((root / "mobility.json").read_text())["paths"]
    assert alignment == [
        {k: p[k] for k in ("mode", "points", "width") if k in p}
        for p in paths
        if p["mode"] in ("rail", "walk", "cycle")
    ]


def test_track_clearance():
    r = next(r for r in city["roads"] if r["id"] == 170417861)
    a = np.asarray(r["points"])
    bridge = sh.LineString(a[:, [0, 2]])
    for path in json.loads((root / "mobility.json").read_text())["paths"]:
        if path["mode"] != "rail":
            continue
        b = np.array(path["points"])
        cross = bridge.intersection(sh.LineString(b[:, [0, 2]]))
        x, z = cross.coords[0]

        def y(p, x=x, z=z):
            return p[np.argmin(np.linalg.norm(p[:, [0, 2]] - [x, z], axis=1)), 1]

        assert y(a) - y(b) > 9.1


def test_resident_forecourt():
    from pipeline.resident import FACILITY, FLOOR, ROTATION, frame

    center = next(b for b in city["buildings"] if b["id"] == str(FACILITY))
    assert (center["levels"], center["h"]) == (3, 15.5)
    local = np.array(frame(*np.asarray(center["rings"][0]).T)).T
    expected = np.array(
        [[0, 25.17], [0, 0], [82.85, 0], [82.97, 47.01], [58.21, 47.02], [58.15, 25.17]]
    )
    assert np.max(abs(local - expected)) < 0.1
    routes = json.loads((root / "mobility.json").read_text())["paths"]
    approach = next(r for r in routes if r["id"] == "walk-resident")
    points = np.array(approach["points"])
    assert np.allclose(points[:, 1], FLOOR)
    assert np.allclose(
        frame(points[:, 0], points[:, 2]), [[30.2, 30.2], [26.25, 47.1]], atol=0.002
    )
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    positions = sh.points(*frame(trees[:, 0] * 0.1, trees[:, 2] * 0.1))
    stairs = sh.Polygon([(3.25, 37.48), (10.19, 43.06), (21.26, 33.78), (14.32, 28.2)])
    assert sh.distance(stairs, positions).min() > 2.5
    assert not sh.contains(sh.box(23.5, 25.2, 37, 47.2), positions).any()
    x, z, angles = np.array(city["bays"]).T
    u, v = frame(x, z)
    right = (u > 92) & (u < 183) & (v > -8) & (v < 41)
    assert right.sum() >= 80 and abs(np.sin(angles[right] - ROTATION)).max() < 0.03
    assert ((u > -33) & (u < 0) & (v > -5) & (v < 28)).sum() >= 20


def test_heating_campus():
    additions = [b for b in city["buildings"] if b["id"].startswith("heating-")]
    assert len(additions) == 3
    for b in additions:
        poly = sh.Polygon(b["rings"][0])
        assert b["method"] == "photo"
        for road in city["roads"]:
            if road["kind"] != "service":
                continue
            centre = sh.LineString([(x, z) for x, _, z in road["points"]])
            assert poly.distance(centre) > road["width"] / 2, (b["id"], road["id"])
        if "parts" not in b:
            continue
        parts = [sh.Polygon(s["rings"][0]) for s in b["parts"]]
        assert all(s.is_valid for s in parts)
        assert sh.union_all(parts).equals(poly)
        assert abs(sum(p.area for p in parts) - poly.area) < 0.01
        assert [s["h"] for s in b["parts"]] == [b["h"], 18.5, 8.65]
    block = next(b for b in city["buildings"] if b["id"] == "659270442")
    roof = sh.Polygon(block["rings"][0])
    points = np.array(block["rings"][0])
    along = points[0] - points[1]
    along /= np.linalg.norm(along)
    across = np.array([along[1], -along[0]])
    for i in range(4):
        mid = 3.92 + i * 6.66
        footprint = sh.Polygon(
            [
                points[1] + along * x + across * z
                for x, z in [
                    (2.28, mid - 2.12),
                    (54.15, mid - 2.12),
                    (54.15, mid + 2.12),
                    (2.28, mid + 2.12),
                ]
            ]
        )
        assert roof.contains(footprint)


def test_namyangsan_station():
    from pipeline.geo import LINE_2, District
    from pipeline.relief import ORIGIN_Y
    from pipeline.station import RAIL, SITE, frame, station_ground

    # The railhead at the platforms lies 15.5 m above the sea.
    assert RAIL + ORIGIN_Y == 15.5
    survey = np.transpose(LINE_2["rail"])
    underside = json.loads(Path("data/overrides/viaduct.json").read_text())["underside"]
    d = District()
    for key, node in (
        ("west", 8268752339),
        ("north", 8268752340),
        ("east", 8268752341),
    ):
        assert np.allclose(frame(*d.nodes[node]), SITE[key], atol=0.006)
    # The east kerb of Megi-ro meets the paving at Exit 3. The tactile
    # strip must stay on the walk, 128 mm above the carriageway.
    street = next(r for r in city["roads"] if r["id"] == 461217749)
    approach = np.array(street["points"])
    u, v = frame(approach[:, 0], approach[:, 2])
    edge = (u >= 67) & (u <= 93.5)
    court = SITE["northCourt"]
    assert edge.sum() >= 4
    # Megi-ro is surveyed (group 6): its east kerb is the measured one, 15.06-15.36 m from the
    # court's origin line (the old court kerb, -16.6, belonged to the mapped line). The court's front
    # edge stands at the furthest of those, so no paving lies on the carriageway and the gap is under 0.35 m.
    kerb = v[edge] + np.array(street["widths"])[edge] / 2
    assert court["kerb"] == -15.05
    assert np.all(court["kerb"] - kerb > -0.02) and np.all(
        court["kerb"] - kerb < 0.35
    ), kerb
    assert np.allclose(approach[edge, 1] + 0.128, court["height"], atol=0.03)
    paths = json.loads((root / "mobility.json").read_text())["paths"]
    for p in paths:
        if p["mode"] != "rail":
            continue
        line = np.asarray(p["points"])
        u, v = frame(line[:, 0], line[:, 2])
        inside = (u >= -86) & (u <= 105)
        assert np.allclose(line[inside, 1], RAIL)
        # Beyond the platforms the track keeps to the surveyed levels, whose
        # corners are rounded off. No grade exceeds the 35 in 1000 allowed on
        # the main line of a metro.
        near = abs(line[:, 2]) < 1000
        level = np.interp(line[near, 2], *survey) - ORIGIN_Y
        assert np.allclose(line[near, 1], level, atol=0.15)
        run = np.linalg.norm(np.diff(line[:, [0, 2]], axis=0), axis=1)
        assert np.max(np.abs(np.diff(line[:, 1])) / run) < 0.035
        # Stop boards on the straight and an eased platform nose at the
        # southern curve. A coach spans bogies 11.8 m apart.
        chain = np.r_[
            0, np.cumsum(np.linalg.norm(np.diff(line[:, [0, 2]], axis=0), axis=1))
        ]

        def at_chain(t, chain=chain, u=u, v=v):
            return np.column_stack([np.interp(t, chain, q) for q in (u, v)])

        centres = np.arange(-117, 117, 0.1) + p["stops"][0]["sM"]
        a, d = at_chain(centres - 5.9), at_chain(centres + 5.9)
        tangent = (d - a) / 11.8
        across = tangent[:, [1, 0]] * [-1, 1]
        for offset, radius in [
            (8.46, 1.345),
            (6.4, 1.456),
            (7.21, 1.456),
            (8.72, 1.25),
        ]:
            for sign in (-1, 1):
                x, z = ((a + d) / 2 + sign * offset * tangent + across * radius).T
                platform = (x >= -85) & (x <= 99.9)
                edge = 3.73 + 0.12 * np.clip((-72 - x) / 13, 0, 1)
                assert np.min((edge - abs(z))[platform]) > 0.051
        centre = sh.LineString(line[:, [0, 2]]).interpolate(p["stops"][0]["sM"])
        assert abs(frame(centre.x, centre.y)[0] - SITE["stop"]) < 0.001
        for a in city["roads"]:
            road = np.asarray(a["points"])
            intersection = sh.LineString(road[:, [0, 2]]).intersection(
                sh.LineString(line[:, [0, 2]])
            )
            if (
                intersection.is_empty
                or intersection.geom_type != "Point"
                or not -355 < intersection.y < 520
            ):
                continue
            levels = []
            for path in [line, road]:
                geometry = sh.LineString(path[:, [0, 2]])
                levels.append(
                    sh.LineString(path[:, [0, 2, 1]])
                    .interpolate(geometry.project(intersection))
                    .z
                )
            girder = underside["north" if intersection.y < 110 else "south"]
            assert levels[0] + girder - levels[1] > 4.6, (a["id"], levels)
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    assert not np.any(station_ground(trees[:, 0] / 10, trees[:, 2] / 10))


def test_yangju_halls_and_inline_track():
    from pipeline.landscape import INLINE_CORE

    ids = {b["id"]: b for b in city["buildings"]}
    assert ids["659651672"]["use"] == "pumping_station"
    gym, stage = (sh.Polygon(ids["yangju-" + i]["rings"][0]) for i in ["gym", "stage"])
    assert gym.distance(stage) > 3
    walk = next(
        r
        for r in json.loads((root / "mobility.json").read_text())["paths"]
        if r["id"] == "walk-yangju"
    )
    pts = np.array(walk["points"])
    assert np.allclose(pts[:, 1], 0.05)
    centre = sh.LineString(pts[:, [0, 2]])
    assert 33 < centre.length < 35
    assert centre.distance(gym) > 4 and centre.distance(stage) > 4
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    x, z = trees[:, 0] * 0.1, trees[:, 2] * 0.1
    assert not sh.contains_xy(INLINE_CORE.buffer(20.5), x, z).any()
    assert not sh.contains_xy(centre.buffer(3.72), x, z).any()


def test_toll_forecourt():
    from scipy.ndimage import map_coordinates

    from pipeline import toll

    roof = city["toll"]
    office = next(b for b in city["buildings"] if b["id"] == "toll-office")
    u, v = toll.local(*np.array(office["rings"][0]).T)
    assert np.allclose(
        [min(u), max(u), min(v), max(v)], [-36.7, 0.2, -57.5, -42.8], atol=0.025
    )
    assert office["levels"] == 1
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    u, v = toll.local(*trees[:, [0, 2]].T * 0.1)
    for ring in [toll.SURVEY["office"], toll.SURVEY["yard"], *toll.SURVEY["brick"]]:
        assert not sh.contains_xy(sh.Polygon(ring), u, v).any()
    assert not sh.contains_xy(toll.outline(), *trees[:, [0, 2]].T * 0.1).any()
    # Clipped shrubs stand between the plaza and the yard of the office.
    assert ((abs(u) < 66) & (v < -27) & (v > -34)).sum() >= 10

    # The ground stays below the pavement, which is one plane between the lines
    # of both directions.
    rows = np.array(roof["rows"])
    x, z = np.meshgrid(np.arange(200, 480, 1.0), np.arange(200, 480, 1.0))
    inside = sh.contains_xy(toll.outline().buffer(-0.5), x, z)
    x, z = x[inside], z[inside]
    u, v = toll.local(x, z)
    a, ya, b, yb = (np.interp(u, rows[:, 0], rows[:, k]) for k in range(7, 11))
    level = ya + (yb - ya) * np.clip((v - a) / (b - a), 0, 1)
    terrain = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)
    ground = map_coordinates(terrain * 0.01, np.array([z, x]) / 2.5 + 400, order=1)
    assert len(x) > 9000
    assert np.max(ground - level) < -0.03


def test_east_yards():
    """Keep student cars, freight, trees, traffic and buildings separate."""
    from pipeline.geo import District
    from pipeline.streets import footprint
    from pipeline.survey import read_survey
    from pipeline.yard import FREIGHT

    d = District()
    slots = city["yard"]
    counts = np.bincount([i[3] for i in slots])
    assert (counts >= [8, 6, 100]).all()
    field = sh.union_all([d.areas[i].shape for i in FREIGHT])
    geom = [sh.Polygon(b["rings"][0], b["rings"][1:]) for b in city["buildings"]]
    # The paved area is the surveyed footprint: a surveyed road's nominal width is its mean over mouths
    # and junction stretches, wider than the carriageway beside the freight park (남양산길 s 160-250).
    geom += [footprint(r, grounded=True, quad_segs=2) for r in city["roads"]]
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    geom.extend(sh.points(trees[:, [0, 2]] * 0.1))
    fixed = sh.STRtree(geom)
    vehicles = []
    for x, z, a, kind, taken in slots:
        l, w = [(4.58, 1.83), (11.5, 2.52), (6.54, 2.19)][kind]
        u = np.array([np.cos(a), np.sin(a)])
        v = np.array([-u[1], u[0]])
        box = sh.Polygon(
            [
                np.array([x, z]) + u * (i * l * 0.5) + v * (j * w * 0.5)
                for i, j in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
            ]
        )
        assert field.contains(box), (x, z)
        assert not len(fixed.query(box, predicate="intersects")), (x, z)
        assert taken in (0, 1)
        vehicles.append(box)
    tree = sh.STRtree(vehicles)
    assert all(len(tree.query(g, predicate="intersects")) == 1 for g in vehicles)
    tracks = [r for r in city["roads"] if r.get("course")]
    assert len(tracks) == 28
    assert all(len(r["edge"]) == len(r["points"]) - 1 for r in tracks)
    ids = {b["id"] for b in city["buildings"]}
    for key, row in read_survey().items():
        assert ("omit" in row) == (key not in ids), key


def test_registry():
    from pipeline.ledger import DATA, schedules
    from pipeline.survey import read_survey

    registry = json.loads(DATA.read_text())
    assert {s["register"] for _, s, _ in schedules() if "register" in s} == set(
        registry
    )
    survey = read_survey()
    buildings = {b["id"]: b for b in city["buildings"]}
    for key, row in survey.items():
        if not row.get("measured"):
            continue
        b = buildings[key]
        record = registry[row["register"]]
        assert b["method"] == "register" and b["levels"] == row["levels"]
        assert record["height"] == row["height"] > 0
        assert b["h"] - b["base"] > record["height"]
    assert buildings["659270465"]["levels"] == buildings["661085825"]["levels"] == 2
    assert buildings["659461994"]["levels"] == 5
    assert buildings["659270484"]["levels"] == 7
    assert buildings["659270471"]["h"] < buildings["659270470"]["h"]


def test_civic_grounds():
    from pipeline.civic import agency, bays, hall

    court = agency(77, -17.6, 30, 34)
    ground = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((801, 801))
    z, x = np.mgrid[350:394:2.5, 785:824:2.5]
    mask = sh.contains_xy(court, x, z)
    h = ground[(z[mask] / 2.5 + 400).astype(int), (x[mask] / 2.5 + 400).astype(int)]
    assert np.max(np.abs(h - 1240)) < 5
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    zone = sh.union_all(
        [court, hall(26, 8.97, 7.55, 5.46), hall(63.1, 4, 5.8, 26)]
        + [poly for poly, _ in bays()]
    )
    assert not sh.contains_xy(zone, trees[:, 0] / 10, trees[:, 2] / 10).any()


def test_market_landmarks():
    from pipeline.survey import read_survey

    rows = read_survey()
    district = [b for b in city["buildings"] if b.get("group") == 9]
    assert {b["id"] for b in district} == {
        key for key, row in rows.items() if row["group"] == 9 and not row.get("omit")
    }
    assert len(district) == 52
    assert sum(b["method"] == "register" for b in district) == 48
    assert rows["897471265"]["register"] == rows["897471266"]["register"]
    assert rows["955220105"]["height"] == 88.45
    geoms = [sh.Polygon(b["rings"][0], b["rings"][1:]) for b in city["buildings"]]
    index = sh.STRtree(geoms)
    for b in district:
        q = sh.Polygon(b["rings"][0], b["rings"][1:])
        for j in index.query(q):
            if b["id"] != city["buildings"][j]["id"]:
                assert q.intersection(geoms[j]).area < 0.15, b["id"]


def test_fountain_plaza():
    from pipeline import fountain

    halls = {b["id"]: b for b in city["buildings"]}
    for i in ("893847738", "893847736"):
        assert halls[i]["use"] == "public"
    path = next(
        r
        for r in json.loads((root / "mobility.json").read_text())["paths"]
        if r["id"] == "walk-fountain"
    )
    pts = np.array(path["points"])
    u, v = fountain.frame(pts[:, 0], pts[:, 2])
    assert np.allclose(pts[:, 1], fountain.Y) and np.allclose(v, 14.77, atol=0.01)
    assert np.isclose(np.ptp(u), 67.5, atol=0.01)
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    for shape, _ in fountain.courts():
        assert not sh.contains_xy(
            shape.buffer(-0.08), trees[:, 0] / 10, trees[:, 2] / 10
        ).any()


def test_school_sites():
    from pipeline.playfields import FIELDS, outline

    blocks = [b for b in city["buildings"] if b.get("group") == 10]
    index = {b["id"]: b for b in blocks}
    assert len(blocks) == len(index) == 33
    assert len(FIELDS) == 10
    assert index["987279962"]["levels"] == index["659441457"]["levels"] == 5
    assert index["659660881"]["levels"] == 4
    assert index["1262541451"]["levels"] == 2
    for key in ["geum", "seok", "siny", "sinj", "jung"]:
        gym = index["school-" + key + "-gym"]
        assert gym["levels"] == 2 and gym["method"] == "photo"

    grade = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    buildings = sh.union_all(
        [sh.Polygon(v["rings"][0], v["rings"][1:]) for v in city["buildings"]]
    )
    for field in FIELDS:
        pitch = outline(field)
        assert pitch.distance(buildings) > 2.5, field["id"]
        assert not sh.contains_xy(
            pitch.buffer(1.55), trees[:, 0] / 10, trees[:, 2] / 10
        ).any()
        x, z = np.meshgrid(np.arange(-1000, 1001, 2.5), np.arange(-1000, 1001, 2.5))
        h = grade[sh.contains_xy(pitch, x, z)] * 0.01
        # A street beside the pitch lowers its corner by a few centimetres.
        assert np.ptp(h) < 0.08, field["id"]


def test_complete_school_shells_clear_background():
    from shapely.affinity import rotate

    skyline = np.frombuffer(
        gzip.decompress((root / "skyline.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 7) * [0.25, 0.25, 0.1, 0.1, 0.1, 0.001, 1]
    edges = [b for b in city["buildings"] if b.get("group") == 10 and b.get("outer")]
    assert {b["id"] for b in edges} == {"666003238", "666048676", "668874480"}
    for b in edges:
        p = sh.Polygon(b["outer"][0])
        clipped = sh.Polygon(b["rings"][0])
        assert p.area > clipped.area * 2 and clipped.difference(p.buffer(0.02)).is_empty
        nearby = (
            np.linalg.norm(skyline[:, :2] - np.array(p.centroid.coords[0]), axis=1)
            < 260
        )
        for x, z, w, d, _, a, _ in skyline[nearby]:
            rect = sh.box(x - w * 0.5, z - d * 0.5, x + w * 0.5, z + d * 0.5)
            assert p.disjoint(rotate(rect, a, use_radians=True))


def test_north_homes():
    from pipeline.streets import ground_line
    from pipeline.survey import HOMES, read_survey, surveyed_shape

    rows = read_survey()
    north = [v for v in city["buildings"] if v.get("group") == 11]
    high = [v for v in north if "home" in v]
    assert len(high) == 24 and len(north) == 29
    assert all(v["method"] == "register" for v in north)
    assert all(v["levels"] <= 2 for v in north if "home" not in v)
    roads = sh.union_all(
        [
            ground_line(r).buffer(r["width"] * 0.5)
            for r in city["roads"]
            if not r["tunnel"]
        ]
    )
    for estate, levels in (
        ("honors", [25] * 4 + [21] * 4 + [15] * 5),
        ("royal", [15, 15, 14, 14, 15, 15, 15, 14, 14, 15, 15]),
    ):
        items = sorted(
            [b for b in high if b["estate"] == estate], key=lambda b: b["name"]
        )
        for n, v in enumerate(items, 101):
            assert v["name"].endswith(f" {n}동")
        assert [b["levels"] for b in items] == levels
    for v in high:
        row = rows[v["id"]]
        p = sh.Polygon(v["rings"][0])
        assert p.is_valid and p.disjoint(roads)
        assert p.hausdorff_distance(surveyed_shape(row)) < 0.009
        plan = HOMES[row["home"]]
        assert sh.Polygon([q[:2] for q in plan["outline"]]).exterior.is_ccw
        assert "stair" in [q[-1] for q in plan["outline"]]
        for run in plan["runs"]:
            for a, b in pairwise(run):
                strip = sh.Polygon([a[:2], a[2:], b[2:], b[:2]])
                assert strip.is_valid and strip.area > 30


def test_apartment_yards():
    from pipeline import housing

    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    mask = sh.union_all(housing.clearances())
    assert not sh.contains_xy(mask, trees[:, 0] / 10, trees[:, 2] / 10).any()
    stalls = sh.union_all([p for p, _ in housing.bays()])
    assert sum(stalls.contains(sh.Point(x, z)) for x, z, _ in city["bays"]) >= 174


def test_southern_estates():
    from pipeline import housing
    from pipeline.streets import ground_line
    from pipeline.survey import HOMES, read_survey, surveyed_shape

    homes = [g for g in city["buildings"] if g.get("group") == 12]
    rows = read_survey()
    road = sh.union_all(
        [
            ground_line(r).buffer(r["width"] * 0.5)
            for r in city["roads"]
            if not r["tunnel"]
        ]
    )
    assert len(homes) == 35 and sum(g["method"] == "register" for g in homes) == 33
    for item in homes:
        row = rows[item["id"]]
        poly = sh.Polygon(item["rings"][0])
        assert poly.is_valid and poly.disjoint(road)
        assert poly.hausdorff_distance(surveyed_shape(row)) < 0.009
        if "home" not in item:
            continue
        plan = HOMES[row["home"]]
        pp = sh.Polygon([v[:2] for v in plan["outline"]])
        assert pp.exterior.is_ccw
        assert all(pp.contains(sh.Point(u, v)) for u, v, *_ in plan["cores"])
        assert any(v[-1] == "stair" for v in plan["outline"])
    for name, start, levels in [
        ("이지더원", 301, [23, 23, 23, 23, 26, 25, 25, 26, 24, 26]),
        ("반도유보라", 501, [25] * 11 + [21] + [25] * 4),
    ]:
        items = sorted(
            [g for g in homes if "home" in g and g["name"].startswith(name)],
            key=lambda g: g["name"],
        )
        assert [v["levels"] for v in items] == levels
        assert all(v["name"].endswith(f"{j}동") for j, v in enumerate(items, start))
    shops = [g for g in homes if g["use"] == "commercial"]
    assert len(shops) == 4 and all(g["levels"] == 1 for g in shops)
    pads = list(housing.entrance_pads(12, 2.54))
    assert len(pads) == 41
    # The first 42 cm overlap the wall. No other building should block
    # the apron. Include rounding and the return of the wing at a few doors.
    footprints = sh.union_all([sh.Polygon(g["rings"][0]) for g in homes])
    assert all(p.intersection(footprints).area < 2.45 for p in pads)
    for u in [-306.2, -153.6, -88.1]:
        assert housing.south(u - 5.85, 497, 11.7, 14.8).disjoint(footprints)


def test_district_slabs():
    from pipeline.streets import ground_line
    from pipeline.survey import HOMES, read_survey, surveyed_shape

    rows = {k: r for k, r in read_survey().items() if r["group"] == 13}
    sites = {b["id"]: b for b in city["buildings"] if b.get("group") == 13}
    assert set(sites) == {k for k, r in rows.items() if not r.get("omit")}
    roads = sh.STRtree(
        [
            ground_line(r).buffer(r["width"] * 0.5)
            for r in city["roads"]
            if not r["tunnel"]
        ]
    )
    structures = [sh.Polygon(b["rings"][0]) for b in city["buildings"]]
    index = sh.STRtree(structures)
    for key, building in sites.items():
        row = rows[key]
        poly = sh.Polygon(building["rings"][0])
        assert poly.is_valid and poly.area > 1, key
        if "pad" in row:
            expected = surveyed_shape(row)
            if "outer" in building:
                assert (
                    sh.Polygon(building["outer"][0]).hausdorff_distance(expected)
                    < 0.009
                ), key
                expected = expected.intersection(sh.box(-1000, -1000, 1000, 1000))
            assert poly.hausdorff_distance(expected) < 0.009, key
        if "home" not in row:
            continue
        assert not len(roads.query(poly, predicate="intersects")), key
        assert len(index.query(poly, predicate="intersects")) == 1, key
        plan = HOMES[row["home"]]
        assert sh.Polygon([p[:2] for p in plan["outline"]]).exterior.is_ccw, key
        assert any(p[-1] == "stair" for p in plan["outline"]), key
        assert building["levels"] == row["levels"]
    for prefix, start, floors in [
        ("신도시쌍용", 101, [15] * 10),
        ("현대롯데청어람", 101, [15] * 4 + [21] * 2 + [20] * 2 + [15] * 4),
        ("현대롯데청어람", 201, [15] * 4 + [14] + [15] * 7),
        ("뜰안채", 101, [15] * 6),
        ("양산물금7단지", 701, [15] * 3 + [18] * 3 + [15] * 3 + [18] * 2),
        ("반도유보라2차", 101, [27, 26, 27, 27, 24, 22, 26]),
        ("우남퍼스트빌", 101, [29, 29, 18, 18, 19, 17, 18, 21, 19]),
        ("현진에버빌", 101, [23, 28, 21, 19, 23, 23]),
        ("물금우미린", 101, [23, 28, 27, 25, 23, 28, 27, 26]),
        ("신창비바패밀리", 101, [23, 24] + [25] * 12),
        ("양산e편한세상2차", 101, [19] + [20] * 7 + [23, 25, 19, 25, 19, 21, 19]),
        ("동원로얄듀크비스타3차", 303, [36, 37]),
        (
            "e편한세상남양산1차",
            101,
            [18, 16, 18, 21, 18, 25, 23, 19, 20, 23, 23, 20, 21, 20],
        ),
        ("남양산역반도유보라6차", 601, [25, 27, 29, 25, 29, 29, 27, 10, 10, 29, 29]),
        ("남양산금호어울림", 101, [22, 27, 23, 27, 26, 26]),
        (
            "e편한세상남양산2차",
            201,
            [25, 25, 20, 20, 20, 20, 25, 25, 20, 20, 20, 20, 20, 20, 25, 25, 20],
        ),
        ("양산극동", 102, [24, 24]),
        ("신우석산", 101, [6, 6]),
        ("석산일동미라주", 102, [18, 20, 21, 14]),
        ("벽산블루밍", 101, [15, 20, 15, 20, 20, 20, 20, 15, 15]),
        ("양산1차 이편한세상", 101, [11, 14, 14, 14, 15, 15, 15, 25, 25, 20, 21]),
    ]:
        names = {
            b["name"]: b["levels"]
            for b in sites.values()
            if "home" in b
            and b["name"].startswith(prefix + " ")
            and int(b["name"].split()[-1][:-1]) // 100 == start // 100
        }
        assert names == {
            f"{prefix} {j}동": floor for j, floor in enumerate(floors, start)
        }, prefix


def test_northern_boundary():
    by_id = {b["id"]: b for b in city["buildings"]}
    assert by_id["672501173"]["name"] == "뜰안채 105동"
    assert by_id["877336791"]["name"] == "뜰안채 104동"
    assert by_id["659266395"]["name"] == "중부현대 110동"
    for key in ["672501171", "672501174", "yard-commons", "yard-hall"]:
        b = by_id[key]
        assert sh.Polygon(b["rings"][0]).bounds[1] == -1000
        assert sh.Polygon(b["outer"][0]).bounds[1] < -1000
    homes = {
        b["name"]: b["levels"]
        for b in by_id.values()
        if "home" in b and b["name"].startswith("중부현대")
    }
    assert homes == {
        f"중부현대 {i}동": 24 if i >= 111 else 15
        for i in [103, 104, 108, 110, 111, 112, 113]
    }


def test_yangju_road_sides():
    by_id = {b["id"]: b for b in city["buildings"]}
    # The internal care wing, on the 104 side of the court, and street shops
    # have conflicting map labels. Check both the estate name and the address.
    for key, style, x, z in [
        ("490441194", "brick", 542.35, -808.04),
        ("ss-retail", "store", 666.17, -838.04),
        ("939720502", "store", 700.71, -839.05),
    ]:
        data = by_id[key]
        assert data["finish"]["style"] == style
        assert sh.Polygon(data["rings"][0]).centroid.distance(sh.Point(x, z)) < 3.5


def test_district_parking_access():
    from shapely.affinity import rotate

    from pipeline import housing, quarters

    stalls = sh.union_all([strip for strip, _ in quarters.parking()])
    sh.prepare(stalls)
    doors = sh.STRtree(list(housing.entrance_pads(13, 4.57)))
    spaces = [
        (x, z, yaw) for x, z, yaw in city["bays"] if stalls.contains(sh.Point(x, z))
    ]
    assert len(spaces) >= 850
    for x, z, yaw in spaces:
        car = rotate(
            sh.box(x - 2.42, z - 1.14, x + 2.42, z + 1.14),
            yaw,
            use_radians=True,
            origin=(x, z),
        )
        assert not len(doors.query(car, predicate="intersects")), (x, z, yaw)


def test_lh7_car_park():
    index = {b["id"]: b for b in city["buildings"]}
    garage = index["490344063"]
    assert garage["levels"] == 4 and garage["finish"]["style"] == "parking"
    assert garage["method"] == "photo"
    footprint = sh.Polygon(garage["rings"][0])
    assert footprint.is_valid
    for r in city["roads"]:
        if r["id"] not in (488862254, 490344065):
            continue
        path = sh.LineString([(x, z) for x, _, z in r["points"]])
        # Both access curves leave room outside the round ramps.
        assert path.distance(footprint) > r["width"] * 0.5 + 0.42
    assert index["494956688"]["levels"] == 2
    assert index["494964511"]["levels"] == 3
    assert "어린이집" in index["494956688"]["name"]


def test_small_estate_courts():
    from pipeline.quarters import furniture
    from pipeline.streets import ground_line

    fixed = sh.STRtree(
        [sh.Polygon(b["rings"][0]) for b in city["buildings"]]
        + [
            ground_line(r).buffer(r["width"] / 2)
            for r in city["roads"]
            if not r["tunnel"]
        ]
        + [sh.Point(x, z).buffer(2.5) for x, z, _ in city["bays"]]
    )
    entries = list(furniture())
    assert len(city["courts"]) == len(entries) >= 8
    for i, (shape, k, a) in enumerate(entries):
        kind, x, z, axis = city["courts"][i]
        assert (k, a) == (kind, axis)
        assert shape.centroid.distance(sh.Point(x, z)) < 0.008
        assert not len(fixed.query(shape, predicate="intersects")), (kind, x, z)
        assert all(not shape.intersects(q[0]) for q in entries[:i])


def test_sinju_edges():
    from pipeline.streets import road_line

    records = {b["id"]: b for b in city["buildings"]}
    face = sh.Polygon(records["672510326"]["rings"][0])
    road = next(r for r in city["roads"] if r["id"] == 672510332)
    assert face.distance(road_line(road)) > road["width"] * 0.5 + 0.84
    assert records["672601491"]["levels"] == 1
    assert records["891407809"]["name"].endswith("304동")
    expected = {
        "양산물금대방노블랜드1차": {
            105: 25,
            106: 24,
            110: 25,
            111: 25,
            112: 20,
            115: 20,
            116: 21,
            117: 25,
            118: 21,
        },
        "반도유보라1차": {101: 25, 106: 22, 107: 25, 108: 27},
        "효성백년가약": {
            104: 25,
            105: 23,
            106: 23,
            107: 23,
            108: 22,
            109: 25,
            110: 22,
            111: 20,
            113: 10,
        },
    }
    for name, floors in expected.items():
        filtered = {
            int(b["name"].split()[-1][:-1]): b["levels"]
            for b in records.values()
            if b.get("home") and b["name"].startswith(name + " ")
        }
        assert filtered == floors
    wing = next(b for b in records.values() if b["name"] == "효성백년가약 105동")
    assert wing["method"] == "estimated" and 63 < wing["h"] - wing["base"] < 69


def test_entrance_paths():
    from pipeline import courtwalks, housing, public_parks, quarters
    from pipeline.streets import footprint

    footprints = [sh.Polygon(b["rings"][0], b["rings"][1:]) for b in city["buildings"]]
    walks = courtwalks.links(city["roads"], footprints)
    # The surveyed parks have their own paving at about the same height.
    for park in public_parks.PARKS:
        for kind, plot in public_parks.plots(park):
            assert walks.intersection(plot).area < 0.01, (park["name"], kind)
    # This checks local connections as far as the lane edge. It does not
    # assume private drives are continuous with public through routes.
    # The walks end at the same lane edge that courtwalks cuts at: the surveyed footprint, which can be
    # wider than the nominal width where a lane or a bus bay widens the road (금오15길 right kerb +10 m at s 349).
    targets = sh.STRtree(
        [
            footprint(r, grounded=True, quad_segs=2)
            for r in city["roads"]
            if not r["tunnel"]
        ]
        + [p for p, t in quarters.paths() if t == 1]
    )
    connected = [
        p
        for p in sh.get_parts(walks)
        if len(targets.query(p, predicate="dwithin", distance=0.245))
    ]
    access = sh.STRtree([*connected, *targets.geometries])
    count = 0
    for m, n in housing.entrance_axes(13):
        spot = m + 3.85 * n
        if max(abs(spot)) > 999.99:
            continue
        assert len(access.query(sh.Point(spot), predicate="dwithin", distance=0.22)), (
            spot
        )
        count += 1
    assert count >= 261
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    assert not sh.contains_xy(walks, trees[:, 0] * 0.1, trees[:, 2] * 0.1).any()
    cars = np.asarray(city["bays"])
    assert not sh.contains_xy(walks, cars[:, 0], cars[:, 1]).any()
    covered = 0
    for entry in manifest["tiles"]:
        tile = json.loads(gzip.decompress((root / entry["url"]).read_bytes()))
        if "paving" not in tile:
            continue
        pts, indices, trim = tile["paving"]
        assert len(indices) % 3 == 0 and trim % 3 == 0
        p = np.array(pts) * 0.01
        assert p[:, [0, 2]].min() >= 0 and p[:, [0, 2]].max() <= 500
        a, b, c = p[np.asarray(indices).reshape(-1, 3)].transpose(1, 0, 2)
        y = np.cross(b - a, c - a)[:, 1]
        assert y.min() > 0
        covered += y.sum() * 0.5
    assert abs(covered - walks.area) < walks.area * 0.0006


def test_seoksan_aprons():
    from scipy.ndimage import map_coordinates

    terrain = (
        np.frombuffer(
            gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
        ).reshape(801, 801)
        * 0.01
    )
    for b in city["buildings"]:
        if not b.get("home") or not b["name"].startswith(
            ("신우석산 ", "양산극동 ", "석산일동미라주 ")
        ):
            continue
        p = np.asarray(b["rings"][0])
        y = map_coordinates(terrain, p[:, ::-1].T / 2.5 + 400, order=1)
        # Two corners of these blocks stand right on the edge of the terrace.
        edge = b["name"] in ("석산일동미라주 102동", "석산일동미라주 105동")
        assert np.ptp(np.sort(y)[edge * 2 :]) < 0.9, b["name"]
    checked = set()
    for road in city["roads"]:
        if road["id"] not in (469929049, 469363033, 666002818, 666002820):
            continue
        d = np.diff(np.array(road["points"]), axis=0)
        assert np.max(np.abs(d[:, 1]) / np.linalg.norm(d[:, ::2], axis=1)) < 0.145, (
            road["id"]
        )
        checked.add(road["id"])
    assert len(checked) == 4
    rows = {b["id"]: b for b in city["buildings"]}
    assert "666002809" not in rows
    assert rows["666002807"]["levels"] == 1
    assert rows["wolri-7"]["levels"] == 2


def test_drive_through_lots():
    """Small ordering buildings and sign poles must clear the drive aisles."""
    from pipeline.streets import ground_line

    layout = json.loads(Path("data/overrides/drive-through.json").read_text())
    targets = {
        b["id"]: sh.Polygon(b["rings"][0])
        for b in city["buildings"]
        if b.get("finish", {}).get("style") in {"mac", "angel", "ordering"}
    }
    assert len(targets) == 4
    for key in ("mc-order-a", "mc-order-b"):
        assert abs(targets[key].area - 5.51) < 0.04
    signs = [sh.Point(x, z) for x, z, _, _ in layout["pylons"].values()]
    bays = sh.points(np.asarray(city["bays"])[:, :2])
    for sign in signs:
        assert min(sh.distance(sign, bays)) > 3.2
    for road in city["roads"]:
        if road["tunnel"] or ground_line(road).is_empty:
            continue
        line = ground_line(road)
        margin = road["width"] / 2
        for sign in signs:
            assert line.distance(sign) - margin > 1
        marks = layout["markings"].get(str(road["id"]))
        if marks:
            assert max(marks[0] + marks[1]) < line.length
            for polygon in targets.values():
                assert line.distance(polygon) - margin > 0.3
    assert len(set(layout["markings"]) & {str(r["id"]) for r in city["roads"]}) == 3


def test_nambu_park():
    from pipeline.civic import site
    from pipeline.geo import District

    index = {b["id"]: b for b in city["buildings"]}
    hall = index["659651672"]
    assert hall["method"] == "register" and hall["levels"] == 1
    assert hall["h"] - hall["base"] > 16.1
    assert "659651677" not in index
    wc = index["659818702"]
    assert wc["levels"] == 1 and wc["use"] == "public"
    assert abs(sh.Polygon(wc["rings"][0]).area - 9.31) < 0.04
    assert all(
        index[i]["finish"]["style"] == "park-roof" for i in ("659818708", "659818706")
    )
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    park = json.loads(Path("data/overrides/yard-nambu.json").read_text())
    frame = site(*park["axis"])
    flats = [frame(*r) for r in park["clear"]]
    flats.append(District().areas[488845748].shape)
    for ground in flats:
        assert not sh.contains_xy(
            ground.buffer(-0.07), trees[:, 0] * 0.1, trees[:, 2] * 0.1
        ).any()


def test_mapped_playgrounds():
    from pipeline.geo import District
    from pipeline.public_parks import PARKS
    from pipeline.quarters import PLAY, furniture

    d = District()
    mapped = {
        a.id
        for a in d.areas.values()
        if a.tags.get("leisure") == "playground"
        and a.shape.intersects(sh.box(-1000, -1000, 1000, 1000))
    }
    # The plan of Namyangsan park draws its own playground.
    park = next(p for p in PARKS if p["id"] == "48330-00098")
    x, z = next(c[1:3] for c in park["circles"] if c[0] == "playset")
    assert d.areas[1024127684].shape.covers(sh.Point(x, z).buffer(5))
    assert {p["way"] for p in PLAY} == mapped - {1024127684}
    assert len(PLAY) == len(mapped) - 1 == 4
    for p, (shape, kind, _) in zip(PLAY, furniture(), strict=False):
        assert kind == p["kind"]
        assert shape.intersection(d.areas[p["way"]].shape).area > 0.985 * shape.area


def test_terminal_deck_and_apron():
    from itertools import combinations

    from shapely.affinity import rotate, translate

    from pipeline.geo import District
    from pipeline.profiles import TERMINAL as site

    x, z, angle = site["origin"]

    def model(poly):
        return translate(rotate(translate(poly, -20.7, -50.05), angle, (0, 0)), x, z)

    b = next(b for b in city["buildings"] if b["id"] == str(site["terminal"]))
    assert b["levels"] == 2 and b["method"] == "register"
    full = sh.Polygon(b["outer"][0])
    hull = sh.Polygon(b["rings"][0])
    assert 4125 < full.area < 4170 and hull.area < full.area * 0.4
    assert (
        full.intersection(sh.box(-1000, -1000, 1000, 1000))
        .symmetric_difference(hull)
        .area
        < 0.6
    )
    upper = sh.union_all([model(sh.Polygon(wing)) for wing in site["wings"]])
    ground = sh.points(np.asarray(city["bays"])[:, :2])
    yards = District().areas
    for key in ("westLot", "roofLot"):
        assert not sh.contains(yards[site[key]].shape, ground).any()
    free = full.difference(upper)
    stalls = []
    for u, v, count, turn in site["lines"]:
        for j in range(count):
            center = j * site["step"]
            car = rotate(sh.box(-2.38, -0.96, 2.38, 0.96), turn)
            dx, dz = (center, 0) if abs(turn) == 90 else (0, center)
            placed = model(translate(car, u + dx, v + dz))
            assert free.contains(placed)
            stalls.append(placed)
    assert len(stalls) == 46
    assert min(a.distance(b) for a, b in combinations(stalls, 2)) > 0.46
    coaches = []
    for u, v, turn, _ in site["coaches"]:
        bus = model(translate(rotate(sh.box(-5.83, -1.29, 5.83, 1.29), turn), u, v))
        assert yards[site["westLot"]].shape.contains(bus)
        assert bus.distance(full) > 3.56
        coaches.append(bus)
    assert min(a.distance(b) for a, b in combinations(coaches, 2)) > 1.8
    r = {r["id"]: r for r in city["roads"]}
    assert site["ramp"] not in r
    st = r[site["street"]]
    assert st["width"] == site["streetWidth"] and st["lanes"] == 4
    centerline = model(sh.LineString([(site["streetU"], 0), (site["streetU"], 125)]))
    assert max(centerline.distance(sh.Point(x, z)) for x, _, z in st["points"]) < 0.13
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((-1, 5))
    grates = sh.points(trees[trees[:, 4] == 5][:, [0, 2]] * 0.1)
    assert len(grates) == len(site["beds"]) + 1
    assert min(sh.distance(grates, model(sh.Point(site["eastBed"])))) < 0.075
    for v in site["beds"]:
        assert min(sh.distance(grates, model(sh.Point(site["treeU"], v)))) < 0.075
    assert not sh.contains_xy(
        yards[site["westLot"]].shape, trees[:, 0] * 0.1, trees[:, 2] * 0.1
    ).any()


def test_yangsan_daero_edge():
    from pipeline.streets import road_line

    index = {b["id"]: b for b in city["buildings"]}
    assert "666048670" not in index
    assert index["666048676"]["name"] == "하늘채교회"
    for code, levels in {
        "666048676": 3,
        "666048671": 1,
        "666048672": 1,
        "666048675": 2,
        "666048677": 1,
        "yd-roof": 1,
        "okgok-18": 1,
    }.items():
        block = index[code]
        assert (block["method"], block["levels"]) == ("register", levels)
    road = next(r for r in city["roads"] if r["id"] == 664947824)
    verge = road_line(road).buffer(road["width"] / 2)
    shop = sh.union_all(
        [
            sh.Polygon(t["rings"][0])
            for t in index.values()
            if t.get("finish", {}).get("style", "").startswith("east-")
        ]
    )
    assert verge.disjoint(shop)
    yard = json.loads(Path("data/overrides/yard-okgok.json").read_text())
    pines = sh.points([p[:2] for p in yard["pines"]])
    assert min(sh.distance(verge, pines)) > 0.6
    assert min(sh.distance(shop, pines)) > 1.2
    assert index["666048678"]["h"] - index["666048678"]["base"] < 6


def test_interchange_drive_and_steps():
    from scipy.ndimage import map_coordinates

    from pipeline.streets import road_line

    ids = json.loads(Path("data/overrides/14-yangsan-ic.json").read_text())
    shops = {b["id"]: b for b in city["buildings"] if b["id"] in ids}
    assert set(shops) == set(ids)
    terrain = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)
    roads = {r["id"]: r for r in city["roads"]}
    cut = road_line(roads[666002776])
    other = [road_line(roads[i]) for i in [666002772, 666002785, 666002778]]
    assert all(cut.distance(line) < 0.03 for line in other)
    drive = cut.buffer(roads[666002776]["width"] * 0.5)
    blocks = []
    stalls = sh.points(np.array(city["bays"])[:, :2])
    for k, b in shops.items():
        outline = np.asarray(b["rings"][0])
        q = sh.Polygon(outline)
        assert q.disjoint(drive), k
        assert min(sh.distance(stalls, q)) > 1.15, k
        blocks.append(q)
        h = map_coordinates(terrain, outline[:, ::-1].T / 2.5 + 400, order=1)
        # The lane beside the north corner climbs to the village.
        assert np.ptp(h) < 95, k
    assert sum(p.area for p in blocks) - sh.union_all(blocks).area < 0.014
    assert cut.distance(sh.Polygon(shops["ic530"]["rings"][0])) > 5.7
    assert shops["1309007283"]["levels"] == 2


def test_wolri_hillside_lanes():
    from scipy.ndimage import map_coordinates

    from pipeline.profiles import WOLRI_SITE
    from pipeline.streets import ground_line, road_line

    survey = json.loads(Path("data/overrides/13-wolri-lanes.json").read_text())
    addresses = {i for i, v in survey.items() if not v.get("omit")}
    buildings = {b["id"]: b for b in city["buildings"] if b["id"] in survey}
    assert set(buildings) == addresses
    terrain = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)

    def elevation(p):
        return map_coordinates(terrain, p[:, ::-1].T / 2.5 + 400, order=1) / 100

    roads = {r["id"]: r for r in city["roads"]}
    local = {i: road_line(roads[i]) for i in WOLRI_SITE["roads"]}
    for i, p in local.items():
        assert roads[i]["lanes"] == 1
        pts = np.array(p.coords)
        run = np.linalg.norm(np.diff(pts, axis=0), axis=1)
        assert np.min(run) > 0.2
        # The steepest of these alleys climbs 18 in 100.
        assert np.max(abs(np.diff(elevation(pts))) / run) < 0.23, i
    assert local[666002788].distance(local[666002791]) < 0.02
    assert local[661315100].distance(local[666002786]) < 0.02
    paved = sh.union_all(
        [
            ground_line(r).buffer(r["width"] / 2)
            for r in roads.values()
            if not r["tunnel"]
        ]
    )
    homes = []
    for i, b in buildings.items():
        ring = b["rings"][0]
        block = sh.Polygon(ring)
        assert block.distance(paved) > 0.31, i
        # One house stands on the terrace edge below the upper alley.
        assert np.ptp(elevation(np.array(ring))) < (1.9 if i == "wr-943" else 1.25), i
        assert b["levels"] in [1, 2]
        start = b["finish"]["front"][0]
        assert (
            np.linalg.norm(np.subtract(ring[start], ring[(start + 1) % len(ring)]))
            > 3.61
        )
        homes.append(block)
    assert abs(sum(p.area for p in homes) - sh.union_all(homes).area) < 0.01
    walls = sh.MultiLineString(WOLRI_SITE["walls"])
    poles = sh.MultiPoint(WOLRI_SITE["poles"])
    assert paved.distance(walls) > 0.14
    assert paved.distance(poles) > 0.6
    blocks = sh.union_all([sh.Polygon(b["rings"][0]) for b in city["buildings"]])
    assert blocks.distance(walls) > 0.85
    assert blocks.distance(poles) > 1.1


def test_gongni_houses_and_service_bays():
    from scipy.ndimage import map_coordinates

    from pipeline.streets import ground_line

    ids = {}
    for number in [13, 14]:
        ids.update(json.loads(Path(f"data/overrides/{number}-gok.json").read_text()))
    pieces = {v["id"]: v for v in city["buildings"] if v["id"] in ids}
    assert set(pieces) == set(ids)
    streets = sh.union_all(
        [
            ground_line(r).buffer(r["width"] / 2)
            for r in city["roads"]
            if not r["tunnel"]
        ]
    )
    anchors = []
    elevations = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape((801, 801))
    for key, v in pieces.items():
        q = sh.Polygon(v["rings"][0])
        assert q.distance(streets) > 0.31, key
        anchors.append(q)
        points = np.array(v["rings"][0])
        y = map_coordinates(elevations, points[:, ::-1].T / 2.5 + 400, order=1)
        # These stand between a lane and the terrace below it.
        edge = key in ("gok3-19", "gok4-22", "gok4-22a")
        assert np.ptp(y) < (260 if edge else 135), key
        if v["finish"]["style"].startswith("lane-"):
            edge = v["finish"]["front"][0]
            ring = (v.get("outer") or v["rings"])[0]
            assert (
                np.linalg.norm(np.subtract(ring[edge], ring[(edge + 1) % len(ring)]))
                > 3.58
            ), key
    assert sum(p.area for p in anchors) - sh.union_all(anchors).area < 0.01
    from PIL import Image

    mask = np.asarray(Image.open(root / "land.png"))
    # Keep the driveway to no. 22 free of the kindergarten lawn.
    x = np.arange(646, 662, 2)
    col = ((x + 1000) / 2).astype(int)
    row = ((1984 + 0.16 * (x - 654)) / 2).astype(int)
    assert np.max(mask[row, col][:, [0, 2]]) == 0
    assert pieces["gok-moa"]["levels"] == 2
    assert pieces["gok-pit"]["method"] == "register"
    bay = sh.Polygon(pieces["gok-pit"]["rings"][0])
    assert len(bay.exterior.coords) == 7 and 264 < bay.area < 268
    assert all(pieces[i].get("outer") for i in ["gok4-17", "gok3-11", "gok3-16"])


def test_daero_spur():
    from pipeline.civic import site
    from pipeline.streets import ground_line

    rows = json.loads(Path("data/overrides/14-daero-spur.json").read_text())
    plots = json.loads(Path("data/overrides/yard-daero-spur.json").read_text())
    blocks = {i["id"]: i for i in city["buildings"] if i["id"] in rows}
    assert rows.keys() == blocks.keys() and len(blocks) == 17
    roads = [q for q in city["roads"] if not q["tunnel"]]
    bounds = sh.box(536, 441, 808, 738)
    avoid = sh.union_all(
        [
            ground_line(q).buffer(q["width"] * 0.5)
            for q in roads
            if bounds.intersects(ground_line(q))
        ]
    )
    seen = []
    for k, v in blocks.items():
        pts = np.array(v["rings"][0])
        j = v["finish"]["front"][0]
        assert np.linalg.norm(pts[j] - pts[(j + 1) % len(pts)]) > 7.2, k
        shape = sh.Polygon(pts)
        assert shape.disjoint(avoid) and all(shape.disjoint(p) for p in seen), k
        seen.append(shape)
    assert blocks["664007106"]["finish"]["style"] == "spur-works"
    assert blocks["lpg-roof"]["finish"]["style"] == "spur-lpg"
    assert all(
        blocks[k]["method"] == "register"
        for k in ("lpg-shop", "lpg-roof", "lpg-wing", "663708123", "663708124")
    )
    for x, z, a, _ in plots["deliveries"]:
        shape = site(x, z, a)(-3.27, -1.095, 6.54, 2.19)
        assert shape.distance(avoid) > 0.5
        assert all(shape.distance(p) > 0.75 for p in seen)
        seen.append(shape)


def test_eastern_range_and_depots():
    from scipy.ndimage import map_coordinates

    from pipeline.streets import road_line

    trace = json.loads(Path("data/overrides/yard-grace.json").read_text())
    x, z, a = trace["axis"]
    c, s = np.cos(np.deg2rad(a)), np.sin(np.deg2rad(a))
    pts = [*trace["net"], (13.35, 15.97)]
    turf = sh.Polygon([(x + c * i - s * j, z + s * i + c * j) for i, j in pts])
    assert turf.is_valid and 7760 < turf.area < 7810
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    assert not np.any(sh.contains_xy(turf, trees[:, 0] * 0.1, trees[:, 2] * 0.1))
    block = {t["id"]: t for t in city["buildings"]}
    rows = json.loads(Path("data/overrides/14-east-terrace.json").read_text())
    club = block["663708125"]
    assert (club["method"], club["levels"]) == ("register", 4)
    assert 1180 < sh.Polygon(club["rings"][0]).area < 1191
    elev = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)
    for i in rows:
        points = np.array(block[i]["rings"][0])
        heights = map_coordinates(elev, points[:, ::-1].T / 2.5 + 400, order=1)
        # The hillside rises directly behind the range.
        assert np.ptp(heights) <= (170 if i == "663708125" else 55), i
        if i != "663708125":
            assert block[i]["method"] == "estimated"
    assert sum(780 < x < 833 and 489 < z < 562 for x, z, _ in city["bays"]) >= 26
    for r in city["roads"]:
        if r["id"] not in (
            663708113,
            663708116,
            663708117,
            663708118,
            663708119,
            663708121,
            664007099,
        ):
            continue
        xyz = np.array(r["points"])
        delta = np.diff(xyz, axis=0)
        # The ramp between both levels of the car park climbs 16 in 100.
        assert max(abs(delta[:, 1]) / np.linalg.norm(delta[:, ::2], axis=1)) < 0.17, r[
            "id"
        ]
        road = road_line(r).buffer(r["width"] / 2)
        assert road.distance(sh.Polygon(club["rings"][0])) > 3.0
        assert road.disjoint(turf)


def test_gongni_roundabout_clearance():
    # Yard grading must not project through the east half of the apron or
    # the approaching lane, even where terrain samples fall between nodes.
    from scipy.ndimage import map_coordinates

    from pipeline.profiles import GOK
    from pipeline.streets import road_line

    surface = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)
    roadmat = sh.union_all(
        [
            road_line(r).buffer(r["width"] * 0.5)
            for r in city["roads"]
            if r["id"] in (GOK["way"], GOK["up"][0])
        ]
    )
    x, y, z = GOK["center"]
    east, south = np.mgrid[x - 1 : x + 17 : 0.5, z - 10 : z + 24 : 0.5]
    mask = sh.contains_xy(roadmat, east, south)
    values = map_coordinates(
        surface, [south[mask] / 2.5 + 400, east[mask] / 2.5 + 400], order=1
    )
    assert len(values) > 600
    assert values.max() * 0.01 <= y - 0.08


def test_beomgu_shopfronts_and_parking():
    from pipeline.civic import site
    from pipeline.profiles import BEOMGU_SITE
    from pipeline.streets import road_line

    rows = {
        b["name"]: b
        for b in city["buildings"]
        if b.get("group") == 14
        and b.get("finish", {}).get("style", "").startswith("bg-")
    }
    assert len(rows) == 17
    assert all(b["levels"] == (2 if k == "범구로 44" else 3) for k, b in rows.items())
    assert rows["범구6길 6"]["finish"]["style"] == "bg-villa"
    assert rows["해정일식"]["finish"]["rise"] > 0
    front = site(-837.81, 75.31, -44.03)(-11, 5.44, 22, 7.5)
    stalls = [
        sh.Point(x, z) for x, z, _ in city["bays"] if front.contains(sh.Point(x, z))
    ]
    assert len(stalls) == 5
    assert (
        min(
            p.distance(sh.Point(rows["작크 남양산점"]["finish"]["front"]))
            for p in stalls
        )
        > 4
    )
    street = road_line(next(r for r in city["roads"] if r["id"] == BEOMGU_SITE["way"]))
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), "<i2"
    ).reshape(-1, 5)
    pits = sh.points(trees[trees[:, 4] == 9][:, [0, 2]] * 0.1)
    assert len(pits) == len(BEOMGU_SITE["beds"]) == 12
    assert max(abs(sh.distance(street, pits) - abs(BEOMGU_SITE["offset"]))) < 0.09
    assert (
        min(
            sh.distance(
                sh.union_all([sh.Polygon(v["rings"][0]) for v in rows.values()]), pits
            )
        )
        > 2.32
    )


def test_beomgu_lanes_and_recessed_entries():
    from pipeline.streets import road_line

    group = [
        b
        for b in city["buildings"]
        if b.get("finish", {}).get("style", "").startswith("bg-")
    ]
    assert len(group) == 91
    assert next(b for b in group if b["id"] == "beom-3-23")["levels"] == 3
    buildings = sh.union_all([sh.Polygon(b["rings"][0]) for b in group])
    assert sum(sh.Polygon(b["rings"][0]).area for b in group) - buildings.area < 0.008
    gap = min(road_line(r).distance(buildings) - r["width"] / 2 for r in city["roads"])
    assert gap > 0.87
    roads = {t["id"]: road_line(t) for t in city["roads"]}
    assert roads[916892470].coords[0] == roads[229543614].coords[-1]
    assert roads[229543613].distance(sh.Point(roads[916892470].coords[0])) < 0.016
    homes = [b for b in group if "pilotis" in b["finish"]]
    assert len(homes) == 59
    assert sum(b["finish"]["pilotis"][2] for b in homes) == 112
    # A parked body and a walking strip must fit entirely within the surveyed footprint.
    for b in homes + [next(b for b in group if b["id"] == "beom-3-24")]:
        ring = sh.Polygon(b["rings"][0]).exterior
        x, z, n = b["finish"].get("pilotis", [*b["finish"]["front"], 5])
        t = ring.project(sh.Point(x, z))
        assert ring.distance(sh.Point(x, z)) < 0.02 and ring.is_ccw
        a = ring.interpolate(t - 0.15)
        c = ring.interpolate(t + 0.15)
        u = np.subtract(c.coords[0], a.coords[0]) / 0.3
        v = u[::-1] * [-1, 1]
        edge = 0.5 * (n * 2.825 + 1.65)
        opening = sh.Polygon(
            [
                [x, z] + u * p + v * q
                for p, q in [(-edge, 0.07), (edge, 0.07), (edge, 5.62), (-edge, 5.62)]
            ]
        )
        assert sh.Polygon(ring).contains(opening), b["id"]


def test_beomeo_labs_and_sports():
    from PIL import Image
    from shapely.affinity import rotate, translate

    from pipeline.profiles import BEOMEO_FIELDS
    from pipeline.streets import road_line

    labs = {
        w["id"]: w
        for w in city["buildings"]
        if w.get("finish", {}).get("style", "").startswith("pnu-")
    }
    assert set(labs) == {"890956126", "890956127"}
    assert labs["890956126"]["method"] == "register"
    assert labs["890956127"]["method"] == "estimated"
    assert labs["890956127"]["levels"] == 2
    x, z, deg = BEOMEO_FIELDS["axis"]

    def world(p):
        return translate(rotate(p, deg, origin=(0, 0)), x, z)

    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    ground = np.asarray(Image.open(root / "ground.webp"))

    def pixel(u, v):
        a, b = world(sh.Point(u, v)).coords[0]
        return ground[int(1000 + b), int(1000 + a)].astype(float)

    roads = sh.union_all(
        [
            road_line(q).buffer(q["width"] / 2)
            for q in city["roads"]
            if road_line(q).distance(sh.Point(-878, 463)) < 222
        ]
    )
    fields = BEOMEO_FIELDS["diamonds"]
    assert len(fields) == 2
    for f in fields:
        diamond = world(sh.Polygon(f["limit"]))
        assert 9600 < diamond.area < 10400
        assert diamond.distance(roads) > 2
        for u, v, w, d in f["shelters"]:
            bench = world(sh.box(u, v, u + w, v + d))
            assert bench.distance(roads) > 0.36 and diamond.disjoint(bench)
        assert not sh.contains_xy(
            diamond.buffer(1.36), trees[:, 0] / 10, trees[:, 2] / 10
        ).any()
        for p in [f["home"], f["mound"]]:
            r, g, b = pixel(*p)
            assert r > g > b
        u, v = f["home"]
        r, g, b = pixel(u + 13, v + 23)
        assert g > r + 10
        r, g, b = pixel(u + 57, v + 49)
        assert (g > r) == (f["turf"] == "full")
    r, g, b = pixel(-58, 22)
    assert r > g > b
    # A terminal tree must not overwrite the landscape coordinate arrays.
    assert ground[396, 813, 0] > ground[396, 813, 1]


def test_icd_warehouse_and_stacks():
    from scipy.ndimage import map_coordinates
    from shapely.affinity import rotate, translate

    from pipeline.streets import road_line

    plan = json.loads(Path("data/overrides/yard-icd.json").read_text())
    x, z, deg = plan["axis"]

    def world(p):
        return translate(rotate(p, deg, origin=(0, 0)), x, z)

    blocks = [
        g
        for g in city["buildings"]
        if g["id"] in ("732793541", "732793542", "732793543")
    ]
    assert sorted(b["levels"] for b in blocks) == [1, 2, 2]
    assert all(b["use"] == "warehouse" and b["method"] == "register" for b in blocks)
    terrain = np.frombuffer(
        gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(801, 801)
    heights = []
    for b in blocks:
        corners = np.array(b["rings"][0])[:, ::-1].T / 2.5 + 400
        yard = np.median(map_coordinates(terrain * 0.01, corners, order=1))
        heights.append(b["h"] - yard)
    assert np.allclose(sorted(heights), [7.35, 8.18, 10.63], atol=0.03)
    racks = []
    for u, v, w, d in [plan["shed"], *plan["racks"]]:
        racks.append(world(sh.box(u, v, u + w, v + d)))
    fence = plan["fenceU"]
    racks.append(world(sh.LineString([(fence, -11.7), (fence, 99.3)]).buffer(0.18)))
    racks.append(world(sh.box(40.8, -26.22, 45.2, -25.56)))
    roads = [
        road_line(r).buffer(r["width"] / 2)
        for r in city["roads"]
        if road_line(r).distance(sh.Point(-630, 848)) < 249
    ]
    trees = np.frombuffer(
        gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 5)
    obstacles = sh.STRtree(
        [
            *roads,
            *sh.points(trees[:, [0, 2]] * 0.1),
            *(sh.Polygon(b["rings"][0]) for b in blocks),
        ]
    )
    for f in racks:
        assert not len(obstacles.query(f, predicate="intersects")), f.bounds
    pads = []
    for u, v, degrees, n, tiers in plan["tanks"]:
        assert 1 <= tiers <= 3
        a = np.radians(degrees)
        dx, dz = (2.64, 0) if degrees == 90 else (-2.64 * np.sin(a), 2.64 * np.cos(a))
        unit = rotate(sh.box(-3.064, -1.24, 3.064, 1.24), degrees)
        for i in range(n):
            box = world(translate(unit, u + i * dx, v + i * dz))
            assert not len(obstacles.query(box.buffer(0.52), predicate="intersects"))
            pads.append(box)
    assert len(pads) == 272
    tree = sh.STRtree([*racks, *pads])
    assert all(len(tree.query(p, predicate="intersects")) == 1 for p in pads)
    yard = world(sh.box(-178, 103, 32, 183))
    lorries = [s for s in city["yard"] if yard.contains(sh.Point(s[:2]))]
    assert len(lorries) == 56 and sum(i[3] == 1 for i in lorries) == 20
    small = [s for s in city["bays"] if yard.contains(sh.Point(s[:2]))]
    assert len(small) == 14


# Surveyed lamps on a `walk` or `kerb` run whose kerb bit is clear, so that roadDeck.ts draws no kerb and no
# walk there. Key (way, side, s to 0.1 m) as stored in road-lanes.json. Each needs a survey of the link
# that opens the kerb before it can be moved; none was guessed.
OPEN_KERB_LAMPS = {
    # Link 707963317 (not surveyed) opens the kerb over s 202.1-272.6.
    (170417863, "right", 210.0): "kerb opened by unsurveyed link 707963317",
    # Surveyed link 661090808 (c126) joins at s ~205-221 and its mouth opens the kerb; the pole stands at the corner.
    (275739726, "right", 206.2): "kerb opened by the mouth of link 661090808",
    # The mouth edge reaches one segment further since c055's start was refitted to c016 (axis 0.1 m longer); the pole stands at the same corner.
    (275739726, "right", 230.3): "kerb opened by the mouth of link 661090808",
}
PLATFORM_REACH = 20.0  # a lamp this near a bus platform on its side stands at the bus bay (measured 8.77-19.2 m)


def open_kerb_lamps():
    """Surveyed lamps on `walk`/`kerb` runs whose kerb bit is clear and that are not at a platform."""
    found = {}
    for r in city["roads"]:
        if not (r.get("widths") and r.get("marks")):
            continue
        p = np.asarray(r["points"])[:, [0, 2]]
        stations = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        edge = r.get("edge") or [15] * (len(stations) - 1)
        for side, bit, sign in (("left", 1, -1), ("right", 2, 1)):
            runs = r["marks"].get("sides", {}).get(side, [])
            for s in r["marks"].get("lamps", {}).get(side, []):
                kind = "walk"
                for s0, value in runs:
                    if s0 <= s + 0.01:
                        kind = value
                i = max(
                    0,
                    min(
                        int(np.searchsorted(stations, s, side="right")) - 1,
                        len(stations) - 2,
                    ),
                )
                if kind not in ("walk", "kerb") or edge[i] & bit:
                    continue
                if any(
                    q["side"] == sign and abs(q["sM"] - s) < PLATFORM_REACH
                    for q in r.get("platforms", [])
                ):
                    continue
                found[(int(r["id"]), side, round(s, 1))] = kind
    return found


def test_surveyed_lamps_stand_on_a_drawn_kerb():
    found = open_kerb_lamps()
    assert not (found.keys() - OPEN_KERB_LAMPS.keys()), (
        "surveyed lamps on a run whose kerb is open (no kerb or walk is drawn): "
        f"{sorted(found.keys() - OPEN_KERB_LAMPS.keys())}"
    )
    assert not (OPEN_KERB_LAMPS.keys() - found.keys()), (
        f"OPEN_KERB_LAMPS entries that stand on a drawn kerb or at a platform now: "
        f"{sorted(OPEN_KERB_LAMPS.keys() - found.keys())}"
    )


def test_open_kerbs_have_a_mouth_a_stop_or_a_reason():
    """A kerb opens at a street, at a bus stop, or here with a reason; nothing opens unseen."""
    from pipeline.profiles import HAND_OPENINGS, check_openings

    # (way, bit): segments with no street within 4 m and no bus stop (bit 1 left, 2 right).
    known = {
        # 삽량로 segment 172, at its end on the east border: reason not found
        (170472141, 2): 1,
        # 금오13길 segments 100-101 near (11, 665): reason not found
        (170472149, 1): 2,
        # segments 12-18 are the HAND_OPENINGS rule (u 63-96). Group 6 surveyed this way (axis of 112 points): the
        # old count was 9 (segments 11-18 and 99, "reason not found"); 99 is a mouth in the survey's `sides` now.
        (461217749, 2): 7,
        # (468198769, 2) had 2 (segments 213-214, reason not found); the survey's `sides` now say where that kerb is open (the right-hand path at s 854-864 and the station forecourt at s 975-992)
        # HAND_OPENINGS: the other carriageway beyond the border
        (664947823, 1): 5,
        # 양산대로 segment 27 near (959, -797): reason not found
        (664947823, 2): 1,
    }
    check_openings(city["roads"], known)
    assert set(HAND_OPENINGS) <= set(known)
