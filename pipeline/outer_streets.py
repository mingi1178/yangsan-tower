"""Vector extensions of mapped streets outside the interactive 2 km square.

Paths in regional-links are Overture portions of ODbL OpenStreetMap ways.
IDs below refer to the pinned release, not changing remote road numbers.
Elevations and lane counts not on the inner seam are visual estimates.
"""

from collections import defaultdict

import numpy as np
import shapely as sh
from shapely.ops import substring

from .edgeways import SEAMS
from .geo import load, pieces
from .road_survey import ROADS, lanes_inward
from .streets import smoothway
from .valley import RIVER_DECKS
from .walks import COLORS

REGIONS = [
    [-1480, -1480, 1480, 1480],
    [-454, -2404, 1159, -1370],
    [-1480, 1380, -170, 2210],
    [-828, 2112, -239, 2430],
]
PATCH = sh.union_all([sh.box(*p) for p in REGIONS])
# Two surveyed ways that end this close to each other are one corridor, not two border ends.
JOINT = 1.5
CORE = sh.box(-999.971, -999.971, 999.971, 999.971)
AREA = PATCH.difference(CORE)

# Yangsan-daero's split-level passage and the roadway beneath the northern
# guideway are built to a separate profile in municipalApproach.ts.
CITY_HALL = {
    "10d9b7f8",
    "811ccee1",
    "95d8b826",
    "988d3244",
    "a7d0dba8",
    "b0675a69",
    "b9c05ae5",
    "bfff7c45",
    "ce1a9cce",
    "d4117c00",
    "f2868148",
    "f3264a2a",
    "f3c2d4b4",
    "5556e243",
    "d5a4ad3b",
    "eabee8bd",
    "f0b57c48",
    "2bde68ea",
    "b2e13f9a",
    "693f10b7",
}
# The west-bank and east-bank paths continue over a change in source class
# from cycleway to footway on the east (w490344069). Width and pavings, with the
# distance from the start at which each begins, as seen on the aerial picture.
BICYCLES = {
    "80dd3788": (3.1, 5, {0: "concrete"}),
    "fea1fe29": (4.9, 4, {0: "pink"}),
    "1e0d3912": (
        2.9,
        4,
        {
            0: "sky",
            8: "maroon",
            15: "sky",
            64: "maroon",
            68: "sky",
            96: "maroon",
            104: "sky",
            126: "maroon",
        },
    ),
    "8e997888": (3.2, 5, {0: "dust"}),
}
# The wide path on the west bank runs this far east of its mapped line.
PINK = 2.54
# At the stadium the lower red strip is visible west of the line on
# top of the levee (cd2e6fff). Join the existing OSM path to the start
# of 88aca143. The curve below the road deck is occluded in the image.
STADIUM_BANK = [
    (713.4, -2230),
    (676.6, -2180),
    (648.4, -2140),
    (593.0, -2060),
    (563.8, -2020),
    (546.8, -2000),
    (521.6, -1960),
    (516.4, -1950),
    (503.3, -1932),
    (498.2, -1923),
    (494.6, -1910),
    (494.7, -1891.6),
]
DIVIDED = {"a20540c1", "a483eeff", "cc6c7572", "d7d65ce0"}
WIDTHS = {
    "36e022ee": (14.2, 4),  # Yangsanyeok 1-gil, across the short boundary stub
    "137192e5": (14.2, 4),
    "48cb0794": (16.21, 4),
    "56fc3f76": (16.21, 4),
    "933c0d4b": (9.7, 2),
    "11a14500": (11.1, 2),
    "8dc4a60f": (23.87, 6),  # Samil-ro, at the east end of Yeongdae
    "764de330": (13.42, 4),
    "2a74d609": (26.2, 8),
    "6d08c1d6": (26.2, 8),
    "41b2389f": (11.1, 2),
    "1eb70401": (13.2, 4),
}
# Crossings off both abutments of Yeongdae-gyo. Distances from the
# origin (+) or from the far end (-) on the clipped approach in metres.
CROSSINGS = {
    "48cb0794": [-17.71],
    "56fc3f76": [-17.41],
    "933c0d4b": [-13.13],
    "11a14500": [17.97],
    "41b2389f": [-17.54],
    "8dc4a60f": [13.23],
}
# Chainages on the full source paths. One path crosses itself in plan.
# Keep the upper return leg distinct from the low-level motorway exit.
RISE = {
    "1740c543": (9, 113, 220, 363, 8.8),
    "d3fd950a": (292, 426, 538, 648, 8.8),
    "1539bc6a": (361, 397, 464, 508, 3.86),
    "34ce3ba1": (174, 203, 259, 306, 4.39),
    "048c44b3": (295, 383, 451, 530, 5.21),
    "14272b04": (1318, 1404, 1468, 1554, 5.21),
    "104caa36": (0, 11, 32, 65, 2.32),
    "c2d79912": (2, 17, 68, 105, 1.65),
}

# Measured along the raised strand. Keep the footings out of the lower
# carriageways, in particular the returning strand of the PNU loop.
PIERS = {
    "1740c543": [61, 89, 117, 153, 181, 209, 237, 265],
    "d3fd950a": [359, 387, 415, 443, 471, 503, 531, 559, 587],
    "048c44b3": [339, 367, 395, 435, 463],
    "14272b04": [0, 28, 56, 84, 112],
    "1539bc6a": [379, 407, 435, 463],
    "34ce3ba1": [188, 216, 252, 280],
}

# Surveyed roads may end up to this far from the mapped border node that the outer street starts at.
BORDER_REACH = 2.0


def source():
    pieces_by_id = defaultdict(list)
    for uid, kind, width, path in load("regional-links.json.gz"):
        if kind == "rail" or uid[:8] in RIVER_DECKS | CITY_HALL:
            continue
        pieces_by_id[uid[:8]].append((uid, kind, width, path))
    for i, parts in pieces_by_id.items():
        assert len({row[0] for row in parts}) == 1
        if i == "d3fd950a":
            assert len(parts) == 3
            p = parts[0][3][:]
            for row in parts[1:]:
                assert p[-1] == row[3][0]
                p += row[3][1:]
            parts = [(*parts[0][:3], p)]
        for _, kind, width, points in parts:
            line = sh.LineString(np.asarray(points) * 0.1)
            if i == "7404f9a9":  # below-grade centre lanes, not a third carriageway
                continue
            if line.intersects(AREA):
                yield i, kind, width, line


def approach(p, end):
    # The detailed viaduct already carries traffic past the scene edge.
    # Start here only once its beam and parapets have returned to grade.
    s = p.project(sh.Point(end))
    if s > p.length * 0.5:
        p = sh.reverse(p)
        s = p.length - s
    if p.length - s < 3:
        return sh.LineString()
    q = sh.get_coordinates(substring(p, s, p.length))
    q[0] = end
    return sh.LineString(q)


def entries(roads):
    borders = []
    for r in roads:
        if r["tunnel"] or r["id"] in SEAMS:
            continue
        for direction in [1, -1]:
            (x, y, z), (u, _, v) = r["points"][::direction][:2]
            if max(abs(x), abs(z)) < 999:
                continue
            d = np.array([x - u, z - v])
            # The streets beyond the border continue the width found there.
            wide = r.get("widths", [r["width"]])[0 if direction == 1 else -1]
            # Lanes on the left hand of someone who walks from the border into the road.
            inward = lanes_inward(r["id"], r["points"], 0 if direction == 1 else -1)
            borders.append(
                (
                    [x, z],
                    d / np.linalg.norm(d),
                    y,
                    r | {"width": wide, "inward": inward},
                )
            )
    index = sh.STRtree(sh.points([q[0] for q in borders]))

    def match(point, away, is_path):
        d = away - point
        d = d / np.linalg.norm(d)
        matches = []
        for j in index.query(
            sh.Point(point), predicate="dwithin", distance=BORDER_REACH
        ):
            pt, v, _y, r = borders[j]
            if bool(r["lanes"]) == is_path or v @ d < 0.71:
                continue
            # Only a surveyed road may end this far from the mapped node.
            if "widths" not in r and np.linalg.norm(point - pt) > 1.15:
                continue
            matches.append((np.linalg.norm(point - pt) + 1 - v @ d, j))
        if matches:
            _, j = min(matches)
            return *borders[j], j, float(np.linalg.norm(point - borders[j][0]))

    # Every border end as (road way, point), and the surveyed ones, each of which must continue
    # in exactly one outer street.
    match.ends = {j: (b[3]["id"], b[0]) for j, b in enumerate(borders)}
    match.surveyed = {
        j: match.ends[j] for j, b in enumerate(borders) if "widths" in b[3]
    }
    return match


def channel_correction(p, i, profiles):
    # Overture has simplified sections of the levee. Preserve the centreline
    # except where it would run out into water at a bend.
    q = sh.get_coordinates(p.segmentize(3.5))
    if i == "1e0d3912":
        bank = np.interp(
            -q[:, 1],
            1000 + 5 * np.arange(len(profiles[0])),
            np.asarray(profiles[0])[:, 0] * 0.1,
        )
        q[:, 0] = np.minimum(q[:, 0], bank - 4.11)
    if i == "80dd3788":
        bank = -np.interp(
            q[:, 1],
            1000 + 5 * np.arange(len(profiles[2])),
            np.asarray(profiles[2])[:, 0] * 0.1,
        )
        q[:, 0] = np.maximum(q[:, 0], bank + 3.52)
    return sh.LineString(q).simplify(0.154)


def dimensions(i, kind, width):
    if i in BICYCLES:
        w, t, _ = BICYCLES[i]
        return t, w, 0
    if kind in ("pedestrian", "footway", "path", "steps"):
        return 3, width, 0
    if kind.startswith("motorway"):
        return 2, width, -(3 if width > 9 else 2 if width > 7 else 1)
    if i in WIDTHS:
        return 1, *WIDTHS[i]
    if i in DIVIDED:
        return 1, 13.74, -4
    if width < 7:
        return 0, width, 1
    n = 2 if width <= 10.6 else 4 if width <= 15 else 6 if width <= 23 else 8
    return 1, width, n


def street_lines(roads, extended, profiles, claims, winners=None):
    """Yield each outer street. `claims` collects, for every border end, who snapped to it and how
    far its own end was. With `winners` (the claim that stays at each border end), others do not snap."""
    seams = entries(roads)
    claims.surveyed = seams.surveyed
    claims.ends = seams.ends
    ends = {SEAMS[e["id"]][0]: e for e in extended}
    for i, kind, width, original in source():
        road_type, width, lanes = dimensions(i, kind, width)
        line = original
        if i == "8e997888":
            assert sh.Point(line.coords[-1]).distance(sh.Point(726.5, -2245.7)) < 0.1
            line = sh.LineString([*line.coords, *STADIUM_BANK])
        elif i == "fea1fe29":
            line = sh.offset_curve(line, -PINK)
        end = ends.get(i)
        if end:
            line = approach(line, np.array(end["points"][-1])[::2])
            width, lanes = end["w"], -end["lanes"]
        # A polygon overlay will node even a completely contained loop.
        # Preserve its continuous chainage through the two crossings in plan.
        inside = line if AREA.covers(line) else line.intersection(AREA)
        for n, p in enumerate(pieces(inside, "LineString")):
            if p.length < 1.38 and i != "0e54bc57":
                continue
            if i in ("1e0d3912", "80dd3788"):
                p = channel_correction(p, i, profiles)
            pts = sh.get_coordinates(p)
            start, finish, left = None, None, None
            for d in (1, -1):
                span = pts[::d]
                hit = seams(span[0], span[1], road_type >= 3)
                if not hit:
                    continue
                xy, _, y, r, border, gap = hit
                who = (i, n, d)
                claims.setdefault(border, []).append((gap, who))
                if winners is not None and winners.get(border) != who:
                    continue
                span[0] = xy
                if d == 1:
                    start = (r["id"], y)
                else:
                    finish = (r["id"], y)
                width = r["width"]
                lanes = r["lanes"] * (-1 if r["one"] else 1)
                # Count the lanes left of the path's own direction. The path starts at the
                # border when d is 1 and walks away from the road, so its left is the road's right.
                left = r["inward"] and (lanes - r["inward"] if d == 1 else r["inward"])
                if lanes and width >= 8:
                    road_type = 1
            p = sh.remove_repeated_points(sh.LineString(pts), tolerance=0.16)
            # Two sub-width jogs would reverse the inner curb at a bend.
            if i == "5acd40e3":
                p = sh.LineString([p.coords[0], *p.coords[2:]])
            if i == "0ef902dd":
                p = p.simplify(1.87)
            if road_type in (1, 2, 4, 5) or i == "0ef902dd":
                p = smoothway(p)
            p = p.simplify(0.092)
            record = {"id": i, "k": road_type, "w": width, "n": lanes}
            # An uneven split puts the centre line between the two groups of lanes, not mid-way.
            if left and lanes > 0 and left * 2 != lanes:
                record["l"] = left
            if i in BICYCLES:
                record["c"] = [[s, COLORS[c][0]] for s, c in BICYCLES[i][2].items()]
            if start:
                record["start"] = start
            if finish:
                record["end"] = finish
            if end:
                record["seam"] = end["id"]
            if i in RISE:
                lo, a, b, hi, rise = RISE[i]
                # Cut only the approach into the visible region. Preserve
                # source distance through the self-intersection at the ramp.
                at = original.project(sh.Point(p.coords[0]))
                record["rise"] = [round(s - at, 2) for s in (lo, a, b, hi)] + [rise]
                if i in PIERS:
                    record["piers"] = PIERS[i]
            yield record, p


def clear_piers(network, tree):
    """Slide the footings of a raised strand out of any other street's carriageway.

    A surveyed road is wider than the mapped one it replaced (the 16 m EAST deck beside
    two 11.8 m strands), so a footing set by hand may now stand inside it. Each footing
    moves the least distance, up to 14 m and never nearer than 20 m to its neighbour,
    to a place 1.5 m clear of every other street; none is dropped.
    """
    for i, (r, line) in enumerate(network):
        piers = r.get("piers")
        if not piers:
            continue

        def clear(d, line=line, i=i):
            base = line.interpolate(d)
            return all(
                k == i or network[k][1].distance(base) > network[k][0]["w"] / 2 + 1.55
                for k in tree.query(base, predicate="dwithin", distance=20)
            )

        moved = list(piers)
        for n, d in enumerate(piers):
            if clear(d):
                continue
            for step in range(1, 15):
                for e in (d - step, d + step):
                    near = [moved[m] for m in (n - 1, n + 1) if 0 <= m < len(moved)]
                    if (
                        0 <= e <= line.length
                        and clear(e)
                        and all(abs(e - q) >= 20 for q in near)
                    ):
                        moved[n] = e
                        break
                else:
                    continue
                break
            else:
                raise ValueError(
                    f"No room for the footing at {d} of outer street {r['id']}"
                )
        r["piers"] = moved
        for before, after in zip(piers, moved, strict=True):
            if before != after:
                print(f"Outer street {r['id']}: footing at {before} moved to {after}")


def leaving_roads(roads):
    """The surveyed ways that leave the model, one id per border end.

    An end counts from 990 m, not 999: an end that a survey shortened by a little must not
    escape the check. entries() takes only ends from 999 m, so an end between 990 and 999 m
    that another surveyed way's end meets within JOINT m is a joint of one corridor (a short
    stub drawn from the border), not a border end, and is left out."""
    ends = [
        (r["id"], end)
        for r in roads
        if r["id"] in ROADS and not r["tunnel"] and r["id"] not in SEAMS
        for end in (r["points"][0], r["points"][-1])
    ]
    leaving = []
    for way, end in ends:
        reach = max(abs(end[0]), abs(end[2]))
        if reach < 990:
            continue
        if reach < 999 and any(
            other != way and np.hypot(end[0] - q[0], end[2] - q[2]) <= JOINT
            for other, q in ends
        ):
            continue
        leaving.append(way)
    return sorted(leaving)


class Claims(dict):
    surveyed: dict
    ends: dict


def street_network(roads, extended, profiles):
    claims = Claims()
    network = list(street_lines(roads, extended, profiles, claims))
    # Only the closest piece stays attached to a border end.
    winners = {border: min(who)[1] for border, who in claims.items()}
    if any(len(who) > 1 for who in claims.values()):
        again = Claims()
        network = list(street_lines(roads, extended, profiles, again, winners))
    for border, who in claims.items():
        way, point = claims.ends[border]
        for gap, (street, piece, _) in sorted(who)[1:]:
            print(
                f"Border end of way {way} at {np.round(point, 2).tolist()}: "
                f"outer street {street} piece {piece} ({gap:.2f} m away) left unattached"
            )
    # The guard checks exactly the surveyed roads that leave the model: a renamed key cannot empty it.
    leaving = leaving_roads(roads)
    checked = sorted(way for way, _ in claims.surveyed.values())
    if not leaving or checked != leaving:
        raise ValueError(
            f"Surveyed border ends checked {checked}, but surveyed roads leave at {leaving}"
        )
    # Each surveyed border end continues in exactly one outer street, which ends on it.
    for way, point in claims.surveyed.values():
        attached = [
            r["id"]
            for r, line in network
            for key, c in (("start", line.coords[0]), ("end", line.coords[-1]))
            if key in r
            and r[key][0] == way
            and np.linalg.norm(np.array(c) - point) < 0.01
        ]
        if len(attached) != 1:
            raise ValueError(
                f"Surveyed way {way} ends at {np.round(point, 2).tolist()}, "
                f"where {len(attached)} outer streets attach, not one: {attached}"
            )
    shapes = [line for _, line in network]
    tree = sh.STRtree(shapes)
    clear_piers(network, tree)
    for j, (r, p) in enumerate(network):
        # Coordinates of all same-grade meetings. The shader interrupts
        # continuous lane paint through these spaces. Exclude overpasses.
        cuts = []
        if r["k"] in (1, 2):
            for k in tree.query(p, predicate="intersects"):
                other, q = network[k]
                if k == j or other["k"] >= 3:
                    continue
                for point in sh.get_coordinates(p.intersection(q)):
                    da = p.project(sh.Point(point))
                    db = q.project(sh.Point(point))

                    def elevated(a, pos):
                        if "rise" not in a:
                            return False
                        lo, _, _, hi, _ = a["rise"]
                        return lo + 9 < pos < hi - 9

                    if elevated(r, da) or elevated(other, db):
                        continue
                    if r["k"] == other["k"] == 2:
                        continue
                    edge = min(da, p.length - da) < 1 and min(db, q.length - db) < 1
                    if edge and other["k"] == r["k"]:
                        v = sh.get_coordinates(
                            sh.line_interpolate_point(
                                p, np.clip([da - 3, da + 3], 0, p.length)
                            )
                        )
                        u = sh.get_coordinates(
                            sh.line_interpolate_point(
                                q, np.clip([db - 3, db + 3], 0, q.length)
                            )
                        )
                        a = v[1] - v[0]
                        b = u[1] - u[0]
                        if abs(a @ b) > 0.865 * np.linalg.norm(a) * np.linalg.norm(b):
                            continue
                    cuts.append([round(da, 1), round(other["w"] * 0.5 + 1.33, 1)])
        if r["id"] in CROSSINGS:
            r["crossings"] = [
                round(s if s > 0 else p.length + s, 2) for s in CROSSINGS[r["id"]]
            ]
            for s in CROSSINGS[r["id"]]:
                cuts.append([0 if s > 0 else round(p.length, 2), abs(s) + 4.02])
        if cuts:
            # Keep only the widest interruption at a multi-arm junction.
            longest = defaultdict(float)
            for at, half in cuts:
                longest[at] = max(longest[at], round(half, 2))
            r["gaps"] = sorted(longest.items())
        r["p"] = np.round(sh.get_coordinates(p), 3).tolist()
    return {"regions": REGIONS, "paths": [r for r, _ in network]}
