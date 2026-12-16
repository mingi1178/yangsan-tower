"""Namyangsan toll plaza: one flat pavement around a nine-island gate.

The map has a single line for each direction. The edges of the pavement, the
median, the islands and the lanes were read from the aerial photograph and
stand in `toll-plaza.json`, in metres from the middle of the mapped roof: `u`
runs towards Yangsan-daero, `v` towards the apartments in the south-west.
"""

import json

import numpy as np
import shapely as sh
from scipy.interpolate import PchipInterpolator

from . import road_survey
from .geo import cells
from .ledger import SCHEDULES

SURVEY = json.loads((SCHEDULES / "toll-plaza.json").read_text())
X, Z, ANGLE = SURVEY["axis"]
C, S = np.cos(ANGLE - np.pi / 2), np.sin(ANGLE - np.pi / 2)
# Beyond the survey the pavement narrows to the mapped carriageways.
START, END, STEP = -146, 140, 2
SIDES = ("north", "median", "south")
# Stations of the sampled lanes.
FROM, TO, PACE = -112, 112, 4


def local(x, z):
    dx, dz = np.subtract(x, X), np.subtract(z, Z)
    return C * dx + S * dz, C * dz - S * dx


def world(u, v):
    return X + C * u - S * v, Z + S * u + C * v


def area(ring):
    """A surveyed outline in model metres."""
    return sh.Polygon(np.column_stack(world(*np.transpose(ring))))


def outline():
    """Pavement between its kerbs, down to the width of the mapped lines."""
    north, south = (np.array(SURVEY[side])[:, [0, 2]] for side in ("north", "south"))
    (u0, a0, b0), (u1, a1, b1) = SURVEY["ends"]
    ring = [[u0, a0], *north, [u1, a1], [u1, b1], *south[::-1], [u0, b0]]
    return area(ring)


def paving():
    """Asphalt yard and brick walks around the office, clear of its walls."""
    walls = area(SURVEY["office"])
    brick = sh.union_all([area(ring) for ring in SURVEY["brick"]]).difference(walls)
    yard = area(SURVEY["yard"]).difference(brick).difference(walls)
    turn = round(float(np.degrees(ANGLE - np.pi / 2)), 2)
    return [["asphalt", *cells(yard), turn], ["brick", *cells(brick), turn]]


def crossing(roads, ways, u):
    """Outer limits of the mapped carriageways at one station."""
    cut = sh.LineString(np.column_stack(world(np.full(2, u), np.array([-24.0, 24.0]))))
    limits = []
    for r in roads:
        if r["id"] not in ways:
            continue
        line = sh.LineString([(x, z) for x, _, z in r["points"]])
        for x, z in sh.get_coordinates(sh.intersection(line, cut)):
            v = float(local(x, z)[1])
            # A surveyed way is as wide here as its kerbs are, not as its median width.
            # (an unsurveyed way gives its half width as a plain number, not an array)
            half = float(np.ravel(road_survey.halves(r["id"], [[x, z]], r["width"]))[0])
            limits += [v - half, v + half]
    return min(limits), max(limits)


def profile(roads, ways):
    """Offset and level of the mapped line of one direction along the plaza."""
    near = []
    for r in roads:
        if r["id"] in ways:
            x, y, z = np.transpose(r["points"])
            u, v = local(x, z)
            keep = (u > START - 8) & (u < END + 8) & (np.abs(v) < 24)
            near += list(zip(u[keep], v[keep], y[keep], strict=True))
    u, v, y = np.transpose(sorted(near))
    at = np.arange(START, END + STEP, STEP)
    return np.interp(at, u, v), np.interp(at, u, y)


def rows(roads):
    """Sections every two metres across the plaza.

    Station, then the offsets of the northern kerb and edge line, both sides of
    the median, the southern edge line and kerb. Offset and level of the two
    mapped lines follow.
    """
    north, south = (set(ways) for ways in SURVEY["lanes"])
    north |= {229395187, 37377943}
    south |= {37377948}
    tables = [np.array(SURVEY[side], dtype=float) for side in SIDES]
    for u in (START, END):
        (a, b), (c, d) = (crossing(roads, ways, u) for ways in (north, south))
        ends = [[u, a + 0.5, a], [u, b, c], [u, d - 0.5, d]]
        tables = [np.vstack([t, e]) for t, e in zip(tables, ends, strict=True)]
    at = np.arange(START, END + STEP, STEP)
    columns = [at]
    for table, order in zip(tables, ((2, 1), (1, 2), (1, 2)), strict=True):
        table = table[np.argsort(table[:, 0])]
        curve = PchipInterpolator(table[:, 0], table[:, 1:])
        columns += [curve(at)[:, k - 1] for k in order]
    for ways in SURVEY["lanes"]:
        columns += list(profile(roads, ways))
    return np.round(np.column_stack(columns), 3).tolist()


def gate(roof, roads):
    """What the traffic needs to pass the gate on its own lanes."""
    at = np.arange(FROM, TO + PACE, PACE)
    level = [profile(roads, ways)[1][-START // STEP] for ways in SURVEY["lanes"]]
    return {
        **roof,
        "level": round(float(np.mean(level)), 3),
        "islands": SURVEY["islands"],
        "closed": SURVEY["closed"],
        "from": FROM,
        "step": PACE,
        "lanes": [
            PchipInterpolator(*np.transpose(line))(at).round(2).tolist()
            for line in SURVEY["channels"]
        ],
    }


def site(roof, roads):
    """Everything the model draws at the gate."""
    drawn = "concrete dashes guides arrows limits words passage gantries screen"
    return {
        **gate(roof, roads),
        "rows": rows(roads),
        **{key: SURVEY[key] for key in drawn.split()},
    }
