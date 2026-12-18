"""Paved ground at the portals of the underpasses.

Over the Dabang underpass the two approach roads join over the tunnel roof, which
is asphalt from the portal face to Yangsan-daero, and a refuge island fills the
corner of the junction (src/world/portals.ts draws both), with a patch of asphalt
between the approach roads. The ground model has a plain there, so it gets street
colour (no foliage, no street trees) and is cut under the new surfaces. The cut
takes the nodes of every grid cell that touches a surface, so ground up to one
cell outside the edge goes down with it (see `pave`).
"""

import json
from functools import lru_cache

import numpy as np
import shapely as sh

from .ledger import SCHEDULES

REACH = 2.5 * np.sqrt(2)  # one cell diagonal: bilinear ground reads that far out
CLEARANCE = 0.15  # ground below the paving, m


@lru_cache(maxsize=1)
def spec():
    return json.loads((SCHEDULES / "underpass-portals.json").read_text())["portals"]


def _kerb(road, side, start, end):
    """Plan points and centre-line heights of one kerb (side -1 left, 1 right), from station `start` to `end`."""
    p = np.asarray(road["points"])
    q = p[:, [0, 2]]
    step = np.diff(q, axis=0)
    step /= np.maximum(np.linalg.norm(step, axis=1), 1e-6)[:, None]
    along = np.vstack([step[0], step[1:] + step[:-1], step[-1]])
    along /= np.linalg.norm(along, axis=1)[:, None]
    # (-z, x) is the right normal in plan, as roadFrame's offset to the right
    half = np.asarray(road["widths"]) / 2 * side
    out = q + along[:, ::-1] * [-1, 1] * half[:, None]
    at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    a, b = sorted((start, end))
    s = np.r_[a, at[(at > a + 0.05) & (at < b - 0.05)], b]
    if start > end:
        s = s[::-1]
    xz = np.column_stack([np.interp(s, at, out[:, 0]), np.interp(s, at, out[:, 1])])
    return xz, np.interp(s, at, p[:, 1])


def _way(roads, way):
    for r in roads:
        if r["id"] == way:
            return r
    raise ValueError(f"portals: way {way} is not in the scene")


def roofs(roads):
    """Outline of each tunnel roof (out along the south kerb, back along the north one) and the level under it."""
    for name, p in spec().items():
        (w1, *south), (w2, *north) = p["roof"]["south"], p["roof"]["north"]
        s, ys = _kerb(_way(roads, w1), *south)
        n, yn = _kerb(_way(roads, w2), *north)
        ring = np.vstack([s, n[::-1]])
        yield name, sh.Polygon(ring).buffer(0), _along_x(s, ys, n, yn)


def _along_x(south, ys, north, yn):
    """Level (a function of the plan points `xz`) of the lower of the two kerbs the roof lies between, at their x."""
    ks, kn = np.argsort(south[:, 0]), np.argsort(north[:, 0])

    def level(xz):
        x = xz[:, 0]
        return np.minimum(
            np.interp(x, south[ks, 0], ys[ks]), np.interp(x, north[kn, 0], yn[kn])
        )

    return level


def fills(roads):
    """Outline of each fill in the corner of a junction (refuge island, asphalt between roads) and its level."""
    for name, p in spec().items():
        for fill in p["fills"]:
            ring = [(x, z) for x, z, *_ in fill["outline"]]
            ys = []
            for x, z, way, _ in fill["outline"]:
                pts = np.asarray(_way(roads, way)["points"])
                line = sh.LineString(pts[:, [0, 2]])
                at = np.r_[
                    0,
                    np.cumsum(np.linalg.norm(np.diff(pts[:, [0, 2]], axis=0), axis=1)),
                ]
                ys.append(np.interp(line.project(sh.Point(x, z)), at, pts[:, 1]))
            yield name, sh.Polygon(ring).buffer(0), _along_edge(ring, ys)


def _along_edge(ring, ys):
    """Level near the closed outline `ring`, which has the heights `ys` at its corners.

    It is the lowest height of the outline within one cell diagonal of the point, so
    a node that bilinear ground reads over the surface is never left above any of it.
    """
    closed = np.vstack([ring, ring[:1]])
    line = sh.LineString(closed)
    at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(closed, axis=0), axis=1))]
    along = np.linspace(0, line.length, int(line.length / 0.25) + 1)
    edge = sh.get_coordinates(sh.line_interpolate_point(line, along))
    level = np.interp(along, at, np.r_[ys, ys[0]])

    def height(xz):
        gap = np.hypot(*(xz[:, None, :] - edge[None]).transpose(2, 0, 1))
        low = np.where(gap <= REACH, level, np.inf).min(axis=1)
        return np.where(np.isinf(low), level[gap.argmin(axis=1)], low)

    return height


def mouths(roads):
    """Box of each tunnel mouth, wall to wall and `depth` metres into the tunnel, and its floor level."""
    for name, p in spec().items():
        (sx, sz), (nx, nz) = p["face"]["south"], p["face"]["north"]
        along = np.array([nx - sx, nz - sz])
        along /= np.linalg.norm(along)
        into = np.array([-along[1], along[0]]) * p["depth"]
        a, b = np.array([sx, sz]), np.array([nx, nz])
        floor = min(
            _way(roads, p["ways"]["south"])["points"][-1][1],
            _way(roads, p["ways"]["north"])["points"][0][1],
        )
        # the ground stops 9 cm under the floor, as at every other mouth (`Terrain.mouths`)
        yield name, sh.Polygon([a, b, b + into, a + into]), floor - 0.09 + CLEARANCE


def paved(roads):
    """Street-raster shapes (polygon, 1) for the landscape."""
    return [(g, 1) for _, g, _ in (*roofs(roads), *fills(roads))]


def pave(h, x, z, roads):
    """Lower the grid under each surface to a little below it (never raise).

    Bilinear ground over a surface reads the four corners of each cell, so a node
    outside the surface goes down with it when a cell it belongs to touches the
    surface. Nothing further out is touched.
    """
    step = float(x[0, 1] - x[0, 0])
    for _, g, level in (*roofs(roads), *fills(roads), *mouths(roads)):
        zone = g.buffer(REACH)
        sh.prepare(zone)
        near = sh.contains_xy(zone, x.ravel(), z.ravel()).reshape(h.shape)
        i, j = np.nonzero(near)
        cells = sh.box(x[i, j] - step, z[i, j] - step, x[i, j] + step, z[i, j] + step)
        touched = sh.intersects(g, cells)
        near[:] = False
        near[i[touched], j[touched]] = True
        low = level(np.c_[x[near], z[near]]) if callable(level) else level
        h[near] = np.minimum(h[near], low - CLEARANCE)
