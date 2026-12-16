"""Derive drivable and pedestrian ribbons in the same coordinates as the city.
Structure profiles are approximate and identified by OSM way (not screen coordinates).
"""

import numpy as np
import shapely as sh
from scipy import ndimage as nd
from shapely.ops import substring

from . import levees, relief, road_survey, tower_site, walks
from .geo import REGION, pieces
from .profiles import CYCLEWAYS, TERMINAL, dim, profile_links
from .station import rail_level

WIDTHS = {
    "motorway": 11.8,
    "primary": 14.0,
    "secondary": 10.6,
    "tertiary": 8.6,
    "residential": 6.2,
    "unclassified": 5.8,
    "service": 4.2,
    "living_street": 4.8,
    "motorway_link": 6.2,
    "primary_link": 5,
    "secondary_link": 5,
    "tertiary_link": 4.8,
    "pedestrian": 3.6,
    "footway": 2.25,
    "path": 2.05,
    "cycleway": 2.3,
    "steps": 1.65,
}
WALK = {"pedestrian", "footway", "path", "steps", "cycleway"}
ARTERIAL = {"motorway", "primary", "secondary", "tertiary", "motorway_link"}


def dimensions(w):
    return way_dimensions(w.id, w.tags)


def way_dimensions(way_id, t):
    kind = t["highway"]
    n = int(t.get("lanes", "0")) if t.get("lanes", "").isdigit() else 0
    one = (
        t.get("oneway", "") in ("yes", "-1", "1")
        or kind.startswith("motorway")
        or ("oneway" not in t and t.get("junction") == "roundabout")
    )
    width = WIDTHS[kind]
    if kind == "motorway":
        n = 3
    if kind == "primary" and n > 4 and one:
        n = 4
    if kind == "motorway_link" and n == 2:
        width = 8.4
    if kind in ("tertiary", "primary") and n >= 4:
        width = n * 3.15 + 1.0
    if kind == "secondary" and not one:
        width = 13.2
    if way_id == TERMINAL["street"]:
        # Two directions and two lane bands each at the terminal crossing.
        width, n = TERMINAL["streetWidth"], 4
    if way_id == 1381404489:
        width = 4.8
    if way_id in (720393908, 720393909, 720393910):
        width, n = 3.58, 1
    if t.get("footway") == "sidewalk":
        width = 1.95
    if not n:
        n = max(1, round(width / 3.5))
    if kind in WALK:
        n = 0
    one = one or road_survey.ROADS.get(way_id, {}).get("one", False)
    return *dim(way_id, width, n), one


def smoothway(line):
    # Preserve endpoints while rounding the polyline bend on expressway ramps.
    pts = np.asarray(line.coords)
    if len(pts) < 3:
        return line
    first, mid, last = pts[:-2], pts[1:-1], pts[2:]
    dx = first - mid
    dz = last - mid

    def shrink(v):
        return (
            v
            * np.minimum(0.23, 6 / np.maximum(0.001, np.linalg.norm(v, axis=1)))[
                :, None
            ]
        )

    return sh.LineString(
        np.vstack(
            [
                pts[0],
                np.stack([mid + shrink(dx), mid + shrink(dz)], axis=1).reshape(-1, 2),
                pts[-1],
            ]
        )
    )


def profile(w, streets, points, base):
    """Returns design elevation and whether a part of the way is a bridge."""
    street = streets.get(w.id)
    if street:
        level = street.level(points)
        return np.where(np.isfinite(level), level, base), bool(street.decks)
    deck = walks.deck(w.id, points, base, streets)
    if deck is not None:
        return deck, w.id not in walks.GROUNDED
    if w.id == 892174895:
        return np.linspace(base[0], base[-1], len(base)) + 0.35, True
    if w.tags.get("tunnel") == "yes" and w.tags["highway"] in ARTERIAL:
        return np.maximum(-1, base - 2.3), False
    return base, False


def village_alley(i, source, width, lanes):
    """Fit the back lanes to the narrow gaps between roofs on Wolri-gil."""
    pts = list(source.coords)
    if i in (666002785, 666002786, 661315100):
        width, lanes = 4.73, 1
    # The two short dead ends share this corner in the hillside.
    corner = (639.15, 738.63)
    if i == 666002788:
        pts = [
            pts[0],
            (640.27, 749.14),
            (638.93, 744.78),
            corner,
            (642.17, 736.92),
            *pts[5:],
        ]
        width = 3.48
    elif i == 666002791:
        pts = [corner, (646.74, 738.33), (654.27, 737.39), *pts[3:]]
        width = 3.22
    elif i == 661315100:
        pts = [
            *pts[:5],
            (680.19, 790.01),
            (694.81, 775.56),
            (703.61, 772.62),
            (708.14, 770.08),
            (710.29, 766.43),
            (721.28, 748.93),
            *pts[10:],
        ]
    return sh.LineString(pts), width, lanes


def street_data(d, t):
    roads = []
    for w in walks.ways(d.linear):
        kind = w.tags.get("highway")
        if kind not in WIDTHS or not REGION.intersects(w.shape):
            continue
        # This lane climbs to the roof of the intercity terminal.
        # Its sloping surface and parapets are generated with the building.
        if w.id == TERMINAL["ramp"]:
            continue
        width, lanes, one = dimensions(w)
        source = walks.route(w.id, w.shape)
        # A surveyed axis is already smooth; rounding its corners again only adds short steps.
        if kind.startswith("motorway") and w.id not in road_survey.ROADS:
            source = smoothway(source)
        # Five short courtyard paths end at the residential facade. Stop
        # their end caps at the outer landing after fitting the actual plans.
        if w.id in (672628595, 672628596, 672628597):
            source = sh.LineString([source.interpolate(1.42), *source.coords[1:]])
        elif w.id in (672628629, 672628630):
            source = sh.LineString([*source.coords[:-1], source.interpolate(-2.21)])
        if w.id == 663708119:
            # End at the south parking apron, before the angled tee deck.
            source = sh.LineString(list(source.coords)[:-1])
        if w.id == 659444615 and w.id in road_survey.ROADS:
            # Only the first 90 m (the lane beside Megi-ro, where it comes down to Megi-ro's level) are a road;
            # the rest of the mapped line is Megi-ro's west kerb and pavement. The survey ends where the road does.
            end = sh.Point(road_survey.AXES[w.id].coords[-1])
            source = substring(source, 0, source.project(end))
        if w.id in (229543613, 916892470, 229543614):
            # One shared intersection, aligned between the shopfronts at
            # 23-24. A separate correction at each facade produced a sharp
            # bend in the centre stripe directly before the crossroad.
            cross = (-865.04, 275.16)
            if w.id == 229543613:
                source = sh.LineString(
                    [*source.coords[:-2], cross, (-882.00, 290.91), source.coords[-1]]
                )
            elif w.id == 916892470:
                source = sh.LineString([cross, *source.coords[1:]])
            else:
                source = sh.LineString([*source.coords[:-1], cross])
        if w.id == 229543617:
            # Keep the junctions but centre Beomgu 5-gil between the two
            # rows at 23-6 to 23-19. The old line clipped five entrances.
            source = sh.LineString(
                [
                    source.coords[0],
                    (-894.80, 165.10),
                    (-860.45, 201.64),
                    (-836.10, 226.50),
                    source.coords[-1],
                ]
            )
        if w.id == 666002776:
            # The original route goes straight through no. 530. Turn
            # between 530 and 532, retaining both Wolri-gil junctions.
            source = sh.LineString(
                [
                    source.coords[0],
                    (530.83, 741.23),
                    (536.36, 740.01),
                    (553.25, 742.04),
                    (560.63, 742.70),
                    (566.66, 746.40),
                    (569.14, 753.52),
                    (570.69, 763.34),
                    (575.49, 769.14),
                    *source.coords[5:],
                ]
            )
        if w.id in (666002785, 666002786, 666002788, 666002791, 661315100):
            source, width, lanes = village_alley(w.id, source, width, lanes)
        if w.id == 661315101:
            width, lanes = 4.71, 1
        elif w.id in (666003231, 666003232, 666003233, 666003234, 666003235):
            width, lanes = 3.256, 1
        if w.id == 672510332:
            # Follow the walk between the shop at Sinju-ro 35-1 and
            # the two access lanes behind the building.
            source = sh.LineString(
                [
                    *source.coords[:-5],
                    (-705.87, -803.56),
                    (-704.64, -805.49),
                    (-681.1, -827.71),
                ]
            )
        if w.id == 672510333:
            # The original diagonal cuts through the northwest corner of
            # the post office. Retain both pedestrian crossing junctions.
            source = sh.LineString(
                [
                    *source.coords[:-2],
                    (-750.62, -760.49),
                    (-738.58, -772.06),
                    (-729.21, -780.06),
                    source.coords[-1],
                ]
            )
        if w.id == 490344065:
            # Bend around LH7's eastern spiral ramp. Retain both junctions
            # and the same service-road connection at the inner parking row.
            source = sh.LineString(
                [
                    *source.coords[:4],
                    (737.26, -449.04),
                    (733.38, -444.48),
                    (733.16, -442.93),
                    (735.37, -439.32),
                    (734.56, -435.16),
                    *source.coords[7:],
                ]
            )
        if w.id == 1011373826:
            # The straight link runs through the lift at Exit 1 of Namyangsan.
            # Pass between the lift and the building beside it.
            source = sh.LineString(
                [
                    source.coords[0],
                    (-470.71, 120.81),
                    (-473.08, 121.25),
                    (-476.56, 120.87),
                    (-478.64, 118.74),
                    source.coords[-1],
                ]
            )
        if w.id == 490342930:
            # End midway between the two rows of exercise machines.
            source = sh.LineString([*source.coords[:-1], (597.35, -600.76)])
        if w.id == tower_site.ROAD:
            source = tower_site.approach(source.coords[0])
            width, lanes = tower_site.LANE["width"], 1
        # Survey line 659270445 cuts through the tall roof of the
        # 2023 extension. Rejoin the short surviving access at the bend.
        if w.id == 659270445:
            continue
        if w.id == 659270444:
            source = sh.LineString([source.coords[0], (-128, 241), (-137, 254)])
        if w.id == 471335252:
            # Reconstruct the service perimeter where the historic alignment
            # cuts through the newer wing. No simulation lane is assigned.
            source = sh.LineString(
                [
                    *source.coords[:8],
                    (-111, 137),
                    (-133, 143),
                    (-162, 161),
                    (-170, 175),
                    (-170, 219),
                    (-169, 248),
                    (-164, 257),
                    (-149, 259),
                    (-137, 254),
                    (-121, 238),
                    source.coords[-1],
                ]
            )
        for line in pieces(source.intersection(REGION), "LineString"):
            if line.length < 0.75:
                continue
            if w.tags.get("oneway") == "-1":
                line = line.reverse()
            points = np.asarray(line.segmentize(5 if kind in ARTERIAL else 4).coords)
            street = t.streets.get(w.id)
            if street:
                points = street.abutments(line, points)
            surface = None
            if w.id in walks.SURFACES:
                points, surface = walks.paving(w.id, source, points)
            x, z = points.T
            base = t.height(x, z) + (0.11 if kind in WALK else 0.15)
            y, raised = profile(w, t.streets, points, base)
            tunnel = w.tags.get("tunnel") == "yes" and kind not in WALK
            if not raised and not tunnel:
                # Keep water crossings above the surface even when the source lacks a bridge tag.
                water = levees.water_level(x, z)
                over = base - water < 0.65
                if over.any() and line.intersects(t.water):
                    near = sh.distance(t.water, sh.points(x, z)) < 8
                    floor = np.where(near, water + 1.85, -np.inf)
                    y = np.maximum(base, floor)
                    raised = True
                # Streets surveyed from end to end are smooth already.
                known = street and np.isfinite(street.level(points)).all()
                if kind not in WALK and len(base) > 2 and not known:
                    y = np.maximum(nd.gaussian_filter1d(y, 1.4, mode="nearest"), y)
            measured = (
                road_survey.record(w.id, points) if w.id in road_survey.ROADS else {}
            )
            roads.append(
                {
                    "id": w.id,
                    "kind": "cycleway" if w.id in CYCLEWAYS else kind,
                    "width": width,
                    "lanes": lanes,
                    "one": one,
                    "raised": raised,
                    "tunnel": tunnel,
                    "name": w.tags.get("name", ""),
                    "points": np.stack([x, y, z], axis=1).round(2).tolist(),
                    **measured,
                }
            )
            if surface:
                roads[-1]["surface"] = surface
            if w.id in walks.OVER:
                roads[-1]["over"] = True
            if w.id in relief.WALLS:
                roads[-1]["walled"] = True
            if walks.on_deck(w.id):
                # Drawn with the bridge that carries it.
                roads[-1]["carried"] = True
    walks.open_railings(roads)
    profile_links({r["id"]: r for r in roads}, t)
    return roads


def road_line(r):
    return sh.LineString(np.asarray(r["points"])[:, [0, 2]])


def half_width(r, s):
    """Half the width between the kerbs at a distance along the road."""
    if "widths" not in r:
        return r["width"] / 2
    line = road_line(r)
    at = sh.line_locate_point(line, sh.points(line.coords))
    return float(np.interp(s, at, r["widths"])) / 2


def footprint(r, grow=0.0, grounded=False, **options):
    """Paved area of a road, `grow` metres wider on both sides.

    With `grounded` only the stretches that no bridge carries.
    """
    if "widths" not in r:
        line = ground_line(r) if grounded else road_line(r)
        return line.buffer(r["width"] * 0.5 + grow, **options)
    q = np.asarray(r["points"])[:, [0, 2]]
    free = np.ones(len(q) - 1, dtype=bool)
    if grounded and r["raised"]:
        free = np.array(r.get("edge", [0] * len(free))) & 16 > 0
    runs = np.split(np.arange(len(free)), np.flatnonzero(np.diff(free)) + 1)
    return sh.union_all(
        [
            road_survey.footprint(
                q[run[0] : run[-1] + 2], r["widths"][run[0] : run[-1] + 2], grow
            )
            for run in runs
            if free[run[0]]
        ]
    )


def ground_line(r):
    """Centre line without the stretches that bridges carry."""
    if not r["raised"]:
        return road_line(r)
    q = np.asarray(r["points"])[:, [0, 2]]
    flags = np.array(r.get("edge", [0] * (len(q) - 1)))
    return sh.line_merge(
        sh.MultiLineString([q[k : k + 2] for k in np.flatnonzero(flags & 16)])
    )


def rail_data(d):
    paths = []
    for i, s in enumerate(d.tracks):
        path = smoothway(s.intersection(REGION))
        pts = np.asarray(path.segmentize(5).coords)
        a = pts[0] - pts[1]
        b = pts[-1] - pts[-2]
        pts = np.vstack(
            [
                pts[0] + a * 180 / np.linalg.norm(a),
                pts,
                pts[-1] + b * 180 / np.linalg.norm(b),
            ]
        )
        x, z = pts.T
        points = np.stack([x, rail_level(z), z], axis=1)
        p = sh.LineString(pts)
        station = p.project(sh.Point(d.nodes[355173817]))
        paths.append(
            {
                "id": "track-" + ("A" if not i else "B"),
                "mode": "rail",
                "points": points.round(3).tolist(),
                "stops": [{"id": "namyangsan", "sM": round(station, 3), "dwellS": 12}],
            }
        )
    return paths
