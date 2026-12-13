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
    assert shape.contains(sh.Point(0, 0))
    assert shape.distance(sh.Point(26.41, 3.11)) > 6
    assert all(
        not sh.Polygon(b["rings"][0]).contains(sh.Point(26.41, 3.11))
        for b in city["buildings"]
    )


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
