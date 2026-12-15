"""M0 geodetic control checks and orientation plate."""

import json
from pathlib import Path

import numpy as np

from .geo import IC, PARK, PLANT, REGION, STATION, TOWER, UTILITY, District, pieces
from .terrain import WATER_Y, Terrain

CONTROL = {
    TOWER: (0, 0),
    STATION: (-439.7, 119.6),
    PARK: (-11.8, -203.1),
    IC: (494.3, -191.5),
    UTILITY: (-61.9, 155.1),
}


def verify(d, terrain):
    controls = {}
    for key, expected in CONTROL.items():
        pos = d.nodes[key] if key in d.nodes else d.ways[key].shape.centroid.coords[0]
        error = np.linalg.norm(np.subtract(pos, expected))
        assert error < (0.1 if key == TOWER else 1)
        controls[str(key)] = {
            "xz": [round(p, 3) for p in pos],
            "deltaM": round(float(error), 5),
        }
    assert d.ways[TOWER].tags["height"] == "160"
    assert terrain.height(0, 0) == 0
    assert np.isfinite(terrain.h).all()
    assert 0 < WATER_Y - terrain.height(-300, 100) < 2
    # The walk on the levee passes under Yangju Bridge. Only the dimensions of
    # the obstacle are simplified.
    path = d.ways[892182613].shape
    overpass = d.ways[659444610].shape
    p = path.intersection(overpass)
    assert p.geom_type == "Point"
    ywalk = float(terrain.height(p.x, p.y)) + 0.1
    yroad = float(terrain.streets[659444610].level([p.coords[0]])[0])
    assert 3 < yroad - ywalk < 7.5

    def surface(id, kind, y, w):
        return {
            "id": id,
            "kind": kind,
            "xz": [round(p.x, 2), round(p.y, 2)],
            "top": round(y, 2),
            "width": w,
        }

    start = d.ways[892174888].shape.interpolate(0.53, normalized=True)
    return {
        "controls": controls,
        "osm": {key: len(d.select(key)) for key in ["building", "highway", "railway"]},
        "extraCandidates": len(d.extra),
        "anchors": {
            "deck": [-9.6, 120, 1.6],
            "walk": [
                round(start.x, 2),
                round(float(terrain.height(start.x, start.y)) + 0.1, 2),
                round(start.y, 2),
            ],
        },
        "clearanceFixture": {
            "surfaces": [
                surface(892182613, "walk", ywalk, 3),
                surface(659444610, "deck", yroad, 10),
            ],
            "collider": {
                "owner": 659444610,
                "minY": yroad - 1.2,
                "maxY": yroad,
                "width": 10,
            },
        },
        "minMaxTerrainM": [
            round(float(i), 2) for i in [terrain.h.min(), terrain.h.max()]
        ],
    }


def plan(d, terrain, report):
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1000 -1000 2000 2000" width="1000" height="1000">',
        "<title>양산타워 중심으로 변환한 지도와 검증 기준점</title>",
        '<rect x="-1000" y="-1000" width="2000" height="2000" fill="#fbfaf5"/>',
    ]

    def draw(geoms, color, width=0):
        data = []
        for g in geoms:
            for p in pieces(
                g.intersection(REGION), "LineString" if width else "Polygon"
            ):
                line = p if width else p.exterior
                data.append(
                    "M"
                    + " ".join(
                        "{:.1f},{:.1f}".format(*xy) for xy in line.simplify(1).coords
                    )
                    + ("" if width else "Z")
                )
        if data:
            style = (
                f'fill="none" stroke="{color}" stroke-width="{width}"'
                if width
                else f'fill="{color}"'
            )
            parts.append(f'<path {style} d="{"".join(data)}"/>')

    draw([terrain.water], "#7fc6d7")
    draw([b.shape for b in d.extra], "#eead6b")
    draw([b.shape for b in d.select("building")], "#8d9a9b")
    draw([d.ways[PLANT].shape], "#476665")
    draw(
        [
            w.shape
            for w in d.select("highway")
            if w.tags["highway"] not in ["footway", "steps"]
        ],
        "#bfc4c4",
        4,
    )
    draw(d.tracks, "#18796e", 4)
    for r in report["controls"].values():
        x, z = r["xz"]
        parts.append(
            f'<circle cx="{x}" cy="{z}" r="16" fill="#c64531" stroke="#fff" stroke-width="4"/>'
        )
    parts.append(
        '<rect x="-1000" y="937" width="1600" height="63" fill="#fff" opacity=".93"/>'
    )
    parts.append(
        '<text x="-975" y="976" font-size="23" font-family="sans-serif">© OpenStreetMap contributors · www.openstreetmap.org/copyright · Overture Maps Foundation · Q. Shi et al.</text></svg>'
    )
    Path("docs/verification/control.svg").write_text("\n".join(parts) + "\n")


if __name__ == "__main__":
    d = District()
    t = Terrain(d)
    report = verify(d, t)
    plan(d, t, report)
    Path("docs/verification/control.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    )
    print(report)
