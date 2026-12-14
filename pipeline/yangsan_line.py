"""The Yangsan test guideway. The station is in the perspective backdrop."""

import numpy as np
import shapely as sh
from scipy.interpolate import CubicSpline

from .geo import REGION

WAY = 659862294
STATION = 1089038345


def northern(d, seam):
    """Continue the unmanned section to the next station on its mapped arc.
    This is static context. It must not extend the trial run or its chainage.
    """
    raw = sh.get_coordinates(d.ways[817989698].shape)
    assert np.linalg.norm(seam - raw[-1]) < 0.1
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(raw, axis=0), axis=1))]
    count = int(np.ceil(s[-1] / 4.45))
    gap = np.linspace(0, s[-1], count + 1)
    q = CubicSpline(s, raw, bc_type="natural")(gap)
    y = np.interp(
        s[-1] - gap,
        [0, 198, 334, 548, 715, 842],
        [11.81, 11.81, 12.86, 15.04, 15.74, 15.74],
    )
    return np.column_stack((q[:, 0], y, q[:, 1])).round(3).tolist()


def guideway(d, terrain):
    # Chainage increases towards Nopo. Follow an entire pair of bogies
    # beyond each edge, inside the station roof or the portal at the bend.
    route = [1583661464, 659862292, WAY, 1470187730]
    line = sh.line_merge(sh.MultiLineString([d.ways[i].shape for i in route]))
    raw = sh.get_coordinates(line)
    if raw[0, 1] > raw[-1, 1]:
        raw = raw[::-1]
    stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(raw, axis=0), axis=1))]
    plan = CubicSpline(stations, raw, bc_type="natural")
    line = sh.LineString(plan(np.linspace(0, stations[-1], 1501)))
    station = d.ways[STATION].shape
    centre = line.project(station.centroid)
    junction = line.project(sh.Point(d.ways[WAY].shape.coords[0]))
    edge = line.intersection(REGION)
    a, b = (line.project(sh.Point(edge.coords[j])) for j in (0, -1))
    assert a > 15 and b < line.length - 15 and edge.geom_type == "LineString"
    # Subdivide before taking lateral offsets. Insert both exact cut points.
    s = np.r_[
        np.linspace(0, a, 49)[:-1],
        np.linspace(a, b, 65),
        np.linspace(b, line.length, 55)[1:],
    ]
    q = sh.get_coordinates(sh.line_interpolate_point(line, s))
    # Absolute levels are estimated. Start descending after the road crossing.
    y = np.interp(
        s, [0, a + 50, a + 100, b, line.length], [11.81, 11.81, 11.32, 9.12, 5.62]
    )
    supports = []
    # Place the first two visible columns beside the surface lanes.
    for t, offset in [(53, 8.54), (94, 6.83), (125, 0.59), (156, 0), (186, 0)]:
        along = junction + t
        axis = sh.get_coordinates(line.interpolate(along))[0]
        tangent = sh.get_coordinates(line.interpolate(along + 1.0))[0] - axis
        x, z = axis + offset * np.array([tangent[1], -tangent[0]]) / np.linalg.norm(
            tangent
        )
        supports.append([x, float(terrain.height(x, z)), z, along])
    second = sh.get_coordinates(d.ways[1470187731].shape)
    fork = sh.LineString(second)
    if fork.coords[0][1] < fork.coords[-1][1]:
        fork = sh.reverse(fork)
    branch = sh.get_coordinates(
        sh.line_interpolate_point(fork, np.arange(0, fork.length, 3))
    )
    return {
        "way": WAY,
        "points": np.column_stack((q[:, 0], y, q[:, 1])).round(3).tolist(),
        "supports": np.round(supports, 2).tolist(),
        "northern": northern(d, q[0]),
        "inside": [48, 112],
        "station": [*np.round(station.centroid.coords[0], 2), round(centre, 2)],
        "siding": np.column_stack(
            (branch[:, 0], np.full(len(branch), y[0]), branch[:, 1])
        )
        .round(3)
        .tolist(),
        "origin": round(junction, 2),
    }
