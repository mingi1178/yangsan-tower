"""Cross-check the park survey with the assembled city, including clearances."""

import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh

from pipeline import toll
from pipeline.public_parks import GROUND, PARKS, SURFACES, paving, plots
from pipeline.streets import ground_line

scene = Path("public/scene")
city = json.load(gzip.open(scene / "city.json.gz"))


def trunks():
    data = gzip.decompress((scene / "trees.bin.gz").read_bytes())
    return sh.points(np.frombuffer(data, "<i2").reshape(-1, 5)[:, [0, 2]] / 10)


def test_park_surfaces():
    """No stale geometry, degenerate triangles or inverted normals after snapping."""
    assert city["parkPaving"] == paving() + toll.paving()
    for kind, points, faces, angle in city["parkPaving"]:
        assert kind in SURFACES | {"square", "honeycomb", "brick", "asphalt"}
        assert abs(angle) <= 360
        verts = np.array(points)[np.reshape(faces, (-1, 3))]
        assert np.all(np.linalg.det(verts[:, 1:] - verts[:, :1]) < 0)


def test_park_clearances():
    buildings = sh.STRtree([sh.Polygon(v["rings"][0]) for v in city["buildings"]])
    surface = [r for r in city["roads"] if not r["tunnel"]]
    roads = sh.STRtree([ground_line(r).buffer(r["width"] / 2) for r in surface])
    trees = sh.STRtree(trunks())
    for park in PARKS:
        shapes = list(plots(park))
        shapes.extend(
            ("light", sh.Point(x, z).buffer(0.25)) for x, z, _ in park["lamps"]
        )
        planted = sh.union_all([p for k, p in shapes if k in ("garden", "tree")])
        for i, (kind, p) in enumerate(shapes):
            loc = park["name"], kind, p.centroid.wkt
            assert p.is_valid, loc
            assert not len(buildings.query(p, predicate="intersects")), loc
            for j in roads.query(p, predicate="intersects"):
                assert kind in GROUND and not surface[j]["lanes"], (
                    loc,
                    surface[j]["id"],
                )
            if kind not in ("garden", "tree"):
                assert not len(
                    trees.query(
                        p.buffer(0.39).difference(planted), predicate="intersects"
                    )
                ), loc
            if kind in GROUND:
                continue
            for other, q in shapes[:i]:
                # Everything may stand on a floor, but a lamp keeps off the paths.
                if other not in GROUND or (kind, other) == ("light", "walk"):
                    assert not p.intersects(q), (loc, other, q.centroid.wkt)


def test_exercise_survey():
    """Machines located on photographs, keyed by the row number of the 2021
    municipal register. None is visible at its rows 20, 150, 235 and 238."""
    survey = {
        21: 2,
        138: 8,
        139: 25,
        166: 3,
        168: 3,
        181: 9,
        188: 8,
        189: 6,
        190: 8,
        207: 9,
        209: 6,
        236: 11,
    }
    sites = [p for p in PARKS if p["equipment"]]
    assert {p["gymRef"]: len(p["equipment"]) for p in sites} == survey
    assert len(sites) == len(survey)
    for site in sites:
        # Four machines stand on the verge beside their paving.
        ground = sh.union_all([p for kind, p in plots(site) if kind in GROUND])
        for unit in site["equipment"]:
            spot = sh.Point(unit["x"], unit["z"])
            assert ground.distance(spot) < 1.1, (site["name"], unit)


def test_ringed_trees():
    """Each surveyed kerb has one trunk in its centre."""
    trees = sh.STRtree(trunks())
    rings = [c for p in PARKS for c in p["circles"] if c[0] == "tree"]
    assert len(rings) == 19
    for _, x, z, radius in rings:
        near = trees.query(sh.Point(x, z).buffer(radius), predicate="intersects")
        assert (
            len(near) == 1 and trees.geometries[near[0]].distance(sh.Point(x, z)) < 0.1
        ), (x, z)
