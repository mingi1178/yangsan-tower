"""Select original footprints before inferring usage and height for untagged ones."""

import zlib

import numpy as np
import shapely as sh

from .geo import PLANT, REGION, TOWER, pieces
from .streets import WALK, road_line

# Nominal roof levels relative to the tower datum, inferred from oblique
# photographs. The footprint geometries remain the original OSM polygons.
ENERGY_BUILDINGS = {
    659270439: (5, 20.3),
    659270440: (1, 29.6),
    659270441: (1, 29.6),
    659270442: (3, 15.6),
    659270443: (2, 10.8),
    659270497: (2, 8.4),
    659270498: (2, 9.6),
    1448089985: (1, 10.7),
}


def seed(key):
    return zlib.crc32(str(key).encode())


def building_data(d, t, roads):
    buildings = []
    existing = []
    roadspace = sh.union_all(
        [
            road_line(r).buffer(r["width"] * 0.47, quad_segs=2)
            for r in roads
            if r["kind"] not in WALK and not r["tunnel"]
        ]
    )
    station = d.ways[164775421].shape
    forbidden = sh.union_all(
        [roadspace, station, t.water, d.ways[PLANT].shape]
        + [s.intersection(REGION).buffer(5) for s in d.tracks]
    )
    osm = [
        w
        for w in d.areas.values()
        if w.tags.get("building", "no") not in ("no", "roof", "construction")
    ]
    osm.sort(key=lambda w: (w.id != PLANT, -w.shape.area))
    occupied = sh.union_all([f.shape for f in osm]).buffer(1)
    seen = sh.STRtree([w.shape for w in osm])
    for w in osm + d.extra:
        if w.id in (TOWER, 164775421, 164775425):
            continue
        if not REGION.intersects(w.shape):
            continue
        tgs = w.tags
        add = w in d.extra
        shape = w.shape
        if add:
            if shape.area < 35 or occupied.intersection(shape).area > shape.area * 0.08:
                continue
            if forbidden.intersection(shape).area > shape.area * 0.1:
                continue
            shape = shape.difference(occupied).difference(forbidden)
        elif w.id != PLANT:
            other = [
                osm[j].shape
                for j in seen.query(shape)
                if osm[j].id != w.id
                and (osm[j].shape.area > shape.area or osm[j].id == PLANT)
            ]
            if other:
                adj = sh.union_all(other)
                if shape.distance(adj) < 0.085:
                    shape = shape.difference(adj.buffer(0.085, quad_segs=2))
        for g in pieces(shape.intersection(REGION)):
            if g.area < 13 or g.minimum_rotated_rectangle.area < 20:
                continue
            usage = tgs["building"]
            if usage in ("yes", "residential", "house"):
                x, z = g.centroid.coords[0]
                if (
                    (x > 200 and z >= -250 and z < 340)
                    or (x < -500 and z > 800)
                    or g.area > 1300
                ):
                    usage = "industrial"
                elif g.area < 340:
                    usage = "house"
                else:
                    usage = "commercial"
            raw = tgs.get("building:levels", "")
            floors = int(raw) if raw.isnumeric() else 0
            source = "levels" if floors else "estimated"
            if not floors:
                lo, hi = {
                    "apartments": (14, 25),
                    "school": (3, 5),
                    "commercial": (4, 8),
                    "industrial": (1, 2),
                    "warehouse": (1, 1),
                    "public": (2, 4),
                    "kindergarten": (2, 3),
                }.get(usage, (2, 4))
                floors = lo + seed(w.id) % (hi - lo + 1)
            step = {
                "apartments": 2.88,
                "school": 3.7,
                "house": 3.0,
                "industrial": 5.8,
                "warehouse": 7,
            }.get(usage, 3.52)
            height = round(floors * step, 2)
            if w.id == PLANT:
                usage = "plant"
                height = 33
                source = "photo"
                floors = 6
            if w.id in ENERGY_BUILDINGS:
                usage = "industrial"
                source = "photo"
                floors, height = ENERGY_BUILDINGS[w.id]
            outline = sh.orient_polygons(g.simplify(0.02))
            rings = [
                np.asarray(r.coords[:-1]).round(2)
                for r in [outline.exterior, *outline.interiors]
            ]
            rawground = t.height(*rings[0].T)
            ref = 0 if source == "photo" else float(np.median(rawground))
            roof = ref + height
            if roof < rawground.max() + 1:
                roof = rawground.max() + 2
            buildings.append(
                {
                    "id": str(w.id),
                    "use": usage,
                    "levels": floors,
                    "h": round(float(roof), 2),
                    "base": round(min(float(rawground.min()), ref) - 0.85, 2),
                    "source": "overture" if add else "osm",
                    "method": source,
                    "name": tgs.get("name", ""),
                    "rings": [r.tolist() for r in rings],
                }
            )
            existing.append(g)
    return buildings, existing
