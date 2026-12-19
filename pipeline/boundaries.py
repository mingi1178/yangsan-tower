"""Scene file for the 행정구역 map layer, built from data/snapshot/boundaries.json.

The thick layer is the 행정동 set. Internal edges are emitted once each so the
runtime draws every shared line a single time. The thin 법정동·리 layer is
carried as empty arrays until an allowed public source is available.
"""

import shapely
from shapely.geometry import Polygon, box
from shapely.ops import polylabel, unary_union

HALF = 1000.0
TILE = 500.0
MIN_LABEL_R = 25.0
EPS = 0.05


def _rings(geom):
    out = []
    for poly in getattr(geom, "geoms", [geom]):
        if poly.is_empty:
            continue
        if poly.geom_type != "Polygon" or list(poly.interiors):
            raise ValueError("구멍이나 다각형이 아닌 조각은 아직 다루지 않는다")
        out.append([[round(x, 1), round(z, 1)] for x, z in poly.exterior.coords])
    return out


def _polygon(rings):
    return unary_union([Polygon(r).buffer(0) for r in rings])


def _labels(area):
    cands = []
    parts = [area]
    for ix in range(-2, 2):
        for iz in range(-2, 2):
            t = area.intersection(
                box(ix * TILE, iz * TILE, (ix + 1) * TILE, (iz + 1) * TILE)
            )
            if not t.is_empty:
                parts.append(t)
    seen = set()
    for g in parts:
        for poly in getattr(g, "geoms", [g]):
            if poly.geom_type != "Polygon" or poly.is_empty:
                continue
            p = polylabel(poly, tolerance=1.0)
            r = poly.exterior.distance(p)
            for h in poly.interiors:
                r = min(r, h.distance(p))
            key = (round(p.x), round(p.y))
            if r >= MIN_LABEL_R and key not in seen:
                seen.add(key)
                cands.append([round(p.x, 1), round(p.y, 1), round(r, 1)])
    cands.sort(key=lambda c: -c[2])
    return cands[:8]


def boundary_layer(snapshot: dict) -> dict:
    board = box(-HALF, -HALF, HALF, HALF)
    areas = []
    for a in snapshot["admin"]:
        g = _polygon(a["rings"]).intersection(board)
        if g.is_empty:
            continue
        areas.append((a, g))
    union = unary_union([g for _, g in areas])
    if abs(union.area - board.area) > 1:
        raise ValueError(f"행정동이 판을 덮지 못한다: {union.area}")
    edges = unary_union([g.boundary for _, g in areas]).difference(
        board.exterior.buffer(EPS)
    )
    merged = shapely.line_merge(edges)
    lines = []
    for ln in getattr(merged, "geoms", [merged]):
        if ln.is_empty or ln.geom_type != "LineString":
            continue
        mid = ln.interpolate(0.5, normalized=True)
        pair = sorted(a["code"] for a, g in areas if g.boundary.distance(mid) < EPS)
        lines.append(
            {
                "between": pair,
                "points": [[round(x, 1), round(z, 1)] for x, z in ln.coords],
            }
        )
    lines.sort(key=lambda l: (l["between"], l["points"][0]))
    admin = [
        {
            "code": a["code"],
            "stats": a["stats"],
            "name": a["name"],
            "area": round(g.area, 1),
            "rings": _rings(g),
            "labels": _labels(g),
        }
        for a, g in areas
    ]
    return {
        "source": snapshot["source"],
        "admin": admin,
        "lines": lines,
        "legal": [],
        "legalLines": [],
    }
