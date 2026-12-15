import numpy as np
import pytest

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
