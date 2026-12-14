"""Yards with multiple independent axes, outside the four deck-view estates.
Coordinates are in metres from the given [east, south, rotation in degrees].
Only painted stalls visible as groups in the aerial are estimated here.
"""

import json
from functools import cache
from pathlib import Path

import numpy as np
import shapely as sh

from .civic import site
from .profiles import BEOMGU3_SITE, BEOMGU_SITE


def street_trees(roads, record):
    """Chainage on the graded road shared with boulevard.axis in the viewer."""
    from .streets import road_line

    line = road_line(next(q for q in roads if q["id"] == record["way"]))
    stations = np.asarray(
        record["beds"] + record.get("school", record.get("opposite", []))
    )
    centres = sh.get_coordinates(line.interpolate(stations))
    tangent = sh.get_coordinates(
        line.interpolate(stations + 1.25)
    ) - sh.get_coordinates(line.interpolate(stations - 1.25))
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    normal = tangent[:, ::-1] * [-1, 1]
    normal[len(record["beds"]) :] *= -1
    return centres + record["offset"] * normal, tangent


def tree_pits(roads):
    for record in (BEOMGU_SITE, BEOMGU3_SITE):
        positions, vectors = street_trees(roads, record)
        for p, v in zip(positions, vectors, strict=True):
            yield sh.LineString([p - v * 0.561, p + v * 0.561]).buffer(
                0.562, cap_style="flat"
            )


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


PLAY = json.loads(Path("data/overrides/play-sites.json").read_text())
PADS = {"play": (12, 8), "swing": (8.3, 6.2), "climb": (10.9, 7.9)}


def furniture():
    for place in PLAY:
        u, v, angle = place["x"], place["z"], place["axis"]
        kind = place["kind"]
        if kind in ("round", "shade"):
            yield (
                sh.Point(u, v).buffer(8, quad_segs=12),
                kind,
                round(float(np.deg2rad(angle)), 6),
            )
            continue
        w, d = PADS[kind]
        yield (
            site(u, v, angle)(-w / 2, -d / 2, w, d),
            kind,
            round(float(np.deg2rad(angle)), 6),
        )
    for project, record in yards():
        for kind, u, v in record.get("features", []):
            w, d = {**PADS, "pergola": (7, 5), "art": (5.6, 5.6)}[kind]
            yield (
                project(u - w / 2, v - d / 2, w, d),
                kind,
                round(float(np.deg2rad(record["axis"][2])), 6),
            )


def planted_cutouts(record):
    return sh.union_all(
        [
            sh.box(x - 0.57, z - 0.61, x + 0.57, z + 0.61)
            for x, z, _ in record.get("pines", [])
        ]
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
                path = project(*dims)
                if "pines" in record:
                    path = path.difference(planted_cutouts(record))
                out.append((path, index))
    for plot, kind, _ in furniture():
        out.append((plot, 4 if kind in PADS else 2))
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
            pad = project(*dims)
            yield pad.difference(planted_cutouts(record)) if "pines" in record else pad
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
