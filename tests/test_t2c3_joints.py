# T2c round 3 test-analysis probe for D6 (rev-ta): the ramp blends are to be curvature-continuous ("a curvature-continuous
# path ... that leaves or joins along the main line's heading ... so exiting cars brake on the ramp and not on the main
# line"). blend_in (pipeline/lanes.py) is a cubic Hermite: it matches the heading at the joint (no kink, so the vertex
# test of tests/test_mobility.py passes) but starts at its tightest curvature there. Copy into tests/ and run
#   UV_NO_SYNC=1 uv run python -m pytest -q tests/test_t2c3_joints.py
# FINDING on 0d6c063: exit-n starts at R 43 m, exit-s 51, join-n 41, join-s 53, join-w 87, exit-e 103, exit-w 113.
import json
from pathlib import Path

import numpy as np
import pytest

SCENE = Path(__file__).resolve().parents[1] / "public/scene/mobility.json"
# (main line, ramp, the ramp leaves the main line): the ramp side of each main-line fork or merge that D6 rebuilt.
JOINTS = [
    ("north1", "exit-n", True),
    ("south1", "exit-s", True),
    ("sw1", "exit-w", True),
    ("ne1", "exit-e", True),
    ("north3", "join-n", False),
    ("south3", "join-s", False),
    ("sw3", "join-w", False),
    ("ne3", "join-e", False),
]
R_MIN = 150.0  # m: about the curvature of the main line at the joint (straight there), as a G2 start would have


def radii_from_joint(points):
    """(distance from the first point, radius) at each inner vertex of a polyline that starts at the joint."""
    p = np.asarray(points, dtype=float)[:, [0, 2]]
    d = np.diff(p, axis=0)
    seg = np.hypot(d[:, 0], d[:, 1])
    s = np.r_[0.0, np.cumsum(seg)]
    h = np.arctan2(d[:, 0], d[:, 1])
    turn = (np.diff(h) + np.pi) % (2 * np.pi) - np.pi
    k = np.abs(turn) / ((seg[:-1] + seg[1:]) / 2)
    with np.errstate(divide="ignore"):
        return s[1:-1], 1.0 / k


@pytest.mark.parametrize("main,ramp,leaves", JOINTS)
def test_the_ramp_blend_starts_with_the_curvature_of_the_main_line(main, ramp, leaves):
    lanes = {p["id"]: p for p in json.loads(SCENE.read_text())["paths"]}
    pts = lanes[ramp]["points"]
    if leaves:
        assert ramp in lanes[main]["next"]
    else:
        assert main in lanes[ramp]["next"]
        pts = pts[::-1]  # a join is measured back from the joint
    s, r = radii_from_joint(pts)
    near = r[s <= 4.0]
    assert near.size and near.min() >= R_MIN, (ramp, round(float(near.min()), 1))
