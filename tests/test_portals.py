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
    yield from portals.rims(roads)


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
    for name, roof, _ in portals.roofs(roads):
        p = portals.spec()[name]
        # the west side runs from one end of the portal face to the other
        if "face" in p:
            for end in ("south", "north"):
                assert roof.exterior.distance(sh.Point(p["face"][end])) < 0.3, (
                    name,
                    end,
                )
        for side in ("south", "north"):
            id_, kerb, *_ = p["roof"][side]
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
            assert roof.exterior.intersection(kerb_line).length > 20, (
                id_,
                "inner kerb",
            )


def test_the_gap_between_the_approach_roads_is_covered():
    """The ground wedge between c055 and the link road 661090808 is under asphalt, not left bare."""
    shapes = [g for _, g, _ in portals.fills(roads)]
    assert any(g.contains(sh.Point(913.0, -327.8)) for g in shapes)
    assert any(g.contains(sh.Point(915.9, -327.5)) for g in shapes)


def test_the_east_cut_is_at_its_real_depth_and_the_edge_is_restored():
    """c146 and the south approach drop from the roof level to the floor (EL about 1.8, model Y -5.2) at the east face."""
    way = {r["id"]: np.asarray(r["points"]) for r in roads}
    north, south = way[170417852], way[275731393]
    assert abs(north[0, 1] - -4.43) < 0.1 and abs(north[-1, 1] - -5.14) < 0.1
    assert abs(south[0, 1] - -5.09) < 0.1 and abs(south[-1, 1] - -4.64) < 0.1
    at = lambda z: float(
        map_coordinates(terrain, np.array([[z], [1000.0]]) / 2.5 + 400, order=1)[0]
    )
    # the border column outside the walls is back at the rim level, so the diorama edge is a closed section
    for z in (-390.0, -387.5, -365.0, -362.5):
        assert at(z) > 3.5, (z, at(z))
    assert at(-366.0) >= -0.85


def test_the_ground_behind_the_east_rims_keeps_its_level_to_the_model_edge():
    """No bank of the trench roads cuts the bare ground beyond the walls: it stays at 3.3 m or more, as it was before
    the trench (the bank of 170417852 once cut it down to 2.45 m, the wall of that road did not reach the edge)."""
    xs = np.arange(992.5, 1000.1, 2.5)
    for z in (-405.0, -402.5, -400.0, -397.5, -395.0, -355.0, -352.5, -350.0):
        ground = terrain[round(z / 2.5) + 400, np.round(xs / 2.5).astype(int) + 400]
        assert np.all(ground >= 3.3), (z, ground.round(2).tolist())


def test_the_banks_of_the_south_approach_leave_the_ground_north_of_c113_and_under_the_roof():
    """275731393 has a wall on both sides, so its 1:1.9 bank does not cut the bare ground north of c113
    (it once lowered it by 0.21-0.84 m) or the ground under the c114 roof (it once pressed it to 0.4 m)."""
    at = lambda x, z: terrain[round(z / 2.5) + 400, round(x / 2.5) + 400]
    for x in np.arange(972.5, 990.1, 2.5):
        assert at(x, -387.5) >= 3.4 and at(x, -390.0) >= 3.3, (x,)
    for x in (987.5, 990.0, 992.5):
        assert at(x, -395.0) >= 3.5 and at(x, -392.5) >= 3.5, (x,)
    for z in np.arange(-372.5, -357.4, 2.5):
        for x in (965.0, 967.5, 970.0):
            assert at(x, z) >= 3.7, (x, z, at(x, z))
