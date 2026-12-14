"""Cross-check the park survey with the assembled city, including clearances."""

import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh

from pipeline.public_parks import PARKS, paving, plots
from pipeline.streets import road_line

scene = Path("public/scene")
city = json.load(gzip.open(scene / "city.json.gz"))


def test_park_surfaces():
    """No stale geometry, degenerate triangles or inverted normals after snapping."""
    assert city["parkPaving"] == paving()
    for kind, points, faces, angle in city["parkPaving"]:
        assert kind in ("gym", "path", "square", "clay", "honeycomb", "stone")
        assert abs(angle) <= 360
        verts = np.array(points)[np.reshape(faces, (-1, 3))]
        assert np.all(np.linalg.det(verts[:, 1:] - verts[:, :1]) < 0)


def test_park_clearances():
    buildings = sh.STRtree([sh.Polygon(v["rings"][0]) for v in city["buildings"]])
    surface = [r for r in city["roads"] if not (r["raised"] or r["tunnel"])]
    roads = sh.STRtree([road_line(r).buffer(r["width"] / 2) for r in surface])
    data = np.frombuffer(
        gzip.decompress((scene / "trees.bin.gz").read_bytes()), "<i2"
    ).reshape(-1, 5)
    trees = sh.STRtree(sh.points(data[:, [0, 2]] / 10))
    for park in PARKS:
        shapes = list(plots(park))
        shapes.extend(
            ("light", sh.Point(x, z).buffer(0.25)) for x, z, _ in park["lamps"]
        )
        gardens = sh.union_all([p for k, p in shapes if k == "garden"])
        for i, (kind, p) in enumerate(shapes):
            loc = park["name"], kind, p.centroid.wkt
            assert p.is_valid, loc
            assert not len(buildings.query(p, predicate="intersects")), loc
            for j in roads.query(p, predicate="intersects"):
                assert kind == "walk" and not surface[j]["lanes"], (
                    loc,
                    surface[j]["id"],
                )
            if kind != "garden":
                assert not len(
                    trees.query(
                        p.buffer(0.39).difference(gardens), predicate="intersects"
                    )
                ), loc
            if kind != "walk":
                for other, q in shapes[:i]:
                    if other != "walk" or kind == "light":
                        assert not p.intersects(q), (loc, other, q.centroid.wkt)


def test_exercise_register():
    """Units per site in the 2021 municipal register, keyed by its row number."""
    register = {
        20: 2,
        21: 6,
        138: 8,
        139: 17,
        150: 4,
        166: 2,
        168: 3,
        181: 9,
        188: 9,
        189: 7,
        190: 8,
        207: 9,
        209: 8,
        235: 14,
        236: 13,
        238: 3,
    }
    sites = [p for p in PARKS if p["equipment"]]
    assert {
        p["gymRef"]: sum(len(row["items"]) for row in p["equipment"]) for p in sites
    } == register
    assert len(sites) == len(register)


def test_station_doors_stay_clear():
    """Exit 2 and the annex door at Namyangsan open between the machine rows."""
    station = json.loads(Path("data/overrides/station.json").read_text())
    c, s = np.cos(station["angle"]), np.sin(station["angle"])

    def apron(x, w):
        # From the glazed wall out to the cycleway, in station axes.
        corners = [(x - w / 2, 21.8), (x + w / 2, 21.8), (x + w / 2, 27.6)]
        corners.append((x - w / 2, 27.6))
        return sh.Polygon(
            [
                (station["x"] + c * u + s * v, station["z"] - s * u + c * v)
                for u, v in corners
            ]
        )

    doors = [apron(1.17, 2.92), apron(-16.07, 7.27)]
    rows = [p for site in PARKS for kind, p in plots(site) if kind == "gym"]
    assert min(p.distance(door) for p in rows for door in doors) > 0.25
    assert sum(p.distance(doors[0]) < 2 for p in rows) == 2
