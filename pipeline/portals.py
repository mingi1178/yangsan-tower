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
            yield (
                name,
                sh.Polygon(ring).buffer(0),
                _along_edge(ring, ys, fill.get("reach", REACH)),
            )


def _along_edge(ring, ys, reach=REACH):
    """Level near the closed outline `ring`, which has the heights `ys` at its corners.

    It is the lowest height of the outline within one cell diagonal of the point, so
    a node that bilinear ground reads over the surface is never left above any of it. A fill whose outline climbs
    steeply (a refuge between a low side road and a high kerb) may name a larger `reach` for the ground only.
    """
    closed = np.vstack([ring, ring[:1]])
    line = sh.LineString(closed)
    at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(closed, axis=0), axis=1))]
    along = np.linspace(0, line.length, int(line.length / 0.25) + 1)
    edge = sh.get_coordinates(sh.line_interpolate_point(line, along))
    level = np.interp(along, at, np.r_[ys, ys[0]])

    def height(xz):
        gap = np.hypot(*(xz[:, None, :] - edge[None]).transpose(2, 0, 1))
        low = np.where(gap <= reach, level, np.inf).min(axis=1)
        return np.where(np.isinf(low), level[gap.argmin(axis=1)], low)

    return height


def mouths(roads):
    """Box of each tunnel mouth, wall to wall and `depth` metres into the tunnel, and its floor level."""
    for name, p in spec().items():
        if "face" not in p:
            continue
        (sx, sz), (nx, nz) = p["face"]["south"], p["face"]["north"]
        along = np.array([nx - sx, nz - sz])
        along /= np.linalg.norm(along)
        normal = np.array([-along[1], along[0]])
        a, b = np.array([sx, sz]), np.array([nx, nz])
        ends, floors = [], []
        for way in (p["ways"]["south"], p["ways"]["north"]):
            pts = np.asarray(_way(roads, way)["points"])
            d = (pts[:, [0, 2]] - a) @ normal
            far, near = (0, -1) if abs(d[0]) > abs(d[-1]) else (-1, 0)
            ends.append(d[far])
            floors.append(pts[near, 1])
        # into the tunnel: away from the approach roads, the side their far ends lie on (as `portalFrame`)
        into = (-normal if sum(ends) > 0 else normal) * p["depth"]
        floor = min(floors)
        # the ground stops 9 cm under the floor, as at every other mouth (`Terrain.mouths`)
        yield name, sh.Polygon([a, b, b + into, a + into]), floor - 0.09 + CLEARANCE


def _walls(p):
    """Inner face and back of each wall of a trench, as lines from the portal face to the model edge."""
    t = p["trench"]
    inner = {k: sh.LineString(t[k]) for k in ("north", "south")}
    # the back lies on the far side from the other wall
    other = {"north": inner["south"], "south": inner["north"]}
    back = {}
    for k, line in inner.items():
        a, b = (line.offset_curve(d) for d in (t["thickness"], -t["thickness"]))
        back[k] = a if a.distance(other[k]) > b.distance(other[k]) else b
    return inner, back


def rims(roads):
    """Ground beside each trench wall: from the wall to the left kerb of the at-grade road beside the cut, up to the
    model edge. Yields (name, polygon, level) with the level a function of the plan points, the kerb height at their x."""
    for name, p in spec().items():
        if "trench" not in p:
            continue
        inner, _ = _walls(p)
        edge = p["border"]["x"]
        cut = sh.box(-1e4, -1e4, edge, 1e4)
        # the half plane away from the tunnel: the roof and the head own the rest
        (sx, sz), (nx, nz) = p["face"]["south"], p["face"]["north"]
        u = np.array([nx - sx, nz - sz]) / np.hypot(nx - sx, nz - sz)
        n = np.array([-u[1], u[0]])
        if n[0] < 0:
            n = -n
        a = np.array([sx, sz])
        outside = sh.Polygon(
            [a - u * 1e3, a + u * 1e3, a + u * 1e3 + n * 1e3, a - u * 1e3 + n * 1e3]
        )
        for k, (way, side) in p["trench"]["rims"].items():
            road = _way(roads, way)
            kerb, ys = _kerb(
                road,
                side,
                0,
                sum(
                    np.linalg.norm(
                        np.diff(np.asarray(road["points"])[:, [0, 2]], axis=0), axis=1
                    )
                ),
            )
            line = inner[k]
            # the kerb stretch beside the wall, from the face to the edge
            beside = sh.LineString(kerb).intersection(
                outside & sh.box(-1e4, -1e4, edge, 1e4)
            )
            pts = np.asarray(beside.coords)
            pts = pts[np.argsort(-pts[:, 0])]
            if pts[0, 0] < edge - 1e-6:
                # the square end of the road stops short of the edge: carry its kerb on to it
                d = pts[0] - pts[1]
                pts = np.vstack([pts[0] + d * ((edge - pts[0, 0]) / d[0]), pts])
            ring = list(line.coords) + list(pts)
            poly = sh.Polygon(ring).buffer(0).intersection(cut)
            ks = np.argsort(kerb[:, 0])
            level = lambda xz, kerb=kerb, ys=ys, ks=ks: np.interp(
                xz[:, 0], kerb[ks, 0], ys[ks]
            )
            yield f"{name} {k} rim", poly, level


def paved(roads, only=None):
    """Street-raster shapes (polygon, 1) for the landscape; with `only`, those of the portals of that name."""
    return [
        (g, 1)
        for n, g, _ in (*roofs(roads), *fills(roads), *rims(roads))
        if only is None or n.startswith(only)
    ]


def section(h, x, z, roads):
    """Give the model edge back its geological section beside a trench.

    The flat cut that `relief.clear` makes beside a retaining wall reaches the border nodes of the rims, so the section
    at the east edge would dive into the trench there. The border nodes at least 1.5 m behind a wall (and the ones
    under the at-grade road beside it) go back up to 0.2 m under the rim (the ground the roads beside the trench stand on).
    """
    for name, p in spec().items():
        if "trench" not in p:
            continue
        edge, (lo, hi) = p["border"]["x"], p["border"]["seal"]
        inner, _ = _walls(p)
        j = int(np.argmin(abs(x[0] - edge)))
        # the rim levels: the kerb height at the edge
        rim = {
            n.split()[1]: float(level(np.array([[edge, 0.0]]))[0])
            for n, _, level in rims(roads)
            if n.startswith(f"{name} ")
        }
        # the walls at the edge: the nodes this far behind their backs belong to the rims
        gap = p["trench"]["thickness"] + 1.5
        north = inner["north"].coords[-1][1] - gap
        south = inner["south"].coords[-1][1] + gap
        for i in range(h.shape[0]):
            zz = float(z[i, j])
            if not lo <= zz <= hi:
                continue
            if zz <= north:
                side = "north"
            elif zz >= south:
                side = "south"
            else:
                continue
            h[i, j] = max(h[i, j], rim[side] - 0.2)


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
