"""Rebuild the complete local, static scene from frozen spatial inputs."""

import gzip
import json
from collections import Counter
from pathlib import Path

import numpy as np

from .blocks import building_data
from .geo import REGION, District, pieces
from .glb import terrain_glb, tower_glb
from .ingest import ORIGIN, sha
from .landscape import landscape
from .streets import rail_data, street_data
from .terrain import ORIGIN_Y, Terrain
from .validate import verify

DEST = Path("public/scene")


def emit(name, obj):
    b = json.dumps(
        obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False
    ).encode()
    if name.endswith(".gz"):
        b = gzip.compress(b, compresslevel=9, mtime=0)
    (DEST / name).write_bytes(b)


def rectangles(items):
    result = []
    for w in items:
        for p in pieces(w.shape.intersection(REGION)):
            if p.area < 25:
                continue
            rect = p.minimum_rotated_rectangle
            coords = np.array(rect.exterior.coords)
            side = coords[1:3] - coords[:2]
            lengths = np.linalg.norm(side, axis=1)
            if p.area / rect.area < 0.5:
                continue
            u = side[np.argmax(lengths)]
            result.append(
                {
                    "xz": np.round(rect.centroid.coords[0], 2).tolist(),
                    "w": round(max(lengths), 2),
                    "d": round(min(lengths), 2),
                    "angle": round(float(np.arctan2(u[1], u[0])), 5),
                    "kind": w.tags.get("sport", "yard"),
                }
            )
    return result


def build():
    DEST.mkdir(parents=True, exist_ok=True)
    d = District()
    t = Terrain(d)
    checks = verify(d, t)
    triangles = terrain_glb(t, DEST / "overview.glb")
    tower_glb(DEST / "tower.glb")
    roads = street_data(d, t)
    tracks = rail_data(d)
    bldgs, shapes = building_data(d, t, roads)
    trees, fields, lots = landscape(d, t, roads, shapes, DEST)
    emit(
        "city.json.gz",
        {
            "buildings": bldgs,
            "roads": roads,
            "sports": rectangles(fields),
            "parking": rectangles(lots),
        },
    )
    (DEST / "height.bin.gz").write_bytes(
        gzip.compress(np.rint(t.h * 100).astype("<i2").tobytes(), mtime=0)
    )
    (DEST / "trees.bin.gz").write_bytes(
        gzip.compress(
            np.rint(trees * [10, 100, 10, 100, 1]).astype("<i2").tobytes(), mtime=0
        )
    )
    emit("mobility.json", {"schemaVersion": 1, "paths": tracks})
    presets = [
        ("all", "전경", [0, 0, 0], 225, 37, 0),
        ("tower", "양산타워", [0, 116, 0], 245, 14, 160),
        ("river", "물길", [-231, 0, -48], 205, 50, 830),
        ("station", "남양산역", [-440, 16.2, 120], 120, 24, 480),
        ("ic", "남양산IC", [166, 3, 24], 145, 55, 760),
        ("plan", "위에서", [0, 0, 0], 180, 90, 0),
    ]
    emit(
        "views.json",
        {
            "presets": [
                {
                    "id": i,
                    "label": l,
                    "pivot": p,
                    "bearing": a,
                    "elevation": e,
                    "width": w,
                }
                for i, l, p, a, e, w in presets
            ],
            "anchors": checks["anchors"],
        },
    )
    emit("credits.json", json.loads(Path("data/credits.json").read_text()))
    stats = {
        "groundTriangles": triangles,
        "buildings": len(bldgs),
        "heightSource": dict(Counter(b["method"] for b in bldgs)),
        "source": dict(Counter(b["source"] for b in bldgs)),
        "trees": len(trees),
        "streetSections": len(roads),
        "railLines": len(tracks),
    }
    print(stats)
    files = {
        p.name: {"byteLength": p.stat().st_size, "sha256": sha(p)}
        for p in sorted(DEST.iterdir())
        if p.is_file() and p.name != "manifest.json"
    }
    emit(
        "manifest.json",
        {
            "schemaVersion": 2,
            "sceneId": "yangsan-tower",
            "originLonLat": ORIGIN,
            "projectedCrs": "EPSG:5187",
            "verticalMode": "conditioned-dsm",
            "baseElevationM": ORIGIN_Y,
            "boundsXZ": [-1000, -1000, 1000, 1000],
            "seed": 42,
            "overview": "overview.glb",
            "landmark": "tower.glb",
            "mobility": "mobility.json",
            "views": "views.json",
            "credits": "credits.json",
            "poster": "overview.webp",
            "files": files,
            "stats": stats,
        },
    )
    Path("data/processed").mkdir(exist_ok=True)
    Path("data/processed/heights.json").write_text(
        json.dumps(
            [{k: v for k, v in b.items() if k != "rings"} for b in bldgs],
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    build()
