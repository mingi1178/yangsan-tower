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


# Most that a joint reaches for points to drop, so that it leaves no short kink.
STUB = 1.5


def _trim(curve, end, joint, reach):
    """Drop the points within `reach` metres of the joint from one end of a curve.

    The end itself stays (it is replaced by the joint) and so does one more point.
    """
    p = curve if end else curve[::-1]
    near = np.linalg.norm((p[:-1] - joint)[:, [0, 2]], axis=1) < reach
    keep = len(p) - 1
    while keep > 1 and near[keep - 1]:
        keep -= 1
    out = np.vstack([p[:keep], p[-1:]])
    return out if end else out[::-1]


def connect(*curves, names=None):
    """Join curves end to start at the average of the two ends.

    `names` gives one label per curve (a way id, a lane) for the message when a joint fails.
    """
    names = names or [f"curve {i}" for i in range(len(curves))]
    result = [curves[0].copy()]
    for k, curve in enumerate(curves[1:], 1):
        a, b = result[-1][-1], curve[0]
        gap = np.linalg.norm((a - b)[[0, 2]])
        where = f"{names[k - 1]} and {names[k]}"
        if not gap < 4:
            raise ValueError(
                f"{where} are {gap:.1f} m apart at the joint, at most 4 m allowed"
            )
        # Averaging the two ends moves the joint by up to half the gap, which leaves a
        # short stub when either curve has a point close to the new joint. Drop those.
        joint = (a + b) * 0.5
        reach = min(STUB, gap / 2 + 0.5)
        result[-1] = _trim(result[-1], True, joint, reach)
        curve = _trim(curve, False, joint, reach)
        # A step that survives the trim must still run the way its curve ran.
        before, after = result[-1][-2], curve[1]
        if np.dot((joint - before)[[0, 2]], (a - before)[[0, 2]]) <= 0 or (
            np.dot((after - joint)[[0, 2]], (after - b)[[0, 2]]) <= 0
        ):
            raise ValueError(
                f"{where} have a step that points backwards at the joint ({gap:.1f} m gap)"
            )
        result[-1][-1] = joint
        result.append(curve[1:].copy())
    return clean(np.vstack(result))


# A route that changes carriageway may start this far (plan) from the lane that it follows, and is
# eased over this run (smoothstep). The Y at 청운로 meets at 4 to 5 m.
EASE_GAP, EASE_REACH = 8.0, 35.0


def ease(curve, goal, end, name, reach=EASE_REACH):
    """Move one end of a curve to `goal` and let the shift fade to nothing over `reach` metres.

    `end` is True for the last point. The curve keeps its own shape beyond `reach`. A short hook
    at the end (the survey snaps its axis to the mapped node) is dropped, and so is any part of
    the curve that already lies beyond the goal, so that the lane never doubles back.
    """
    p = np.array(curve if end else curve[::-1], dtype=float)
    while len(p) > 3:
        before, after = p[-2] - p[-3], p[-1] - p[-2]
        if np.dot(before[[0, 2]], after[[0, 2]]) >= 0:
            break
        p = np.delete(p, -2, axis=0)
    goal = np.asarray(goal, dtype=float)
    line = sh.LineString(p[:, [0, 2]])
    at = line.project(sh.Point(goal[0], goal[2]))
    if 0.05 < at < line.length - 0.05:
        p = cut(p, b=at)
    # The end itself is replaced by the goal, so a stub of a metre or two before it goes too.
    while len(p) > 3 and np.hypot(*(p[-1] - p[-2])[[0, 2]]) < 2.0:
        p = p[:-1]
    shift = goal[[0, 2]] - p[-1, [0, 2]]
    gap = float(np.hypot(*shift))
    if not gap <= EASE_GAP:
        raise ValueError(
            f"{name}: its {'end' if end else 'start'} is {gap:.2f} m from the lane it meets (limit {EASE_GAP} m)"
        )
    run = chain(p[:, [0, 2]])
    if run[-1] < reach:
        raise ValueError(
            f"{name}: only {run[-1]:.1f} m long, it needs {reach} m to ease"
        )
    u = np.clip(1 - (run[-1] - run) / reach, 0, 1)
    p[:, [0, 2]] += shift * (u * u * (3 - 2 * u))[:, None]
    return p if end else p[::-1]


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
