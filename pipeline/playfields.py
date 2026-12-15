"""School playing surfaces shared with the ground renderer."""

import json
from pathlib import Path

import numpy as np
import shapely as sh

from .civic import site

FIELDS = json.loads(Path("data/overrides/playfields.json").read_text())


def outline(field: dict):
    w, d = field["width"], field["depth"]
    return site(field["x"], field["z"], field["degrees"])(-0.5 * w, -0.5 * d, w, d)


geum = site(321, 497, -39.6)
seok = site(241, 550, -37.1)
north = site(62, -721, 5.96)
sap = site(465, -635, 6.53)
west = site(-550, -391, -43.15)
sinju = site(-783, -907, 46.7)


def courts():
    yards = [
        (geum(-47, -63, 108, 86), 2),
        (geum(-24, -20, 37, 17), 3),
        (geum(-37, -58, 24, 15), 3),
        (geum(49, -33, 11, 11), 3),
        (seok(-37, -51, 73, 46), 2),
        (seok(-31, -45, 18, 12), 3),
        (seok(-25, -4, 9, 36), 2),
        (north(-110, 21, 140, 22), 2),
        (north(-52, 24, 19, 14), 3),
        (north(37, 28, 109, 10), 2),
        (north(49, 38, 30, 39), 2),
        (north(-108, -96, 133, 19), 2),
        (north(-27, -53, 54, 31), 1),
        (sap(-39, -47, 107, 58), 2),
        (sap(-16, 11, 20, 46), 2),
        (west(-23, 46, 89, 18), 2),
        (west(-7, -54, 66, 13), 2),
        (sinju(-88, 16, 44, 35), 2),
        # The kindergarten ends south of the driveway at Gongni 4-gil 22.
        (site(656, 1009, 8.73)(-15, -15.6, 27, 13.6), 3),
        (site(257, -822, 6.53)(-22, -5.8, 19, 13.1), 2),
    ]
    return yards + [(outline(f).buffer(1.85), 4) for f in FIELDS]


def fit(bank, x, z, smooth):
    # Level only the sand and the first steps along each touchline.
    # Filter the transition on the school lot, before grading nearby streets.
    for field in FIELDS:
        r = np.radians(field["degrees"])
        c, s = np.cos(r), np.sin(r)
        mask = (np.abs(x - field["x"]) < 76) & (np.abs(z - field["z"]) < 76)
        u, v = x[mask] - field["x"], z[mask] - field["z"]
        excess = np.maximum(
            np.abs(u * c + v * s) - field["width"] * 0.5,
            np.abs(v * c - u * s) - field["depth"] * 0.5,
        )
        weight = 1 - smooth(4.3, 10.9, excess)
        level = np.median(bank[mask][excess <= 0]).round(2)
        bank[mask] += (level - bank[mask]) * weight
    return bank


def pitches(x, z):
    """Grid cells on the level fields and the first metres beside them."""
    return sh.contains_xy(sh.union_all([outline(f) for f in FIELDS]).buffer(3), x, z)


def planting():
    for patch, points in [
        (
            geum,
            [
                (-31, -51),
                (-24, -54),
                (-16, -51),
                (-21, -12),
                (-14, -8),
                (-4, -17),
                (6, -15),
                (54, -27),
            ],
        ),
        (seok, [(-27, -43), (-19, -38), (1, -39), (2, -33), (-23, 9), (-22, 16)]),
        (north, [(-42, 30), (-48, 34), (-36, 32), (14, 35), (23, 37), (38, 65)]),
    ]:
        for j, (u, v) in enumerate(points):
            p = patch(u, v, 0.5, 0.5).centroid
            yield p.x, p.y, 4.176 + 0.752 * (j % 4), 1 if j % 3 else 0
    for j in range(15):
        p = west(6.4 + j * 4.344, 11.7 + (j % 2) * 1.312, 0.15, 0.15).centroid
        yield p.x, p.y, 6.515 + (j % 3) * 1.21, 1 if j % 4 else 0
    for field in FIELDS:
        c, s = (
            np.cos(np.radians(field["degrees"])),
            np.sin(np.radians(field["degrees"])),
        )
        # A row on the far side, outside the ball fence, broken at the gates.
        w, d = field["width"], field["depth"]
        for j, u in enumerate(np.linspace(-w * 0.42, w * 0.42, int(w / 6.3))):
            if j % 7 == 3:
                continue
            v = d * 0.5 + 3.348 + 0.723 * (j % 2)
            x, z = field["x"] + c * u - s * v, field["z"] + s * u + c * v
            if max(abs(x), abs(z)) < 997:
                yield x, z, 4.427 + 0.776 * (j % 5), 0 if j % 4 == 3 else 1
