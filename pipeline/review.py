"""Rebuild the photo-review checklist while preserving notes against stable IDs."""

import gzip
import json
import re
from collections import defaultdict
from pathlib import Path

from shapely.geometry import Polygon

TYPES = {
    "apartments": "공동주택",
    "house": "주택",
    "school": "학교",
    "kindergarten": "유아시설",
    "commercial": "상업",
    "industrial": "공장",
    "plant": "자원회수",
    "church": "교회",
    "public": "공공",
    "sports_centre": "체육",
    "parking": "주차",
    "warehouse": "창고",
}


def group(b, x, z):
    i = b["id"]
    if i == "471840293":
        return 1
    if i in ("471335245", "659270498"):
        return 2
    if i in ("heating-extension", "1448089985") or i in {
        str(j) for j in range(659270439, 659270444)
    }:
        return 3
    if i in ("955220105", "955220104"):
        return 4
    if i.startswith("yangju-") or i == "659651672":
        return 5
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


def write():
    dest = Path("docs/review/inventory.md")
    main = Path("docs/building-review.md").read_text()
    titles = dict(re.findall(r"- \[[ x]\] \*\*(\d+) (.+?)\*\*", main))
    notes = {}
    if dest.exists():
        for line in dest.read_text().splitlines():
            m = re.match(r"- \[([ x])\] `([\w-]+)` .+? · 검수 (.*)$", line)
            if m:
                notes[m[2]] = (m[1], m[3])
    groups = defaultdict(list)
    ids = set()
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
        line = f"- [{checked}] `{i}` {title} · {TYPES[b['use']]} · ({x}, {z}) · 검수 {note}"
        groups[key].append((x * x + z * z, line))
    done = sum(1 for i, (state, _) in notes.items() if state == "x" and i in ids)
    output = [
        "# 상세 구역 건물 대장",
        "",
        f"[사진 대조 목록과 출처](../building-review.md) · {done} / {len(ids)}개 처리",
        "",
        "좌표는 타워 중심에서 동쪽 X, 남쪽 Z로 잰 평면 중심이며 단위는 m다. 이름과 유형은 원자료와 분류 단계의 값이다. 현장 확인 내용은 각 행의 검수란을 우선한다. 별도 3D 모델인 타워 축, 역과 요금소는 해당 묶음의 본문에서 관리한다.",
        "",
        "체크 상자와 `검수` 뒤의 메모는 `uv run python -m pipeline.review`로 대장을 갱신해도 건물 ID별로 유지된다.",
        "",
    ]
    for key in sorted(groups):
        output.extend([f"## {key} {titles[key]} · {len(groups[key])}개", ""])
        output.extend([s for _, s in sorted(groups[key])])
        output.append("")
    dest.write_text("\n".join(output))


if __name__ == "__main__":
    write()
