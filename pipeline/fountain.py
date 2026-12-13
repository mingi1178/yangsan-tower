"""Music fountain, Mulgeum. Local origin at the round stage, not the park centroid."""

import json
from pathlib import Path

import numpy as np
import shapely as sh

from .civic import site as area

layout = json.loads(Path("data/overrides/fountain.json").read_text())
X, Z, ANGLE, Y = (layout[k] for k in ("x", "z", "degrees", "ground"))
C, S = np.cos(np.deg2rad(ANGLE)), np.sin(np.deg2rad(ANGLE))
site = area(X, Z, ANGLE)


def point(u, v):
    return X + C * u - S * v, Z + S * u + C * v


def frame(x, z):
    return (x - X) * C + (z - Z) * S, (z - Z) * C - (x - X) * S


def fit(bank, x, z, smooth):
    u, v = frame(x, z)
    flat = smooth(-61, -53, u) * (1 - smooth(37, 45, u))
    flat *= smooth(-36, -27, v) * (1 - smooth(41, 47, v))
    # Lower the subgrade beneath the water. The front parapet and the
    # sloping granite apron cover the transition to the street.
    tank = smooth(-39, -35, u) * (1 - smooth(35, 39, u))
    tank *= smooth(-36, -29, v) * (1 - smooth(-4, 1.8, v))
    return bank * (1 - flat) + flat * (Y - 0.157) - tank * 0.963


def courts():
    arc = [point(k, -30.82 + k * k * 0.0091) for k in range(-36, 37, 3)]
    return [
        (
            sh.Polygon(
                arc
                + [
                    point(36.14, 32.66),
                    point(21.43, 36),
                    point(-30.6, 36),
                    point(-39.54, 29.43),
                    point(-39.54, -21),
                ]
            ),
            2,
        ),
        (site(-52.72, -15.83, 16.2, 44.9), 2),
        (site(-21.6, 31.5, 43.5, 10.2), 2),
        (site(-86.6, 0, 12.5, 13.2), 2),
        (site(-39, 36, 14.4, 3.38), 2),
    ]


def planting():
    for k in range(-9, 10):
        u = k * 4.556
        x, z = point(u, -36.58 + 0.00984 * u * u)
        if abs(u) > 3.1:
            yield x, z, 6.164 + (k * 3) % 5 * 0.73, 1 if k % 4 else 0
    for k in range(11):
        x, z = point(-25 + 5.03 * k, 43.14)
        yield x, z, 6.673 + (k * 3) % 5 * 0.683, 1
    for k in range(9):
        x, z = point(41.2 + 0.65 * (k % 3), -13.98 + 5.1 * k)
        yield x, z, 6.84 + 1.21 * (k % 3), 0 if k % 2 else 1


def walk():
    return [[x, Y, z] for x, z in (point(u, layout["walkZ"]) for u in (-33.71, 33.79))]
