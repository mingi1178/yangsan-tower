"""Ground fitted to surveyed street levels.

The 30 m satellite surface mixes roofs, trees and embankments. Street levels
come from the camera positions of road-view pictures, tied to official control
points (see data/README.md). Streets that meet share one level at the junction.
A smooth sheet through the streets gives the ground of the plain. The wooded
slope east of Yangsan-daero keeps the satellite surface between its lanes. All
levels in the data files are metres above sea level.
"""

import itertools
import json
from collections import defaultdict
from typing import NamedTuple

import numpy as np
import scipy.sparse as sp
import shapely as sh
from scipy import ndimage as nd
from scipy.sparse.linalg import spsolve
from shapely.ops import substring

from . import road_survey, toll
from .ledger import SCHEDULES

LEVELS = {
    int(way): [np.array(run) for run in runs]
    for way, runs in json.loads((SCHEDULES / "road-heights.json").read_text()).items()
}
ORIGIN_Y = 7.0  # elevation of the model's zero, m
STEP = 10.0
COUNT = 201
BED = 0.17  # road surface above the ground grid
FLAT, EASE = 20.0, 46.0  # radius of a level crossing and of its approaches
WALL = 0.35  # metres out for one metre down beside a retaining wall
# A cell touching the kerb of a walled carriageway has a corner this far from it, at most (a cell of 2.5 m, diagonally).
WALL_ROOM = 3.6
# The slope begins beside Yangsan-daero. Follow its east kerb.
HILL = sh.Polygon(
    [
        (1000, -235),
        (946, -228),
        (905, -150),
        (840, -40),
        (765, 42),
        (700, 95),
        (655, 160),
        (615, 240),
        (572, 335),
        (556, 420),
        (545, 520),
        (532, 620),
        (520, 700),
        (505, 760),
        (497, 830),
        (512, 862),
        (545, 872),
        (520, 930),
        (470, 1000),
        (1000, 1000),
    ]
)
STRUCTURES = json.loads((SCHEDULES / "road-structures.json").read_text())
DECKS, BANKS, WALLS, GRADE = (
    {int(way): ends for way, ends in STRUCTURES[kind].items()}
    for kind in ("decks", "banks", "walls", "grade")
)
# Single points of the ground between the ramps: x, z and level.
SPOTS = np.array(STRUCTURES["spots"], dtype=float) - [0, 0, ORIGIN_Y]
# Surveyed ground level of single buildings.
LOTS = STRUCTURES["lots"]
# Yards whose buildings fix the ground: outline and level.
YARDS = [
    (sh.Polygon(yard["outline"]), yard["level"] - ORIGIN_Y)
    for yard in STRUCTURES["yards"]
]
# Paved yards cut into the slope, where the satellite surface shows trees.
FLATS = [
    (sh.Polygon(yard["outline"]), yard["level"] - ORIGIN_Y)
    for yard in STRUCTURES["flats"]
]
# How to finish those beside a retaining wall: cut below it or filled up to it.
EDGES = [yard.get("edge") for yard in STRUCTURES["flats"]]
# Planted banks: crest line with its levels, half the flat top and the metres
# out for one metre down on both sides.
MOUNDS = [
    (
        sh.LineString(np.array(m["crest"])[:, :2]),
        np.array(m["crest"]),
        m["top"],
        m["pitch"],
    )
    for m in STRUCTURES["mounds"]
]


def chainages(line, points):
    """Distances along a line for points listed in its direction.

    A lane that returns to its own start passes some places twice. Take the
    shortest ordered sequence instead of the nearest place for each point.
    """
    routes = [(0.0, ())]
    for k, p in enumerate(points):
        places, gap = passes(line, p)
        direct = np.hypot(*(p - points[k - 1])) if k else 0
        longer = []
        for place in places:
            ways = [
                (cost + (place - path[-1] - direct if path else 0), (*path, place))
                for cost, path in routes
                if not path or place - path[-1] > direct - 2 - gap.min()
            ]
            longer += [min(ways)] if ways else []
        routes = longer
    return np.array(min(routes)[1]) if routes else None


def passes(line, p):
    """Every distance along a line at which it comes nearest to a point, and the
    distance off the line from each segment."""
    xy = np.asarray(line.coords)
    step = np.diff(xy, axis=0)
    size = np.maximum(np.hypot(*step.T), 1e-9)
    start = np.r_[0, np.cumsum(size)[:-1]]
    t = np.clip(((p - xy[:-1]) * step).sum(1) / size**2, 0, 1)
    gap = np.hypot(*(xy[:-1] + step * t[:, None] - p).T)
    return np.unique((start + size * t)[gap < gap.min() + 0.3].round(2)), gap


def fitted(way, points):
    """Small shift that ties a street to the fixed level of a yard beside it."""
    shift = np.zeros(len(points))
    for yard in STRUCTURES["yards"]:
        x, z, full, none = yard["reach"]
        away = np.hypot(points[:, 0] - x, points[:, 1] - z)
        near = np.clip((none - away) / (none - full), 0, 1)
        shift += yard["streets"].get(str(way), 0) * near
    return shift


def stretches(table, way, line):
    """Chainages between the listed end points, in the direction of the line."""
    for x0, z0, x1, z1, *_ in table.get(way, []):
        yield sorted(line.project(sh.Point(p)) for p in ((x0, z0), (x1, z1)))


class Street:
    """A mapped line with surveyed levels on one or more stretches."""

    def __init__(self, way, line, runs, mapped=None):
        self.way, self.line = way, line
        # Mapped vertices, where streets meet, and their chainages.
        self.nodes = np.asarray((mapped or line).coords)
        if mapped:
            self.marks = sh.line_locate_point(line, sh.points(self.nodes))
        else:
            step = np.hypot(*np.diff(self.nodes, axis=0).T)
            self.marks = np.r_[0, np.cumsum(step)]
        self.runs = []
        for k, run in enumerate(runs):
            if line.is_ring:
                # A roundabout lies in one plane.
                mark = np.arange(0, line.length + 4, 4.0)
                self.runs.append(
                    [mark, np.full(len(mark), run[:, 2].mean() - ORIGIN_Y)]
                )
                continue
            at = chainages(line, run[:, :2])
            if at is None:
                # Lines tagged as one-way against their direction.
                run = run[::-1]
                at = chainages(line, run[:, :2])
            if len(run) == 2 and np.hypot(*(run[1, :2] - run[0, :2])) < 1:
                # A loop that comes back to the place it leaves: both ends of
                # the run are the first and the last pass of the line.
                places = passes(line, run[0, :2])[0]
                at = np.array([places[0], places[-1]])
            if at[-1] - at[0] < 0.1:
                raise ValueError(f"way {way}: survey run {k} has no length")
            y = run[:, 2] - ORIGIN_Y + fitted(way, run)
            mark = np.unique(np.r_[np.arange(at[0], at[-1], 4.0), at[-1]])
            y = nd.gaussian_filter1d(np.interp(mark, at, y), 1.5, mode="nearest")
            self.runs.append([mark, y])
        self.decks = list(stretches(DECKS, way, line))
        self.banks = list(stretches(BANKS, way, line))
        # A ramp only follows the ground on the listed stretches.
        self.grade = list(stretches(GRADE, way, line))
        sides = [wall[4] for wall in WALLS.get(way, [])]
        self.walls = [
            (*ends, side)
            for ends, side in zip(stretches(WALLS, way, line), sides, strict=True)
        ]

    def level(self, points, reach=12.0):
        """Road surface at points beside the line, NaN beyond the survey."""
        s = sh.line_locate_point(self.line, sh.points(points))
        level = np.full(len(s), np.nan)
        for at, y in self.runs:
            near = (s > at[0] - reach) & (s < at[-1] + reach)
            level[near] = np.interp(s[near], at, y)
        return level

    def abutments(self, line, points):
        """Add a vertex at both ends of each bridge."""
        ends = [self.line.interpolate(v) for deck in self.decks for v in deck]
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
        new = sorted(line.project(p) for p in ends if line.distance(p) < 8)
        new = [v for v in new if np.abs(s - v).min() > 0.4]
        if not new:
            return points
        extra = [line.interpolate(v).coords[0] for v in new]
        return np.insert(points, np.searchsorted(s, new), extra, axis=0)

    def on_deck(self, points):
        s = sh.line_locate_point(self.line, sh.points(points))
        return np.any([(s >= a) & (s <= b) for a, b in self.decks], axis=0)

    def grounded(self):
        """Surveyed stretches between the bridges: line, chainages and levels.

        Then which ends stand against an abutment, and the retaining walls.
        """
        for at, y in self.runs:
            cuts = {v for deck in self.decks for v in deck}
            ends = sorted({at[0], at[-1], *cuts})
            for a, b in itertools.pairwise(ends):
                middle = (a + b) / 2
                if (
                    b - a > 1
                    and at[0] < middle < at[-1]
                    and not any(c <= middle <= d for c, d in self.decks)
                ):
                    walls = [(c - a, d - a, side) for c, d, side in self.walls]
                    line = substring(self.line, a, b)
                    yield line, at - a, y, (a in cuts, b in cuts), walls


class Ridge(NamedTuple):
    """Ground that has to meet a road or the crest of a levee."""

    line: sh.LineString
    at: np.ndarray  # chainages
    level: np.ndarray  # ground level at each chainage
    core: float | np.ndarray  # half width of the carriageway
    verge: float = 0.0  # level strip beside it
    pitch: float = 1.9  # metres out for one metre down
    ends: tuple = (False, False)  # vertical abutment at the start and the end
    walls: tuple = ()  # retaining walls: start, end and side of the line


def join(streets, fixed=()):
    """Give streets one level at each shared junction, eased over 30 m."""
    meet = defaultdict(list)
    for street in streets.values():
        for k, (at, y) in enumerate(street.runs):
            for p, c in zip(street.nodes.round(2).tolist(), street.marks, strict=True):
                if at[0] - 1 < c < at[-1] + 1:
                    level = np.interp(c, at, y)
                    meet[tuple(p)].append(
                        (street.way, k, np.clip(c, at[0], at[-1]), level)
                    )
    shift = defaultdict(list)
    for p, ends in meet.items():
        if len({way for way, *_ in ends}) < 2:
            continue
        near = [np.hypot(p[0] - x, p[1] - z) < FLAT for x, z in fixed]
        target = np.mean([level for *_, level in ends])
        if any(near):
            target = max((level for *_, level in ends), key=lambda v: -abs(v - target))
        for way, k, c, level in ends:
            shift[way, k].append((c, target - level))
    for (way, k), marks in shift.items():
        at, y = streets[way].runs[k]
        marks.sort()
        ease = [(marks[0][0] - 30, 0.0)]
        for (a, da), (b, db) in itertools.pairwise(marks):
            ease.append((a, da))
            if b - a > 60:
                ease += [(a + 30, 0.0), (b - 30, 0.0)]
        ease += [marks[-1], (marks[-1][0] + 30, 0.0)]
        y += np.interp(at, *np.transpose(ease))


def crossroads(streets, centres):
    """Level the area where wide carriageways cross or meet a roundabout."""
    for x, z in centres:
        arms = []
        for street in streets.values():
            for run in street.runs:
                p = sh.get_coordinates(sh.line_interpolate_point(street.line, run[0]))
                gap = np.hypot(p[:, 0] - x, p[:, 1] - z)
                if gap.min() < EASE:
                    arms.append((gap.min(), run[1][gap.argmin()], gap, run))
        reach = min(gap for gap, *_ in arms) + 6
        middle = np.median([level for gap, level, *_ in arms if gap < reach])
        for _, _, gap, run in arms:
            weight = np.clip((EASE - gap) / (EASE - FLAT), 0, 1)
            # A bridge may pass over the crossing.
            weight[np.abs(run[1] - middle) > 1.6] = 0
            run[1] += (middle - run[1]) * weight


def network(linear):
    """Surveyed streets that agree with each other at every junction."""
    streets = {
        way: Street(way, linear[way].shape, runs, linear[way].mapped)
        for way, runs in LEVELS.items()
    }
    centres = STRUCTURES["crossroads"]
    join(streets)
    crossroads(streets, centres)
    join(streets, centres)
    return streets


def sheet(samples, satellite):
    """Smooth ground through street samples (x, z, ground level).

    `satellite` is the filtered surface on the solver's grid. It only counts on
    the wooded slope.
    """
    axis = np.arange(COUNT) * STEP - 1000
    gx, gz = np.meshgrid(axis, axis)
    slope = nd.gaussian_filter(sh.contains_xy(HILL, gx, gz).astype(float), 1.5)
    prior = 1e-5 + 0.02 * slope
    target = satellite.copy()
    for area, level in YARDS + FLATS:
        inside = sh.contains_xy(area, gx, gz)
        prior[inside], target[inside] = 1e3, level
    x, z, y = samples.T
    u, v = (x + 1000) / STEP, (z + 1000) / STEP
    i = np.clip(v.astype(int), 0, COUNT - 2)
    j = np.clip(u.astype(int), 0, COUNT - 2)
    fv, fu = v - i, u - j
    n = len(x)
    at = sp.csr_matrix(
        (
            np.r_[(1 - fv) * (1 - fu), (1 - fv) * fu, fv * (1 - fu), fv * fu],
            (
                np.tile(np.arange(n), 4),
                np.r_[
                    i * COUNT + j,
                    i * COUNT + j + 1,
                    (i + 1) * COUNT + j,
                    (i + 1) * COUNT + j + 1,
                ],
            ),
        ),
        shape=(n, COUNT * COUNT),
    )
    one = sp.identity(COUNT)
    bend = sp.diags([1.0, -2.0, 1.0], [0, 1, 2], shape=(COUNT - 2, COUNT))
    step = sp.diags([-1.0, 1.0], [0, 1], shape=(COUNT - 1, COUNT))
    terms = [
        (0.6, sp.kron(one, bend)),
        (0.6, sp.kron(bend, one)),
        (1.2, sp.kron(step, step)),
        (0.02, sp.kron(one, step)),
        (0.02, sp.kron(step, one)),
    ]
    stiff = sum(weight * (m.T @ m) for weight, m in terms) + sp.diags(prior.ravel())
    pull = (prior * target).ravel()
    weight = np.ones(n)
    # Streets on a terrace or in a cut disagree with their neighbours.
    # Let them bend the sheet less, the road beds below fit them exactly.
    for _ in range(6):
        left = (at.T @ sp.diags(weight) @ at + stiff).tocsc()
        ground = spsolve(left, at.T @ (weight * y) + pull)
        weight = 1 / (1 + ((at @ ground - y) / 0.5) ** 2)
    return ground.reshape(COUNT, COUNT)


def samples(streets, spacing=8.0):
    """Ground beside the streets that follow the general level of the plain."""
    rows = []
    for street in streets:
        skip = street.decks + street.banks
        for at, y in street.runs:
            s = np.linspace(at[0], at[-1], max(2, int((at[-1] - at[0]) / spacing) + 1))
            s = s[[not any(a - 8 < v < b + 8 for a, b in skip) for v in s]]
            if street.grade:
                s = s[[any(a <= v <= b for a, b in street.grade) for v in s]]
            if len(s):
                p = sh.get_coordinates(sh.line_interpolate_point(street.line, s))
                rows.append(np.c_[p, np.interp(s, at, y) - BED])
    return np.vstack([*rows, SPOTS])


def fronts(streets, lanes):
    """Ground along streets at grade: x, z, level and half the width.

    `streets` lists surveyed streets with their widths.
    """
    rows = [np.zeros((0, 4))]
    for street, width in streets:
        skip = street.decks + street.banks
        for at, y in street.runs:
            s = np.arange(at[0], at[-1] + 1.5, 3.0)
            s = s[[not any(a - 4 < v < b + 4 for a, b in skip) for v in s]]
            p = sh.get_coordinates(sh.line_interpolate_point(street.line, s))
            half = np.zeros(len(s)) + road_survey.halves(street.way, p, width)
            rows.append(np.c_[p, np.interp(s, at, y) - BED, half])
    for lane in lanes:
        p = sh.get_coordinates(sh.line_interpolate_point(lane.line, lane.at))
        rows.append(np.c_[p, lane.level, np.full(len(p), lane.core)])
    return np.vstack(rows)


def beside(ridge, points, s):
    """Metres out for one metre down at points with the chainages `s`."""
    pitch = np.full(len(s), ridge.pitch)
    if not ridge.walls:
        return pitch
    a, b = (
        sh.get_coordinates(
            sh.line_interpolate_point(
                ridge.line, np.clip(s + step, 0, ridge.line.length)
            )
        )
        for step in (-0.5, 0.5)
    )
    (tx, tz), (px, pz) = (b - a).T, (sh.get_coordinates(points) - (a + b) / 2).T
    right = tx * pz - tz * px > 0
    for start, end, side in ridge.walls:
        pitch[(s >= start) & (s <= end) & (right == (side == "right"))] = WALL
    return pitch


def around(ridge, x, z, reach):
    """Grid cells near a line: indices, distance to the kerb, level and slope there.

    `reach` is the distance from the centre line up to which cells count.
    """
    grid = x[0, 1] - x[0, 0]
    x0, z0, x1, z1 = np.array(ridge.line.bounds) + 1000
    i0, j0 = (max(0, int((v - reach) / grid)) for v in (z0, x0))
    i1, j1 = (max(0, int((v + reach) / grid) + 2) for v in (z1, x1))
    points = sh.points(x[i0:i1, j0:j1], z[i0:i1, j0:j1])
    gap = sh.distance(ridge.line, points)
    i, j = np.nonzero(gap < reach)
    s = sh.line_locate_point(ridge.line, points[i, j])
    end = ridge.line.length - 0.01
    keep = ~((ridge.ends[0] & (s < 0.01)) | (ridge.ends[1] & (s > end)))
    i, j, s = i[keep], j[keep], s[keep]
    pitch = beside(ridge, points[i, j], s)
    gap = gap[i, j] - np.interp(s, ridge.at, ridge.level * 0 + ridge.core)
    return i + i0, j + j0, gap, np.interp(s, ridge.at, ridge.level), pitch


def beds(bank, x, z, ridges, hold=None):
    """Fit banks and cuttings to roads and levees.

    The ground meets each line at its own level across the carriageway and the
    verge, then falls or rises beside it by one metre in `pitch` metres, or at
    once at a surveyed retaining wall. Two lines closer together than that share
    the height between their kerbs. Under a higher road the lower one keeps its
    level.
    The banks leave out the cells to `hold`, the ground below buildings.
    """
    low, high = np.full(bank.shape, -np.inf), np.full(bank.shape, np.inf)
    # Distance to the kerb of the line that sets each limit, and its level.
    over, under, top, foot = (np.zeros(bank.shape) for _ in range(4))
    for r in ridges:
        reach = np.max(r.core) + r.verge + 17 * r.pitch
        i, j, gap, y, pitch = around(r, x, z, reach)
        if hold is not None:
            free = (gap <= r.verge) | ~hold[i, j]
            i, j, gap, y, pitch = (v[free] for v in (i, j, gap, y, pitch))
        for limit, away, road, rise in ((low, over, top, -1), (high, under, foot, 1)):
            now = y + rise * np.maximum(0, gap - r.verge) / pitch
            k = (now - limit[i, j]) * rise < 0
            hit = i[k], j[k]
            limit[hit] = now[k]
            away[hit] = np.maximum(0, gap[k])
            road[hit] = y[k]
    clash = low > high
    share = under / np.maximum(over + under, 0.01)
    return np.where(clash, foot + (top - foot) * share, np.clip(bank, low, high))


def square(bank, x, z):
    """Finish yards up to their walls, where the smooth sheet leaves a slope."""
    for (area, level), edge in zip(FLATS, EDGES, strict=True):
        if edge:
            inside = sh.contains_xy(area, x, z)
            limit = {"cut": np.minimum, "fill": np.maximum}[edge]
            bank[inside] = limit(bank[inside], level)
    return bank


def mounds(bank, x, z):
    """Raise the planted banks that the satellite surface smooths away."""
    for line, crest, top, pitch in MOUNDS:
        x0, z0, x1, z1 = line.buffer(top + 4 * pitch).bounds
        inside = (x >= x0) & (x <= x1) & (z >= z0) & (z <= z1)
        points = sh.points(x[inside], z[inside])
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(crest[:, :2], axis=0).T))]
        level = np.interp(sh.line_locate_point(line, points), s, crest[:, 2])
        gap = sh.distance(line, points)
        bank[inside] = np.maximum(
            bank[inside], level - ORIGIN_Y - np.maximum(gap - top, 0) / pitch
        )
    return bank


def pave(bank, x, z, streets):
    """Lay one bed below the toll plaza, which is far wider than its two lines.

    Its surface runs straight between both directions, so no bank of a single
    lane may rise through it. The ground beside it falls or rises by one metre
    in three.
    """
    area = toll.outline()
    x0, z0, x1, z1 = (np.array(area.bounds) + 1000) / (x[0, 1] - x[0, 0])
    part = slice(int(z0) - 16, int(z1) + 17), slice(int(x0) - 16, int(x1) + 17)
    points = np.c_[x[part].ravel(), z[part].ravel()]
    (a, ya), (b, yb) = (nearest(streets, ways, points) for ways in toll.SURVEY["lanes"])
    across = b - a
    share = ((points - a) * across).sum(1) / np.maximum((across**2).sum(1), 1)
    level = ya + (yb - ya) * np.clip(share, 0, 1) - BED
    gap = sh.distance(area, sh.points(points))
    # A bank begins one cell outside the kerb, or it would show through.
    low, high = level - gap / 3, level + np.maximum(0, gap - 2.5) / 3
    bank[part] = np.clip(
        bank[part], *(v.reshape(bank[part].shape) for v in (low, high))
    )
    return bank


def nearest(streets, ways, points):
    """Closest place on a group of lanes and the road level there."""
    best = np.full(len(points), np.inf)
    place, level = np.zeros((len(points), 2)), np.zeros(len(points))
    for way in ways:
        line = streets[way].line
        s = sh.line_locate_point(line, sh.points(points))
        q = sh.get_coordinates(sh.line_interpolate_point(line, s))
        gap = np.hypot(*(q - points).T)
        y = streets[way].level(q)
        hit = (gap < best) & np.isfinite(y)
        best[hit], place[hit], level[hit] = gap[hit], q[hit], y[hit]
    if not np.isfinite(best).all():
        raise ValueError(f"no surveyed level on the toll lanes {ways} for some cells")
    return place, level


def ease(at, level, grade):
    """Cut into the steep parts of a path and fill below them, up to one gradient."""
    top, foot = level.copy(), level.copy()
    for k in (1, -1):
        rise = np.abs(at - at[::k][0])[::k] * grade
        top[::k] = np.maximum.accumulate(top[::k] + rise) - rise
        foot[::k] = np.minimum.accumulate(foot[::k] - rise) + rise
    return (top + foot) / 2


def meet(ridges, reach=15):
    """Bring the ends of paths to the level of the path they run into.

    Paths that end at the same place share the mean of their levels.
    """
    tree = sh.STRtree([r.line for r in ridges])
    joints = []
    for k, r in enumerate(ridges):
        for end in (0, -1):
            p = sh.get_point(r.line, end)
            near = [int(i) for i in tree.query(p, "dwithin", 0.7) if i != k]
            at = [sh.line_locate_point(ridges[i].line, p) for i in near]
            through = [
                (i, s)
                for i, s in zip(near, at, strict=True)
                if 1 < s < ridges[i].line.length - 1
            ]
            joints.append((r, end, through[:1], list(zip(near, at, strict=True))))
    for _ in range(4):
        for r, end, through, ends in joints:
            levels = [
                np.interp(s, ridges[i].at, ridges[i].level) for i, s in through or ends
            ]
            if not levels:
                continue
            level = levels[0] if through else np.mean([r.level[end], *levels])
            away = np.abs(r.at - r.at[end])
            r.level[:] += (level - r.level[end]) * np.clip(1 - away / reach, 0, 1)


def bench(bank, ridges, hold):
    """Make the ground level across paths hardly wider than one cell.

    The cell corners around the centre line and both edges of each path share
    the height that is missing there, up to half a metre. Those in `hold` stay
    as they are, and so does a steep step beside a path.
    """
    n = len(bank)
    places, level = [], []
    for r in ridges:
        s = np.arange(0, r.line.length, 1.2)
        p, q = (
            sh.get_coordinates(sh.line_interpolate_point(r.line, s + step))
            for step in (0, 0.1)
        )
        edge = np.interp(s, r.at, r.level * 0 + r.core) + r.verge
        side = (q - p)[:, ::-1] * (-10, 10) * edge[:, None]
        for k in (-1, 0, 1):
            places.append(p + side * k)
            level.append(np.interp(s, r.at, r.level))
    place, level = (np.vstack(places) + 1000) * (n - 1) / 2000, np.hstack(level)
    inside = ((place > 0) & (place < n - 1)).all(axis=1)
    place, level = place[inside], level[inside]
    corner = place.astype(int)
    (u, v), (j, i) = (place - corner).T, corner.T
    weight = np.r_[(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]
    node = np.r_[i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1]
    row = np.tile(np.arange(len(level)), 4)
    share = sp.csr_array((weight, (row, node)), shape=(len(level), n * n))
    flat = bank.ravel()
    near = np.abs(level - share @ flat) < 0.8
    share, level = share[near], level[near]
    # No corner goes beyond the levels of the paths next to it.
    near = share.tocoo()
    top, foot = np.full(n * n, -np.inf), np.full(n * n, np.inf)
    np.maximum.at(top, near.col, level[near.row])
    np.minimum.at(foot, near.col, level[near.row])
    low = np.clip(foot - 0.06 - flat, -0.5, 0)
    high = np.clip(top + 0.06 - flat, 0, 0.5)
    pull = ~hold.ravel() / np.maximum(share.sum(axis=0), 1)
    change = np.zeros_like(flat)
    for _ in range(50):
        change += pull * (share.T @ (level - share @ (flat + change)))
        change = np.clip(change, low, high)
    return (flat + change).reshape(bank.shape)


def clear(bank, x, z, ridges, mouths=()):
    """Cut the ground where a coarse cell would show through a road surface.

    Further out, the bank of a lower road stops at the level of a carriageway
    that rests on the cell, the lowest where two overlap, so it never leaves
    its neighbour over a pit. Beside a retaining wall it rises as steeply as
    the wall does in `beds`, from a cell diagonal out. Within a cell and a half
    of the kerb that sets the cut the lower road keeps it, or the ground would
    rise through its edge between the grid points. Only the floor inside the mouth of an underpass
    goes below a road above it.
    """
    floor = np.full(bank.shape, np.inf)
    for r in ridges:
        i, j, gap, y, _ = around(r, x, z, np.max(r.core))
        on = gap <= 0
        np.minimum.at(floor, (i[on], j[on]), y[on])
    for r in mouths:
        i, j, gap, _, _ = around(r, x, z, np.max(r.core))
        floor[i[gap <= 0], j[gap <= 0]] = np.inf
    cut = bank.copy()
    near = np.zeros(bank.shape, dtype=bool)
    for r in (*ridges, *mouths):
        i, j, gap, y, pitch = around(r, x, z, np.max(r.core) + 9)
        # one metre up for each metre out from 1.2 m. Beside a retaining wall the ground rises as steeply as it does in
        # `beds`, but only from `WALL_ROOM` out: grid points nearer than that stay at the level of the asphalt, or
        # the ground would rise through the drawn road between two grid points.
        wall = pitch == WALL
        room, slope = np.where(wall, WALL_ROOM, 1.2), np.where(wall, 1 / WALL, 1.0)
        level = y + np.maximum(0, gap - room) * slope
        lower = level < cut[i, j]
        i, j, gap, level = i[lower], j[lower], gap[lower], level[lower]
        cut[i, j] = level
        near[i, j] = gap <= 1.5 * (x[0, 1] - x[0, 0])
    floor[np.isinf(floor) | near] = -np.inf
    bank[:] = np.maximum(cut, np.minimum(bank, floor))
