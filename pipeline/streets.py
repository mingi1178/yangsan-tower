"""Derive drivable and pedestrian ribbons in the same coordinates as the city.
Structure profiles are approximate and identified by OSM way (not screen coordinates).
"""

import numpy as np
import shapely as sh
from scipy import ndimage as nd

from . import tower_site
from .geo import REGION, pieces
from .profiles import CYCLEWAYS, TERMINAL, dim, profile_links
from .station import RAIL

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
    if way_id in (170472153, 170472156, 170472136, 279969682):
        width = 11.4
    if way_id == TERMINAL["street"]:
        # Two directions and two lane bands each at the terminal crossing.
        width, n = TERMINAL["streetWidth"], 4
    if way_id == 1381404489:
        width = 4.8
    if way_id in (892174888, 892174893, 490344069, 1381404493):
        width = 3.3
    if way_id in (720393908, 720393909, 720393910):
        width, n = 3.58, 1
    if t.get("footway") == "sidewalk":
        width = 1.95
    if way_id in (659444609, 659444610):
        width = 10.1
    if not n:
        n = max(1, round(width / 3.5))
    if kind in WALK:
        n = 0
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


def profile(w, points, base):
    """Returns design elevation and whether a superstructure is required."""
    x, z = points.T
    kind = w.tags["highway"]
    i = w.id

    def interp(axis, xs, ys):
        return np.interp(axis, xs, ys)

    # The trunk is raised over the water and over traffic in the two loops.
    if kind == "motorway" or i in (
        1177509853,
        1177509855,
        1177509830,
        1177509831,
        1177509835,
    ):
        y = interp(
            x,
            [-920, -630, -500, -145, 110, 350, 490, 620, 720, 910, 1000],
            [-0.3, 4, 7.3, 9.2, 9, 9, 10, 13.6, 14, 14, 14],
        )
        return y, True
    if kind == "motorway_link":
        if i in (37377941, 468186414):
            return interp(
                x, [200, 330, 375, 490], [0.9, 4, 6.2, 10.0]
            ) if i == 37377941 and z.max() < 50 else np.where(
                z < 30,
                interp(x, [200, 330, 375, 490], [0.8, 4.1, 6.6, 10.1]),
                interp(z, [30, 120, 240, 330], [0.8, 0.4, 0.35, -0.1]),
            ), True
        if i == 37377943:
            return interp(x, [239, 318, 369], [0.3, 5.9, 9.1]), True
        if i == 37377948:
            return interp(x, [-113, 10, 120, 228], [9.4, 4.4, 0.8, 0.35]), True
        if i in (1177509838, 1177509839, 1177509840, 1177509841):
            return 14 + 0 * x, True
        if i in (468186412, 37377942, 229395187, 892218808, 892218809):
            return interp(x, [410, 500, 544, 630, 690], [0, 1.2, 2.0, 4.8, 4.9]), True
        return np.full_like(x, 0.06), True
    if i == 170417861:
        return interp(
            x,
            [-811, -720, -613, -555, -452, -362, -277],
            [-1.3, 10.3, 24.2, 26.8, 22.1, 14, 6.4],
        ), True
    if i in (659444609, 659444610):
        return interp(
            x,
            [-656, -430, -340, -250, -174, -100, 110],
            [-1.34, 5.6, 6.3, 6.3, 6, 5.4, -1.32],
        ), True
    if i == 170472153:
        return interp(x, [-477, -320, -188, -63, 182], [0.6, 5.1, 5.6, 3, -0.45]), True
    if i in (170472156, 659818714):
        return interp(z, [-70, 10, 75, 157], [-0.72, 0.65, 0.74, -0.78]) + (
            0.14 if i == 659818714 else 0
        ), True
    if i == 473814346:
        return interp(z, [-313, -275, -235, -219], [2.1, 4.45, 3.8, 3.2]), True
    if i == 1381404489:
        return np.full_like(z, -0.1), True
    if i in (490344068, 892174891, 892174895):
        return np.linspace(base[0], base[-1], len(z)) + 0.35, True
    if i in (170417856, 275735658, 170417864, 1500204258, 664947821):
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
    for w in d.linear.values():
        kind = w.tags.get("highway")
        if kind not in WIDTHS or not REGION.intersects(w.shape):
            continue
        # This lane climbs to the roof of the intercity terminal.
        # Its sloping surface and parapets are generated with the building.
        if w.id == TERMINAL["ramp"]:
            continue
        width, lanes, one = dimensions(w)
        source = smoothway(w.shape) if kind.startswith("motorway") else w.shape
        # Five short courtyard paths end at the residential facade. Stop
        # their end caps at the outer landing after fitting the actual plans.
        if w.id in (672628595, 672628596, 672628597):
            source = sh.LineString([source.interpolate(1.42), *source.coords[1:]])
        elif w.id in (672628629, 672628630):
            source = sh.LineString([*source.coords[:-1], source.interpolate(-2.21)])
        if w.id == 663708119:
            # End at the south parking apron, before the angled tee deck.
            source = sh.LineString(list(source.coords)[:-1])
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
        if w.id == 490344074:
            # The walk passes half a metre west of the mapped line beside the
            # riverside exercise ground. Retain the junctions at both ends and
            # move the start of the path to the creek crossing along.
            source = sh.LineString(
                [
                    source.coords[0],
                    (-200.4, -18.9),
                    (-202.3, -24),
                    (-203.2, -29.5),
                    (-201.7, -48.63),
                    (-197.2, -91.32),
                    *source.coords[5:],
                ]
            )
        if w.id == 892174889:
            source = sh.LineString([(-197.2, -91.32), *source.coords[1:]])
        if w.id == 490342930:
            # End midway between the two rows of exercise machines.
            source = sh.LineString([*source.coords[:-1], (597.35, -600.76)])
        # Short missing approaches at the creek mouth. The aerial shows the
        # crossing ending at two paths along the water, under Gangbyeon-ro.
        # Stop the railing at the edge of the southern cycleway.
        landing = (-161.74, 3.55)
        if w.id == 892174895:
            source = sh.LineString([(-143.87, 36.81), *source.coords, landing])
        elif w.id == 892174888:
            source = sh.LineString([landing, (-181.32, 16.33), *source.coords])
        elif w.id in (892174898, 892174897):
            source = sh.LineString([landing, *source.coords])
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
            x, z = points.T
            base = t.height(x, z) + (0.11 if kind in WALK else 0.15)
            y, raised = profile(w, points, base)
            tunnel = w.tags.get("tunnel") == "yes" and kind not in WALK
            if not raised and not tunnel:
                # Keep water crossings above the surface even when the source lacks a bridge tag.
                if base.min() < -4.7 and line.intersects(t.water):
                    y = np.maximum(base, -3.5)
                    raised = True
                if kind not in WALK and len(base) > 2:
                    y = np.maximum(nd.gaussian_filter1d(y, 1.4, mode="nearest"), y)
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
                }
            )
    profile_links({r["id"]: r for r in roads}, t)
    return roads


def road_line(r):
    return sh.LineString(np.asarray(r["points"])[:, [0, 2]])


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
        # The two OSM viaducts (layer 3) span Sapryang-ro (layer 1)
        # near Z=-968. Reserve space for both superstructures. Model heights.
        y = np.interp(
            z,
            [-1200, -973, -720, -320, 0, 210, 490, 650, 750, 1200],
            [17.5, 17.5, 15.4, 15.8, RAIL, RAIL, 15.4, 14.2, 14.1, 13.2],
        )
        points = np.stack([x, y, z], axis=1)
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
