"""Rebuild the photo-review checklist while preserving notes against stable IDs."""

import gzip
import json
import re
from collections import defaultdict
from pathlib import Path

from shapely.geometry import Polygon

from .geo import REGION, District
from .ledger import DATA, schedules
from .stops import BIS, DESIGN, frame
from .streets import road_line

TYPES = {
    "apartments": "공동주택",
    "house": "주택",
    "school": "학교",
    "kindergarten": "유아시설",
    "commercial": "상업",
    "industrial": "공장",
    "pumping_station": "펌프장",
    "plant": "자원회수",
    "church": "교회",
    "public": "공공",
    "funeral_hall": "장례시설",
    "sports_centre": "체육",
    "parking": "주차",
    "warehouse": "창고",
}


def group(b, x, z):
    i = b["id"]
    if "group" in b:
        return b["group"]
    if i == "471840293":
        return 1
    if i in ("471335245", "659270498"):
        return 2
    if (
        i.startswith("heating-")
        or i == "1448089985"
        or i in {str(j) for j in range(659270439, 659270444)}
    ):
        return 3
    if i in ("955220105", "955220104"):
        return 4
    if i.startswith("yangju-") or i == "659651672":
        return 5
    if i == "toll-office":
        return 6
    if i in ("659270465", "659270488", "659270489", "659461994", "661085825"):
        return 8
    if b.get("estate") in ("honors", "royal"):
        return 11
    if b.get("estate") in ("eg", "ubora"):
        return 12
    use = b["use"]
    if use in ("school", "kindergarten", "church") or "도서관" in b["name"]:
        return 10
    if use in ("apartments", "house"):
        return 13
    if use in ("industrial", "warehouse") and x > 240 and -150 < z < 360:
        return 7
    if x < -345 and -560 < z < 500:
        return 9
    if b["name"] or use in ("commercial", "public", "parking"):
        return 14
    return 15


def previous(dest):
    notes = {}
    if dest.exists():
        for line in dest.read_text().splitlines():
            m = re.match(r"- \[([ x])\] `([\w-]+)` .+? · 검수 (.*)$", line)
            if m:
                notes[m[2]] = (m[1], m[3])
    return notes


def streets():
    d = District()
    dest = Path("docs/review/street-sites.md")
    notes = previous(dest)
    sites = defaultdict(list)

    def add(key, idx, name, point):
        x, z = map(round, point)
        checked, note = notes.get(idx, (" ", "대기"))
        line = f"- [{checked}] `{idx}` {name} · ({x}, {z}) · 검수 {note}"
        sites[key].append((x * x + z * z, line))

    for k, tag, value, title in [
        ("T01", "highway", "traffic_signals", "신호등"),
        ("T01", "highway", "crossing", "횡단보도"),
        ("T04", "highway", "bus_stop", "버스 승강장"),
        ("S02", "power", "pole", "배전주"),
        ("S03", "emergency", "fire_hydrant", "소화전"),
        ("V03", "natural", "tree", "지도 수목"),
    ]:
        for i, t in d.tags.items():
            if t.get(tag) == value and max(map(abs, d.nodes[i])) < 1000:
                add(f"{k} {title}", f"n{i}", t.get("name") or title, d.nodes[i])
    for k, tag, value, title in [
        ("S04", "leisure", "playground", "놀이터"),
        ("S05", "leisure", "fitness_station", "야외 운동 공간"),
        ("S06", "amenity", "parking", "주차장"),
        ("V01", "leisure", "park", "공원"),
        ("V02", "landuse", "forest", "수림"),
        ("V02", "natural", "wood", "수림"),
    ]:
        for w in d.ways.values():
            if w.tags.get(tag) != value or not REGION.intersects(w.shape):
                continue
            p = w.shape.intersection(REGION).centroid
            add(f"{k} {title}", f"w{w.id}", w.tags.get("name") or title, (p.x, p.y))
    output = [
        "# 교통·소품·녹지의 지도 지점",
        "",
        "[20종 검수 목록과 근거](../street-review.md) · [고정된 지도 버전](../../data/snapshot/sources.json) · © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)",
        "",
        "`n`은 점, `w`는 도형의 원본 ID다. [지도 원점](../02-geodata.md)에서 동쪽 X, 남쪽 Z로 잰 m 단위 좌표다. 경계를 넘는 구역은 상세 범위에 들어온 부분의 중심을 쓴다. 원본 태그가 있는 지점만 집계한다. 공원과 그 안의 놀이터가 별도 지물이거나 양방향 정류장 이름이 같은 경우 각 지점을 따로 둔다.",
        "",
        "체크 표시와 `검수` 뒤 메모는 `uv run python -m pipeline.review`로 갱신할 때 유지한다. 사진만으로 확인한 시설과 절차적으로 생성한 시설은 본문에 기록한다.",
        "",
    ]
    allids = set()
    for name in sorted(sites):
        output.extend([f"## {name} · {len(sites[name])}개", ""])
        for _, s in sorted(sites[name]):
            identifier = s.split("`")[1]
            assert identifier not in allids, identifier
            allids.add(identifier)
            output.append(s)
        output.append("")
    dest.write_text("\n".join(output))


def write():
    dest = Path("docs/review/inventory.md")
    main = Path("docs/building-review.md").read_text()
    titles = dict(re.findall(r"- \[[ x]\] \*\*(\d+) (.+?)\*\*", main))
    notes = previous(dest)
    groups = defaultdict(list)
    ids = set()
    facts = json.loads(DATA.read_text())
    matched = {i: row for i, row, _ in schedules() if "register" in row}
    buildings = json.loads(
        gzip.decompress(Path("public/scene/city.json.gz").read_bytes())
    )["buildings"]
    for b in buildings:
        i = b["id"]
        assert i not in ids
        ids.add(i)
        p = Polygon(b["rings"][0]).centroid
        x, z = round(p.x), round(p.y)
        checked, note = notes.get(i, (" ", "대기"))
        key = f"{group(b, x, z):02}"
        title = b["name"] or b.get("estate", "") or "이름 미기록"
        record = ""
        if i in matched:
            ref = matched[i]
            fact = facts[ref["register"]]
            level = fact["levels"]
            value = f" {fact['height']:g} m" if fact["height"] else ""
            origin = "공동 표제부" if ref.get("shared") else "표제부"
            record = f" · {origin} {level}층{value}"
        line = f"- [{checked}] `{i}` {title} · {TYPES[b['use']]} · ({x}, {z}){record} · 검수 {note}"
        groups[key].append((x * x + z * z, line))
    done = sum(1 for i, (state, _) in notes.items() if state == "x" and i in ids)
    output = [
        "# 상세 구역 건물 대장",
        "",
        f"[사진 대조 목록과 출처](../building-review.md) · {done} / {len(ids)}개 처리",
        "",
        "좌표는 [지도 원점](../02-geodata.md)에서 동쪽 X, 남쪽 Z로 잰 평면 중심이며 단위는 m다. 이름과 유형은 원자료와 분류 단계의 값이다. 현장 확인 내용은 각 행의 검수란을 우선한다. 별도 3D 모델인 타워 축, 역과 요금소는 해당 묶음의 본문에서 관리한다.",
        "",
        "[표제부](../../data/README.md#건축물대장) 수치는 해당 동의 지상 층수와 등록 높이다. 공동 표제부로 표시한 지붕은 한 동의 일부로 추정한 것으로 실제 모델의 층수나 처마 높이가 다를 수 있다.",
        "",
        "체크 상자와 `검수` 뒤의 메모는 `uv run python -m pipeline.review`로 대장을 갱신해도 건물 ID별로 유지된다.",
        "",
    ]
    for key in sorted(groups):
        output.extend([f"## {key} {titles[key]} · {len(groups[key])}개", ""])
        output.extend([s for _, s in sorted(groups[key])])
        output.append("")
    dest.write_text("\n".join(output))


def bus_stops():
    city = json.loads(gzip.decompress(Path("public/scene/city.json.gz").read_bytes()))
    rows = []
    nodes = {code: node for node, code in DESIGN["osm"].items()}
    for road in city["roads"]:
        if not road.get("platforms"):
            continue
        axis = road_line(road)
        for entry in road["platforms"]:
            code = entry["id"]
            p, _, right = frame(axis, entry["sM"])
            x, z = p + right * entry["side"] * entry["offset"]
            east, south = BIS["stops"][str(code)]["xz"]
            shift = ((x - east) ** 2 + (z - south) ** 2) ** 0.5
            osm = (
                f"[{nodes[code]}](https://www.openstreetmap.org/node/{nodes[code]})"
                if code in nodes
                else "—"
            )
            model = "지주" if entry["post"] else "쉼터"
            if entry["bay"]:
                model += "·포켓"
            lines = ", ".join(entry["lines"])
            rows.append(
                (
                    code,
                    f"| {code} | {entry['name']} | {road['name']} | {model} | {x:.1f}, {z:.1f} | {shift:.1f} | {osm} | {lines} |",
                )
            )
    out = [
        "# 양방향 버스 정류장 대장",
        "",
        f"[T04 검수](../street-review.md#t04-버스-정류장) · {len(rows)}곳. [양산시 자료](../../data/README.md#버스-정류장) 중 상세 구역의 실제 승하차 지점을 방향별로 구분했다. 위치는 [모델 좌표](../02-geodata.md)의 승강장 중심이고 이동량은 원자료 좌표에서의 거리다. 단위는 m이다.",
        "",
        "쉼터와 지주 형태, 정차 공간과 의자 수는 추정이다. 시 자료 두 종에서 일치한 노선을 적었다. 일부 노선은 자료에서 누락될 수 있으며 모형에서 운행하는 노선은 [교통 문서](../05-mobility.md)에 별도로 기록한다.",
        "",
        "| 번호 | 정류장명 | 도로 | 모델 | X, Z | 이동량 | OSM 노드 | 확인 노선 |",
        "|---:|---|---|---|---|---:|---|---|",
        *[line for _, line in sorted(rows)],
        "",
    ]
    Path("docs/review/bus-stops.md").write_text("\n".join(out))


if __name__ == "__main__":
    write()
    streets()
    bus_stops()
