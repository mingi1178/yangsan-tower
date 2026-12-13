import gzip
import hashlib
import json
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
    assert trees[:, 1].min() > -535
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
    assert (center["levels"], center["h"]) == (3, 16.02)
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
