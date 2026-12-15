"""Roads whose kerbs and lanes were measured on the aerial picture.

`road-lanes.json` gives each of these ways a smooth axis midway between its
kerbs, the width between them and everything painted on the carriageway. The
axis replaces the mapped line, which runs up to 2.6 m beside the real middle.
All marks are given by their distance along the axis and the offset to its
right. Ways that continue each other share the ends of their axes, a few
metres from the mapped node at most; other streets keep their mapped ends.
"""

import itertools
import json
import re

import numpy as np
import shapely as sh
from shapely.ops import substring

from .ledger import SCHEDULES

DATA = json.loads((SCHEDULES / "road-lanes.json").read_text())
ROADS = {int(way): row for way, row in DATA["ways"].items()}
AXES = {way: sh.LineString(row["axis"]) for way, row in ROADS.items()}
# Everything that is drawn but not needed for the shape of the road.
MARKS = (
    "dash",
    "lines",
    "edges",
    "zebra",
    "stop",
    "red",
    "arrows",
    "speed",
    "hatch",
    "median",
    "joints",
    "lamps",
    "sides",
    "deck",
)
SIDES = {-1: "left", 1: "right"}
PAVEMENT = 0.2  # footway on a bridge above its carriageway, as in roadDeck.ts
DASH_PERIOD = 1.8  # shortest accepted dash period, in paints
BLEND = 40.0  # metres over which traffic leaves the measured lane before other roads
# Kinds that roadDeck.ts and roadPaint.ts draw. Any other would be drawn wrong.
KINDS = {
    "sides": {"walk", "kerb", "open", "rail", "deck"},
    "median": {"striped", "raised", "planted", "posts", "fence", "rail", "mesh"},
    "lines": {"white", "yellow", "dash", "block"},
    "tints": {"green", "grey"},
}


# Surveyed lamps that stand on an `open` run (asphalt that runs on into the road beside), where
# roadDeck.ts still sets the pole 0.75 m outside the kerb. Looked at in top-down renders; the key
# is (way, side, s to 0.1 m) as stored in road-lanes.json.
OPEN_LAMPS = {
    # Inside slip road 471834058 by 0.74 m (half-width test), no kerb or walk within 12 m to move to. Unresolved.
    (170472136, "left", 133.1),
    # Moved from 148.0 to 146.0 (inside the c011 reading of ±3 m): 0.55 m clear of service road 471335248,
    # which crosses the lamp line at s 150.9; from s 153 to 159 the base would stand in residential road 659270475. Still an open run.
    (279969682, "left", 146.0),
    # Inside residential 255562453 by 0.12 m (nominal half-width), the walk ends 11 m before. Unresolved.
    (279969682, "left", 754.5),
    # Clear of every other carriageway; the walk ended 2.5 m before, so it stays where it was read.
    (612148952, "left", 138.5),
}


def check(way, row):
    """Refuse a misspelt key or kind instead of drawing something else.

    Returns the OPEN_LAMPS keys that this road used.
    """
    used = set()

    def fail(text):
        raise ValueError(f"road-lanes.json {way}: {text}")

    if extra := set(row) - {"lanes", "one", "axis", "width", "drive", *MARKS}:
        fail(f"unknown keys {sorted(extra)}")
    for key in ("sides", "edges", "drive", "lamps", "deck"):
        if extra := set(row.get(key, {})) - set(SIDES.values()):
            fail(f"{key} for no side {sorted(extra)}")
    for side, rows in row.get("sides", {}).items():
        for _, kind in rows:
            if kind not in KINDS["sides"]:
                fail(f"side kind {kind!r}")
            if kind == "deck" and side not in row.get("deck", {}):
                fail(f"no deck outline on the {side}")
    for side, runs in row.get("sides", {}).items():
        edge = row.get("deck", {}).get(side, [])
        for k, (s0, kind) in enumerate(runs):
            s1 = runs[k + 1][0] if k + 1 < len(runs) else row["width"][-1][0]
            if kind == "deck" and (
                len(edge) < 2 or edge[0][0] > s0 + 2 or edge[-1][0] < s1 - 2
            ):
                fail(f"deck outline on the {side} does not cover s {s0}-{s1}")
    for side, lamps in row.get("lamps", {}).items():
        runs = row.get("sides", {}).get(side, [])
        for s in lamps:
            if not 0 <= s <= row["width"][-1][0]:
                fail(
                    f"lamp on the {side} at s {s} is off the road (0 to {row['width'][-1][0]})"
                )
            kind = "walk"
            for s0, value in runs:
                if s0 <= s + 0.01:
                    kind = value
            if kind == "open":
                key = (way, side, round(s, 1))
                if key not in OPEN_LAMPS:
                    fail(
                        f"lamp on the {side} at s {s} stands on an open run; move it onto a closed one or list it in OPEN_LAMPS"
                    )
                used.add(key)
    if "dash" in row:
        # dash is [paint, period]: roadPaint.ts starts a new dash every `period` metres,
        # measured from one paint start to the next. Real lane dashes leave a gap at
        # least as long as the paint (3-4 m every 6-10 m in town, 8-10 m every 19-21 m
        # outside), so a period under 1.8 x paint was almost surely written as [paint, gap].
        dash = row["dash"]
        if (
            not isinstance(dash, (list, tuple))
            or len(dash) != 2
            or not all(isinstance(v, (int, float)) for v in dash)
            or not dash[0] > 0
            or dash[1] < DASH_PERIOD * dash[0]
        ):
            fail(
                f"dash {dash!r} must be [paint, period] with period at least {DASH_PERIOD} x paint "
                "(period runs from one paint start to the next); was [paint, gap] given?"
            )
    for mark in row.get("red", []):
        numbers, tint = mark[:4], mark[4:]
        if len(numbers) != 4 or not all(isinstance(v, (int, float)) for v in numbers):
            fail(f"red row {mark!r} needs 4 numbers")
        if tint and (len(tint) > 1 or tint[0] not in KINDS["tints"]):
            fail(f"red tint {tint!r}")
    for key in ("median", "lines"):
        for kind, _ in row.get(key, []):
            if kind not in KINDS[key]:
                fail(f"{key} kind {kind!r}")
    for shape, *_ in row.get("arrows", []):
        if not shape or not re.fullmatch("U|S?L?R?", shape):
            fail(f"arrow {shape!r}")
    if np.any(np.diff([s for s, _ in row["width"]]) <= 0):
        fail("widths out of order")
    return used


_used = set().union(*(check(_way, _row) for _way, _row in ROADS.items()))
if _stale := OPEN_LAMPS - _used:
    raise ValueError(
        f"OPEN_LAMPS lists lamps that stand on no open run: {sorted(_stale)}"
    )


def axis(way, line):
    """Measured axis of a way, continued by its mapped line beyond the model."""
    core = ROADS[way]["axis"]
    a, b = (line.project(sh.Point(core[k])) for k in (0, -1))
    before = sh.get_coordinates(substring(line, 0, a))[:-1] if a > 3 else []
    after = []
    if line.length - b > 3:
        after = sh.get_coordinates(substring(line, b, line.length))[1:]
    return sh.LineString([*before, *core, *after])


def nominal(way):
    """One width and number of lanes for code that needs no more."""
    s, width = np.transpose(ROADS[way]["width"])
    even = np.interp(np.arange(0, s[-1], 2.0), s, width)
    return round(float(np.median(even)), 2), sum(ROADS[way]["lanes"])


def lanes_inward(way, points, end):
    """Lanes on the left hand of someone who walks into a surveyed two-way road from one end.

    `end` is 0 for the first point of `points` and -1 for the last. The survey counts the lanes
    on its left and its right looking along the chainage. None when the road is not surveyed,
    is one-way, or has the same number on both sides.
    """
    row = ROADS.get(way)
    if not row or row.get("one") or min(row["lanes"]) == 0:
        return None
    left, right = row["lanes"]
    if left == right:
        return None
    first, last = chainage(way, np.asarray(points)[[0, -1]][:, [0, 2]])
    # The chainage runs into the road from this end when it is the smaller of the two.
    inward = first < last if end == 0 else last < first
    return left if inward else right


def chainage(way, points):
    return sh.line_locate_point(AXES[way], sh.points(points))


def widths(way, points):
    return np.interp(chainage(way, points), *np.transpose(ROADS[way]["width"]))


def halves(way, points, width):
    """Half the width between the kerbs at points beside a way."""
    return widths(way, points) / 2 if way in ROADS else width / 2


def spot(way, s, t):
    """Place on a road: distance along the axis and offset to its right."""
    line = AXES[way]
    s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float))
    a, b, p = (
        sh.get_coordinates(
            sh.line_interpolate_point(line, np.clip(s + step, 0, line.length))
        )
        for step in (-0.5, 0.5, 0)
    )
    u = (b - a) / np.linalg.norm(b - a, axis=1)[:, None]
    return p + np.column_stack([-u[:, 1], u[:, 0]]) * t[:, None]


def record(way, points):
    """Fields that a measured road adds to its entry in the scene."""
    row = ROADS[way]
    start = row["axis"][0]
    if np.hypot(*(points[0] - start)) > 1.5:
        raise ValueError(f"The survey of {way} does not start at {points[0]}")
    return {
        "widths": widths(way, points).round(2).tolist(),
        "marks": {key: row[key] for key in MARKS if key in row},
    }


def footprint(points, width, grow=0.0):
    """Area between the kerbs along a run of points."""
    half = np.asarray(width) / 2 + grow
    step = np.diff(points, axis=0)
    step /= np.maximum(np.linalg.norm(step, axis=1), 1e-6)[:, None]
    along = np.vstack([step[0], step[1:] + step[:-1], step[-1]])
    along /= np.linalg.norm(along, axis=1)[:, None]
    side = along[:, ::-1] * [-1, 1] * half[:, None]
    return sh.Polygon([*(points + side), *(points - side)[::-1]]).buffer(0)


def drive(way, points, offset):
    """Offset of the lane that the traffic uses, to the right of the axis.

    A surveyed way must give the drive line for the side asked; an unsurveyed one
    takes the caller's offset.
    """
    if way not in ROADS:
        # Only a way that was never surveyed keeps the even offset its caller asked for.
        return np.full(len(points), float(offset))
    side = SIDES[int(np.sign(offset))]
    lane = ROADS[way].get("drive", {}).get(side)
    if not lane:
        raise ValueError(
            f"road-lanes.json {way}: asked for the {side} drive line but the survey has none"
        )
    return np.interp(chainage(way, points), *np.transpose(lane))


def blend(curves, ways):
    """Join the measured lanes of one road to the lane of the next.

    Each curve holds x, y, z and the offset from the axis. Roads without a
    survey keep their even offset, so the measured side carries the change.
    """
    for (a, i), (b, j) in itertools.pairwise(zip(curves, ways, strict=True)):
        left, right = i in ROADS, j in ROADS
        if left == right:
            goal = (a[-1, 3] + b[0, 3]) / 2
        else:
            goal = b[0, 3] if left else a[-1, 3]
        for curve, end, measured in ((a, -1, left), (b, 0, right)):
            if measured:
                step = np.hypot(*np.diff(curve[:, [0, 2]], axis=0).T)
                s = np.r_[0, np.cumsum(step)]
                near = np.clip(1 - np.abs(s - s[end]) / BLEND, 0, 1)
                curve[:, 3] += (goal - curve[end, 3]) * near


def stop_line(path, ways, at, reach=26.0):
    """Painted stop line that a driving line crosses near the chainage `at`.

    Returns its chainage and the distance from there to the kerb on the right.
    """
    line = sh.LineString(path[:, [0, 2]])
    found = []
    for way in ways:
        row = ROADS.get(way, {})
        for s0, t0, s1, t1 in row.get("stop", []):
            side = 1 if row.get("one") or t0 + t1 > 0 else -1
            slope = (s1 - s0) / (t1 - t0)
            ends = spot(way, [s0 - slope, s1 + slope], [t0 - 1, t1 + 1])
            cross = line.intersection(sh.LineString(ends))
            if cross.is_empty:
                continue
            p = sh.get_coordinates(cross)[0]
            s = line.project(sh.Point(p))
            a, b = (line.interpolate(v).coords[0] for v in (s - 1, s + 1))
            u, v = chainage(way, [a, b])
            if (v - u) * side > 0 and abs(s - at) < reach:
                t = np.linalg.norm(p - spot(way, [(u + v) / 2], [0])[0])
                found.append((abs(s - at), s, widths(way, [p])[0] / 2 - t))
    return min(found)[1:] if found else None


def pavement(way, line):
    """Middle of the raised footway between the kerb and the edge of a bridge."""
    row, axis = ROADS[way], AXES[way]
    s = sh.line_locate_point(axis, sh.points(line.coords))
    p = sh.get_coordinates(sh.line_interpolate_point(axis, s))
    off = sh.get_coordinates(line) - p
    ahead = spot(way, s, np.ones(len(s))) - p
    side = 1 if np.median((off * ahead).sum(1)) > 0 else -1
    at = np.linspace(s[0], s[-1], max(2, int(abs(s[-1] - s[0]) / 6)))
    edge = np.interp(at, *np.transpose(row["deck"][SIDES[side]]))
    kerb = side * np.interp(at, *np.transpose(row["width"])) / 2
    # The guard rail stands in the first half metre.
    return sh.LineString(spot(way, at, (kerb + side * 0.55 + edge) / 2))


def openings(way, links):
    """Stretches of the outer railing where a stair or a ramp leaves the deck."""
    gaps = {}
    for side, edge in ROADS[way].get("deck", {}).items():
        s, t = np.transpose(edge)
        at = np.arange(s[0], s[-1], 3.0)
        rim = sh.LineString(spot(way, at, np.interp(at, s, t)))
        for line in links:
            cross = rim.intersection(line)
            if not cross.is_empty:
                middle = float(chainage(way, sh.get_coordinates(cross)).mean())
                gaps.setdefault(side, []).append(
                    [round(middle - 1.4, 1), round(middle + 1.4, 1)]
                )
    return gaps
