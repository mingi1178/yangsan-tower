"""Yards with multiple independent axes, outside the four deck-view estates.
Coordinates are in metres from the given [east, south, rotation in degrees].
Only painted stalls visible as groups in the aerial are estimated here.
"""

import json
from functools import cache
from pathlib import Path

import numpy as np

from .civic import site


@cache
def yards():
    result = []
    for file in sorted(Path("data/overrides").glob("yard-*.json")):
        source = json.loads(file.read_text())
        result.append((site(*source["axis"]), source))
    return result


def parking():
    for project, record in yards():
        for dims in record.get("parking", []):
            strip = project(*dims)
            yield strip, strip


def furniture():
    for project, record in yards():
        for kind, u, v in record.get("features", []):
            w, d = {"play": (12, 8), "pergola": (7, 5), "art": (5.6, 5.6)}[kind]
            yield (
                project(u - w / 2, v - d / 2, w, d),
                kind,
                round(float(np.deg2rad(record["axis"][2])), 6),
            )


def paths():
    out = []
    # Some sites meet at different angles. Keep parking and access
    # pavement uppermost even at the edge of the adjacent garden.
    for group, index in [
        ("gardens", 3),
        ("walks", 2),
        ("drives", 1),
        ("parking", 1),
    ]:
        for project, record in yards():
            for dims in record.get(group, []):
                out.append((project(*dims), index))
    for plot, kind, _ in furniture():
        out.append((plot, 4 if kind == "play" else 2))
    return out


def beds():
    for project, record in yards():
        for dims in record.get("gardens", []):
            yield project(*dims), 1


def reserved():
    for plot, _, _ in furniture():
        yield plot.buffer(0.64)
    for project, record in yards():
        for dims in record.get("clear", []):
            yield project(*dims)
    for p, idx in paths():
        if idx == 1:
            yield p.buffer(0.16)


def trees():
    for project, record in yards():
        random = np.random.default_rng(138813 + int(abs(record["axis"][2]) * 10))
        for a, b, c, d, step, h in record.get("trees", []):
            count = int(np.hypot(c - a, d - b) / step) + 1
            for t in np.linspace(0, 1, count):
                x = a + (c - a) * t + random.uniform(-0.85, 0.85)
                z = b + (d - b) * t + random.uniform(-0.66, 0.66)
                m = project(x, z, 0.1, 0.1).centroid
                if max(abs(m.x), abs(m.y)) >= 999.0:
                    continue
                yield (
                    m.x,
                    m.y,
                    h * random.uniform(0.775, 1.248),
                    int(random.choice([0, 0, 1, 2])),
                )
