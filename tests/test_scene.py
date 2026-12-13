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
