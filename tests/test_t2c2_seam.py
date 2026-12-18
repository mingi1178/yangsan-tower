# T2c-2 test-analysis probes for the extend_traffic seam check (pipeline/edgeways.py). Copy into tests/ and run
#   UV_NO_SYNC=1 uv run python -m pytest -q tests/test_t2c2_seam.py
import numpy as np
import pytest

from pipeline.edgeways import SEAM_LIMIT_DEG, check_seam, join_extension, vertex_jumps


def turned(turn_deg, at=5, n=11, step=6.0, start_deg=0.0):
    """A polyline of n vertices, `step` m apart, heading start_deg (0 = +z, as atan2(dx, dz)), turning turn_deg at vertex `at`."""
    pts, h = [[0.0, 0.0, 0.0]], np.radians(start_deg)
    for i in range(1, n):
        if i == at + 1:
            h += np.radians(turn_deg)
        x, _, z = pts[-1]
        pts.append([x + step * np.sin(h), 0.0, z + step * np.cos(h)])
    return np.array(pts)


def test_the_limit_is_the_justified_five_degrees():
    # The value is justified in the code (5 degrees smoothed at sigma 13 m: v_lim 30 m/s > 26 m/s): pin it, so that a
    # larger limit (which would let a 24-29 degree seam through) cannot pass silently.
    assert SEAM_LIMIT_DEG == 5.0
    with pytest.raises(ValueError, match=r"way 1177509830"):
        check_seam("sw1", 1177509830, turned(6.0), 5, 6)
    assert check_seam("sw1", 1177509830, turned(4.9), 5, 6) == []


def test_the_extension_vertex_is_checked_on_its_own():
    # Seam vertex straight (k = 5), the extension's first vertex (k + 1 = 6) turns 12 degrees: refused, naming the way.
    with pytest.raises(
        ValueError, match=r"Lane sw1 turns 12\.0 degrees.*way 1177509830"
    ):
        check_seam("sw1", 1177509830, turned(12.0, at=6), 5, 6)
    # The same jump on the surveyed side (k - 1 = 4) is the lane's own corner: logged, not refused.
    assert [i for i, _ in check_seam("sw1", 1177509830, turned(12.0, at=4), 5, 6)] == [
        4
    ]


@pytest.mark.parametrize("start", [179.0, -179.0, 180.0, 90.0, -90.0])
def test_a_lane_heading_north_does_not_trip_the_check(start):
    # atan2(dx, dz) is +-180 for a lane along -z: a 2 degree turn there is 2 degrees, not 358.
    r = turned(2.0, start_deg=start)
    assert np.allclose(np.abs(vertex_jumps(r)).max(), 2.0, atol=1e-6)
    assert check_seam("sw1", 1177509830, r, 5, 6) == []
    raw, tail = r[:6], r[6:]
    assert len(join_extension("sw1", 1177509830, raw, tail, False)) == len(r)
