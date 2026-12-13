"""Select original footprints before inferring usage and height for untagged ones."""

import zlib

import numpy as np
import shapely as sh

from . import tower_site
from .geo import PLANT, REGION, TOWER, Feature, pieces
from .resident import FACILITY
from .streets import WALK, road_line
from .survey import apply_survey, read_survey, surveyed_shape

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


# Using area membership avoids deriving construction type from storey count.
PHOTO_HEIGHTS = {
    FACILITY: (3, 16.02),
    # Low western hall, the two estate service buildings and eastern warehouse.
    659651672: (2, 7.35),
    "56759a92-360f-44df-8503-9c7178532e7a": (2, 7.82),
    "eb4b7abf-3869-48d0-afd3-a8ddfa95b86d": (2, 8.25),
}

ESTATES = {
    229415921: "honors",
    229415927: "royal",
    469351053: "eg",
    469351054: "ubora",
}


def estate_parts(d, g):
    for i, project in ESTATES.items():
        if not d.areas[i].shape.contains(g.centroid):
            continue
        info = {"estate": project}
        if project in ("honors", "royal"):
            # A narrow, elevated top polygon gives each hip roof a level
            # ridge. Retain the folds of the L- and V-shaped wings.
            ridge = g.buffer(-4.45, join_style="mitre")
            if not ridge.is_empty and ridge.geom_type == "Polygon":
                info["ridge"] = np.array(ridge.exterior.coords[:-1]).round(2).tolist()
        return info
    return {}


def seed(key):
    return zlib.crc32(str(key).encode())


def building_data(d, t, roads):
    survey = read_survey()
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
    # A few polygons actually traced the entire site. Use the reviewed plan
    # for clipping, road clearance and tree exclusions as well as the shell.
    # Retain the source mask for Overture fallback to avoid re-introducing
    # a rejected outline through another, less precise data source.
    occupied = sh.union_all([f.shape for f in osm]).buffer(1)
    osm = [
        Feature(w.id, w.tags, surveyed_shape(survey.get(str(w.id)), w.shape), w.refs)
        for w in osm
        if not survey.get(str(w.id), {}).get("omit")
    ]
    additions = [
        Feature(key, {"building": row.get("use", "commercial")}, surveyed_shape(row))
        for key, row in survey.items()
        if row.get("add")
    ]
    if additions:
        occupied = sh.union_all([occupied, *[w.shape.buffer(0.5) for w in additions]])
    osm.sort(key=lambda w: (w.id != PLANT, -w.shape.area))
    seen = sh.STRtree([w.shape for w in osm])
    for w in osm + d.extra + additions:
        if w.id in (TOWER, 164775421, 164775425):
            continue
        if not REGION.intersects(w.shape):
            continue
        tgs = w.tags
        row = survey.get(str(w.id))
        if row and row.get("omit"):
            continue
        add = w in d.extra
        shape = tower_site.footprint() if w.id == PLANT else w.shape
        if row and row.get("add"):
            taken = sh.union_all([*existing, forbidden])
            if shape.intersection(taken).area > max(0.05, shape.area * 0.025):
                raise ValueError(
                    f"Occupied floorplate {w.id} {shape.intersection(taken).area:.1f} m²"
                )
            shape = shape.difference(taken.buffer(0.12, quad_segs=2))
        elif add:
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
            if w.id in PHOTO_HEIGHTS:
                floors, height = PHOTO_HEIGHTS[w.id]
                source = "photo"
            if w.id == 659651672:
                usage = "pumping_station"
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
                    "source": "photo"
                    if row and row.get("add")
                    else "overture"
                    if add
                    else "osm",
                    "method": source,
                    "name": "다인 로얄팰리스 물금3차"
                    if w.id == 955220105
                    else "남부빗물펌프장 추정"
                    if w.id == 659651672
                    else tgs.get("name", ""),
                    "rings": [r.tolist() for r in rings],
                    **(estate_parts(d, outline) if usage == "apartments" else {}),
                }
            )
            if row and row.get("outer") and not REGION.covers(shape):
                # The navigation and vegetation masks stay in the 2 km square.
                # Close the visual shell against the actual far wall in the
                # transition to the coarse valley mesh, not against the cut.
                face = sh.orient_polygons(shape.simplify(0.02))
                if face.geom_type != "Polygon":
                    raise ValueError(f"Ambiguous border building {w.id}")
                buildings[-1]["outer"] = [
                    np.asarray(r.coords[:-1]).round(2).tolist()
                    for r in [face.exterior, *face.interiors]
                ]
            apply_survey(buildings[-1], row, rawground)
            existing.append(g)
    # More recent aerial and deck views show a new dark-roofed wing under
    # the rectangular flue. Keep it separate from map-confirmed footprints.
    # The stacked roof and open steelwork in the west and south views
    # occupy a strip formerly crossed by two service roads. The joint
    # outline is for trees and map selection. Sub-roofs inform the camera.
    stages = [
        (
            28.1,
            [
                (-161.16, 175.96),
                (-157.06, 175.96),
                (-157.06, 169.64),
                (-148, 169.64),
                (-132.28, 152.76),
                (-110.6, 180.02),
                (-139, 205.2),
                (-139, 208),
                (-161.16, 208),
            ],
        ),
        (
            18.5,
            [
                (-161.16, 208),
                (-139, 208),
                (-139, 222.68),
                (-142.12, 226.87),
                (-142.12, 229),
                (-161.16, 229),
            ],
        ),
        (8.65, [(-161.16, 229), (-142.12, 229), (-142.12, 249.6), (-161.16, 249.6)]),
    ]
    parts = [{"h": h, "rings": [ring]} for h, ring in stages]
    extension = sh.orient_polygons(
        sh.union_all([sh.Polygon(ring) for _, ring in stages])
    )
    buildings.append(
        {
            "id": "heating-extension",
            "use": "industrial",
            "levels": 4,
            "h": stages[0][0],
            "parts": parts,
            "base": -1.4,
            "source": "photo",
            "method": "photo",
            "name": "양산 열병합발전소 증설동",
            "rings": [[list(p) for p in extension.exterior.coords[:-1]]],
        }
    )
    existing.append(extension)
    # Two distinct green roofs in the oblique imagery omitted by the
    # original outline. Neither name is an assertion about indoor use.
    for part, name, ring, levels, top in [
        (
            "north",
            "열병합발전소 북쪽 고층부",
            [(-97.09, 129.47), (-78.17, 115.14), (-70.25, 125.7), (-89.17, 139.89)],
            7,
            30.3,
        ),
        (
            "bank",
            "열병합발전소 강변 부속동",
            [(-168.5, 127.9), (-156.3, 118.4), (-149, 127.8), (-161, 137.3)],
            3,
            13.7,
        ),
    ]:
        buildings.append(
            {
                "id": "heating-" + part,
                "name": name,
                "use": "industrial",
                "levels": levels,
                "h": top,
                "base": -1.4,
                "source": "photo",
                "method": "photo",
                "rings": [ring],
            }
        )
        existing.append(sh.Polygon(ring))
    # The western pitches in the original extract predate Yangju Culture
    # and Sports Center. The two halls share a plaza, not the same roof axis.
    for part, cx, cz, w, depth, angle, top in (
        ("gym", -61.9, -212.6, 50.4, 23.8, 0.101, 13.2),
        ("stage", -46.95, -172.75, 41.1, 23.4, -0.521, 7.89),
    ):
        s, c = np.sin(angle), np.cos(angle)
        local = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * (w / 2, depth / 2)
        ring = np.round(local @ [[c, s], [-s, c]] + [cx, cz], 2)
        buildings.append(
            {
                "id": "yangju-" + part,
                "use": "sports_centre",
                "levels": 2 if part == "gym" else 1,
                "h": top,
                "base": -2.22,
                "source": "photo",
                "method": "photo",
                "name": "양주문화체육센터" if part == "gym" else "소공연장",
                "rings": [ring.tolist()],
            }
        )
        existing.append(sh.Polygon(ring))
    # The narrow pad across the planting strip contains a pale, level roof
    # next to an open, two-bank canopy. Only the enclosed volume is a building.
    a = 0.688924
    s, c = np.sin(a), np.cos(a)
    office = np.array(
        [[-17.45, -56.45], [0.2, -56.45], [0.2, -42.05], [-17.45, -42.05]]
    )
    ring = np.round(office @ [[c, s], [-s, c]] + [346.92, 333.19], 2)
    buildings.append(
        {
            "id": "toll-office",
            "name": "남양산 요금소 북동쪽 부속동",
            "use": "public",
            "levels": 2,
            "h": 7.53,
            "base": -1.95,
            "source": "photo",
            "method": "photo",
            "rings": [ring.tolist()],
        }
    )
    existing.append(sh.Polygon(ring))
    return buildings, existing
