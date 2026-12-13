"""Create a synthetic surface atlas and tree positions from land use and NDVI."""

import numpy as np
import shapely as sh
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy import ndimage as nd

from .streets import WALK, road_line
from .terrain import smooth


def draw_grid(shapes, size, default=0, dtype="uint8"):
    step = 2000 / size
    return rasterize(
        shapes,
        out_shape=(size, size),
        transform=Affine(step, 0, -1000, 0, step, -1000),
        fill=default,
        dtype=dtype,
    )


def landscape(d, t, roads, buildings, dest):
    rng = np.random.default_rng(42)
    # physical coverage map, one sample per metre
    n = 2000
    idx = np.arange(n, dtype="float32") + 0.5 - 1000
    x, z = np.meshgrid(idx, idx)
    green = t.greens(x, z)
    h = t.height(x, z)
    shore = nd.map_coordinates(
        t.distance, [(z + 1000) / 2.5, (x + 1000) / 2.5], order=1
    ).astype("float32")
    # Material indices: urban, industrial, grass, park, sand, pitches, parking, woodland
    areas = []
    pitches = []
    lots = []
    for w in d.areas.values():
        k = w.tags
        use = k.get("landuse")
        mode = 0
        if use in ("residential", "commercial"):
            mode = 1
        if use == "industrial" or k.get("amenity") == "school":
            mode = 2
        if use in ("grass", "farmland"):
            mode = 3
        if k.get("leisure") == "park":
            mode = 4
        if use == "forest" or k.get("natural") in ("wood", "heath"):
            mode = 8
        if k.get("leisure") in ("pitch", "playground"):
            mode = 6 if k.get("sport") else 5
            pitches.append(w)
        if k.get("amenity") == "parking" and not k.get("building"):
            mode = 7
            lots.append(w)
        if mode:
            areas.append((w.shape, mode))
    land = draw_grid(sorted(areas, key=lambda kv: kv[1]), n)

    def noise(step):
        data = rng.normal(0, 1, (step, step)).astype("float32")
        return nd.zoom(data, n / step, order=1)

    growth = np.clip(smooth(0.18, 0.64, green + noise(280) * 0.07), 0, 1)
    growth = np.where((land == 4) | (land == 3) | (land == 8), 0.97, growth)
    growth = np.where((land == 1) | (land == 2), growth * 0.72, growth)
    growth = np.where((x < -140) & (shore < 13), 0.86, growth)
    grain = (
        noise(32) * 0.044 + noise(125) * 0.026 + noise(500) * 0.044 + noise(n) * 0.038
    )

    def tint(rgb):
        return np.array(rgb, dtype="float32")

    grass = tint([131, 170, 102]) + noise(50)[:, :, None] * tint([8, 6, 1])
    grass[land == 8] = [94, 137, 75]
    hard = tint([191, 190, 179])
    color = hard + (grass - hard) * growth[:, :, None]
    color[(land == 0) & (x > 180) & (z < 300) & (green < 0.24)] = [192, 190, 178]
    color[land == 5] = [216, 180, 135]
    color[land == 6] = [96, 161, 137]
    color[land == 7] = [153, 155, 150]
    apron = sh.Polygon(
        [
            (-76, 44),
            (-10, -23),
            (14, -38),
            (48, -10),
            (16, 142),
            (-91, 167),
            (-142, 115),
        ]
    )
    plaza = draw_grid(
        [
            (apron, 1),
            (d.areas[659651679].shape, 2),
            (d.areas[659651680].shape, 2),
            (
                sh.Polygon(
                    [
                        (-71, -229),
                        (-49, -249),
                        (84, -237),
                        (81, -219),
                        (-29, -156),
                        (-54, -161),
                        (-72, -183),
                    ]
                ),
                3,
            ),
        ],
        n,
    )
    color[(plaza == 1) & (land != 7)] = [182, 181, 168]
    color[plaza == 2] = [186, 83, 67]
    color[(plaza == 3) & (land != 6) & (land != 5)] = [217, 185, 137]
    growth[plaza > 0] = 0
    # Grassed levees and planted screens along the two waterways. The
    # industrial land-use polygon includes a narrow belt of trees.
    floodplain = (x > -274) & (x < -181) & (z > 43) & (z < 194) & (shore > 0)
    belts = [
        [
            (-168, 147),
            (-168, 115),
            (-154, 95),
            (-125, 67),
            (-95, 44),
            (-70, 30),
            (-40, 9),
            (-18, -6),
        ],
        [(-165, 104), (-143, 78), (-116, 56), (-78, 32), (-39, 5), (-11, -14)],
        [(-153, 108), (-140, 90), (-127, 79), (-114, 74)],
        [(-170, 160), (-163, 185), (-131, 219), (-111, 244)],
        [(-106, 249), (-58, 206), (-13, 170), (18, 149)],
        [(23, 143), (43, 128), (45, 90), (53, 48), (48, 20), (44, 2)],
        [(38, 130), (39, 97), (47, 48), (43, 20), (40, 7)],
    ]
    verges = draw_grid([(sh.LineString(line).buffer(4.8), 1) for line in belts], n) > 0
    verges &= (land != 6) & (land != 7) & (shore > 1)
    growth[verges | floodplain] = 0.95
    color[verges | floodplain] = grass[verges | floodplain] * [0.87, 0.94, 0.87]
    color[shore < 5] = [145, 155, 119]
    # Soft contact occlusion around walls, curb edges, viaducts and canopy roots.
    bmask = draw_grid([(g, 1) for g in buildings], n).astype(bool)
    bdist = nd.distance_transform_edt(~bmask).astype("float32")
    trans = []
    walk = []
    for r in roads:
        line = road_line(r)
        if r["tunnel"]:
            continue
        w = r["width"]
        dest_list = walk if r["kind"] in WALK else trans
        dest_list.append((line.buffer(w * 0.5, quad_segs=2), 2 if r["raised"] else 1))
    walkmask = draw_grid(walk, n)
    street = draw_grid(trans, n)
    near = nd.distance_transform_edt(street == 0).astype("float32")
    sidewalk = (near < 1.7) & (street == 0) & (shore > 1)
    color[sidewalk] = [209, 201, 179]
    color[street == 1] = [119, 123, 122]
    color[(walkmask == 1) & (street == 0)] = [205, 187, 158]
    foliage = np.logical_and.reduce(
        (shore > 5, bdist > 3, near > 2.1, walkmask == 0, (land < 5) | (land == 8))
    )
    # Keep tracks clear even over river banks.
    corridor = draw_grid([(q.buffer(5), 1) for q in d.tracks], n)
    foliage[(corridor > 0) | (plaza > 0)] = False
    # Terrain construction yard and paths are not tree nurseries.
    foliage[(x > -152) & (x < 79) & (z > -22) & (z < 214)] = False
    foliage[floodplain] = False
    # Jitter a lattice rather than clustering points around a common pivot.
    iz, ix = np.mgrid[4 : n - 4 : 5, 4 : n - 4 : 5]
    iz = (iz + rng.integers(-2, 3, iz.shape)).ravel()
    ix = (ix + rng.integers(-2, 3, ix.shape)).ravel()
    prob = 0.012 + 0.64 * smooth(0.32, 0.84, green)
    prob = np.where((land == 4) | (land == 1), prob * 0.60, prob)
    prob = np.where((x < -130) & (x > -450) & (shore < 53), prob * 0.13, prob)
    prob = np.where((h > 20) | (land == 8), np.maximum(prob, 0.83), prob)
    inner = ((x - 166) / 78) ** 2 + ((z - 5) / 74) ** 2 < 1
    east = ((x - 602) / 69) ** 2 + ((z - 384) / 63) ** 2 < 1
    prob = np.where(inner | east, prob * 0.115, prob)
    prob = np.where((z < -92) & (z > -237) & (x > -140) & (x < 6), prob * 0.2, prob)
    use = foliage[iz, ix] & (rng.random(ix.size) < prob[iz, ix])
    points = np.c_[ix[use], iz[use]]
    # Regular street trees along the major roads, inset from the actual pavement.
    trees = []
    for r in roads:
        if (
            r["kind"] not in ("tertiary", "primary", "secondary")
            or r["raised"]
            or r["tunnel"]
        ):
            continue
        l = road_line(r)
        for side in (-1, 1):
            s = np.arange(9, l.length - 5.0, 10.5)
            if len(s) == 0:
                continue
            pt = sh.get_coordinates(sh.line_interpolate_point(l, s))
            v = sh.get_coordinates(sh.line_interpolate_point(l, s + 0.4)) - pt
            q = (
                pt
                + side * (r["width"] / 2 + 3.1) * v[:, ::-1] * np.array([-1, 1]) / 0.4
            )
            q = (q + 1000).astype(int)
            q = q[((q >= 4) & (q < n - 4)).all(axis=1)]
            trees.extend(q[foliage[q[:, 1], q[:, 0]]])
    # Frame the accessible plaza without planting trunks in front of the stair.
    forecourt = [
        (u, v)
        for u in (-14.9, 8.98)
        for v in (13.7, 19.9, 25.4, 32.7, 39, 46.5, 54.1, 60.87)
    ]
    forecourt.extend(
        [(-12, 21.7), (-12, 26.6), (11.32, 22.3), (12.5, 16.06), (-17.1, 32.4)]
    )
    for u, v in forecourt:
        cx, cz = (
            round(1000 + 0.791 * v - 0.611 * u),
            round(1000 - 0.611 * v - 0.791 * u),
        )
        if street[cz, cx] == 0 and bdist[cz, cx] > 1.7:
            trees.insert(0, [cx, cz])
    # Continuous canopy on the upper path, with space at every access lane.
    clear_walk = nd.distance_transform_edt(walkmask == 0)
    for line in belts:
        belt = sh.LineString(line)
        for point in sh.line_interpolate_point(belt, np.arange(0, belt.length, 4.75)):
            cx, cz = int(point.x + 1000), int(point.y + 1000)
            if (
                verges[cz, cx]
                and near[cz, cx] > 2.5
                and clear_walk[cz, cx] > 1.65
                and bdist[cz, cx] > 3.64
                and not corridor[cz, cx]
            ):
                trees.append((cx, cz))
    if trees:
        points = np.vstack([trees, points])
    # Keep closely spaced canopy groups but do not put trunks through one another.
    selected = []
    covered = np.zeros_like(land, dtype=bool)
    for i, (cx, cz) in enumerate(points):
        if covered[cz, cx]:
            continue
        covered[cz - 2 : cz + 3, cx - 2 : cx + 3] = True
        selected.append((cx, cz, 1 if i < len(trees) else 0))
    a = np.array(selected)
    cx, cz = a[:, 0], a[:, 1]
    evergreen = rng.random(len(cx)) < np.where(h[cz, cx] > 19, 0.53, 0.16)
    kind = np.where(a[:, 2], 2, evergreen.astype(int))
    sizes = rng.uniform(4, 10.5, len(cx)) * np.where(h[cz, cx] > 16, 1.35, 1.0)
    sizes = np.where(kind == 2, rng.uniform(6, 7.8, len(cx)), sizes)
    canopies = np.zeros_like(green)
    canopies[cz, cx] = sizes
    occlusion = np.clip(nd.gaussian_filter(canopies, 2.25) * 1.55, 0, 0.47)
    occlusion += 0.44 * np.exp(-0.42 * bdist) + 0.17 * np.exp(-0.091 * bdist)
    occlusion += nd.gaussian_filter((street == 2).astype("float32"), 4) * 0.28
    occlusion += nd.gaussian_filter(corridor.astype("float32"), 4) * 0.19
    color *= np.clip(1 + grain - occlusion, 0.36, 1.22)[:, :, None]
    # A vegetation mask is used by the seasonal shader separately from albedo.
    Image.fromarray(np.uint8(np.clip(color, 0, 255))).save(
        dest / "ground.webp", quality=88, method=4
    )
    cover = np.where(
        (street == 1) | (walkmask == 1) | (land == 7) | (land == 6), 0, growth
    )
    # The blue channel authorizes an eye-level grass patch. Keep a margin on
    # both sides of narrow paths because the final atlas uses 2 m texels.
    meadow = (growth > 0.26) & (bdist > 1.6) & (near > 2.1) & (walkmask == 0)
    meadow &= ((land < 5) | (land == 8)) & (plaza == 0) & (shore > 0.55)
    meadow[(x > -152) & (x < 79) & (z > -22) & (z < 214)] = False
    meadow = nd.minimum_filter(meadow, size=3)
    fields = np.stack([cover, smooth(0, 30, -shore), meadow], axis=2)
    Image.fromarray(np.uint8(fields[::2, ::2] * 255)).save(
        dest / "land.png", optimize=True
    )
    return (
        np.array([cx - 999.5, h[cz, cx], cz - 999.5, sizes, kind]).T.round(2),
        pitches,
        lots,
    )
