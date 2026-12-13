"""Surface use beneath the corrected Namyangsan station block."""

from .civic import site

pension = site(-642.28, -128.66, 45.4)
substation = site(-476.49, -235.89, 6.6)
music = site(-532, -145, 0)
expo = site(-761.72, -22.95, 46)
temple = site(-561.52, -30.6, 6)
plaza = site(-631.69, -64.23, 45)


def courts():
    return [
        (pension(-13.1, -1, 46.1, 31), 2),
        (pension(26.4, -1.2, 20.4, 30.28), 1),
        (pension(27.1, 3.3, 1.41, 11.96), 3),
        (substation(-0.63, -8.9, 38.1, 70.8), 1),
        (substation(32.6, -8.7, 4.8, 68.6), 3),
        (temple(-24.1, -32.71, 46.9, 46.21), 2),
        (temple(-23.2, -29.82, 4.55, 42.87), 3),
        (temple(12.41, -18.2, 10.36, 24.368), 1),
        (plaza(-0.2, -2.6, 26.1, 26.6), 2),
        (expo(-8.4, -5.9, 46, 60.9), 2),
        (expo(-6.31, 2.2, 1.69, 18.2), 3),
        (expo(-6.58, 30.74, 2.321, 20.829), 3),
        (expo(0, 23.4, 31.91, 7.3), 1),
        (expo(32.6, 3.4, 17.8, 22.88), 1),
        (expo(40.11, 15.24, 12, 13), 1),
    ]


def planting():
    # Trees line the shop fronts west of the metro. Leave the staggered
    # crossing, front steps and service road open between the two blocks.
    for patch, u, v, size, species in [
        *(
            (expo, -6.3, v, 5.54 + i % 3 * 0.574, 2)
            for i, v in enumerate([4.6, 14.23, 23.6, 33.5, 42.9, 50.6])
        ),
        *(
            (expo, -2.16, v, 1.87 + i % 2 * 0.34, 1)
            for i, v in enumerate([1.63, 4.85, 18.86, 21.26, 33.1, 39.81, 45.57, 50.37])
        ),
        *(
            (pension, -9.6, v, 5.78 + i % 2 * 0.52, 2)
            for i, v in enumerate([2, 8.6, 19.8, 26])
        ),
        *((temple, -20.3, -22.5 + 8.2 * i, 4.21 + i % 3 * 0.582, 0) for i in range(5)),
    ]:
        p = patch(u, v, 0.02, 0.02).centroid
        yield p.x, p.y, size, species


def bays():
    for u, v, w, d in [
        (28.66, 1.8, 5.43, 10.84),
        (28.66, 21.36, 5.43, 5.87),
        (40.24, 3.2, 5.49, 24.47),
    ]:
        area = pension(u, v, w, d)
        yield area, area
    area = expo(39.88, 2.02, 5.48, 23.9)
    yield area, area
