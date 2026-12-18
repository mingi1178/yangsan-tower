import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.ndimage import map_coordinates

from pipeline import portals

root = Path("public/scene")
city = json.loads(gzip.decompress((root / "city.json.gz").read_bytes()))
roads = city["roads"]
terrain = (
    np.frombuffer(gzip.decompress((root / "height.bin.gz").read_bytes()), dtype="<i2")
    .reshape(801, 801)
    .astype("float64")
    * 0.01
)
trees = np.frombuffer(
    gzip.decompress((root / "trees.bin.gz").read_bytes()), dtype="<i2"
).reshape(-1, 5) / np.array([10, 100, 10, 100, 1])


def surfaces():
    yield from portals.roofs(roads)
    yield from portals.fills(roads)


def test_no_tree_stands_on_a_portal_roof_or_refuge():
    for name, shape, _ in surfaces():
        sh.prepare(shape)
        assert not sh.contains_xy(shape, trees[:, 0], trees[:, 2]).any(), name


def test_ground_lies_below_the_paving():
    for name, shape, level in surfaces():
        inner = shape.buffer(-0.5)
        assert not inner.is_empty, name
        x0, z0, x1, z1 = inner.bounds
        xs, zs = np.meshgrid(np.arange(x0, x1, 0.5), np.arange(z0, z1, 0.5))
        inside = sh.contains_xy(inner, xs.ravel(), zs.ravel())
        x, z = xs.ravel()[inside], zs.ravel()[inside]
        ground = map_coordinates(terrain, np.array([z, x]) / 2.5 + 400, order=1)
        top = level(np.c_[x, z]) if callable(level) else level
        assert np.all(ground <= top - 0.1), (name, float(np.max(ground - top)))


def test_the_trench_floor_is_at_its_real_depth():
    """The floor at the portal face is about 8 m under the roof (EL 1.6, model Y -5.4); see data/README.md."""
    way = {r["id"]: np.asarray(r["points"]) for r in roads}
    assert abs(way[275735653][-1, 1] - -5.39) < 0.05
    assert abs(way[170417862][0, 1] - -5.39) < 0.05
    for points in (way[275735653], way[170417862]):
        k = np.argmin(abs(points[:, 0] - 860))
        assert abs(points[k, 1] - -4.56) < 0.1


def test_ground_in_the_tunnel_mouth_lies_below_its_floor():
    for name, shape, level in portals.mouths(roads):
        inner = shape.buffer(-0.5)
        x0, z0, x1, z1 = inner.bounds
        xs, zs = np.meshgrid(np.arange(x0, x1, 0.5), np.arange(z0, z1, 0.5))
        inside = sh.contains_xy(inner, xs.ravel(), zs.ravel())
        x, z = xs.ravel()[inside], zs.ravel()[inside]
        ground = map_coordinates(terrain, np.array([z, x]) / 2.5 + 400, order=1)
        # `level` is the floor less 9 cm plus the clearance the other surfaces keep
        floor = level - portals.CLEARANCE + 0.09
        assert np.all(ground <= floor - 0.08), (name, float(np.max(ground - floor)))


def test_the_roof_lies_between_the_left_kerbs_not_over_the_approach_roads():
    way = {r["id"]: r for r in roads}
    (name, roof, _), *rest = portals.roofs(roads)
    assert not rest
    face = portals.spec()[name]["face"]
    # the west side runs from one end of the portal face to the other
    for end in ("south", "north"):
        assert roof.exterior.distance(sh.Point(face[end])) < 0.3, end
    for side in ("south", "north"):
        id_, kerb, *_ = portals.spec()[name]["roof"][side]
        road = way[id_]
        pts = np.asarray(road["points"])
        centre = sh.LineString(pts[:, [0, 2]])
        assert roof.intersection(centre).length < 0.5, (id_, "centre line")
        # the kerb on the other side of the road (side +1) is outside the roof
        outer, _ = portals._kerb(road, -kerb, 0, centre.length)
        assert not sh.contains_xy(roof, outer[:, 0], outer[:, 1]).any(), (
            id_,
            "outer kerb",
        )
        inner, _ = portals._kerb(road, kerb, 0, centre.length)
        # and the roof is bounded by the left kerb over most of the stretch it spans
        kerb_line = sh.LineString(inner).buffer(0.05)
        assert roof.exterior.intersection(kerb_line).length > 20, (id_, "inner kerb")


def test_the_gap_between_the_approach_roads_is_covered():
    """The ground wedge between c055 and the link road 661090808 is under asphalt, not left bare."""
    shapes = [g for _, g, _ in portals.fills(roads)]
    assert any(g.contains(sh.Point(913.0, -327.8)) for g in shapes)
    assert any(g.contains(sh.Point(915.9, -327.5)) for g in shapes)
