"""Twin decks, the fork of the outer decks, ramps that end on a mainline and carriageways at one level."""

import gzip
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as sh

scene = Path("public/scene")


def test_twin_decks_stay_apart():
    # Importing road_survey runs the same check; the message names both ways and the station.
    from pipeline import road_survey

    assert road_survey.twin_overlaps() == []


def test_surveyed_twins_are_checked():
    """The check finds the old outlines: a median-side deck rim 0.6 m inside the other carriageway."""
    from pipeline import road_survey

    rows = road_survey.ROADS
    west, east = rows[275739730], rows[275739734]
    keep = west["deck"]["left"]
    try:
        west["deck"]["left"] = [[s, t - 0.9] for s, t in keep]
        found = road_survey.twin_overlaps()
    finally:
        west["deck"]["left"] = keep
    assert east and any(
        "275739730 deck outline enters carriageway 275739734" in f for f in found
    )


def test_outer_fork_is_one_paved_surface():
    decks = {
        d["id"]: d
        for d in json.loads(gzip.decompress((scene / "edgeways.json.gz").read_bytes()))
    }
    a, b = decks[1177509831], decks[1177509835]
    pa, pb = np.array(a["points"]), np.array(b["points"])
    line = {
        1177509831: sh.LineString(pa[:, ::2]),
        1177509835: sh.LineString(pb[:, ::2]),
    }
    for key, other in ((1177509831, 1177509835), (1177509835, 1177509831)):
        deck, p = decks[key], np.array(decks[key]["points"])
        tangent = np.gradient(p[:, ::2], axis=0)
        normal = tangent[:, ::-1] * [-1, 1] / np.linalg.norm(tangent, axis=1)[:, None]
        half = decks[other]["w"] / 2
        for j in range(len(p)):
            for bit, side in ((1, 1), (2, -1)):
                drawn = not (deck["open"][j] & bit or deck["open"][max(j - 1, 0)] & bit)
                edge = p[j, ::2] + side * normal[j] * (deck["w"] / 2 - 0.124)
                # no closed parapet stands on the other deck
                assert (
                    not drawn or line[other].distance(sh.Point(edge)) >= half - 0.05
                ), (
                    key,
                    j,
                    side,
                )
    # the diverging deck lies at the level of the wide one where it is inside it
    on = line[1177509831].project
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pa[:, ::2], axis=0), axis=1))]
    for j, q in enumerate(pb):
        inside = line[1177509831].distance(sh.Point(q[::2])) < a["w"] / 2 - b["w"] / 2
        if inside and j > 2:
            assert abs(q[1] - np.interp(on(sh.Point(q[::2])), s, pa[:, 1])) < 0.03, j


# Ramp ribbons that end on a mainline at the same level overlap it (the ramp starts on the
# mainline's kerbs). The mainline is drawn on top by a polygon offset (transport.ts), so
# the area may not grow: m2 where a motorway_link ribbon lies within 0.12 m of a motorway ribbon.
# 2,380 m² until the c043 merge repair; 838 and the end of c043 now lie on 275739730 at its level.
SAME_LEVEL_LIMIT = 2800.0


def test_ramp_over_mainline_overlap_does_not_grow():
    roads = json.loads(gzip.decompress((scene / "city.json.gz").read_bytes()))["roads"]
    grid = defaultdict(list)
    for r in roads:
        if r.get("kind") not in ("motorway", "motorway_link"):
            continue
        if r.get("tunnel") or r.get("carried"):
            continue
        p = np.array(r["points"], float)
        w = np.array(r.get("widths") or [r["width"]] * len(p), float)
        seen = set()
        for i in range(1, len(p)):
            a, b = p[i - 1], p[i]
            d = b - a
            length = np.hypot(d[0], d[2])
            if length < 1e-6:
                continue
            n = np.array([-d[2], d[0]]) / length
            for f in np.arange(0, 1, 0.25 / length):
                c, hw = a + d * f, (w[i - 1] + (w[i] - w[i - 1]) * f) / 2
                for o in np.arange(-hw + 0.25, hw - 0.25 + 1e-9, 0.25):
                    k = (
                        int(np.floor((c[0] + n[0] * o) / 0.5)),
                        int(np.floor((c[2] + n[1] * o) / 0.5)),
                    )
                    if (k, r["id"]) not in seen:
                        seen.add((k, r["id"]))
                        grid[k].append((r["kind"], c[1]))
    cells = 0
    for v in grid.values():
        ramp = [y for kind, y in v if kind == "motorway_link"]
        main = [y for kind, y in v if kind == "motorway"]
        cells += any(abs(a - b) < 0.12 for a in ramp for b in main)
    assert cells * 0.25 <= SAME_LEVEL_LIMIT, cells * 0.25


def scene_roads():
    return json.loads(gzip.decompress((scene / "city.json.gz").read_bytes()))["roads"]


def test_carriageways_at_one_level_meet_cleanly():
    from pipeline import road_survey

    assert road_survey.level_overlaps(scene_roads()) == []


def test_merge_furniture_inside_the_ramp_is_found():
    """853's right side back to a plain deck: its bands and railing cross c043 again."""
    from pipeline import road_survey

    roads = scene_roads()
    for r in roads:
        if r["id"] == 1177509853:
            r["marks"] = {
                **r["marks"],
                "sides": {**r["marks"]["sides"], "right": [[0, "deck"]]},
            }
            r["edge"] = [15] * len(r["edge"])
    found = road_survey.level_overlaps(roads)
    assert any(
        "1177509853 right" in f and "carriageway 1177509839" in f for f in found
    ), found


def test_merge_height_step_is_found():
    """c043 0.7 m below 853, as it was drawn."""
    from pipeline import road_survey

    roads = scene_roads()
    for r in roads:
        if r["id"] == 1177509839:
            r["points"] = [[x, y - 0.7, z] for x, y, z in r["points"]]
    found = road_survey.level_overlaps(roads)
    assert any(
        f.startswith("1177509839 runs inside carriageway 1177509853") for f in found
    ), found


def test_merge_height_tail_is_found():
    """Only the last 30 m of c043 0.7 m below 853: the median over the whole run stays flush."""
    import numpy as np

    from pipeline import road_survey

    roads = scene_roads()
    for r in roads:
        if r["id"] == 1177509839:
            p = np.asarray(r["points"], float)
            s = np.r_[
                0.0, np.cumsum(np.linalg.norm(np.diff(p[:, ::2], axis=0), axis=1))
            ]
            p[s >= s[-1] - 30, 1] -= 0.7
            r["points"] = p.tolist()
    found = road_survey.level_overlaps(roads)
    assert any(
        f.startswith("1177509839 runs inside carriageway 1177509853") for f in found
    ), found


def test_closed_kerb_inside_the_ramp_is_found():
    """853's right edge closed again along the merge while its side stays a kerb."""
    from pipeline import road_survey

    roads = scene_roads()
    for r in roads:
        if r["id"] == 1177509853:
            r["edge"] = [15] * len(r["edge"])
    found = road_survey.level_overlaps(roads)
    assert any(
        "1177509853 right closed kerb" in f and "carriageway 1177509839" in f
        for f in found
    ), found


def test_stale_allowances_are_reported():
    from pipeline import road_survey

    roads = [r for r in scene_roads() if r["id"] != 229543611]
    found = road_survey.level_overlaps(roads)
    assert any(
        "LEVEL_ALLOWED (170417861, 'left', 'railing', 229543611)" in f for f in found
    ), found


def test_entry_found_beyond_its_limits_is_not_called_stale():
    """37377941 0.05 m higher: its tail runs past the allowed s range, the entry is still found."""
    from pipeline import road_survey

    roads = scene_roads()
    for r in roads:
        if r["id"] == 37377941:
            r["points"] = [[x, y + 0.05, z] for x, y, z in r["points"]]
    found = road_survey.level_overlaps(roads)
    assert any(
        f.startswith("37377941 runs inside carriageway 275739729")
        and "(allowed: s" in f
        for f in found
    ), found
    assert not any("37377941" in f for f in road_survey.stale(found)), found


def test_stale_lines_are_split_off():
    from pipeline import road_survey

    roads = [r for r in scene_roads() if r["id"] != 229543611]
    old = road_survey.stale(road_survey.level_overlaps(roads))
    assert old and all("no longer finds its pair" in f for f in old), old
