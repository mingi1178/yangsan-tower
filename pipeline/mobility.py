"""Sparse directed lanes for illustrative traffic. All source IDs refer to the
frozen OSM snapshot. Connections are enumerated; a planar crossing is never a join.
"""

import numpy as np
import shapely as sh

from . import buses, fountain, resident, tower_site
from .profiles import (
    BIKE_ROUTES,
    EAST,
    GEUMO,
    NORTH,
    RIVER,
    SAPRYANG,
    SOUTH,
    WALKS,
    WEST,
    YANGJU,
    chain,
    normal,
)


def clean(points):
    p = np.array(points, dtype=float)
    return p[np.r_[True, np.diff(chain(p[:, [0, 2]])) > 0.025]]


def project(p, anchor):
    return sh.LineString(p[:, [0, 2]]).project(sh.Point(anchor[0], anchor[-1]))


def cut(p, a=None, b=None):
    s = chain(p[:, [0, 2]])
    lo = 0 if a is None else (a if np.isscalar(a) else project(p, a))
    hi = s[-1] if b is None else (b if np.isscalar(b) else project(p, b))
    assert hi > lo, (a, b)
    stations = np.r_[lo, s[(s > lo + 0.05) & (s < hi - 0.05)], hi]
    return np.stack([np.interp(stations, s, c) for c in p.T], axis=1)


def connect(*curves):
    result = [curves[0].copy()]
    for curve in curves[1:]:
        a, b = result[-1][-1], curve[0]
        gap = np.linalg.norm((a - b)[[0, 2]])
        assert gap < 4, (a, b)
        result[-1][-1] = (a + b) * 0.5
        result.append(curve[1:].copy())
    return clean(np.vstack(result))


def bend(a, b, control):
    t = np.linspace(0, 1, 17)[:, None]
    return a * (1 - t) ** 2 + 2 * t * (1 - t) * np.array(control) + b * t * t


def build_network(d, rows, rail):
    roads = {r["id"]: r for r in rows}
    lanes = {}
    junctions = []
    signals = []
    entries = []

    def point(i):
        return np.array(roads[i]["points"])

    def route(ids, offset=0):
        # Positive lateral offset is on the right in the east/south basis.
        p = connect(*(point(abs(i))[:: 1 if i > 0 else -1] for i in ids))
        if offset:
            p[:, [0, 2]] += normal(p[:, [0, 2]]) * offset
        return p

    def add(k, p, ids, speed, next_ids=(), name="", mode="car"):
        p = clean(np.round(p, 3))
        s = chain(p[:, [0, 2]]).round(3)
        source = list(dict.fromkeys(abs(i) for i in ids))
        elevated = [roads[i]["raised"] for i in source]
        assert k not in lanes and len(p) > 1
        lanes[k] = {
            "id": k,
            "mode": mode,
            "points": p.tolist(),
            "sM": s.tolist(),
            "stops": [],
            "next": list(next_ids),
            "sourceWayIds": source,
            "speedMps": speed,
            "name": name,
            "layer": max(
                (int(d.ways[i].tags.get("layer", "0")) for i in source), default=0
            ),
            "structure": "bridge"
            if elevated and all(elevated)
            else ("mixed" if any(elevated) else "ground"),
        }
        return lanes[k]

    def entry(k, interval):
        entries.append({"id": k, "interval": interval})

    def split(ids, key, off, on, branch, speed, label):
        p = route(ids)
        a = project(p, off)
        b = project(p, on)
        add(key + "1", cut(p, b=a), ids, speed, [key + "2", branch], label)
        add(key + "2", cut(p, a, b), ids, speed, [key + "3"], label)
        add(key + "3", cut(p, b), ids, speed, [], label)

    # Mainline and loop exits. Access from each expressway direction to
    # Yangsan-daero, and from the arterial back to either expressway direction.
    split(
        EAST,
        "ne",
        point(37377948)[0],
        point(37377943)[-1],
        "exit-e",
        22,
        "중앙지선 북동행",
    )
    split(
        WEST,
        "sw",
        point(37377941)[0],
        point(468186414)[-1],
        "exit-w",
        22,
        "중앙지선 남서행",
    )
    for key, ids in [("ne", EAST), ("sw", WEST)]:
        add(key + "-fast", route(ids, -3.37), ids, 26, [], lanes[key + "1"]["name"])
        entry(key + "1", 6.8)
        entry(key + "-fast", 5.8)

    yids = (1500221270, 473814346, 305952962)
    n = connect(route(NORTH), route(yids, 4.35))
    s = connect(route(tuple(-i for i in yids[::-1]), 4.35), route(SOUTH))
    for p, key, ids, ex, join, turn, label in [
        (n, "north", NORTH + yids, 37377942, 468186412, "exit-n", "양산대로 북행"),
        (s, "south", yids + SOUTH, 892218809, 892218808, "exit-s", "양산대로 남행"),
    ]:
        a = project(p, point(ex)[0])
        b = project(p, point(join)[-1])
        add(key + "1", cut(p, b=a), ids, 15, [key + "2", turn], label)
        add(key + "2", cut(p, a, b), ids, 15, [key + "3"], label)
        add(key + "3", cut(p, b), ids, 15, [], label)
        entry(key + "1", 8.8)

    # Explicit ramp split references are from shared OSM nodes.
    def ramp(key, ids, to, start=None, end=None, speed=12):
        p = route(ids)
        if start is not None or end is not None:
            p = cut(p, start, end)
        add(key, p, ids, speed, to, "남양산 나들목")

    ramp("exit-e", (37377948,), ["toll-out"], speed=14)
    ramp("exit-w", (37377941,), ["toll-out"], end=point(37377948)[-1], speed=15)
    ramp(
        "toll-out",
        (37377941, 468186413, 957203199),
        ["join-n", "join-s"],
        point(37377948)[-1],
        speed=10,
    )
    ramp("join-n", (468186412,), ["north3"])
    ramp("join-s", (892218808,), ["south3"])
    ramp("exit-n", (37377942,), ["toll-in"], end=point(229395187)[-1])
    ramp("exit-s", (892218809, 229395187), ["toll-in"])
    ramp(
        "toll-in",
        (37377942, 468186415, 468186414),
        ["join-e", "join-w"],
        point(229395187)[-1],
        point(37377943)[0],
        speed=10,
    )
    ramp("join-e", (37377943,), ["ne3"], speed=14)
    ramp("join-w", (468186414,), ["sw3"], point(37377943)[0], speed=13)

    # Through corridors. Direction-specific offsets do not change the
    # reference elevation of a bridge or trigger a turn at a projection.
    for prefix, ids, name, side, v, interval in [
        ("river", RIVER, "강변로", 2.44, 12.2, 8.8),
        ("sap", SAPRYANG, "삽량로", 2.24, 12, 9.7),
        ("over", (170417863, 170417861), "금오로 고가", 2.12, 15.6, 9.7),
    ]:
        for letter, sign in [("a", 1), ("b", -1)]:
            if prefix == "river" and sign == -1:
                continue
            key = prefix + letter
            add(key, route(ids, sign * side)[::sign], ids, v, [], name)
            entry(key, interval)

    # Right-hand turns between the east bank of the stream and Geumo 13-gil.
    # Cut the northbound route before and after the T; the through route and
    # the neighbourhood branch share an actual vertex at each fork.
    river = route(RIVER, -2.44)[::-1]
    turn = project(river, d.nodes[1816054385])
    before = cut(river, b=turn - 18)
    after = cut(river, a=turn + 18)
    add("bank-in", before, RIVER, 11, ["bank-mid", "geumo-s"], "강변로")
    add("bank-mid", cut(river, turn - 18, turn + 18), RIVER, 11, ["riverb"], "강변로")
    # Yangju-ro skirts the school, runs behind the arboretum and leaves
    # the model at the north edge. Only model the two protected right
    # turns at the river, keeping a through lane past both branch points.
    fork = project(after, d.nodes[2379980585])
    northbound = cut(after, b=fork - 19)
    downstream = cut(after, a=fork + 19)
    add("riverb", northbound, RIVER, 12.2, ["bank-school", "yangju-e"], "강변로")
    add(
        "bank-school", cut(after, fork - 19, fork + 19), RIVER, 11, ["bank-n"], "강변로"
    )
    add("bank-n", downstream, RIVER, 12.2, [], "강변로")
    # Illustrative arrivals stay below the combined service rate of
    # the two successive river merges with 9.74 m buses dwelling.
    entry("bank-in", 11)
    toward_bank = cut(route((GEUMO,), 4.72), b=chain(point(GEUMO)[:, [0, 2]])[-1] - 16)
    from_bank = cut(route((-GEUMO,), 4.72), a=16)

    def corner(x, y):
        # Tangents intersect on the east side of Gangbyeon-ro.
        u, v = x[-1], y[0]
        t = x[-1] - x[-2]
        a, _ = np.linalg.solve(np.column_stack([t, y[1] - v])[[0, 2]], (v - u)[[0, 2]])
        control = u + t * a
        control[1] = (u[1] + v[1]) * 0.5
        return bend(u, v, control)

    add(
        "geumo-n",
        connect(toward_bank, corner(toward_bank, after)),
        (GEUMO, 279969682),
        8.3,
        ["riverb"],
        "금오13길",
    )
    add(
        "geumo-s",
        connect(corner(before, from_bank), from_bank),
        (279969682, GEUMO),
        8.3,
        [],
        "금오13길",
    )
    entry("geumo-n", 13.2)

    # Keep through traffic in the inner lane beside deliveries. Both
    # directions are offset from the same resampled axis.
    outward = cut(route(YANGJU, 1.64), a=18)
    inward = cut(route(YANGJU, -1.64), a=18)[::-1]
    add(
        "yangju-e",
        connect(corner(northbound, outward), outward),
        (RIVER[0], *YANGJU),
        8.1,
        [],
        "양주로 동행",
    )
    add(
        "yangju-w",
        connect(inward, corner(inward, downstream)),
        (*YANGJU, RIVER[0]),
        8.1,
        ["bank-n"],
        "양주로 서행",
    )
    entry("yangju-w", 15.8)

    # The Y junction has two through movements and a right turn in each
    # direction. No U-turn or shortcut between unconnected ways is inferred.
    branch = 130211214
    entry_sw = (170417862, 800631678, 659444609)
    entry_ne = (659444610, 488866617, 275735653)
    western = 659444612
    road_sw = connect(route(entry_sw, 1.92), route((western,), 5.82))
    road_ne = connect(route((-western,), 5.82), route(entry_ne, 1.92))
    toward = route((branch,), 4.92)
    away = route((-branch,), 4.92)
    a = project(road_sw, d.nodes[2804077693])
    # ease from the actual incoming carriageway into the right-hand exit
    SW1 = cut(road_sw, b=a - 20)
    SW2 = cut(road_sw, a - 20, a + 20)
    SW3 = cut(road_sw, a + 20)
    toward = cut(toward, b=chain(toward[:, [0, 2]])[-1] - 16)
    away = cut(away, a=16)
    right = bend(SW1[-1], away[0], [377, away[0, 1], -330.0])
    left = bend(toward[-1], SW3[0], [367.6, toward[-1, 1], -328.4])
    for key, p, ids, to, v, name in [
        ("west-in", SW1, entry_sw, ["west-mid", "turn-n"], 13, "청운로 서행"),
        ("west-mid", SW2, entry_sw, ["west-out"], 13, "청운로 서행"),
        ("west-out", SW3, entry_sw + (western,), [], 13, "청운로 서행"),
        ("east", road_ne, (western,) + entry_ne, [], 13, "청운로 동행"),
        ("yangsan-s", toward, (branch,), ["turn-w"], 11.5, "양산역로 남행"),
        ("yangsan-n", away, (branch,), [], 11.5, "양산역로 북행"),
        ("turn-w", left, (branch, 800631678), ["west-out"], 7, "청운로 진입"),
        ("turn-n", right, (170417862, branch), ["yangsan-n"], 7, "양산역로 진입"),
    ]:
        add(key, p, ids, v, to, name)
    for key, gap in [("west-in", 7.9), ("east", 7.4), ("yangsan-s", 10.5)]:
        entry(key, gap)

    def zone(key, moves, phases=(), node=None):
        items = []
        for lane, start, span, group in moves:
            length = lanes[lane]["sM"][-1]
            pos = (
                length + start
                if isinstance(start, (int, float))
                else project(np.array(lanes[lane]["points"]), start)
            )
            assert 0 < pos < length, (lane, pos, length)
            items.append(
                {
                    "id": key + "-" + lane,
                    "enter": lane,
                    "exit": lanes[lane]["next"] or [lane],
                    "sM": round(pos, 3),
                    "clearM": round(span, 3),
                    "group": group,
                    "conflicts": [
                        key + "-" + other for other, *_, g in moves if g != group
                    ],
                }
            )
        junctions.append(
            {
                "id": key,
                "node": node,
                "movements": items,
                "kind": "signal" if phases else "merge",
            }
        )
        if phases:
            signals.append(
                {
                    "id": key,
                    "phases": [
                        {
                            "seconds": sec,
                            "allow": [m["id"] for m in items if m["group"] == g],
                        }
                        for sec, g in phases
                    ],
                }
            )

    # The two pedestrian crossings flank the T at Yangsanyeok 1-gil.
    # Reserve the side-street phase even with only the through lanes active.
    zone(
        "terminal",
        [
            (
                key,
                project(np.asarray(lanes[key]["points"]), d.nodes[node])
                - lanes[key]["sM"][-1]
                - 4.92,
                39.2,
                "sap",
            )
            for key, node in [("sapa", 6877736774), ("sapb", 6877736775)]
        ],
        [(38, "sap"), (22, "")],
        2380204980,
    )

    # Crosswalk way IDs meet the two roads on opposite sides of the centre.
    zone(
        "sapyang",
        [
            (
                k,
                project(np.array(lanes[k]["points"]), d.nodes[n])
                - lanes[k]["sM"][-1]
                - 4.7,
                52,
                g,
            )
            for k, n, g in [
                ("sapa", 6877736773, "ew"),
                ("sapb", 6877736776, "ew"),
                ("yangsan-s", 6877736777, "ns"),
                ("yangsan-n", 8292520154, "ns"),
            ]
        ],
        [(25, "ew"), (4, ""), (21, "ns"), (5, "")],
        6633332440,
    )
    zone(
        "cheongun",
        [
            ("west-in", -5, 50, "ew"),
            (
                "east",
                project(road_ne, d.nodes[1435048561]) - lanes["east"]["sM"][-1] - 25,
                49,
                "ew",
            ),
            ("yangsan-s", -6, 42, "turn"),
        ],
        [(33, "ew"), (4, ""), (17, "turn"), (4, "")],
        2804077693,
    )
    # Junctions are placed at the mapped crossroads. The intervening
    # pedestrian crossing is measured from the showroom and Leaders corner.
    # Phases are illustrative. Cross traffic is held as an empty phase.
    for key, node, setback, seconds in [
        ("beomeo", 2380230368, 21.1, 42),
        ("leaders", None, 6.65, 48),
        ("beomgu", 2381217921, 21.1, 39),
    ]:
        centre = d.nodes[node] if node else (-770.97, -44.46)
        moves = []
        for name in ("east", "west-out"):
            lane = lanes[name]
            stop = project(np.asarray(lane["points"]), centre) - setback
            moves.append((name, stop - lane["sM"][-1], setback * 2, "through"))
        zone(key, moves, [(seconds, "through"), (63 - seconds, "")], node)
    for key, node, seconds in [
        ("geumo-school", 2612431974, 33),
        ("geumo-market", 4636909623, 46),
        ("geumo-south", 2612431972, 37),
    ]:
        moves = []
        for name in ("geumo-n", "geumo-s"):
            lane = lanes[name]
            stop = project(np.asarray(lane["points"]), d.nodes[node]) - 12.6
            moves.append((name, stop - lane["sM"][-1], 25.2, "through"))
        zone(key, moves, [(seconds, "through"), (60 - seconds, "")], node)
    # The school crossing reserves a phase for pedestrians and the
    # unmodelled side street. Other two nodes have through traffic on
    # both axes. Timing is illustrative, not a live traffic signal feed.
    # The four arms meet the median at different distances. Each front
    # bumper stops upstream of its own surveyed pedestrian crossing.
    sap_bars = {
        "sapa": 6877736770,
        "sapb": 6877736771,
        "yangju-w": 6877736772,
        "yangju-e": 6877736769,
    }
    for key, node, inset, cross, seconds in [
        ("yangju-school", 4658728030, 15.2, (), 39),
        ("yangju-station", 2379980583, 16.9, ("yangsan-s", "yangsan-n"), 26),
        ("yangju-sap", 1435048752, None, ("sapa", "sapb"), 26),
    ]:
        moves = []
        for name in ("yangju-w", "yangju-e", *cross):
            lane = lanes[name]
            points = np.asarray(lane["points"])
            centre = project(points, d.nodes[node])
            stop = (
                centre - inset
                if inset is not None
                else project(points, d.nodes[sap_bars[name]]) - 4.92
            )
            moves.append(
                (
                    name,
                    stop - lane["sM"][-1],
                    2 * (centre - stop),
                    "local" if name.startswith("yangju-") else "cross",
                )
            )
        zone(
            key,
            moves,
            [(seconds, "local"), (5, ""), (51 - seconds, "cross"), (5, "")],
            node,
        )
    for key, a, b, margin in [
        ("into-school", "bank-school", "yangju-w", 22),
        # The 36 m through link starts at a fork. A full bus centre must
        # enter this link before its front can reach the priority line.
        ("into-bank", "bank-mid", "geumo-n", 22),
        ("ramp-out", "exit-e", "exit-w", 20),
        ("ramp-in", "exit-n", "exit-s", 18),
        ("into-sw", "sw2", "join-w", 23),
        ("into-ne", "ne2", "join-e", 42),
        ("into-n", "north2", "join-n", 20),
        ("into-s", "south2", "join-s", 18),
    ]:
        zone(key, [(a, -margin, margin + 5, "a"), (b, -margin, margin + 5, "b")])

    for i in WALKS:
        assert d.ways[i].tags.get("access") not in ("no", "private")
        lane = add("walk-" + str(i), point(i), (i,), 1.5, [], "양산천 산책로", "walk")
        lane["width"] = roads[i]["width"]
        lane["next"] = [
            "walk-" + str(j)
            for j in WALKS
            if j != i
            and (
                set(d.ways[i].refs) & set(d.ways[j].refs)
                or {i, j} == {892174888, 892174895}
            )
        ]
    for key, (ids, name, speed) in BIKE_ROUTES.items():
        assert all(d.ways[i].tags.get("access") not in ("no", "private") for i in ids)
        bike = add("cycle-" + key, route(ids), ids, speed, [], name, "cycle")
        bike["width"] = min(roads[i]["width"] for i in ids)

    # A level strip inside the modelled plaza, clear of the railings and sculpture.
    def plaza_path(name, points, width, links, title):
        coords = []
        for u, v, y in points:
            x, z = tower_site.site(u, v)
            coords.append([x, y, z])
        way = add(
            name,
            coords,
            (tower_site.ROAD,) if name == "walk-parking" else (),
            1.5,
            links,
            title,
            "walk",
        )
        way["width"] = width
        way["sourceBuildingId"] = "471335245"

    plaza_path(
        "walk-lobby",
        [(0, 16.7, 0.195), (0, 28.25, 0.195), (0, 31.2, 0.195)],
        10.52,
        ["walk-forecourt", "walk-stairs"],
        "양산타워 입구 광장",
    )
    plaza_path(
        "walk-forecourt",
        [
            (0, 28.25, 0.195),
            (9.84, 28.25, 0.195),
            (12.42, 28.25, 0.169),
            (15.3, 28.25, 0.169),
        ],
        3.6,
        ["walk-lobby", "walk-parking", "walk-ramp"],
        "광장 연결로",
    )
    plaza_path(
        "walk-parking",
        [(15.3, 17.31, 0.169), (15.3, 28.25, 0.169), (15.3, 53.35, 0.169)],
        5.83,
        ["walk-forecourt"],
        "양산타워 주차장",
    )
    plaza_path(
        "walk-ramp",
        [(9.84, 28.25, 0.195), (9.84, 24.48, 0.195), (7.044, 12.36, 1.889)],
        2.06,
        ["walk-forecourt", "walk-landing"],
        "정문 옆 경사로",
    )
    plaza_path(
        "walk-landing",
        [(7.044, 12.36, 1.889), (0, 12.36, 1.889)],
        1.68,
        ["walk-ramp", "walk-stairs"],
        "정문 출입구",
    )
    plaza_path(
        "walk-stairs",
        [(0, 12.36, 1.889), (0, 15.97, 0.195), (0, 16.7, 0.195)],
        8.94,
        ["walk-landing", "walk-lobby"],
        "정문 계단",
    )
    approach = [resident.site(30.2, v) for v in (26.25, 47.1)]
    court = add(
        "walk-resident",
        [[x, resident.FLOOR, z] for x, z in approach],
        (),
        1.5,
        [],
        "양산주민편익시설 광장",
        "walk",
    )
    court["sourceBuildingId"] = str(resident.FACILITY)
    court["width"] = 14.36
    # The forecourt and glass lobby are raised above the southern reservoir.
    plaza = add(
        "walk-yangju",
        [[-64.8, 0.48, -192.4], [-95.5, 0.48, -177.26]],
        (),
        1.5,
        [],
        "양주문화체육센터 광장",
        "walk",
    )
    plaza["sourceBuildingId"] = "yangju-gym"
    plaza["width"] = 8.42
    stage = add(
        "walk-fountain", fountain.walk(), (), 1.5, [], "음악분수공원 광장", "walk"
    )
    stage["sourceBuildingId"] = "893847738"
    stage["width"] = 32.36
    for r in rail:
        r.update(sM=chain(np.array(r["points"])[:, [0, 2]]).round(3).tolist(), next=[])
    for k, lane in lanes.items():
        if lane["mode"] == "walk":
            continue
        for other in lane["next"]:
            gap = np.linalg.norm(
                np.array(lane["points"][-1]) - lanes[other]["points"][0]
            )
            if gap > 0.1:
                raise ValueError((k, other, gap))
    return {
        "schemaVersion": 2,
        "paths": rail + list(lanes.values()),
        "junctions": junctions,
        "signals": signals,
        "entries": entries,
        "buses": buses.services(lanes, roads, entries),
    }
