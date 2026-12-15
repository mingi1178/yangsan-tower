"""Levees, terraces and water along Yangsancheon and Dabangcheon.

Cross sections were read from road-view pictures on the bridges and streets
(see data/README.md). Each section lists points from the town to the water:
the foot of the levee, both edges of its crest, the foot on the river side,
the edge of the mown terrace and the edge of the water. Below Nambu-gyo the
left bank also lists the landward edge of the path on its terrace, between the
foot and the edge of the grass. One reach there has a block wall on the town
side, with the top of the wall as its second point. Levels are metres above
sea level.
"""

import itertools
import json

import numpy as np
import shapely as sh
from scipy import ndimage as nd

from .civic import site
from .geo import pieces
from .ledger import SCHEDULES
from .relief import ORIGIN_Y
from .walks import GROUND

SURVEY = json.loads((SCHEDULES / "levees.json").read_text())
# Stairs, walls, pavings and gate works, drawn by src/world/leveeWorks.ts.
WORKS = json.loads((SCHEDULES / "levee-works.json").read_text())
POOLS = sh.union_all([sh.Polygon(pool["ring"]) for pool in WORKS["pools"]])
TERRACES = sh.union_all([sh.Polygon(row["ring"]) for row in WORKS["terraces"]])
# No reeds along the walls of the pools and at the stepping stones.
TRODDEN = POOLS.buffer(4).union(
    sh.union_all([sh.LineString(row["rows"]).buffer(2.4) for row in WORKS["stones"]])
)
WATER_Y = round(SURVEY["river"] - ORIGIN_Y, 2)  # usual level of Yangsancheon
# Walled basins beside the river, where the ground keeps its level to the edge.
INLETS = sh.union_all([sh.Polygon(p) for p in SURVEY["inlets"]])
# Edges of the water, traced from the aerial photograph.
SHORE = SURVEY["shore"]
BARS = sh.union_all([sh.Polygon(b["outline"]) for b in SHORE["bars"]])
# Steep edge at the water: its width, and its share of the height up to the terrace.
EDGE = SURVEY["edge"]
# Sand and gravel that runs out into the water without such an edge.
BEACHES = sh.union_all(
    [sh.Polygon(patch["outline"]) for patch in GROUND if patch.get("beach")]
)
# Open flood land between the levees outside the square, without any trees.
BEYOND = sh.union_all([sh.Polygon(reach["outline"]) for reach in SURVEY["beyond"]])
# Long reed island in the river.
ISLAND = json.loads((SCHEDULES / "levee-green.json").read_text())["island"]
REEDS = sh.Polygon(ISLAND["outline"])
# Dabangcheon falls towards the river. Its points run upstream from the mouth.
CREEK = sh.LineString([p[:2] for p in SURVEY["creek"]])
FALL = (
    sh.line_locate_point(CREEK, sh.points([p[:2] for p in SURVEY["creek"]])),
    np.array([p[2] for p in SURVEY["creek"]]) - ORIGIN_Y,
)


def channel(name, mapped):
    """Water between both measured edges, which run downstream, and beyond them."""
    left, right = SHORE[name].values()
    return sh.Polygon(left + right[::-1]).union(mapped)


def water_level(x, z):
    """Surface of the river, or of the creek within its own channel."""
    points = sh.points(x, z)
    level = np.interp(sh.line_locate_point(CREEK, points), *FALL)
    return np.where(sh.distance(CREEK, points) < 45, level, WATER_Y)


def ribbon(outline, edge=1000, step=8):
    """Both ends of the creek surface across the channel, with its level.

    The sheet runs a little under the banks. Below the first section the
    creek stands at the level of the river.
    """
    area = outline.buffer(3)
    start = np.interp(WATER_Y + 0.03, FALL[1], FALL[0])
    rows = []
    for s in np.arange(start, CREEK.length, step):
        a, p, b = CREEK.interpolate([s - 12, s, s + 12])
        n = np.array([a.y - b.y, b.x - a.x]) / a.distance(b)
        c = np.array([p.x, p.y])
        ends = sh.LineString([c - n * 40, c + n * 40]).intersection(area)
        part = min(pieces(ends, "LineString"), key=p.distance)
        if part.bounds[2] > edge - step / 2:
            cut = sh.LineString([(edge, p.y - 60), (edge, p.y + 60)])
            part = min(pieces(cut.intersection(area), "LineString"), key=p.distance)
        q = np.array(part.coords)
        q = q[np.argsort(q @ n)][[0, -1]]
        rows.append([*q.ravel(), float(water_level(*q.mean(axis=0)))])
        if q[0, 0] == edge:
            break
    rows[0][-1] = WATER_Y - 0.02
    return np.round(rows, 2).tolist()


def sink(bank, x, z):
    """Lower the retention basins to their floor, with an even bank around it."""
    for basin in SURVEY["basins"]:
        floor = sh.Polygon(basin["outline"])
        away = sh.distance(floor, sh.points(x, z))
        level = basin["level"] - ORIGIN_Y
        bank = np.where(
            away > 0, np.minimum(bank, level + away / basin["pitch"]), level
        )
    return bank


def lay(level, x, z, corners):
    """Write the plane through three points to the grid nodes they enclose."""
    (ax, az, ay), (bx, bz, by), (cx, cz, cy) = corners
    area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
    if abs(area) < 1e-6:
        return
    grid = x[0, 1] - x[0, 0]
    j0, j1 = ((np.array([min(ax, bx, cx), max(ax, bx, cx)]) + 1000) / grid).astype(int)
    i0, i1 = ((np.array([min(az, bz, cz), max(az, bz, cz)]) + 1000) / grid).astype(int)
    box = np.s_[max(0, i0) : i1 + 2, max(0, j0) : j1 + 2]
    u, v = x[box] - ax, z[box] - az
    s = (u * (cz - az) - v * (cx - ax)) / area
    t = (v * (bx - ax) - u * (bz - az)) / area
    inside = (s >= -1e-6) & (t >= -1e-6) & (s + t <= 1 + 1e-6)
    level[box][inside] = (ay + s * (by - ay) + t * (cy - ay))[inside]


def edged(rows):
    """Add the brink of the steep edge before the last point of every section."""
    width, share = EDGE
    slope = rows[:, -2] - rows[:, -1]
    part = np.minimum(width / np.hypot(slope[:, 0], slope[:, 1]), 0.4)
    brink = rows[:, -1] + slope * part[:, None]
    steep = ~sh.intersects_xy(BEACHES, brink[:, 0], brink[:, 1])
    brink[steep, 2] = (rows[:, -1, 2] + slope[:, 2] * share)[steep]
    return np.insert(rows, -1, brink, axis=1)


def sections(bank, x, z):
    """Ground between neighbouring sections, NaN outside them.

    The first point of each section takes the level of the ground it meets.
    """
    level = np.full(bank.shape, np.nan)
    grid = x[0, 1] - x[0, 0]
    for reach in SURVEY["banks"]:
        rows = np.array(reach["rows"], dtype=float)
        rows[:, :, 2] -= ORIGIN_Y
        if reach.get("join", True):
            foot = rows[:, 0]
            foot[:, 2] = nd.map_coordinates(
                bank, (foot[:, [1, 0]] + 1000).T / grid, order=1, mode="nearest"
            )
        rows = edged(rows)
        for a, b in itertools.pairwise(rows):
            for k in range(rows.shape[1] - 1):
                lay(level, x, z, (a[k], a[k + 1], b[k + 1]))
                lay(level, x, z, (a[k], b[k + 1], b[k]))
    return level


def fit(bank, x, z):
    level = sections(bank, x, z)
    return np.where(np.isnan(level), bank, level)


def riverward(first):
    """Area from one of the points that every section lists to the water.

    1 is the town side of the crest, -2 the edge of the terrace.
    """
    areas = []
    for reach in SURVEY["banks"]:
        rows = np.array(reach["rows"], dtype=float)[:, first:, :2]
        for a, b in itertools.pairwise(rows):
            areas.append(sh.MultiPoint(np.vstack([a, b])).convex_hull)
    return sh.union_all(areas)


def terrace(bank, x, z):
    """Level the paved terraces and landings, with an even bank around each.

    A terrace takes the level of the places it names, of the water, or else the
    middle level of its own ground. It reaches half a cell beyond the edge,
    which the grid rounds off.
    """
    grid = x[0, 1] - x[0, 0]
    for row in WORKS["terraces"]:
        ring = sh.Polygon(row["ring"])
        if "wet" in row:
            level = float(water_level(*ring.centroid.coords[0])) + row["wet"]
        else:
            place = np.array(row["like"]) if "like" in row else inner(ring, x, z)
            spot = (place[:, [1, 0]] + 1000).T / grid
            level = np.median(nd.map_coordinates(bank, spot, order=1))
            level += row.get("up", 0)
        away = sh.distance(ring.buffer(1.25), sh.points(x, z))
        rise = away / row.get("fall", 1.8)
        bank = np.clip(bank, level - rise, level + rise)
    return bank


def inner(ring, x, z):
    """Grid nodes within an outline."""
    inside = sh.contains_xy(ring, x, z)
    return np.column_stack([x[inside], z[inside]])


def dig(bank, x, z):
    """Lower the beds of the walled pools below the water.

    The grid cannot hold a vertical face. Each bed reaches one node beyond the
    wall, and the model covers that slope with a strip of ground.
    """
    beds = [sh.Polygon(bed) for pool in WORKS["pools"] for bed in pool["beds"]]
    inside = sh.contains_xy(sh.union_all(beds), x, z)
    return np.where(inside, np.minimum(bank, WATER_Y - 1.45), bank)


def footprints():
    """Ground covered by the works. Neither trees nor tall grass grow there."""
    areas = [POOLS.buffer(1)]
    for row in itertools.chain(*WORKS.values()):
        if "ring" in row:
            areas.append(sh.Polygon(row["ring"]))
        elif "upper" in row:
            areas.append(sh.Polygon([*row["upper"], *row["lower"][::-1]]))
        elif "top" in row and "foot" in row:
            # The treads run on where the modelled bank is flatter.
            (x, z), (u, v) = row["top"], row["foot"]
            on = 1 + 8 / np.hypot(u - x, v - z)
            line = sh.LineString([(x, z), (x + (u - x) * on, z + (v - z) * on)])
            half = row["w"] / 2 + row.get("hedge", 0) + row.get("cheek", 0) + 0.2
            areas.append(line.buffer(half, cap_style="flat"))
            if "on" in row:
                line = sh.LineString([row["foot"], row["on"]])
                areas.append(line.buffer(row["onWidth"] / 2, cap_style="flat"))
        elif "path" in row and "w" in row:
            areas.append(sh.LineString(row["path"]).buffer(row["w"] / 2 + 0.2))
        elif "deg" in row and "w" in row:
            w, d = row["w"], row["d"]
            areas.append(site(row["x"], row["z"], row["deg"])(-w / 2, -d / 2, w, d))
    return sh.union_all(areas)
