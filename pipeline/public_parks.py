"""Paved areas and tree clearances in the municipal park plans.

All bearings here run from east towards +Z, in degrees. Exercise machines
stand at points read from aerial and street photographs.
"""

import json
from pathlib import Path

import numpy as np
import shapely as sh

from .civic import site

PARKS = json.loads(Path("data/overrides/public-parks.json").read_text())
FLOORS = {
    "walk": (187, 169, 143),
    "path": (187, 169, 143),
    "clay": (175, 108, 82),
    "stone": (197, 191, 180),
    "concrete": (169, 156, 140),
    "rubber": (84, 138, 134),
    "plaza": (179, 169, 155),
    "play": (204, 166, 122),
    "swing": (197, 154, 119),
    "mini": (67, 130, 78),
    "rose": (184, 168, 149),
    "pavilion": (165, 151, 123),
    "hexagon": (165, 151, 123),
    "arbor": (176, 152, 112),
    "rest": (147, 133, 118),
    "jet": (193, 189, 181),
    "mist": (188, 127, 89),
    "twin": (187, 169, 143),
    "cascade": (141, 142, 139),
    "stoneWall": (149, 142, 125),
    "playTerrace": (169, 131, 93),
    "redCourt": (190, 119, 84),
    "seal": (157, 149, 132),
    "pergolaArc": (141, 132, 113),
    "pergola": (183, 167, 142),
    "bike": (153, 151, 143),
    "seat": (189, 177, 156),
    "net": (68, 136, 94),
    "turf": (65, 122, 68),
    "half": (75, 139, 122),
    "garden": (128, 111, 86),
    "tree": (122, 108, 84),
    "bed": (104, 112, 72),
}
SURFACES = {"path", "clay", "stone", "concrete", "rubber"}
GROUND = SURFACES | {"walk"}
# Trunk distance from each surface. The tree rings stand inside their floors.
CLEARANCE = {"unit": 1.3} | dict.fromkeys(GROUND, 0.86)
FURNITURE = {
    "bike": (4.6, 2.4),
    "seat": (2.65, 1.13),
    "pergola": (5.1, 4.4),
    "pavilion": (10.4, 9.3),
    "hexagon": (4.6, 4),
    "arbor": (5.7, 2.8),
    "rest": (6.2, 12.84),
    "jet": (22.12, 12.32),
    "mist": (37.97, 4.98),
    "twin": (11.82, 4.89),
    "cascade": (13.46, 8.76),
    "stoneWall": (7.4, 0.89),
    "playTerrace": (16.6, 14.8),
    "redCourt": (34.37, 13.63),
    "pergolaArc": (10.14, 3.69),
}
# The path paving runs on below these. Other furniture has its own floor.
PAVED = {
    "walk",
    "bike",
    "pergola",
    "seat",
    "pavilion",
    "hexagon",
    "arbor",
    "rest",
    "twin",
    "pergolaArc",
    "redCourt",
}
# Ground space of the free-standing exercise frames beyond their listed size.
FRAMES = {
    "invert": (0.8, 1.5),
    "pullup": (0.2, 0.3),
    "stall": (0.2, 0.5),
    "ladder": (0.2, 0.2),
    "parallel": (0.3, 0.2),
    "arch": (0.1, 1.0),
    "twist": (0.8, 0.8),
    "tap": (0.2, 0.4),
    "lift": (0.2, 1.1),
    "pushup": (0.2, 0.3),
    "boards": (0, 0.6),
    "seat": (0.8, 1.8),
    "duo": (2.5, 2.5),
    "levels": (4, 3.1),
    "dip": (0, 1),
    "spin": (0.8, 0.8),
    "bench": (1.6, 0.5),
    "roller": (1, 1),
}

# Functions with one metre of ground space. All others get 1.55 m.
SHORT = {"wave", "disc", "wheel", "wheels", "raise", "rim", "rings", "roller"}


def mist_axis(ground, start, stop):
    park = next(p for p in PARKS if p["id"] == "48330-00077")
    _, x, z, deg = next(f for f in park["furniture"] if f[0] == "mist")
    a = np.deg2rad(deg)
    along = np.arange(start, stop + 1)
    u, v = x + np.cos(a) * along, z + np.sin(a) * along
    return np.stack([u, ground(u, v) + 0.067, v], axis=1)


def pad(x, z, deg, w, d):
    return site(x, z, deg)(-w / 2, -d / 2, w, d)


def floor(row):
    if "disc" in row:
        x, z, radius = row["disc"]
        return sh.Point(x, z).buffer(radius, quad_segs=20)
    return sh.Polygon(np.reshape(row["ring"], (-1, 2)))


def footprint(unit):
    """Ground space of one machine. A column carries a function on one side
    or on both."""
    kind, size = unit["kind"], unit.get("size", [])
    place = unit["x"], unit["z"], unit["deg"]
    if kind not in FRAMES:
        front, *rest = [1.0 if part in SHORT else 1.55 for part in kind.split("+")]
        back = rest[0] if rest else 0.2
        return site(*place)(-0.45, -back, 0.9, back + front)
    along, across = FRAMES[kind]
    if kind == "pullup":
        along += size[0] * (len(size) - 1)
    elif size:
        along += size[0]
    if kind in ("ladder", "parallel"):
        across += size[1]
    return pad(*place, along, across)


def plots(park):
    for row in park.get("pads", []):
        yield "walk", pad(*row)
    for w, *path in park["paths"]:
        yield "walk", sh.LineString(np.reshape(path, (-1, 2))).buffer(w / 2)
    # A later floor lies on the earlier ones and on the paths.
    floors = [(row["kind"], floor(row)) for row in park.get("floors", [])]
    yield from floors
    for kind, x, z, radius in park["circles"]:
        if kind == "roundStone":
            yield "walk", sh.Point(x, z).buffer(radius, quad_segs=24)
            continue
        spot = sh.Point(x, z)
        if kind == "garden" and not any(p.contains(spot) for _, p in floors):
            # Keep the route continuous around the planted islands.
            yield (
                "walk",
                spot.buffer(radius + 2.19).difference(spot.buffer(radius)),
            )
        yield kind, spot.buffer(radius)
    for field in park["courts"]:
        outline = pad(field["x"], field["z"], field["deg"], field["w"], field["d"])
        if field["kind"] == "net":
            # The spectator risers extend past the west sideline.
            steps = site(field["x"], field["z"], field["deg"])(
                -field["w"] / 2 - 2.05, -10.23, 2.06, 20.46
            )
            outline = outline.union(steps)
        yield field["kind"], outline
    for unit in park["equipment"]:
        yield "unit", footprint(unit)
    for kind, x, z, deg in park["furniture"]:
        yield kind, pad(x, z, deg, *FURNITURE[kind])


def paint(grid, color, growth, available, cx, cz):
    shapes = [(shape, kind) for park in PARKS for kind, shape in plots(park)]
    palette = list(FLOORS)
    areas = grid(
        [(s, palette.index(k) + 1) for s, k in shapes if k in FLOORS], len(color)
    )
    visible = (areas > 0) & available
    color[visible] = np.array(list(FLOORS.values()))[areas[visible] - 1]
    growth[visible] = 0
    reserved = sh.union_all(
        [p.buffer(CLEARANCE.get(kind, 1.53), quad_segs=3) for p, kind in shapes]
    )
    mask = sh.union_all(
        [reserved]
        + [sh.Point(x, z).buffer(1.98) for p in PARKS for x, z, _ in p["lamps"]]
    )
    return ~sh.contains_xy(mask, cx - 999.5, cz - 999.5)


def ringed():
    """Trees in round kerbs among the machines, at their place on the aerial.
    Their heights are estimates."""
    for park in PARKS:
        for i, (kind, x, z, _) in enumerate(park["circles"]):
            if kind == "tree":
                yield x, z, 5.3 + 0.31 * (i * 7 % 5)


def plant(d, available, occupied):
    """Estimate crowns inside the park boundary only. Retain open paths."""
    for park in PARKS:
        plots_here = list(plots(park))
        planted = [d.areas[i].shape for i in park.get("areas", [])]
        planted += [sh.Polygon(row) for row in park.get("groves", [])]
        if not planted:
            continue
        mask = (
            sh.union_all(planted)
            .buffer(-0.93)
            .difference(
                sh.union_all(
                    [p.buffer(1.23 if k in GROUND else 2.1) for k, p in plots_here]
                    + [sh.Point(x, z).buffer(2.55) for x, z, _ in park["lamps"]]
                )
            )
        )
        if mask.is_empty:
            continue
        rng = np.random.default_rng(sum(map(ord, park["id"])))
        x0, z0, x1, z1 = np.rint(mask.bounds).astype(int)
        for z in range(z0, z1 + 1, 4):
            for x in range(x0, x1 + 1, 4):
                c, r = (x + 1000, z + 1000) + rng.integers(-1, 2, 2)
                if not (4 <= c < 1996 and 4 <= r < 1996 and available[r, c]):
                    continue
                if occupied[r - 3 : r + 4, c - 3 : c + 4].any() or not sh.contains_xy(
                    mask, c - 999.5, r - 999.5
                ):
                    continue
                occupied[r, c] = True
                yield c, r, rng.uniform(5.85, 10.82), int(rng.choice([0, 0, 0, 1, 2]))
                for _ in range(3):
                    i, j = (c, r) + rng.integers(-2, 3, 2)
                    if (
                        available[j, i]
                        and not occupied[j, i]
                        and sh.contains_xy(mask, i - 999.5, j - 999.5)
                    ):
                        occupied[j, i] = True
                        yield i, j, rng.uniform(1.14, 2.35), 0
        for kind, x, z, radius in park["circles"]:
            if kind == "garden":
                c, r = round(x + 999.5), round(z + 999.5)
                if available[r, c]:
                    yield c, r, 8.17 + 0.42 * radius, 0


def paving():
    """One surface across path junctions. Store each centimetre vertex once."""
    areas = []
    for park in PARKS:
        plots_here = list(plots(park))
        angle = park.get("angle", 5.6)
        walk = sh.union_all([p for k, p in plots_here if k in PAVED])
        layers = {(park.get("pattern", "path"), angle): walk}
        for row in park.get("floors", []):
            shape, style = floor(row), (row["kind"], row.get("angle", angle))
            layers = {key: patch.difference(shape) for key, patch in layers.items()}
            # Join equal paving so that no seam crosses its joints.
            layers[style] = layers[style].union(shape) if style in layers else shape
        # Courts, planted islands and play circles draw their own ground.
        # Machines, play sets, tree rings and the shrub bed stand on the floor.
        blocked = sh.union_all(
            [
                p
                for k, p in plots_here
                if k not in PAVED | SURFACES | {"unit", "playset", "tree", "bed"}
            ]
        )
        for (name, turn), patch in layers.items():
            patch = patch.difference(blocked)
            if patch.is_empty:
                continue
            shape = sh.set_precision(patch.simplify(0.04), 0.01).segmentize(1.84)
            cells = sh.constrained_delaunay_triangles(shape)
            data = sh.get_coordinates(cells).reshape(-1, 4, 2)[:, :3]
            points, index = np.unique(
                np.rint(data.reshape(-1, 2) * 100).astype(int),
                axis=0,
                return_inverse=True,
            )
            areas.append([name, points.tolist(), index.ravel().tolist(), turn])
    return areas
