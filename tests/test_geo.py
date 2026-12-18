import numpy as np
import pytest
import shapely as sh

from pipeline.geo import CREEK, REGION, RIVER, District
from pipeline.levees import water_level
from pipeline.terrain import WATER_Y, Terrain, water_outline
from pipeline.validate import verify


@pytest.fixture(scope="module")
def study():
    d = District()
    return d, Terrain(d)


def test_controls(study):
    d, t = study
    r = verify(d, t)
    assert r["osm"] == {"highway": 936, "building": 532, "railway": 5}
    assert r["anchors"]["walk"][1] > WATER_Y + 1
    assert all(q["deltaM"] < 0.1 for q in r["controls"].values())
    walk, deck = r["clearanceFixture"]["surfaces"]
    assert walk["xz"] == deck["xz"]
    assert r["clearanceFixture"]["collider"]["minY"] - walk["top"] > 3.5


def test_water_mask_orientation(study):
    d, t = study
    # Positive Z is south. Test a non-symmetric location on each waterway.
    for key in (RIVER, CREEK):
        # The reed island in the river stays dry.
        poly = d.ways[key].shape.intersection(water_outline(d)).intersection(REGION)
        poly = poly.buffer(-4)
        q = poly.representative_point()
        assert t.height(q.x, q.y) < water_level(q.x, q.y)
    assert t.height(-300, 700) > WATER_Y
    assert t.height(995, 980) > 70
    assert np.max(t.ndvi) <= 1.0
    assert np.std(t.ndvi) > 0.05


def test_tracks(study):
    d, _ = study
    for line in d.tracks:
        assert line.is_simple and line.intersection(REGION).length > 2000
        assert line.distance(d.tracks[1]) < 10


def test_survey_refuses_misspelt_marks():
    from copy import deepcopy

    from pipeline.road_survey import ROADS, check

    def kind(row):
        row["sides"]["left"][1][1] = "Deck"

    def outline(row):
        del row["deck"]["left"]

    def median(row):
        row["median"][0][0] = "post"

    def key(row):
        row["zebar"] = row.pop("zebra")

    def arrow(row):
        row["arrows"][0][0] = "SX"

    def dash(row):
        row["dash"] = [3.0, 3.3]  # [paint, gap] written where [paint, period] is read

    bridge, west = 170472153, 130211348
    for way, change in (
        (bridge, kind),
        (bridge, outline),
        (bridge, median),
        (west, key),
        (west, arrow),
        (west, dash),
    ):
        row = deepcopy(ROADS[way])
        check(way, row)
        change(row)
        with pytest.raises(ValueError, match=str(way)):
            check(way, row)


# Every [paint, gap] pair that the river and 양산대로 files carried before the dash fix
# (period 0.97-1.56 x paint). Each must still be refused, and the message must say "dash".
OLD_DASHES = [
    [3.0, 3.3], [3.2, 4.8], [3.2, 5.0], [3.3, 4.8], [3.3, 4.9], [3.2, 4.2], [3.1, 3],
    [3.4, 4.4], [3.4, 4.6], [4.0, 5.7], [4.0, 5.9], [3.9, 4.9], [3.8, 5.1],
]  # fmt: skip


def test_survey_refuses_old_gap_dashes():
    from copy import deepcopy

    from pipeline.road_survey import ROADS, check

    assert len({tuple(v) for v in OLD_DASHES}) == 13
    way = 130211348
    for dash in OLD_DASHES:
        row = deepcopy(ROADS[way])
        row["dash"] = dash
        with pytest.raises(ValueError, match="dash"):
            check(way, row)


@pytest.mark.parametrize(
    "dash",
    [
        [3.0, 20.0],
        [3.0, float("nan")],
        [float("inf"), 20.0],
        [True, 20.0],
        [3.0, 3.0, 9.0],
        8.0,
        None,
    ],
)
def test_survey_refuses_odd_dashes(dash):
    from copy import deepcopy

    from pipeline.road_survey import ROADS, check

    way = 130211348
    row = deepcopy(ROADS[way])
    row["dash"] = dash
    with pytest.raises(ValueError, match="dash"):
        check(way, row)


def test_survey_wants_a_dash_value_for_dash_lines():
    from copy import deepcopy

    from pipeline.road_survey import ROADS, check

    # roadPaint.ts would silently draw such a way with [3.4, 8].
    way = next(w for w, r in ROADS.items() if "dash" in r)
    row = deepcopy(ROADS[way])
    assert any(kind == "dash" for kind, *_ in row["lines"])
    del row["dash"]
    with pytest.raises(ValueError, match="dash"):
        check(way, row)


def test_survey_wants_drive_rows_in_order():
    from copy import deepcopy

    from pipeline.road_survey import ROADS, check

    way = next(w for w, r in ROADS.items() if r.get("drive"))
    side = next(iter(ROADS[way]["drive"]))
    length = ROADS[way]["width"][-1][0]
    for change in (
        lambda rows: rows.reverse(),
        lambda rows: rows.append([rows[-1][0], 1.0]),
        lambda rows: rows.append([length + 5.0, 1.0]),
        lambda rows: rows.insert(0, [-2.0, 1.0]),
    ):
        row = deepcopy(ROADS[way])
        change(row["drive"][side])
        with pytest.raises(ValueError, match=f"{way}.*{side}"):
            check(way, row)


def test_survey_wants_drive_rows_between_the_kerbs():
    from copy import deepcopy

    import numpy as np

    from pipeline.road_survey import ROADS, check

    way = next(w for w, r in ROADS.items() if r.get("drive"))
    side = next(iter(ROADS[way]["drive"]))
    row = deepcopy(ROADS[way])
    s0 = row["drive"][side][0][0]
    half = float(np.interp(s0, *np.transpose(row["width"]))) / 2
    # inside the kerb but under the 1 m margin is refused as well; 1.2 m from it passes
    for offset in (
        half + 0.5,
        -half - 0.5,
        half,
        half - 0.5,
        -half + 0.9,
        float("nan"),
    ):
        row = deepcopy(ROADS[way])
        row["drive"][side][0] = [s0, offset]
        with pytest.raises(ValueError, match=f"{way}.*{side}.*outside the kerbs"):
            check(way, row)
    row = deepcopy(ROADS[way])
    row["drive"][side][0] = [s0, half - 1.2]
    check(way, row)


def test_toll_crossing_takes_an_unsurveyed_way_by_its_width():
    from pipeline import toll
    from pipeline.road_survey import ROADS

    way = max(ROADS) + 1  # a mapped way without survey: only the number of its width
    assert way not in ROADS
    x, z = toll.world(np.array([-10.0, 10.0]), np.zeros(2))
    road = {"id": way, "points": [[x[0], 0, z[0]], [x[1], 0, z[1]]], "width": 7.0}
    low, high = toll.crossing([road], {way}, 0.0)
    assert (low, high) == pytest.approx((-3.5, 3.5), abs=0.01)


def test_ramp_and_fork_bounds_name_the_road():
    from pipeline.mobility import check_hug, check_meet
    from pipeline.profiles import check_fork

    check_meet("exit-e", "ne1", 7.9, 100.0, 30)
    with pytest.raises(ValueError, match=r"exit-e.*9\.50 m.*ne1.*8"):
        check_meet("exit-e", "ne1", 9.5, 100.0, 30)
    with pytest.raises(ValueError, match=r"exit-e.*40\.0 m.*ne1"):
        check_meet("exit-e", "ne1", 1.0, 40.0, 30)
    with pytest.raises(ValueError, match="nan"):
        check_meet("exit-e", "ne1", float("nan"), 100.0, 30)
    check_hug("join-e", 7.71)
    with pytest.raises(ValueError, match=r"join-e.*12\.00 m.*10"):
        check_hug("join-e", 12.0)
    check_fork(468186412, 473814347, 6.96)
    with pytest.raises(ValueError, match=r"468186412.*473814347.*9\.00 m"):
        check_fork(468186412, 473814347, 9.0)


def test_deck_ends_and_extensions_name_the_road():
    from pipeline.edgeways import check_ease, deck_trace, extend_traffic

    check_ease(1177509830, 2.59)
    with pytest.raises(ValueError, match=r"1177509830.*4\.20 m"):
        check_ease(1177509830, 4.2)
    road = {"id": 77, "points": [[100.0, 5.0, 0.0], [90.0, 5.0, 0.0]]}
    route = sh.LineString([(0.0, 20.0), (0.0, 80.0)])
    with pytest.raises(ValueError, match=r"Way 77.*cut of the deck"):
        deck_trace(route, road, 50, [(10, 6.0)])
    with pytest.raises(ValueError, match=r"Way 77.*surveyed end"):
        deck_trace(route, {**road, "widths": [[0, 7.0]]}, 50, [(10, 6.0)])
    path = {
        "id": "sw1",
        "stops": [[10.0]],
        "points": [[0, 0, 0], [0, 0, 1]],
        "sM": [0, 1],
    }
    network = {"paths": [path], "junctions": []}
    deck = {"id": 1177509830, "points": [[0, 0, 0], [0, 0, 5]], "fade": 1.0, "w": 10.0}
    with pytest.raises(ValueError, match=r"Lane sw1.*1177509830.*stops"):
        extend_traffic(network, [deck])


def test_connect_names_the_roads_and_refuses_a_reversal():
    from pipeline.lanes import connect

    def line(xs, z=0.0):
        xs = np.asarray(xs, float)
        return np.column_stack([xs, np.zeros_like(xs), np.full_like(xs, z)])

    with pytest.raises(ValueError, match=r"(?s)111.*222.*5\.0 m"):
        connect(line([0, 5, 10]), line([15, 20]), names=(111, 222))
    # The averaged joint 8.1 would lie behind the point kept at 9.7 (a 180 degree turn).
    with pytest.raises(ValueError, match="backwards"):
        connect(line([0, 5, 8.0, 9.7, 10]), line([6.2, 7, 9, 11, 15, 20]))
    assert len(connect(line([0, 5, 8.0, 9.5, 10]), line([6.2, 7, 9, 11, 15, 20]))) == 6


def test_ease_moves_one_end_onto_the_lane_it_meets():
    from pipeline.lanes import EASE_GAP, EASE_REACH, ease

    def line(xs, zs):
        xs = np.asarray(xs, float)
        return np.column_stack([xs, np.zeros_like(xs), np.asarray(zs, float)])

    xs = np.arange(0, 101, 5.0)
    lane = line(xs, np.zeros_like(xs))
    goal = np.array([100.0, 0.0, 4.5])
    out = ease(lane, goal, True, "lane")
    assert np.allclose(out[-1], goal)
    assert np.allclose(out[xs < 100 - EASE_REACH], lane[xs < 100 - EASE_REACH])
    assert np.all(np.diff(out[:, 0]) > 0)
    assert np.all(np.abs(np.diff(out[:, 2])) < 0.5 * np.diff(out[:, 0]))
    # The start of a curve is eased the same way, and a hook or a part beyond the goal is dropped.
    back = ease(lane, np.array([0.0, 0.0, -4.5]), False, "lane")
    assert np.allclose(back[0], [0, 0, -4.5]) and np.allclose(back[-1], lane[-1])
    hooked = line([0, 20, 40, 60, 80, 99, 98.5], [0] * 7)
    out = ease(hooked, np.array([100.0, 0.0, 3.0]), True, "lane")
    assert np.all(np.diff(out[:, 0]) > 0) and np.allclose(out[-1], [100, 0, 3])
    with pytest.raises(ValueError, match=rf"lane.*{EASE_GAP}"):
        ease(lane, np.array([100.0, 0.0, 9.0]), True, "lane")
    with pytest.raises(ValueError, match="needs"):
        ease(line([0, 10, 20], [0, 0, 0]), np.array([20.0, 0.0, 3.0]), True, "short")


def test_bend_joints_are_checked():
    from pipeline.mobility import check_bend

    def line(xs, zs):
        xs = np.asarray(xs, float)
        return np.column_stack([xs, np.zeros_like(xs), np.asarray(zs, float)])

    before, after = line([0, 5, 10], [0, 0, 0]), line([20, 25, 30], [0, 0, 0])
    check_bend("ok", before, line([10, 15, 20], [0, 0.2, 0]), after)
    with pytest.raises(ValueError, match=r"turn kink.*start"):
        check_bend("kink", before, line([10, 12, 20], [0, 5, 0]), after)
    with pytest.raises(ValueError, match=r"turn kink.*end"):
        check_bend("kink", before, line([10, 18, 20], [0, 0, 5]), after)


def test_open_kerb_without_a_mouth_names_the_way():
    from pipeline.profiles import check_openings, unbacked_openings

    def road(way, points, edge=None):
        row = {"id": way, "points": points, "lanes": 2, "tunnel": False, "width": 8.0}
        return row if edge is None else {**row, "edge": edge}

    flags = [15, 15, 15, 14, 15, 15]  # the left kerb is open at segment 3
    main = road(11, [[x, 0.0, 0.0] for x in range(0, 70, 10)], flags)
    assert unbacked_openings([main]) == {(11, 1): [3]}
    with pytest.raises(
        ValueError, match=r"way 11.*left kerb is open at 1 segments \[3\]"
    ):
        check_openings([main], {})
    check_openings([main], {(11, 1): 1})
    # a street that runs into the kerb there explains the opening
    street = road(12, [[35.0, 0.0, -40.0], [35.0, 0.0, 0.0]])
    assert unbacked_openings([main, street]) == {}
    with pytest.raises(
        ValueError, match=r"way 11.*listed as unexplained but are backed"
    ):
        check_openings([main, street], {(11, 1): 1})
    # a bus stop on that side explains it as well
    stop = {**main, "platforms": [{"side": -1, "sM": 35.0}]}
    assert unbacked_openings([stop]) == {}


def test_drive_line_of_an_unsurveyed_way_wants_a_lane_offset():
    from pipeline.road_survey import ROADS, drive

    way = max(ROADS) + 1
    points = np.array([[0.0, 0.0], [10.0, 0.0]])
    assert drive(way, points, -2.03) == pytest.approx([-2.03, -2.03])
    for offset in (1, -1, 0.5, float("nan")):
        with pytest.raises(ValueError, match=f"way {way}.*only a side"):
            drive(way, points, offset)


def test_corner_reach_is_bounded():
    from pipeline.lanes import CORNER_REACH, corner

    first = np.array([[0.0, 0.0, 0.0], [10.0, 0.0, 0.0]])
    bend = corner(first, np.array([[20.0, 0.0, 10.0], [20.0, 0.0, 20.0]]))
    assert bend[0] == pytest.approx(first[-1]) and bend[-1] == pytest.approx(
        [20, 0, 10]
    )
    # the control point 90 m on, behind the lane, and no point at all (parallel ends)
    for second, why in [
        (
            [[100.0, 0.0, 10.0], [100.0, 0.0, 20.0]],
            r"meet 90\.0 m along the first lane",
        ),
        ([[5.0, 0.0, 10.0], [5.0, 0.0, 20.0]], r"meet -5\.0 m along the first lane"),
        ([[20.0, 0.0, 10.0], [30.0, 0.0, 10.0]], "run parallel"),
    ]:
        with pytest.raises(ValueError, match=rf"corner from \(10\.0, 0\.0\).*{why}"):
            corner(first, np.array(second))
    assert CORNER_REACH == 30.0


def test_leaving_roads_skip_a_joint_between_990_and_999(monkeypatch):
    # A short surveyed stub drawn from the border (the 신주로 start) ends at 992 m, where the next surveyed
    # way begins. entries() takes only ends from 999 m, so that joint is no border end; a lone end at 995 m still is.
    from pipeline import outer_streets

    def way(i, *pts):
        return {"id": i, "tunnel": False, "points": [[x, 0.0, z] for x, z in pts]}

    roads = [
        way(1, (-1000.0, -993.5), (-992.4, -987.2)),
        way(2, (-992.4, -987.2), (-400.0, -370.0)),
        way(3, (995.0, 0.0), (500.0, 0.0)),
        way(4, (-500.0, 0.0), (0.0, 0.0)),
    ]
    monkeypatch.setattr(outer_streets, "ROADS", {1: 0, 2: 0, 3: 0})
    assert outer_streets.leaving_roads(roads) == [1, 3]
    # the joint is only forgiven below 999 m: two ways that meet on the border both leave
    roads[1]["points"][0] = [-1000.0, 0.0, -993.0]
    roads[0]["points"][1] = [-1000.0, 0.0, -993.0]
    assert outer_streets.leaving_roads(roads) == [1, 1, 2, 3]


def test_surveyed_megi_ro_is_not_shifted_again_and_beomeo_ro_meets_it(monkeypatch):
    # align_approach moves the mapped 메기로 to the court kerb. Once 461217749 is surveyed its axis already is
    # the road, so the points stay as they are and 범어로 only snaps its end onto that axis.
    from pipeline import road_survey, station

    axis = [[-20.0 + 10 * k, 1.0 + 0.1 * k, 0.4 * k] for k in range(9)]
    side_end = [axis[4][0] + 0.3, 1.0, axis[4][2] + 0.5]
    roads = {
        461217749: {"points": [p.copy() for p in axis], "width": 13.4},
        672601505: {
            "points": [[axis[4][0] + 30, 1.0, axis[4][2] + 30], side_end],
            "width": 6.0,
        },
    }
    monkeypatch.setattr(road_survey, "ROADS", {461217749: 0})
    station.align_approach(roads)
    assert roads[461217749]["points"] == axis
    end = np.array(roads[672601505]["points"][-1])
    # the end lies on the axis polyline (within a millimetre) and keeps its direction
    on = station.nearest_on(np.array(axis), end)
    assert np.linalg.norm(on - end) < 0.002
    assert np.linalg.norm(end[[0, 2]] - np.array(side_end)[[0, 2]]) < 0.6
    # an end more than 1.5 m from the axis is an error, not a silent jump
    roads[672601505]["points"][-1] = [axis[4][0], 1.0, axis[4][2] + 4.0]
    with pytest.raises(ValueError, match="Beomeo-ro ends"):
        station.align_approach(roads)


def test_drive_lines_stay_inside_the_outer_line():
    """A lane that begins at a border start must not run outside the solid line that bounds its side.

    The unsigned clearance of lanecheck.py cannot see a drive line on the wrong side of a line.
    The first solid line beyond the outermost dash divider is the edge; one sample may touch it
    (a solid lane line), a stretch may not.
    """
    from pipeline.road_survey import ROADS

    found = []
    for way, row in ROADS.items():
        widths = np.array(row["width"])
        for side, sg in (("right", 1), ("left", -1)):
            if side not in row.get("drive", {}):
                continue
            drive = np.array(row["drive"][side])
            series = [(k, np.array(v)) for k, v in row.get("lines", [])]
            bad = []
            for s in np.arange(0.5, widths[-1, 0], 0.5):
                lines = [
                    (float(np.interp(s, v[:, 0], v[:, 1])), k)
                    for k, v in series
                    if v[0, 0] <= s <= v[-1, 0]
                ]
                dashes = [t * sg for t, k in lines if k == "dash" and t * sg > 0]
                if not dashes:
                    continue
                edges = [
                    t * sg
                    for t, k in lines
                    if k in ("yellow", "white") and t * sg > max(dashes) + 1.5
                ]
                if (
                    edges
                    and np.interp(s, drive[:, 0], drive[:, 1]) * sg > min(edges) - 0.9
                ):
                    bad.append(s)
            if len(bad) > 1:
                found.append((way, side, bad[0], bad[-1]))
    assert not found


def test_extension_seam_refuses_a_heading_jump_and_names_the_way():
    from pipeline.edgeways import (
        SEAM_LIMIT_DEG,
        check_seam,
        join_extension,
        vertex_jumps,
    )

    def route(turn_deg):
        # 30 m straight along +z, then the same length turned by turn_deg at vertex 5 (the seam).
        a = np.radians(turn_deg)
        head = [[0.0, 0.0, 6.0 * i] for i in range(6)]
        tail = [
            [6.0 * j * np.sin(a), 0.0, 30.0 + 6.0 * j * np.cos(a)] for j in range(1, 6)
        ]
        return np.array(head + tail)

    assert np.allclose(vertex_jumps(route(0)), 0)
    assert abs(vertex_jumps(route(24))[4]) == pytest.approx(24.0)
    assert check_seam("sw1", 1177509830, route(SEAM_LIMIT_DEG - 0.1), 5, 6) == []
    with pytest.raises(
        ValueError, match=r"Lane sw1 turns 24\.0 degrees.*way 1177509830"
    ):
        check_seam("sw1", 1177509830, route(24), 5, 6)
    # A corner two vertices in from the seam is the surveyed lane's: returned for the log, not refused.
    r = np.vstack([route(0), [[0.0, 0.0, 66.0], [6.0, 0.0, 66.0]]])
    found = check_seam("sw1", 1177509830, r, 5, 4)
    assert [i for i, _ in found] == [11] and abs(found[0][1]) == pytest.approx(90.0)
    # join_extension: an incoming lane (extension put in front) whose extension leaves 24 degrees off is refused,
    # and one whose surveyed lane has the corner one vertex in from the seam is joined and logged.
    raw = np.array([[0.0, 0.0, 6.0 * i] for i in range(10)])
    off = np.radians(24)
    tail = np.array(
        [[6.0 * j * np.sin(off), 0.0, -6.0 * j * np.cos(off)] for j in range(1, 6)]
    )
    with pytest.raises(
        ValueError, match=r"Lane sw-fast turns 24\.0 degrees.*way 1177509830"
    ):
        join_extension("sw-fast", 1177509830, raw, tail, True)
    straight = np.array([[0.0, 0.0, -6.0 * j] for j in range(1, 6)])
    # The loophole this replaces: a surveyed start stub (1 m, then a step of 3.6 m turned 37 degrees) one vertex in
    # from the seam was "joined and logged" because no single vertex at the seam turned. The net heading change over
    # the chords of 2 m or more on each side sees it.
    bent = np.array(
        [
            [0.0, 0.0, 0.0],
            [0.0, 0.0, 1.0],
            [3.0, 0.0, 4.0],
            [3.0, 0.0, 10.0],
            [3.0, 0.0, 16.0],
        ]
    )
    with pytest.raises(
        ValueError,
        match=r"Lane sw1 turns 3\d\.\d degrees across its seam.*way 1177509830",
    ):
        join_extension("sw1", 1177509830, bent, straight, True)
    # With the stub dropped the surveyed lane starts along its own heading and joins with no net turn.
    clean = np.array([[0.0, 0.0, 0.0], [0.0, 0.0, 6.0], [0.0, 0.0, 12.0]])
    assert len(join_extension("sw1", 1177509830, clean, straight, True)) == 8


# The first lane vertices of sw1 and sw-fast around the motorway seam at the north-east map edge before D4 (the
# survey stub of way 1177509830 hooked the deck tangent and the lanes): x, z of the vertices 50..66 of each lane
# (rounded to 0.01 m), seam at vertex 8 (the start of the surveyed lane).
SEAM_BEFORE = {
    "sw1": [
        (1008.22, -527.27), (1007.48, -525.96), (1006.72, -524.66), (1005.94, -523.4),
        (1005.13, -522.16), (1004.28, -520.95), (1003.38, -519.79), (1002.44, -518.68),
        (1001.43, -517.62), (1000.36, -516.62), (999.22, -515.68), (997.2, -514.14),
        (994.53, -512.32), (990.87, -510.07), (986.88, -507.66), (983.24, -505.45),
        (979.61, -503.23),
    ],
    "sw-fast": [
        (1011.06, -525.28), (1010.33, -524.0), (1009.58, -522.74), (1008.81, -521.5),
        (1008.01, -520.28), (1007.18, -519.09), (1006.31, -517.94), (1005.4, -516.83),
        (1004.43, -515.76), (1003.41, -514.75), (1002.32, -513.79), (999.75, -511.66),
        (996.65, -509.38), (992.77, -506.95), (988.79, -504.53), (985.16, -502.32),
        (981.54, -500.09),
    ],
}  # fmt: skip


def test_seam_check_raises_on_the_motorway_edge_of_the_data_before_the_fix():
    from pipeline.edgeways import SEAM_LIMIT_DEG, check_seam, seam_turn

    for name, pts in SEAM_BEFORE.items():
        route = np.array([[x, 0.0, z] for x, z in pts])
        # sw1: the seam is the vertex where the 4.5 m step of the surveyed lane begins (index 10); sw-fast likewise.
        k = 10
        assert abs(seam_turn(route, k)) > SEAM_LIMIT_DEG, name
        with pytest.raises(ValueError, match=rf"Lane {name} turns .* across its seam"):
            check_seam(name, 1177509830, route, k, k - 1)


def test_motorway_seams_of_the_scene_turn_less_than_the_limit():
    import json
    from pathlib import Path

    from pipeline.edgeways import SEAM_LIMIT_DEG, seam_turn

    net = json.loads(
        (Path(__file__).resolve().parents[1] / "public/scene/mobility.json").read_text()
    )
    lanes = {p["id"]: np.array(p["points"]) for p in net["paths"]}
    for name in ("sw1", "sw-fast"):
        route = lanes[name]
        chain = np.r_[
            0, np.cumsum(np.linalg.norm(np.diff(route[:, ::2], axis=0), axis=1))
        ]
        # The seam lies 240 to 285 m from the start of the extension (the 261 m deck beyond the map edge).
        ks = [i for i in range(1, len(route) - 1) if 240 < chain[i] < 285]
        assert ks
        assert max(abs(seam_turn(route, i)) for i in ks) <= SEAM_LIMIT_DEG, name
