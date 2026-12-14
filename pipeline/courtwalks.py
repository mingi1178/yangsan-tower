"""Front walks for reviewed housing. The route to each stair is approximate."""

import numpy as np
import shapely as sh

from . import housing, public_parks, quarters
from .geo import REGION, pieces
from .streets import road_line


def join_landings(walks, streets, obstacles, stops):
    """Give each island with a front door a path to an existing street.
    Look for gaps between buildings along the outer edge of the paving.
    """
    groups = list(pieces(walks))
    index = sh.STRtree(streets)
    connected = []
    waiting = []
    for path in groups:
        if len(index.query(path, predicate="dwithin", distance=0.18)):
            connected.append(path)
        elif len(stops.query(path, predicate="dwithin", distance=0.18)):
            waiting.append(path)
    extensions = []
    while waiting:
        targets = [*streets, *connected]
        target_index = sh.STRtree(targets)
        added = []
        remaining = []
        for path in waiting:
            reach = target_index.query(path, predicate="dwithin", distance=45)
            if not len(reach):
                remaining.append(path)
                continue
            # Test straight links first, then allow an offset starting point
            # to get round the projecting end of a residential block.
            edge = path.exterior
            steps = np.arange(0, edge.length, max(2.35, edge.length / 150))
            samples = sh.line_interpolate_point(edge, steps)
            options = []
            for i in sorted(reach):
                dest = targets[i]
                options.append(sh.shortest_line(path, dest))
                if dest.distance(path) > 33:
                    continue
                d = sh.distance(samples, dest)
                options.extend(sh.shortest_line(samples[d < 33], dest))
            found = False
            for line in sorted(options, key=lambda p: p.length):
                if line.length < 0.018 or len(
                    obstacles.query(line, predicate="dwithin", distance=1.2)
                ):
                    continue
                span = line.buffer(1.19, quad_segs=2)
                if not REGION.covers(line):
                    continue
                extensions.append(span)
                added.extend([span, path])
                found = True
                break
            if not found:
                remaining.append(path)
        if not added:
            break
        connected.extend(added)
        waiting = remaining
    return sh.union_all([*groups, *extensions], grid_size=0.005)


def links(roads, buildings):
    lanes = [
        road_line(r).buffer(r["width"] * 0.5, quad_segs=2)
        for r in roads
        if not r["raised"] and not r["tunnel"]
    ]
    paths = [p for p, kind in quarters.paths() if kind == 2]
    drives = [p for p, t in quarters.paths() if t == 1]
    goals = [*paths, *lanes, *drives]
    network = sh.STRtree(goals)
    avoid = [
        *buildings,
        *(v for v, _ in housing.bays()),
        *(p for p, _, _ in quarters.furniture()),
        *quarters.tree_pits(roads),
    ]
    barriers = sh.STRtree(avoid)
    stops = []
    for entrance, normal in housing.entrance_axes(13):
        threshold = entrance + 4.65 * normal
        pad = sh.LineString([entrance - 0.42 * normal, threshold]).buffer(
            2.28, cap_style="flat"
        )
        if not REGION.intersects(pad):
            continue
        paths.append(pad)
        stops.append(sh.Point(entrance + 3.85 * normal))
        source = sh.Point(threshold)
        choices = []
        for j in network.query(source, predicate="dwithin", distance=38):
            surface = goals[j]
            if surface.covers(source):
                choices.append((0, j, None))
                continue
            q = sh.shortest_line(source, surface)
            delta = np.array(q.coords[-1]) - threshold
            ahead = delta @ normal
            if ahead < -1.55:
                continue
            # Prefer a short straight path with one bend. Never run the
            # connecting segment through an end wall or a parked car.
            length = np.linalg.norm(delta)
            weight = length + 1.19 * (length - ahead)
            turn = threshold + normal * np.clip(ahead * 0.63, 0, 5.72)
            edge = sh.LineString(
                [
                    threshold - normal * 1.43,
                    turn,
                    threshold + delta * (1 + 0.32 / length),
                ]
            )
            apron = edge.buffer(1.62, cap_style="flat", quad_segs=2)
            if not len(barriers.query(apron, predicate="intersects")):
                choices.append((weight, j, apron))
        if choices:
            best = min(choices, key=lambda item: item[:2])[2]
            if best is not None:
                paths.append(best)
        else:
            # Dead ends remain short where the outside survey stops.
            step = sh.LineString([threshold - normal * 0.51, threshold + normal * 6])
            paths.append(step.buffer(1.62, cap_style="flat"))
    walks = sh.union_all(paths, grid_size=0.015).intersection(REGION)
    # Cut at the actual curb. Local asphalt, parking and the surveyed parks
    # have their own surface.
    parks = [p for park in public_parks.PARKS for _, p in public_parks.plots(park)]
    masks = [*lanes, *avoid, *drives, *parks]
    nearby = sh.STRtree(masks).query(walks, predicate="dwithin", distance=4.0)
    cut = sh.union_all([masks[i] for i in sorted(nearby)], grid_size=0.012)
    clipped = walks.difference(cut.buffer(0.038, quad_segs=1))
    linked = join_landings(clipped, [*lanes, *drives], barriers, sh.STRtree(stops))
    clipped = linked.intersection(REGION).difference(cut.buffer(0.038, quad_segs=1))
    return sh.union_all([q for q in pieces(clipped) if q.area > 0.18]).simplify(0.024)


def paving(tiles, walks, terrain):
    """Cut the pavement into the very same triangles as the ground GLB.
    Use integer centimetres and per-tile indices to keep the optional layers small.
    """
    vertices, faces = terrain
    xyz = vertices[faces.astype(int)]
    xz = xyz[:, :, [0, 2]]
    boxes = sh.polygons(xz)
    index = sh.STRtree(boxes)
    inside = walks.buffer(-0.19, join_style="mitre", mitre_limit=1.93)
    bands = [inside, walks.difference(inside)]
    for tile_id, tile in enumerate(tiles):
        x, z = tile_id % 4 * 500 - 1000, tile_id // 4 * 500 - 1000
        bounds = sh.box(x, z, x + 500, z + 500)
        if not walks.intersects(bounds):
            continue
        points = {}
        indices = []
        limits = []
        for mask in bands:
            sheet = bounds.intersection(mask)
            cells = np.sort(index.query(sheet, predicate="intersects"))
            if not len(cells):
                limits.append(len(indices))
                continue
            # Limit the polygon work for each source triangle to its own sector.
            parts = list(pieces(sheet))
            local = sh.STRtree(parts)
            i, j = local.query(boxes[cells], predicate="intersects")
            order = np.lexsort((j, i))
            face = cells[i[order]]
            fragments = sh.intersection(boxes[face], np.asarray(parts)[j[order]])
            fragments = sh.constrained_delaunay_triangles(fragments)
            facets, owners = sh.get_parts(fragments, return_index=True)
            if len(facets):
                sources = face[owners]
                coords = sh.get_coordinates(facets).reshape(-1, 4, 2)[:, :3]
                plane = xyz[sources]
                norm = np.cross(plane[:, 1] - plane[:, 0], plane[:, 2] - plane[:, 0])
                base = plane[:, 0]
                dy = (coords - base[:, None, [0, 2]]) @ (
                    norm[:, [0, 2]] / norm[:, 1, None]
                )[:, :, None]
                yy = base[:, 1, None] - dy[:, :, 0]
                packed = np.rint(
                    np.stack([coords[:, :, 0] - x, yy, coords[:, :, 1] - z], axis=2)
                    * 100
                ).astype(int)
                # Ensure all top faces point upwards even when the overlay
                # has been split at a terrain edge or round a planting island.
                a, b, c = np.transpose(packed, (1, 0, 2))
                orientation = np.cross(b - a, c - a)[:, 1]
                packed[orientation < 0] = packed[orientation < 0, ::-1]
                for p in packed[orientation != 0].reshape(-1, 3).tolist():
                    indices.append(points.setdefault(tuple(p), len(points)))
            limits.append(len(indices))
        if points:
            tile["paving"] = [list(points), indices, limits[0]]
