"""Namyangsan local coordinates. Along the tracks is north, across is east."""

import json
from math import cos, sin
from pathlib import Path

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
