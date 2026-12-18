"""Create a synthetic surface atlas and tree positions from land use and NDVI."""

import json

import numpy as np
import shapely as sh
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy import ndimage as nd
from shapely.affinity import affine_transform

from . import (
    civic,
    fountain,
    levees,
    playfields,
    portals,
    public_parks,
    resident,
    road_survey,
    stops,
    toll,
    tower_site,
)
from .ledger import SCHEDULES
from .profiles import (
    BEOMEO_FIELDS,
    BEOMGU3_SITE,
    BEOMGU_SITE,
    GEUMO16_SITE,
    GEUMO_SITE,
    GOK,
    SAP_SITE,
    SINJU_SITE,
    TERMINAL,
    WOLRI_SITE,
    YANGJU_SITE,
)
from .station import station_ground
from .streets import WALK, ground_line, road_line
from .streets import footprint as road_area
from .terrain import smooth
from .walks import COLORS, GROUND, SOIL

INLINE_CORE = sh.Polygon([(22, -232.9), (78.4, -227.4), (40, -205.8)])
CAMPUS_STATION = json.loads((SCHEDULES / "campus-station.json").read_text())


def beomeo_facilities(d, x, z, color, growth, available):
    """Paint the two fields from separate traces. The smaller polygon at the
    east end is bare soil with no identifiable diamond on the orthophoto."""
    ax, az, angle = BEOMEO_FIELDS["axis"]
    a = np.radians(angle)
    c, s = np.cos(a), np.sin(a)

    def world(p):
        return affine_transform(p, [c, -s, s, c, ax, az])

    n = len(z)
    practice = d.areas[BEOMEO_FIELDS["practice"]].shape
    mask = draw_grid([(practice, 1)], n).astype(bool) & available
    growth[mask] = 0
    color[mask] = [182, 163, 128]
    exclusion = [practice]
    for f in BEOMEO_FIELDS["diamonds"]:
        ring = world(sh.Polygon(f["limit"]))
        exclusion.append(ring)
        for u, v, w, depth in f["shelters"]:
            exclusion.append(world(sh.box(u, v, u + w, v + depth)))
        active = draw_grid([(ring, 1)], n).astype(bool) & available
        dx, dz = x[active] - ax, z[active] - az
        du = c * dx + s * dz - f["home"][0]
        dv = c * dz - s * dx - f["home"][1]
        mu, mv = np.subtract(f["mound"], f["home"])
        yaw = np.arctan2(mv, mu) - np.pi / 4
        first = du * np.cos(yaw) + dv * np.sin(yaw)
        third = dv * np.cos(yaw) - du * np.sin(yaw)
        clay = (np.hypot(du, dv) < 5.17) | (np.hypot(du - mu, dv - mv) < 3.31)
        for r, t in [(27.43, 0), (0, 27.43), (27.43, 27.43)]:
            clay |= np.hypot(first - r, third - t) < (
                3.21 if f["turf"] == "infield" else 1.36
            )
        grass = ~clay
        if f["turf"] == "infield":
            grass &= (
                (np.hypot(du, dv) < 51.05)
                | (first < 4.3 + 0.16 * third)
                | (third < 1.8)
            )
        tone = np.where(np.floor(first / 5.22) % 2, 0.974, 1.042)
        tone += 0.011 * np.sin(third * 2.6)
        field = np.where(grass[:, None], tone[:, None] * [74, 125, 77], [203, 181, 146])
        field[clay] = [201, 151, 108]
        color[active] = field
        growth[active] = 0
    return sh.union_all(exclusion).buffer(1.64)


def draw_grid(shapes, size, default=0, dtype="uint8"):
    step = 2000 / size
    return rasterize(
        shapes,
        out_shape=(size, size),
        transform=Affine(step, 0, -1000, 0, step, -1000),
        fill=default,
        dtype=dtype,
    )


def landscape(d, t, roads, buildings, dest, walks):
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
        # Exclude earlier pitches now occupied by the Yangju halls and
        # adjacent turf. Only the eastern badminton courts are still visible.
        # The riverside basketball court lies 8 m west of its mapped outline.
        if w.id in (
            472059078,
            659441456,
            659651670,
            659651671,
            659651675,
            659651676,
            659651679,
            659651680,
        ):
            continue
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
            if k.get("leisure") != "playground":
                pitches.append(w)
        if k.get("amenity") == "parking" and not k.get("building"):
            mode = 7
            lots.append(w)
        if mode:
            areas.append((w.shape, mode))
    land = draw_grid(sorted(areas, key=lambda kv: kv[1]), n)

    def noise(step, rng=rng):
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
    # The 2026 view and aerial imagery show the new, shorter inline loop.
    core = INLINE_CORE
    loop = core.buffer(16.9).difference(core.buffer(12.1))
    turf = sh.Polygon([(-62.8, -266.4), (-4.6, -260.6), (-8.6, -222), (-66.7, -227.8)])
    floor = sh.union_all([sh.Polygon(b["outline"]) for b in levees.SURVEY["basins"]])
    paving = floor.intersection(
        sh.Polygon([(-97, -272), (144, -248), (143, -232), (-98, -97), (-119, -105)])
    )
    plaza = draw_grid(
        [(apron, 1), (paving, 3), (core.buffer(12.6), 4), (loop, 2), (turf, 5)], n
    )
    # The slopes around the floor of the retention basin keep their planting.
    basin = draw_grid([(floor, 1)], n) > 0
    color[(plaza == 1) & (land != 7)] = [182, 181, 168]
    color[basin] = [188, 181, 164]
    color[plaza == 3] = [194, 187, 171]
    color[plaza == 4] = [155, 151, 134]
    color[plaza == 2] = [182, 67, 56]
    color[plaza == 5] = [44, 106, 76]
    growth[basin | (plaza > 0)] = 0
    # The two paths are on separate levels along Dabangcheon. A narrow strip
    # below the crest is kept low and open with scattered grasses.
    tributary = sh.LineString(
        [(-146, 16), (-85, -47), (71, -119), (202, -205), (440, -260)]
    )
    banks = (draw_grid([(tributary.buffer(74), 1)], n) > 0) & (shore < 34) & ~basin
    low = smooth(6, 30, shore)
    color[banks] = grass[banks] * 0.76 + tint([47, 30, 19])
    growth[banks] = np.maximum(0.69, low[banks])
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
        [(-411, 40), (-417, 91)],
        [(-424, 146), (-426, 168)],
        [(-429, 191), (-433, 229)],
        # Town side of the Dabangcheon levee, above the retention basin.
        [
            (-97, -69),
            (-58, -92),
            (-31, -113),
            (2, -135),
            (36, -159),
            (70, -179),
            (142, -216),
        ],
        [(-100, -73), (-64, -97), (-33, -116), (30, -166), (64, -187), (138, -226)],
        [(-83, -281), (5, -273), (154, -258)],
        [(38, 130), (39, 97), (47, 48), (43, 20), (40, 7)],
    ]
    verges = draw_grid([(sh.LineString(line).buffer(4.8), 1) for line in belts], n) > 0
    verges &= (land != 6) & (land != 7) & (shore > 1)
    # Leave the full three laps and the two court ends clear of tree crowns.
    ring_clear = draw_grid([(INLINE_CORE.buffer(21.45), 1)], n) > 0
    verges[ring_clear] = False
    growth[verges | floodplain] = 0.95
    color[verges | floodplain] = grass[verges | floodplain] * [0.87, 0.94, 0.87]
    color[shore < 5] = [145, 155, 119]
    # Tall growth covers the strip between the mown terrace and the water.
    rough = draw_grid([(levees.riverward(-2), 1)], n) > 0
    rough |= (shore < 5) & (draw_grid([(levees.riverward(1).buffer(45), 1)], n) > 0)
    patches = [(rough, grass * [0.66, 0.79, 0.74], 1)]
    for patch in GROUND:
        bare = draw_grid([(sh.Polygon(patch["outline"]).buffer(1.5), 1)], n) > 0
        patches.append((bare, patch["tone"], 0))
    ragged = noise(700, np.random.default_rng(573971765)) * 0.12
    for patch, tone, blades in patches:
        # Uneven soft edges instead of the steps of the raster.
        part = nd.gaussian_filter(patch.astype("float32"), 1.8)
        part = smooth(0.25, 0.75, part + ragged * (part > 0.02))
        color += (tone - color) * part[..., None]
        growth += (blades - growth) * part
    # Soft contact occlusion around walls, curb edges, viaducts and canopy roots.
    bmask = draw_grid([(g, 1) for g in buildings], n).astype(bool)
    bdist = nd.distance_transform_edt(~bmask).astype("float32")
    trans = []
    walk = []
    tones = [tone for tone, *_ in COLORS.values()]
    tones += SOIL.values()
    for r in roads:
        line = road_line(r)
        if r["tunnel"]:
            continue
        w = r["width"]
        dest_list = walk if r["kind"] in WALK else trans
        value = 2 if r["raised"] else 1
        runs = r.get("surface", [])
        if not runs:
            dest_list.append((road_area(r, quad_segs=2), value))
        # Keep the paving of a riverside path where its surface occupies less
        # than one pixel. Its verges start inside the soft edge of this band.
        end = len(r["points"])
        for start, tone, *more in reversed(runs):
            half = (more[1] if len(more) > 1 else w) / 2 - 0.3
            part = sh.LineString(line.coords[start:end])
            if tone in SOIL:
                soil = part.buffer(half + 1.1, quad_segs=2)
                dest_list.append((soil, 3 + tones.index(SOIL[tone])))
            dest_list.append((part.buffer(half, quad_segs=2), 3 + tones.index(tone)))
            end = start + 1
        if r["raised"] and r["lanes"]:
            # Asphalt on the approach banks, shade under the decks.
            approach = road_area(r, grounded=True, quad_segs=2)
            if not approach.is_empty:
                dest_list.append((approach, 1))
    # The paving of the east portal is kept apart for the trees: a tree it covers is dropped after the random draws
    # (see `covered_by_portals`), so that its neighbours keep the kinds and sizes they had.
    trans.extend(portals.paved(roads, "dabang-west"))
    street_free = draw_grid(trans, n)
    trans.extend(portals.paved(roads, "dabang-east"))
    walkmask = draw_grid(walk, n)
    street = draw_grid(trans, n)
    near_free = nd.distance_transform_edt(street_free == 0).astype("float32")
    near = nd.distance_transform_edt(street == 0).astype("float32")
    # Ramps run between grass verges. The other streets have pavements.
    ramps = [
        ground_line(r).buffer(r["width"] / 2)
        for r in roads
        if r["kind"] == "motorway_link" and not r["tunnel"]
    ]
    ramp = draw_grid([(g, 1) for g in ramps if not g.is_empty], n)
    town = nd.distance_transform_edt((street == 0) | (ramp > 0)).astype("float32")
    beside = (nd.distance_transform_edt(ramp == 0) < 11) & (street == 0) & (town > 1.7)
    beside &= (land < 5) & (walkmask == 0) & (bdist > 2.6)
    growth[beside] = np.maximum(growth[beside], 0.93)
    color[beside] = grass[beside] * [0.82, 0.91, 0.79]
    sidewalk = (town < 1.7) & (street == 0) & (shore > 1)
    color[sidewalk] = [209, 201, 179]
    color[street == 1] = [119, 123, 122]
    color[(walkmask == 1) & (street == 0)] = [205, 187, 158]
    paved = (walkmask > 2) & (street == 0)
    tones = np.array([[t >> 16, t >> 8 & 255, t & 255] for t in tones])
    color[paved] = tones[walkmask[paved] - 3]
    foliage = np.logical_and.reduce(
        (shore > 5, bdist > 3, near_free > 2.1, walkmask == 0, (land < 5) | (land == 8))
    )
    # No trees grow on the reed island, see `excluded`. Hold its candidates to
    # the same few cells, so that the random sequence of all others is unchanged.
    reeds = draw_grid([(levees.REEDS, 1)], n) > 0
    foliage[reeds & ((x > -285) | (z > 5))] = False
    # Keep tracks clear even over river banks.
    corridor = draw_grid([(q.buffer(5), 1) for q in d.tracks], n)
    # Upper station walk and open lower bench in front of the platforms.
    dx = x + 410.5 + 0.117 * (z - 120)
    levee = (z > -48) & (z < 291) & (dx > -2) & (dx < 33) & (shore > 0)
    foliage[levee] = False
    color[levee & (walkmask == 0)] = grass[levee & (walkmask == 0)] * [0.74, 0.83, 0.79]
    growth[levee] = 0.98
    fringe = levee & (shore < 8)
    color[fringe] = [144, 143, 108]
    growth[fringe] = 0.51
    frontage = (z > 94) & (z < 148) & (dx > -26) & (dx < 1)
    foliage[frontage] = False
    growth[frontage] = 0
    color[frontage] = [128, 127, 113]
    foliage[(corridor > 0) | (plaza > 0) | ring_clear] = False
    # Terrain construction yard and paths are not tree nurseries.
    foliage[(x > -152) & (x < 79) & (z > -22) & (z < 214)] = False
    # The toll plaza is far wider than its mapped lines. An asphalt yard and
    # a brick walk surround the office behind the planting strip.
    along, side = toll.local(x, z)
    fan = draw_grid([(toll.outline(), 1)], n) > 0
    yard = draw_grid(
        [(toll.area(toll.SURVEY["yard"]), 1)]
        + [(toll.area(ring), 2) for ring in toll.SURVEY["brick"]],
        n,
    )
    toll_verge = (
        (abs(along) < 132)
        & (side < 46)
        & (side > -62)
        & (near > 1.61)
        & (bdist > 0.8)
        & (walkmask == 0)
        & (land < 5)
        & (yard == 0)
    )
    growth[toll_verge] = 0.97
    color[toll_verge] = grass[toll_verge] * [0.73, 0.84, 0.75]
    growth[(yard > 0) | fan] = 0
    color[yard == 1] = [135, 134, 126]
    color[yard == 2] = [146, 118, 106]
    color[fan] = [119, 122, 119]
    foliage[floodplain | banks | basin | fan] = False
    # Reserve the two street frontages, west car park and the raised plaza.
    ru, rv = resident.frame(x, z)
    facility = (
        (ru > -34) & (ru < 90) & (rv > -6.6) & (rv < np.minimum(50, 44 + 0.22 * ru))
    )
    foliage[facility] = False
    growth[facility] = 0.0
    car_park = facility & (ru < 0) & (rv < 26)
    color[car_park] = [135, 146, 139]
    color[facility & ~car_park] = [192, 167, 144]
    verge = facility & (ru < -6) & (rv > 27.8) & (near > 1.6)
    color[verge] = grass[verge] * [0.82, 0.91, 0.78]
    growth[verge] = 0.98
    del ru, rv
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
            or (r["kind"] == "primary" and r["one"])
        ):
            continue
        l = road_line(r)
        for side in (-1, 1):
            s = np.arange(9, l.length - 5.0, 10.5)
            if len(s) == 0:
                continue
            pt = sh.get_coordinates(sh.line_interpolate_point(l, s))
            v = sh.get_coordinates(sh.line_interpolate_point(l, s + 0.4)) - pt
            away = r["width"] / 2 + 3.1
            if "widths" in r:
                # In the strip of soil between the kerb and the pavement.
                away = road_survey.halves(r["id"], pt, 0)[:, None] + 2.5
            q = pt + side * away * v[:, ::-1] * np.array([-1, 1]) / 0.4
            q = (q + 1000).astype(int)
            q = q[((q >= 4) & (q < n - 4)).all(axis=1)]
            trees.extend(q[foliage[q[:, 1], q[:, 0]]])
    # Continuous canopy on the upper path, with space at every access lane.
    clear_walk = nd.distance_transform_edt(walkmask == 0)
    for line in belts:
        belt = sh.LineString(line)
        for point in sh.line_interpolate_point(belt, np.arange(0, belt.length, 4.75)):
            cx, cz = int(point.x + 1000), int(point.y + 1000)
            if (
                verges[cz, cx]
                and near_free[cz, cx] > 2.5
                and clear_walk[cz, cx] > 1.65
                and bdist[cz, cx] > 3.64
                and not corridor[cz, cx]
            ):
                trees.append((cx, cz))
    # The south-east forecourt is a garden between the process hall, the
    # glazed link and the sweeping road. Keep a clear strip at each wall.
    a = 2.48399317
    along = np.cos(a) * x + np.sin(a) * z
    across = -np.sin(a) * x + np.cos(a) * z
    court_green = (
        (along > -43)
        & (along < 50)
        & (across < -14)
        & (across > -118)
        & (across > -np.minimum(118, 104 + 1.37 * along))
        & (bdist > 1.45)
        & (near > 1.24)
        & (clear_walk > 1.42)
    )
    color[court_green] = grass[court_green] * [0.85, 0.9, 0.74]
    growth[court_green] = 0.97
    beds = court_green & (near > 3.42) & (bdist > 3.42)
    garden = np.random.default_rng(471335245)
    for v in np.arange(-111, -12, 4.56):
        for u in np.arange(-41, 47, 4.32):
            cx = round(
                1000 + np.cos(a) * u - np.sin(a) * v + garden.uniform(-1.88, 1.88)
            )
            cz = round(
                1000 + np.sin(a) * u + np.cos(a) * v + garden.uniform(-1.88, 1.88)
            )
            if beds[cz, cx] and garden.random() < 0.92:
                trees.append([cx, cz])
    if trees:
        points = np.vstack([trees, points])
    # Keep closely spaced canopy groups but do not put trunks through one another.
    selected = []
    covered = np.zeros_like(land, dtype=bool)
    for i, (cx, cz) in enumerate(points):
        if covered[cz, cx] or fan[cz, cx]:
            continue
        covered[cz - 2 : cz + 3, cx - 2 : cx + 3] = True
        selected.append((cx, cz, 1 if i < len(trees) else 0))
    a = np.array(selected)
    cx, cz = a[:, 0], a[:, 1]
    evergreen = rng.random(len(cx)) < np.where(h[cz, cx] > 19, 0.53, 0.16)
    kind = np.where(a[:, 2], 2, evergreen.astype(int))
    sizes = rng.uniform(4, 10.5, len(cx)) * np.where(h[cz, cx] > 16, 1.35, 1.0)
    sizes = np.where(kind == 2, rng.uniform(6, 7.8, len(cx)), sizes)
    # Trees the paving of a portal covers (what `near` and `near_free` differ on) go now, after every draw above.
    covered_by_portals = (near[cz, cx] <= 2.1) & (near_free[cz, cx] > 2.1)
    covered_by_portals |= (
        (near[cz, cx] <= 2.5) & (near_free[cz, cx] > 2.5) & (a[:, 2] == 1)
    )
    if covered_by_portals.any():
        live = ~covered_by_portals
        a, cx, cz, kind, sizes = a[live], cx[live], cz[live], kind[live], sizes[live]
    # Dark stand along the southern freeway and behind the two on-ramps.
    ex = cx - 999.5
    ez = cz - 999.5
    buffer = (abs(ex - 21) < 279) & (abs(ez - 189 + 0.73 * ex) < 63) & (ez > 62)
    buffer |= (ex > 161) & (ex < 319) & (ez > 180) & (ez < 343) & (ez < ex + 61)
    kind[buffer] = 1
    sizes[buffer] *= 1.23
    garden_trees = court_green[cz, cx]
    sizes[garden_trees] *= 1.29
    kind[garden_trees] = garden.choice([0, 1], garden_trees.sum(), p=[0.67, 0.33])
    # The aisle and the building do not share a centreline. Restore the
    # belt between the long parking row and the Dabangcheon path.
    near_gate = (x > -28) & (x < 96) & (z > -85) & (z < 48)
    col, row = np.where(near_gate)
    u, v = tower_site.frame(x[col, row], z[col, row])
    forecourt = (v > 6) & (v < 64) & (u > -17) & (u < 33)
    ground = (
        forecourt
        & (street[col, row] == 0)
        & (bdist[col, row] > 0.23)
        & (walkmask[col, row] == 0)
    )
    ax, az = col[ground], row[ground]
    color[ax, az] = grass[ax, az] * [0.84, 0.92, 0.69]
    growth[ax, az] = 0.96
    plaza_mask = (
        (v >= 11) & (v < 32.55) & (u > -11) & (u < 12.4) & (u > 0.74 * v - 28.17)
    )
    parking = (u >= 12.28) & (u < 23.62) & (v >= 16.4) & (v < 54.4)
    parking |= (u >= 7.1) & (u < 12.33) & (v > 31.15) & (v < 47.56)
    for mask, rgb in [(plaza_mask, [172, 128, 105]), (parking, [118, 122, 123])]:
        color[col[mask], row[mask]] = rgb
        growth[col[mask], row[mask]] = 0
    u, v = tower_site.frame(ex, ez)
    clear = (v > 6) & (v < 64) & (u > -17) & (u < 33)
    # Explicit planting is inserted after the random sequence so pruning
    # one bed does not change tree heights in unrelated neighbourhoods.
    sx, sz = np.where((x > -520) & (x < -392) & (z > -10) & (z < 222))
    square = station_ground(x[sx, sz], z[sx, sz])
    pavement = square & (street[sx, sz] == 0) & (walkmask[sx, sz] == 0)
    color[sx[pavement], sz[pavement]] = [154, 156, 150]
    growth[sx[square], sz[square]] = 0
    # The freight yards have broad paved aprons separated by narrow
    # planted buffers. Follow each run of the driving course independently.
    eastern = sh.Polygon(
        [
            (270, 74),
            (401, -37),
            (578, -182),
            (777, -207),
            (877, -150),
            (767, 14),
            (670, 79),
            (583, 178),
            (518, 347),
            (400, 254),
            (302, 149),
        ]
    )
    estate = draw_grid([(eastern, 1)], n).astype(bool)
    academy = draw_grid([(d.areas[663705779].shape, 1)], n).astype(bool)
    apron = estate & (land != 8) & (walkmask == 0) & (street == 0)
    paving = apron & ((bdist <= 12) | (land == 7) | (green < 0.22))
    color[paving] = [148, 151, 149]
    color[paving & (land == 7)] = [132, 135, 134]
    color[paving & (near < 1.7)] = [164, 156, 142]
    growth[paving] = 0.0
    planting = apron & ~paving & (green > 0.34)
    color[planting] = grass[planting] * [0.77, 0.81, 0.84]
    growth[planting] = 0.91
    color[academy] = [121, 125, 123]
    islands = academy & (near > 1.4) & (land != 7) & (bdist > 1.2)
    color[islands] = grass[islands] * [0.72, 0.77, 0.73]
    growth[academy] = 0.0
    growth[islands] = 0.86
    keep = ~facility[cz, cx] & ~clear & ~station_ground(ex, ez)
    keep &= (yard[cz, cx] == 0) & ~paving[cz, cx] & ~academy[cz, cx]
    from . import downtown, housing, quarters

    civic_lots = draw_grid(
        civic.courts()
        + downtown.courts()
        + fountain.courts()
        + housing.courts()
        + playfields.courts()
        + [(walks, 2)],
        n,
    )
    open_yard = (civic_lots > 0) & (street == 0) & (walkmask == 0)
    grass_yard = open_yard & (civic_lots == 3)
    color[open_yard & (civic_lots == 1)] = [141, 145, 143]
    color[open_yard & (civic_lots == 2)] = [182, 173, 161]
    color[open_yard & (civic_lots == 4)] = [201, 179, 142]
    color[grass_yard] = grass[grass_yard] * [0.81, 0.85, 0.88]
    growth[open_yard] = 0
    growth[grass_yard] = 0.93
    keep &= civic_lots[cz, cx] == 0
    # The range stands on an inclined apron. Paint the turf directly on the
    # terrain instead of floating a green plane across the broad eastern end.
    for _, record in quarters.yards():
        if "net" not in record:
            continue
        ox, oz, angle = record["axis"]
        c, s = np.cos(np.deg2rad(angle)), np.sin(np.deg2rad(angle))
        path = [*record["net"], [13.35, 15.97]]
        turf = sh.Polygon([(ox + c * u - s * v, oz + s * u + c * v) for u, v in path])
        pad = draw_grid([(turf, 1)], n).astype(bool)
        dist = (x[pad] - ox) * c + (z[pad] - oz) * s
        stripe = ((dist // 9) % 2)[:, None]
        color[pad] = np.array([52, 110, 79]) + stripe * np.array([6, 8, 6])
        growth[pad] = 0.085
        keep &= ~pad[cz, cx]
    cx, cz, sizes, kind = cx[keep], cz[keep], sizes[keep], kind[keep]
    border_points = (
        [
            (24.95 + (i % 2) * 0.65, 13.25 + i * 4.53, 9.2 + (i * 5 % 4) * 0.8, 2)
            for i in range(11)
        ]
        + [
            (29.3 + (i % 2) * 1.6, 10.7 + i * 5.43, 10.9 + (i * 3 % 4), i % 3)
            for i in range(10)
        ]
        + [
            (12.28, 14.83, 6.72, 1),
            (15.49, 13.86, 8.5, 1),
            (19.75, 13.91, 8.21, 2),
            (23.1, 10.7, 9.6, 1),
            (-13.21, 11.81, 8.96, 1),
            (-12.67, 16.83, 6.96, 2),
            (-10.24, 22.87, 6.52, 2),
            (-8.38, 26.52, 10.79, 2),
            (-5.86, 30.51, 9.45, 0),
            (-2.44, 33.56, 7.77, 1),
            (1.15, 37.91, 7.19, 2),
            (3.92, 42.31, 12.15, 2),
            (22.96, 59.72, 9.33, 0),
            (24.07, 63.56, 10.2, 1),
        ]
    )
    for u, v, ht, variant in border_points:
        a, b = tower_site.site(u, v)
        i, j = int(1000 + a), int(1000 + b)
        if near[j, i] < 1 or bdist[j, i] < 1.5 or clear_walk[j, i] < 1.25:
            continue
        cx, cz = np.append(cx, i), np.append(cz, j)
        sizes, kind = np.append(sizes, ht), np.append(kind, variant)
    border = np.array(
        [
            (-30, 28, 4.7, 2),
            (-24, 30, 4.5, 2),
            (-14, 29, 5.3, 0),
            (-7, 31, 4.1, 2),
            (-5, 38, 5.6, 0),
            (0, 34, 6.8, 1),
            (1, 39.2, 5.4, 1),
            (16.65, 41.88, 4.1, 2),
            (19.74, 39.58, 6.33, 0),
            (47.8, 41.68, 7.02, 0),
            (53.5, 40.12, 4.65, 2),
            (87, 39, 5.2, 2),
            (87, 28, 4.7, 2),
            (87, 19, 6, 0),
            (87, 11, 4.5, 2),
        ]
    )
    tx, tz = resident.site(*border[:, :2].T)
    cx = np.r_[cx, np.floor(tx).astype(int) + 1000]
    cz = np.r_[cz, np.floor(tz).astype(int) + 1000]
    sizes = np.r_[sizes, border[:, 2]]
    kind = np.r_[kind, border[:, 3]]
    # The plazas replace vegetation sampled earlier. Do not let a removed
    # tree suppress a new, explicitly positioned street tree.
    covered[civic_lots > 0] = False
    covered[cz, cx] = True
    for u, v, ht, k in (
        *civic.planting(),
        *downtown.planting(),
        *housing.planting(),
        *fountain.planting(),
        *playfields.planting(),
    ):
        i, j = int(1000 + u), int(1000 + v)
        if near[j, i] < 0.94 or bdist[j, i] < 1.59 or covered[j, i]:
            continue
        cx, cz = np.append(cx, i), np.append(cz, j)
        sizes, kind = np.append(sizes, ht), np.append(kind, k)
        covered[j, i] = True
    # Windbreaks and shrubs in the surveyed planting beds only. Keep clear
    # of the entrance pads, neighbouring buildings, parking and footways.
    pockets = grass_yard & (draw_grid(list(quarters.beds()), n) > 0)
    pockets &= (near > 2.01) & (bdist > 2.64) & (clear_walk > 2.11)
    room = nd.minimum_filter(pockets, size=3)
    spaced = nd.maximum_filter(covered, size=7)
    garden = np.random.default_rng(229415914)
    sample = np.argwhere(room & ~spaced)
    plants = []
    for i in garden.permutation(len(sample)):
        j, k = sample[i]
        if j < 4 or k < 4 or j >= n - 4 or k >= n - 4 or spaced[j, k]:
            continue
        spaced[j - 4 : j + 5, k - 4 : k + 5] = True
        covered[j, k] = True
        size = garden.uniform(4.4, 8.8)
        plants.append((k, j, size, int(garden.choice([0, 0, 1, 2]))))
        for _ in range(3):
            r, c = (j, k) + garden.integers(-3, 4, 2)
            if pockets[r, c] and not covered[r, c]:
                plants.append((c, r, garden.uniform(1.48, 2.74), 0))
                covered[r, c] = True
    if plants:
        a, b, y, k = np.array(plants).T
        cx, cz = np.r_[cx, a.astype(int)], np.r_[cz, b.astype(int)]
        sizes, kind = np.r_[sizes, y], np.r_[kind, k.astype(int)]
    del spaced, room, pockets
    # Clipped shrubs stand between the toll plaza and the yard of its office,
    # and a tree screen behind the noise wall.
    plant = np.random.default_rng(305952938)
    for v, start, end, low, high in (
        (-30.4, -33, 16, 2.2, 3.6),
        (28.8, -75, 78, 6.8, 10.2),
        (34.5, -75, 78, 6.8, 10.2),
    ):
        loose = 0.5 if high < 4 else 1.3
        for u in np.arange(start, end, 2.6 if high < 4 else 4.41):
            east, south = toll.world(u, v) + plant.uniform(-loose, loose, 2)
            c, r = int(1000 + east), int(1000 + south)
            if not toll_verge[r, c] or near[r, c] < 3.12 or covered[r, c] or fan[r, c]:
                continue
            cx, cz = np.append(cx, c), np.append(cz, r)
            sizes, kind = (
                np.append(sizes, plant.uniform(low, high)),
                np.append(kind, plant.integers(3) if high > 4 else 0),
            )
            gap = 2 if high > 4 else 1
            covered[r - gap : r + gap + 1, c - gap : c + gap + 1] = True
    # Cluster clipped evergreen mounds on the testing islands. Hold a
    # larger setback around the through streets and all parking outlines.
    covered[cz, cx] = True
    margins = (
        ((planting & (civic_lots == 0)) | islands)
        & (near > 2.37)
        & (bdist > 3.7)
        & (clear_walk > 1.48)
    )
    zz, xx = np.where(margins)
    plant = np.random.default_rng(663705779)
    extra = []
    for i in plant.permutation(len(xx)):
        c, r = xx[i], zz[i]
        shrub = academy[r, c]
        gap = 2 if shrub else 4
        if covered[r - gap : r + gap + 1, c - gap : c + gap + 1].any():
            continue
        covered[r, c] = True
        extra.append(
            (
                c,
                r,
                plant.uniform(1.4, 2.78) if shrub else plant.uniform(6.09, 10.64),
                0 if shrub else plant.integers(3),
            )
        )
    if extra:
        a, b, y, k = np.array(extra).T
        cx, cz = np.r_[cx, a.astype(int)], np.r_[cz, b.astype(int)]
        sizes, kind = np.r_[sizes, y], np.r_[kind, k.astype(int)]
    # Match the tree wells and the rendered paving, in metres along the road.
    # Sparse street trees leave the terminal stop and petrol forecourt open.
    centre = road_line(next(q for q in roads if q["id"] == SAP_SITE["way"]))
    apron = sh.LineString(
        sh.get_coordinates(centre.interpolate(np.arange(30.0, 249.0, 2.0)))
    )
    clear = ~sh.contains_xy(apron.buffer(17.46), cx - 999.5, cz - 999.5)
    cx, cz, sizes, kind = cx[clear], cz[clear], sizes[clear], kind[clear]
    wells = {}
    for site, flag in [
        (GEUMO_SITE, 3),
        (YANGJU_SITE, 4),
        (SAP_SITE, 6),
        (SINJU_SITE, 7),
        (GEUMO16_SITE, 8),
        (BEOMGU_SITE, 9),
        (BEOMGU3_SITE, 10),
    ]:
        wells[flag], _ = quarters.street_trees(roads, site)
        for j, (east, south) in enumerate(wells[flag]):
            clear = (cx - 999.5 - east) ** 2 + (cz - 999.5 - south) ** 2 > 2.5**2
            cx = np.r_[cx[clear], int(east + 1000)]
            cz = np.r_[cz[clear], int(south + 1000)]
            sizes = np.r_[
                sizes[clear], (4.92 if flag in (3, 8, 9, 10) else 6.75) + 0.53 * (j % 4)
            ]
            kind = np.r_[kind[clear], flag]
    tx, tz, degrees = TERMINAL["origin"]
    a = np.radians(degrees)
    line = [(TERMINAL["treeU"], v) for v in TERMINAL["beds"]]
    u, v = (np.asarray([*line, TERMINAL["eastBed"]]) - [20.7, 50.05]).T
    wells[5] = np.column_stack(
        (tx + u * np.cos(a) - v * np.sin(a), tz + v * np.cos(a) + u * np.sin(a))
    )
    for east, south in wells[5]:
        clear = (cx - 999.5 - east) ** 2 + (cz - 999.5 - south) ** 2 > 2.5**2
        cx = np.r_[cx[clear], int(east + 1000)]
        cz = np.r_[cz[clear], int(south + 1000)]
        sizes = np.r_[sizes[clear], 6.53]
        kind = np.r_[kind[clear], 5]
    works = levees.footprints()
    growth[draw_grid([(works, 1)], n) > 0] = 0
    # All passes, including hand-placed courtyard trees, keep a margin
    # around marked stalls, school grounds and paths. Check final cell centres.
    excluded = sh.union_all(
        [
            *housing.clearances(),
            *(sh.LineString(line).buffer(0.85) for line in WOLRI_SITE["walls"]),
            sh.LineString(WOLRI_SITE["poles"]).buffer(2.31),
            # The north and south lanes on OSM straddle a separately mapped
            # tunnel. Its roof carries the unplanted Sapnyang-ro junction.
            sh.LineString([(1007.99, -910.26), (975.89, -810.27)]).buffer(8.63),
            sh.Point(GOK["center"][::2]).buffer(19.52),
            sh.Polygon(CAMPUS_STATION["outline"]).buffer(2.9),
            sh.LineString([(511, 899), (529, 906)]).buffer(3.8),
            sh.LineString([(509.4, 857.2), (494.2, 844.0)]).buffer(4.77),
            # Keep both waiting areas and the view of the crossing signals
            # clear at Namyangsan Station, including crowns above the kerb.
            sh.LineString([(-463.0, 25.6), (-465.0, 41.5)]).buffer(3.7),
            sh.LineString([(-460.7, 50.2), (-444.9, 52.4)]).buffer(3.7),
            walks.buffer(0.87, quad_segs=2),
            *(playfields.outline(f).buffer(1.7) for f in playfields.FIELDS),
            # The aerial photograph shows open grass from the crest of each
            # levee to the water. Trees only stand on the town side.
            levees.riverward(1),
            levees.REEDS,
            works.buffer(1.3),
        ]
    )
    # Use the same final exclusions for the base tree layer and park infill.
    edge = nd.distance_transform_edt(draw_grid([(walks, 1)], n) == 0)
    field = draw_grid([(d.areas[488845748].shape, 1)], n).astype(bool)
    platforms = sh.union_all(list(stops.footprints(roads)))
    apron = d.areas[TERMINAL["westLot"]].shape.buffer(0.57)
    meadow = field & (shore > 1.5) & (walkmask == 0) & (street == 0)
    color[meadow] = grass[meadow] * [1.04, 0.98, 0.95]
    growth[meadow] = 0.95
    sand = (
        meadow
        & (np.abs(x + 187 + (z + 608) * 0.109) < 26)
        & (np.abs(z + 604 - (x + 187) * 0.109) < 35)
    )
    color[sand] = [191, 168, 139]
    growth[sand] = 0.075
    grounds = beomeo_facilities(
        d, x, z, color, growth, (street == 0) & (walkmask == 0) & (bdist > 0.7)
    )

    def eligible(col, row, tree_height, species):
        east, south = col - 999.5, row - 999.5
        keep = ~sh.contains_xy(excluded, east, south)
        # Low branches also need clearance beside walking routes.
        keep &= edge[row, col] > np.clip(tree_height * 0.355 + 0.41, 1.22, 3.92)
        keep &= ~field[row, col]
        # Explicit tree grates belong on the shopping street paving.
        keep |= species >= 4
        for footprint in (platforms, apron, grounds):
            keep &= ~sh.contains_xy(footprint, east, south)
        return keep

    keep = eligible(cx, cz, sizes, kind)
    keep &= public_parks.paint(
        draw_grid,
        color,
        growth,
        (street == 0) & (walkmask == 0) & (bdist > 0.7),
        cx,
        cz,
    )
    cx, cz, sizes, kind = cx[keep], cz[keep], sizes[keep], kind[keep]
    occupied = np.zeros_like(green, dtype=bool)
    occupied[cz, cx] = True
    room = (near > 2.5) & (clear_walk > 2.02) & (bdist > 3.1)
    room &= (land != 7) & (land != 6) & (shore > 2.32) & (walkmask == 0)
    additions = list(public_parks.plant(d, room, occupied))
    if additions:
        ix, iz, size, flag = np.array(additions).T
        ix, iz = ix.astype(int), iz.astype(int)
        valid = eligible(ix, iz, size, flag)
        cx, cz = np.r_[cx, ix[valid]], np.r_[cz, iz[valid]]
        sizes, kind = np.r_[sizes, size[valid]], np.r_[kind, flag[valid].astype(int)]
    del edge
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
        (street == 1) | ((walkmask != 0) & (walkmask != 2)) | (land == 7) | (land == 6),
        0,
        growth,
    )
    # The blue channel authorizes an eye-level grass patch. Keep a margin on
    # both sides of narrow paths because the final atlas uses 2 m texels.
    meadow = (growth > 0.26) & (bdist > 1.6) & (near > 2.1) & (walkmask == 0)
    meadow &= ((land < 5) | (land == 8)) & (plaza == 0) & (shore > 0.55)
    meadow[(x > -152) & (x < 79) & (z > -22) & (z < 214)] = False
    meadow[fan | basin] = False
    meadow |= beds
    meadow = nd.minimum_filter(meadow, size=3)
    fields = np.stack([cover, smooth(0, 30, -shore), meadow], axis=2)
    Image.fromarray(np.uint8(fields[::2, ::2] * 255)).save(
        dest / "land.png", optimize=True
    )
    planted = np.array([cx - 999.5, h[cz, cx], cz - 999.5, sizes, kind]).T
    # The holes use road chainage. Resolve the last sub-metre offset after
    # raster exclusions so each trunk emerges from the centre of its grate.
    for flag, holes in wells.items():
        trees = planted[kind == flag]
        if len(trees):
            nearest = np.argmin(
                np.linalg.norm(trees[:, None, [0, 2]] - holes, axis=-1), axis=1
            )
            trees[:, [0, 2]] = holes[nearest]
            trees[:, 1] = t.height(*holes[nearest].T)
            planted[kind == flag] = trees
    surveyed = [
        (*row, 1) for _, record in quarters.yards() for row in record.get("pines", [])
    ]
    surveyed += [(*row, 0) for row in public_parks.ringed()]
    surveyed.append((*toll.world(-19, -39.5), 9.6, 2))  # in front of the toll office
    for x, z, h0, species in surveyed:
        radius = np.hypot(planted[:, 0] - x, planted[:, 2] - z)
        planted = np.vstack(
            [planted[radius > 2.4], [x, t.height(x, z), z, h0, species]]
        )
    return planted.round(2), pitches, lots
