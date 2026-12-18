"""Sparse directed lanes for illustrative traffic. All source IDs refer to the
frozen OSM snapshot. Connections are enumerated; a planar crossing is never a join.
"""

import numpy as np
import shapely as sh

from . import (
    beomeo_flow,
    buses,
    fountain,
    public_parks,
    resident,
    road_survey,
    seoksan_flow,
    sinju_flow,
    tower_site,
    village_flow,
)
from .city_flow import yangju_lane
from .lanes import blend_in, clean, connect, corner, cut, ease, project, soften
from .profiles import (
    BIKE_ROUTES,
    EAST,
    NORTH,
    RIVER,
    SOUTH,
    WALKS,
    WEST,
    YANGJU,
    chain,
    normal,
)
from .walks import narrowest

# A ramp may start this far (plan) from the end of the mainline lane that it meets, and may be
# pulled this far sideways to keep right of its reference line. Today: gaps up to 7.55 m, the one
# hug (join-e) up to 7.71 m.
MEET_GAP, HUG_SHIFT = 8.0, 10.0


def check_meet(key, lane, gap, run, reach):
    """Refuse a ramp that cannot ease onto its mainline lane."""
    if not gap <= MEET_GAP:
        raise ValueError(
            f"ramp {key}: its end is {gap:.2f} m from the end of lane {lane} (limit {MEET_GAP} m)"
        )
    if run < 2 * reach:
        raise ValueError(
            f"ramp {key}: only {run:.1f} m long, it needs {2 * reach} m to ease onto lane {lane}"
        )


def check_hug(key, shift):
    """Refuse a ramp that is dragged far across the road to stay right of its reference."""
    if not shift <= HUG_SHIFT:
        raise ValueError(
            f"ramp {key}: kept right of its reference line by moving it {shift:.2f} m (limit {HUG_SHIFT} m)"
        )


# A step at the end of a way this short is a stub, not road.
STUB = 2.0
# A start stub that turns the lane by more than this many degrees is dropped.
STUB_HOOK = 10.0
# Lanes from this speed (m/s) up are motorway lanes. Most that one turns per metre at a vertex
# (rad/m): the motorway lanes and the ramps that ease onto them.
MOTORWAY = 20
TURN_MOTORWAY = 0.02
TURN_RAMP = 0.03
TURN_SURVEY = {
    468198769: 0.008,
    461217749: 0.008,
    461217748: 0.008,
    668874502: 0.004,
    668874503: 0.004,
}
# Toll plaza joints: the lane named last in each triple is the one rebuilt to leave or arrive along its neighbour.
TOLL_JOINTS = [
    ("exit-s", "toll-in", "exit-s"),
    ("exit-e", "toll-out", "exit-e"),
    ("toll-out", "join-s", "join-s"),
    ("toll-in", "join-e", "join-e"),
]
TAPER_TOLL = 45.0
TAPER = (
    80.0  # metres within which a ramp leaves or joins the mainline along its heading
)
MERGE_APART = 3.6  # m between centre lines at which two merging approaches cannot touch: the widest body is 2.6 m
RAMP_EASE = 4.0  # a ramp rounds off its corners within twice this many metres of the lane it meets


def merge_reach(pa, pb, apart=MERGE_APART, cap=45.0):
    """Metres before the ends of two lanes of one merge from which their centre lines come nearer than `apart`.

    The ramp now joins its main line tangentially, so the two lanes close up gently: a gate that stands only a few
    metres before the lane ends would let the bodies of a bus and a truck touch before it. Never more than `cap`."""
    far = 0.0
    for p, q in ((pa, pb), (pb, pa)):
        p = np.asarray(p, dtype=float)[:, [0, 2]]
        q = np.asarray(q, dtype=float)[:, [0, 2]]
        s = chain(p)
        t = np.arange(0.0, chain(q)[-1], 0.25)
        qs = chain(q)
        qd = np.column_stack([np.interp(t, qs, q[:, 0]), np.interp(t, qs, q[:, 1])])
        for i in range(len(p) - 1, -1, -1):
            if s[-1] - s[i] > cap:
                far = max(far, cap)
                break
            if np.hypot(*(qd - p[i]).T).min() >= apart:
                far = max(far, s[-1] - s[i])
                break
    return float(np.ceil(far)) + 1.0


def _step(two):
    return float(np.hypot(*(two[1] - two[0])[[0, 2]]))


# Most that a turn may change heading at either joint with the lane before or after it.
BEND_JOINT = 4.0


def check_bend(key, before, turn, after):
    """Refuse a turn that leaves or enters its lanes at an angle."""

    def heading(p, q):
        return np.arctan2(q[2] - p[2], q[0] - p[0])

    for where, a, b in [
        ("start", heading(before[-2], before[-1]), heading(turn[0], turn[1])),
        ("end", heading(turn[-2], turn[-1]), heading(after[0], after[1])),
    ]:
        turn_deg = abs(np.degrees((b - a + np.pi) % (2 * np.pi) - np.pi))
        if turn_deg > BEND_JOINT:
            raise ValueError(
                f"turn {key}: it changes heading by {turn_deg:.1f} degrees at its {where} (limit {BEND_JOINT})"
            )


def build_network(d, rows, rail, height):
    roads = {r["id"]: r for r in rows}
    lanes = {}
    junctions = []
    signals = []
    entries = []

    def point(i):
        return np.array(roads[i]["points"])

    def route(ids, offset=0, rest=None, unhook=False, joints=False):
        # Positive lateral offset is on the right in the east/south basis.
        # With `rest`, ways without a survey hold `offset` only beside a
        # surveyed way and ease to `rest` (their lane centre) within BLEND.
        signs = [1 if i > 0 else -1 for i in ids]
        ways = [abs(i) for i in ids]
        curves = [point(i)[::k] for i, k in zip(ways, signs, strict=True)]
        names = [f"way {i}" for i in ways]
        if joints:
            # A survey axis snapped to its mapped node can end in a stub of a metre or so that
            # hooks the lane by 12 to 26 degrees. Where two ways of the route meet, drop it.
            for j in range(len(curves) - 1):
                if len(curves[j]) > 3 and _step(curves[j][-2:]) < STUB:
                    curves[j] = curves[j][:-1]
                if len(curves[j + 1]) > 3 and _step(curves[j + 1][:2]) < STUB:
                    curves[j + 1] = curves[j + 1][1:]
        # A survey axis can start in a stub of a metre or so that hooks the lane (way 1177509830 at the
        # map edge: 27 degrees). Where the route starts on a surveyed way, drop a hooking stub, as at the
        # joints and at the end of a route.
        if (
            ways[0] in road_survey.ROADS
            and len(curves[0]) > 3
            and _step(curves[0][:2]) < STUB
        ):
            a = np.diff(curves[0][:3, [0, 2]], axis=0)
            hook = abs(np.degrees(np.arctan2(*a[1][::-1]) - np.arctan2(*a[0][::-1])))
            if min(hook, 360 - hook) > STUB_HOOK:
                curves[0] = curves[0][1:]
        if not offset:
            return connect(*curves, names=names)
        # The end of a route can be a survey stub under 2 m that hooks the lane once
        # it is offset. With `unhook`, drop it so that connect() meets a straight end.
        if unhook and len(curves[-1]) > 3:
            last = curves[-1][-1] - curves[-1][-2]
            if np.hypot(*last[[0, 2]]) < 2:
                curves[-1] = curves[-1][:-1]
        # The last column is the offset. Surveyed roads know their own lanes.
        for j, (i, k) in enumerate(zip(ways, signs, strict=True)):
            lane = k * road_survey.drive(i, curves[j][:, [0, 2]], k * offset)
            curves[j] = np.column_stack([curves[j], lane])
        road_survey.blend(curves, ways)
        if rest is not None:
            lengths = [chain(c[:, [0, 2]])[-1] for c in curves]
            starts = np.r_[0, np.cumsum(lengths)]
            for j, (i, c) in enumerate(zip(ways, curves, strict=True)):
                if i in road_survey.ROADS:
                    continue
                s = starts[j] + chain(c[:, [0, 2]])
                gap = np.full(len(c), np.inf)
                for m, (b, w) in enumerate(zip(ways, curves, strict=True)):
                    if b in road_survey.ROADS:
                        gap = np.minimum(
                            gap, np.maximum(starts[m] - s, s - starts[m + 1]).clip(0)
                        )
                near = np.clip(1 - gap / road_survey.BLEND, 0, 1)
                c[:, 3] = rest + (c[:, 3] - rest) * near
        p = connect(*curves, names=names)
        p[:, [0, 2]] += normal(p[:, [0, 2]]) * p[:, 3:]
        return p[:, :3]

    def add(k, p, ids, speed, next_ids=(), name="", mode="car", shares=()):
        p = clean(np.round(p, 3))
        if mode == "car" and speed < MOTORWAY and chain(p[:, [0, 2]])[-1] > 100:
            # The drive lines of 메기로 and 신주로 shift sideways where a lane widens or a line ends;
            # a through lane rounds the few-degree jitter that this leaves between its vertices
            # (the short turns between the roads keep their curves).
            limit = min(
                (TURN_SURVEY[abs(i)] for i in ids if abs(i) in TURN_SURVEY),
                default=None,
            )
            if limit:
                p = clean(np.round(soften(p, limit), 3))
        if mode == "car" and speed >= MOTORWAY:
            # Where two surveyed ways meet, the lane can carry a corner of a few degrees on
            # segments of a metre or two. A motorway lane takes no more than TURN_MOTORWAY rad/m.
            p = clean(np.round(soften(p, TURN_MOTORWAY), 3))
        s = chain(p[:, [0, 2]]).round(3)
        source = list(dict.fromkeys(abs(i) for i in ids))
        bridges = [roads[i]["raised"] for i in source]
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
            if bridges and all(bridges)
            else ("mixed" if any(bridges) else "ground"),
        }
        if mode == "car" and len(next_ids) >= 2:
            w = list(shares) if shares else ([0.6, 0.4] if len(next_ids) == 2 else None)
            assert (
                w and len(w) == len(next_ids) and abs(sum(w) - 1) < 1e-9 and min(w) >= 0
            ), (k, next_ids, shares)
            lanes[k]["split"] = w
        else:
            assert not shares, k
        return lanes[k]

    def entry(k, interval):
        assert interval > 0, (k, interval)
        entries.append({"id": k, "interval": interval})

    def split(ids, key, off, on, branch, speed, label):
        # The one-way carriageways have a drive line for the right lane (any positive
        # offset), where the exit leaves, and one for the left lane (any negative one).
        p = route(ids, 1)
        a = project(p, off)
        b = project(p, on)
        add(key + "1", cut(p, b=a), ids, speed, [key + "2", branch], label)
        add(key + "2", cut(p, a, b), ids, speed, [key + "3"], label)
        add(key + "3", cut(p, b), ids, speed, [], label)

    def zone(key, moves, phases=(), node=None):
        items = []
        for lane, start, span, group in moves:
            length = lanes[lane]["sM"][-1]
            points = np.array(lanes[lane]["points"])
            pos = (
                length + start
                if isinstance(start, (int, float))
                else project(points, start)
            )
            assert 0 < pos < length, (lane, pos, length)
            painted = road_survey.stop_line(points, lanes[lane]["sourceWayIds"], pos)
            if painted:
                # Wait at the real line and clear the same far side.
                span += pos - painted[0]
                pos = painted[0]
            items.append(
                {
                    "id": key + "-" + lane,
                    "enter": lane,
                    "exit": lanes[lane]["next"] or [lane],
                    "sM": round(pos, 3),
                    "clearM": round(span, 3),
                    **(
                        {"kerbM": round(painted[1], 2), "halfM": round(painted[2], 2)}
                        if painted
                        else {}
                    ),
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

        def kind_of(g):
            # "" is the all-red clearance. A group with no movement is time left for traffic
            # the model does not run: pedestrians ("walk") or cross traffic ("side").
            if g == "":
                return "clear"
            if any(m["group"] == g for m in items):
                return "veh"
            assert g != "walk" or key == "station-square", (key, g)
            return "walk" if g == "walk" else "side"

        if phases:
            signals.append(
                {
                    "id": key,
                    "phases": [
                        {
                            "seconds": sec,
                            "kind": kind_of(g),
                            "allow": [m["id"] for m in items if m["group"] == g],
                        }
                        for sec, g in phases
                    ],
                }
            )

    # The two pedestrian crossings flank the T at Yangsanyeok 1-gil.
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
        # The fast lane is the left drive line of the carriageway.
        add(
            key + "-fast",
            route(ids, -1),
            ids,
            26,
            [],
            lanes[key + "1"]["name"],
        )
        entry(key + "1", 6.8)
        entry(key + "-fast", 5.8)

    yids = (1500221270, 473814346, 305952962)
    # NORTH and SOUTH have surveyed lanes: any positive offset takes the lane
    # of `drive.right`, and 0 eases a way without a survey back to its axis.
    n = connect(route(NORTH, 1, 0), route(yids, 4.35))
    s = connect(
        route(tuple(-i for i in yids[::-1]), 4.35, unhook=True), route(SOUTH, 1, 0)
    )
    tail = project(s, point(892218808)[-1])
    n = village_flow.village(
        d, route, add, entry, zone, n, cut(s, tail), NORTH + yids, yids + SOUTH
    )
    for p, key, ids, ex, join, turn, label in [
        (n, "north", NORTH + yids, 37377942, 468186412, "exit-n", "양산대로 북행"),
        (s, "south", yids + SOUTH, 892218809, 892218808, "exit-s", "양산대로 남행"),
    ]:
        a = project(p, point(ex)[0])
        b = project(p, point(join)[-1])
        add(key + "1", cut(p, b=a), ids, 15, [key + "2", turn], label)
        add(key + "2", cut(p, a, b), ids, 15, [key + "3"], label)
        if key == "north":
            add("north3", cut(p, b), ids, 15, [], label)
        else:
            entry("south1", 8.8)

    # Explicit ramp split references are from shared OSM nodes.
    def hug(p, ref, floor, k=1.5, name=""):
        # Keep a ramp to the right of `floor` metres beside the line `ref` (softly, over about
        # 3 k). The mapped line of a join crosses the surveyed carriageway towards its left
        # kerb, where the real ramp lane runs on beside the right one.
        line = sh.LineString(ref[:, [0, 2]])
        q = p[:, [0, 2]]
        at = sh.line_locate_point(line, sh.points(q))
        base, ahead, behind = (
            sh.get_coordinates(
                sh.line_interpolate_point(line, np.clip(at + e, 0, line.length))
            )
            for e in (0, 0.5, -0.5)
        )
        along = ahead - behind
        along /= np.linalg.norm(along, axis=1)[:, None]
        side = np.column_stack([-along[:, 1], along[:, 0]])
        t = ((q - base) * side).sum(1)
        t = floor + k * np.logaddexp(0, (t - floor) / k) - t
        out = p.copy()
        out[:, [0, 2]] += side * t[:, None]
        check_hug(name, float(abs(t).max()))
        return out

    def ramp(
        key,
        ids,
        to,
        start=None,
        end=None,
        speed=12,
        meet=None,
        reach=30,
        hold=None,
        shares=(),
        taper=None,
    ):
        p = route(ids)
        if start is not None or end is not None:
            p = cut(p, start, end)
        if hold:
            p = hug(p, route(hold[0]), hold[1], name=key)
        if meet:
            # The first point of an exit takes the end of the mainline lane
            # before it and the last point of a join the start of the lane
            # after it, so the ramp meets the measured lane exactly at the
            # cut. It eases onto its own line within `reach` metres.
            lane, head = meet
            goal = np.array(lanes[lane]["points"][-1 if head else 0])
            q = p if head else p[::-1]
            gap = float(np.hypot(*(goal - q[0])[[0, 2]]))
            check_meet(key, lane, gap, float(chain(q[:, [0, 2]])[-1]), reach)
            print("ramp", key, "gap", round(gap, 2), "m")
            u = np.clip(1 - chain(q[:, [0, 2]]) / reach, 0, 1)
            q = q + (goal - q[0]) * (u * u * (3 - 2 * u))[:, None]
            # Only the stretch where it eases onto the mainline lane can hold a corner: the rest of a
            # ramp rides the kerb middle and keeps its distance to the lines beside it.
            near = chain(q[:, [0, 2]]) < 2 * RAMP_EASE
            q = soften(q, TURN_RAMP, only=near)
            if taper:
                # Real ramps leave and join tangentially. Leave (or join) along the heading of the mainline
                # lane, and meet the surveyed ramp within `taper` metres: no corner on the mainline.
                main = np.array(lanes[lane]["points"])
                out = main[-1] - main[-2] if head else main[0] - main[1]
                out = out[[0, 2]] / np.hypot(*out[[0, 2]])
                q = blend_in(q, goal, out, taper)
            p = q if head else q[::-1]
        add(key, p, ids, speed, to, "남양산 나들목", shares=shares)

    ramp("exit-e", (37377948,), ["toll-out"], speed=14, meet=("ne1", True), taper=TAPER)
    ramp(
        "exit-w",
        (37377941,),
        ["toll-out"],
        end=point(37377948)[-1],
        speed=15,
        meet=("sw1", True),
        taper=TAPER,
    )
    ramp(
        "toll-out",
        (37377941, 468186413, 957203199),
        ["join-n", "join-s"],
        point(37377948)[-1],
        speed=10,
        shares=(0.5, 0.5),
    )
    ramp("join-n", (468186412,), ["north3"], meet=("north3", False), taper=TAPER)
    ramp("join-s", (892218808,), ["south3"], meet=("south3", False), taper=TAPER)
    ramp(
        "exit-n",
        (37377942,),
        ["toll-in"],
        end=point(229395187)[-1],
        meet=("north1", True),
        taper=TAPER,
    )
    ramp(
        "exit-s",
        (892218809, 229395187),
        ["toll-in"],
        meet=("south1", True),
        taper=TAPER,
    )
    ramp(
        "toll-in",
        (37377942, 468186415, 468186414),
        ["join-e", "join-w"],
        point(229395187)[-1],
        point(37377943)[0],
        speed=10,
        shares=(0.5, 0.5),
    )
    # The mapped line of c040 crosses the surveyed EAST carriageway to its left kerb (4.4 m
    # left of the axis at its worst); the lane runs 3 m or more to the right of the axis
    # until the merge and meets ne3 there.
    ramp(
        "join-e",
        (37377943,),
        ["ne3"],
        speed=14,
        meet=("ne3", False),
        hold=(EAST, 3.0),
        taper=TAPER,
    )
    ramp(
        "join-w",
        (468186414,),
        ["sw3"],
        point(37377943)[0],
        speed=13,
        meet=("sw3", False),
        taper=TAPER,
    )

    for a, b, rebuild in TOLL_JOINTS:
        A, B = (np.array(lanes[k]["points"]) for k in (a, b))
        if rebuild == b:
            out = (A[-1] - A[-2])[[0, 2]]
            p = blend_in(B, B[0], out / np.hypot(*out), TAPER_TOLL)
        else:
            out = (B[0] - B[1])[[0, 2]]
            p = blend_in(A[::-1], A[-1], out / np.hypot(*out), TAPER_TOLL)[::-1]
        p = clean(np.round(p, 3))
        lanes[rebuild]["points"] = p.tolist()
        lanes[rebuild]["sM"] = chain(p[:, [0, 2]]).round(3).tolist()

    # Through corridors. Direction-specific offsets do not change the
    # reference elevation of a bridge or trigger a turn at a projection.
    inward = sinju_flow.connect_district(d, route, add, entry, zone)
    over = (170417863, 170417861)
    # Both ways have surveyed lanes in each direction: ±2.12 only picks the side.
    for key, sign in [("overa", 1), ("overb", -1)]:
        add(key, route(over, sign * 2.12)[::sign], over, 15.6, [], "금오로 고가")
        entry(key, 9.7)

    # The two approaches to the tower share the riverside route with
    # the Seoksan school loop. Keep the Yangju fork on the north link.
    # RIVER has surveyed lanes in each direction: -2.44 only picks the left ones.
    river = route(RIVER, -2.44)[::-1]
    after = cut(river, a=project(river, d.nodes[1816054385]) + 18)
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
    seoksan_flow.connect_district(d, route, add, entry, zone, river, after)

    # Keep through traffic in the inner lane beside deliveries. Both
    # directions are offset from the same resampled axis.
    outward = yangju_lane(route, 1)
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

    # The Y junction has two through movements and a right turn in each
    # direction. No U-turn or shortcut between unconnected ways is inferred.
    branch = 130211214
    entry_sw = (170417862, 800631678, 659444609)
    entry_ne = (659444610, 488866617, 275735653)
    western = 659444612
    # Every way of both corridors is surveyed, so the sign alone picks the drive line (right
    # for the one-way carriageways, right and left of 659444612). The two river lanes and
    # 659444612 end 4 to 5 m apart at the Y: 659444612's lane eases onto the river lane.
    river_sw = route(entry_sw, 1, joints=True)
    river_ne = route(entry_ne, 1, joints=True)
    road_sw = connect(
        river_sw,
        ease(
            route((western,), 1),
            river_sw[-1],
            False,
            "west-out at the Y (way 659444612)",
        ),
    )
    road_ne = connect(
        ease(route((-western,), 1), river_ne[0], True, "east at the Y (way 659444612)"),
        river_ne,
    )
    toward = route((branch,), 4.92)
    away = route((-branch,), 4.92)
    a = project(road_sw, d.nodes[2804077693])
    # ease from the actual incoming carriageway into the right-hand exit
    SW1 = cut(road_sw, b=a - 20)
    SW2 = cut(road_sw, a - 20, a + 20)
    SW3 = cut(road_sw, a + 20)
    toward = cut(toward, b=chain(toward[:, [0, 2]])[-1] - 16)
    away = cut(away, a=16)
    # Each turn is the quadratic whose control point is where the two tangents meet.
    right = corner(SW1, away)
    left = corner(toward, SW3)
    check_bend("turn-n", SW1, right, away)
    check_bend("turn-w", toward, left, SW3)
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
        add(key, p, ids, v, to, name, shares=(0.67, 0.33) if key == "west-in" else ())
    for key, gap in [("west-in", 7.9), ("east", 7.4), ("yangsan-s", 10.5)]:
        entry(key, gap)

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
        [(38, "sap"), (22, "side")],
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
    beomeo_flow.station(d, route, add, entry)
    beomeo_flow.junctions(d, lanes, zone)
    # Preserve the two nearby crossings on Cheongun-ro. Side traffic at
    # these two nodes is represented by a reserved phase.
    for key, node, setback, seconds in [
        ("leaders", None, 6.65, 48),
        ("beomgu", 2381217921, 21.1, 39),
    ]:
        centre = d.nodes[node] if node else (-770.97, -44.46)
        moves = []
        for name in ("east", "west-out"):
            lane = lanes[name]
            stop = project(np.asarray(lane["points"]), centre) - setback
            moves.append((name, stop - lane["sM"][-1], setback * 2, "through"))
        zone(key, moves, [(seconds, "through"), (63 - seconds, "side")], node)
    # The school crossing reserves a phase for pedestrians and the
    # unmodelled side street. Other two nodes have through traffic on
    # both axes. Timing is illustrative, not a live traffic signal feed.
    # The four arms meet the median at different distances. Each front
    # bumper stops upstream of its own surveyed pedestrian crossing.
    sap_bars = {
        "sapa": 6877736770,
        "sap-ne": 6877736771,
        "yangju-in": 6877736772,
        "yangju-e": 6877736769,
    }
    for key, node, inset, cross, seconds in [
        ("yangju-school", 4658728030, 15.2, (), 39),
        ("yangju-station", 2379980583, 16.9, ("yangsan-s", "yangsan-n"), 26),
        ("yangju-sap", 1435048752, None, ("sapa", "sap-ne"), 26),
    ]:
        moves = []
        approach = "yangju-in" if key == "yangju-sap" else "yangju-w"
        for name in (approach, "yangju-e", *cross):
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
                    "local"
                    if name.startswith("yangju-")
                    else ("left" if name == "sap-ne" else "cross"),
                )
            )
        phases = [(seconds, "local"), (5, ""), (51 - seconds, "cross"), (5, "")]
        if key == "yangju-sap":
            phases = [
                (21, "local"),
                (3, ""),
                (20, "cross"),
                (3, ""),
                (19, "left"),
                (3, ""),
            ]
        zone(key, moves, phases, node)
    for key, a, b, margin in [
        ("into-school", "bank-school", "yangju-w", 22),
        ("ramp-out", "exit-e", "exit-w", 20),
        ("ramp-in", "exit-n", "exit-s", 18),
        ("into-sw", "sw2", "join-w", 23),
        ("into-ne", "ne2", "join-e", 42),
        ("into-n", "north2", "join-n", 20),
        ("into-s", "south2", "join-s", 18),
    ]:
        margin = max(margin, merge_reach(lanes[a]["points"], lanes[b]["points"]))
        print("merge", key, "gates", margin, "m before the lane ends")
        zone(key, [(a, -margin, margin + 5, "a"), (b, -margin, margin + 5, "b")])

    for i in WALKS:
        assert d.ways[i].tags.get("access") not in ("no", "private")
        lane = add("walk-" + str(i), point(i), (i,), 1.5, [], "양산천 산책로", "walk")
        lane["width"] = narrowest(i, roads[i]["width"])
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
        bike["width"] = min(narrowest(i, roads[i]["width"]) for i in ids)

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
        [[-64.8, 0.05, -192.4], [-95.5, 0.05, -177.26]],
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
    # The mist lane and fountain terrace share their centreline at the edge
    # of the brick strip. Keep the shoulder inside each pair of fog poles.
    for key, near, far, width, name, neighbor in (
        ("seoksan", 19, 69, 20.84, "석산근린공원 광장", "cooling"),
        ("cooling", -18, 19, 4.44, "석산근린공원 쿨링포그", "seoksan"),
    ):
        section = add(
            "walk-" + key,
            public_parks.mist_axis(height, near, far),
            (),
            1.5,
            ["walk-" + neighbor],
            name,
            "walk",
        )
        section["sourceBuildingId"] = "471335243"
        section["width"] = width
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
