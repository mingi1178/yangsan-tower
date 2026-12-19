"""Extract the 행정동 boundaries inside the board from the public SGIS copy.

Run from the repository root with an isolated interpreter and the absolute
path of the folder that holds the download (never run it from that folder):

    .venv/bin/python -I pipeline/boundary_import.py /path/to/admdongkor

The original is never committed; only `data/snapshot/boundaries.json` is.
"""

import hashlib
import json
import sys
from pathlib import Path

import shapely

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from shapely.geometry import Polygon, box, shape
from shapely.geometry.polygon import orient

from pipeline.ingest import E0, FWD, N0, ORIGIN

FILE = "HangJeongDong_ver20261001.geojson"
SHA256 = "843ece3a0b3429742cd4a1b699cc13987a88b5e5401f382e7fdaaa194ea5e605"
CLIP = 1300.0
ATTRIBUTION = (
    "본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 "
    "개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), "
    "CC BY 4.0으로 배포됩니다."
)
ATTRIBUTION_EN = (
    "This data is derived from administrative-dong boundaries released by Statistics Korea SGIS "
    "(https://sgis.kostat.go.kr) under KOGL Type 1, modified by vuski/admdongkor "
    "(https://github.com/vuski/admdongkor), distributed under CC BY 4.0."
)
LINKS = [
    ["통계청 SGIS", "https://sgis.kostat.go.kr"],
    ["vuski/admdongkor", "https://github.com/vuski/admdongkor"],
    ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"],
    ["공공누리 제1유형", "https://www.kogl.or.kr/info/licenseType1.do"],
]


def to_model(x, y):
    e, n = FWD.transform(x, y)
    return e - E0, N0 - n


def rings_of(geom):
    out = []
    for poly in getattr(geom, "geoms", [geom]):
        if poly.is_empty or poly.geom_type != "Polygon":
            continue
        if list(poly.interiors):
            raise SystemExit("구멍이 있는 구역은 아직 다루지 않는다: interiors를 보존하도록 고칠 것")
        poly = orient(poly, 1.0)
        out.append([[round(x, 1), round(z, 1)] for x, z in poly.exterior.coords])
    return out


def extract(src: Path):
    path = src / FILE
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != SHA256:
        raise SystemExit(f"내려받은 파일이 예상과 다르다: {digest}")
    data = json.loads(path.read_text(encoding="utf-8"))
    clip = box(-CLIP, -CLIP, CLIP, CLIP)
    admin = []
    for f in data["features"]:
        p = f["properties"]
        if str(p.get("sgg")) != "48330":
            continue
        g = shapely.transform(shape(f["geometry"]).buffer(0), to_model, interleaved=False)
        if not g.intersects(clip):
            continue
        g = g.intersection(clip)
        if g.is_empty or g.area < 1:
            continue
        rings = rings_of(g)
        for r in rings:
            assert Polygon(r).is_valid, p["adm_nm"]
        admin.append(
            {
                "code": str(p["adm_cd2"]),
                "stats": str(p["adm_cd"]),
                "name": p["adm_nm"].split()[-1],
                "rings": rings,
            }
        )
    if not admin:
        raise SystemExit("양산시(48330) 행정동이 하나도 없다: 파일이나 시군구 코드를 확인할 것")
    admin.sort(key=lambda a: a["code"])
    out = {
        "source": {
            "sourceId": "sgis-hangjeongdong",
            "title": "통계청 SGIS 행정동 경계 (vuski/admdongkor 가공본)",
            "processor": "vuski/admdongkor",
            "file": f"ver20261001/{FILE}",
            "url": "https://github.com/vuski/admdongkor/tree/master/ver20261001",
            "version": "2026-10-01",
            "retrievedAt": "2026-12-19",
            "sha256": digest,
            "license": "CC BY 4.0 (가공) · 원자료 공공누리 제1유형",
            "attribution": ATTRIBUTION,
            "attributionEn": ATTRIBUTION_EN,
            "links": LINKS,
        },
        "origin": list(ORIGIN),
        "crs": "EPSG:4326 → EPSG:5187, x=E−E0, z=N0−N (m)",
        "clip": [-CLIP, -CLIP, CLIP, CLIP],
        "round": 0.1,
        "admin": admin,
        "legal": [],
    }
    dest = ROOT / "data" / "snapshot" / "boundaries.json"
    dest.write_text(
        json.dumps(out, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    )
    print(f"{len(admin)} 행정동 -> {dest}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: boundary_import.py <folder holding the geojson>")
    extract(Path(sys.argv[1]).resolve())
