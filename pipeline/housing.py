"""Courts on the Yangju-ro axis. Keep the parking pads and vegetation masks
on the same grid as the apartment footprints. Smaller paths are estimated.
"""

import numpy as np
import shapely as sh
from shapely.affinity import rotate

from .civic import site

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
    return pads + [(q, 1) for q, _ in bays()]


def clearances():
    # Keep the full rack, the access to the doors and the parking entrance
    # clear of new trees. Service strips remain in the parking mask.
    return [
        *[p.buffer(1.04) for p, _ in bays()],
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
