"""Local registration of the shaft, gate, plaza and two parking rows.

Keep the project datum (the OSM circle centroid). The corrected shaft is
offset from it. u points to a visitor's right when facing the doors, v NE.
See docs/review/tower-site.md for the independent aerial measurements.
"""

import json
import math
from pathlib import Path

import shapely as sh

layout = json.loads(
    (Path(__file__).resolve().parents[1] / "data/overrides/tower.json").read_text()
)
X, Z, ANGLE = layout["x"], layout["z"], layout["angle"]
C, S = math.cos(ANGLE), math.sin(ANGLE)
LOT = 471335247
ROAD = 471335246
LANE = layout["aisle"]


def site(u, v):
    return X - S * u - C * v, Z + C * u - S * v


def frame(x, z):
    return -S * (x - X) + C * (z - Z), -C * (x - X) - S * (z - Z)


def footprint():
    # Set the cylindrical stack back from the north-east portal. The
    # southern process hall stays against the existing service annex.
    plan = [
        (-11.56, 9.86),
        (-8.12, 13.65),
        (14.82, 13.65),
        (17, 20.28),
        (95.18, 20.28),
        (95.18, 14.87),
        (112.35, 14.87),
        (110.91, -7.33),
        (116.05, -7.87),
        (116.42, -25.72),
        (95.16, -25.22),
        *reversed(layout["eaves"]),
        # The bronze canopy is above the steps. Its underside and piers
        # have their own 3D collision volumes, not a floor-level wall.
        (-11.56, -4.36),
        (-11.08, -4.36),
        (-11.08, 4.36),
        (-11.56, 4.36),
    ]
    return sh.Polygon([site(z, -x) for x, z in plan])


def rows():
    for name, sign in (("northwest", 1), ("southeast", -1)):
        bay = layout[name]
        u = LANE["center"] + sign * (LANE["width"] + LANE["depth"]) / 2
        v = bay["start"]
        for index in range(bay["count"]):
            width = (
                bay.get("accessibleWidth", LANE["pitch"])
                if not index
                else LANE["pitch"]
            )
            yield name, index, u, v + width / 2, width
            v += width


def bays():
    for name, _, u, v, _ in rows():
        x, z = site(u, v)
        yaw = ANGLE + math.pi / 2 if name == "southeast" else ANGLE - math.pi / 2
        yield [round(x, 2), round(z, 2), round(yaw, 5)]


def approach(junction):
    return sh.LineString(
        [
            junction,
            site(14.81, 55.16),
            site(LANE["center"], 52),
            site(LANE["center"], 16.53),
        ]
    )
