"""Plan frame at the NW corner of OSM way 471840293, beside Dabangcheon."""

import math

import shapely as sh

FACILITY = 471840293
FLOOR = 0.76  # entrance court
ROOF = FLOOR + 14.74
X, Z = 259.68, -154.85
ROTATION = -0.30716
C, S = math.cos(ROTATION), math.sin(ROTATION)


def site(u, v):
    return X + C * u - S * v, Z + S * u + C * v


def frame(x, z):
    return C * (x - X) + S * (z - Z), C * (z - Z) - S * (x - X)


def west_rows():
    # Small car park visible in the oblique photo. Leave the turning aisle,
    # the entrance and the landscaped verge at the street clear.
    for u, v, w, d in [
        (-31.8, -1.6, 28.9, 5.28),
        (-31.2, 9.8, 5.3, 15.92),
        (-18.9, 8.4, 5.3, 16.1),
        (-6.6, 7.4, 5.28, 16.1),
    ]:
        yield sh.Polygon(
            [site(u + i, v + j) for i, j in [(0, 0), (w, 0), (w, d), (0, d)]]
        )


EAST_LOT = 661085815


def parking_areas(lots):
    for lot in lots:
        if lot.id != EAST_LOT:
            yield None, lot.shape
            continue
        # The long axis is perpendicular to these aisles. Cut the two
        # rows for each entrance separately, then trim to the lot.
        for axis in (106.55, 124.67, 143.35, 161.21, 177.8):
            for s in (-1, 1):
                if axis == 177.8 and s == 1:
                    continue
                centre = axis + 5.81 * s
                corners = [
                    site(centre + i, v)
                    for i, v in [
                        (-2.65, 3.66),
                        (2.65, 3.66),
                        (2.65, 38.16),
                        (-2.65, 38.16),
                    ]
                ]
                # Keep the runway rectangle when fitting slots. Checking
                # each bay against the real boundary preserves the angle.
                yield sh.Polygon(corners), lot.shape
    for row in west_rows():
        yield None, row
