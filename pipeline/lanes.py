"""Planar chainage and explicit connections for directed vehicle lanes."""

import numpy as np
import shapely as sh

from .profiles import chain


def clean(points):
    p = np.array(points, dtype=float)
    return p[np.r_[True, np.diff(chain(p[:, [0, 2]])) > 0.025]]


def project(p, anchor):
    return sh.LineString(p[:, [0, 2]]).project(sh.Point(anchor[0], anchor[-1]))


def cut(p, a=None, b=None):
    s = chain(p[:, [0, 2]])
    lo = 0 if a is None else (a if np.isscalar(a) else project(p, a))
    hi = s[-1] if b is None else (b if np.isscalar(b) else project(p, b))
    assert hi > lo, (a, b)
    stations = np.r_[lo, s[(s > lo + 0.05) & (s < hi - 0.05)], hi]
    return np.stack([np.interp(stations, s, c) for c in p.T], axis=1)


def connect(*curves):
    result = [curves[0].copy()]
    for curve in curves[1:]:
        a, b = result[-1][-1], curve[0]
        gap = np.linalg.norm((a - b)[[0, 2]])
        assert gap < 4, (a, b)
        result[-1][-1] = (a + b) * 0.5
        result.append(curve[1:].copy())
    return clean(np.vstack(result))


def bend(a, b, control):
    t = np.linspace(0, 1, 17)[:, None]
    return a * (1 - t) ** 2 + 2 * t * (1 - t) * np.array(control) + b * t * t


def corner(x, y):
    # Meet the two projected tangents while interpolating elevation.
    u, v = x[-1], y[0]
    t = x[-1] - x[-2]
    a, _ = np.linalg.solve(np.column_stack([t, y[1] - v])[[0, 2]], (v - u)[[0, 2]])
    control = u + t * a
    control[1] = (u[1] + v[1]) * 0.5
    return bend(u, v, control)
