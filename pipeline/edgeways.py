"""Bridge the seven elevated road cuts to mapped roads in the perspective view.

The Overture path is the outside continuation of an OSM way in the inner
tile. Keep the exact pavement edge and tangent from the inner geometry.
Elevations and support spans outside the tile are a visual reconstruction.
"""

import numpy as np
import shapely as sh
from scipy.interpolate import CubicSpline

from .geo import load
from .lanes import blend_in
from .profiles import chain
from .road_survey import lanes_inward

# Length (m), followed by chainage and absolute elevation control points.
# Road-view pictures give the first 50 m beyond each cut. The decks farther
# out are estimates. The curved slip road passes above BOTH main ramps and
# leaves 4.9 m of headroom there.
SEAMS = {
    1177509830: ("e32be4a3", 526, [(62, 10), (171, 9.4), (261, 8.4)]),
    1177509831: ("94b17cf7", 526, [(62, 10), (171, 9.4), (261, 8.4)]),
    1177509835: ("65e5f08f", 416, [(43, 10.2), (116, 9.6), (210, 7.6)]),
    1177509841: (
        "b73e29e0",
        556,
        # Raised 0.55 m at 56 and 129 (was 15.1, 16.45): the surveyed WEST deck is wider and eased
        # farther out, so the two decks cross 23 m nearer the cut, where WEST is higher.
        [(56, 15.65), (129, 17.0), (186, 16.1), (355, 10)],
    ),
    305952967: ("6ff72ab0", 438, [(105, 2.75), (198, 2.4)]),
    305952968: ("1efee867", 438, [(105, 2.75), (198, 2.4)]),
    170417861: (
        "24a85f18",
        313,
        [(16, 5.5), (34, 4.6), (65, 3.4), (105, 1.9), (150, 0.4)],
    ),
}

# A step at the end of a way this short is a stub, not road.
STUB = 2.0

# Metres over which the continuation returns from a surveyed end to the mapped line.
EASE = 160


# The twin decks part from TWIN_FROM metres beyond the cut, over TWIN_RUN metres (smoothstep).
TWIN_FROM, TWIN_RUN = 6.0, 150.0

# Each of the twin outer decks moves apart by this much, at most, so that two surveyed carriageways
# and 0.6 m of parapet stand 9.6 m apart in the seam. Today 2.59 m (decks 14.18 m wide on average).
EASE_MAX = 3.5


def check_ease(key, ease):
    if not ease <= EASE_MAX:
        raise ValueError(
            f"Way {key}: the twin decks would move apart by {ease:.2f} m each (limit {EASE_MAX} m)"
        )


def deck_trace(route, road, span, controls):
    p = np.array(road["points"])
    if np.max(abs(p[0, ::2])) < np.max(abs(p[-1, ::2])):
        p = p[::-1]
    cut = p[0, ::2]
    # A survey axis can start in a stub of a metre or so that points 30 degrees off the road (way
    # 1177509830 at the map edge). The tangent at the cut is that of the first step of STUB or more.
    step = np.linalg.norm(np.diff(p[:, ::2], axis=0), axis=1)
    k = int(np.argmax(step >= STUB))
    leave = (p[k, ::2] - p[k + 1, ::2]) / step[k]
    length = float(np.linalg.norm(cut - p[k + 1, ::2]))
    before = cut - leave * length
    coords = sh.get_coordinates(route)
    if np.linalg.norm(coords[0] - cut) > np.linalg.norm(coords[-1] - cut):
        coords = coords[::-1]
    route = sh.LineString(coords)
    base = route.project(sh.Point(cut))
    gap = route.distance(sh.Point(cut))
    if gap > 2 and "widths" in road:
        # A surveyed road ends beside the mapped line. Start the continuation
        # at the surveyed end and ease back onto the mapped one. Any other road must meet it.
        if not gap < 5:
            raise ValueError(
                f"Way {road['id']}: the surveyed end is {gap:.2f} m from the mapped line (limit 5 m)"
            )
        print(
            f"Way {road['id']}: continuation eased over {EASE} m from a gap of {gap:.2f} m"
        )
        shift = cut - route.interpolate(base).coords[0]
        ease = np.clip(1 - (chain(coords) - base) / EASE, 0, 1)
        coords = coords + shift * (ease * ease * (3 - 2 * ease))[:, None]
        route = sh.LineString(coords)
        base = route.project(sh.Point(cut))
    if not route.distance(sh.Point(cut)) < 2:
        raise ValueError(
            f"Way {road['id']}: its continuation ends {route.distance(sh.Point(cut)):.2f} m from the "
            "cut of the deck (limit 2 m)"
        )
    cumulative = chain(coords) - base
    span = min(span, cumulative[-1])
    far = cumulative > 10
    spline = CubicSpline(
        np.r_[-length, 0, cumulative[far]],
        np.vstack([before, cut, coords[far]]),
        bc_type="natural",
    )
    samples = np.linspace(0, span, int(np.ceil(span / 6)) + 1)
    xy = spline(samples)
    # Fillet the curves but constrain the seam itself to the clipped deck.
    xy[1] = cut + samples[1] * leave
    heights = np.interp(
        samples, [0, *[s for s, _ in controls]], [p[0, 1], *[v for _, v in controls]]
    )
    return np.column_stack([xy[:, 0], heights, xy[:, 1]]), samples, controls[-1][0]


def outer_links(roads):
    pieces = load("regional-links.json.gz")
    lookup = {q["id"]: q for q in roads}
    links = {}
    for key, (source, length, controls) in SEAMS.items():
        road = lookup[key]
        lines = [
            sh.LineString(np.asarray(path) * 0.1)
            for i, _, _, path in pieces
            if i.startswith(source)
        ]
        assert len(lines) == 1
        q, dist, last = deck_trace(lines[0], road, length, controls)
        # Source separation tightens to 9.6 m for two 10.8 m decks.
        # Preserve the common seam, ease each centre outward until the two decks
        # (mean surveyed width, 0.6 m of parapet) stand 9.6 m centre to centre
        # again: 0.91 m at 10.8 m, more where the surveyed carriageways are wider.
        if key in (1177509830, 1177509831):
            both = (lookup[1177509830]["width"] + lookup[1177509831]["width"]) / 2
            ease = max(0.91, (both + 0.6 - 9.6) / 2)
            check_ease(key, ease)
            tangent = np.gradient(q[:, ::2], axis=0)
            normal = (
                tangent[:, ::-1] * [-1, 1] / np.linalg.norm(tangent, axis=1)[:, None]
            )
            side = -1 if key == 1177509830 else 1
            u = np.clip((dist - TWIN_FROM) / TWIN_RUN, 0, 1)
            q[:, ::2] += normal * side * ease * (u * u * (3 - 2 * u))[:, None]
        links[key] = (q, dist, last)
    spans = []
    for key, (q, dist, last) in links.items():
        road = lookup[key]
        width = road["width"]
        sides = np.zeros(len(dist), dtype=int)
        fork = None
        if key in (1177509831, 1177509835):
            other_key = 1177509831 if key == 1177509835 else 1177509835
            other = links[other_key][0]
            tangent = np.gradient(q[:, ::2], axis=0)
            fork = {
                "line": sh.LineString(other[:, ::2]),
                "half": lookup[other_key]["width"] / 2,
                "normal": tangent[:, ::-1]
                * [-1, 1]
                / np.linalg.norm(tangent, axis=1)[:, None],
                "chain": chain(other[:, ::2]),
                "y": other[:, 1],
            }
        supports = []
        pace = 18
        for j, s in enumerate(dist):
            # A single paved fork, with no parapet across the diverging lane. Open
            # every parapet of this deck that stands on the other deck's pavement,
            # wherever the two overlap, and level 1177509835 with 1177509831 there
            # (the widened 1177509831 carries all of it for the first 40 m).
            if fork is not None:
                for bit, side in ((1, 1), (2, -1)):
                    edge = q[j, ::2] + side * fork["normal"][j] * (width / 2 - 0.124)
                    if fork["line"].distance(sh.Point(edge)) < fork["half"] + 0.25:
                        sides[j] |= bit
                if key == 1177509835 and j:
                    mid = fork["line"].distance(sh.Point(q[j, ::2]))
                    # Zero where the decks only touch, one where this one is well inside.
                    cover = np.clip(((width / 2 + fork["half"]) - mid) / 4, 0, 1)
                    # Ease in from the seam, where the surveyed ways differ by 0.2 m.
                    ease = np.clip(s / 12, 0, 1)
                    mix = (cover * cover * (3 - 2 * cover)) * (
                        ease * ease * (3 - 2 * ease)
                    )
                    q[j, 1] += (
                        np.interp(
                            fork["line"].project(sh.Point(q[j, ::2])),
                            fork["chain"],
                            fork["y"],
                        )
                        - q[j, 1]
                    ) * mix
            if s < pace or j == len(q) - 1 or s > dist[-1] - 48:
                continue
            point = sh.Point(q[j, ::2])
            if any(
                sh.LineString(z[:, ::2]).distance(point) < lookup[k]["width"] / 2 + 4.61
                for k, (z, _, _) in links.items()
                if k != key
            ):
                continue
            if (
                key in (1177509830, 1177509831, 1177509841)
                and point.distance(
                    sh.LineString(
                        [
                            (1000, -674),
                            (1039, -633),
                            (1063, -618),
                            (1090, -608),
                            (1128, -599),
                        ]
                    )
                )
                < 12
            ):
                continue
            supports.append(j)
            pace = s + 32.3
        deck = {
            "id": key,
            "w": width,
            "lanes": road["lanes"],
            "fade": round(last / dist[-1], 5),
            "points": q.round(3).tolist(),
            "piers": supports,
            "open": sides.tolist(),
        }
        # An uneven split of a surveyed two-way road: the lanes left of the way out of the cut.
        p = np.array(road["points"])
        end = 0 if np.max(abs(p[0, ::2])) >= np.max(abs(p[-1, ::2])) else -1
        inward = lanes_inward(key, p, end)
        if inward:
            deck["left"] = road["lanes"] - inward
        spans.append(deck)
    return spans


# Largest heading change (degrees) allowed in one vertex at the seam where an extension joins a lane. The traffic model
# smooths the heading over sigma = v / 2 (13 m at 26 m/s), so one vertex of 5 degrees is a curvature of
# 0.087 / (13 sqrt(2 pi)) = 0.0027 / m and no car at 26 m/s needs to brake for it (sqrt(2.5 / 0.0027) = 30 m/s).
SEAM_LIMIT_DEG = 5.0


def vertex_jumps(route):
    """Heading change in degrees at every interior vertex of a polyline (x, y, z rows), in travel order."""
    d = np.diff(np.asarray(route)[:, ::2], axis=0)
    h = np.degrees(np.arctan2(d[:, 0], d[:, 1]))
    return (np.diff(h) + 180) % 360 - 180


# The net heading change across the seam is measured between the chords from the nearest vertex at least SEAM_SPAN
# metres behind the seam to it, and from it to the nearest vertex at least that far beyond (looking at most
# SEAM_REACH metres out): a survey stub of a metre or two, or a corner a vertex or two in from the seam, turns the cars
# for the whole stretch although no single vertex over SEAM_LIMIT_DEG shows it.
SEAM_SPAN, SEAM_REACH = 2.0, 10.0


def seam_turn(route, k):
    """Net heading change (degrees, signed) across vertex k of a route, over chords of at least SEAM_SPAN m."""
    q = np.asarray(route)[:, ::2]
    chain = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]

    def pick(order, dist):
        # The farthest vertex within SEAM_REACH that is at least SEAM_SPAN away; none within: the nearest one beyond.
        near = [i for i in order if SEAM_SPAN <= dist(i) <= SEAM_REACH]
        far = [i for i in order if dist(i) > SEAM_REACH]
        return near[-1] if near else (far[0] if far else None)

    i = pick(range(k - 1, -1, -1), lambda i: chain[k] - chain[i])
    j = pick(range(k + 1, len(q)), lambda i: chain[i] - chain[k])
    if i is None or j is None:
        return 0.0
    h0 = np.arctan2(*(q[k] - q[i])[::-1])
    h1 = np.arctan2(*(q[j] - q[k])[::-1])
    return float((np.degrees(h1 - h0) + 180) % 360 - 180)


def check_seam(name, key, route, k, ext):
    """Vertex k of route is the seam of lane `name` and way `key`, vertex ext the first vertex on the extension's side.
    Neither may turn more than SEAM_LIMIT_DEG. Returns the other jumps over the limit within 40 m of the seam, for the
    log: a corner of the surveyed lane itself that lies a little way in from the seam is reported there, not refused
    (it is survey data; the traffic model slows the cars for it)."""
    jumps = vertex_jumps(route)  # jumps[i - 1] belongs to vertex i
    for i in (k, ext):
        if 1 <= i <= len(jumps) and abs(jumps[i - 1]) > SEAM_LIMIT_DEG:
            raise ValueError(
                f"Lane {name} turns {abs(jumps[i - 1]):.1f} degrees at its seam with way {key} "
                f"(limit {SEAM_LIMIT_DEG:g}): the extension does not join with the heading of the lane"
            )
    net = seam_turn(route, k)
    if abs(net) > SEAM_LIMIT_DEG:
        raise ValueError(
            f"Lane {name} turns {abs(net):.1f} degrees across its seam with way {key} "
            f"(net heading change over {SEAM_SPAN:g} m or more each side, limit {SEAM_LIMIT_DEG:g}): "
            "the extension does not join with the heading of the lane"
        )
    chain = np.r_[
        0, np.cumsum(np.linalg.norm(np.diff(np.asarray(route)[:, ::2], axis=0), axis=1))
    ]
    return [
        (i, round(float(jumps[i - 1]), 1))
        for i in range(1, len(jumps) + 1)
        if abs(jumps[i - 1]) > SEAM_LIMIT_DEG and abs(chain[i] - chain[k]) < 40
    ]


def join_extension(name, key, raw, tail, flip):
    """The lane `raw` with the extension `tail` (the points beyond the seam, nearest first) put on before (flip) or after
    it. The seam and the extension's first vertex are checked (a jump over SEAM_LIMIT_DEG raises, naming the way); the
    other corners within 40 m are printed."""
    route = np.vstack([tail[::-1], raw]) if flip else np.vstack([raw, tail])
    k = len(tail) if flip else len(raw) - 1
    for i, j in check_seam(name, key, route, k, k - 1 if flip else k + 1):
        print(
            f"Lane {name} at way {key}: {j} degrees at vertex {i} ({i - k:+d} from the seam), kept (surveyed corner)"
        )
    return route


def extend_traffic(network, decks):
    """Keep vehicle identities across the seam. Only through lanes with
    no crossings, stops or signal offsets on the extended piece qualify."""
    lanes = {r["id"]: r for r in network["paths"]}
    gated = {m["enter"] for j in network["junctions"] for m in j["movements"]}
    links = {q["id"]: q for q in decks}
    for key, incoming, outgoing in [
        (1177509830, ["sw1", "sw-fast"], []),
        (1177509831, [], ["ne3", "ne-fast"]),
        (305952967, [], ["sw3", "sw-fast"]),
        (305952968, ["ne1", "ne-fast"], []),
        (170417861, ["overb"], ["overa"]),
    ]:
        link = links[key]
        q = np.array(link["points"])
        # Finish the approach before the outer taper to the 60 m DEM.
        p = q[: int(link["fade"] * (len(q) - 1)) + 1]
        tangent = np.gradient(p[:, ::2], axis=0)
        normal = tangent[:, ::-1] * [-1, 1] / np.linalg.norm(tangent, axis=1)[:, None]
        for name in incoming + outgoing:
            lane = lanes[name]
            if lane["stops"] or name in gated:
                raise ValueError(
                    f"Lane {name} cannot be extended over {key}: it has stops or a signal gate"
                )
            flip = name in incoming
            raw = np.array(lane["points"])
            start = raw[0 if flip else -1]
            off = (start[::2] - p[0, ::2]) @ normal[0]
            if not abs(off) < link["w"] / 2 - 1:
                raise ValueError(
                    f"Lane {name} lies {off:.2f} m from the axis of {key}, outside its "
                    f"{link['w'] / 2 - 1:.2f} m reach"
                )
            stretch = p.copy()
            stretch[:, ::2] += off * normal
            # A lane that dropped a survey stub starts up to STUB metres inside the cut, on the axis.
            ahead = tangent[0] / np.linalg.norm(tangent[0])
            along = float((start[::2] - stretch[0, ::2]) @ ahead)
            gap = start - stretch[0]
            gap[::2] -= along * ahead
            miss = float(np.linalg.norm(gap))
            if not (miss < 0.36 and -STUB - 0.36 < along < 0.36):
                raise ValueError(
                    f"Lane {name} misses the extension of {key} by {miss:.2f} m across and {along:.2f} m "
                    f"along (limit 0.36 m, and {STUB} m inside the cut)"
                )
            # The deck follows the mapped line and the lane the survey, so the two can differ by
            # tens of degrees at the seam. The extension leaves the lane along its own heading
            # and turns onto the deck over a few tens of metres (no corner at the seam).
            out = raw[0] - raw[1] if flip else raw[-1] - raw[-2]
            out = out[[0, 2]] / np.hypot(*out[[0, 2]])
            lead = stretch[1, [0, 2]] - start[[0, 2]]
            lead /= np.hypot(*lead)
            angle = float(np.arccos(np.clip(out @ lead, -1, 1)))
            tail = start[None]
            tail = np.vstack([tail, stretch[1:]])
            tail = blend_in(tail, start, out, float(np.clip(80 * angle, 8, 40)))[
                1:
            ].round(3)
            route = join_extension(name, key, raw, tail, flip)
            lane["points"] = route.tolist()
            ds = np.linalg.norm(np.diff(route[:, ::2], axis=0), axis=1)
            lane["sM"] = np.r_[0, np.cumsum(ds)].round(3).tolist()
