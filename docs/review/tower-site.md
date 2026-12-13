# 양산타워 지상 중심과 다방천 쪽 주차장

[좌표 기준](../02-geodata.md) · [근거 수치](../verification/m4-tower-site.json) · [건물 목록](../building-review.md) · [거리 목록](../street-review.md)

**장면의 원점은 그대로 둔다.** 탑의 지상 중심만 동쪽 18.2 m, 남쪽 6.95 m로 보정했다. 정문에서 나오는 방향은 격자북 기준 약 52.32°다. 통로에서 남서쪽을 바라보면 다방천과 긴 주차열은 오른쪽, 짧은 주차열과 경사로, 하트는 왼쪽이다.

| 대조 장면 | 앞선 구현 | 보정 후 |
| --- | --- | --- |
| 북쪽이 위인 평면 | [한 줄 주차](../verification/m4site-before-parking-plan.webp) | [두 줄과 진입부](../verification/m4site-parking-plan.webp) |
| 주차장 남서쪽 | [정면에 놓인 계단](../verification/m4site-before-parking-aisle.webp) | [왼쪽 계단과 둑 쪽 숲](../verification/m4site-parking-aisle.webp) |
| 남동쪽 낮은 시점 | [막혀 있던 틈](../verification/m4site-before-winter-portal.webp) | [겨울 낮](../verification/m4site-winter-portal.webp) · [해 질 무렵](../verification/m4site-winter-warm.webp) |
| 북서쪽 낮은 시점 | [나뭇잎에 가린 전망대](../verification/m4site-before-night-rim.webp) | [처마 안쪽과 전망대 등](../verification/m4site-night-rim.webp) |

## 탑의 기초를 추정한 방법

[OSM 원형 윤곽](https://www.openstreetmap.org/way/659270446)과 [북서쪽 주차열](https://www.openstreetmap.org/way/471335247)을 그대로 그리면 정문과 통로가 거의 정렬된다. 사용자 제공 사진에서는 정문이 통로 옆에 있다. 높은 탑이 항공사진에서 기우는 현상을 고려해 먼저 탑만 따로 추정했다.

1. [Esri World Imagery Wayback](https://livingatlas.arcgis.com/wayback/)에 수록된 영상 8판에서 소각동 옥상과 원통이 만나는 곳의 중심 R, 전망대 중심 D를 각각 읽었다. 배포 번호와 기준 타일 19/450049/207087에 대한 상대 픽셀은 [계산 코드](../../pipeline/tower_fit.py)에 있다. 배포 시점과 촬영일은 다르며 일부 판은 같은 촬영분일 수 있다. 원영상은 저장소에 포함하지 않았다.
2. 각 중심을 EPSG:3857에서 5187로 변환한 뒤, 가까운 구역에서 영상의 기울기가 높이에 대략 비례한다고 가정했다. 지상 중심은 `R + (R − D) × 33 / (122 − 33)`이다. 옥상 33 m와 전망대 중심 122 m는 모형 기준 높이다.
3. 8개 결과의 좌표별 중앙값은 (18.193, 6.950) m, 이 점과 각 추정점 사이 거리의 중앙값은 1.27 m다. 높이를 각각 31·35 m와 119·125 m로 바꾼 네 조합에서 중앙값은 최대 1.56 m 이동했다. 판독 오차, 정사 보정과 원본 위치 오차가 남는다. 측량 정확도나 신뢰구간을 뜻하지 않는다.
4. 이 중심에서 정문 방향으로 20.64 m, 방문자 왼쪽으로 0.26 m 옮긴 하트 위치를 따로 대조했다. 하트가 보인 7판의 중앙값과 평면상 0.22 m 차이다. 같은 영상에 의한 일관성 점검이다. 촬영 시점이 달라도 현재 자료만으로 절대 위치를 확정할 수 없다.

## 좌표와 현장에서 보이는 것

[기준값](../../data/overrides/tower.json)을 Python과 TypeScript가 함께 읽는다. `u`는 밖에서 문을 바라보는 사람의 오른쪽, `v`는 정문에서 밖으로 나가는 방향이다. 둘 다 원통 축에서 미터로 센다. 기존 도로와 하천, 도시철도와 동네 전체의 좌표는 유지했다.

| 대상 | X, Z (m) | 적용 근거 |
| --- | --- | --- |
| 원통 축 | 18.20, 6.95 | 약 35.32642° N, 129.02440° E. 전망 카메라, 회전 중심, 충돌체와 등기구도 이동 |
| 하트 | 34.695, −5.460 | 사진 속 계단과 유리문 중심을 기준으로 배치 |
| 통로 중점 | 36.771, −26.723 | 사용자가 짚은 35.32673° N, 129.02461° E와 약 1 m 차이 |
| 북서쪽 주차열 | u = 20.90 | 15면 중심 모두 OSM 윤곽 안에 들어감 |
| 남동쪽 주차열 | u = 9.70 | 6면 중 정문 쪽 1면을 파란색 넓은 칸으로 표현 |

- 양쪽 사이의 통로는 폭 6 m, 일반 칸 폭 2.5 m, 넓은 칸 3.65 m로 설정했다. 양산시 [관광 안내](https://yangsan.go.kr/tour/spot/view.do?idx=204&mid=0201020000)와 사용자 제공 사진을 함께 참고했다. 수량, 넓은 칸의 정확한 용도와 치수, 주차 차량 조합, 나무별 위치, 안내 기둥과 경사로 상부의 연결 방식은 추정이다. [주차 구획](../verification/m4site-parking-kerb.webp) · [강변로 쪽 표지](../verification/m4site-parking-board.webp)
- [정면](../verification/m4site-court-day.webp)에서는 하트, 자전거 거치대와 계단을, [측면](../verification/m4site-oblique.webp)에서는 하부 원통 옆으로 꺾여 들어가는 곡면과 얇은 문틀을 확인한다. 겨울에 가까이 다가가면 가지가 갈라지는 입체 나무를 인스턴싱한다. 전망대 아래는 가까운 쪽에 등 다섯 개가 보이는 사진을 기준으로 원주에 10개를 추정 배치했다.
- **탐색 → 타워 주차장**에서 [통로](../verification/m4site-parking-walk-390.webp)를 따라 걷다가 왼쪽으로 돌면 광장과 경사로에 닿는다. [경사로 위](../verification/m4site-ramp-1440.webp)에서 왼쪽으로 돌면 외부 유리문 앞이다. 계단을 통해 다시 광장으로 내려갈 수 있다. 실내 이동과 주차장 차량의 출차는 구현 범위에 포함되지 않았다.

## 재검사

`uv run python -m pipeline.tower_fit`으로 수치 보고서를 쓴다. 기준값을 바꾸면 `npm run scene`과 `npm run test:geo`를 실행한다. 개발 서버를 켜고 다음을 실행한다.

```sh
REPORT=docs/verification/m4-parking.json node tests/parking.mjs
REPORT=docs/verification/m4-landmark.json node tests/landmark.mjs
node tests/footpaths.mjs
node tests/facility.mjs parking-plan parking-aisle parking-board parking-kerb
HOUR=13 SEASON=3 node tests/facility.mjs winter-portal
HOUR=17.22 SEASON=3 node tests/facility.mjs winter-warm
HOUR=21 SEASON=1 node tests/facility.mjs night-rim
```

[네 화면 크기의 보행 결과](../verification/m4-parking.json) · [하부 개구부와 차양의 광선 검사](../verification/m4-landmark.json). 보행선과 카메라가 지나갈 면을 별도로 검사한다. 카메라 위치와 초점거리는 사진 구도에 맞춘 추정치다.
