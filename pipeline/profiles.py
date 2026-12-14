"""Model sections for mapped carriageways, ramps and riverside paths.

Dimensions are illustrative. Buffers are not surveyed clearance limits. Preserve the
topological junctions from the source even where paired centre lines are too close
to fit separate decks. All chainages are horizontal and measured in metres.
"""

import itertools
import json

import numpy as np
import shapely as sh
from scipy import ndimage as nd

from . import station
from .ledger import SCHEDULES

EAST = (
    305952968,
    305952988,
    305952974,
    305952991,
    305952980,
    275739734,
    1177509825,
    1177509854,
    1177509831,
)
WEST = (
    1177509830,
    1177509855,
    1177509853,
    275739730,
    275739729,
    305952973,
    305952970,
    305952977,
    305952967,
)
NORTH = (1500204260, 170417855, 661085830, 892218811, 473814347)
SOUTH = (1500221269, 1500221268, 1500221267, 1500221266, 1500204257)
RAMPS = (
    37377941,
    37377948,
    37377943,
    468186414,
    37377942,
    468186412,
    892218808,
    892218809,
    229395187,
    468186413,
    468186415,
    957203199,
)
CHEONGUN = (659444609, 659444610, 800631678, 488866617, 170417862, 275735653)
RIVER = (170472136, 170472156, 279969682)
SAPRYANG = (130211348, 170472153, 170472141)
# The two red ribbons follow the floodplain on opposite banks of Dabangcheon.
# The first continues south under the Yangsancheon footbridge. Its source
# tag is footway. Preserve the source IDs and original map for provenance.
BIKE_ROUTES = {
    "east": ((490344069,), "양산천 자전거길", 4.35),
    "creek": ((892174898, 1446179072), "다방천 자전거길", 3.92),
    "west": ((573971765,), "남양산역 둑길", 4.56),
    "south": ((1381404494,), "양산천 자전거길", 4.18),
}
CYCLEWAYS = tuple(i for ids, _, _ in BIKE_ROUTES.values() for i in ids)
WALKS = (
    892174895,
    892174888,
    892174890,
    892174891,
    892174892,
    892174893,
    892174889,
    490344074,
    892182613,
    892182612,
    573971774,
    1381404488,
    1381404489,
    1381404487,
    1381404493,
)
RIVERSIDE = WALKS + CYCLEWAYS
GEUMO_SITE = json.loads((SCHEDULES / "geumo-road.json").read_text())
YANGJU_SITE = json.loads((SCHEDULES / "yangju-road.json").read_text())
WOLRI_SITE = json.loads((SCHEDULES / "wolri-street.json").read_text())
GOK = json.loads((SCHEDULES / "seoksan-circle.json").read_text())
BEOMGU3_SITE = json.loads((SCHEDULES / "beomgu3-road.json").read_text())
BEOMGU_SITE = json.loads((SCHEDULES / "beomgu-road.json").read_text())
GEUMO16_SITE = json.loads((SCHEDULES / "geumo16-road.json").read_text())
SINJU_SITE = json.loads((SCHEDULES / "sinju-road.json").read_text())
SAP_SITE = json.loads((SCHEDULES / "sapnyang-road.json").read_text())
BEOMEO_FIELDS = json.loads((SCHEDULES / "beomeo-fields.json").read_text())
TERMINAL = json.loads((SCHEDULES / "terminal.json").read_text())
YANGJU = (YANGJU_SITE["west"], YANGJU_SITE["way"])
GEUMO = GEUMO_SITE["way"]
OTHER = (
    *YANGJU,
    SINJU_SITE["way"],
    461217749,
    461217748,
    468198769,
    255562454,
    255562453,
    914949136,
    GOK["south"],
    *GOK["down"],
    *GOK["up"],
    GOK["way"],
    GOK["slip"],
    664947823,
    GEUMO,
    130211214,
    659444612,
    229543651,
    672601505,
    170417861,
    170417863,
    305952962,
    473814346,
    1500221270,
    800631677,
)
DRIVEN = set(EAST + WEST + NORTH + SOUTH + RAMPS + CHEONGUN + RIVER + SAPRYANG + OTHER)


def dim(i, width, n):
    if i in EAST + WEST:
        return 10.8, 3
    if i in NORTH + SOUTH:
        return 10.45, 3
    if i in RAMPS:
        return (6.95, 1) if i in (957203199, 468186414, 37377941) else (5.65, 1)
    if i == SINJU_SITE["way"]:
        # Two moving lanes and a kerb lane in each direction on Sinju-ro.
        return SINJU_SITE["width"], 6
    if i == SAP_SITE["way"]:
        return SAP_SITE["width"], 6
    if i == 130211348:
        return 18.7, 6
    if i in (255562454, 255562453, 914949136):
        return 12.3, 4
    if i in (461217749, 461217748, 468198769):
        return 13.4, 4
    if i in RIVER + SAPRYANG:
        return (10.3 if i in RIVER or i == 170472153 else 9.4), 2
    if i in CHEONGUN:
        return 8.25, 2
    if i == 659444612:
        # Four through lanes plus turn lanes and a painted separator in
        # the commercial section west of the ramps.
        return 22.2, 6
    if i in YANGJU:
        return 11.8, 4
    if i == GEUMO:
        return 13.2, 4
    if i in (1181783505, 1181783506, 661315099):
        return 7.68, 2
    if i == GOK["way"]:
        return GOK["width"], 2
    if i in (229543651, 672601505):
        return 12.9, 4
    if i in (1500221270, 473814346, 305952962):
        return 12.8, 4
    if i == 892174895:
        return 2.48, 0
    if i in RIVERSIDE:
        return (4.8 if i == 1381404489 else max(3.2, width)), 0
    return width, n


def chain(xz):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(xz, axis=0), axis=1))]


def normal(xz):
    dif = np.diff(xz, axis=0)
    dif /= np.maximum(0.0001, np.linalg.norm(dif, axis=1))[:, None]
    dia = np.vstack([dif[0], dif[1:] + dif[:-1], dif[-1]])
    return (
        dia[:, ::-1]
        * [-1, 1]
        / np.maximum(0.0001, np.linalg.norm(dia, axis=1))[:, None]
    )


def carriageways(roads):
    # Half of the missing width goes on each side of the existing median.
    for left, right, width in [
        (EAST, WEST, 11.15),
        (NORTH, SOUTH, 10.8),
        ((659444609,), (659444610,), 8.6),
    ]:
        a, b = [
            np.vstack(
                [roads[i]["points"][:-1] for i in ids]
                + [[roads[ids[-1]]["points"][-1]]]
            )
            for ids in (left, right)
        ]
        for pts, opp, ids in [(a, b, left), (b, a, right)]:
            q = pts[:, [0, 2]]
            dist = sh.distance(sh.points(q), sh.LineString(opp[:, [0, 2]]))
            lateral = np.clip((width - dist) / 2, 0, width / 2)
            q += normal(q) * nd.gaussian_filter1d(lateral, 1, mode="nearest")[:, None]
            k = 0
            for i in ids:
                n = len(roads[i]["points"])
                points = np.array(roads[i]["points"])
                points[:, [0, 2]] = q[k : k + n]
                roads[i]["points"] = points.tolist()
                k += n - 1


def profile_links(roads, t):
    carriageways(roads)
    station.align_approach(roads)
    for i in DRIVEN.union(RIVERSIDE, {659818714, 1177509835}):
        r = roads[i]
        p = np.array(r["points"])
        x, y, z = p.T
        q = p[:, [0, 2]]
        s = chain(q)
        width = r["width"]
        # Use centre height for the whole driving lane. Avoid a transverse step
        # at a join caused by two separate height samples in the same section.
        edges = normal(q) * width * 0.48
        clearance = np.maximum.reduce(
            [t.height(*(q + edges * f).T) for f in [-1, 0, 1]]
        )
        if i in NORTH + SOUTH:
            y[:] = np.maximum(
                np.interp(
                    z,
                    [-165, -54, 80, 165, 255, 344, 427, 466, 604, 683, 778, 890],
                    [4.3, 4.65, 4.0, 3.95, 4.4, 7.6, 9.65, 9.65, 1.64, 1.1, 0.2, -1.35],
                ),
                clearance + 0.2,
            )
            r["raised"] = True
        if i in (1500221270, 473814346):
            y[:] = np.interp(
                z, [-311, -275, -235, -219, -160], [2.18, 4.45, 3.82, 3.4, 4.3]
            )
        if i in (892218811, 1500221268):
            y[:] = 9.65
        if i in (659444609, 659444610):
            y[:] = np.interp(
                x,
                [-656, -430, -350, -220, -104, -65, 112],
                [-1.26, 6.12, 6.8, 7.16, 7.22, 6.15, -1.24],
            )
        if i == 170472153:
            y[:] = np.interp(
                x,
                [-478, -344, -292, -110, -20, 24, 182],
                [0.82, 6.4, 7.0, 8.6, 9.6, 8.27, -0.21],
            )
        if i in (170472156, 659818714):
            y[:] = np.interp(
                z, [-70, 0, 55, 91, 158], [-0.62, 2.62, 4.44, 4.14, -0.65]
            ) + (0.1 if i == 659818714 else 0)
        if i == 1381404489:
            y[:] = np.interp(
                s,
                [0, 14, 28, 77, 119, 157, s[-1]],
                [-1.25, -0.107, 0.42, 0.67, 0.64, -0.13, -1.19],
            )
        if i == 892174891:
            y[:] = np.linspace(-4.3, -3.9, len(p))
        if i == 37377941:
            y[:] = np.interp(
                s,
                [0, 94, 146, 294, 450, 620, 805, 944],
                [10.06, 9.43, 6.9, 0.91, 0.93, 0.58, 0.49, 0.3],
            )
        if i == 468186414:
            y[:] = np.interp(
                s,
                [0, 139, 357, 445, 553, 665, 719, 772],
                [0.28, 0.48, 0.64, 1.13, 2.96, 7.92, 9, 9],
            )
        if i == 37377948:
            y[:] = np.interp(s, [0, 49, 190, 303, 376], [9.14, 8.96, 2.73, 0.7, 0.49])
        if i == 37377943:
            y[:] = np.interp(
                s, [0, 46, 102, 232, 304, 392], [0.48, 0.56, 0.9, 6.17, 8.94, 9.13]
            )
        if i == 37377942:
            y[:] = np.interp(
                s,
                [0, 19, 100, 220, 356, 475, 583],
                [8.13, 7.74, 4.74, 3.55, 2.98, 1.05, 0.3],
            )
        if i == 468186412:
            y[:] = np.interp(s, [0, 95, 312, 440, 520], [1.03, 2.93, 3.69, 4.75, 3.95])
        if i == 892218808:
            y[:] = np.interp(s, [0, 109, 193, 287, 324], [1.03, 2, 1.81, 0.85, 0.66])
        if i == 892218809:
            y[:] = np.interp(s, [0, 106, 206], [4.0, 3.41, 3.23])
        if i == 229395187:
            y[:] = np.interp(s, [0, 83, 173, 230], [3.23, 2.98, 1.88, 1.05])
        if i == 957203199:
            y[:] = np.interp(s, [0, s[-1]], [0.3, 1.03])
        if i in (468186413, 468186415, 661085835):
            y[:] = 0.3
        pad = 0.135 if i in RIVERSIDE else 0.18
        if i in RIVERSIDE:
            # Preserve a walkable surface across the whole path section,
            # even at tight bends and steep terrain grid transitions.
            cross = [t.height(*(q + edges * f).T) for f in [-1, -0.55, 0, 0.55, 1]]
            clearance = np.maximum.reduce(cross)
            for f in [0.25, 0.5, 0.75]:
                qmid = q[:-1] * (1 - f) + q[1:] * f
                emid = edges[:-1] * (1 - f) + edges[1:] * f
                mid = np.maximum.reduce(
                    [t.height(*(qmid + emid * k).T) for k in [-0.7, 0, 0.7]]
                )
                gap = np.maximum(0, mid - clearance[:-1] * (1 - f) - clearance[1:] * f)
                clearance[:-1] += gap
                clearance[1:] += gap
        y[:] = np.maximum(y, clearance + pad)
        if len(y) > 6:
            # Local upper envelope reduces sudden changes from raster cell edges.
            y[:] = np.maximum(
                nd.gaussian_filter1d(y, 1.3, mode="nearest"), clearance + pad
            )
        if i in CYCLEWAYS:
            # Hold the slope below 7% on the approaches. The lower bench
            # at the confluence is narrower than one DEM sample.
            for k in (1, -1):
                a = y[::k]
                grade = np.r_[0, np.cumsum(np.diff(s)[::k] * 0.068)]
                a[:] = np.maximum.accumulate(a + grade) - grade
        r["points"] = p.round(3).tolist()

    # Match the narrow footbridge to the shoulders of the two red paths.
    # The terrain between those shoulders is the stream bed, not the deck.
    south = np.array(roads[490344069]["points"])
    surface = south[
        np.argmin(np.linalg.norm(south[:, [0, 2]] - [-142.98, 38.52], axis=1)), 1
    ]
    join = max(roads[i]["points"][0][1] for i in (892174888, 892174898, 892174897))
    for i in (892174888, 892174898, 892174897, 892174899):
        p = np.array(roads[i]["points"])
        delta = (surface if i == 892174899 else join) - p[0, 1]
        p[:, 1] += delta * np.clip(1 - chain(p[:, [0, 2]]) / 12, 0, 1)
        if i == 892174888:
            p[1, 1] = join
        roads[i]["points"] = p.round(3).tolist()
    deck = np.array(roads[892174895]["points"])
    length = chain(deck[:, [0, 2]])
    # Ease down onto a level landing at the turn onto the lower path.
    ramp = np.clip((length - 2) / (length[-1] - 6.5), 0, 1)
    deck[:, 1] = surface + (join - surface) * (ramp * ramp * (3 - 2 * ramp))
    roads[892174895]["points"] = deck.round(3).tolist()
    # The short footbridge over Dabangcheon spans a separate lower
    # riverside walk. Grade its two approaches on the dry bank.
    bridge = np.array(roads[490344068]["points"])
    s = chain(bridge[:, [0, 2]])
    bridge[:, 1] = np.interp(s, [0, 12, 25, 58, s[-1]], [0.79, 1.44, 1.66, 1.25, -0.66])
    roads[490344068]["points"] = bridge.round(3).tolist()
    for k in (490344077, 490344079, 490344070, 490344076):
        p = np.array(roads[k]["points"])
        for end in [bridge[0], bridge[-1]]:
            r = np.linalg.norm((p - end)[:, [0, 2]], axis=1)
            p[:, 1] += (end[1] - p[:, 1]) * np.clip(1 - r / 19, 0, 1)
        roads[k]["points"] = p.round(3).tolist()
    # Split OSM ways and at-grade joins share one elevation, with a short
    # approach on both sides. Divided streets end at a single two-way section.
    for ids in [
        EAST,
        WEST,
        NORTH,
        SOUTH,
        RIVER,
        YANGJU,
        SAPRYANG,
        (170417863, 170417861),
        (468198769, 461217748, 461217749),
        (1500221270, 473814346, 305952962),
        (170417862, 800631678, 659444609),
        (659444610, 488866617, 275735653),
        (37377941, 468186413, 957203199),
        (37377942, 468186415, 468186414),
        (892218809, 229395187),
        (892174898, 1446179072),
        (892174888, 892174890, 892174891, 892174892),
        (1381404487, 1381404489, 1381404488),
    ]:
        for i, j in itertools.pairwise(ids):
            a, b = roads[i]["points"], roads[j]["points"]
            if np.linalg.norm((np.array(a[-1]) - b[0])[[0, 2]]) > 1:
                raise ValueError((i, j))
            a[-1][1] = b[0][1] = max(a[-1][1], b[0][1])
    for i, j, a, b in [
        (659444610, 659444612, 0, 0),
        (659444609, 659444612, -1, 0),
        (473814347, 1500221270, -1, 0),
        (1500221269, 1500221270, 0, 0),
    ]:
        p, q = roads[i]["points"][a], roads[j]["points"][b]
        p[1] = q[1] = max(p[1], q[1])
    # Spread the shared abutment elevation across both approaches. Adjusting
    # just the last vertex left a 0.64 m kink beneath the rear axle of a bus.
    for i, direction in [
        (170472136, -1),
        (1500221270, 1),
        (1500221269, 1),
        (305952962, 1),
    ]:
        p = np.array(roads[i]["points"])[::direction]
        s = chain(p[:, [0, 2]])
        y = p[:, 1]
        ramp = np.interp(s, [0, 30], [y[0], np.interp(30, s, y)])
        y[s <= 30] = np.maximum(y, ramp)[s <= 30]
        roads[i]["points"] = p[::direction].round(3).tolist()

    for i, j, a in [
        (37377941, 275739729, 0),
        (468186414, 275739729, -1),
        (37377948, 305952974, 0),
        (37377948, 37377941, -1),
        (37377943, 468186414, 0),
        (37377943, 305952980, -1),
        (37377942, 473814347, 0),
        (468186412, 473814347, -1),
        (468186412, 957203199, 0),
        (892218808, 957203199, 0),
        (892218808, 1500221266, -1),
        (915405647, 170417855, -1),
        (892218809, 1500221269, 0),
        (229395187, 37377942, -1),
    ]:
        # Blend planar offset and gradient near a fork to keep a continuous deck.
        p = np.array(roads[i]["points"])[:: 1 if a == 0 else -1]
        q = np.array(roads[j]["points"])
        path = sh.LineString(q[:, [0, 2]])
        distances = sh.line_locate_point(path, sh.points(p[:, [0, 2]]))
        dest = np.stack(
            [np.interp(distances, chain(q[:, [0, 2]]), c) for c in q.T], axis=1
        )
        s = chain(p[:, [0, 2]])
        p[:, [0, 2]] += np.clip(1 - s / 21, 0, 1)[:, None] * (
            dest[0, [0, 2]] - p[0, [0, 2]]
        )
        factor = np.clip(
            (9.6 - sh.distance(sh.points(p[:, [0, 2]]), path)) / 3.4, 0, 1
        ) * np.clip((135 - s) / 15, 0, 1)
        p[:, 1] += factor * (dest[:, 1] - p[:, 1])
        roads[i]["points"] = p[:: 1 if a == 0 else -1].round(3).tolist()

    # Align both marked crossings at the Sapyang-ro crossroads and the two
    # arms meeting Cheongun-ro. Do not apply a planar snap to grade separations.
    for ids, center in [
        ([YANGJU[0], 170472136], (-80.99, -623.67)),
        ([YANGJU[1], 130211214], (398.38, -573.11)),
        ([YANGJU[1], 170472141], (688.86, -891.83)),
        ([664947823, 170472141], (979.96, -860.03)),
        ([672601505, 461217749], tuple(roads[672601505]["points"][-1][::2])),
        ([672601505, 130211348], (-967.76, -367.97)),
        ([672601505, 659444612], (-714.71, -97.83)),
        ([SINJU_SITE["way"], 130211348], (-670.87, -648.69)),
        ([GEUMO, 279969682], (-220.4, 602.43)),
        ([1500221266, 170417855, 1181783505], (490.58, 825.18)),
        ([130211214, 170472141], (435, -920)),
        (
            [130211214, 800631677, 800631678, 170417862, 488866617, 275735653],
            (374, -319),
        ),
    ]:
        group = [np.array(roads[i]["points"]) for i in ids]
        level = max(
            p[np.linalg.norm(p[:, [0, 2]] - center, axis=1) < 29, 1].max()
            for p in group
        )
        for i, p in zip(ids, group, strict=True):
            p[:, 1] += (level - p[:, 1]) * np.clip(
                (56 - np.linalg.norm(p[:, [0, 2]] - center, axis=1)) / 24, 0, 1
            )
            roads[i]["points"] = p.round(3).tolist()

    # Keep the short approaches and the circulating carriageway on a
    # common plane. Transition from the higher northbound mainline.
    for i in (*GOK["down"], *GOK["up"], GOK["way"], GOK["slip"], GOK["south"]):
        p = np.array(roads[i]["points"])
        f = np.clip(np.minimum((p[:, 2] - 834) / 33, (941 - p[:, 2]) / 27), 0, 1)
        if i == GOK["way"]:
            p[:, 1] = GOK["center"][1]
        elif i == GOK["down"][0]:
            # Carry the short crossing level beyond the edge of the
            # northbound carriageway before descending into the circle.
            p[:, 1] = np.interp(p[:, 2], [844, 864], [p[0, 1], GOK["center"][1]])
        else:
            p[:, 1] += (GOK["center"][1] - p[:, 1]) * f
        roads[i]["points"] = p.round(3).tolist()

    # The mapped footway on the Gangbyeon-ro cantilever wandered between
    # 4.2 and 7.1 m from the road centre. Maintain a separate clear width on
    # the outside of the 10.30 m deck and carry both access paths up to it.
    span = np.array(roads[170472156]["points"])
    walk = span.copy()
    walk[:, [0, 2]] += normal(span[:, [0, 2]]) * 6.235
    walk[:, 1] += 0.12
    roads[659818714]["points"] = walk.round(3).tolist()
    for i, end in [(659818712, walk[0]), (659818715, walk[-1])]:
        a = np.array(roads[i]["points"])
        s = chain(a[:, [0, 2]])
        a += (end - a[0]) * np.clip(1 - s / 32, 0, 1)[:, None]
        roads[i]["points"] = a.round(3).tolist()

    # Blending towards the intersection must not pull a road under
    # an uphill bank at the outer end of a transition.
    rd = roads[130211214]
    p = np.array(rd["points"])
    q = p[:, [0, 2]]
    edge = normal(q) * rd["width"] * 0.49
    top = np.maximum.reduce([t.height(*(q + edge * f).T) for f in (-1, 0, 1)])
    y = np.maximum(p[:, 1], top + 0.18)
    p[:, 1] = np.maximum(y, nd.gaussian_filter1d(y, 1.24, mode="nearest"))
    rd["points"] = p.round(3).tolist()


def exclusions(roads, tracks):
    """Mark bridge edges open at slip lanes and omit piers over other corridors."""
    paths = [np.array(r["points"]) for r in roads] + [
        np.array(t["points"]) for t in tracks
    ]
    lines = np.array([sh.LineString(p[:, [0, 2]]) for p in paths])
    widths = np.array([r["width"] for r in roads] + [7.8] * len(tracks))
    motor = np.array(
        [r["lanes"] > 0 and not r["tunnel"] for r in roads] + [False] * len(tracks)
    )
    tree = sh.STRtree(lines)
    steps = [chain(p[:, [0, 2]]) for p in paths]
    for index, r in enumerate(roads):
        key = r["id"]
        if (
            663391176 <= key <= 663391197
            or key == 663391377
            or 659270455 <= key <= 659270460
            or 660427943 <= key <= 660427947
        ):
            r["course"] = True
        if key not in DRIVEN and not r["raised"] and not r.get("course"):
            continue
        p = paths[index]
        q = p[:, [0, 2]]
        m = (q[1:] + q[:-1]) * 0.5
        sy = (p[:-1, 1] + p[1:, 1]) * 0.5
        side = (normal(q)[1:] + normal(q)[:-1]) * (r["width"] * 0.25 - 0.05)
        flags = np.full(len(m), 15, dtype=int)
        for j in tree.query(
            lines[index], predicate="dwithin", distance=widths[index] / 2 + 10
        ):
            if j == index:
                continue
            g = lines[j]
            if r["raised"]:
                # Clear a headstock and both columns, leaving space for long vehicles.
                centers = sh.points(q[1:])
                hit = np.flatnonzero(
                    sh.dwithin(centers, g, widths[j] / 2 + widths[index] * 0.33 + 2.7)
                )
                if len(hit):
                    y = np.interp(
                        sh.line_locate_point(g, centers[hit]), steps[j], paths[j][:, 1]
                    )
                    flags[hit[y < p[1:, 1][hit] - 1.6]] &= ~4
            if motor[index] and motor[j]:
                for sign, bit in [(-1, 1), (1, 2)]:
                    loc = sh.points(m + sign * side)
                    hit = np.flatnonzero(sh.dwithin(loc, g, widths[j] / 2 + 1.25))
                    if len(hit):
                        y = np.interp(
                            sh.line_locate_point(g, loc[hit]), steps[j], paths[j][:, 1]
                        )
                        flags[hit[abs(y - sy[hit]) < 1.75]] &= ~bit
        # The two Yangsan-daero ways span the IC ramps a few hundred
        # metres north but are at grade here. Open the median through
        # the left-turn pocket and both edges of the crossing.
        if key == 1500221266:
            flags[(m[:, 1] > 802) & (m[:, 1] < 836)] &= ~1
        if key == 170417855:
            flags[(m[:, 1] > 817) & (m[:, 1] < 851)] &= ~3
        if key in (170417855, 1500221266):
            # A single crosswalk spans both carriageways and the refuge.
            distance = (m - [483.8, 858.7]) @ [0.346, -0.938]
            flags[np.abs(distance) < 6.6] &= ~11
        if key == 461217749:
            u, _ = station.frame(*m.T)
            flags[(u > 63) & (u < 96)] &= ~2
        if key == GEUMO:
            for x, z in GEUMO_SITE["junctions"]:
                flags[np.linalg.norm(m - (x, z), axis=1) < 6.34] &= ~8
        if key in (229543651, 672601505):
            centre = (-829.74, 12.09) if key == 229543651 else (-714.71, -97.83)
            flags[np.linalg.norm(m - centre, axis=1) < 16.41] &= ~8
        for pos, radius in [
            ((435, -920), 23.8),
            ((374, -319), 23.8),
            ((398.38, -573.11), 10.2),
            ((688.86, -891.83), 10.2),
            ((979.96, -860.03), 17.55),
            ((-80.99, -623.67), 11.2),
            ((10.61, 663.92), 11.8),
            ((-967.76, -367.97), 14.03),
            ((-670.84, -648.66), 20.22),
            ((-453.55, 34.87), 12.8),
            ((489.4, 829.28), 21.22),
            ((509.18, 877.76), 18.85),
        ]:
            flags[np.linalg.norm(m - pos, axis=1) < radius] &= ~8
        if (flags != 15).any():
            r["edge"] = flags.tolist()
        if r["id"] in DRIVEN:
            r["drive"] = True
