"""Static structures around the Line 2 termini in the perspective scene.

The city traffic file, stop chainages and clipping in the detailed square are
independent of this layer. Track heights in the valley are visual estimates.
"""

import numpy as np
import shapely as sh
from scipy.interpolate import CubicSpline
from shapely.ops import substring

from .geo import load, xz

# Keep the mapped footprints for overlap tests, contact shadows and trees,
# but render surveyed structures in place of the generic extrusions.
CUSTOM = {
    (219.25, -1351): 21.9,  # Yangsan station
    (-1269, 2014.75): 18.8,  # PNU Yangsan Campus station
    (798, -1975): 19.6,  # stadium canopy
    (786, -2188): 18.9,  # gymnasium
}


def survey():
    return {
        int(i): sh.LineString([xz(*p) for p in rows])
        for i, rows in load("northern-rail.json.gz").items()
    }


def regular(line, gap=6.7):
    raw = sh.get_coordinates(line)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(raw, axis=0), axis=1))]
    marks = np.linspace(0, s[-1], int(np.ceil(s[-1] / gap)) + 1)
    # Do not drift on the straight tangents between the two stations.
    base = sh.get_coordinates(line.segmentize(27))
    joint = np.r_[0, np.cumsum(np.linalg.norm(np.diff(base, axis=0), axis=1))]
    return CubicSpline(joint, base, bc_type="natural")(marks)


def elevate(coords, controls):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(coords, axis=0), axis=1))]
    y = np.interp(s, *np.transpose(controls))
    return np.column_stack([coords[:, 0], y, coords[:, 1]]).round(3).tolist()


def pair(left, right, seam, levels):
    # Use nearest positions on the second alignment. The tracks widen to
    # accept the island platform immediately before the transfer concourse.
    a = regular(left)
    b = sh.get_coordinates(
        sh.line_interpolate_point(right, sh.line_locate_point(right, sh.points(a)))
    )
    b[-1] = right.coords[-1]
    seam = np.asarray(seam)
    assert np.max(np.abs(seam[:, ::2] - [left.coords[0], right.coords[0]])) < 0.03
    a[0], b[0] = seam[:, ::2]
    return [elevate(q, levels) for q in [a, b]]


def regional_tracks(d, tracks):
    w = survey()
    a, b = d.tracks
    clip = sh.box(-1600, -2020, 1010, -1000)
    north = []
    for line, ids in [
        (a, [543010455, 810645627, 1575743364]),
        (b, [1550491668, 1470187753, 1575743365]),
    ]:
        joined = sh.line_merge(
            sh.MultiLineString([line.intersection(clip), *[w[i] for i in ids]])
        )
        if joined.coords[0][1] < -1010:
            joined = sh.reverse(joined)
        north.append(joined)
    clip = sh.box(-1550, 1000, 0, 2068)
    pull = [a.intersection(clip), b.intersection(clip)]
    south = [sh.reverse(line) if line.coords[0][1] > 1010 else line for line in pull]
    agt = sh.reverse(w[1470187733])
    seam = sh.get_coordinates(d.ways[817989698].shape)[0]
    assert np.linalg.norm(seam - agt.coords[0]) < 0.1
    main = sh.line_merge(sh.MultiLineString([agt, substring(w[817989699], 0, 451)]))
    if main.coords[0][1] < -1900:
        main = sh.reverse(main)
    # Use identical split and rejoin coordinates for both tracks. Short
    # workshop spurs in the source have no verified terminal structure.
    branch = sh.reverse(w[1470187732])
    forks = sh.get_coordinates(branch)[-1]
    # The OSM end of the loop is a shared vertex. Preserve it across sampling.
    joint = sh.Point(forks)
    assert main.distance(joint) < 0.05
    s = main.project(joint)
    before = regular(substring(main, 0, s), 5.2)
    beyond = regular(substring(main, s, main.length), 6.7)
    through = elevate(
        np.vstack((before, beyond[1:])),
        [(0, 15.74), (50, 16.27), (149, 16.27), (s, 15.88), (454, 14.6)],
    )
    loop = elevate(
        regular(branch, 5.2),
        [(0, 15.74), (50, 16.27), (149, 16.27), (branch.length, 15.88)],
    )
    loop[-1] = through[len(before) - 1]
    # The single guideway divides on either side of Yangsan Jungang.
    return {
        "north": pair(
            *north,
            [tracks[0]["points"][-2], tracks[1]["points"][1]],
            [
                (0, 17.5),
                (213, 15.73),
                (344, 15.32),
                (512, 15.32),
                (823, 14.14),
                (1011, 13.69),
                (1114, 13.68),
            ],
        ),
        "south": pair(
            *south,
            [tracks[0]["points"][1], tracks[1]["points"][-2]],
            [(0, 13.6), (194, 13.33), (504, 11.228), (846, 10.58), (969, 11.1)],
        ),
        "central": [through, loop],
    }


def verges(streets):
    """Rows along the crown of the levees, not along the low water line.

    The individual trees are illustrative. Negative offsets follow the
    outer (uphill) side of the riverside path at the two northern stations.
    """
    offsets = {
        "cd2e6fff": [(-6.65, 8.71), (13.9, 11.8)],
        "dbee64d8": [(-7.42, 10.53)],
        "41b2389f": [(-9.24, 9.62)],
        "91fffb8b": [(-10.6, 13.44), (11.51, 11.53)],
        "0986ac96": [(10.41, 12.61)],
        "2ca60df2": [(8.47, 11.36)],
        "eac4080e": [(-8.83, 8.93)],
        "d0c93850": [(-9.05, 10.31)],
        "f307aa05": [(10.8, 13.2)],
        "f9727379": [(9.7, 16.3)],
        "11a14500": [(9.34, 8.5)],
    }
    rng = np.random.default_rng(573971765)
    for w in streets:
        path = sh.LineString(w["p"])
        for d, interval in offsets.get(w["id"], []):
            curve = sh.offset_curve(path, d)
            for s in np.arange(14.13, curve.length - 11, interval):
                if rng.random() < 0.113:
                    continue
                x, z = curve.interpolate(s).coords[0]
                if max(abs(x), abs(z)) > 1006:
                    yield [x, z]
    for x, z, r, n in [
        (-1180, 2041, 14, 14),
        (-1191, 2056, 9, 5),
        (-1206, 2017, 11, 8),
        (-1050, 1961, 10, 9),
    ]:
        for j in range(n):
            a = j * 2.39996
            d = r * ((j + 0.4) / n) ** 0.5
            yield [x + np.cos(a) * d, z + np.sin(a) * d]


def grove(plans, streets):
    """Approximate vegetation near the track from the mapped park and verges."""
    w = survey()
    rows = []

    def line(ax, az, bx, bz, step):
        count = round(np.hypot(bx - ax, bz - az) / step)
        rows.extend(np.linspace([ax, az], [bx, bz], max(2, count + 1)).tolist())

    line(85, -1175, 294, -1514, 8.8)
    line(101, -1158, 293, -1483, 11.7)
    line(302, -1520, 455, -1762, 9.6)
    line(313, -1584, 421, -1774, 7.9)
    line(316, -1627, 406, -1778, 12.4)
    line(447, -1789, 511, -1841, 8.1)
    line(585, -1858, 838, -1899, 7.4)
    line(625, -1888, 757, -1911, 8.4)
    # Begin past Yeongdae-gyo’s eastern sidewalk and the flared approach.
    line(547.42, -1933.12, 668, -2120, 7.42)
    line(614, -1945, 704, -2091, 8.63)
    line(746, -2129, 842, -2098, 7.1)
    line(841, -2040, 866, -2118, 7.7)
    line(905, -2042, 1042, -2411, 8.3)
    line(944, -2042, 1085, -2421, 8.9)
    line(544, -1885, 650, -2097, 9.14)
    line(733, -1822, 778, -1839, 6.8)
    # Keep the covered concourse between the two runs clear.
    line(-1307, 2055, -1293, 2017, 6.7)
    line(-1289, 1994, -1279, 1973, 6.7)
    line(-1224, 1965, -1271, 2102, 8.3)
    line(-1254, 1907, -1222, 1809, 6.9)
    line(-1216, 1923, -1193, 1859, 7.2)
    # Yangju park follows the bend along the outside of the guideway.
    rng = np.random.default_rng(488866308)
    park = sh.Polygon(w[488866308]).buffer(-3.2)
    raw = np.mgrid[735:866:6.42, -1890:-1640:6.42].reshape(2, -1).T
    raw += rng.uniform(-2.24, 2.24, raw.shape)
    rows.extend(raw[sh.contains_xy(park, *raw.T)].tolist())
    rows.extend(verges(streets))
    points = np.array(rows)
    points += rng.uniform(-0.873, 0.873, points.shape)
    # Account for both guideways and reject points close to walls.
    from .geo import District

    d = District()
    links = [
        d.ways[i].shape
        for i in (817989698, 164775773, 1548519907, 1548519908, 1470187754)
    ]
    links.extend(
        w[i]
        for i in (
            543010455,
            810645627,
            1550491668,
            1470187753,
            1575743364,
            1575743365,
            1470187732,
            1470187733,
            817989699,
        )
    )
    forbidden = sh.union_all(
        [l.buffer(7.47) for l in links] + [sh.Polygon(w[657287902]).buffer(3.3)]
    )
    keep = ~sh.contains_xy(forbidden, *points.T)
    keep[
        sh.STRtree(plans).query(sh.points(points), predicate="dwithin", distance=3.36)[
            0
        ]
    ] = False
    roads = [
        sh.LineString(np.asarray(q) * 0.1).buffer(width * 0.5 + 1.61)
        for _, kind, width, q in load("regional-links.json.gz")
        if kind != "rail"
        and any(-25500 < z < -10000 or 17700 < z < 22400 for _, z in q)
    ]
    keep[sh.STRtree(roads).query(sh.points(points), predicate="intersects")[0]] = False
    return points[keep]
