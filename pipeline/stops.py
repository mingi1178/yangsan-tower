"""Resolve BIS direction and chainage on the same axis as the road renderer."""

import json

import numpy as np
import shapely as sh

from .ingest import SNAP
from .ledger import SCHEDULES
from .profiles import SAP_SITE, chain
from .streets import half_width, road_line

BIS = json.loads((SNAP / "bus.json").read_text())
DESIGN = json.loads((SCHEDULES / "platforms.json").read_text())


def frame(axis, s):
    p = np.array(axis.interpolate(s).coords[0])
    delta = np.subtract(
        axis.interpolate(s + 1.25).coords[0], axis.interpolate(s - 1.25).coords[0]
    )
    v = delta / np.linalg.norm(delta)
    return p, v, v[::-1] * [-1, 1]


def attach(roads, terrain):
    """Resolve a right-side kerb. Do not move the city's original marker.

    Offset is unsigned, measured from the centre of the mapped way.
    The two existing terminal bays are based on the surveyed OSM positions.
    """
    terminal = {DESIGN["osm"][str(n)]: (s, d, t) for n, s, d, t in SAP_SITE["stops"]}
    found = set()
    for road in roads:
        ids = DESIGN["roads"].get(str(road["id"]))
        if not ids:
            continue
        axis = road_line(road)
        lengths = chain(np.array(axis.coords))
        edges = np.array(road.get("edge", [15] * (len(lengths) - 1)))
        mid = (lengths[:-1] + lengths[1:]) * 0.5
        road["platforms"] = entries = []
        for code in ids:
            key = str(code)
            if key in found:
                raise ValueError(f"Duplicate BIS stop {code}")
            found.add(key)
            row = BIS["stops"][key]
            marker = sh.Point(row["xz"])
            s = DESIGN["chainage"].get(key, round(axis.project(marker), 2))
            p, _, normal = frame(axis, s)
            side = 1 if np.dot(normal, row["xz"] - p) > 0 else -1
            post = code in DESIGN["post"]
            bay = 2.13 if code in DESIGN["bay"] else 0.0
            inset = DESIGN["inset"].get(key, 1.48 if post else 2.55)
            offset = half_width(road, s) + bay + inset
            if code in terminal:
                s, side, offset = terminal[code]
                bay = SAP_SITE["bayWidth"]
            if side < 0 and road["one"]:
                raise ValueError(f"Wrong side on one-way road {code}")
            entries.append(
                {
                    "id": code,
                    "name": row["name"].replace(".", "·"),
                    "lines": row["lines"],
                    "side": side,
                    "sM": s,
                    "offset": round(offset, 3),
                    "post": post,
                    "bay": bay,
                }
            )
            # Keep the boarding edge and tapers clear of kerbs, flyover
            # railings, guideposts and lamps. The other edge is untouched.
            deck = road["raised"] and not edges[np.argmin(abs(mid - s))] & 16
            gap = 19.2 if bay else (12.7 if deck else 8.77)
            edges[abs(mid - s) < gap] &= ~(1 if side < 0 else 2)
        road["edge"] = edges.tolist()
    if found != BIS["stops"].keys():
        raise ValueError(f"Unmapped BIS stops {BIS['stops'].keys() - found}")

    # Reroute only the short, parallel footway sections that would run
    # underneath the bus. Keep both ends at the original connections.
    index = {r["id"]: r for r in roads}
    for way, path, side in DESIGN["walks"]:
        axis = road_line(index[way])
        points = np.array(index[path]["points"])
        for pt in points[1:-1]:
            s = axis.project(sh.Point(pt[0], pt[2]))
            p, _, n = frame(axis, s)
            normal = n * side
            d = np.dot(pt[[0, 2]] - p, normal)
            if not 3.46 < d < 12.17:
                continue
            for stop in index[way]["platforms"]:
                if stop["side"] != side:
                    continue
                taper = np.clip((34.28 - abs(s - stop["sM"])) / 20.37, 0, 1)
                if not taper:
                    continue
                target = half_width(index[way], stop["sM"]) + stop["bay"] + 1.052
                pt[[0, 2]] += normal * max(0, target - d) * taper
                pt[1] = terrain.height(pt[0], pt[2]) + 0.11
        index[path]["points"] = points.round(2).tolist()


def footprints(roads):
    for road in roads:
        if "platforms" not in road:
            continue
        axis = road_line(road)
        for stop in road["platforms"]:
            p, u, n = frame(axis, stop["sM"])
            center = p + n * stop["side"] * stop["offset"]
            yield sh.LineString((center - 4.86 * u, center + 4.86 * u)).buffer(
                2.33, quad_segs=3
            )
            # A second, longer exclusion for boarding and recessed bays.
            half = half_width(road, stop["sM"])
            curb = p + n * stop["side"] * (half + stop["bay"] * 0.76)
            yield sh.LineString((curb - 8.14 * u, curb + 8.14 * u)).buffer(
                1.286 + stop["bay"] * 0.36, quad_segs=2
            )
