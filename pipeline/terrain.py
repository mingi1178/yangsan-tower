"""Conditioned terrain. Grid index (j, i) increases south and east respectively."""

import numpy as np
import shapely as sh
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy import ndimage as nd

from . import fountain, playfields, resident, station
from .geo import CREEK, RIVER, District, raster

S = 2.5
N = 801
ORIGIN_Y = 7.0  # approximate orthometric height, m
WATER_Y = -5.35


def mask(g, step=S, n=N):
    if g.is_empty:
        return np.zeros((n, n), dtype=bool)
    return rasterize(
        [(g, 1)],
        (n, n),
        transform=Affine(step, 0, -n * step / 2, 0, step, -n * step / 2),
    ).astype(bool)


def smooth(a, b, val):
    t = np.clip((val - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a * (1 - t) + b * t


def water_outline(d):
    # Slightly widen narrow necks for a continuous subpixel channel. Keep the island dry.
    river = d.ways[RIVER].shape
    bar = sh.LineString(
        [(-296, -130), (-287, -90), (-290, -46), (-292, 20), (-301, 45)]
    ).buffer(9)
    creek = d.ways[CREEK].shape.union(d.ways[473814348].shape.buffer(5.5))
    return sh.union_all(
        [river.difference(bar), creek, d.ways[890956140].shape, d.ways[955220108].shape]
    )


def terminal_terrace(bank, x, z):
    # Smooth the 30 m DSM across the 6-lane street and its two wide
    # junctions. Preserve the existing grades at the outer buildings.
    angle = np.radians(6.2)
    east, south = x - 181.87, z + 947.29
    s = east * np.cos(angle) + south * np.sin(angle)
    t = south * np.cos(angle) - east * np.sin(angle)
    within = (s > 5) & (np.abs(t) < 48)
    u, v = s[within], t[within]
    profile = np.interp(
        u,
        [
            0,
            32,
            80,
            134,
            161,
            188,
            220,
            291,
            335,
            382,
            414,
            471,
            552,
            604,
            677,
            702,
            761,
            822,
        ],
        [
            -0.51,
            -0.35,
            0.62,
            1.62,
            1.72,
            1.52,
            1.07,
            1.07,
            0.31,
            -0.05,
            0.092,
            1,
            1,
            0.61,
            1.31,
            1.28,
            0.48,
            0.16,
        ],
    )
    factor = (1 - smooth(11.7, 21.2, np.abs(v))) * smooth(5, 29, u)
    for crossing in (254.94, 510):
        through = (1 - smooth(11.84, 23.91, np.abs(u - crossing))) * (
            1 - smooth(28.62, 47.75, np.abs(v))
        )
        factor = np.maximum(factor, through)
    bank[within] = mix(bank[within], profile, factor)


def eastern_terraces(bank, x, z):
    """Separate the service yards and the range from the hillside DSM.

    Heights are estimated relative to the adjoining tennis court. Fit the
    long driveway first so the terrace does not create a step in the loop.
    """
    area = (x > 738) & (z > 305) & (z < 626)
    a = np.deg2rad(5)
    east = x[area] - 853
    south = z[area] - 435
    u = east * np.cos(a) + south * np.sin(a)
    v = south * np.cos(a) - east * np.sin(a)
    t = smooth(-104, -92, u) * (1 - smooth(25, 55, u))
    t *= smooth(-93, -67, v) * (1 - smooth(43, 75, v))
    yard = np.interp(
        u, [-103, -96, -41, -33, 23, 55], [6.91, 7.17, 12.21, 12.54, 12.95, 16.25]
    )
    yard += 0.0048 * np.clip(v, -41, 40)
    # The upper parking row is on the terrace of the tennis courts.
    landing = smooth(-70, -54, u) * (1 - smooth(-39, -30, u))
    landing *= smooth(-87, -73, v) * (1 - smooth(-27, 9, v))
    yard = mix(yard, 12.34, landing)
    raw = mix(bank[area], yard, t)
    a = np.deg2rad(4)
    east += 15
    south -= 87
    u = east * np.cos(a) + south * np.sin(a)
    v = south * np.cos(a) - east * np.sin(a)
    # The tee line follows a straight wing and then splays east. Elevation
    # rises along the outfield and reconnects to the untouched eastern slope.
    run = np.maximum(u - 24, 0)
    profile = np.interp(u, [-75, -46, -14, -9, 25], [7.2, 10.32, 13.31, 13.67, 13.74])
    profile += np.interp(run, [0, 29, 67, 101, 122], [0, 1.91, 5.85, 10.73, 15.61])
    edge = np.interp(u, [13, 46, 95, 135, 147], [-24, -22, -19, -8, 1])
    shoulder = 1 - smooth(49, 74, v)
    blend = smooth(-73, -46, u) * (1 - smooth(145, 163, u)) * shoulder
    apron = smooth(-44, -27, v) * (1 - smooth(18, 49, u))
    turf = smooth(edge - 18, edge + 1, v)
    blend *= np.maximum(apron, turf)
    raw = mix(raw, profile, blend)
    turn = smooth(32, 49, u)
    drive = smooth(-43 - 46 * turn, -31 - 34 * turn, v) * (1 - smooth(-23, -16, v))
    drive *= smooth(1, 23, u) * (1 - smooth(81, 108, u))
    lane = 13.88 + 0.072 * np.maximum(u - 9, 0) - 0.012 * (v + 32)
    raw = mix(raw, lane, drive)
    # Level parking rows between the two parallel lanes. Keep the slopes
    # outside the wheel tracks and ease into the shared turning apron.
    for middle, elevation, last in [(-38.84, 11.04, 3.72), (-21.93, 12.56, 22.5)]:
        strip = 1 - smooth(2.95, 6.21, np.abs(u - middle))
        strip *= smooth(-27, -20, v) * (1 - smooth(last, last + 4.21, v))
        raw = mix(raw, elevation + 0.008 * (u - middle) + 0.004 * v, strip)
    # The lower spur on the southwest runs across the fall line.
    bend = smooth(26, 48, v) * (1 - smooth(75, 95, v))
    bend *= smooth(-84, -68, u) * (1 - smooth(-21, -5, u))
    bank[area] = mix(raw, 11.78 + 0.042 * (v - 45) + 0.054 * (u + 47), bend)


def interchange_shops(bank, x, z):
    """Fit short ramps between contiguous lots on the Seoksan slope.

    These are inferred local elevations. Retain the sampled slope through
    the intersections and the steep lane climbing past Shinwoo.
    """
    zone = (abs(x - 570) < 91) & (abs(z - 759) < 156)
    s, c = np.sin(np.radians(8.2)), np.cos(np.radians(8.2))
    u = (x[zone] - 570) * c + (z[zone] - 759) * s
    v = (z[zone] - 759) * c - (x[zone] - 570) * s
    raw = bank[zone]
    for left, right, start, end, grade, edge in [
        (-26, 3, -112, -90, 1.84, 14),
        (-15, 7, -72, -56, 2.04, 11),
        (-27, 6, -53, -26, 1.53, 14),
        (-36, -12, -10, 10, 0.12, 11),
        (-39, -14, 17, 51, -0.36, 10),
        (-2, 8, 25, 40, 0.39, 9),
        (-1, 9, 48, 70, 0.08, 9),
        (-31, -5, 55, 80, -0.48, 10),
        (-14, 10, 84, 120, -0.16, 13),
    ]:
        a, b = u - np.clip(u, left, right), v - np.clip(v, start, end)
        level = grade + 0.005 * (u - (left + right) / 2)
        level -= 0.0045 * (v - (start + end) / 2)
        blend = 1 - smooth(0, 1, np.hypot(a / edge, b / (0.52 * edge)))
        raw = mix(raw, level, blend)
    bank[zone] = raw


def gongni_yards(bank, x, z):
    """Short approach slopes from the circle to two adjacent shop floors."""
    panel = (x > 500) & (x < 698) & (z > 865)
    px, pz = x[panel], z[panel]
    a = np.radians(6)
    u = (px - 547) * np.cos(a) + (pz - 918) * np.sin(a)
    v = (pz - 918) * np.cos(a) - (px - 547) * np.sin(a)
    land = bank[panel]
    # The furniture shop and repair bays share one landing. Keep the
    # roundabout clear and the existing uphill connection at the east.
    apron = 0.081 + 0.009 * u + 0.0036 * (v + 9)
    dist = np.hypot(u - np.clip(u, -19, 17), v - np.clip(v, -29.5, 10))
    land = mix(land, apron, 1 - smooth(0, 30, dist))
    for x0, z0, w, d, grade, edge in [
        (526, 947, 7, 8, 0.48, 10),
        (542, 963, 11, 10, 1.37, 9),
        (561, 949, 6, 6, 2.32, 7),
        (576, 940, 5, 5, 2.32, 10),
        (587, 909, 7, 7, 2.55, 12),
        (563, 972, 5, 7, 2.5, 9),
        (555, 989, 7, 6, 2.41, 8),
        (630, 974, 7, 7, 3.88, 11),
        (622, 987, 7, 6, 3.5, 12),
        (636, 958, 6, 5, 3.87, 8),
        (622, 949, 6, 6, 3.38, 7),
        (614, 966, 6, 6, 3.26, 9),
        (669, 985, 6, 9, 8.51, 13),
        (677, 970, 3, 5, 8.83, 10),
    ]:
        dx, dz = px - x0, pz - z0
        dist = np.hypot(np.maximum(abs(dx) - w, 0), np.maximum(abs(dz) - d, 0))
        landing = grade + 0.007 * dx + 0.006 * dz
        land = mix(land, landing, 1 - smooth(0, edge, dist))
    # The bus apron is held at the same fixed elevation as the circulating
    # lanes in profiles.py. End the yard slope outside their wheel paths.
    from .profiles import GOK

    cx, cy, cz = GOK["center"]
    r = GOK["radius"] + GOK["width"]
    radial = np.hypot(px - cx, pz - cz) - r
    reach = np.clip((pz - 887.72) / 14.02, 0, 1)
    stem = np.hypot(px - (514.01 - 7.54 * reach), pz - (887.72 + 14.02 * reach)) - 4.7
    blend = 1 - smooth(1, 9.7, np.minimum(radial, stem))
    bank[panel] = mix(land, np.minimum(land, cy - 0.14), blend)


def wolri_lanes(bank, x, z):
    """Fit short benches to east Wolri-gil's slope between the two lanes.

    Heights are inferred from the approaches, not house measurements.
    The DEM combines the narrow upper street with the wooded slope behind it.
    """
    inside = (x > 580) & (x < 880) & (z > 638) & (z < 910)
    u, v = x[inside], z[inside]
    along = np.interp(
        u, [671, 705, 744, 784, 811, 880], [3.6, 4.99, 7.31, 10.52, 14.4, 31.6]
    )
    west = smooth(669, 710, u)
    along += 0.0063 * (790 - v) + 0.022 * np.maximum(v - 836, 0)
    t = (
        west
        * (1 - smooth(789, 880, u))
        * smooth(638, 713, v)
        * (1 - smooth(866, 910, v))
    )
    raw = mix(bank[inside], along, t)
    for x0, z0, w, d, ground, falloff in [
        (590, 775, 5, 10, 1.5, 8),
        (602, 773, 7, 7, 2.03, 8),
        (617, 775, 7, 6, 2.78, 6),
        (698, 753, 9, 8, 5.05, 9),
        (675, 788, 6, 6, 3.64, 7),
        (689, 795, 8.4, 9, 4.11, 8),
        (688, 770, 6.25, 4.4, 4.49, 8),
        (702, 722, 8, 8, 5.73, 11),
        (706, 803, 6, 7, 4.97, 9),
        (713, 787, 6, 7, 5.42, 8),
        (712, 738, 8, 6, 5.79, 10),
        (722, 765, 6, 7, 6.39, 8),
        (740, 751, 6, 9, 7.58, 10),
        (753, 719, 5, 7, 8.58, 11),
        (770, 731, 6, 6, 9.64, 10),
    ]:
        side, end = u - x0, v - z0
        gap = np.hypot(np.maximum(abs(side) - w, 0), np.maximum(abs(end) - d, 0))
        level = ground + 0.009 * side - 0.005 * end
        raw = mix(raw, level, 1 - smooth(0, falloff, gap))
    # A narrow continuous grade under the northeast branch keeps adjacent
    # level yards from producing a dip in the middle of the bend.
    east = np.interp(
        v,
        [720, 729, 739, 746, 758, 768, 776, 785],
        [763, 749, 731, 724, 716, 709, 695, 685],
    )
    alley = 5.32 + 0.051 * (u - 708) + 0.019 * (770 - v)
    blend = (
        smooth(716, 729, v)
        * (1 - smooth(770, 781, v))
        * (1 - smooth(2, 9, abs(u - east)))
    )
    bank[inside] = mix(raw, alley, blend)


def seoksan_terraces(bank, x, z):
    """Restore level yards lost in the east hillside's 30 m height samples.

    The footprints are surveyed. Bench elevations and transitions are
    estimated from nearby ground, not surveyed apartment floor datums.
    """
    for name, cx, cz, angle, left, right, north, south, grade, shoulder in [
        ("gyeseok", 967, -156, 24.6, -14, 48, -58, 50, 7.01, 41),
        ("wolri", 622, 834, 7.9, -41, -18, 6, 49, 1.62, 15),
        ("ildong", 702, 961, 9.5, -21, 59, -58, 50, 8.94, 59),
    ]:
        reach = max(abs(left), abs(right), abs(north), abs(south)) + 2 * shoulder
        inside = (np.abs(x - cx) < reach) & (np.abs(z - cz) < reach)
        s, c = np.sin(np.radians(angle)), np.cos(np.radians(angle))
        u = (x[inside] - cx) * c + (z[inside] - cz) * s
        v = (z[inside] - cz) * c - (x[inside] - cx) * s
        delta = np.hypot(u - np.clip(u, left, right), v - np.clip(v, north, south))
        level = grade + 0.0038 * v + 0.0041 * u
        if name == "ildong":
            # The east street sits above the housing court. Keep a
            # separate landing at the gate and a slope up to the shops.
            level += 0.8 * smooth(27, 45, u) + 0.035 * np.maximum(u - 45, 0)
        elif name == "gyeseok":
            level += 0.002 * v + 0.041 * np.maximum(u - 14, 0)
        else:
            level += 0.005 * v + 0.018 * np.maximum(u - right, 0)
        level += np.minimum(0, u - left) * (0.071 if name == "ildong" else 0.019)
        bank[inside] = mix(bank[inside], level, 1 - smooth(0, shoulder, delta))


def okgok_frontage(bank, x, z):
    """Small level changes between the four forecourts on Yangsan-daero.

    Fit the western edge to the road outside the underpass. Coarse slope
    samples from the hillside otherwise bury a car-wash stall by over 2 m.
    """
    inside = (x > 953) & (z > -748) & (z < -574)
    u, v = x[inside], z[inside]
    edge = np.interp(v, [-734, -712, -688, -660, -582], [975, 971, 968, 966, 966])
    high = np.interp(
        v,
        [-740, -695, -682, -666, -652, -632, -620, -605, -597, -580],
        [-0.98, -0.84, -0.64, -0.23, 0.34, 0.86, 1.68, 2.19, 2.55, 3.43],
    )
    landing = high + 0.014 * np.maximum(u - edge, 0)
    t = smooth(-10, -2, u - edge) * smooth(-748, -729, v) * (1 - smooth(-597, -574, v))
    bank[inside] = mix(bank[inside], landing, t)


class Terrain:
    def __init__(self, d: District):
        self.dsm = raster("dem", 801, 10)
        self.ndvi = raster("vegetation", 221, 10000)
        self.water = water_outline(d)
        self.wet = mask(self.water)
        distance = (
            nd.distance_transform_edt(~self.wet) - nd.distance_transform_edt(self.wet)
        ) * S
        distance = nd.gaussian_filter(distance, 1.05)
        self.distance = distance
        # Suppress high returns on roofs but preserve the eastern hillside.
        raw = self.dsm[355:446, 355:446]
        filtered = nd.gaussian_filter(nd.percentile_filter(raw, 32, size=3), 1)
        z, x = (np.indices((N, N), dtype="float32") - N // 2) * S
        high = nd.map_coordinates(filtered, [z / 30 + 45, x / 30 + 45], order=3)
        urban = np.clip(high, 5.5, 10) - ORIGIN_Y
        h = mix(urban, high - ORIGIN_Y, smooth(590, 870, x))
        # Some DSM returns around the high-rises and on the dam crest are structures.
        h *= smooth(98, 240, np.hypot(x + 19, z - 42))
        # Shape narrow near-water benches, then return to the mapped urban level.
        flood = WATER_Y + np.clip(distance, 0, 7) * 0.205
        flood += 0.001 * np.clip(-z, -600, 900)
        reach = np.where(x < -180, 42, 22)
        bank = mix(flood, h, smooth(7, reach, distance))
        # Below the Gangbyeon-ro crossing, the two paths occupy a low
        # flood bench. The narrow levee running back to the bridge is not
        # resolved by a 30 m cell. Keep its toe above the mapped waterline.
        strength = smooth(-284, -254, x) * (1 - smooth(-190, -168, x))
        strength *= smooth(34, 64, z) * (1 - smooth(164, 202, z))
        toe = x + 182 + np.maximum(0, z - 101) * 0.64
        terrace = -3.97 + np.clip((x + 240) * 0.004, -0.08, 0.18)
        bank = mix(
            bank, np.minimum(bank, terrace), strength * (1 - smooth(-13, 6, toe))
        )
        # Ease the two Dabangcheon ramps into the floodplain instead of
        # following the embankment stair-step of the 30 m raster.
        for way, x0, z0, bottom, grade in [
            (490344069, -199, 80, -3.95, 0.048),
            (1446179072, 680, -303, -3.18, 0.057),
        ]:
            offset = nd.distance_transform_edt(~mask(d.ways[way].shape.buffer(1.7))) * S
            local = 1 - smooth(0, 10, offset)
            local *= 1 - smooth(74, 96, np.hypot(x - x0, z - z0))
            bank = mix(
                bank, np.minimum(bank, bottom + grade * np.maximum(0, x - x0)), local
            )
        # Namyangsan station faces a cycleway along the levee crest. The
        # second, lower path is separated by a grassy slope. Do not borrow
        # a 30 m sample of rail viaduct for the top of the bank.
        offset = x + 410.5 + 0.117 * (z - 120)
        crest = smooth(-32, -12, offset) * (1 - smooth(22, 29, offset))
        crest *= smooth(-80, -25, z) * (1 - smooth(252, 331, z))
        levee = 0.26 - 3.95 * smooth(2.1, 17.5, offset)
        bank = mix(bank, levee, crest)
        # Join Exit 3 to the two landings without a stair across the
        # footway. The embankment at the opposite entrance stays intact.
        along, across = station.frame(x, z)
        court = smooth(18, 58, along) * (1 - smooth(111, 130, along))
        court *= smooth(-62, -45, across) * (1 - smooth(-6, 1, across))
        bank = mix(bank, station.SITE["northCourt"]["ground"], court)
        # Gangbyeon-ro 264-1 has a level entrance court and a short slope
        # down to the car park. Leave the Dabangcheon embankment in place.
        u, v = resident.frame(x, z)
        apron = smooth(-52, -26, u) * (1 - smooth(82, 95, u))
        apron *= smooth(-12, -4, v) * (1 - smooth(46, 60, v))
        bank = mix(bank, resident.FLOOR - 0.21 - 0.015 * np.maximum(-u, 0), apron)
        bank = fountain.fit(bank, x, z, smooth)
        interchange_shops(bank, x, z)
        wolri_lanes(bank, x, z)
        seoksan_terraces(bank, x, z)
        gongni_yards(bank, x, z)
        okgok_frontage(bank, x, z)
        # Two flat surfaces inside the expressway maintenance campus.
        # Taper the car park into the access road and keep the higher tennis
        # terrace separate from the adjoining wooded slope.
        a = np.deg2rad(5.5)
        u = (x - 712.45) * np.cos(a) + (z - 363.17) * np.sin(a)
        v = (z - 363.17) * np.cos(a) - (x - 712.45) * np.sin(a)
        campus = smooth(-22, -5, u) * (1 - smooth(54, 69, u))
        campus *= smooth(-14, 3, v) * (1 - smooth(69, 95, v))
        bank = mix(bank, 7.465 - 0.009 * v, campus)
        courts = smooth(66, 75, u) * (1 - smooth(112, 119, u))
        courts *= smooth(-34, -22, v) * (1 - smooth(23, 31, v))
        eastern_terraces(bank, x, z)
        bank = mix(bank, 12.34, courts)
        # Keep the through lanes level across Sinju-ro and its intersection
        # with Sapnyang-ro. Use the same approach as the red cycling paths.
        # Blend the longitudinal profile across both shoulders. Without it
        # one edge follows the steep levee up to 1.2 m above the opposite edge.
        for keys, inner, outer in [
            ((490344069,), 3.6, 9.5),
            ((892174898, 1446179072), 3.6, 9.5),
            ((130211348,), 11.2, 19.6),
            ((668874502,), 11.2, 18.7),
        ]:
            axis = sh.line_merge(sh.MultiLineString([d.ways[i].shape for i in keys]))
            stations = np.arange(0, axis.length + 1, 1.0)
            line = sh.get_coordinates(sh.line_interpolate_point(axis, stations))
            profile = nd.map_coordinates(
                bank, (line[:, ::-1] / S + N // 2).T, order=1, mode="nearest"
            )
            profile = nd.gaussian_filter1d(profile, 6, mode="nearest")
            on_bank = mask(axis.buffer(outer + 0.5)) & ~self.wet
            pts = sh.points(x[on_bank], z[on_bank])
            inset = sh.distance(axis, pts)
            level = np.interp(sh.line_locate_point(axis, pts), stations, profile)
            bank[on_bank] = mix(bank[on_bank], level, 1 - smooth(inner, outer, inset))
        # Set the level fields last so shoulder blending cannot tilt a pitch.
        bank = playfields.fit(bank, x, z, smooth)
        terminal_terrace(bank, x, z)
        self.h = nd.gaussian_filter(np.where(self.wet, WATER_Y - 1.45, bank), 0.65)
        self.h = np.round(self.h, 2)
        self.h[N // 2, N // 2] = 0

    def height(self, x, z):
        x, z = np.broadcast_arrays(x, z)
        return nd.map_coordinates(
            self.h,
            [(z.ravel() + 1000) / S, (x.ravel() + 1000) / S],
            order=1,
            mode="nearest",
        ).reshape(x.shape)

    def greens(self, x, z):
        return nd.map_coordinates(
            self.ndvi, [z / 10 + 110, x / 10 + 110], order=1, mode="nearest"
        )
