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
