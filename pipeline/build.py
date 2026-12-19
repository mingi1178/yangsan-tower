"""Rebuild the complete local, static scene from frozen spatial inputs."""

import gzip
import json
from collections import Counter
from pathlib import Path

import numpy as np
import shapely as sh

from . import (
    civic,
    courtwalks,
    downtown,
    housing,
    public_parks,
    quarters,
    road_survey,
    stops,
    toll,
    tower_site,
)
from .blocks import building_data
from .boundaries import boundary_layer
from .edgeways import extend_traffic, outer_links
from .geo import REGION, District, pieces
from .glb import terrain_glb, tower_glb
from .horizon import horizon_assets
from .ingest import ORIGIN, sha
from .landscape import INLINE_CORE, landscape
from .levees import TRODDEN, WATER_Y, ribbon
from .mobility import build_network
from .outer_streets import street_network
from .profiles import TERMINAL, exclusions
from .resident import parking_areas
from .station import RAIL
from .streets import footprint, rail_data, street_data
from .terrain import ORIGIN_Y, Terrain, creek_outline
from .transit import regional_tracks
from .validate import verify
from .valley import river_profiles
from .yangsan_line import guideway
from .yard import FREIGHT, TRAINING, yard_slots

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


def parking(lots, roads, t, shapes):
    """Fit bays in mapped and photo-located car parks, removing road and building conflicts."""
    # Leave the visitor parking apron clear of the projecting civil-service
    # entrance and its approach, in the surveyed Geumo 13-gil footprint.
    apron = sh.LineString([(98.4, 642.86), (93.8, 646.57)]).buffer(1.66)
    obstacles = sh.STRtree(
        shapes
        + [apron]
        + [p.buffer(0.29) for p in housing.entrance_pads(13, 4.57)]
        + [
            footprint(r, 0.1, grounded=True, quad_segs=2)
            for r in roads
        ]
    )
    special, reserved = yard_slots(lots, t, obstacles)
    obstacles = sh.STRtree([*obstacles.geometries, *reserved])
    occupied = []
    cells = []
    default = parking_areas(
        w
        for w in lots
        if w.id != tower_site.LOT
        # The bus apron and the passenger car deck use separate, raised
        # geometry. Generic ground-level spaces would double-book the lot.
        and w.id not in (TERMINAL["westLot"], TERMINAL["roofLot"])
        and w.id not in FREIGHT
        and w.id not in TRAINING
        and w.id not in civic.LOTS
    )
    for seed, polygon in (*default, *civic.bays(), *downtown.bays(), *housing.bays()):
        area = polygon.intersection(REGION)
        if area.is_empty or area.area < 31:
            continue
        rect = (seed if seed is not None else area).minimum_rotated_rectangle
        e = np.diff(np.array(rect.exterior.coords), axis=0)[:2]
        dim = np.linalg.norm(e, axis=1)
        width, depth = sorted(dim, reverse=True)
        unit = e[dim.argmax()] / width
        perp = unit[::-1] * [-1, 1]
        angle = np.arctan2(perp[1], perp[0])
        center = np.array(rect.centroid.coords[0])
        n = int(width / 2.64)
        for i in range(n):
            for dz in np.arange(-depth / 2 + 2.68, depth / 2 - 2.44, 10.8):
                xz = center + (i - (n - 1) * 0.5) * 2.64 * unit + dz * perp
                pts = np.array(
                    [
                        xz + unit * u + perp * v
                        for u, v in (
                            (-1.13, 2.39),
                            (1.13, 2.39),
                            (1.13, -2.39),
                            (-1.13, -2.39),
                        )
                    ]
                )
                bay = sh.Polygon(pts)
                if not area.contains(bay) or len(
                    obstacles.query(bay, predicate="intersects")
                ):
                    continue
                if (
                    occupied
                    and np.min(np.sum((np.asarray(occupied) - xz) ** 2, axis=1))
                    < 2.5**2
                ):
                    continue
                h = t.height(*pts.T)
                if np.ptp(h) > (0.39 if seed is not None else 0.21):
                    continue
                occupied.append(xz)
                cells.append(
                    [
                        round(float(xz[0]), 2),
                        round(float(xz[1]), 2),
                        round(float(angle), 5),
                    ]
                )
    cells.extend(tower_site.bays())
    return cells, special


def detail_tiles(t, buildings, walks, terrain):
    """Own a whole feature once, even where a long edge projects into a neighbouring tile."""
    folder = DEST / "tiles"
    folder.mkdir(exist_ok=True)
    tiles = [{"members": [], "shore": []} for _ in range(16)]

    courtwalks.paving(tiles, walks, terrain)

    def owner(x, z):
        return min(3, max(0, int((z + 1000) // 500))) * 4 + min(
            3, max(0, int((x + 1000) // 500))
        )

    for i, b in enumerate(buildings):
        p = sh.Polygon(b["rings"][0])
        x, z = p.centroid.coords[0]
        tiles[owner(x, z)]["members"].append(i)
    # Trace the conditioned water level, not a second water polygon.
    from rasterio.features import shapes
    from rasterio.transform import Affine
    from scipy import ndimage as nd

    from .terrain import S

    # Every node carries the level of the nearest water, however far away. Low
    # ground that does not reach the water is dry, so it has no shore.
    below, _ = nd.label(t.h < t.level)
    flooded = np.isin(below, np.unique(below[t.wet]))
    for feature, k in shapes(
        np.uint8(flooded & (below > 0)),
        transform=Affine(S, 0, -1000 - S / 2, 0, S, -1000 - S / 2),
    ):
        if not k:
            continue
        shore = sh.geometry.shape(feature).boundary.difference(TRODDEN)
        for path in pieces(shore, "LineString"):
            for s in np.arange(0, path.length, 2.55):
                x, z = path.interpolate(s).coords[0]
                if max(abs(x), abs(z)) > 997:
                    continue
                a = path.interpolate(max(0, s - 3.5))
                b = path.interpolate(s + 3.5)
                angle = np.arctan2(b.y - a.y, b.x - a.x)
                j, i = round((z + 1000) / S), round((x + 1000) / S)
                level = float(t.level[j, i])
                tiles[owner(x, z)]["shore"].append(
                    [round(x, 1), round(z, 1), round(float(angle), 2)]
                    + ([round(level, 2)] if level > WATER_Y + 0.02 else [])
                )
    manifest = []
    for k, cell in enumerate(tiles):
        x = (k % 4) * 500 - 1000
        z = (k // 4) * 500 - 1000
        bounds = [x, z, x + 500, z + 500]
        for i in cell["members"]:
            b = sh.Polygon(buildings[i]["rings"][0]).bounds
            bounds = [
                min(bounds[0], b[0]),
                min(bounds[1], b[1]),
                max(bounds[2], b[2]),
                max(bounds[3], b[3]),
            ]
        name = f"tiles/{k:02}.json.gz"
        emit(name, {"id": k, **cell})
        manifest.append(
            {
                "id": k,
                "url": name,
                "boundsXZ": bounds,
                "byteLength": (DEST / name).stat().st_size,
                "sha256": sha(DEST / name),
            }
        )
    return manifest


def scene_credits(rows):
    """Rows of two stay in the scene; only the 'map-layers' tag keeps a row out (it ships with its layer)."""
    out = []
    for r in rows:
        if len(r) == 2:
            out.append(r)
        elif not (len(r) == 3 and r[2] == "map-layers"):
            raise ValueError(f"출처 줄 모양이 맞지 않다: {r}")
    return out


def build():
    DEST.mkdir(parents=True, exist_ok=True)
    d = District()
    t = Terrain(d)
    tower_glb(DEST / "tower.glb")
    profiles = river_profiles(t.water)
    emit("riverbeds.json.gz", profiles)
    roads = street_data(d, t)
    extended = outer_links(roads)
    emit("edgeways.json.gz", extended)
    streets = street_network(roads, extended, profiles)
    emit("outer-streets.json.gz", streets)
    horizon_assets(DEST, t.water, profiles, streets["paths"], extended)
    tracks = rail_data(d)
    emit("regional-rail.json.gz", regional_tracks(d, tracks))
    exclusions(roads, tracks, t.streets)
    found = road_survey.level_overlaps(roads)
    if old := road_survey.stale(found):
        found = [x for x in found if x not in old]
    if found or old:
        parts = []
        if found:
            more = f"; and {len(found) - 6} more" if len(found) > 6 else ""
            parts.append(
                f"{len(found)} {'place' if len(found) == 1 else 'places'} where carriageways meet at one level: "
                + "; ".join(found[:6])
                + more
            )
        if old:
            parts.append(
                f"{len(old)} stale {'allowance' if len(old) == 1 else 'allowances'}: "
                + "; ".join(old)
            )
        raise ValueError(". ".join(parts))
    allowed = len(road_survey.LEVEL_ALLOWED) + len(road_survey.STEP_ALLOWED)
    print(f"level check: 0 places, {allowed} allowed")
    t.settle(roads)
    checks = verify(d, t)
    terrain = terrain_glb(t, DEST / "overview.glb")
    triangles = len(terrain[1])
    stops.attach(roads, t)
    bldgs, shapes = building_data(d, t, roads)
    walks = courtwalks.links(roads, shapes)
    trees, fields, lots = landscape(d, t, roads, shapes, DEST, walks)
    bays, freight = parking(lots, roads, t, shapes)
    roof = {**rectangles([d.areas[toll.SURVEY["roof"]]])[0], "kind": "toll"}
    emit(
        "city.json.gz",
        {
            "buildings": bldgs,
            "yangsanLine": guideway(d, t),
            "creek": ribbon(creek_outline(d)),
            "roads": roads,
            "inlineLoop": np.asarray(
                INLINE_CORE.buffer(14.5, quad_segs=19).exterior.coords
            )
            .round(2)
            .tolist(),
            "toll": toll.site(roof, roads),
            "overhead": [
                [round(x, 2), round(float(t.height(x, z)), 2), round(z, 2)]
                for node in d.ways[310281737].refs
                for x, z in [d.nodes[node]]
                if max(abs(x), abs(z)) < 1000
            ],
            "sports": rectangles(fields),
            "parking": rectangles(lots),
            "bays": bays,
            "parkPaving": public_parks.paving() + toll.paving(),
            "courts": [
                [k, round(p.centroid.x, 2), round(p.centroid.y, 2), a]
                for p, k, a in quarters.furniture()
            ],
            "yard": freight,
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
    (DEST / "ridge.bin.gz").write_bytes(
        gzip.compress(
            np.rint((t.dsm[::2, ::2] - ORIGIN_Y) * 10).astype("<i2").tobytes(), mtime=0
        )
    )
    network = build_network(d, roads, tracks, t.height)
    extend_traffic(network, extended)
    for lane in network["paths"]:
        if lane["id"] in ("toll-in", "toll-out"):
            lane["plaza"] = toll.gate(roof, roads)
    emit("mobility.json", network)
    # Static viaduct and pier clearances survive a missing traffic payload.
    emit(
        "alignment.json.gz",
        [
            {k: p[k] for k in ("mode", "points", "width") if k in p}
            for p in network["paths"]
            if p["mode"] in ("rail", "walk", "cycle")
        ],
    )
    presets = [
        ("all", "전경", [0, 0, 0], 225, 37, 0),
        ("tower", "양산타워", [tower_site.X, 116, tower_site.Z], 245, 14, 160),
        ("river", "물길", [-231, 0, -48], 205, 50, 830),
        ("station", "남양산역", [-437, RAIL, 120], 120, 24, 480),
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
            "anchors": {
                **checks["anchors"],
                # Centre of the western pane, 0.6 degrees south of due west.
                # One step on the compass advances six of the 48 window bays.
                "deck": [
                    round(tower_site.X - 12.089, 3),
                    120,
                    round(tower_site.Z + 0.127, 3),
                ],
            },
        },
    )
    emit(
        "credits.json",
        scene_credits(json.loads(Path("data/credits.json").read_text())),
    )
    emit(
        "boundaries.json",
        boundary_layer(json.loads(Path("data/snapshot/boundaries.json").read_text())),
    )
    stats = {
        "groundTriangles": triangles,
        "buildings": len(bldgs),
        "heightSource": dict(Counter(b["method"] for b in bldgs)),
        "source": dict(Counter(b["source"] for b in bldgs)),
        "trees": len(trees),
        "streetSections": len(roads),
        "busStops": sum(len(r.get("platforms", [])) for r in roads),
        "railLines": len(tracks),
        "paths": dict(Counter(p["mode"] for p in network["paths"])),
        "junctions": len(network["junctions"]),
    }
    print(stats)
    tiles = detail_tiles(t, bldgs, walks, terrain)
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
            "tiles": tiles,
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
