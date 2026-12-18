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


# A corner meets the end tangent of one lane with the start tangent of the next. The control point
# may lie this far (plan) along the first tangent; today's largest is 22.6 m.
CORNER_REACH = 30.0


def corner(x, y):
    # Meet the two projected tangents while interpolating elevation.
    u, v = x[-1], y[0]
    t = x[-1] - x[-2]
    where = f"from ({u[0]:.1f}, {u[2]:.1f}) to ({v[0]:.1f}, {v[2]:.1f})"
    try:
        a, _ = np.linalg.solve(np.column_stack([t, y[1] - v])[[0, 2]], (v - u)[[0, 2]])
    except np.linalg.LinAlgError:
        raise ValueError(f"corner {where}: the two lane ends run parallel") from None
    reach = a * float(np.hypot(*t[[0, 2]]))
    if not 0 < reach <= CORNER_REACH:
        raise ValueError(
            f"corner {where}: the tangents meet {reach:.1f} m along the first lane "
            f"(0 to {CORNER_REACH} m allowed)"
        )
    control = u + t * a
    control[1] = (u[1] + v[1]) * 0.5
    return bend(u, v, control)


def turn_per_metre(p):
    """Heading change (rad) at each inner vertex of a lane, per metre (mean of the two segments)."""
    q = np.asarray(p, dtype=float)[:, [0, 2]]
    step = np.diff(q, axis=0)
    length = np.hypot(*step.T)
    heading = np.arctan2(step[:, 1], step[:, 0])
    turn = np.abs((np.diff(heading) + np.pi) % (2 * np.pi) - np.pi)
    return turn / np.maximum((length[1:] + length[:-1]) / 2, 1e-6)


def soften(p, limit, reach=8.0, rounds=400, only=None):
    """Round off the vertices of a lane that turn more than `limit` rad per metre.

    Each bad vertex and the vertices within `reach` metres of it move towards the middle of
    their neighbours (strongest at the bad vertex), until none is left. The two ends stay, and
    so does the height of every point. Lanes that already obey the limit come back unchanged.
    With `only` (one flag per point), just the flagged vertices may move.
    """
    p = np.array(p, dtype=float)
    if len(p) < 4:
        return p
    for _ in range(rounds):
        bad = turn_per_metre(p) > limit
        if only is not None:
            bad &= np.asarray(only)[1:-1]
        bad = np.flatnonzero(bad) + 1
        if not len(bad):
            break
        s = chain(p[:, [0, 2]])
        weight = np.zeros(len(p))
        for i in bad:
            near = np.abs(s - s[i]) < reach
            weight = np.maximum(
                weight,
                np.where(near, np.cos(np.pi / 2 * np.abs(s - s[i]) / reach) ** 2, 0),
            )
        weight[[0, -1]] = 0
        if only is not None:
            weight = weight * np.asarray(only)
        mid = (p[:-2, [0, 2]] + p[2:, [0, 2]]) / 2
        p[1:-1, [0, 2]] += (mid - p[1:-1, [0, 2]]) * (0.5 * weight[1:-1])[:, None]
    else:
        raise ValueError(
            f"soften: a lane still turns {turn_per_metre(p).max():.3f} rad/m after {rounds} rounds (limit {limit})"
        )
    return p


def blend_in(tail, seam, heading, reach):
    """Replace the first `reach` metres of `tail` by a curve that leaves `seam` along `heading`.

    `tail` runs away from the seam (its first point is the seam). The curve is a quintic that starts
    at the seam with the given heading (x, z unit vector) and ends on the old tail with the old
    direction there, so the lane has no corner where it meets the lane on the other side.
    """
    tail = np.asarray(tail, dtype=float)
    s = chain(tail[:, [0, 2]])
    reach = min(reach, s[-1] * 0.8)
    k = int(np.searchsorted(s, reach))
    k = max(2, min(k, len(tail) - 2))
    a = tail[0, [0, 2]]
    b = tail[k, [0, 2]]
    ta = np.asarray(heading, dtype=float)
    tb = (tail[k + 1, [0, 2]] - tail[k - 1, [0, 2]]) / np.hypot(
        *(tail[k + 1, [0, 2]] - tail[k - 1, [0, 2]])
    )
    run = float(s[k])
    n = max(4, int(np.ceil(run / 1.5)))
    u = np.linspace(0, 1, n + 1)[:, None]
    # Quintic Hermite with no curvature at either end: the lane leaves the seam straight along `heading`
    # (a cubic bends hardest right there), and the slower traffic of a ramp does not hold the mainline.
    h = [
        1 - 10 * u**3 + 15 * u**4 - 6 * u**5,
        u - 6 * u**3 + 8 * u**4 - 3 * u**5,
        10 * u**3 - 15 * u**4 + 6 * u**5,
        -4 * u**3 + 7 * u**4 - 3 * u**5,
    ]
    xz = h[0] * a + h[1] * ta * run + h[2] * b + h[3] * tb * run
    y = np.interp(u[:, 0] * run, s, tail[:, 1])
    out = np.column_stack([xz[:, 0], y, xz[:, 1]])
    return np.vstack([out, tail[k + 1 :]])
