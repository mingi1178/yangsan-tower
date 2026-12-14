"""Bays for freight and driving practice, in the frame of each surveyed lot."""

import numpy as np
import shapely as sh

# Longitudinal row start, stop, centre offset, vehicle category, facing.
# Category 0 is a practice sedan, 1 a parked container body, 2 a box truck.
# Lot axes and occupancy are inferred from roof and kerb patterns.
FREIGHT = {
    # Terminal 1, to the south of the ISO tank storage lanes. Only the
    # central and western pockets are for cars. Long rigs face the aisles.
    732793539: (
        6.1,
        [
            (-48.6, -22, -11.4, 2, 1),
            (-16.5, 1.1, -25.55, 1, -1),
            (11.47, 33.18, -24.18, 2, -1),
            (42.12, 67.1, -18.36, 1, -1),
            (46.77, 67.18, 5.92, 1, 1),
            (-52.2, -29, 9.71, 2, 1),
            (-18.78, -1.3, 9.27, 2, 1),
            (12.44, 31, -6.22, 2, 1),
        ],
    ),
    659270486: (36.61, [(-28, 32, -7.14, 1, 1)]),
    659461980: (
        37.1,
        [
            (-40, 61, -18, 2, 1),
            (-48, 57, 0.15, 2, -1),
            (-51, -8, 15, 2, 1),
            (13, 49, 15, 2, 1),
            (-53, -8, 36, 2, -1),
            (13, 49, 35, 2, -1),
        ],
    ),
    # At the truck dealerships trailers line the long edge of the yard.
    659461990: (9, [(-23, 21, -6.07, 2, 1), (-23, 5, 9.45, 2, -1)]),
    659461999: (36.64, [(-15, 21, 14, 2, -1), (-15, 14, -15, 2, 1)]),
    663452942: (-37, [(-24, 26, 0, 2, 1)]),
    661057269: (-35, [(-16, 17, 0.15, 0, 1)]),
}
TRAINING = {661057270, 661057271}


def yard_slots(lots, terrain, obstacles):
    sizes = ((4.81, 2.0), (11.56, 2.53), (6.62, 2.29))
    out = []
    used = []
    for lot in lots:
        if lot.id not in FREIGHT:
            continue
        origin = np.array(lot.shape.centroid.coords[0])
        degrees, rows = FREIGHT[lot.id]
        a = np.deg2rad(degrees)
        x = np.array([np.cos(a), np.sin(a)])
        z = np.array([-x[1], x[0]])
        for start, stop, v, kind, direction in rows:
            length, width = sizes[kind]
            for j, u in enumerate(np.arange(start, stop, width + 0.988)):
                centre = origin + x * u + z * v
                corners = np.array(
                    [
                        centre + fz * z * length * 0.5 + fx * x * width * 0.5
                        for fx, fz in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
                    ]
                )
                bay = sh.Polygon(corners)
                if not lot.shape.contains(bay) or len(
                    obstacles.query(bay, predicate="intersects")
                ):
                    continue
                if np.ptp(terrain.height(*corners.T)) > 0.49 or any(
                    g.intersects(bay) for g in used
                ):
                    continue
                used.append(bay)
                occupied = (j + lot.id) % 7 not in {2, 6} if kind else j % 4 != 0
                out.append(
                    [
                        *np.round(centre, 2),
                        round(a + direction * np.pi * 0.5, 5),
                        kind,
                        int(occupied),
                    ]
                )
    return out, used
