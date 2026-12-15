"""City bus service fragments on the model's directed road network.

Stop order and line codes come from BIS. Only reconstruct legs supported by
both the route table and adjacent-stop data. Headways, through movements
outside the observed stop sequence and running times are illustrative.
"""

from itertools import pairwise

import numpy as np
import shapely as sh

from .stops import BIS, frame
from .streets import half_width, road_line

# Line, path IDs (including connecting arcs), signed-direction platform IDs.
# Terminal names beyond the model boundary are intentionally not inferred.
LEGS = (
    ("8", "beomeo-se beomeo-turn megi-s", (4705, 4430, 4436)),
    ("8", "megi-n megi-turn beomeo-nw", (4437, 4431, 4704)),
    (
        "8",
        "rivera bend-in geumo-s seoksan-s estate-turn geumo-exit",
        (4629, 4544, 4764, 4829, 5167, 4830, 5168),
    ),
    ("26", "rivera bend-in geumo-s market-s geumo-exit", (4629, 4544, 4764, 4545)),
    (
        "8",
        "bank-in geumo15-e seoksan-n geumo-n riverb bank-school bank-n",
        (5169, 5170, 5076, 5171, 5075, 4763, 4737, 4630),
    ),
    ("26", "market-n geumo-n riverb bank-school bank-n", (4546, 4763, 4737, 4630)),
    (
        "순환20-1",
        "bank-in bank-approach bend-out geumo-s market-s geumo-exit",
        (4764, 4545),
    ),
    ("56", "yangju-in yangju-w bank-n", (3397, 3398, 3404, 3405)),
    ("1100", "market-n geumo-n riverb yangju-e", (4546, 4763, 3410, 3411, 3406, 3407)),
    ("1300", "sinju-se sinju-left sapa", (3392, 4484, 4314, 3393)),
    (
        "1500",
        "sap-head sap-ne sap-centre sapb sap-right sinju-nw",
        (3396, 4313, 4485, 3394),
    ),
    ("21", "sinju-se sinju-right sap-out", (3392, 4484, 4418)),
    ("21", "sap-in sap-left sinju-nw", (4419, 4485, 3394)),
    ("10", "sap-in sap-east sapa", (4419, 4314)),
    ("10", "sap-head sap-ne sap-centre sapb sap-west sap-out", (4313, 4418)),
    ("11", "sap-in sap-east sapa", (4525,)),
    ("11", "city-in city-turn sap-ne sap-centre sapb sap-west sap-out", (5230, 4526)),
    (
        "10",
        "city-in city-turn sap-ne sap-yangju yangju-w bank-n",
        (5230, 3397, 3398, 3404, 3405),
    ),
    ("순환40", "yangsan-s turn-w west-out", (3408,)),
    ("순환40-1", "west-in turn-n yangsan-n", (3409,)),
    ("23", "village-n gok-link north1 north2 north3", (4413, 1429)),
    ("23", "south1 south2 south3 gok-left village-s", (2808, 2861)),
    ("1100", "south1 south2 south3 daero-s", (5139,)),
)


def locate(axis, rd, stop):
    centre, tangent, right = frame(road_line(rd), stop["sM"])
    side = stop["side"]
    # Retain extra clearance in inset bays for the tail swing of a 9.74 m
    # body. Near-side running boards bridge part of this during boarding.
    inset = 1.57 if stop["bay"] else 1.47
    # The departure from Seoksan bends right almost at the stop.
    if rd["id"] == 170417858:
        inset = 1.57 if stop["side"] < 0 else 1.53
    if rd["id"] == 664947823:
        inset = 1.55
    # Both ends of the bus stay clear of a kerb that draws in.
    kerb = min(half_width(rd, stop["sM"] + d) for d in range(-6, 7, 2)) + stop["bay"]
    target = centre + side * right * (kerb - inset)
    s = axis.project(sh.Point(target))
    p, u, n = frame(axis, s)
    shift = (target - p) @ n
    if (
        tangent @ u * side < 0.985
        or not -0.35 < shift < 12.6
        or abs((target - p) @ u) > 0.18
    ):
        return None
    return s, shift


def services(lanes, roads, entries):
    platforms = {
        stop["id"]: (rd, stop)
        for rd in roads.values()
        for stop in rd.get("platforms", [])
    }
    links = {(a, b): lines for a, b, lines in BIS["links"]}
    axes = {
        key: sh.LineString(np.array(lane["points"])[:, [0, 2]])
        for key, lane in lanes.items()
        if lane["mode"] == "car"
    }
    result = []
    for number, keys, ids in LEGS:
        path = keys.split()
        if not any(q["id"] == path[0] for q in entries) or lanes[path[-1]]["next"]:
            raise ValueError(f"Bus {number} needs a complete itinerary {keys}")
        for a, b in pairwise(path):
            if b not in lanes[a]["next"]:
                raise ValueError(f"Unknown movement {a} to {b}")
        for a, b in pairwise(ids):
            if number not in links.get((a, b), []):
                raise ValueError(f"Missing {number} link {a} to {b}")
        calls = []
        for code in ids:
            rd, stop = platforms[code]
            if number not in stop["lines"]:
                raise ValueError(f"Missing line {number} at {code}")
            offset = 0.0
            matches = []
            for key in path:
                if rd["id"] in lanes[key]["sourceWayIds"]:
                    pose = locate(axes[key], rd, stop)
                    if pose is not None:
                        matches.append((pose[0] + offset, pose[1]))
                offset += axes[key].length
            if len(matches) != 1:
                raise ValueError((number, code, matches))
            d, shift = matches[0]
            # The approach to City Hall starts at the edge of the tile.
            # Require enough distance to stop even at 1.07 times lane speed
            # with a full body length of margin for a first call.
            first = lanes[path[0]]["speedMps"]
            earliest = (
                calls[-1]["sM"] + 52 if calls else 10 + (1.07 * first) ** 2 / 3.62
            )
            if not (earliest < d < offset - 42):
                raise ValueError((number, code, d, offset))
            calls.append(
                {
                    "id": code,
                    "name": stop["name"],
                    "sM": round(d, 3),
                    "shift": round(shift, 3),
                    "bay": stop["bay"],
                }
            )
        result.append({"line": number, "path": path, "calls": calls})
    return result
