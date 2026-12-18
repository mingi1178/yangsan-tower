# T2c round 3 test-analysis probes for the seam check (pipeline/edgeways.py): the T2c-2 probe (not adopted) adapted, plus
# the 2 m / 10 m span of the net heading change. Copy into tests/ and run
#   UV_NO_SYNC=1 uv run python -m pytest -q tests/test_t2c3_seam.py
import numpy as np
import pytest

from pipeline.edgeways import (
    SEAM_LIMIT_DEG,
    check_seam,
    join_extension,
    seam_turn,
    vertex_jumps,
)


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
    # D4: 5 degrees (justified in the code). A larger limit would let an 11 degree seam through: pin the value both ways.
    assert SEAM_LIMIT_DEG == 5.0
    with pytest.raises(ValueError, match=r"way 1177509830"):
        check_seam("sw1", 1177509830, turned(6.0), 5, 6)
    assert check_seam("sw1", 1177509830, turned(4.9), 5, 6) == []


def poly(headings_deg, step):
    """A polyline from the origin, one step per heading (0 = +z, as atan2(dx, dz))."""
    pts = [[0.0, 0.0, 0.0]]
    for h in np.radians(headings_deg):
        x, _, z = pts[-1]
        pts.append([x + step * np.sin(h), 0.0, z + step * np.cos(h)])
    return np.array(pts)


def test_a_net_turn_spread_over_two_vertices_is_refused():
    # 3 + 3 degrees at the seam (vertex 10) and the vertex after it, 2 m steps: no single vertex reaches the limit, but
    # the net change over the 10 m chords is about 5.4 degrees: refused (D4: the net heading change, not one vertex).
    route = poly([0.0] * 10 + [3.0] + [6.0] * 10, 2.0)
    assert max(abs(vertex_jumps(route))) < SEAM_LIMIT_DEG
    assert abs(seam_turn(route, 10)) > SEAM_LIMIT_DEG
    with pytest.raises(ValueError, match=r"across its seam.*way 1177509830"):
        check_seam("sw1", 1177509830, route, 10, 11)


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


def test_the_net_turn_is_measured_over_two_metres_or_more():
    # A 1 m stub turned 20 degrees at the seam, then a 15 m step back on the axis: over 2 m or more each side the lane
    # does not turn (D4: at least 2 m on each side), so the check passes; a 1 m chord would read the stub's 20 degrees.
    h = np.radians(20.0)
    lane = np.array(
        [[0.0, 0.0, -6.0 * i] for i in range(5, -1, -1)]
    )  # the side before the seam, along +z
    stub = lane[-1] + [np.sin(h), 0.0, np.cos(h)]
    after = np.array([[0.0, 0.0, 15.0], [0.0, 0.0, 30.0], [0.0, 0.0, 45.0]])
    route = np.vstack([lane, stub, after])
    k = len(lane) - 1
    assert abs(seam_turn(route, k)) < 2.0


def test_a_gentle_real_curve_through_the_seam_is_not_refused():
    # D4 looks within 10 m of the seam: an R = 300 m curve through it turns 1.9 degrees over 10 m and passes, although it
    # turns 11 degrees over 60 m.
    R, ds = 300.0, 2.0
    s = np.arange(-30.0, 60.0 + ds, ds)
    th = np.where(s > 0, s / R, 0.0)
    x = np.cumsum(np.sin(th)) * ds
    z = np.cumsum(np.cos(th)) * ds
    route = np.c_[x, np.zeros_like(x), z]
    k = int(np.argmin(abs(s)))
    assert abs(seam_turn(route, k)) < SEAM_LIMIT_DEG
    assert check_seam("sw1", 1177509830, route, k, k + 1) == []


# D4 on the committed scene: the lanes through the off-map extension at the north-east edge (sw1 and sw-fast from their
# start, ne3 and ne-fast to their end) keep a radius of at least v^2 / 2.5 over the first 300 m from the far end (the
# decision: "radius at least v^2/2.5, about 250-300 m"). The sim's smoothing hides a 3 degree corner there (it stores
# no run), so only the drawn geometry shows the ease of the twin decks (kills twin-linear: R 95-106 m at s 215).
SCENE = (
    __import__("pathlib").Path(__file__).resolve().parents[1]
    / "public/scene/mobility.json"
)


@pytest.mark.parametrize(
    "lane,from_start",
    [("sw1", True), ("sw-fast", True), ("ne3", False), ("ne-fast", False)],
)
def test_the_off_map_extension_keeps_the_radius_of_the_lane_speed(lane, from_start):
    import json

    paths = {p["id"]: p for p in json.loads(SCENE.read_text())["paths"]}
    p = np.asarray(paths[lane]["points"], dtype=float)[:, [0, 2]]
    if not from_start:
        p = p[::-1]
    d = np.diff(p, axis=0)
    seg = np.hypot(d[:, 0], d[:, 1])
    s = np.r_[0.0, np.cumsum(seg)][1:-1]
    h = np.arctan2(d[:, 0], d[:, 1])
    k = np.abs((np.diff(h) + np.pi) % (2 * np.pi) - np.pi) / ((seg[:-1] + seg[1:]) / 2)
    near = k[s < 300.0]
    need = paths[lane]["speedMps"] ** 2 / 2.5
    assert 1.0 / near.max() >= need, (lane, round(float(1.0 / near.max())), round(need))
