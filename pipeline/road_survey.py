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
DASH_LONGEST = 5.0  # longest accepted dash period, in paints
# A drive row (the centre of a car lane) stays this far from the kerb on its side.
DRIVE_MARGIN = 1.0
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
    # Inside the surveyed 금오15길 255562453 by 0.4 m (its half-width at the start is 6.4 m, the lamp stands 6.0 m from the old line), the walk ends 11 m before. Unresolved.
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
        # A period over 5 x paint is no lane dash either; NaN, infinity and True are no lengths.
        dash = row["dash"]
        if (
            not isinstance(dash, (list, tuple))
            or len(dash) != 2
            or not all(
                isinstance(v, (int, float))
                and not isinstance(v, bool)
                and np.isfinite(v)
                for v in dash
            )
            or not dash[0] > 0
            or not DASH_PERIOD * dash[0] <= dash[1] <= DASH_LONGEST * dash[0]
        ):
            fail(
                f"dash {dash!r} must be [paint, period] with period from {DASH_PERIOD} to "
                f"{DASH_LONGEST} x paint (period runs from one paint start to the next); "
                "was [paint, gap] given?"
            )
    elif any(kind == "dash" for kind, *_ in row.get("lines", [])):
        # roadPaint.ts would draw such lines with its own default of [3.4, 8].
        fail("lines have a dash line but the way has no dash value")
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
    for side, rows in row.get("drive", {}).items():
        stations = [s for s, _ in rows]
        if (
            not stations
            or np.any(np.diff(stations) <= 0)
            or stations[0] < 0
            or stations[-1] > row["width"][-1][0]
        ):
            fail(f"drive rows on the {side} must have increasing s inside the road")
        # The lane is a path for cars: its centre must lie between the kerbs, at least DRIVE_MARGIN
        # from each (a car is 1.8 m wide). Today's closest row is 1.29 m from its kerb.
        edge = np.transpose(row["width"])
        for s, offset in rows:
            half = float(np.interp(s, *edge)) / 2
            if not abs(offset) < half - DRIVE_MARGIN:
                fail(
                    f"drive row on the {side} at s {s} is {offset} m off the axis, "
                    f"outside the kerbs or closer than {DRIVE_MARGIN} m to one (half width {half:.2f} m)"
                )
    return used


_used = set().union(*(check(_way, _row) for _way, _row in ROADS.items()))
if _stale := OPEN_LAMPS - _used:
    raise ValueError(
        f"OPEN_LAMPS lists lamps that stand on no open run: {sorted(_stale)}"
    )


# Faces of twin carriageways may overlap by this much (the survey error of two kerbs, 0.2 to 0.3 m each).
FACE_OVERLAP = 0.7
# A deck rim closer to the kerb than this has no pavement (the generator cuts it back to the kerb).
BARE_RIM = 0.05
# Two decks are twins where their kerb faces run side by side, this close, for this many metres.
TWIN_NEAR, TWIN_LENGTH = 3.0, 20.0
# Where two carriageways count as one level: the tolerance transport.ts `sunk` uses, and the tolerance
# profiles.py uses for mapped mouths. Furniture or a height step is only reported beyond this run (m).
SAME_LEVEL, LEVEL_REACH = 0.12, 1.75
FURNITURE_RUN, STEP_RUN = 3.0, 10.0
# Furniture the check finds that is accepted: (way, side, what, other way) -> (s from, s to, deepest m inside,
# largest median height step m, reason). A listed pair that is no longer found is reported as stale; a
# found run beyond the limits is reported with the allowed range next to it, so an entry cannot outlive its cause.
# The approach deck of 170417861 rises beside link 229543611 (c045). After the alley job 2a surveyed the link and kept the
# 861 island deck, the deck's left outline and railing (s 49.0-56.0) lie 2.60 m inside the link's outline
# (c045 s 239-246, width 3.7-6.0 m), 0.46 m above it. This is the known alley open item 8 (docs/street-review.md): the two
# surveys put the one island edge in two places, so c045's outline and its closed left kerb run up to 2.6 m under the 861
# deck and the deck hides them. The painted lane is clear (c045's zebra and stop line end 0.1-0.5 m right of the
# railing) and no car path comes within 13 m. Fix later by narrowing the deck rows in r2.py.
# The other link, 707963317 (c037), no longer overlaps the deck after the survey; its old entry is gone.
LEVEL_ALLOWED = {
    (170417861, "left", "railing", 229543611): (
        48.0,
        57.0,
        2.7,
        0.6,
        "alley open item 8: the 861 deck edge hides the c045 outline and left kerb (two surveys of one island edge), painted lane clear",
    ),
    # The paved walk strip beside 468186412 reaches 1.6 m into the ramp 37377942, 1.1 m below it. Not yet
    # compared with a street view (docs/street-review.md, open items).
    (468186412, "left", "walk strip", 37377942): (
        270.0,
        300.0,
        1.7,
        1.2,
        "open: walk over a lower ramp",
    ),
}
# Height tails of two motorway ways whose axes run inside each other with a step of 0.2-0.8 m, where the table of
# road-heights.json ties only the shared nodes: (way, other way) -> (s from, s to of way, largest step m, reason).
# The check reports every other place (a run outside the s range, or a step above the largest allowed here), and a
# stale entry.
STEP_ALLOWED = {
    (37377941, 275739729): (100.0, 140.0, 0.4, "open: tail of the 275739729 merge"),
    (275739729, 37377941): (130.0, 170.0, 0.4, "open: tail of the 37377941 merge"),
    (37377948, 305952974): (110.0, 150.0, 0.95, "open: tail of the 305952974 merge"),
    (305952974, 37377948): (120.0, 155.0, 0.95, "open: tail of the 37377948 merge"),
    (275739729, 468186414): (355.0, 380.0, 0.6, "open: tail of the 468186414 merge"),
    (468186414, 275739729): (705.0, 730.0, 0.6, "open: tail of the 275739729 merge"),
}


def _deck_sides(way):
    """Stations, sides, rim and face points and the direction of the deck sides of a way, every 2 m."""
    row, found = ROADS[way], []
    for side, key in SIDES.items():
        edge = row.get("deck", {}).get(key)
        if not edge:
            continue
        s0 = np.arange(edge[0][0], edge[-1][0], 2.0)
        runs = row["sides"][key]
        kind = np.array(
            [([k for r, k in runs if r <= x + 0.01] or [None])[-1] for x in s0],
            dtype=object,
        )
        s0 = s0[kind == "deck"]
        if not len(s0):
            continue
        t = np.interp(s0, *np.transpose(edge))
        k = side * widths(way, spot(way, s0, 0)) / 2
        c = np.clip(s0, 1.0, AXES[way].length - 1.0)
        ahead = spot(way, c + 0.5, k) - spot(way, c - 0.5, k)
        u = ahead / np.maximum(np.linalg.norm(ahead, axis=1), 1e-9)[:, None]
        found.append((s0, side, t, spot(way, s0, t), spot(way, s0, k), u))
    return found


def carriageway(way):
    """Polygon between the kerbs of a surveyed way."""
    s = np.r_[np.arange(0, AXES[way].length, 1.0), AXES[way].length]
    h = widths(way, spot(way, s, 0)) / 2
    return sh.Polygon([*spot(way, s, -h), *spot(way, s, h)[::-1]]).buffer(0)


def twin_overlaps():
    """Twin carriageways on separate decks must not reach into each other.

    Returns one line for every station where a deck rim that is more than BARE_RIM beyond its own
    kerb lies inside the other carriageway of a twin, or where the two kerb faces overlap by more
    than FACE_OVERLAP. The line names both ways and the station.
    """
    decked = [w for w, r in ROADS.items() if "deck" in r]
    sides = {w: _deck_sides(w) for w in decked}
    area = {w: carriageway(w) for w in decked}
    near = {}
    for a in decked:
        for s0, side, _, _, face, u in sides[a]:
            for b in decked:
                if b == a:
                    continue
                for _, _, _, _, face2, u2 in sides[b]:
                    for i in range(len(s0)):
                        close = np.linalg.norm(face2 - face[i], axis=1) < TWIN_NEAR
                        if np.any(close & (np.abs(u2 @ u[i]) > 0.96)):
                            near.setdefault((a, b), []).append((s0[i], side))
    problems = []
    for (a, b), found in sorted(near.items()):
        found = sorted(set(found))
        if len(found) * 2.0 < TWIN_LENGTH:
            continue
        for s0, side, t, rim, face, _ in sides[a]:
            for i in range(len(s0)):
                if (s0[i], side) not in found:
                    continue
                kerb = sh.Point(face[i])
                gap = area[b].exterior.distance(kerb) * (
                    -1 if area[b].contains(kerb) else 1
                )
                if gap < -FACE_OVERLAP:
                    problems.append(
                        f"road-lanes.json {a} and {b}: kerb faces overlap by {-gap:.2f} m at s {s0[i]:.1f} of {a}"
                    )
                reach = abs(t[i]) - np.linalg.norm(face[i] - spot(a, [s0[i]], [0])[0])
                if reach > BARE_RIM and area[b].contains(sh.Point(rim[i])):
                    problems.append(
                        f"road-lanes.json {a} deck outline enters carriageway {b} by "
                        f"{area[b].exterior.distance(sh.Point(rim[i])):.2f} m at s {s0[i]:.1f} of {a}"
                    )
    return problems


def _runs(found, gap=1.5):
    """Split a sorted list of (s, ...) into runs whose neighbours are at most `gap` apart."""
    runs = []
    for item in sorted(found):
        if runs and item[0] - runs[-1][-1][0] <= gap:
            runs[-1].append(item)
        else:
            runs.append([item])
    return runs


def stale(lines):
    """The stale-allowance lines of a `level_overlaps` result, apart from the places found."""
    return [x for x in lines if x.startswith("road_survey.py")]


def level_overlaps(roads):
    """Furniture and height steps where carriageways lie on each other at one level.

    `roads` are the road dicts of the scene (id, kind, lanes, tunnel, carried, points, widths, marks, edge).
    Part A: for every surveyed road, kerb furniture (warning bands of a deck side, the cap of a rail side),
    railings (the parapet of a closed deck side, the rail of a closed rail side), closed kerbs and the walk strip
    of a closed side that stand more than FACE_OVERLAP inside another carriageway within LEVEL_REACH of their
    height, over FURNITURE_RUN metres. The mouth rule in profiles.py opens most kerbs and walks; the check finds
    the rest.
    Part B: a surveyed motorway or link whose axis runs STEP_RUN metres inside another one with a median height
    step above SAME_LEVEL (and everywhere below LEVEL_REACH): the two asphalts cannot be told apart from above.
    Returns one line per place, naming both ways and the stations, then one line per stale allowance (those start
    with "road_survey.py"; `stale()` splits them off).
    """
    own = {}
    for r in roads:
        p = np.asarray(r["points"], float)
        xz = p[:, ::2]
        along = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(xz, axis=0), axis=1))]
        own[r["id"]] = (r, xz, p[:, 1], along)
    ways = [
        r
        for r in roads
        if r.get("lanes", 0) > 0 and not r.get("tunnel") and not r.get("carried")
    ]
    area, line = {}, {}
    for r in ways:
        xz = own[r["id"]][1]
        line[r["id"]] = sh.LineString(xz)
        if r.get("widths") and r.get("marks"):
            area[r["id"]] = footprint(xz, r["widths"])
        else:
            area[r["id"]] = line[r["id"]].buffer(r["width"] / 2, cap_style="flat")
    ids = list(area)
    tree = sh.STRtree([area[w] for w in ids])

    def height(w, pts):
        return np.interp(
            sh.line_locate_point(line[w], sh.points(pts)), own[w][3], own[w][2]
        )

    problems, seen, step_seen = [], set(), set()
    # Part A
    for r in roads:
        if not (r.get("widths") and r.get("marks")):
            continue
        way, (_, xz, y, along) = r["id"], own[r["id"]]
        marks, edge = r["marks"], r.get("edge")
        total = along[-1]
        s = np.unique(np.r_[np.arange(0, total, 1.0), total])
        seg = np.clip(np.searchsorted(along, s, side="right") - 1, 0, len(xz) - 2)
        ahead = xz[seg + 1] - xz[seg]
        u = ahead / np.maximum(np.linalg.norm(ahead, axis=1), 1e-9)[:, None]
        right = np.column_stack([-u[:, 1], u[:, 0]])
        centre = np.column_stack([np.interp(s, along, xz[:, k]) for k in (0, 1)])
        half = np.interp(s, along, r["widths"]) / 2
        level = np.interp(s, along, y)
        for side, key in SIDES.items():
            runs = marks.get("sides", {}).get(key, [[0, "walk"]])
            kind = np.array(
                [([k for a, k in runs if a <= x + 0.01] or ["walk"])[-1] for x in s],
                dtype=object,
            )
            closed = np.array(
                [
                    (15 if edge is None else edge[i]) & (1 if side < 0 else 2) != 0
                    for i in seg
                ]
            )
            deck = marks.get("deck", {}).get(key)
            row = np.abs(np.interp(s, *np.transpose(deck))) if deck else half
            bare = (kind == "deck") & (row - half < BARE_RIM)
            banded = np.zeros(len(s), bool)
            for i, (a, k) in enumerate(runs):
                b = runs[i + 1][0] if i + 1 < len(runs) else total
                mid = (a + b) / 2
                if k == "deck" and b - a >= 1 and not bare[np.abs(s - mid).argmin()]:
                    banded |= (s >= a - 1e-6) & (s <= b + 1e-6)
            kerb = banded | ((kind == "rail") & closed)
            rim = np.where(kind == "deck", np.maximum(row, half + 0.5), half + 0.42)
            fence = closed & (((kind == "deck") & ~bare) | (kind == "rail"))
            for what, on, offs in (
                ("kerb furniture", kerb, [half + 0.21]),
                ("railing", fence, [rim]),
                ("closed kerb", (kind == "kerb") & closed, [half + 0.15]),
                ("walk strip", (kind == "walk") & closed, [half + 0.3, half + 2.6]),
            ):
                hits = {}
                for off in offs:
                    pts = centre + right * (side * off)[:, None]
                    for i in np.flatnonzero(on):
                        for j in tree.query(sh.Point(pts[i]), predicate="within"):
                            w = ids[j]
                            if w == way:
                                continue
                            depth = area[w].boundary.distance(sh.Point(pts[i]))
                            dy = level[i] - float(height(w, pts[i : i + 1])[0])
                            if depth > FACE_OVERLAP and abs(dy) < LEVEL_REACH:
                                hits.setdefault(w, []).append((s[i], depth, dy))
                for w, found in sorted(hits.items()):
                    ok = LEVEL_ALLOWED.get((way, key, what, w))
                    if ok:
                        seen.add((way, key, what, w))
                    for run in _runs(found):
                        if (
                            ok
                            and ok[0] <= run[0][0]
                            and run[-1][0] <= ok[1]
                            and max(d for _, d, _ in run) <= ok[2]
                            and float(np.median([abs(v) for *_, v in run])) <= ok[3]
                        ):
                            continue
                        if run[-1][0] - run[0][0] + 1 >= FURNITURE_RUN:
                            problems.append(
                                f"road-lanes.json {way} {key} {what} stands "
                                f"{max(d for _, d, _ in run):.2f} m inside carriageway {w} "
                                f"at s {run[0][0]:.1f}-{run[-1][0]:.1f} of {way}, "
                                f"{np.median([v for *_, v in run]):+.2f} m above it"
                                + (
                                    f" (allowed: s {ok[0]:.0f}-{ok[1]:.0f}, depth {ok[2]:.2f} m, "
                                    f"median step {ok[3]:.2f} m)"
                                    if ok
                                    else ""
                                )
                            )
    # Part B
    motor = [
        r
        for r in roads
        if r["kind"] in ("motorway", "motorway_link")
        and r.get("widths")
        and r.get("marks")
        and not r.get("tunnel")
        and not r.get("carried")
    ]
    for a in motor:
        _, xz, y, along = own[a["id"]]
        s = np.unique(np.r_[np.arange(0, along[-1], 1.0), along[-1]])
        seg = np.clip(np.searchsorted(along, s, side="right") - 1, 0, len(xz) - 2)
        ahead = xz[seg + 1] - xz[seg]
        u = ahead / np.maximum(np.linalg.norm(ahead, axis=1), 1e-9)[:, None]
        right = np.column_stack([-u[:, 1], u[:, 0]])
        centre = np.column_stack([np.interp(s, along, xz[:, k]) for k in (0, 1)])
        inset = np.maximum(np.interp(s, along, a["widths"]) / 2 - 1.0, 0)
        level = np.interp(s, along, y)
        for b in motor:
            if b is a:
                continue
            inner = area[b["id"]].buffer(-0.1)
            found = {}
            # The axis and a line 1 m inside each kerb: a step may start only at one edge of the ribbon.
            for off in (0 * inset, -inset, inset):
                pts = centre + right * off[:, None]
                for i in np.flatnonzero(sh.contains_xy(inner, pts[:, 0], pts[:, 1])):
                    dy = level[i] - float(height(b["id"], pts[i : i + 1])[0])
                    if SAME_LEVEL < abs(dy) < LEVEL_REACH:
                        found[s[i]] = (
                            dy if s[i] not in found else max(found[s[i]], dy, key=abs)
                        )
            for run in _runs(sorted(found.items())):
                if run[-1][0] - run[0][0] < STEP_RUN:
                    continue
                allowed = STEP_ALLOWED.get((a["id"], b["id"]))
                if allowed:
                    step_seen.add((a["id"], b["id"]))
                dy = np.array([v for _, v in run])
                if (
                    allowed
                    and allowed[0] <= run[0][0]
                    and run[-1][0] <= allowed[1]
                    and np.abs(dy).max() <= allowed[2]
                ):
                    continue
                problems.append(
                    f"{a['id']} runs inside carriageway {b['id']} at s {run[0][0]:.1f}-{run[-1][0]:.1f} "
                    f"of {a['id']} with a height step of {np.median(dy):+.2f} m (largest {np.abs(dy).max():.2f} m); "
                    f"tie the two heights in data/overrides/road-heights.json"
                    + (
                        f" (allowed: s {allowed[0]:.0f}-{allowed[1]:.0f}, largest {allowed[2]:.2f} m)"
                        if allowed
                        else ""
                    )
                )
    problems += [
        f"road_survey.py LEVEL_ALLOWED {k} no longer finds its pair, remove it"
        for k in sorted(set(LEVEL_ALLOWED) - seen, key=str)
    ]
    problems += [
        f"road_survey.py STEP_ALLOWED {k} no longer finds its pair, remove it"
        for k in sorted(set(STEP_ALLOWED) - step_seen, key=str)
    ]
    return problems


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
        # Only a way that was never surveyed keeps the even offset its caller asked for. A bare 1 or -1
        # means "the surveyed lane on that side" (route(ids, 1)); an unsurveyed way has none to give.
        if not abs(offset) > 1.0:
            raise ValueError(
                f"drive line of way {way}: it has no survey and the offset {offset} is only a side "
                f"(an unsurveyed way needs a lane offset of more than 1 m)"
            )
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

    Returns its chainage, the distance from there to the kerb on the right (kerbM) and the half
    width of the road at the line (halfM): the crossing in front of the line spans the road
    from kerb to kerb, centred on the axis, which lies halfM - kerbM from the driving line.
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
                half = widths(way, [p])[0] / 2
                found.append((abs(s - at), s, half - t, half))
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


if _twins := twin_overlaps():
    raise ValueError("; ".join(_twins[:6]))
