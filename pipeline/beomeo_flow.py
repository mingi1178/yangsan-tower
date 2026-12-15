"""Bidirectional line 8 corridor west of the river, from Beomeo to Megi."""

import numpy as np

from .lanes import corner, cut, project
from .profiles import chain, normal

BEOMEO = 672601505
MEGI = (468198769, 461217748, 461217749)


def station(d, route, add, entry):
    node = route((BEOMEO,))[-1]
    east = route((BEOMEO,), 3.94)
    # Swing away from the inside corner before the tight right turn.
    # Staying at the platform offset would cut across the pavement.
    q = east[:, [0, 2]]
    t = np.clip((77 - chain(q[::-1])[::-1]) / 50, 0, 1)
    east[:, [0, 2]] -= normal(q) * (1.86 * t * t * (3 - 2 * t))[:, None]
    west = route((-BEOMEO,), 3.94)
    north = route(MEGI, 3.98)
    south = route(tuple(-i for i in MEGI[::-1]), 2.03)
    a = cut(east, b=project(east, node) - 12.15)
    b = cut(south, a=project(south, node) + 12.15)
    c = cut(north, b=project(north, node) - 18.75)
    e = cut(west, a=project(west, node) + 18.75)
    add("beomeo-se", a, (BEOMEO,), 9.1, ["beomeo-turn"], "범어로 남양산역 방면")
    add(
        "beomeo-turn",
        corner(a, b),
        (BEOMEO, MEGI[-1]),
        4.48,
        ["megi-s"],
        "메기로 진입",
    )
    add(
        "megi-s",
        b,
        MEGI[::-1],
        9.6,
        [],
        "메기로 남행",
    )
    add("megi-n", c, MEGI, 9.6, ["megi-turn"], "메기로 북행")
    add(
        "megi-turn",
        corner(c, e),
        (MEGI[-1], BEOMEO),
        5.66,
        ["beomeo-nw"],
        "범어로 진입",
    )
    add(
        "beomeo-nw",
        e,
        (BEOMEO,),
        9.1,
        [],
        "범어로 북서행",
    )
    entry("beomeo-se", 15.5)
    entry("megi-n", 15.5)


def crossing(d, lanes, node, names, setback, group):
    """Stop on the near arm, release only when the rear passes the far arm."""
    for key in names:
        p = np.array(lanes[key]["points"])
        line = project(p, d.nodes[node]) - setback
        yield key, line - chain(p[:, [0, 2]])[-1], 2 * setback, group


def junctions(d, lanes, zone):
    side = ("beomeo-se", "beomeo-nw")
    sap = 2380230134
    zone(
        "beomeo-sap",
        [
            *crossing(d, lanes, sap, ("sap-in", "sap-out"), 15.7, "main"),
            # Their crossings lie outside the surveyed kerbs of Sapryang-ro.
            *crossing(d, lanes, sap, side, 20.9, "side"),
        ],
        [(30, "main"), (3, ""), (20, "side"), (3, "")],
        sap,
    )
    cheong = 2380230368
    zone(
        "beomeo",
        [
            *crossing(d, lanes, cheong, ("west-out", "east"), 21.1, "main"),
            *crossing(d, lanes, cheong, side, 18.46, "side"),
        ],
        [(37, "main"), (3, ""), (20, "side"), (3, "")],
        cheong,
    )
    # At the T by Exit 3 the two arcs use separate halves of the road.
    # Reserve a common all-red phase for both marked pedestrian crossings.
    zone(
        "station-square",
        [
            ("beomeo-se", -6.36, 33.06, "through"),
            ("megi-n", -2.41, 40.57, "through"),
        ],
        [(34, "through"), (28, "")],
        2380230145,
    )
