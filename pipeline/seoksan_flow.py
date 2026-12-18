"""Bank-to-school movements on Geumo 13, 15 and 16-gil.

BIS line 8 passes through the school loop in opposite directions, but it
enters the northbound leg from the west and leaves the other leg to the
south. The branches are attached only at shared OSM junctions.
"""

from .lanes import connect, corner, cut, project
from .profiles import GEUMO, RIVER, chain

SCHOOL_LOOP = 255562454
SOUTH_ARM = 914949136
BANK_LINK = 255562453


def length(points):
    return chain(points[:, [0, 2]])[-1]


def connect_district(d, route, add, entry, zone, river, after):
    bank = d.nodes[1816054385]
    school = d.nodes[2612431974]
    south = d.nodes[2612431972]
    to_bank = route((GEUMO,), 4.72)
    from_bank = route((-GEUMO,), 4.72)
    # RIVER has surveyed lanes in each direction: 2.44 only picks the right ones.
    river_s = route(RIVER, 2.44)
    # Branch after the stop bar. A movement owns the intersection until
    # the rear of its vehicle clears the far end, including the turn.
    rb = project(river, bank)
    rs = project(river_s, bank)
    arm = project(river, d.nodes[2612431970])
    first = cut(river, b=arm - 16)
    second = cut(river, arm - 16, rb - 18)
    west = cut(river_s, b=rs - 18)
    add("rivera", west, RIVER, 12.2, ["river-s", "bend-in"], "강변로 남행")
    add("river-s", cut(river_s, rs - 18), RIVER, 11, [], "강변로 남행")
    entry("rivera", 11.9)
    add("bank-in", first, RIVER, 10.5, ["bank-approach", "geumo15-e"], "강변로 북행")
    add("bank-approach", second, RIVER, 11, ["bank-mid", "bend-out"], "강변로 북행")
    add("bank-mid", cut(river, rb - 18, rb + 18), RIVER, 11, ["riverb"], "강변로 북행")
    entry("bank-in", 13.2)

    mid = project(from_bank, school)
    lower = project(from_bank, south)
    approach = cut(from_bank, 16, mid - 10.5)
    add(
        "bend-in",
        corner(west, approach),
        (279969682, GEUMO),
        6.1,
        ["geumo-s"],
        "금오13길 진입",
    )
    add(
        "bend-out",
        corner(second, approach),
        (279969682, GEUMO),
        6.1,
        ["geumo-s"],
        "금오13길 진입",
    )
    add("geumo-s", approach, (GEUMO,), 8.3, ["market-s", "seoksan-s"], "금오13길")
    shops = cut(from_bank, mid - 10.5, lower + 14.8)
    end = cut(from_bank, lower + 14.8)
    add("market-s", shops, (GEUMO,), 8.3, ["geumo-exit"], "금오13길")
    add("geumo-exit", end, (GEUMO,), 8.3, [], "금오13길")

    north = project(to_bank, school)
    inbound = cut(to_bank, b=north + 12.8)
    outbound = cut(to_bank, north + 12.8, length(to_bank) - 16)
    add("market-n", inbound, (GEUMO,), 8.3, ["geumo-n"], "금오13길")
    entry("market-n", 18)
    add(
        "geumo-n",
        connect(outbound, corner(outbound, after)),
        (GEUMO, 279969682),
        8.3,
        ["riverb"],
        "금오13길",
    )

    # Link the long school frontage to the southern estates around node
    # 2612431973. Round the 110 degree change instead of using a bevel.
    loop = route((SCHOOL_LOOP,), 2.03)
    loop_rev = route((-SCHOOL_LOOP,), 2.03)
    east = route((BANK_LINK, SOUTH_ARM), 2.03)
    westbound = route((-SOUTH_ARM,), 2.03)
    e = cut(east, 14.8, length(east) - 17.4)
    a = cut(loop_rev, 17.4, length(loop_rev) - 13.1)
    b = cut(loop, 13.1, length(loop) - 17.4)
    c = cut(westbound, 17.4, length(westbound) - 12.6)
    arc_e = connect(corner(first, e), e, corner(e, a))
    arc_w = connect(corner(approach, b), b, corner(b, c), c)
    add(
        "geumo15-e",
        arc_e,
        (279969682, BANK_LINK, SOUTH_ARM, SCHOOL_LOOP),
        9.7,
        ["seoksan-n"],
        "금오15길 · 금오16길",
    )
    back = connect(a, corner(a, outbound))
    add("seoksan-n", back, (SCHOOL_LOOP, GEUMO), 8.3, ["geumo-n"], "금오16길")
    add(
        "seoksan-s",
        arc_w,
        (GEUMO, SCHOOL_LOOP, SOUTH_ARM),
        8.3,
        ["estate-turn"],
        "금오16길",
    )
    add(
        "estate-turn",
        corner(c, end),
        (SOUTH_ARM, GEUMO),
        6.1,
        ["geumo-exit"],
        "금오13길 진입",
    )

    zone(
        "into-bank",
        [
            ("rivera", -5, 47, "city-east"),
            ("bank-approach", -5, 47, "from-south"),
            ("geumo-n", -29, 34, "city-east"),
        ],
        # Rivera and Geumo-n share a phase: their bodies never come within 1 m
        # (tests/body-gaps.test.ts measures every such pair from this data).
        [(24, "city-east"), (3, ""), (13, "from-south"), (3, "")],
        1816054385,
    )
    zone(
        "geumo-school",
        [
            (
                "market-n",
                project(inbound, school) - length(inbound) - 12.6,
                29,
                "north",
            ),
            ("geumo-s", -2.1, 30, "south"),
            ("seoksan-n", length(a) + 0.5 - length(back), 27, "from-school"),
        ],
        [(18, "north"), (3, ""), (19, "south"), (3, ""), (15, "from-school"), (4, "")],
        2612431974,
    )
    market = d.nodes[4636909623]
    zone(
        "geumo-market",
        [
            (
                "market-n",
                project(inbound, market) - length(inbound) - 12.6,
                25.2,
                "through",
            ),
            (
                "market-s",
                project(shops, market) - length(shops) - 12.6,
                25.2,
                "through",
            ),
        ],
        [(46, "through"), (14, "side")],
        4636909623,
    )
    zone(
        "geumo-south",
        [
            ("market-n", project(inbound, south) - length(inbound) - 12.6, 29, "main"),
            ("market-s", project(shops, south) - length(shops) - 12.6, 29, "main"),
            ("geumo15-e", project(arc_e, south) - length(arc_e) - 12.6, 28, "east"),
            ("seoksan-s", -2.1, 32, "turn"),
        ],
        [(28, "main"), (3, ""), (14, "east"), (3, ""), (13, "turn"), (3, "")],
        2612431972,
    )
