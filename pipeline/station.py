"""Namyangsan local coordinates. Along the tracks is north, across is east."""

import json
from math import cos, sin
from pathlib import Path

import numpy as np

SITE = json.loads(Path("data/overrides/station.json").read_text())
RAIL = SITE["rail"]
C, S = cos(SITE["angle"]), sin(SITE["angle"])


def frame(x, z):
    dx, dz = x - SITE["x"], z - SITE["z"]
    return C * dx - S * dz, S * dx + C * dz


def station_ground(x, z):
    u, v = frame(x, z)
    return (
        ((u > -88) & (u < 108) & (v > -16.8) & (v < 13.2))
        | ((u > -49) & (u < 44) & (v > 8) & (v < 27))
        | ((u > -4) & (u < 17) & (v > -55) & (v < -16))
        | ((u > 51) & (u < 99) & (v > -18.5) & (v < -5))
    )


def align_approach(roads):
    """Keep the model's four-lane Megi section clear of the walk at Exit 3.

    Move only the western road approach, blending back to the mapped
    centreline either side of the plaza. Carry the endpoint of Beomeo-ro with
    it so the crossing movements still meet at a single junction.
    """
    road = roads[461217749]
    p = np.array(road["points"])
    u, v = frame(p[:, 0], p[:, 2])
    f = np.clip(np.minimum((u - 26) / 38, (140 - u) / 44), 0, 1)
    offset = (SITE["northCourt"]["kerb"] - road["width"] / 2 - v) * f * f * (3 - 2 * f)
    side = roads[672601505]
    end = np.array(side["points"][-1])[::2]
    index = np.argmin(np.linalg.norm(p[:, [0, 2]] - end, axis=1))
    assert np.linalg.norm(p[index, [0, 2]] - end) < 0.04
    p[:, [0, 2]] += offset[:, None] * np.array([S, C])
    road["points"] = p.round(3).tolist()
    # Omit the penultimate sample if the shortened tail would leave a
    # sub-metre interval at the corner.
    side["points"][-1] = road["points"][index].copy()
    last = np.array(side["points"][-2:])[:, [0, 2]]
    if np.linalg.norm(last[1] - last[0]) < 1.5:
        del side["points"][-2]
