"""Verify the rendered anchor against manual marks in World Imagery Wayback.

Only measurements are stored. Coordinates are relative to the NW pixel
corner of the 256px tile (19, 450049, 207087), including adjacent tiles.
Release identifiers are not acquisition dates. Run from the project root.
"""

import json
import math
from pathlib import Path

import numpy as np
import shapely as sh
from pyproj import Transformer

from .geo import District, xz
from .ingest import E0, N0
from .tower_site import LOT, X, Z, rows, site

# Esri release ID, shaft at the 33 m roof, gallery centre, visible sculpture.
MARKS = [
    (3692, (76, 171), (3, 48), (169, 164)),
    (13192, (84, 169), (27, 42), (170, 164)),
    (34007, (69, 170), (-11, 50), (169, 163)),
    (13968, (55, 158), (-54, 20), (171, 163)),
    (25982, (116, 132), (151, -69), (178, 168)),
    (45441, (28, 207), (-134, 138), (167, 164)),
    (16062, (145, 175), (247, 54), None),
    (16681, (74, 150), (-5, -26), (174, 161)),
]
PROJECT = Transformer.from_crs(3857, 5187, always_xy=True)


def project(u, v):
    half = math.pi * 6378137
    span = 2 * half / 2**19
    east, north = PROJECT.transform(
        -half + (450049 + u / 256) * span, half - (207087 + v / 256) * span
    )
    return np.array([east - E0, N0 - north])


def estimate(roof=33, deck=122):
    def intercept(a, b):
        p, q = project(*a), project(*b)
        return p + (p - q) * roof / (deck - roof)

    return np.array([intercept(a, b) for _, a, b, _ in MARKS])


def check():
    f = estimate()
    mean = np.median(f, axis=0)
    ref = np.array([project(*h) for _, _, _, h in MARKS if h])
    heart = site(-0.26, 20.64)
    survey = xz(129.02461, 35.32673)
    parking = site(15.3, 35.28)
    lot = District().ways[LOT].shape
    ground = sh.points(
        [site(u, v) for name, _, u, v, _ in rows() if name == "northwest"]
    )
    sensitivity = [
        np.median(estimate(h, d), axis=0) for h in [31, 35] for d in [119, 125]
    ]
    return {
        "method": "Manual approximate points, not survey coordinates. Map datum unchanged.",
        "roofM": 33,
        "deckM": 122,
        "releaseBaseXZ": {str(k): p.round(2).tolist() for (k, *_), p in zip(MARKS, f)},
        "medianXZ": mean.round(3).tolist(),
        "medianRadialDeviationM": round(
            float(np.median(np.linalg.norm(f - mean, axis=1))), 2
        ),
        "maxMedianShiftWithinHeightSweepM": round(
            float(np.linalg.norm(sensitivity - mean, axis=1).max()), 2
        ),
        "renderBaseXZ": [X, Z],
        "renderHeartXZ": np.round(heart, 3).tolist(),
        "imageHeartMedianXZ": np.median(ref, axis=0).round(3).tolist(),
        "heartOffsetM": round(float(np.linalg.norm(heart - np.median(ref, axis=0))), 2),
        "aisleMidXZ": np.round(parking, 3).tolist(),
        "userParkingXZ": np.round(survey, 3).tolist(),
        "aisleOffsetM": round(float(np.linalg.norm(np.subtract(parking, survey))), 2),
        "northwestCentersWithinOSM": int(sh.covers(lot, ground).sum()),
    }


if __name__ == "__main__":
    out = Path("docs/verification/m4-tower-site.json")
    out.write_text(json.dumps(check(), indent=2) + "\n")
    print(out)
