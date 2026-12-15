"""Namyangsan local coordinates. Along the tracks is north, across is east."""

import json
from math import cos, sin
from pathlib import Path

import numpy as np
from scipy import ndimage as nd

from .geo import LINE_2
from .relief import ORIGIN_Y

SITE = json.loads(Path("data/overrides/station.json").read_text())
RAIL = SITE["rail"]
C, S = cos(SITE["angle"]), sin(SITE["angle"])
MARKS = np.arange(LINE_2["rail"][0][0], LINE_2["rail"][-1][0], 5.0)
# The grades meet in vertical curves of about sixty metres.
LEVELS = nd.gaussian_filter1d(
    np.interp(MARKS, *np.transpose(LINE_2["rail"])) - ORIGIN_Y, 2.5, mode="nearest"
)
# The line is level along the platforms of Namyangsan.
LEVELS[(MARKS > 10) & (MARKS < 220)] = RAIL


def rail_level(z):
    """Railhead of Line 2, which runs steadily south from Yangsan Jungang."""
    return np.interp(z, MARKS, LEVELS)


def frame(x, z):
    dx, dz = x - SITE["x"], z - SITE["z"]
    return C * dx - S * dz, S * dx + C * dz


def station_ground(x, z):
    u, v = frame(x, z)
    return (
        ((u > -90) & (u < 105) & (v > -19.7) & (v < 11.5))
        | ((u > -26) & (u < 16) & (v > 5.1) & (v < 24.1))
        | ((u > -7) & (u < 15) & (v > -53) & (v < -18.9))
        | ((u > 51) & (u < 99) & (v > -21.4) & (v < -7.9))
        | ((u > 95) & (u < 127) & (v > -8.5) & (v < 5.5))
    )


def align_approach(roads):
    """Run the east kerb of Megi-ro parallel to the walk at Exit 3.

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
