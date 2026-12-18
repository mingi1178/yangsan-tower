"""Pins the three hand rules of pipeline/profiles.py that act on fixed coordinates (alley job 1).

Each rule picks the segments of a way whose midpoint lies within a radius of a fixed point and sets or clears the
kerb bit (2 = right kerb) there. If the way's points move, the rule silently stops matching and the kerb changes
with no error; these tests fail instead: the run of segments must still exist, with the same segment count and the
same arc-length range along the way (plan view, metres from the way's first point), and carry the flag the rule gives.
"""

import gzip
import json
from pathlib import Path

import numpy as np
import pytest

city = json.loads(gzip.decompress(Path("public/scene/city.json.gz").read_bytes()))
roads = {r["id"]: r for r in city["roads"]}

# (way, point, radius, expected state of kerb bit 2, segments in the run, s range of the run, what the rule does)
# The count and the s range are the values of the scene built for alley job 1 (fix 3); a way that is re-sampled
# or moved by more than a few centimetres changes them on purpose.
RULES = [
    (
        229418549,
        (163.6, -962.5),
        1.0,
        False,
        1,
        (73.86, 77.72),
        "c128's second half opens its north kerb on the mouth asphalt",
    ),
    (
        473814347,
        (805.8, 19.1),
        2.0,
        True,
        1,
        (494.93, 498.92),
        "c072's mouth keeps the 양산대로 kerb strip shut",
    ),
    (
        914949136,
        (162.6, 949.3),
        1.0,
        True,
        1,
        (39.35, 43.29),
        "금오16길 keeps its first c119 mouth segment shut",
    ),
    (
        914949136,
        (174.2, 950.5),
        1.0,
        True,
        1,
        (51.1, 54.98),
        "금오16길 keeps its second c119 mouth segment shut",
    ),
]


@pytest.mark.parametrize("way,point,radius,shut,count,span,why", RULES)
def test_hand_rule_run_still_matches(way, point, radius, shut, count, span, why):
    r = roads[way]
    p = np.array(r["points"])
    m = (p[1:, [0, 2]] + p[:-1, [0, 2]]) * 0.5
    hit = np.flatnonzero(np.linalg.norm(m - point, axis=1) < radius)
    assert len(hit), (
        f"no segment of {way} within {radius} m of {point}: the hand rule no longer matches ({why})"
    )
    assert len(hit) == count, (
        f"{way}: {len(hit)} segments match near {point}, expected {count} ({why})"
    )
    # arc length along the way in plan view (x, z), start of the first and end of the last matching segment
    along = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(p[:, [0, 2]], axis=0), axis=1))]
    assert along[hit[0]] == pytest.approx(span[0], abs=0.05), (
        f"{way}: run starts at s {along[hit[0]]:.2f}, expected {span[0]} ({why})"
    )
    assert along[hit[-1] + 1] == pytest.approx(span[1], abs=0.05), (
        f"{way}: run ends at s {along[hit[-1] + 1]:.2f}, expected {span[1]} ({why})"
    )
    edge = r["edge"]
    for i in hit:
        assert bool(edge[i] & 2) == shut, f"{way} segment {i}: {why}"
