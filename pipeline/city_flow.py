"""East end of Sapryang-ro and the short approach to stop 5230."""

import numpy as np
from scipy import ndimage as nd

from .lanes import corner, cut, project
from .profiles import SAPRYANG, YANGJU, chain, normal

CITY = 664947823
STATION = 6223938357
SCHOOL = 1435048752


def yangju_lane(route, sign):
    """Round the two chords on either side of the Yangju-ro bend.

    Both directions use the same axis. Limit the displacement to this bend
    and give long vehicle corners extra room inside the 11.8 m section.
    """
    p = route(YANGJU)
    q = p[:, [0, 2]]
    dist = chain(q)
    mid = project(p, (620.4, -563.05))
    weight = np.clip((39 - np.abs(dist - mid)) / 17, 0, 1)
    weight *= weight * (3 - 2 * weight)
    q += weight[:, None] * (nd.gaussian_filter1d(q, 1.56, axis=0) - q)
    p[:, [0, 2]] = q + normal(q) * (sign * (1.64 + 0.23 * weight))[:, None]
    return cut(p, a=18)[::sign]


def east_end(d, route, add, entry, zone, west, east):
    # The northbound service road and the underpass have different levels.
    # Follow the mapped one-way southbound road into the outer part of the turn.
    city = route((CITY,), 5.24)
    junction = d.nodes[STATION]
    start = project(west, junction) + 17.36
    turn = cut(city, b=project(city, junction) - 12.28)
    head = cut(west, b=start)

    # A short protected phase for the left turn onto Yangju-ro prevents
    # vehicles cutting through the opposing straight movement.
    school = d.nodes[SCHOOL]
    through = project(west, school)
    approach = cut(west, start, through - 16.25)
    straight = cut(west, through - 16.25, through + 17.33)
    inward = yangju_lane(route, -1)
    fork = project(inward, school) + 18.4
    local = cut(inward, a=fork)
    road = SAPRYANG[-1:]
    add("city-in", turn, (CITY,), 5.47, ["city-turn"], "양산시청역")
    add(
        "city-turn",
        corner(turn, approach),
        (CITY, *road),
        5.08,
        ["sap-ne"],
        "삽량로 우회전",
    )
    add("sap-head", head, road, 5.15, ["sap-ne"], "삽량로 서행")
    add("sap-ne", approach, road, 11.05, ["sap-centre", "sap-yangju"], "삽량로 서행")
    add("sap-centre", straight, road, 11.05, ["sapb"], "삽량로 서행")
    add(
        "sap-yangju",
        corner(approach, local),
        (*road, *YANGJU),
        5.91,
        ["yangju-w"],
        "양주로 좌회전",
    )
    add("yangju-in", cut(inward, b=fork), YANGJU, 8.1, ["yangju-w"], "양주로 서행")
    entry("sap-head", 26.1)
    entry("city-in", 23.4)
    entry("yangju-in", 16.6)

    crossing = project(city, d.nodes[9007786336])
    zone(
        "city-hall",
        [
            ("city-in", cut(city, b=crossing - 4.93)[-1], 50.4, "side"),
            ("sap-head", -26.24, 31.36, "main"),
            ("sapa", cut(east, b=project(east, junction) - 25.54)[-1], 33.35, "main"),
        ],
        [(23, "main"), (3, ""), (16, "side"), (3, "")],
        STATION,
    )
    return cut(west, a=through + 17.33), local
