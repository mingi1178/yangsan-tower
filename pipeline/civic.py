"""Civic forecourts. Reuse the same axes as the roofs and aerial reference."""

import numpy as np
import shapely as sh

LOTS = {659270478, 659270480, 659270494, 659270495, 661085827}


def site(x, z, deg):
    a = np.deg2rad(deg)
    c, s = np.cos(a), np.sin(a)

    def patch(u, v, w, d):
        return sh.Polygon(
            [
                (x + c * i - s * j, z + s * i + c * j)
                for i, j in ((u, v), (u + w, v), (u + w, v + d), (u, v + d))
            ]
        )

    return patch


hall = site(255.97, 126.12, -51.2)
office = site(421.52, 138.05, -50.1)
agency = site(712.45, 363.17, 5.5)
center = site(786.26, -118.69, 30.4)


def bays():
    # The long wing and the central stair face the paved inset.
    for v in (1.9, 13.83):
        cell = hall(42.75, v, 10.77, 5.39)
        yield cell, cell
    for start, stop, v in [
        (1.1, 27.9, 32.03),
        (10.5, 53.1, 43.16),
        (12, 52.1, 56.14),
        (12, 52.1, 62.06),
        (11.3, 22.1, 80.13),
    ]:
        cell = office(start, v, stop - start, 5.36)
        yield cell, cell
    for u, v, d in [
        (-2.65, 42.4, 40.6),
        (7.96, 43.08, 37.07),
        (13.46, 42.96, 37.18),
        (33.1, 49.8, 22.03),
        (39, 49.8, 22.03),
    ]:
        cell = agency(u, v, 5.395, d)
        yield cell, cell


def courts():
    # Materials index asphalt, light pavers, green strips and the utility yard.
    return [
        (hall(3, -1.4, 66, 29.6), 1),
        (hall(13, 6.71, 24.2, 18), 2),
        (office(-0.64, 18.12, 56, 64.7), 1),
        (office(0, 19.2, 50, 11.81), 2),
        (office(0, 30.42, 27.8, 1.48), 3),
        (office(10, 50.44, 42, 4.37), 3),
        (office(9.4, 81.87, 24, 36.3), 1),
        (office(19.62, 86, 13.46, 21.07), 3),
        (agency(-3.4, 30.45, 59.6, 63.84), 1),
        (agency(-1.2, 32, 54, 4.67), 2),
        (agency(56, 9, 21, 29.7), 3),
        (agency(76, -19, 34, 37.2), 1),
        (center(28, 0.6, 13.12, 26), 2),
    ]


def planting():
    # The workers' welfare parking photo shows an avenue in the pink
    # paving, then an isolated median running between the parking rows.
    for patch, u, v, ht, k in [
        *((office, 2.31 + 6.3 * i, 30.82, 5.65 + 0.531 * (i % 3), 0) for i in range(5)),
        *(
            (office, 13.04 + 6.27 * i, 52.27, 6.4 + 0.457 * (i % 3), i % 3)
            for i in range(7)
        ),
        *(
            (office, 22.23 + i % 2 * 4.8, 88.924 + 4.71 * i, 5.565 + i % 3, 0)
            for i in range(4)
        ),
        *((agency, 54.125, 41.2 + 6.18 * i, 7.36 + i % 3, 1) for i in range(6)),
        *(
            (agency, 60.32 + i % 2 * 4.053, 43.283 + 5.1 * i, 8.34 + i % 3, 2)
            for i in range(8)
        ),
        *((hall, 5.47 + i * 5.01, -0.979, 5.63 + i % 3, 2) for i in range(4)),
    ]:
        p = patch(u, v, 0.01, 0.01).centroid
        yield p.x, p.y, ht, k
