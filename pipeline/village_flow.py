"""Paired arms of the small roundabout on the approach to Seoksan village.

The two directions use disjoint arcs of the counter-clockwise carriageway.
Northbound traffic joins Yangsan-daero downstream of the left-turn crossing.
"""

import numpy as np
from scipy import ndimage as nd

from .lanes import connect, corner, cut, project
from .profiles import GOK, chain

CIRCLE = GOK["way"]
ROAD = GOK["south"]
DOWN = (GOK["down"][0], CIRCLE, GOK["down"][1], ROAD)
UP = (ROAD, GOK["up"][0], CIRCLE, GOK["up"][1])


def join(a, b):
    """A continuous tangent between an approach and the circulating lane."""
    # Near-parallel arms have no usable intersection of the tangent rays.
    # A cubic with one handle on each tangent keeps the join local.
    x, y = a[-1], b[0]
    t = np.linspace(0, 1, 17)[:, None]
    u = 1 - t
    span = np.linalg.norm((y - x)[[0, 2]]) * 0.35

    def handle(p, q):
        v = p - q
        return p + v * span / np.linalg.norm(v[[0, 2]])

    p = handle(x, a[-2])
    q = handle(y, b[1])
    arc = u**3 * x + 3 * u * t * (u * p + t * q) + t**3 * y
    return connect(a, arc, b)


def soften(p):
    # The OSM roundabout has straight chords several metres apart.
    # Smooth along distance on its approaches so the rear axle follows
    # the same bend as the front without cutting the central apron.
    s = chain(p[:, [0, 2]])
    t = np.arange(0, s[-1], 0.8)
    q = np.column_stack([np.interp(t, s, v) for v in p.T])
    centre = GOK["center"][2]
    w = np.clip((28 - np.abs(q[:, 2] - centre)) / 9, 0, 1)
    q += w[:, None] * (nd.gaussian_filter1d(q, 4.1, axis=0) - q)
    sign = np.sign(p[-1, 2] - p[0, 2])
    offset = sign * (p[:, 2] - centre)
    return np.vstack([p[offset <= -28], q[w > 0], p[offset >= 28]])


def village(d, route, add, entry, zone, n, s, ids_n, ids_s):
    # Trim the two mainline sections and preserve the original ramp junctions.
    merge = project(n, d.nodes[4641869812])
    fork = project(s, d.nodes[14004284441]) - 15.5
    main = cut(n, b=merge)
    south = cut(s, b=fork)
    add("daero-n", main, ids_n[:2], 13, ["north1"], "양산대로 북행")
    add("south3", south, ids_s[-2:], 13, ["daero-s", "gok-left"], "양산대로 남행")
    add("daero-s", cut(s, a=fork), ids_s[-2:], 13, [], "양산대로 남행")
    entry("daero-n", 10.4)

    circle = route((CIRCLE,))
    west = cut(circle, 48.55, 57.3)
    east = cut(circle, 10.9, 21.1)
    road = route((ROAD,), 3.86)
    village_out = route((-ROAD,), 3.86)

    across = cut(route(DOWN[:1]), 17.6, 38.3)
    into = cut(route(DOWN[2:3]), 10.3, 19.4)
    leaving = cut(route(UP[1:2]), 9.7, 19.55)
    link = cut(route(UP[-1:]), 11.87)
    # The link ends on the surveyed north lane, which is up to 6 m to the side
    # of its own line. Ease onto it over the last 35 m (same smoothstep as the
    # ramps in mobility.py) so the join is not a kink.
    gap = main[-1] - link[-1]
    if np.hypot(gap[0], gap[2]) > 8:
        raise ValueError(("gok-link join", gap.round(2).tolist()))
    left = chain(link[:, [0, 2]])
    u = np.clip(1 - (left[-1] - left) / 35, 0, 1)
    link = link + gap * (u * u * (3 - 2 * u))[:, None]
    print("gok-link join gap", round(float(np.hypot(gap[0], gap[2])), 2), "m over 35 m")
    approach = join(join(across, west), into)
    down = soften(join(approach, cut(road, a=5.6)))
    up = join(
        join(cut(village_out, b=chain(village_out[:, [0, 2]])[-1] - 4.7), leaving), east
    )
    departure = soften(join(up, link))
    add(
        "gok-left",
        corner(south, across),
        DOWN[:1] + ids_s[-2:-1],
        6.82,
        ["village-s"],
        "석산마을 좌회전",
    )
    add("village-s", down, DOWN, 6.45, [], "석산마을 방면")
    split = project(departure, link[4])
    add("village-n", cut(departure, b=split), UP, 6.33, ["gok-link"], "곡리 북행")
    add(
        "gok-link", cut(departure, a=split), UP[-1:], 10.85, ["north1"], "양산대로 합류"
    )
    entry("village-n", 18.1)
    cross = project(main, d.nodes[6189240293])
    zone(
        "gok",
        [
            ("daero-n", cross - merge - 29.85, 47.62, "north"),
            ("south3", -5.81, 45.24, "south"),
        ],
        [(27, "north"), (3, ""), (26, "south"), (3, "")],
        6189240293,
    )
    zone(
        "into-daero",
        [
            ("daero-n", -38.55, 44.55, "main"),
            ("gok-link", -38.55, 44.55, "link"),
        ],
    )
    return cut(n, a=merge)
