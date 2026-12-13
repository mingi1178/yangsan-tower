"""Courts on the Yangju-ro axis. Keep the parking pads and vegetation masks
on the same grid as the apartment footprints. Smaller paths are estimated.
"""

from functools import cache

import numpy as np
import shapely as sh
from shapely.affinity import rotate

from . import quarters
from .civic import site
from .survey import HOMES, read_survey, surveyed_shape

north = site(0, 0, 6.05)

# Through aisles and the parallel rows visible in the overhead imagery.
# Use separate strips so the interior lane remains open at both ends.
strips = [
    (165, -441.4, 52.8, 5.58),
    (165, -430.12, 52.8, 5.58),
    (167, -496.05, 52.8, 5.58),
    (167, -484.62, 52.8, 5.58),
    (167, -410.2, 44.88, 5.58),
    (167, -399.05, 44.88, 5.58),
    (167, -391.67, 44.88, 5.58),
    (167, -380.32, 44.88, 5.58),
    (251, -501.11, 26.5, 5.58),
    (251, -484.59, 26.5, 5.58),
    (242, -437.82, 31.74, 5.58),
    (249, -421.45, 23.83, 5.58),
    (236, -460.63, 5.58, 21.2),
    (236, -416.46, 5.58, 15.91),
    (221.6, -470, 5.58, 31.8),
]


def bays():
    for spec in strips:
        lot = north(*spec)
        yield lot, lot
    yield from quarters.parking()


def courts():
    pads = [
        (north(-22, -595, 104, 7.4), 2),
        (north(-25, -600, 27, 19), 2),
        (north(-19.8, -610, 14.6, 24), 1),
        (north(-7.2, -583, 7.2, 20), 1),
        (north(-20, -590, 12, 210), 2),
        (north(-22, -384, 20, 44), 2),
        (north(-128, -345, 209, 13), 3),
        (north(117, -507, 185, 37), 1),
        (north(154, -446, 89, 24), 1),
        (north(152, -416, 77, 44), 1),
        (north(214, -491, 27, 94), 1),
        (north(236, -438, 51, 25), 1),
        (north(223, -542, 38, 47), 2),
        (north(83, -550, 28, 206), 3),
        (north(103, -502, 13, 144), 2),
        (north(232, -415, 64, 21), 1),
        (north(118, -460, 35, 7), 3),
        (north(164, -458, 50, 9), 3),
        (north(164, -514, 50, 8), 3),
        (north(251, -471, 40, 7), 3),
        (north(162, -372, 51, 5), 2),
    ]
    for v in (-360, -414, -468, -523, -577):
        pads += [
            (north(-12, v - 8, 92, 11), 2),
            (north(5, v + 15, 73, 9), 3),
            (north(76, v - 31, 4, 39), 2),
            (north(3, v - 31, 3.4, 40), 2),
        ]
    for v in (-372, -443, -514, -584):
        pads += [
            (north(-118, v - 6, 103, 6.4), 2),
            (north(-83, v - 6, 4.4, 55), 2),
            (north(-35, v - 6, 5.6, 55), 2),
        ]
    for v in (-377, -489):
        pads += [(north(93, v - 16, 37, 29), 2)]
    for v in (-369, -426, -481, -539):
        pads += [(north(109, v - 5, 45, 14), 2), (north(145, v - 4, 16, 13), 2)]
    for v in (-422, -476, -530):
        pads += [(north(157, v - 8, 76, 12), 2)]
    # Round gardens and the small play surface between the south-facing slabs.
    for u, v, r in [
        (44, -438, 11.5),
        (34, -387, 7.8),
        (56, -548, 5.8),
        (268, -416, 4.3),
    ]:
        circle = rotate(sh.Point(u, v).buffer(r, quad_segs=13), 6.05, origin=(0, 0))
        pads += [(circle.buffer(2.8), 2), (circle, 4 if v == -438 else 3)]
    return (
        pads
        + [(q, 1) for q, _ in bays()]
        + south_courts()
        + quarters.paths()
        + [(p, 2) for p in entrance_pads(13, 5.05)]
    )


def clearances():
    # Keep the full rack, the access to the doors and the parking entrance
    # clear of new trees. Service strips remain in the parking mask.
    return [
        *[p.buffer(1.04) for p, _ in bays()],
        *quarters.reserved(),
        *entrance_pads(13, 5.27),
        sh.union_all([p for p, t in south_courts() if t != 3]).buffer(0.31),
        north(-24, -609, 25, 23),
        north(-8, -585, 9, 24),
        *(north(4, v - 5.23, 74, 4.91) for v in (-360, -414, -468, -523, -577)),
        *(north(131, v + 4, 22, 3.34) for v in (-369, -425.7, -481, -538.7)),
    ]


def planting():
    rows = []
    for v in (-360, -414, -468, -523, -577):
        rows.extend((u, v + 20, 5.1) for u in range(7, 73, 7))
        rows.extend((u, v - 10.4, 4.3) for u in range(8, 75, 9))
    for v in (-372, -443, -514, -584):
        rows.extend((u, v + 31, 6.2) for u in range(-125, -30, 7))
        rows.extend((u, v - 9, 4.3) for u in range(-119, -32, 10))
    for u in (-124, -60, -24, -5, 86, 94, 156, 219, 308):
        rows.extend(
            (u, v, 6)
            for v in range(-582 if u < 81 else -535, -348 if u < 288 else -382, 8)
        )
    for v in (-451, -509, -350):
        rows.extend((u, v, 5) for u in range(128, 218, 6))
    rows.extend((u, -335, 7.3) for u in range(-125, 81, 6))
    rows.extend((u, -356, 5.2) for u in range(98, 214, 6))
    # Low, clipped evergreens flank the deep entrance recesses.
    for v in (-360, -414, -468, -523, -577):
        rows.extend(
            (u, v - 0.25, 1.64) for u in (6, 8, 9.5, 26, 28, 30, 33, 48, 51, 54, 71, 74)
        )
    random = np.random.default_rng(115793)
    for u, v, h in rows:
        p = north(
            u + random.uniform(-1.1, 1.1), v + random.uniform(-0.65, 0.65), 0.1, 0.1
        ).centroid
        yield (
            p.x,
            p.y,
            h + random.uniform(-1, 1.84) if h > 2 else h + random.uniform(-0.16, 0.28),
            int(random.choice([0, 0, 1, 2])),
        )

    yield from quarters.trees()
    for x, z, height in south_planting():
        p = south(
            x + random.uniform(-0.55, 0.55), z + random.uniform(-0.49, 0.49), 0.1, 0.1
        ).centroid
        yield (
            p.x,
            p.y,
            height * random.uniform(0.81, 1.23),
            int(random.choice([0, 0, 1, 2])),
        )


# East of the low neighbourhood park, the two newer courtyards have
# underground parking. Main avenues follow the imagery. Reconstruct the
# smaller connections from each measured entrance and its outward normal.
south = site(0, 0, -39.3)


def entrance_axes(group):
    for row in read_survey().values():
        if row["group"] != group or "home" not in row:
            continue
        plan = HOMES[row["home"]]["outline"]
        ring = list(surveyed_shape(row).exterior.coords)
        for j, p in enumerate(plan):
            if p[-1] != "stair":
                continue
            a, q = np.array(ring[j : j + 2])
            step = q - a
            step /= np.linalg.norm(step)
            n = np.array([step[1], -step[0]])
            m = (a + q) / 2
            yield m, n


def entrance_pads(group, depth=6.32):
    for m, n in entrance_axes(group):
        edge = sh.LineString([m - 0.42 * n, m + depth * n])
        yield edge.buffer(2.28, cap_style="flat")


@cache
def south_courts():
    out = []

    def road(points, width, t=2):
        strip = sh.LineString(points).buffer(width / 2, quad_segs=5)
        out.append((rotate(strip, -39.3, origin=(0, 0)), t))

    def garden(x, z, r, t=3):
        out.append(
            (rotate(sh.Point(x, z).buffer(r, quad_segs=12), -39.3, origin=(0, 0)), t)
        )

    # Geumo 16-gil: the shop strip has two breaks on the eastern site and
    # one beside 501. A tall gate spans vehicles, not the whole pavement.
    for u, v, w, d, color in [
        (-226, 493, 221, 18, 2),
        (-381, 494, 128, 17.6, 2),
        (-163, 478, 23, 31, 2),
        (-99, 471, 40, 38, 2),
        (-101, 487, 45, 23, 1),
        (-162, 462, 20, 49, 1),
        (-101, 457, 16, 46, 1),
        (-298, 454, 51, 8, 2),
        (-320, 467, 24, 43, 2),
        (-315, 484, 18, 26, 1),
        (-242, 347, 31, 6, 2),
        (-106, 286, 41, 16, 2),
        (-150, 359, 44, 24, 2),
        (-202, 353, 20, 6, 2),
        (-56, 435, 43, 24, 2),
        (-348, 316, 46, 35, 2),
        (-342, 446, 41, 21, 2),
        (-364, 363, 59, 13, 4),
        (-350, 403, 28, 23, 2),
    ]:
        out.append((south(u, v, w, d), color))
    for u in (-218, -151, -84, -12):
        road([(u, 312), (u, 486)], 4.0 if u in (-218, -12) else 7.2)
    for v in (309, 359, 432):
        road(
            [
                (-216, v),
                (-193, v - 2),
                (-173, v + 4),
                (-150, v + 4),
                (-89, v),
                (-17, v + 3),
            ],
            5.8,
        )
        for i in range(3):
            u = -209 + 67 * i
            road([(u - 7, v + 2), (u - 7, v + 14), (u + 38, v + 14)], 3.3)
            if v == 309:
                road([(u + 20, v), (u + 32, v - 12)], 3.1)
    road([(-154, 252), (-161, 292), (-147, 310), (-107, 304), (-46, 304)], 4.6)
    road([(-119, 269), (-119, 282), (-109, 292), (-75, 294)], 4.7)
    road([(-221, 382), (-179, 376), (-154, 376)], 3.4)
    road([(-103, 472), (-64, 471), (-56, 452)], 3.6)
    for u, v, r in [(-184, 366, 9), (-114, 429, 11), (-54, 366, 9), (-61, 304, 6)]:
        garden(u, v, r + 2.4, 2)
        garden(u, v, r, 4)
        garden(u, v, r * 0.57)
    road(
        [(-306, 487), (-306, 367), (-313, 354), (-313, 322), (-302, 298), (-302, 241)],
        7.6,
    )
    road([(-376, 459), (-331, 439), (-314, 430), (-306, 401)], 4.8)
    road([(-365, 260), (-341, 269), (-307, 264)], 4.64)
    road([(-364, 313), (-315, 309), (-298, 304)], 4)
    road([(-392, 300), (-395, 331), (-391, 355), (-390, 401), (-396, 431)], 5.32)
    road(
        [(-395, 354), (-363, 346), (-351, 354), (-342, 382), (-347, 410), (-322, 433)],
        4.7,
    )
    road([(-298, 319), (-276, 322), (-268, 323), (-247, 319)], 5)
    road([(-302, 387), (-274, 380), (-247, 376)], 3.92)
    road([(-305, 393), (-243, 405)], 3.4)
    road([(-450, 397), (-427, 389), (-400, 395), (-385, 394), (-312, 393)], 4.6)
    road(
        [(-470, 374), (-458, 355), (-454, 311), (-452, 290), (-399, 270), (-373, 264)],
        5.89,
    )
    road([(-451, 319), (-424, 319), (-392, 323), (-382, 310), (-365, 311)], 4.3)
    road([(-458, 369), (-406, 366), (-389, 380)], 4.25)
    road([(-401, 358), (-405, 383), (-429, 425)], 3.1)
    road([(-389, 464), (-370, 453), (-307, 450)], 3.58)
    for u, v, r in [
        (-437, 348, 13.6),
        (-335, 418, 10.09),
        (-372, 309, 5.31),
        (-330, 283, 5),
    ]:
        garden(u, v, r + 2.9, 2)
        garden(u, v, r, 4 if u == -437 else 3)
    return out + [(g, 2) for g in entrance_pads(12)]


def south_planting():
    for u in [-225, -211, -157, -145, -93, -76, -20, -7]:
        for v in range(307, 491, 6):
            yield u, v, 6.1 if u not in (-157, -145) else 4.8
    for u in range(-219, -9, 6):
        for v in [281, 302, 353, 371, 384, 424, 447, 475, 488]:
            yield u, v, 6.74
    for u in [
        -475,
        -464,
        -451,
        -438,
        -407,
        -398,
        -381,
        -365,
        -328,
        -315,
        -299,
        -274,
        -249,
    ]:
        for v in range(252 if u > -410 else 300, 486 if u > -403 else 396, 7):
            yield u, v, 5.92 if u > -440 else 7.1
    for v in [269, 306, 316, 358, 380, 403, 421, 446, 487]:
        for u in range(-429 if v < 403 else -397, -244, 7):
            yield u, v, 6.32
    for u in (-177, -110, -41):
        for v in (314, 384, 455):
            for i in range(0, 24, 2):
                yield u - 3 + i, v + 10, 1.18
    for u in (-436, -335, -183, -114, -54):
        v = {-436: 348, -335: 418, -183: 366, -114: 429, -54: 366}[u]
        r = {-436: 19, -335: 14, -183: 14, -114: 16, -54: 14}[u]
        for a in np.arange(0, 6.1, 0.43):
            yield u + r * np.sin(a), v + r * np.cos(a), 4.48
