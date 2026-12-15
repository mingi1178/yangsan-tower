"""Compact the original Overture exterior plans for the perspective view.

The centre, reported height and source flags stay in the seven-field table.
Generalized contours are used both for wall geometry and for ground shading.
"""

import gzip
import json
from pathlib import Path

import mapbox_earcut
import numpy as np
import shapely as sh
from shapely.affinity import rotate

from .geo import REGION, load, pieces
from .ingest import SNAP
from .ledger import SCHEDULES
from .survey import surveyed_shape
from .transit import CUSTOM

# Shared with district.ts. Existing OSM classes take precedence over guesses.
LOW, HIGH, SHOP, SHED, CIVIC = range(5)
USES = {
    "commercial": SHOP,
    "retail": SHOP,
    "warehouse": SHED,
    "industrial": SHED,
    "school": CIVIC,
    "public": CIVIC,
    "hospital": CIVIC,
    "college": CIVIC,
    "university": CIVIC,
    "library": CIVIC,
}


def facade(kind, x, z, w, d, height):
    if height > 30 and kind not in ("industrial", "warehouse"):
        return HIGH
    if kind:
        return USES.get(kind, LOW)
    if w * d > 380 and ((x < -370 and z > 912) or (x > 930 and z < -320)):
        return SHED
    return SHOP if w * d > 840 else LOW


def original_shape(parts):
    components = []
    for rings in parts:
        shell, *holes = [np.asarray(r) * 0.1 for r in rings]
        components.append(sh.Polygon(shell, holes))
    return sh.make_valid(sh.union_all(components))


def trim(plan, precision):
    """Preserve recesses the enclosing rectangle filled in. An inset leaves
    expansion joints at shared walls after rounding the decimetre vertices."""
    shape = plan.simplify(precision)
    if shape.area < plan.area * 0.83 or shape.area > plan.area * 1.14:
        shape = plan.simplify(precision * 0.42)
    shape = shape.buffer(-0.19, join_style="mitre", mitre_limit=1.65)
    return sh.set_precision(shape, 0.1)


def exterior_plans():
    sky = np.frombuffer(
        gzip.decompress((SNAP / "skyline.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 7)
    raw = load("regional-plans.json.gz")
    homes = json.loads((SCHEDULES / "outer-homes.json").read_text())
    matches = {tuple(item["center"]): item for item in homes.values()}
    # Even distant buildings can overlap in silhouette if separate wings of
    # one complex are both expanded to the full oriented bounding rectangle.
    plans, table = [], []
    for record, (kind, parts) in zip(sky, raw, strict=True):
        x, z, w, d, h, a, source = record * [0.25, 0.25, 0.1, 0.1, 0.1, 0.001, 1.0]
        if np.hypot(x - 1035.49, z + 948.99) < 1.5:
            continue  # Explicit station in cityStation.ts
        home = matches.pop((x, z), None)
        if home:
            # Exact placement is also used by the same facade kit as the
            # inner buildings. The simplified shell must not be drawn twice.
            plans.append(sh.set_precision(surveyed_shape(home), 0.1))
            table.append([x, z, w, d, home["height"], a, int(source) + 4 * HIGH + 32])
            continue
        reach = max(abs(x), abs(z))
        shape = original_shape(parts)
        # The little square on the bend is part of the elevated structure.
        if (x, z) == (557.5, -1865.5):
            continue
        if (x, z) in CUSTOM:
            plans.append(trim(shape, 0.25))
            table.append([x, z, w, d, CUSTOM[(x, z)], a, int(source) + 4 * CIVIC + 64])
            continue
        if (x, z) in {(980.25, -2233.25), (551.75, -1856.25)}:
            # Low roadside huts and the eaves set back from the guideway.
            if x > 900:
                x, z, w, d, h = 976.5, -2234.75, 34.6, 3.35, 3.11
            else:
                x, z, w, d, h = 553.25, -1852, 8.95, 6.2, 7.45
            shape = rotate(
                sh.box(x - w * 0.5, z - d * 0.5, x + w * 0.5, z + d * 0.5),
                a,
                origin=(x, z),
                use_radians=True,
            )
        tolerance = 0.46 if reach < 1380 else 1.08 if reach < 2250 else 2.03
        if int(source) & 1 == 0:
            tolerance *= 0.63
        if reach < 1120:
            shape = shape.difference(REGION.buffer(0.16, join_style="mitre"))
        if (x, z) == (1255.25, -632.5):
            # Keep the clearance to the parallel slip road at the fork. The surveyed
            # EAST deck beyond the cut is 16.3 m wide (was 10.8): the north face stands
            # 5.5 m farther south (8.7 m from the deck centre line).
            x, z, w, d, h = 1257, -629.75, 32, 16.0, 12.3
            shape = rotate(
                sh.box(x - w * 0.5, z - d * 0.5, x + w * 0.5, z + d * 0.5),
                a,
                origin=(x, z),
                use_radians=True,
            )
        shape = trim(shape, tolerance)
        use = facade(kind, x, z, w, d, h)
        plans.append(shape)
        table.append([x, z, w, d, h, a, int(source) + 4 * use])

    if matches:
        raise ValueError(f"Missing outer homes: {list(matches)}")
    # campusStation.ts draws this hall across the edge of the detailed square.
    hall = sh.Polygon(
        json.loads((SCHEDULES / "campus-station.json").read_text())["outline"]
    )
    hall = hall.difference(REGION.buffer(0.16, join_style="mitre"))
    west, north, east, south = hall.bounds
    plans.append(trim(hall, 0.25))
    centre = [round((west + east) * 2) / 4, round((north + south) * 2) / 4]
    table.append([*centre, east - west, south - north, 18.4, 0, 4 * CIVIC + 64])
    # Resolve intersections in priority order. On the same source retain the
    # enclosing shell when a smaller outline is fully contained in it.
    index = sh.STRtree(plans)
    order = sorted(
        range(len(plans)), key=lambda i: (-(table[i][-1] & 99), -plans[i].area, i)
    )
    done = set()
    for i in order:
        shape = plans[i]
        for j in sorted(index.query(shape)):
            if j not in done or not shape.intersects(plans[j]):
                continue
            cutter = plans[j].buffer(0.32, join_style="mitre")
            shape = sh.set_precision(shape.difference(cutter), 0.1)
        if shape.area < 0.38 * plans[i].area:
            continue
        plans[i] = shape
        done.add(i)
    return [
        (table[i], p) for i in sorted(done) for p in pieces(plans[i]) if p.area > 18.0
    ]


def encode(plan, x, z):
    # Oriented exterior plus possible holes. Encode coordinates relative to
    # the quarter-metre centre in 5 cm units so adjacent corners stay exact.
    rings = [np.asarray(r.coords[:-1]) for r in sh.get_rings(sh.orient_polygons(plan))]
    ends = np.cumsum(list(map(len, rings)), dtype=np.uint32)
    points = np.concatenate(rings)
    offsets = np.rint((points - (x, z)) * 20).astype(np.int32)
    tris = mapbox_earcut.triangulate_int32(offsets, ends)
    # Four-sided convex plans need no explicit triangles in the download.
    if len(points) == 4 and sh.equals(plan, sh.convex_hull(plan)):
        return [offsets.ravel().tolist()]
    return [offsets.ravel().tolist(), tris.tolist(), ends[:-1].tolist()]


def buildings(dest: Path):
    table, outlines, shapes = [], [], []
    for row, plan in exterior_plans():
        table.append(row)
        outline = encode(plan, *row[:2])
        # An inscribed circle keeps lift rooms and roof equipment on their
        # own wing, including concave buildings with an outdoor courtyard.
        if row[-1] // 4 == HIGH or max(abs(row[0]), abs(row[1])) < 1750:
            disk = sh.maximum_inscribed_circle(plan, tolerance=0.44)
            if disk.length >= 2.53:
                center = np.array(disk.coords[0])
                if len(outline) == 1:
                    outline.extend([[], []])
                outline.append(
                    [
                        *np.rint((center - row[:2]) * 20).astype(int).tolist(),
                        int(disk.length * 10),
                    ]
                )
        outlines.append(outline)
        shapes.append(plan)
    output = np.rint(np.asarray(table) * [4, 4, 10, 10, 10, 1000, 1]).astype("<i2")
    (dest / "skyline.bin.gz").write_bytes(gzip.compress(output.tobytes(), mtime=0))
    (dest / "outlines.json.gz").write_bytes(
        gzip.compress(json.dumps(outlines, separators=(",", ":")).encode(), mtime=0)
    )
    print("Outer plans", len(shapes), sum(len(o[0]) // 2 for o in outlines), "corners")
    return shapes
