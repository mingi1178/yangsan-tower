"""Surveyed paths along Yangsancheon and Dabangcheon.

Centre lines, widths and the changing surfaces were read from the aerial
picture, the decks of the footbridges from road-view pictures. The crest paths
of Yangsancheon step down beside the expressway and the bridges and pass below
the girders. Some paths are missing on the source map, they are listed under
`added`. All levels in the data file are metres above sea level.
"""

import json

import numpy as np
import shapely as sh
from shapely.ops import substring

from . import road_survey
from .geo import Feature
from .ledger import SCHEDULES
from .relief import ORIGIN_Y, Ridge, chainages

SURVEY = json.loads((SCHEDULES / "riverside-walks.json").read_text())
DECKS, BESIDE, LINKS, BEDS, WIDTHS, SURFACES = (
    {int(way): row for way, row in SURVEY[kind].items()}
    for kind in ("decks", "beside", "links", "beds", "widths", "surfaces")
)
TRACES = {int(way): sh.LineString(p) for way, p in SURVEY["traces"].items()}
GROUND = SURVEY["ground"]  # bare soil and sand beside the paths
GROUNDED = SURVEY["grounded"]  # pavements on the approach banks
KERB = 0.12  # pavement above the carriageway beside it
SUN = 0.93  # daylight in the model brightens a colour by about this much
ADDED = []
OVER = set()  # paths whose paving runs on past a branch
for row in SURVEY["added"]:
    kind = "steps" if row.get("steps") else "footway"
    ADDED.append(Feature(row["id"], {"highway": kind}, sh.LineString(row["points"])))
    WIDTHS[row["id"]] = row["width"]
    SURFACES[row["id"]] = row["surface"]
    if row.get("over"):
        OVER.add(row["id"])


def shade(tone):
    """Colour on the aerial picture as a number, without the daylight."""
    red, green, blue = (round(int(tone[k : k + 2], 16) * SUN) for k in (1, 3, 5))
    return red << 16 | green << 8 | blue


# Paving, its border on both sides and the bare soil beside it.
COLORS = {
    name: [shade(tone) if tone else None for tone in (*tones, None, None)[:3]]
    for name, tones in SURVEY["colors"].items()
}
SOIL = {COLORS[name][0]: COLORS[name][2] for name in COLORS if COLORS[name][2]}


def ways(linear):
    """Mapped ways, and the riverside paths that the map lacks."""
    return [w for w in linear.values() if w.id not in SURVEY["omit"]] + ADDED


def on_deck(way):
    """The footway lies on the deck of a measured bridge."""
    return way not in GROUNDED and "deck" in road_survey.ROADS.get(BESIDE.get(way), {})


def route(way, line):
    """Centre line of a path as measured on the aerial picture."""
    if on_deck(way):
        return road_survey.pavement(BESIDE[way], line)
    return TRACES.get(way, line)


def open_railings(roads):
    """Interrupt the railing of a bridge where a stair or a ramp meets it."""
    lines = {r["id"]: sh.LineString([p[::2] for p in r["points"]]) for r in roads}
    for r in roads:
        if "deck" in r.get("marks", {}):
            ends = [
                lines[way] for way, (street, _) in LINKS.items() if street == r["id"]
            ]
            r["marks"] = {**r["marks"], "gaps": road_survey.openings(r["id"], ends)}


def paving(way, line, points):
    """Add a vertex wherever the surface changes, and list the runs.

    Each run holds the index of its first vertex and the colour, if need be also
    the colour of a border on both sides and a width of its own. `points` lie
    along a part of `line`.
    """
    s = sh.line_locate_point(line, sh.points(points))
    rows = SURFACES[way]
    start = sh.line_locate_point(line, sh.points([row[:2] for row in rows]))
    start[0] = min(start[0], s[0])
    # Keep the last change before this part, and all changes along it.
    first = np.searchsorted(start, s[0], side="right") - 1
    runs = []
    for at, (*_, name, width) in zip(
        start[first:], map(sized, rows[first:]), strict=True
    ):
        if at < s[-1] - 0.5:
            tone, border, _ = COLORS[name]
            more = [border, width] if width else [border] if border else []
            runs.append((max(at, s[0]), [tone, *more]))
    new = [at for at, _ in runs if np.abs(s - at).min() > 0.3]
    extra = sh.get_coordinates(sh.line_interpolate_point(line, new))
    points = np.insert(points, np.searchsorted(s, new), extra, axis=0)
    s = np.sort(np.r_[s, new])
    return points, [[int(np.abs(s - at).argmin()), *tones] for at, tones in runs]


def sized(row):
    """Place, surface and own width of a run."""
    return row if len(row) == 4 else [*row, None]


def narrowest(way, width):
    """Clear width along the whole path."""
    return min([width, *(row[3] for row in SURFACES.get(way, []) if len(row) == 4)])


def halves(way, line, points):
    """Half the width of a path at places along its line."""
    rows = [sized(row) for row in SURFACES[way]]
    start = sh.line_locate_point(line, sh.points([row[:2] for row in rows]))
    at = sh.line_locate_point(line, sh.points(points))
    k = np.maximum(np.searchsorted(start, at, side="right") - 1, 0)
    return np.array([row[3] or WIDTHS[way] for row in rows])[k] / 2


def levels(line, table):
    table = np.array(table)
    return chainages(line, table[:, :2]), table[:, 2] - ORIGIN_Y


def deck(way, points, base, streets):
    """Surface of a footbridge or of the pavement beside a road bridge."""
    line = sh.LineString(points)
    s = sh.line_locate_point(line, sh.points(points))
    if way in DECKS:
        return np.interp(s, *levels(line, DECKS[way]))
    if way in BESIDE:
        kerb = road_survey.PAVEMENT if on_deck(way) else KERB
        level = streets[BESIDE[way]].level(points, reach=40) + kerb
        return np.where(np.isfinite(level), level, base)
    if way in LINKS:
        # A ramp or a stair between the bridge and the ground.
        street, end = LINKS[way]
        kerb = road_survey.PAVEMENT if street in road_survey.ROADS else KERB
        top = streets[street].level(points[[end]], reach=40)[0] + kerb
        part = s / s[-1] if end else 1 - s / s[-1]
        return base + (top - base) * part
    return None


def ridges(lines):
    """Ground below the surveyed paths, level across each of them."""
    lines = lines | {path.id: path for path in ADDED}
    for way, runs in BEDS.items():
        line = route(way, lines[way].shape)
        for run in runs:
            at, y = levels(line, run)
            yield Ridge(
                substring(line, at[0], at[-1]),
                at - at[0],
                y,
                narrowest(way, WIDTHS[way]) / 2,
                0.6,
                1.7,
            )
