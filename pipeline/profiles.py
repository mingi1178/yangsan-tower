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

from . import road_survey, station, walks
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
    if i in road_survey.ROADS:
        return road_survey.nominal(i)
    if i == 275731393:
        # the eastbound way out of the 다방지하차도 carries two lanes (street views); its width stays the generic one
        return width, 2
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
    if i == 170472141:
        # The only way of RIVER and SAPRYANG without a survey.
        return 9.4, 2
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
    if i in walks.WIDTHS:
        return walks.WIDTHS[i], 0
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
    ]:
        if road_survey.ROADS.keys() & {*left, *right}:
            continue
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


def share_levels(roads, ids):
    """Raise paths to one level where their pavings overlap, as at a fork.

    Paths that cross at different heights, such as below a bridge, keep theirs.
    """
    paths = {}
    for i in ids:
        p = np.array(roads[i]["points"])
        runs = roads[i]["surface"]
        first = np.searchsorted([run[0] for run in runs], range(len(p)), side="right")
        wide = [run[3] if len(run) > 3 else roads[i]["width"] for run in runs]
        half = np.array(wide)[np.maximum(first - 1, 0)] / 2
        paths[i] = p, sh.LineString(p[:, [0, 2]]), chain(p[:, [0, 2]]), half
    for i in ids:
        p = paths[i][0].copy()
        spots = sh.points(p[:, [0, 2]])
        for j in ids:
            q, line, s, half = paths[j]
            if i == j or not line.dwithin(paths[i][1], half.max()):
                continue
            at = sh.line_locate_point(line, spots)
            level = np.interp(at, s, q[:, 1])
            paved = sh.distance(line, spots) < np.interp(at, s, half)
            joint = paved & (np.abs(level - p[:, 1]) < 0.5)
            p[joint, 1] = np.maximum(p[joint, 1], level[joint])
        roads[i]["points"] = p.round(3).tolist()


def profile_links(roads, t):
    """Join paths and ramps. Streets already carry their surveyed levels."""
    carriageways(roads)
    station.align_approach(roads)
    for i in dict.fromkeys((*RIVERSIDE, *walks.SURFACES)):
        r = roads[i]
        p = np.array(r["points"])
        y = p[:, 1]
        q = p[:, [0, 2]]
        s = chain(q)
        # The end of a stair or ramp on a bridge keeps the level of the pavement.
        top = walks.LINKS.get(i, (None, 0))[1]
        held = y[top]
        # Preserve a walkable surface across the whole path section,
        # even at tight bends and steep terrain grid transitions.
        edges = normal(q) * r["width"] * 0.48
        clearance = np.maximum.reduce(
            [t.height(*(q + edges * f).T) for f in [-1, -0.55, 0, 0.55, 1]]
        )
        for f in [0.25, 0.5, 0.75]:
            qmid = q[:-1] * (1 - f) + q[1:] * f
            emid = edges[:-1] * (1 - f) + edges[1:] * f
            mid = np.maximum.reduce(
                [t.height(*(qmid + emid * k).T) for k in [-0.7, 0, 0.7]]
            )
            gap = np.maximum(0, mid - clearance[:-1] * (1 - f) - clearance[1:] * f)
            clearance[:-1] += gap
            clearance[1:] += gap
        y[:] = np.maximum(y, clearance + 0.135)
        if len(y) > 6:
            # Local upper envelope reduces sudden changes from raster cell edges.
            y[:] = np.maximum(
                nd.gaussian_filter1d(y, 1.3, mode="nearest"), clearance + 0.135
            )
        if i in walks.LINKS and walks.LINKS[i][0] in road_survey.ROADS:
            y[top] = held
        if i in CYCLEWAYS:
            # No ramp beside the bridges is steeper than 12%.
            for k in (1, -1):
                a = y[::k]
                grade = np.r_[0, np.cumsum(np.diff(s)[::k] * 0.12)]
                a[:] = np.maximum.accumulate(a + grade) - grade
        r["points"] = p.round(3).tolist()

    # Match the narrow footbridge to the shoulders of the two red paths.
    # The terrain between those shoulders is the stream bed, not the deck.
    south = np.array(roads[490344069]["points"])

    def beside(point):
        gap = np.linalg.norm(south[:, [0, 2]] - [point[0], point[2]], axis=1)
        return south[gap.argmin(), 1]

    deck = np.array(roads[892174895]["points"])
    surface = beside(deck[0])
    join = max(roads[i]["points"][0][1] for i in (892174888, 892174898, 892174897))
    for i in (892174888, 892174898, 892174897, 892174899):
        p = np.array(roads[i]["points"])
        delta = (beside(p[0]) if i == 892174899 else join) - p[0, 1]
        p[:, 1] += delta * np.clip(1 - chain(p[:, [0, 2]]) / 12, 0, 1)
        roads[i]["points"] = p.round(3).tolist()
    length = chain(deck[:, [0, 2]])
    # Ease down onto a level landing at the turn onto the lower path.
    ramp = np.clip((length - 2) / (length[-1] - 6.5), 0, 1)
    deck[:, 1] = surface + (join - surface) * (ramp * ramp * (3 - 2 * ramp))
    roads[892174895]["points"] = deck.round(3).tolist()
    # The suspension bridge over Dabangcheon joins the crests of both levees.
    bridge = np.array(roads[490344068]["points"])
    for k in (490344077, 490344079, 490344070, 490344076):
        p = np.array(roads[k]["points"])
        gap = np.linalg.norm((bridge[[0, -1]] - p[0])[:, [0, 2]], axis=1)
        end = bridge[[0, -1][gap.argmin()]]
        away = chain(p[:, [0, 2]])
        p[:, 1] += (end[1] - p[0, 1]) * np.clip(1 - away / 19, 0, 1)
        roads[k]["points"] = p.round(3).tolist()
    # Split OSM ways share one elevation at the join.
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
        check_fork(i, j, float(np.linalg.norm(dest[0, [0, 2]] - p[0, [0, 2]])))
        p[:, [0, 2]] += np.clip(1 - s / 21, 0, 1)[:, None] * (
            dest[0, [0, 2]] - p[0, [0, 2]]
        )
        factor = np.clip(
            (9.6 - sh.distance(sh.points(p[:, [0, 2]]), path)) / 3.4, 0, 1
        ) * np.clip((135 - s) / 15, 0, 1)
        p[:, 1] += factor * (dest[:, 1] - p[:, 1])
        roads[i]["points"] = p[:: 1 if a == 0 else -1].round(3).tolist()

    share_levels(roads, [i for i in walks.SURFACES if i in roads])

    # The mapped footway on the Gangbyeon-ro cantilever is not real: the
    # sidewalks lie inside the surveyed deck, and the road carries it.
    if not walks.on_deck(659818714):
        raise ValueError("659818714 must lie on the surveyed deck of 170472156")
    walk = np.array(roads[659818714]["points"])
    for i, end in [(659818712, walk[0]), (659818715, walk[-1])]:
        a = np.array(roads[i]["points"])
        s = chain(a[:, [0, 2]])
        if i == 659818715:
            # It starts where the deck pavement of 279969682 ends, so only the level joins.
            end = np.array([a[0, 0], end[1], a[0, 2]])
        a += (end - a[0]) * np.clip(1 - s / 32, 0, 1)[:, None]
        roads[i]["points"] = a.round(3).tolist()


# The ramp end of a fork may start this far (plan) from the road it forks from. Today's largest is
# 6.96 m (468186412 to 473814347); the ramp meets in mobility.py are held to 8 m too.
FORK_GAP = 8.0


def check_fork(ramp, parent, gap):
    """Refuse a fork whose ramp starts too far from its parent road to blend over 21 m."""
    if not gap <= FORK_GAP:
        raise ValueError(
            f"fork of {ramp} from {parent}: the ramp starts {gap:.2f} m from the road "
            f"(limit {FORK_GAP} m); the 21 m blend would bend it"
        )


# (parent, child): (child station from which the kerb opens although the child lies lower, largest height step,
# reach in metres beyond the child's footprint within which the parent's kerb opens too, first and last parent
# station (segment start, metres in plan) where the rule works).
# 금오로 meets c037 flush on the street photos; 범구6길 meets c045 flush from its station 109 on (before that c045
# lies inside the carriageway and the real kerb stays on 범구6길's face); 170417861 (the 금오대교 approach) has flush
# hatched gores where c037 and c045 leave it, but its raised island deck starts at its station 46.9 and keeps its
# edge shut (alley job 2a repairs). Pinned by tests/test_profile_hand_rules.py.
FLUSH_JOINS = {
    (170417863, 707963317): (86.0, 1.2, 0.0, 0.0, 1e9),
    (229543627, 229543611): (300.0, 1.8, 2.7, 109.0, 1e9),
    (170417861, 707963317): (0.0, 1.5, 2.7, 0.0, 46.9),
    (170417861, 229543611): (0.0, 1.5, 2.7, 0.0, 46.9),
}


def mouth(r, line):
    """Carriageway that interrupts the kerb of a surveyed road."""
    if "widths" in r:
        return road_survey.footprint(sh.get_coordinates(line), r["widths"], -0.1)
    return line.buffer(r["width"] / 2 + 1.25, cap_style="flat")


def enters(line, half, g, gap):
    """Whether a street runs into a surveyed road, not the road out of it.

    A surveyed road that starts on the street's carriageway, if a little
    past its centre line, branches from it, and the street keeps its lines.
    """
    ends = sh.points(sh.get_coordinates(line)[[0, -1]])
    starts = sh.points(sh.get_coordinates(g)[[0, -1]])
    return sh.dwithin(ends, gap, 1.25).any() or not sh.dwithin(starts, line, half).any()


def minor(index, roads, lines, paths, steps, tree):
    """Stop the lines of a minor street at the kerb of a surveyed road."""
    p = paths[index]
    q = p[:, [0, 2]]
    m = sh.points((q[1:] + q[:-1]) * 0.5)
    sy = (p[:-1, 1] + p[1:, 1]) * 0.5
    flags = np.full(len(q) - 1, 15, dtype=int)
    for j in tree.query(lines[index], predicate="dwithin", distance=30):
        if j == index or j >= len(roads) or "widths" not in roads[j]:
            continue
        g = lines[j]
        gap = mouth(roads[j], g)
        if not enters(lines[index], roads[index]["width"] / 2, g, gap):
            continue
        y = np.interp(sh.line_locate_point(g, m), steps[j], paths[j][:, 1])
        flags[sh.intersects(m, gap) & (abs(y - sy) < 1.75)] &= ~8
    if (flags != 15).any():
        roads[index]["edge"] = flags.tolist()


# Kerbs that exclusions() opens by hand, not at the mouth of a street (a bus stop opens its own in
# stops.py). Key: (way, bit) with bit 1 the left and 2 the right kerb.
HAND_OPENINGS = {
    # left kerb south of z -840: the other carriageway lies beside it, beyond the border
    (664947823, 1): "border",
    # right kerb at u 63 to 96 of the station frame: the station court side
    (461217749, 2): "station court",
}
# An open kerb is backed by a street that runs within this distance of it, or by a bus stop this
# far along the way (stops.py opens 19.2 m on a bay and 12.7 m on a deck).
MOUTH_NEAR, STOP_REACH = 4.0, 19.3


def unbacked_openings(roads):
    """Open kerb segments that no street mouth, bus stop or hand opening explains, from the scene roads.

    Returns {(way, bit): [segment, ...]} with bit 1 for the left and 2 for the right kerb. A
    segment counts as backed when a motor road passes within MOUTH_NEAR of the kerb point beside it,
    or when a bus stop of the way on that side lies within STOP_REACH. The HAND_OPENINGS are not
    backed by either, so they are returned here like any other and a test lists them.
    """
    lines = [sh.LineString(np.array(r["points"])[:, [0, 2]]) for r in roads]
    motor = [r["lanes"] > 0 and not r["tunnel"] for r in roads]
    tree = sh.STRtree(lines)
    found = {}
    for index, r in enumerate(roads):
        if "edge" not in r or not motor[index]:
            continue
        flags = np.array(r["edge"])
        q = np.array(r["points"])[:, [0, 2]]
        m = (q[1:] + q[:-1]) * 0.5
        half = r["width"] / 2
        if "widths" in r:
            half = np.convolve(r["widths"], [0.25, 0.25], "valid")[:, None]
        side = (normal(q)[1:] + normal(q)[:-1]) * (half / 2 - 0.05)
        along = chain(q)
        along = (along[1:] + along[:-1]) * 0.5
        near = [
            j
            for j in tree.query(lines[index], predicate="dwithin", distance=40)
            if j != index and motor[j]
        ]
        for sign, bit in [(-1, 1), (1, 2)]:
            opened = np.flatnonzero(flags & bit == 0)
            if not len(opened):
                continue
            where = sh.points(m + sign * side)
            backed = np.zeros(len(m), bool)
            for j in near:
                backed |= sh.dwithin(where, mouth(roads[j], lines[j]), MOUTH_NEAR)
            for stop in r.get("platforms", []):
                if stop["side"] == sign:
                    backed |= abs(along - stop["sM"]) < STOP_REACH
            loose = [int(k) for k in opened if not backed[k]]
            if loose:
                found[(r["id"], bit)] = loose
    return found


def check_openings(roads, known):
    """Refuse an open kerb with no street mouth, bus stop or listed reason.

    `known` maps (way, bit) to the number of unexplained segments that are accepted today.
    """
    found = unbacked_openings(roads)
    for (way, bit), loose in found.items():
        if len(loose) != known.get((way, bit)):
            raise ValueError(
                f"way {way}: the {'left' if bit == 1 else 'right'} kerb is open at {len(loose)} "
                f"segments {loose[:6]} that no street mouth or bus stop explains "
                f"(accepted: {known.get((way, bit), 0)})"
            )
    for (way, bit), count in known.items():
        if (way, bit) not in found:
            raise ValueError(
                f"way {way}: {count} open kerb segments (bit {bit}) are listed as unexplained but are backed now"
            )


def exclusions(roads, tracks, streets):
    """Mark what each road segment needs, one flag value per segment.

    1 and 2: kerb or railing on the left and the right, closed except at slip
    lanes. 4: room for a pier below. 8: painted lines. 16: the segment rests on
    the ground or an embankment although the way also has a bridge.
    """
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
        measured = "widths" in r
        if (
            key not in DRIVEN
            and not r["raised"]
            and not r.get("course")
            and not measured
        ):
            if motor[index]:
                minor(index, roads, lines, paths, steps, tree)
            continue
        p = paths[index]
        q = p[:, [0, 2]]
        m = (q[1:] + q[:-1]) * 0.5
        sy = (p[:-1, 1] + p[1:, 1]) * 0.5
        pos = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        half = r["width"] / 2
        if measured:
            half = np.convolve(r["widths"], [0.25, 0.25], "valid")[:, None]
        side = (normal(q)[1:] + normal(q)[:-1]) * (half / 2 - 0.05)
        flags = np.full(len(m), 15, dtype=int)
        if r["raised"] and key in streets:
            flags[~streets[key].on_deck(m)] |= 16
        for j in tree.query(
            lines[index], predicate="dwithin", distance=np.max(half) + 10
        ):
            if j == index:
                continue
            g = lines[j]
            if r["raised"]:
                # Clear a headstock and both columns, leaving space for long vehicles.
                centers = sh.points(q[1:])
                room = widths[index] * 0.33 + 2.7
                if j < len(roads) and "widths" in roads[j]:
                    # Beside a surveyed road the pier clears its kerb as measured.
                    below = np.interp(
                        sh.line_locate_point(g, centers),
                        steps[j],
                        roads[j]["widths"],
                    )
                    hit = np.flatnonzero(sh.distance(centers, g) < below / 2 + room)
                else:
                    hit = np.flatnonzero(sh.dwithin(centers, g, widths[j] / 2 + room))
                if len(hit):
                    y = np.interp(
                        sh.line_locate_point(g, centers[hit]), steps[j], paths[j][:, 1]
                    )
                    flags[hit[y < p[1:, 1][hit] - 1.6]] &= ~4
            if motor[index] and motor[j]:
                for sign, bit in [(-1, 1), (1, 2)]:
                    loc = sh.points(m + sign * side)
                    if measured:
                        # A kerb stops only where a street runs into it.
                        near = sh.intersects(loc, mouth(roads[j], g))
                    elif "widths" in roads[j]:
                        near = sh.dwithin(loc, mouth(roads[j], g), 1.25)
                    else:
                        near = sh.dwithin(loc, g, widths[j] / 2 + 1.25)
                    join = FLUSH_JOINS.get((key, roads[j]["id"]))
                    if join is not None:
                        # The child's asphalt may touch the band that the kerb would draw beyond its face.
                        span = (pos[:-1] >= join[3]) & (pos[:-1] < join[4])
                        near = near | (
                            span & sh.dwithin(loc, mouth(roads[j], g), join[2])
                        )
                    hit = np.flatnonzero(near)
                    if len(hit):
                        y = np.interp(
                            sh.line_locate_point(g, loc[hit]), steps[j], paths[j][:, 1]
                        )
                        step = 0.6 if measured and "widths" in roads[j] else 1.75
                        ok = abs(y - sy[hit]) < step
                        if join is not None:
                            # A measured child that runs level with its parent on the photos, though its own
                            # levels sit lower: the kerb opens from the child's station `join[0]` on.
                            at = sh.line_locate_point(g, loc[hit])
                            ok |= (
                                (at >= join[0])
                                & span[hit]
                                & (abs(y - sy[hit]) < join[1])
                            )
                        flags[hit[ok]] &= ~bit
                gap = mouth(roads[j], g) if "widths" in roads[j] else None
                if (
                    gap is not None
                    and not measured
                    and enters(lines[index], r["width"] / 2, g, gap)
                ):
                    # The survey paints its own crossings and lines where a
                    # street runs into it.
                    within = sh.intersects(sh.points(m), gap)
                    y = np.interp(
                        sh.line_locate_point(g, sh.points(m)), steps[j], paths[j][:, 1]
                    )
                    flags[within & (abs(y - sy) < 1.75)] &= ~8
        # The Yangsan-daero carriageways are surveyed: their `sides` rows open
        # the kerb at the left-turn pockets and the crossing.
        if key == 664947823:
            # The other carriageway lies beside it, beyond the border (HAND_OPENINGS).
            flags[m[:, 1] < -840] &= ~1
        if key == 461217749:  # HAND_OPENINGS
            u, _ = station.frame(*m.T)
            flags[(u > 63) & (u < 96)] &= ~2
        if key == GEUMO:
            for x, z in GEUMO_SITE["junctions"]:
                flags[np.linalg.norm(m - (x, z), axis=1) < 6.34] &= ~8
        if key == 229418549:
            # The second half of the street that c128 splits at its node: its north kerb at s 73.9-77.7 lies
            # 0.4 m beside the c128 footprint, on the mouth asphalt (aerial), so it opens like the first half.
            flags[np.linalg.norm(m - (163.6, -962.5), axis=1) < 1.0] &= ~2
        if key == 473814347:
            # c072's mouth footprint runs over the planted island beside the 양산대로 kerb: the pale kerb strip
            # stays unbroken to s about 499 (aerial), so the kerb stays shut there (alley job 1 repair).
            flags[np.linalg.norm(m - (805.8, 19.1), axis=1) < 2.0] |= 2
        if key == 914949136:
            # 금오16길 draws its pavement from fixed runs (shopWalk) that ignore these flags: the c119 mouth
            # opens only the segments that were open before, so the white edge line keeps its length.
            flags[np.linalg.norm(m - (162.6, 949.3), axis=1) < 1.0] |= 2
            flags[np.linalg.norm(m - (174.2, 950.5), axis=1) < 1.0] |= 2
        if key == 471832255:
            # The c027 survey carries a wide corner flare, so its footprint opens this road's kerbs over about 31 m. The
            # real crossroad mouth is about x 216.5-231.5 (aerial): the kerbs stay shut outside it, as in dev.
            flags[
                (m[:, 0] > 200)
                & (m[:, 0] < 239)
                & ((m[:, 0] < 216.5) | (m[:, 0] > 231.5))
            ] = 15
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
