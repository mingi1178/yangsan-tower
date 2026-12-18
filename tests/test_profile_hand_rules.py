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


# FLUSH_JOINS (alley job 2a repairs): (way, kerb bit, from s, to s, kerb open there, what the rule does). The s are metres along the
# way in plan view, taken from the scene built for the second repair; every segment that lies inside the range must carry the state.
# Bit 1 is the left kerb, bit 2 the right one.
FLUSH_RUNS = [
    (
        170417863,
        2,
        202.1,
        250.0,
        False,
        "금오로 keeps its right kerb along c037's neutral stretch (photos al-c037-kerb54a, kerb54b)",
    ),
    (
        170417863,
        2,
        252.1,
        272.6,
        True,
        "금오로's right kerb opens where c037's exit lane leaves it",
    ),
    (
        229543627,
        1,
        95.0,
        109.0,
        False,
        "범구6길's left kerb stays shut where c045's lane still lies inside the carriageway (al-c070-s100f)",
    ),
    (
        229543627,
        1,
        111.5,
        135.9,
        True,
        "범구6길's left kerb opens only where c045's lane crosses its face",
    ),
    (
        229543627,
        1,
        135.9,
        156.9,
        False,
        "범구6길's left kerb stays shut at the island beyond c045",
    ),
    (
        170417861,
        1,
        5.0,
        9.9,
        True,
        "금오대교 approach: left kerb open at the c045 gore (the only change from dev on this way)",
    ),
    (
        170417861,
        1,
        48.7,
        53.4,
        False,
        "금오대교 approach: the raised island deck (starts at s 46.9) keeps its left edge shut; the rule must not open it",
    ),
    (
        170417861,
        2,
        43.9,
        48.7,
        True,
        "금오대교 approach: right kerb open at the c037 gore (the same as dev)",
    ),
]


@pytest.mark.parametrize("way,bit,s0,s1,shut_open,why", FLUSH_RUNS)
def test_flush_join_state(way, bit, s0, s1, shut_open, why):
    r = roads[way]
    p = np.array(r["points"])
    along = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(p[:, [0, 2]], axis=0), axis=1))]
    hit = [
        i
        for i in range(len(p) - 1)
        if along[i] >= s0 - 0.05 and along[i + 1] <= s1 + 0.05
    ]
    assert hit, f"{way}: no segment inside s {s0}-{s1} ({why})"
    for i in hit:
        assert (not (r["edge"][i] & bit)) == shut_open, (
            f"{way} segment {i} (s {along[i]:.1f}): {why}"
        )


# Side rows of the two links beside 범구6길 (alley job 2a second repair): scene s, kind from there on.
SIDE_ROWS = [
    (
        707963317,
        "right",
        86.7,
        "walk",
        "c037's outer kerb starts where the exit lane leaves 금오로 (al-c037-s100f)",
    ),
    (229543611, "right", 295.5, "walk", "c045's right walk"),
    (
        229543611,
        "right",
        331.3,
        "open",
        "c045's right walk ends where c070's face takes over the kerb (al-c045-s330f)",
    ),
    (
        229543611,
        "left",
        302.7,
        "open",
        "c045's left kerb ends where c070's asphalt covers it",
    ),
]


@pytest.mark.parametrize("way,side,at,kind,why", SIDE_ROWS)
def test_side_rows(way, side, at, kind, why):
    rows = roads[way]["marks"]["sides"][side]
    assert [r for r in rows if abs(r[0] - at) < 0.3 and r[1] == kind], (
        f"{way} {side}: {why}; rows {rows}"
    )
