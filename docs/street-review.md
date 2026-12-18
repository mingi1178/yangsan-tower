# 교통 시설물·거리 소품·녹지·이동수단 20종 검수 목록

[건물 사진 대조](building-review.md) · [시설별 지도 대장](review/street-sites.md) · [제작 기록](progress.md)

양산타워 중심 2 × 2 km를 기준으로 한다. **구현**은 화면에서 그리는 상태, **사진 대조**는 실제 형상이나 배치를 확인한 범위다. 체크 상자는 해당 행의 검수까지 끝난 경우에만 채운다. 사진이 없는 곳에 예시 모델을 쓰면 그 범위를 명시한다.

## 1. 교통 시설물

- [ ] **T01 신호등** — [차로 연동](../src/world/streetkit.ts)과 [신호 제어](../src/sim/traffic.ts). [양주로 3곳](building-review.md#14라-양주로-상가와-보호구역)을 포함해 [신호 제어 지점 18곳](#6차--양산시청역)에서 정지선 53개와 차량 신호기 75조를 연동했다. [금오13길](building-review.md#14가-금오13길-상가와-통학로)에서 양방향 3곳을 추가했다. [청운로](building-review.md#09-역세권-공공상업-시설)에서는 정지선 하나에 신호기 두 조를 쓴다. 실제 지도 노드 2개와 시뮬레이션 교차로를 구분해 확인한다. 좌·우회전 중간에 기둥이 차량을 관통하지 않는지, 진행 방향에서 신호가 읽히는지 본다.
- [ ] **T02 가로등** — [거리 조명](../src/world/night.ts)과 교량·산책로 조명. 도로 및 공원, 요금소의 광원 좌표는 첫 집계에서 931개였다. 금오13길을 추가한 뒤 다시 집계한다. 하천 쪽은 낮은 등, 간선도로는 긴 팔 형태다. 야경 사진과 다리 양끝, 교량 하부의 빛 번짐, 야간 저사양 화면을 확인한다.
- [ ] **T03 도로 표지판** — [방향 표지](../src/world/guideBoardData.ts) 6곳과 [요금소](../src/world/toll.ts) 차로 표시. 방향 표지 열 곳은 교통 시뮬레이션 첫 단계에서 사진 없이 넣은 것이라 2026-12-18에 로드뷰와 하나씩 대조했다([대조 결과](#t03-방향-표지)). 실제에 없는 네 곳은 지웠고, 남은 여섯 곳은 같은 날 실제 판의 자리, 구조, 크기와 사진에서 읽은 글자로 다시 만들었다. 읽지 못한 글자는 비워 두었다. 남양산IC 접근 사진에서 보이는 글자와 노면 유도선부터 확인한다. 도로명과 이동 방향, 가림 및 좌우 반전을 차량 시점에서 본다. 실제 길찾기 정보로 사용하지 않는다.
- [x] **T04 버스 정류장** · [시 정류장 51곳](review/bus-stops.md)과 [기존 지도 16곳](review/street-sites.md#t04-버스-승강장--16개)을 대조했다. [현장 자료와 브라우저 검수](#t04-버스-정류장)에 위치 보정, 쉼터와 지주 선택, 지상 조명, 버스 승하차 공간을 기록했다.
- [ ] **T05 가드레일** — [교량 가장자리와 난간](../src/world/transport.ts), [방음벽](../src/world/screens.ts)을 구분한다. 요금소 진입부와 램프의 금속 빔, 지주와 반사판, 시작·끝 처리, 교량 이음부 및 간섭을 차량·지상 시점에서 본다.

## 2. 거리 소품

- [ ] **S01 벤치** — [양산천](../src/world/streetkit.ts), [타워 정문](../src/world/grounds.ts), [공원](../src/world/parkSeats.ts), [주민편익시설](../src/world/residentCourt.ts)에 목재 좌판이 있다. 정문 우측과 주민편익시설 좌측 현장 사진을 기준으로 높이와 방향, 보행 여유 폭을 확인한다.
- [ ] **S02 전봇대** — [송전철탑](../src/world/overhead.ts) 8지점과 [철도 전차선](../src/world/railway.ts)은 별도 모델이다. [양산대로 690 앞](building-review.md#14사-양산대로와-옥곡8길)의 거리 사진에 보이는 배전주를 기준으로 [6지점과 처진 케이블](../src/world/distribution.ts)을 연결했다. 다른 거리도 지상 전선이 보이는 구간을 구별한다. 전선 늘어짐, 절연체와 건물·나무 간섭을 점검한다.
- [x] **S03 소화전** — 고정 지도에 개별 위치가 없어 [금오13길 54 앞 사진](https://bizno.net/article/7763801093)의 붉은 지상식 1곳을 대조했다. [거리 화면](verification/m4-geu-hydrant.webp)에서도 배전함의 남동쪽, 붉은 연석과 유도선 사이에 뒀다. 사진 추정 배치이며 관내 전수 자료로 쓸 수 없다.
- [x] **S04 공원 놀이기구** — [석산강변 놀이대](../src/world/riverPlay.ts)에 미끄럼틀, 연결 데크와 그네가 있다. [지도상 놀이터 5곳](review/street-sites.md#s04-놀이터--5개)을 항공영상과 비교했다. 검수 중 운동장 선을 제거했다. [그네](verification/m4-yj-play1.webp), [오르기 그물](verification/m4-yj-play2.webp), [두 번째 그네](verification/m4-yj-play3.webp), [그늘막과 벤치가 있는 원형 포장](verification/m4-yj-play4.webp), [두 번째 원형 놀이터](verification/m4-yj-play5.webp)를 각각 확인했다. 두 원은 항공영상에 나타난 모양이고, 다섯 곳 모두 기구의 종류·색상과 벤치는 추정이다.
- [x] **S05 공원 운동기구** — [12곳 98대](#s05-야외-운동기구)를 거리뷰와 항공사진에서 찾은 자리와 방향대로 놓았다. 종류는 70대를 사진에서 확인했고 28대는 추정이다. [2021년 시설 현황](https://www.data.go.kr/data/15085736/fileData.do)에 있는 16곳 가운데 4곳은 기구가 보이지 않아 비워 뒀다. 기둥 하나의 양면에 기능이 달린 복합형은 한 대로 센다. [남부공원](building-review.md#13차-강변로와-남부공원)의 둔치 운동장은 따로 구분한다.
- [ ] **S06 주차장 구획선** — [지도 및 사진 기반 구획](../pipeline/build.py)과 [주차 차량](../src/world/parked.ts). 경사, 통로, 진출입구, 차로 겹침을 검사한다. 주민편익시설 양쪽, 역세권과 타워를 우선하고 주차면 수는 현장 실측값과 구분한다.

## 3. 녹지와 식생

- [x] **V01 공원** — [공원 경계 20개](review/street-sites.md#v01-공원--20개)를 항공사진과 대조했다. 같은 공원에서 경계가 여러 개로 나뉜 곳을 포함한다. [공원별 자료](../data/overrides/public-parks.json)에 포장과 산책로, 체육·휴게 공간의 위치를 기록했다. 개별 기구의 모델과 작은 지붕의 단면은 추정이다.
- [ ] **V02 숲** — [수목](../src/world/trees.ts)과 [원경](../src/world/horizon.ts). 침엽·활엽, 계절 색과 낙엽 표현이 있다. 인스턴싱과 거리별 단계 전환, 산자락에서 나무가 한 줄로 끊기는 현상과 모바일 비용을 확인한다.
- [ ] **V03 가로수** — [도로변 식재](../pipeline/landscape.py). 지도에 수목 점 134개가 있다. 금오13길 앞 9그루는 [사진을 참고한 간격](../data/overrides/geumo-road.json)으로 만들어 보도 보호판 중심과 9 cm 안에서 맞는지 검사한다. 지도 점과 절차적 식재의 중복, 정류장·표지·간판을 가리는 수관, 교량 위 식재와 뿌리 들뜸을 검사한다. 수목과 같은 인스턴싱을 사용한다.
- [ ] **V04 잔디밭** — [근접 풀잎](../src/world/meadow.ts)과 [하안](../src/world/shore.ts). 식생 지수와 지면 마스크를 이용한다. 근접 풀잎을 인스턴싱하며 원경은 지면 색으로 표현한다. 붉은 자전거도로·보도·광장을 침범하지 않는지 본다.
- [ ] **V05 화단** — [입구 관목](../src/world/grounds.ts)과 [주민편익시설](../src/world/residentCourt.ts)의 화단. 현장 사진과 비교해 경계석, 흙, 수관 높이 및 꽃의 군집을 맞춘다. 작은 고정 화단은 한 번에 묶고 반복 식재는 인스턴싱으로 배치해 성능을 비교한다.

## 4. 이동수단

승용차와 SUV는 한 항목에서 차체 두 종류를 따로 본다. 주차 차량과 움직이는 차량, 정류장과 버스, 역사와 전동차는 서로 다른 모델이다. 아래 치수와 노선 표기는 디오라마 설정이다. 도로 경로 86개와 2호선 복선, [양산선 시운전](#양산선-시운전)의 모의 운행 범위는 [05 교통 설계](05-mobility.md)에 설명한다.

- [ ] **M01 승용차·SUV** — [차체](../src/world/vehicles.ts)와 [주차 차량](../src/world/parked.ts). 세단 4.58 × 1.83 × 1.46 m와 SUV 4.76 × 1.92 × 1.77 m의 차고 차이, 앞뒤 유리, 휠, 범퍼 및 전조·제동등을 각각 확인한다. 남양산IC 합류와 강변로 정지선, 주차면 안에서의 접지를 본다. 차체 모양은 [M01 승용차·SUV 기록](#m01-승용차suv)에서 고쳤고 그림과 검사로 확인했다. 남양산IC 합류, 강변로 정지선과 주차면 접지는 아직 보지 않아 항목을 열어 둔다.
- [ ] **M02 화물차** — [운전실과 적재함](../src/world/vehicles.ts). 6.54 × 2.19 × 3.05 m 차량의 운전실·적재함 경계, 뒷문과 경첩, 후사경 및 차축을 확인한다. 곡선에서 바퀴와 차체 모서리의 궤적, 요금소 폭과 고가 아래 여유 높이를 검증한다.
- [x] **M03 시내버스** · [시내버스 외관](../src/world/busBody.ts), [운행과 승객](../src/sim/bus.ts), [주간·야간과 추적 검사](#m03-시내버스). [시 자료의 51곳](#6차--양산시청역)의 승하차를 확인했다.
- [x] **M04 도시철도 · 부산 2호선** — [전동차](../src/world/train.ts), [운행](../src/sim/train.ts), [남양산역](../src/world/railway.ts). 6량, 칸당 중심 간격 17.5 m다. 전두부와 후미, 띠 색, 행선 표시, 출입문과 대차, 연결부와 지붕 설비를 비교한다. 곡선 선로, 역 진입·정차·재출발, 승강장 간격과 야간 조명, 편성이 밖으로 나갈 때의 추적 해제를 확인한다.

### 이동수단 검수 방법

| 대상 | 지상에서 확인 | 이동 중 확인 | 검증 코드 |
| --- | --- | --- | --- |
| 승용차·SUV | 주차장과 교차로 | 정지선·합류·제동등 | [추적](../tests/chase.mjs) · [클릭](../tests/picking.mjs) |
| 화물차 | 뒷문·차축·최저 지상고 | 램프·영업소 차로 | [통과](../tests/toll.mjs) · [추적](../tests/chase.mjs) |
| 시내버스 | 정류장·문 방향·행선판 | 교차로 곡선·지붕 가림 | [차량 시점](../tests/road.mjs) · [추적](../tests/chase.mjs) |
| 도시철도 | 승강장·고가 하부 | 여섯 칸 연결·정차·종점 이탈 | [시야](../tests/rail-visibility.mjs) · [전환](../tests/entry.mjs) |

모든 차종은 낮과 밤, 클릭과 터치, 추적 중 회전·확대·해제를 점검한다. 자전거와 보행자는 [자전거 주행](../tests/cycling.mjs)과 [보행 추적](../tests/stroll.mjs)에서 별도로 검증한다.

## 완료 기준

1. 지도와 사진에서 확인한 위치, 사진으로 추정한 형태, 반복 배치한 예시를 구분한다. 근거의 링크나 제공 사진의 식별 설명을 남긴다.
2. 눈높이와 위에서 찍은 화면을 비교한다. 조명은 야간, 식생은 계절 전환을 함께 본다. 전경에서만 알아볼 수 있는 부품은 가까이에서도 검수한다.
3. 보행·자전거·차량·도시철도 시점 가림과 갑작스러운 전환, 땅에 묻히거나 뜨는 부품을 검사한다.
4. 데스크톱과 모바일의 그리기 호출, 삼각형 수, 프레임 시간과 반복 전환 후 메모리를 측정한다. [전달·성능 기준](06-delivery.md)을 따른다.

## 작업 기록

첫 집계는 주민편익시설 작업 중의 상태다. 교통 시뮬레이션의 2개 신호 교차로와 지도에 태그된 신호 노드, 렌더링 광원과 실제 가로등, 생성한 주차면과 실측 면수는 각각 다른 집계다. 개별 시설의 좌표와 범위는 [지도 대장](review/street-sites.md)에 유지한다.

- **S06 · 양산타워 주차장** [항공영상과 정문 사진](review/tower-site.md)을 대조해 15면과 6면, 안내 기둥, 주차 차량과 경사로를 추가 검수했다. 수량은 추정이다. 주차장 전체 후보는 [지도 대장](review/street-sites.md)에서 따로 체크한다.

### M01 승용차·SUV

"자동차 모양이 이상하다"는 지적에 따라 세단과 SUV의 형태를 다시 짰다. 차 크기와 `src/sim`은 그대로다. 고치기 전의 문제는 세 가지였다. 세단 뒷유리가 꼬리 끝까지 이어져 해치백처럼 보였고, 앞뒤 기둥·램프·그릴·안테나가 차체 밖으로 최대 19 cm 떠 있는 막대와 판이었고(문 손잡이는 약 5 cm), 화물차 앞유리가 운전실 상자에 가려 멀리서 깜박였다. 이어서 거울이 차체색 상자 하나여서 눈에 띄었고, 수평 170 m(주차 차 166 m)에서 모형이 바뀔 때 먼 모형의 방향지시등·보조 제동등·바퀴가 가까운 모형과 달랐다. 이 둘도 고쳤다.

- 세단은 아반떼 CN7·K5, SUV는 쏘렌토 MQ4의 제원 페이지([아반떼 CN7](https://cararac.com/spec/hyundai/elantra/elantra-vii-cn7/), [K5](https://www.kia.com/sd/en/showroom/k5/specification.html), [쏘렌토](https://www.kia.com/lb/showroom/sorento/specification.html))의 비율을 참고했다. 사진은 저장소에 넣지 않았다. 세부 치수는 추정이다.
- 세단 [뒤 3/4](verification/m4-car-sedan-after.webp)에서 뒷유리 아래를 꼬리에서 0.77 m 앞으로 당겨 트렁크 덱을 만들고 지붕 끝 상자를 없앴다. 이전은 [같은 시점](verification/m4-car-sedan-before.webp)이다. 앞 유리는 33°·30°로 눕고 SUV는 41°·34°다. 밤 발광 점은 램프 면에 맞춰 차체 쪽으로 옮겼다. 이전 그림은 거울을 고치기 전에 찍었다. 새 그림은 같은 카메라 간격으로 다시 찍어 거울이 새 모양이지만 장면 속 차는 다른 한 대다.
- A·C(SUV는 D) 기둥은 유리 껍질의 일부를 차체색으로 칠해 만들었고 B(SUV는 C도) 기둥은 유리 위에 얹은 검은 띠다. 램프(앞 전조등, 세단 뒤 램프 띠, SUV 세로 후미등)는 둥근 모서리를 따라 차체 면을 칠했고, 그릴·번호판·문 선·벨트 몰딩·타이어 아치는 차체에서 2~9 mm(세단 4~9 mm) 떠 있는 납작한 면이다. 뒷유리 위 데칼(보조 제동등 4.5 mm, 열선 5.3 mm)은 유리가 누워 있어 수직으로는 더 가깝고, 거울 유리 면은 의도한 2 mm다. 묻힌 면은 없다. [SUV](verification/m4-car-suv-after.webp)는 이전 [모습](verification/m4-car-suv-before.webp)보다 앞 유리가 약 10 cm 뒤로 가고 위쪽이 34°로 눕는다. 지붕에는 샤크핀과 낮은 루프레일(SUV)이 있다. 지붕 뒤 가장자리의 스포일러는 없앴다.
- 납작한 면은 깊이 치우침(플래그 + 0.25, 정점 셰이더에서 약 4단계)으로 차체와 겹치는 깜박임을 막는다. 거울·문 손잡이·루프레일·샤크핀 안테나·트렁크 립만 차체에서 떨어진 부품으로 남겼다.
- 거울은 쐐기꼴 하우징(5각형 평면, 고리 3개)이다. 아랫단은 어두운 색, 윗단은 차체 칠이고, 뒷면에는 안쪽으로 기운 거울 유리 면이 2 mm 나와 있다. 짧은 어두운 지지대가 하우징에서 차체 어깨와 앞 측면 유리 안까지 들어가 붙는다(차체까지 0 mm). 끝이 차체 밖으로 나온 길이는 세단 21.4 cm, SUV 21.7 cm로 이전(dev) 31.3 cm보다 짧다. 먼 모형의 거울은 차체색 상자 하나(안쪽 끝이 차체에 묻힘, 지지대 없음)다.
- 먼 모형은 세단·SUV에서 가까운 모형과 같은 뒷유리 발끝과 덱 길이를 쓴다. 방향지시등(호박색 면), 보조 제동등, 거울, SUV 루프레일을 더했고, 바퀴는 검은 판 상자 대신 팔각 기둥에 밝은 옆면을 붙였다. 바퀴는 돌출 검사 예외이며 세단·SUV에서 차체 옆면보다 약 13~14 cm 나온다(근경·원경 모두, 뒤 3/4에서 보인다). 화물차·버스의 먼 바퀴는 그대로다. 다음은 먼 모형에 일부러 남긴 차이다. 트렁크 립과 뚜껑 이음선, 열선, 문 선, 손잡이, 그릴 살, 샤크핀, 타이어 아치와 살 있는 휠, 앞면 안쪽 전조등 면, B(SUV는 C도) 기둥 띠, 크롬 벨트와 연결 띠, 안개등, 반사판, 배기, 배지, 번호판 틀, 트렁크 띠, SUV 와이퍼 등은 가까운 모형에만 있다. 먼 뒷유리가 약간 밝고 그릴이 검은 덩어리로 보이는 차이는 남아 있고 원인은 확인하지 못했다(160 m와 180 m 그림은 카메라 높이각이 달라 칠 반사가 달랐을 수 있다). 먼 모형의 발광 점은 램프 면에서 최대 8.8 cm 떨어진다(150 m 밖에서 1 px 미만이라 예외로 둔다). 수평 170 m(주차 차 166 m)의 [전환 그림](verification/m4-car-sedan-lod.webp)(왼쪽 160 m 가까운 모형, 오른쪽 180 m 먼 모형)은 크기가 작고 나무에 일부 가려, 뒷유리 폭, 램프 줄, 바퀴 위치의 형태만 같다고 볼 수 있다.
- 화물차 앞유리 깜박임은 운전실 상자가 유리 상자 높이에서 끝나게 줄여(높이 1.72 → 1.09 m) 가렸던 부분을 없앴다. 주차 차량 먼 모형도 같은 유리 선, 앞뒤 램프, 방향지시등과 SUV 루프레일로 맞췄다. 바퀴는 아직 납작한 검은 사각형이다.
- 정점 수는 근거리 세단 5,618 → 2,742, SUV 5,682 → 2,616, 먼 모형 세단 854 → 712, SUV 854 → 760, 주차 먼 모형 세단 72 → 80, SUV 72 → 88이다. 화물차·버스 정점 수는 그대로다(화물차 운전실 상자 높이는 바뀌었다).
- 지우거나 합치거나 바꾼 부품은 다음이 전부다(`git diff 5047b01..HEAD -- src/world`). 없앤 것: 지붕 뒤 가장자리 스포일러 상자와 그 위의 정지등 상자(정지등은 뒷유리 위 면으로 옮김), 문 경첩 막대(한쪽 3개), 후미등 리브(한쪽 4개, 1 cm 미만), 승용차 뒤 흰색 가로 막대, 세단·SUV의 앞 크롬 가로 막대 3개, 낮은 앞 크롬 입술(세단은 가운데 크롬 띠 하나로, SUV는 밑 고리 은색 칠로 바꿈), SUV 타이어 아치의 차체색 테두리(세단은 남김). 합친 것: 한쪽 배기 상자 3개를 면 1개로, 뒤 배지 상자와 그 옆 작은 어두운 상자를 하나로, 앞 배지 상자를 하나로, 뒤 아래 범퍼 상자와 옆 하부 몰딩 상자를 아래 고리 칠로. 바꾼 것: 막대 안테나를 샤크핀으로, 승용차 번호판 상자와 먼 모형의 번호판 요홈 상자를 번호판 면으로, 앞 그릴 세로 막대 11개를 가로 살로, 램프 상자·막대를 차체 면 칠로, A·B·C 기둥 막대를 칠한 띠로, 타이어 아치 막대 11개를 면으로, 뒷유리 열선 상자 9개를 면 9개로, SUV 뒷유리 와이퍼 막대를 어두운 면으로, 거울 상자·유리 상자를 쐐기꼴 거울 하나로, 먼 모형의 검은 바퀴 판을 팔각 기둥으로, 앞 크롬 연결 띠 높이(세단 y 0.734 → 0.791, SUV 0.782 → 0.977)와 트렁크 뚜껑 띠 높이(세단 0.914 → 0.848, SUV 1.061 → 0.913). 이 밖에 눈에 보이는 부품은 지우지 않았다.
- 검사: 차체 밖으로 1 cm 넘게 나온 부품이 없는지 헤아리는 검사 스크립트(저장소 밖)에서 거울(21 cm), 바퀴, 샤크핀(6.5 cm), 루프레일(4.2 cm), 트렁크 립(2.2 cm), 손잡이(1.9 cm)만 예외다. 주간·야간 정면·후면·위·측면, 150 m와 195 m 사이 전환, 주차 차량과 혼잡한 거리 장면을 눈으로 비교했다. 코드를 정리한 뒤에는 모든 모형(세단·SUV·화물차·버스, 가까운 것·먼 것, 주차 먼 모형)의 정점 배열과 야간 발광 점 좌표의 해시가 정리 전과 같음을 확인했다. `tsc`, 빌드, `test:sim` 390개, `test:geo` 161개, 브라우저 묶음 40/40을 통과했다.
- 남은 일: 램프와 그릴의 색, 번호판 위치, SUV 지붕 레일의 길이는 추정이다. 화물차 거울 팔은 이번에 건드리지 않았다(M02 화물차 항목). 주차 차량 먼 모형의 바퀴는 검은 사각형이다. 이 항목의 남양산IC 합류, 강변로 정지선, 주차면 접지는 보지 않았다. 그래서 체크하지 않는다.

### M04 도시철도

[부산교통공사](https://www2.humetro.busan.kr/homepage/history/page/subLocation.do?menu_no=1002020204)와 [2호선 27편성 정면 사진](https://commons.wikimedia.org/wiki/File:Busan-subway-2000-27th-unit-20090223.jpg)을 참고했다. [정면](verification/m4-rail-metro-cab.webp)의 비대칭 유리 분할, 둥근 모서리를 돌아 폭이 좁아지는 녹색 띠, 전조등·후미등과 연결기, [측면](verification/m4-rail-metro-side.webp)의 대차·문·지붕 설비를 수정했다. [야간](verification/m4-rail-metro-dark.webp)에는 행선과 창 조명을 분리했다. 차량 번호, 내부 좌석과 배차는 예시다.

- 6량씩 두 편성이 서로 다른 선로를 달린다. 진행 방향 오른쪽 24쌍이 [정차 중 열리고](verification/m4-rail-metro-apart.webp) [출발 전 닫힌다](verification/m4-rail-metro-shut.webp). [반대편 승강장](verification/m4-rail-metro-west.webp)도 같은 정차 시계를 따른다. 정차한 편성의 출입문과 승강장 문만 함께 움직인다.
- 마우스와 터치로 [장산행](verification/m4-rail-pick-m-rail-b.webp)과 양산행을 번갈아 추적했다. 선택한 운행이 끝나면 편성을 바꾸지 않고 복귀한다. 교행할 때 회전 범위를 부드럽게 줄이고 기본 좌우 간격을 1.22 m로 남긴다. 얕은 시점과 전차선 사이의 여유를 확인하는 시험은 [양방향 시야 검사](../tests/rail-visibility.mjs)에 있다.

### V01 공원

- **남부유수지체육공원** [체육센터와 인라인장](building-review.md#05-양주문화체육센터와-남부유수지체육공원) 주변의 나무, 광장과 외부 조명을 확인했다. [범구길과 경계 녹지](#범구길과-경계-녹지)까지 개별 대조를 마쳤다.

- **S06 · M01 · M02** [동쪽 작업장과 운전학원](building-review.md#07-동쪽-물류자동차-시설)에서 연습차 11칸, 긴 적재함 10칸, 화물차 149칸을 추정 배치했다. 실제 표시된 총 주차면 수는 확인되지 않았다. 구획선은 지면 높이를 따라가며 건물·차로·나무와 실제 차체의 겹침을 검사한다. 좁은 코스 두 곳은 연습에 쓰이는 빈 공간으로 남겼다.

- **S06** [장례식장과 관공서](building-review.md#08-장례식장과-관공서)의 주차장 6곳을 대조했다. 옥상·지상 주차와 경사로, 근로복지공단 보도와 식재 구간, 지사 운동장과 주차장의 단차를 구분했다. 각 칸의 실제 점유 상태는 재현 대상에 포함하지 않는다.

- **S04 · S05 · V01** [음악분수공원](building-review.md#음악분수공원)의 놀이대와 바닥, 그늘막과 거치대, 수조 난간, 조명과 수목을 확인했다. 공원 안의 기구는 따로 지도 ID가 없어 공원 한 곳으로 집계한다.

- **S01 · V03 · V04** [학교 10곳](building-review.md#10-학교와-생활-시설)의 관람석, 철망과 공막이, 차양, 운동장 가장자리 수목을 확인했다. 초·중·고 운동장은 [지도 공원](review/street-sites.md)의 집계에서 제외한다.

- **S06 · M03** [시외버스터미널](building-review.md#15나-양산시외버스터미널) 서쪽 승차 대기 버스 6대와 옥상 승용차 46면을 서로 다른 높이에 배치했다. 승차장 번호, 승용차 점유와 도색은 추정이다. 노선 운행과 구분되는 정차 모형이며 [정문 쪽 보도](verification/m4-term-street.webp)에는 가로수 4그루와 자전거 거치대 3줄을 놓았다.

- **T01 · T04 · S03 · S06 · V03** [삽량로](building-review.md#14마-삽량로-상가) 횡단보도 10곳의 도로 중심 좌표를 정지선과 연결했다. [승강장](verification/m4-sap-visionwalk.webp) 2곳, 비젼플라자 옆 주차장 16면과 [주유소 건너편에서 본 소화전](verification/m4-sap-east.webp)을 대조했다. 양산역1길 동쪽 1곳과 삽량로 9곳에 가로수와 돌림덮개를 추가했다. 이 단계에서 정류장 배치는 검수했고 운행 차량의 정차는 M03에서 따로 확인한다.

## S05 야외 운동기구

처음 올린 배치는 2021년 8월 [시설 현황](https://www.data.go.kr/data/15085736/fileData.do)의 대수와 대표점만 보고 빈터에 줄지어 놓은 것이라 실제와 달랐다. 2026-12-14에 16곳을 모두 다시 조사했다. 카카오·네이버 거리뷰의 여러 지점에서 같은 기구가 보이는 방향을 재어 교차점을 구하고 항공사진의 그림자와 맞췄다. 거리뷰 이미지는 비교에만 쓰고 저장소에 넣지 않았다.

| 장소와 거리뷰 | 2021년 대장 | 놓은 수 | 종류 추정 | 옮긴 거리 | 화면 |
|---|---:|---:|---:|---:|---|
| [x] [월리길 961-9](https://map.kakao.com/link/roadview/35.31920,129.03145) | 6 | 2 | – | 8 m | [현재](verification/m4-gym-wolri.webp) |
| [x] [남양산역 둑길](https://map.kakao.com/link/roadview/35.32356,129.01939) | 8 | 8 | 8 | 204 m | [현재](verification/m4-gym-bank.webp) |
| [x] [다방천 합류부](https://map.kakao.com/link/roadview/35.32710,129.02216) | 17 | 25 | 7 | 178 m | [위에서](verification/m4-gym-creek-top.webp) · [산책로에서](verification/m4-gym-creek.webp) · [밤](verification/m4-night-gym-creek.webp) |
| [x] [새싹어린이공원](https://map.kakao.com/link/roadview/35.33276,129.01365) | 2 | 3 | 1 | 12 m | [현재](verification/m4-gym-sprout.webp) |
| [x] [남양산어린이공원](https://map.kakao.com/link/roadview/35.32446,129.01671) | 3 | 3 | – | 27 m | [현재](verification/m4-gym-namyang.webp) |
| [x] [석산근린공원](https://map.kakao.com/link/roadview/35.32037,129.02559) | 9 | 9 | – | 28 m | [북쪽에서](verification/m4-gym-stone.webp) · [남쪽에서](verification/m4-gym-stone-south.webp) |
| [x] [석산들어린이공원](https://map.kakao.com/link/roadview/35.31852,129.02323) | 9 | 8 | 2 | 36 m | [서쪽](verification/m4-gym-field.webp) · [동쪽](verification/m4-gym-field-east.webp) |
| [x] [석금산어린이공원](https://map.kakao.com/link/roadview/35.31822,129.02793) | 7 | 6 | 1 | 6 m | [현재](verification/m4-gym-geum.webp) |
| [x] [석산강변어린이공원](https://map.kakao.com/link/roadview/35.32373,129.02442) | 8 | 8 | 3 | 20 m | [현재](verification/m4-gym-shore.webp) |
| [x] [삽량근린공원](https://map.kakao.com/link/roadview/35.33185,129.03083) | 9 | 9 | 3 | 46 m | [낮](verification/m4-gym-sap.webp) · [밤](verification/m4-night-gym-sap.webp) |
| [x] [남부어린이공원](https://map.kakao.com/link/roadview/35.33139,129.02633) | 8 | 6 | 2 | 36 m | [현재](verification/m4-gym-nambu.webp) |
| [x] [남부공원 상단](https://map.kakao.com/link/roadview/35.33355,129.02326) | 13 | 11 | 1 | 161 m | [현재](verification/m4-gym-hill.webp) |

- **비워 둔 곳 네 군데**: 석산리 886-5(대장 2대), 음악분수공원 남서쪽(4대), 제29호 완충녹지(14대), 금오누리길 이지더원3차 인근(3대). 거리뷰와 항공사진에서 기구를 찾지 못했다. 철거됐는지, 나무에 가렸는지는 알 수 없다.
- **종류 추정**: 자리는 보이지만 나무나 각도 때문에 무슨 기구인지 읽을 수 없는 28대다. [공원 자료](../data/overrides/public-parks.json)에 `guess`로 표시했다. 남양산역 둑길은 기둥 자리만 확인돼 8대 모두 추정이다.
- **함께 고친 주변**: 다방천 합류부의 육각 정자와 둥근 화단에 심은 나무 19그루, 월리길의 기와 쉼터, 남부·남양산어린이공원의 바닥 모양, 석산들·석금산·석산근린공원의 포장과 길 끝을 항공사진에 맞췄다. 남부어린이공원과 석금산에 있던 작은 농구장은 실제로 없어 지웠다. 다방천 합류부 옆 산책로는 서쪽으로 약 0.5 m 옮겼다.
- **남은 차이**: 석산근린공원의 운동 공간은 실제로 차도보다 1 m 넘게 높지만 지형 자료에는 이 단차가 거의 없다.
- [기구 모델](../src/world/fitness.ts)은 사진에 보이는 색과 형식을 따른다. [자료 검사](../tests/test_public_parks.py)는 곳마다 대수, 건물·도로·나무와의 간격과 바닥 위 위치를, [모형 검사](../tests/fitness.test.ts)는 98대의 접지 높이, 이웃 기구와의 간격과 보행자가 피할 범위를 확인한다.

## T03 방향 표지

초록 방향 표지 열 곳은 교통 시뮬레이션 첫 단계에서 사진 없이 만든 것이다. 사용자가 강변로 북행의 '양산천 ↑'이 실제로 없다고 짚어(2026-12-18) 나머지 아홉 곳도 로드뷰와 대조했다. 판마다 같은 진행 방향으로 판 앞 250 m부터 뒤 100 m까지를 덮는 사진을 보고, 반박 검사로 한 번 더 확인했다. 사용자 허락("없는 안내판은 확인되면 바로 지워줘")에 따라 두 검사가 모두 '없음'인 판은 지웠다. 좌표는 모형 좌표(m), 사진은 이름만 적는다. 실제 판의 자리는 방위와 크기로 잡아 5~15 m 오차가 있다.

| 판 | 길·방향 | 모형 글자 | 사진에서 본 것 | 처리 |
| --- | --- | --- | --- | --- |
| `riverb` s 493, (-180, 96) | 강변로 북행 | 양산천 ↑ | 가로등, 50 km/h 표지, 노란 단속 표지뿐(카카오 2026-01: u14-sign-s26, u14-sign-n) | 지움 |
| `rivera` s 790, (-130, -226) | 강변로 남행 | 양산타워 ↑ | 판 앞 250 m~뒤 90 m에 가로등, 신호 기둥의 작은 도로명판, 50 km/h 표지뿐(카카오 2026-01, 네이버 2026-04: t03-rivera-k26-c, t03-rivera-k26-h, t03-rivera-n25-a) | 지움 |
| `east`, (-120, -310) | 청운로 다리 동행 | 양산시청 ↑ | 판 앞 250 m~뒤 100 m에 가로등과 방음벽뿐, 뒤돌아본 사진에도 판 뒷면이 없다(카카오 2026-01, 네이버 2026-11: t03-east-k26-g, t03-east-k26-j, t03-east-n26-a) | 지움 |
| `exit-w` s 388, (135, -77) | 남양산IC 고리 램프 | 양산 · 물금 ↑ | 램프 양방향에 굽은 길 표지와 가로등 현수막뿐이다. 램프 시작의 '3 나가는곳 Exit' 기둥 표지는 다른 판이다. '물금'은 고속도로 서행 문형 표지에만 있다(카카오 2024-04, 네이버 2025-12: t03-exitw-k24-259-b, t03-exitw-k24-141-a, t03-exitw-n-a) | 지움 |
| `ne1` s 699, (-476, 629) | 고속도로 동행, 강 다리 | 남양산IC ↗ 300 m | 그 자리에는 없다. 약 340 m 동쪽 (-207, 419) 길가에 '3 남양산'과 '(35) 남양산 S.Yangsan ↗ 150m'(카카오 2024-04: t03v-ne1-k24-f250z) | 다시 만듦(아래 표) |
| `sw1` s 322, (948, -484) | 고속도로 서행 | 남양산IC ↗ 300 m | 그 자리에는 없다. 약 170 m 뒤 (805, -392) 문형 표지: 왼쪽 '(서)부산 대구 ↑ 551 물금', 오른쪽 '3 남양산 S.Yangsan (35) ↗ 500m'(카카오 2024-04: t03-sw1-k24-t2b) | 다시 만듦(아래 표) |
| `south1` s 754, (854, -63) | 양산대로 남행 | 남양산IC ↗ | 약 54 m 앞 (869, -113) 외팔 표지: '부산 Busan', '호포역', '(35) ↑', '551 남양산IC S.Yangsan IC ↗ 300m'(네이버 2026-03: t03-south1-n-a35) | 다시 만듦(아래 표) |
| `north1` s 142.5, (528, 592) | 양산대로 북행 | 남양산IC ↗ | 약 60 m 뒤 (545, 533) 외팔 표지: '경주 Gyeongju', '양산시청 ↑', '← 551 남양산IC S.Yangsan IC'(네이버 2026-03: t03-north1-n-k25). 화살표가 왼쪽이다 | 다시 만듦(아래 표) |
| `west-in` s 415, (486, -349) | 청운로 서행 | 양산역 ↗ | 약 30 m 뒤 (456, -350) 외팔 표지. 대부분 파란 판이고 '↑ 물금', '양산역 →', '양산역로 Yangsanyeok-ro →', 작은 판 '양산경찰서', '양산타워'(네이버 2026-03: t03-westin-n-c25) | 다시 만듦(아래 표) |
| `sapa` s 1052, (300, -932) | 삽량로 동행 | 양산역 ↶ | 약 18 m 뒤 (318, -919) 외팔 표지: '← 양산역', '↑ 시청', '삽량초등학교 →', 파란 '< 양산역로 >', 따로 선 '양산타워 →'(네이버 2026-03: t03-sapa-n26-a). 유턴 화살표는 없다 | 다시 만듦(아래 표) |

- 고속도로 두 곳(`ne1`, `sw1`)과 `exit-w`는 길 위에서 찍은 2026년 카카오 사진이 없어 2024년 카카오와 2019·2025년 네이버 사진으로 판정했다.
- 조사에서 읽지 못했던 글자 가운데 `west-in` 위 작은 판의 첫 줄은 t03r-westin-n-a(네이버 2026-03)에서 '미래디자인융합센터'로 읽혀 그렸고, `north1` 원 안의 '35'는 t03r-north1-k-l에서 읽어 그렸다. 아직 읽지 못해 모형에서 비워 둔 것: `north1` 판의 거리와 영어 줄, `sw1`의 '서(W)' 옆 작은 글씨와 551 방패 윗띠 색, `south1` 철도 그림 안쪽, `west-in` 양산타워 판의 ')(' 표시.
- 모형에 없는 실제 판도 보였다: 양산대로 남행 (905, -208)의 교차로 외팔 표지, 양산대로 북행 (525, 806)의 LED 판을 얹은 외팔 표지, 고속도로 동행 (-64, 292)와 서행 (452, -155)의 나가는 길 표지.

### 다시 만든 여섯 판 (2026-12-18)

자리는 사진에서 잡은 실제 점(모형 m)이다. 높이는 그 자리 차도 노면 가운데 가장 높은 곳에서 잰다. 차도 위 판과 팔은 모두 그 위 5 m 이상이다. 글자는 사진에서 읽은 것만 넣었다.

| 판 | 자리와 구조 | 판(폭×높이, 밑~위) | 글자 | 비운 것 | 사진 |
| --- | --- | --- | --- | --- | --- |
| `ne1` | (-206.9, 413.7) 바깥 방음벽 면에 단 판 | 4.3×2.7 m, 5.0~7.7 m, 위 '3 남양산' 판 2.7×0.75 m | (35) 남양산 S.Yangsan ↗ 150m | 없음 | t03r-ne1-k24-b |
| `sw1` | (794.9, -380.9) 분리대 기둥과 오른쪽 바깥 기둥의 문형, 트러스 5.7·6.9 m | 3.4×2.6 m 둘, 5.0~7.6 m, 오른쪽 위 '3 남양산' 판 | 서(W) ↑ 551 (서)부산 대구 W.Busan Daegu 물금 Mulgeum / 남양산 S.Yangsan (35) ↗ 500m | '서(W)' 옆 작은 글씨, 551 방패 윗띠 색 | t03r-sw1-k24-c |
| `south1` | (873.0, -116.2) 연석 1.8 m 밖 외팔 기둥 8.0 m | 4.7×3.2 m, 5.3~8.5 m | 부산 Busan, 호포역 Hopo Stn, ↑ (35), 551 남양산IC S.Yangsan IC ↗, 300m | 철도 그림 안쪽 | t03r-s1-k26-b |
| `north1` | (548.7, 531.5) 연석 1.9 m 밖 외팔 기둥 7.95 m | 4.3×2.55 m, 5.4~7.95 m | 551 남양산IC S.Yangsan IC ←, ↑ (35)와 P턴 고리, 경주 Gyeongju, 양산시청 | 양산시청 옆 영어 줄, 거리 | t03r-north1-k-m |
| `west-in` | (458.8, -350.4) 연석 0.9 m 밖 외팔 기둥 | 3.9×1.35 m, 5.2~6.55 m, 위 작은 판 둘 6.9~7.48 m | ↑ 물금 / 양산역 →, 양산역로 Yangsanyeok-ro >, ↑ 미래디자인융합센터 양산경찰서, 양산타워 | 양산타워 판의 ')(' 표시 | t03r-westin-n-a |
| `sapa` | (320.9, -918.5) 보도 위 외팔 기둥(연석 3.3 m 밖) | 5.6×1.4 m, 5.2~6.6 m, 위 작은 판 7.05~7.61 m | ← 양산역 / ↑ 시청 / 삽량초등학교 →, < 양산역로 Yangsanyeok-ro >, 양산타워 → | 없음 | t03r-sapa-k-b |

- `ne1` 판 밑은 사진에서 4.0 ± 0.5 m로 읽었으나 5 m 규칙으로 올렸다. 위 '3 남양산' 판이 방음벽의 꺾인 윗부분에 닿지 않게 판을 벽에서 0.15 m 대신 약 0.6 m 띄운다(그릴 때 계산). 모형의 방음벽 면은 사진에서 잡은 판 중심에서 1.2 m(실제는 약 2.3 m)라, 판 중심이 잡은 점보다 1.5 m 도로 쪽에 선다.
- `sw1` 오른쪽 기둥은 사진에서 벽 뒤라 보이지 않는다. 서행 차도(1177509853)와 c043(1177509839)이 실은 것의 가장 바깥에서 0.6 m 밖, 바닥판 가장자리 받침 위에 세운 구조 가정이다. 두 기둥의 자리와 높이는 그릴 때 장면 자료(연석면, 바닥판 가장자리, 노면 높이)에서 계산하므로 c043 합류부 고침을 따라 움직인다.
- 글자 칸 셋(`sw1` 'Mulgeum'과 '500m', `south1` '300m')은 읽은 아랫단이 판 테두리에 걸려 테두리 안쪽까지 0.02~0.06 m 줄였다. 판 안의 작은 배치(`west-in` 띠와 작은 판, `sapa` 띠), 화살촉 비율, `west-in`·`sapa` 기둥 끝 높이와 `sapa` 밑동 띠 무늬는 추정이다. `south1` 판 폭은 카카오 사진에서 3.9 m, 네이버·항공사진에서 4.7 m로 달라 4.7 m를 골랐다.
- 모형 그림은 `docs/verification/t03r-*.webp`다(`t03r-<판>` 사진 자리 낮, `t03r-night-<판>` 밤, `t03r-top-<판>` 위, `t03r-before-<판>` 고치기 전).

## T04 버스 정류장

- [양산시 자료](../data/README.md#버스-정류장)를 원본으로 [구역 안 51개 승강장](review/bus-stops.md)을 각각 한 번 배치했다. [지도 16개](review/street-sites.md)는 해당 번호에 연결했다. 도로 중심에서 오른쪽으로 보도를 잡고 정차 지점과 기다리는 곳을 구분했다. 원본 좌표와 승강장 중심 간 이동량 중앙값은 2.46 m다. [터미널](verification/m4-stop-coach.webp)과 [건너편](verification/m4-stop-book.webp)은 현지 사진과 지도에 보이는 승강장을 기준으로 각각 17.7 m와 10.4 m 옮겼다.
- 강변로 [이전](verification/m4-before-stop-road.webp)과 [양산타워 양방향](verification/m4-stop-road.webp). [4544](verification/m4-stop-stand.webp)와 [4737](verification/m4-stop-tower.webp)의 노선 안내와 [야간](verification/m4-night-stop-tower.webp), [보행 방향](verification/m4-night-stop-stand.webp), [전체 조명](verification/m4-night-stop-road.webp)을 확인했다. 양산타워·남부고 4곳과 터미널 2곳에는 정차 공간이 차로 바깥으로 넓어진다. 너비는 추정이다.
- [양산시 쉼터 사진](https://www.welfarehello.com/community/hometownNews/ec833592-2ee6-40ac-af47-fc5d458b00d8)과 [삽량로 거리 사진](https://bizno.net/article/6200304378)을 참고해 곡면 지붕과 유리 바람막이, 목재 의자, 조명, 번호와 노선을 넣었다. 개별 시설물이 확인되지 않은 곳은 공간과 주변 배치를 보고 선택했다. 쉼터 44곳과 [지주형 7곳](verification/m4-stop-school.webp)의 구분, 승강장 부속물과 접근로 형상은 추정이다.
- [벽산블루밍](verification/m4-stop-fruit.webp) 배송차와 울타리, [황산우체국](verification/m4-stop-post.webp) 가로수 간격을 조정했다. [반도6차](verification/m4-stop-turn.webp)의 도로 글자와 회전 표시가 겹치지 않게 했다. [남양산역](verification/m4-stop-urban.webp)과 [반대쪽](verification/m4-stop-station.webp)의 [밤](verification/m4-night-stop-station.webp), [관제센터 서쪽 진입](verification/m4-stop-ramp.webp)을 확인했다.
- [지도 검사](../tests/test_mobility.py)는 차로 방향과 폭, 원본 번호·노선, 건물·주차면·수목을 대조한다. [브라우저 검사](../tests/platforms.mjs)는 정지한 버스가 차지하는 공간과 두 출입문, 승강장 안쪽으로 향하는 경로 927개를 확인한다. [브라우저 시점](../tests/facility.mjs)은 `node tests/facility.mjs stop-road stop-tower stop-post stop-fruit stop-station`으로 재현한다. 움직이는 동안의 감속과 승하차 시점은 M03에 기록한다.

## M03 시내버스

### 1차 · 기존 차로의 29곳

- [양산 8번 사진](https://www.khan.co.kr/article/202111191442001)과 [세원 후면 사진](https://blog.naver.com/ahzkqpdlrmf/220995633725)을 [정류장 시점](verification/m4-bus-kerb.webp)과 [야간 후면](verification/m4-night-bus-tail.webp)에 대조했다. 청록색 하단, 흰 지붕, 두 줄 창, 냉방 설비, 측면 거울과 휠을 모델링했다. 노선마다 차종이 다른 점은 단순화했다. 기존 9.74 × 2.47 × 3.11 m 모형을 공통으로 쓰며 실제 기종의 치수, 실내 배치나 문 기구를 재현한 것은 아니다.
- [양산시 노선과 정차 순서](../data/README.md#버스-정류장) 두 자료에 공통으로 나오는 번호와 인접 정류장 쌍만 [운행 구간](../pipeline/buses.py)에 넣는다. 12개 노선의 17개 구간에 정차하는 29곳을 우선 연결했다. 운행 경계 밖 종점은 표기하지 않는다. 노선별 실제 전체 동선과 배차 시간은 복원하지 않았다. 일반 차량이 무작위로 버스로 바뀌지 않으며 차로 합류와 제동, 신호 대기를 공유한다.
- [앞문 승차](verification/m4-bus-door.webp)와 [가운데 문 하차](verification/m4-bus-aisle.webp)는 차가 완전히 서고 문이 열린 뒤에 시작한다. 승객은 발판에서 발 높이를 따로 맞추며 정류장별로 기다리는 사람이 바뀐다. 정차는 6.7~10초다. [터미널](verification/m4-terminal-bus-top.webp)은 도로 확폭을 앞당겼다. 3393번은 OSM 표지 중심과의 오차를 9 cm 이내로 유지하고 유리 옆판을 줄였다. 3411번 서쪽 주차 모형과 2808번 방호벽 끝을 조정했다.
- [차량 선택](verification/m4-m-bus-menu.webp)에서 번호가 붙은 버스를 누르면 [다음 정류장과 승하차 상태](verification/m4-m-bus-tracking.webp)가 보인다. 교통 재생을 멈추면 발판, 문, 승객도 함께 멈춘다.
- [10분 검사](../tests/traffic.test.ts)에서 차체 간격 1,569,389건, 교차로 통과 2,253건을 확인했다. [29곳 승하차 검사](../tests/buses.test.ts)는 118회 개문과 외곽 점 146,548개를 검사했다. [브라우저](../tests/bus-routes.mjs)에서 시설물과 차체 69,165구간, 대기와 통행 261구간, 추적 7,685시점을 검사했다. 접촉과 급제동, 신호 위반은 없었다.
- 연속 운행에서 강변로 합류부로 차량이 몰리는 현상을 확인해 강변로 남쪽 진입과 금오13길, 양주로 진입 간격을 조정했다. `npm run test:traffic`으로 [8시간 운행](verification/m4-bus-long.json)을 재검사했다. 30분마다 센 차량 수는 324~345대, 순간 최대 368대, 최장 정지는 42.35초였다. 장시간 검사는 신호·합류·대기·유입량을 확인한다. 매 프레임 차체 간 간격은 짧은 검사에서 따로 확인한다.
- [장면 촬영](../tests/board.mjs)은 `node tests/board.mjs bus-kerb bus-door bus-aisle`, `HOUR=21 node tests/board.mjs bus-tail`, `STOP=3393 node tests/board.mjs bus-top`으로 재현한다. 실제 모의 운행 중 지정한 번호에 멈추는 버스를 기다린다.

### 2차 · 석산동

- [금오13길·15길·16길](../pipeline/seoksan_flow.py)을 연결했다. 8번의 두 방향은 [시 자료](../data/README.md#버스-정류장)상 정류장 순서가 달라 강변로의 서로 다른 교차로에서 학교와 상가 쪽으로 이어진다. 4629→4544→4764→4829→5167→4830→5168과 5169→5170→5076→5171→5075→4763→4737→4630 순서다. [학교 앞 교차로](verification/m4-bus-school.webp)의 정지선, 현시와 회전반경, 승하차 시간은 추정했다.
- [석산초등학교](verification/m4-sec-bus-kerb.webp)에서 [보도가 갈라지던 부분](verification/m4-sec-bus-top.webp)을 양끝의 실제 보도 위치까지 연결했다. [반도유보라6차 저녁](verification/m4-ub-bus-kerb.webp), [양산시도시통합관제센터 난간](verification/m4-raised-bus-tail.webp), [강변로 교량 보도와 차로](verification/m4-bus-span.webp)도 다시 확인했다. 교량의 도로와 보도가 같은 지점에서 올라가고 접속로는 높이가 서서히 변한다.
- 회전할 때 추적 카메라가 차체 뒤가 지나온 곡선을 따르도록 조정했다. 가로등 간섭, 정지선 뒤의 공간이 부족할 때 황색 신호 판단도 수정했다. 시내버스가 정차하는 곳은 누적 38곳이다. [승하차](../tests/buses.test.ts) 157회, [노선 전체](../tests/bus-routes.mjs)의 차체 709,767구간·승객 342구간·추적 102,089시점, [57개 주행 경로](../tests/chase.mjs) 548,998시점에서 충돌과 추적 해제는 없었다. 급제동과 신호 위반은 [8시간 검사](verification/m4-seoksan-flow.json)에서 0건이었다. 차량 수는 30분마다 338~367대, 순간 최대 376대, 최장 정지는 58.95초였다.

### 3차 · 범어로와 남양산역

- [반도유보라2차](verification/m4-ban-bus-kerb.webp)와 [우미린아파트](verification/m4-woomi-bus-kerb.webp), 남양산역 [남행](verification/m4-mira-bus-tail.webp)·[북행](verification/m4-rail-bus-kerb.webp)의 8번 운행을 연결했다. 4705→4430→4436, 4437→4431→4704 순서로 누적 44곳이다. [범어로](verification/m4-bus-beomeo.webp)와 [고가 아래](verification/m4-bus-motorway.webp), [삽량로](verification/m4-bus-sapwest.webp)를 따라 정지선과 회전 공간을 확인했다.
- [항공영상](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)과 [역사](building-review.md#04-남양산역과-역-뒤-건물)를 대조했다. 3번 출입구에 도로가 닿았던 [기존 배치](verification/m4-before-bus-exit3.webp)를 [보도와 횡단보도가 이어지는 형태](verification/m4-bus-exit3.webp)로 고쳤다. 대기 지점에 걸린 자전거 거치대 두 줄을 남쪽으로 옮겼다. [거리에서 본 문 앞](verification/m4-before-bus-stairs3.webp)에 약 3.2 m 폭의 [보도와 점자블록](verification/m4-bus-stairs3.webp)을 만들었다. 메기로 중심선은 삼거리에서 서쪽으로 약 3 m 보정했고, 보도 폭과 높이, [야간 출입구 조명](verification/m4-nt-bus-stairs3.webp)은 모델 추정이다.
- [역 앞 삼거리](verification/m4-nt-bus-miracle.webp)는 [보행 신호](verification/m4-station-pole.webp)와 [낮](verification/m4-station-pedestrian.webp)·[저녁](verification/m4-nt-station-zebra.webp)의 횡단을 함께 본다. 차량 후미가 교차로를 완전히 벗어나고 건널 시간이 충분할 때만 [보행자](../src/sim/crossing.ts)가 출발한다. 순서와 시간은 모의 설정이다. [10분 검증](../tests/traffic.test.ts)에서 보행자 7,568단계의 최소 차체 여유는 2.45 m였다. 차량 유입 종료 후에는 남은 거리, 신호 횟수와 정차 수로 도착 기한을 계산하고 90초를 넘는 연속 정지를 따로 검사한다.
- [8시간 모의 운행](verification/m4-beomeo-flow.json)에서 삼거리 3,108회 포함 총 125,416회 교차로를 지났다. 30분마다 집계한 차량은 355~381대, 순간 최대 404대, 최장 정지는 59.9초다. 신호 위반과 급제동은 없었다. [정류장 검사](../tests/buses.test.ts)에서 191회 승하차를 확인했고 [경로 검사](../tests/bus-routes.mjs)는 보행자의 무릎·가슴·눈높이에서도 시설물과의 접촉을 확인한다.

### 4차 · 신주로와 삽량로

- [신주중학교·반도유보라1차](verification/m4-jhs-bus-kerb.webp) 3392와 [맞은편](verification/m4-uba-bus-kerb.webp) 3394, [황산우체국·우남퍼스트빌](verification/m4-post-bus-kerb.webp) 4484와 [맞은편 야간](verification/m4-wp-bus-kerb.webp) 4485를 [시 정류장 순서](review/bus-stops.md)에 맞춰 연결했다. 21번은 양방향, 1300번은 신주로에서 삽량로로, 1500번은 삽량로에서 신주로로 운행하는 구간이다. 10·11번의 삽량로 직진도 유지했다. 노선마다 실제 사용하는 차종과 배차 시각은 반영하지 않았다.
- [기존 교차로](verification/m4-before-sinju-air.webp)에서 노면의 흰색 정지선과 파란색 정차 구획을 비교했다. 4484의 구획이 선을 넘어가서 모델의 [정류장](verification/m4-post-bus-top.webp)을 신주로 시점 쪽으로 2.9 m 옮겼다. [학교 앞 도로](verification/m4-sinju-schoolbus.webp)의 보도, 노면과 승하차 구획, 중앙선을 눈으로 확인했다. [야간](verification/m4-night-sinju-air.webp)에는 [신호등과 횡단보도](verification/m4-night-sinju-arm.webp)가 함께 보이도록 조명 위치를 잡았다.
- [신주로 좌회전](verification/m4-sinju-left-sinju-air.webp)·[우회전](verification/m4-sinju-right-sinju-air.webp), [삽량로 좌회전](verification/m4-sap-left-sinju-air.webp)·[우회전](verification/m4-sap-right-sinju-air.webp)과 [지상 시야](verification/m4-sap-right-sinju-approach.webp)를 확인했다. `TURN=sinju-left node tests/facility.mjs sinju-air`로 모의 운행에서 회전 중인 버스를 찾는다. [정지선과 신호](../pipeline/sinju_flow.py)의 간격과 현시는 추정했다.
- 신호가 황색일 때 앞차가 비켜도 멈춰 있던 차는 출발하지 않도록 보정했다. [8시간 모의 운행](verification/m4-sinju-flow.json)은 이 교차로에서 6,668회, 전체 131,573회 통과했다. 순간 최대 422대와 최장 정지 61.6초를 기록했고 급제동과 신호 위반은 없었다. [승하차](../tests/buses.test.ts) 219회, [버스 경로](../tests/bus-routes.mjs) 810,018구간과 [차량 추적](../tests/chase.mjs) 636,434시점도 확인했다.

### 5차 · 석산마을

- [양산대로와 곡리3길](verification/m4-before-gok-top.webp)의 [지도상 회전교차로](https://www.openstreetmap.org/way/661315098)를 [항공영상](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)에서 대조했다. 중앙에 [나무가 자라던 구간](verification/m4-before-gok-wheel.webp)을 [낮은 중앙섬과 바깥쪽 포장](verification/m4-down-gok-wheel.webp)으로 바꾸고 일방통행 화살표, 양쪽 횡단보도와 양보 표시를 넣었다. 섬의 색상과 낮은 잔디, 개별 등기구와 신호 주기는 추정이다.
- 23번의 [남행](verification/m4-secv-bus-kerb.webp) 2808→2861과 [북행](verification/m4-secw-bus-kerb.webp) 4413→1429를 연결했다. 5139도 이름이 같지만 본선에 있는 다른 지점이다. 남행은 [방호벽을 끊은 좌회전](verification/m4-out-gok-cut.webp)과 [서쪽 호](verification/m4-down-gok-west.webp), 북행은 [동쪽 호](verification/m4-up-gok-wheel.webp)와 길이 약 138 m의 합류로를 지난다. [곡리3길 앞 정류장](verification/m4-secw-bus-top.webp) 보도는 이면도로 입구 직전에 끝난다. [전체 동선](verification/m4-down-gok-top.webp)과 높이를 함께 확인했다.
- [주행선](../pipeline/village_flow.py)은 곡선 양끝의 진행 방향에 맞춰 보간했다. [23번 차체](../tests/buses.test.ts)와 중앙섬 포장 사이의 최소 여유는 북행 2.90 m, 남행 3.17 m였다. 50곳 승하차 227회, 경로 811,449구간, 승객 450구간, 추적 120,177시점과 [8시간 운행](verification/m4-gok-flow.json)을 검사했다. 양산대로 좌회전 교차로 6,652회와 북행 합류 4,363회를 포함해 총 144,203회 통과했다. 최장 정지는 61초이고 급제동과 신호 위반은 없었다.

### 6차 · 양산시청역

- [기존 동쪽 경계](verification/m4-before-city-top.webp)의 [지상 도로](https://www.openstreetmap.org/way/664947823)와 남부지하차도를 [항공영상](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)으로 구분했다. [정차 구획](verification/m4-hall-bus-top.webp) 앞에 [횡단보도](https://www.openstreetmap.org/node/9007786336)가 있다. [교차로](verification/m4-city-top.webp) 안으로 이어지던 중앙 분리대를 줄이고 [정지선과 신호](verification/m4-city-signal.webp)를 맞췄다. 정류장은 [시 자료](../data/README.md#버스-정류장)의 5230이다.
- [10번](verification/m4-city10-bus-kerb.webp)은 [양주로 좌회전](verification/m4-city-yangju.webp) 뒤 [쌍용닷홈·청어람](verification/m4-d10-bus-kerb.webp) 3397부터 3405까지 이어지고, [11번](verification/m4-hall-bus-kerb.webp)은 삽량로 직진으로 [신도시현대·청어람](verification/m4-hyun-bus-kerb.webp) 4526에 간다. [해질녘](verification/m4-nhall-bus-kerb.webp), [야간](verification/m4-nt-city-yangju.webp)도 대조했다. [진입로](../pipeline/city_flow.py) 시작에서 22.91 m 만에 정차해도 감속과 클릭 추적에 필요한 거리가 남는다.
- [양주로 굽이](../tests/traffic.test.ts)에서 반대 차선의 긴 차체가 스쳐 두 차선 중심을 부드럽게 연결하고 양방향 0.25 m 간격의 조합을 검사했다. 양산대로·곡리3길 분기에서는 다른 방향으로 먼저 빠지는 차 뒤의 대기열까지 살펴 정지한다. [8시간 운행](verification/m4-city-flow.json)에서 146,711회 통과, 순간 최대 448대, 최장 정지 59.15초를 기록했다. 신호 위반과 급제동은 없었다. 정차 252회와 [차체 843,957구간·승객 459구간·추적 126,610시점](../tests/bus-routes.mjs)을 확인했다.

## 양산선 시운전

- [양산시 발표](https://www.yangsan.go.kr/portal/saeol/news/view.do?mid=0105010000&newsEpctNo=28844)는 2026년 12월 31일 개통 예정이다. 모형의 지도 수집일은 12월 13일이라 [시험 운행](https://mobile.newsis.com/view/NISX20260202_0003498538)으로 구분한다. [차량 반입 사진](https://www.electimes.com/news/articleView.html?idxno=354546)과 [차량 측면](https://m.megaeconomy.co.kr/news/amp.html?ncode=1065584237149555)에서 흰 차체, 검은 앞 유리, 청록색 문 두 쌍과 2량 연결을 확인했다. [부산교통공사 사업 개요](https://www2.humetro.busan.kr/homepage/manage/page/subLocation.do?menu_no=1001050302)의 K-AGT 방식으로 동쪽에는 양쪽 주행면과 측면 안내 구조를 표현했다.
- [기존 도로](verification/m4-before-yangsan-road.webp)와 [추가한 고가교](verification/m4-yangsan-road.webp), [교각과 차로](verification/m4-yangsan-city.webp), [배전주 너머](verification/m4-yangsan-wire.webp)를 비교했다. [단선 곡선](https://www.openstreetmap.org/way/659862294)과 [시청역](https://www.openstreetmap.org/way/1089038345)의 지붕 윤곽은 [항공영상](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)에 맞췄다. [원경의 역사](verification/m4-yangsan-104.webp), [역의 야간 조명](verification/m4-night-yangsan-104.webp), 교각 높이와 간격, 진입부, 전동차 치수와 표지등은 추정이다.
- [차량 측면](verification/m4-yangsan-trial.webp)과 [전두부](verification/m4-night-yangsan-lip.webp), [데스크톱 선택](verification/m4-yangsan-select.webp), [추적](verification/m4-yangsan-follow.webp), [모바일 선택](verification/m4-mobile-yangsan-select.webp), [세로 추적](verification/m4-mobile-yangsan-follow.webp)을 확인했다. 표준 도시철도 버튼은 2호선으로 연결한다. 양산선은 두 칸 모두 상세 범위 안에 있을 때만 직접 선택할 수 있다. 역 승하차나 정규 영업 구간은 구현하지 않았다.

## 금오16길 가로수와 보행로

- **T02 · T04 · V03** [보도](verification/m4-geum-walk.webp)의 활엽수 13그루는 금오16길 도로 중심선에서 7.32 m 떨어진 보호덮개에 놓고, 수관은 기존 계절별 인스턴스를 쓴다. 위치와 수량은 [거리 사진](https://bizno.net/article/2731100486)을 바탕으로 추정했다. 나무와 상가 사이 거리는 4 m 이상이다.
- **S06 · 승하차 공간** [반도유보라6차 5170](verification/m4-geum-stop.webp)에서 점자블록과 가로등이 정차선 안으로 들어가지 않게 했다. [야간](verification/m4-night-geum-stop.webp)과 맞은편 5168 승강장도 확인했다. `test_geumo16_shopfronts_and_bus_clearance`가 기준점·가로수·거치대·상가의 거리를 검사한다.

## 삽량근린공원과 남부어린이공원

- [x] 삽량근린공원(남부동 601-2). 지도에 남부3근린공원으로 표시된 영역과 옆 공원, 운동 공간은 한 곳으로 묶어 확인했다. [양산시의 사진](https://yangsan.go.kr/tour/contents.do?mid=0503180000)에서 보이는 흰 천막 지붕, 녹색 코트와 낮은 노란 단을 반영했다. [이전](verification/m4-before-garden-sap.webp)과 [전경](verification/m4-garden-sap.webp), [광장](verification/m4-garden-tent.webp), [배드민턴장](verification/m4-garden-net.webp), [화단 사이](verification/m4-garden-isles.webp)를 비교했다.
- [x] 남부어린이공원(남부동 608-2). 학교 옆의 [이전](verification/m4-before-garden-nam.webp)과 [전경](verification/m4-garden-nam.webp), [놀이대](verification/m4-garden-play.webp)를 확인했다. 운동기구를 다시 조사하면서 가운데 굽은 광장과 동그란 놀이터 바닥을 항공사진에 맞추고, 실제로 없는 농구장과 자전거 거치대를 지웠다.

[전국도시공원정보표준데이터](https://www.data.go.kr/data/15012890/standard.do) 중 양산시 기준일 2026-11-20의 48330-00054, 48330-00056에서 공원 이름과 시설 종류를 대조했다. [양산시 종목별 체육시설 자료](https://www.data.go.kr/data/15074122/fileData.do)의 삽량 배드민턴장 22 × 11.25 m와 인조잔디장 22 × 16.3 m를 사용했다. 운동기구는 [S05](#s05-야외-운동기구)에 따로 적었다. Esri 항공영상과 OSM을 대조해 윤곽을 잡았다. 차양 12개, 산책로 폭, 조명과 수목 위치, 남부의 놀이대 색은 추정이다. 공원대장의 편의시설 중 화장실·전통정자 등은 개별 위치 근거가 더 필요하다.

[배치](../data/overrides/public-parks.json)에서 포장, 수목 여유 공간과 지상 모형을 함께 만든다. [검사](../tests/test_public_parks.py)는 저장된 포장 삼각형 방향과 원본 일치, 수목 중심, 차도, 도보 경로, 건물과 시설 간섭을 검사한다.

## 동면 어린이공원 세 곳

[양산시의 공원별 시설](https://www.data.go.kr/data/15012890/standard.do)과 [종목별 시설](https://www.data.go.kr/data/15074122/fileData.do), [야외 운동기구](https://www.data.go.kr/data/15085736/fileData.do)를 OSM 경계에 대조했다. [Esri World Imagery 2025-03-27 공개판](https://www.arcgis.com/home/item.html?id=24efa4fabd92463d805bfd82ef8f8b32)에서 운동 공간, 보도와 화단의 방향을 확인했다. 날짜는 영상 서비스의 공개일이다. 키 큰 아파트의 지붕이 옆으로 기울어 보이므로 지상 포장과 나무 사이의 공지를 우선했다.

| 확인 | 대조한 항목 | 브라우저 |
| --- | --- | --- |
| [ ] 석산강변 48330-00085 | 원형 놀이대를 북쪽으로 약 16 m, 서쪽으로 약 7 m 옮겼다. 그네, 계단과 난간, 13.5 × 15 m 농구장, 점무늬 광장. 운동기구를 조사하며 다시 보니 모래밭은 원이 아니라 양끝이 뾰족한 모양이고, 그늘막이 하나 더 있으며, 모래밭을 가로지르는 길은 없다. 이 부분을 다시 맞춰야 한다 | [이전](verification/m4-before-garden-river.webp) · [전경](verification/m4-garden-river.webp) · [미끄럼틀](verification/m4-garden-swing.webp) |
| [x] 석산들 48330-00083 | 북서쪽 놀이대와 남쪽 인조잔디 다목적구장 25 × 15.5 m와 격자 포장 | [이전](verification/m4-before-garden-fields.webp) · [전경](verification/m4-garden-fields.webp) · [구장](verification/m4-garden-gate.webp) |
| [x] 석금산 48330-00084 | 동쪽 놀이대와 육각 무늬. 남쪽 코트의 선이 원형 중앙선과 양끝 짧은 사각형으로 보여 두 골대를 놓았다 | [이전](verification/m4-before-garden-geum.webp) · [전경](verification/m4-garden-geum.webp) · [구장](verification/m4-garden-soccer.webp) |

석금산의 옛 종목 자료는 24.2 × 14 m 마사토 농구장이다. 이 치수를 남쪽에 적용했다. 북쪽 작은 코트로 추정했던 자리는 청록색 운동 바닥이어서 농구대를 지웠다. 석산들의 별도 농구대는 정확한 위치가 확인되지 않았다. 조명 위치와 배색은 추정이다. [구장 검사](../tests/park-courts.test.ts)에서 네 골대의 양끝 위치, 골망·기둥과 실제 지형의 높이 차를 확인한다.

## 석산근린공원

- [x] [이전](verification/m4-before-garden-stone.webp)과 [현재](verification/m4-garden-stone.webp). [양산시 사진과 운영 안내](https://yangsan.go.kr/tour/contents.do?mid=0503140000), [도시공원 48330-00077](https://www.data.go.kr/data/15012890/standard.do), [2025-03-27 공개 항공영상](https://www.arcgis.com/home/item.html?id=24efa4fabd92463d805bfd82ef8f8b32)을 대조했다. 시설 데이터의 점은 [화장실](verification/m4-garden-wall.webp)에 가깝다. 광장 중심에는 해당 좌표를 쓰지 않았다.
- [x] [전통정자](verification/m4-garden-pavilion.webp), [북쪽 원형 포장](verification/m4-garden-rose.webp), [쿨링포그 길](verification/m4-garden-mist.webp). 산책로와 광장에 있는 자전거 거치대가 보행을 방해하지 않도록 위치를 옮겼다. 지붕 면수와 기단은 추정이다.
- [x] [정지](verification/m4-off-garden-drain.webp), [가동](verification/m4-garden-drain.webp), [측면](verification/m4-garden-jet.webp), [야간](verification/m4-night-garden-jet.webp), [세로 화면](verification/m4-splash-night-390.webp). 22.12 × 12.32 m 안에 다섯 줄, 245개 분사구를 넣었다. 노즐 수와 물줄기 높이, 색 변화는 사진에 맞춘 근사다. 분사 때의 압력과 경과 시간으로 물방울의 탄도를 계산한다. 같은 시뮬레이션 시계를 써서 일시정지와 배속이 적용된다.
- 디오라마에서 여름은 8월 토요일을 가정해 14~18시와 20시 정각부터 30분 동안 분사한다. 야간 공연은 빛과 물만 재현했다. 안개는 여름·가을 10시부터 17시 전까지 보인다. 실제 달별 일정과 점검·우천 여부는 시청 안내를 따른다.

## 물금읍 어린이공원

[전국도시공원정보표준데이터](https://www.data.go.kr/data/15012890/standard.do)와 [운동기구 현황](https://www.data.go.kr/data/15085736/fileData.do), [실외 놀이시설의 부대시설](https://dokdokplace.kr/playfacilities/gyeongsangnam-do/yangsan-si/outdoor/)을 지번으로 비교했다. 배치에는 [Esri 2025-10-23 공개판](https://www.arcgis.com/home/item.html?id=34ec36c37b23498582355e9ab33b3930)을 썼다. 항공영상의 인접 아파트 옥상은 지상 외곽선과 위치가 달라 바닥 포장과 산책로를 기준으로 삼았다.

- [x] 남양산 48330-00098. [이전](verification/m4-before-mul-nam.webp)에는 [기존 놀이터](verification/m4-yj-play4.webp) 테두리에 흰 막과 좌석을 올렸다. [재배치](verification/m4-mul-nam.webp) 후에는 산책로 건너에 [두 지붕과 벤치](verification/m4-mul-canopy.webp)가 있다. 자료에 있는 [돌담](verification/m4-mul-walls.webp) 2개를 놓았다. 2026-12-14에는 지도 놀이터와 공원 자료가 놀이대를 따로 그려 두 벌이 겹쳐 있던 것을 찾아, 항공사진에 보이는 청록색 원형 바닥과 돌 테두리 위의 한 벌만 남겼다. 돌담의 방향과 관목은 추정이다.
- [x] 새싹 48330-00078. [이전](verification/m4-before-mul-sprout.webp)과 [현재](verification/m4-mul-sprout.webp). 서쪽 [낙수대와 스탠드](verification/m4-mul-tier.webp), 북쪽 [흰 그늘막](verification/m4-mul-shade.webp), 동쪽 [완충 포장](verification/m4-mul-terrace.webp)을 나눴다. 기둥과 놀이대는 경사를 따라 기울어지지 않게 했다. 2026-12-14에는 아파트 보도 자료가 같은 광장을 한 번 더 포장해 두 바닥이 서로 뚫고 나오던 부분을 지우고, 광장 윤곽과 놀이 매트 둘레를 항공사진에 맞췄다. 낙수대는 가동 여부를 확인하지 못해 물을 끈 상태로 뒀다. 놀이기구 형태와 스탠드 단수는 추정이다.
- [x] 성산 48330-00080. [이전](verification/m4-before-mul-seong.webp)과 [현재](verification/m4-mul-seong.webp). [2021년 종목별 시설](https://www.data.go.kr/data/15074122/fileData.do)은 720㎡의 X게임장을 기록한다. [2022년 공개판](https://www.arcgis.com/home/item.html?id=dec36821b2a6470cb5359babf5be2755)과 다른 붉은 포장이 최근 영상에서 보이고 [2023년 시 발주 공사](https://joyjodal.kr/bid/domestic/1601655/)에는 어린이조합놀이대 정비가 있다. [곡선 놀이 구역](verification/m4-mul-crimson.webp)에 놀이대와 등반 그물을 배치했다. 기구 모양과 색을 추정했으며 X게임장 전체 철거 여부는 확인하지 못했다.

### 범구길과 경계 녹지

- [2025년 10월 23일판 항공영상](https://www.arcgis.com/home/item.html?id=34ec36c37b23498582355e9ab33b3930)의 원형 포장 지름과 흰 지붕, 도로의 횡단 위치를 기준으로 삼았다. 이 날짜는 영상 목록의 공개일이다. 기둥 개수, 의자와 등의 위치, 광장 바닥 문양의 세부는 재구성했다.
- [범구1길 변경 전](verification/m4-before-beomgu-west.webp)과 [변경 후](verification/m4-beomgu-west.webp). [가운데 원형 화단](verification/m4-beomgu-round.webp) 양옆에 [곡면 파고라](verification/m4-beomgu-pergola.webp)를 놓았다. [범구2길 변경 전](verification/m4-before-beomgu-east.webp)과 [변경 후](verification/m4-beomgu-east.webp). 이쪽 광장에는 [가운데 원형 문양](verification/m4-beomgu-seal.webp)과 [북쪽 두 쌍의 천막](verification/m4-beomgu-plaza.webp)이 보인다.
- [범구1길](verification/m4-beomgu-westlip.webp), [범어1길](verification/m4-beomgu-lane.webp), [범구2길](verification/m4-beomgu-cross.webp), [범어3길](verification/m4-beomgu-eastlip.webp)은 현재 지도에 횡단 노드가 없는 곳이다. 각 6.2 m 도로에 흰 줄 8개와 양방향 정지선, 낮은 보도 진입부와 유도 포장을 그렸다. [검사](../tests/roadSurface.test.ts)는 실제 아스팔트에 수직으로 광선을 내려 기울기와 중앙선 여백, 흰색 도색 면적을 확인한다. 신호 제어 지점은 늘리지 않았다.
- [음악분수공원 남동쪽](verification/m4-beomgu-tail.webp)과 [메기로 서편](verification/m4-beomgu-campus.webp)의 굽은 산책로를 잇고, [신주로 북단](verification/m4-beomgu-sinju.webp)은 상세 영역의 약 345 ㎡만 반영했다. 나머지 농구장 대부분은 경계 밖에 있다.

## 지형 재조사에서 넘긴 항목

2026년 12월 [지형 높이 재조사](progress.md#m4--지형-높이-재조사) 중에 찾았지만 그 단계에서 만들지 않은 것들이다. 해당 항목을 진행할 때 함께 본다.

- **지하차도 입구(T05와 차로 조사)(다방지하차도 서쪽 입구는 아래 "다방지하차도 서쪽 입구에서 넘긴 항목"에서 만들었다. 동쪽 입구와 남부지하차도가 남았다)** · 남부·다방지하차도는 거리 사진에서 크림색 타일을 붙인 수직 옹벽, 남색(남부) 또는 노란(다방) 띠, 흑황 연석, 가드레일과 가로등이 선 중앙분리대, 이름을 쓴 흰 콘크리트 문틀과 가운데 벽으로 나뉜 두 개구부, 위쪽 난간과 내부 조명이 보인다. 모형은 흙 비탈이고 입구 안쪽 약 8.4 m만 평평한 바닥이다. 석산지하차도는 항공사진에서 z 970 무렵까지 지상이고 그 남쪽에 열린 옹벽 구간이 있는데, 지도는 z 951부터 지하로 표시한다.
- **남양산역 남쪽(S06)** · 고가 아래 주차장(z 232~398, 차단기 입구 z 315~327), 메기로에서 고가 밑을 지나 테니스장 주차장으로 가는 진입로, 시립2테니스장의 클레이 코트와 관리동, ‘테니스장’ 표지는 아직 없다. 둔덕과 평탄지의 높이만 넣었다.
- **메기로** · 차도와 연석은 2026년 12월 차로 실측으로 고쳤다(아래 [메기로·신주로 실측](#메기로신주로-실측에서-넘긴-항목)). 역 앞 보도의 어린 가로수와 녹색 포장은 아직 고치지 않았다.
- **양주교와 제방로** · 두 노면이 거리 사진보다 약 0.7 m 높아 보인다. 제방로에는 고가 가운데 기둥이 설 중앙분리대가 없다. [양주교 기준 시점](verification/m4t-ref-yangju.webp)에서 난간과 장식 가로등이 사진과 다르다.
- **양주교 서쪽 입체교차** · 연결로(659444615)는 실측 메기로 축 끝(c056 s 90)에서 잘라 그 앞까지만 그린다. 높이 점은 메기로 노면에 맞춰 5.55 m에서 3.3 m로 내려가게 다시 찍었다. 옹벽의 실제 위치와 높이는 아직 확인하지 못했다.
- **2호선 남쪽 경계** · 정밀 구역 남쪽 경계(z 1000)에서 본선 고가가 z 999.16에서 끝나 원경 고가와 0.95 m 틈이 있다. 지형 단계 전부터 있던 문제다.
- **송전철탑(S02)** · 양주교 시점의 철탑이 사진보다 낮아 보인다. 높이와 팔 길이를 사진으로 다시 잰다.
- **정밀 구역 경계** · 경계에 걸친 건물 29동은 경계 안쪽 절반만 그려진다. 경계 밖 제방과 둔치는 실측 없이 근사했다.

## 삽량교 상부구조에서 넘긴 항목

2026년 12월 [삽량교 상부구조](progress.md#m4--삽량교-상부구조) 단계에서 보았지만 만들지 않은 것들이다. 해당 차로·지형 작업 때 함께 본다.

- **메기로 높이** · 모형의 메기로가 다리 밑(s 약 186)에서 사진보다 약 1.2 m 높다. 바닥판에서 메기로까지 모형은 7.16 m, 사진은 8.2~8.4 m다. 옆 보도(673133772 등)도 같다. 메기로 차로 조사 때 고치고 [삽량교 상부구조](../data/overrides/sapnyang-bridge.json)의 서쪽 거더 깊이를 3.3 m로 바꾼다.
- **계단과 경사로** · 북쪽 보도에서 내려가는 철제 계단 두 곳(s 217~220, 441~443), 북동쪽 끝 경사로(s 517~520), 남동쪽 경사로(666613401)의 연청록 상자와 둥근 기둥은 아직 없다. 난간에도 계단 자리의 틈을 두지 않았다.
- **방음벽 동쪽 끝** · 사진에서는 방음벽이 A1 이음 선 근처(s 약 174~175)까지 가지만, 모형 지면이 s 166 무렵 메기로 절토부로 떨어져 s 165에서 끝냈다.
- **남서쪽 돌기둥** · 사진에서 보지 못해 두지 않았다.
- **경간 수** · 국가 교량 현황은 9경간이라고 적지만 사진으로는 7경간만 확인된다. 둔치에서 찍은 사진이나 설계 도면을 찾으면 P6 위치와 기둥 모양을 함께 확인한다.

## 강 주변 도로 실측에서 넘긴 항목

2026년 12월 [강 주변 도로 차로 실측](progress.md)(동안 강변로·남부교, 제방로·금오대교 접속부, 양주교) 단계에서 보았지만 고치지 않은 것들이다.

- **상부구조** · 양주교, 금오대교, 남부교의 거더, 교각, 난간 틀은 이전 그대로다. 실측한 바닥판·연석·난간 높이만 반영했다. 삽량교처럼 별도 단계로 만든다. 남부교 교각은 코드에서 36 m 간격이지만 실제는 약 45 m다.
- **한 팔 가로등** · 실제 바닥판 가로등은 바깥 가장자리에 팔이 하나인데 그리기는 `deck` 쪽에서 팔을 둘 낸다. 설정의 `deck`·`lamps` 행에 한 팔 위치가 있다.
- **금오대교 가로등 위치** · 2026년 1월 로드뷰 두 곳(170417861 s 105와 s 235, 왼쪽 차로)에서 다음 연석 가로등이 약 12 m 앞에 보이지만 모형은 2~5 m 앞에 있다. 7~11 m 차이는 판독 오차(±3 m)보다 크다. 로드뷰 위치 오차일 수도 있어 이번에는 옮기지 않았다. 상부구조 단계에서 항공사진의 기둥 그림자와 로드뷰를 함께 다시 잰다.
- **남부교 바깥 난간** · 거리 사진의 바깥 난간은 촘촘한 세로살인데 모형은 성긴 기둥과 가로대다. 상부구조 단계에서 바꾼다.
- **양주교 가드레일과 분리대** · 보도와 연석 사이의 나무색 3줄 가드레일이 없다. 거리 사진에서 두 방향 사이 분리대는 난간 없는 낮은 콘크리트 턱인데 모형은 2줄 난간을 얹었다. 상부구조 단계에서 분리대 난간을 없앤다. 방음벽 두께와 밑 위치는 추정이다.
- **c034** · 양주교 서쪽 이음 도로 c034의 축이 c014 끝에서 약 7 m 벗어났다. 청운로 동쪽 실측에서 c034를 재서 고쳤다([아래](#청운로-동쪽-실측에서-넘긴-항목)).
- **남부교 서쪽 계단** · 사진으로는 받침이 있는 약 20 m 경사로에 가깝다. 단 수는 임의이고, 상자와 기둥 모양이 없다.
- **키가 없는 것** · 분리대 식재(화단 내부), 3줄 가드레일, 제방로 3줄 난간, 적색 구간의 색 열(`red` 5열 틴트)을 쓰는 행이 없다. 양주교 분리대는 `median` 행이 아니라 `divide()`가 그린다.
- **차로 검사에 남은 곳** · `bank-approach`(279969682 s 570, 3차로가 2차로로 줄며 점선을 가로지름, 최소 0.02 m), `rivera` s 425(0.79 m), `river-s` s 797(1.00 m), 양주교 `east` 첫 점(0.60 m), 삽량로 `sap-*` 교차로(1차분). 모두 교차로 이음이거나 차로 합류다. `drive()`가 바깥 차로 폭 2.2 m 미만이면 안쪽을 고르는 규칙을 고쳐야 한다.
- **열린 면에 선 가로등** · 아래 가로등은 기둥이 차도 가장자리나 그 위, 또는 보도 없는 맨땅에 서 있다. 가로등 위치는 항공사진 판독(c009 ±2 m, c011 ±3 m, c015 ±1.5 m)이라 판독 오차 안에서 닫힌 보도로 옮길 수 없었다.
  - 170472136 왼쪽 133.1: 지선 471834058 안 0.73 m이고 12 m 안에 닫힌 연석·보도가 없다. 지선과 만나는 자리의 연석을 실측해야 한다.
  - 279969682 왼쪽 146.0: 서비스도로 471335248에서 0.55 m 떨어진 열린 구간 가장자리다(148.0에서 옮김). s 153~159는 주택가 도로 659270475 위이고 그 너머는 판독 오차(±3 m) 밖이라 더 옮기지 못한다. 이 두 도로가 만나는 어귀의 연석을 실측해야 한다.
  - 279969682 왼쪽 754.5: 실측한 금오15길 255562453의 시작 반폭(6.4 m) 안 0.4 m이고(실측 전 공칭 반폭으로는 0.12 m) 가까운 닫힌 구간이 11 m 밖이다. 금오15길 어귀가 열려 있어 가로등이 서 있는 자리가 도로 가장자리로 남는다.
  - 659444610 오른쪽 756.0·778.0·800.0: 연결로 659444607이 연석을 열어 보도 없이 두 차도 사이 아스팔트에 섰다. 청운로 동쪽 실측에서 659444607(c075)을 재서 허용 목록에서 빠졌다.
  - 170417863 오른쪽 210.0: 실측하지 않은 707963317이 s 202.1~272.6의 연석을 열어 맨땅에 선다. 707963317을 실측해야 한다. `OPEN_KERB_LAMPS`에 있다.
- **검사 보강** · 마지막 검토에서 나왔지만 이번에 고치지 않은 것이다.
  - 경계에서 잘린 도로: 170417863(시작 1.21 m)과 612148952(0.17 m)는 지도 축이 경계에서 잘려 표시·가로등이 실측보다 그만큼 앞에 그려진다. 170417861 끝도 2.2 m 잘려, 가로등 범위 검사가 그린 길이 대신 실측 끝을 쓴다.
  - 승강장 예외 20 m: `tests/test_scene.py`의 `PLATFORM_REACH`는 `pipeline/stops.py`가 연석을 여는 범위(8.77~19.2 m)보다 넓다. 그 정류장의 열린 틈 안일 때만 빼도록 좁힌다. 주석의 "measured"도 고친다.
  - 연석 비트 검사는 pytest에만 있다. `npm run scene`에서도 돌리고, 검사한 가로등 수가 330인지와 장면의 가로등이 `road-lanes.json`과 같은지도 확인한다.
  - 경계 끝 검사(990 m)는 실측 끝이 10 m 넘게 안쪽으로 당겨지면 놓친다. 지도 선이 경계를 넘는 자리에서 대상을 정한다.
  - `tests/test_valley.py`의 방향 반복은 `lanes_inward`가 점을 읽기 전에 None을 돌려줘 방향을 검사하지 않는다.
- **정류장** · 4544·4629·4630·4737의 뒤 간격은 버스 정보 시스템 위치에 맞춘 값이다. 4737은 뒤 서비스도로(471335252) 때문에 3.5 m보다 깊게 둘 수 없다.

## 양산대로 실측에서 넘긴 항목

2026년 12월 양산대로 차로 실측(남행 c021·c130·c033, 북행 c032·c129·c022, 양산천 위 c028) 단계에서 보았지만 고치지 않은 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.

- **한 팔 가로등** · 양산천 위 다리(473814346)의 가로등은 실제로 짧은 팔이 하나인데 그리기는 `deck` 쪽에서 둘째 팔을 낸다. 가로등 그리기에 팔 개수 선택이 없어 만들지 않았다. 상부구조 단계에서 `kerbside()`에 한 팔 선택을 넣는다.
- **다리 아래 보도와 이음 길** · 다리 바닥판(34 m)과 겹치는 보도 490344080(s 12.3, 0.09 m 아래), 1446179077(s 16.5, 0.36 m 아래), 지도만 있는 c030 이음 길 661090806(0.35 m 아래), 661090809(0.45 m), 661090810(0.14 m), 주택가 469363033(0.3 m 아래)이 겹쳐 면이 겹쳐 깜박일 수 있다. 1446179074·1446179075·1446179080은 4.7~5.1 m 아래라 문제없다. 다리 상부구조 단계에서 보도의 겹침을 자른다.
- **양산천 위 구간 끝** · 도랑 끝 20 m(s 626~646)는 지도 노드에 맞추려고 실제 옹벽에서 최대 1.6 m 벗어난다. 석산지하차도 입구(c100)와 함께 다시 잰다.
- **곡리 단계로 넘긴 것** · 곡리3길 좌회전 정지선(c033 s 361), 회전교차로 노면 원 둘 `(489.4, 829.28)`·`(509.18, 877.76)`, 회전교차로의 좌회전 빗금(`gokCircle.leftPocket`)이 실측 노면과 겹치므로 c099·c107·c117·c137·c138·c144·c081과 함께 정한다.
- **키가 없는 것** · 흰 갈매기 표지, 마름모, 노면 글자, c021 노란 삼각형 갓길, 볼라드, c022 유턴 구간의 평평한 쐐기(s 603~631), 곡리3길 합류의 빗금 사다리(c033 s 258~300), 정류장 승차 구획(2808, 5139, 1429), 분리대 가운데 가로등이 있다. 주석으로만 남겼다.
- **정류장** · 1429, 5139, 2808은 승강장이 BIS 점에서 4.00 m, 4.67 m, 2.14 m 움직인다. BIS 점이 차도 안에 있는 것은 1429와 5139이고, 2808의 BIS 점(t 7.36)은 연석(6.95)보다 0.41 m 바깥이다. 5139와 2808은 우회전 확폭 구간이어서 가장 좁은 연석 기준이 버스를 연석에서 5139는 0.36~0.52 m, 2808은 0.66~0.80 m에 세운다(문 틈 한도는 평지와 같은 0.156 m에 쏠림 0.8 m 이하를 더했다). 5139는 BIS 점이 차도 안(승강장 t 6.8, 연석 8.9)이라 실제 정차 위치를 알 수 없다. 5139의 버스 비켜서기는 3411처럼 32 m로 줄였다(`src/sim/bus.ts`). 연석이 20~40 m 앞에서 1.6 m 들어오기 때문이다.
- **교통** · 8시간 모의 운행 결과는 강 주변 도로 단계와 같다(통과 146,196회, 순간 최대 453대, 최장 정지 63.2초, 급제동 0). 곡리 진입 정지선은 실측 정지선에 붙어 5.0 m 앞으로 옮겼고(`gok-daero-n` 103.8 → 98.7 m), 북행 `exit-n`은 30 m에 걸쳐 7.5 m 옆으로 옮겨 램프에 닿는다(곡률 0.033/m, 이전과 비슷).
- **분리대 폭이 좁은 곳** · 마주 보는 면 사이는 노란 줄 간격에서 0.3 m를 뺀 값(0.4~2.9 m, 가운데 1.25 m)이다. 1.0 m보다 좁은 곳은 c032 s 38~75(c033 s 427~465 맞은편, 0.74~0.99 m), c032 s 174~188(c033 s 319~332 맞은편, 0.60~0.93 m), c022 s 409~497(0.57~0.96 m), c022 s 503~560(c021 s 144~198 맞은편, 가장 좁은 곳 0.43 m), c022 s 574~595(0.74~0.98 m)다. 가드레일은 폭이 0.4 m를 넘으면 기둥과 레일 간격이 같아 좁은 곳도 넓은 곳과 똑같이 보인다.
- **c021 분리대 쪽 노란 줄** · c021(1500221269)의 `left`는 판독자가 노란 줄이 아니라 분리대 면으로 적었는데, 생성기는 이 값을 노란 줄로 보고 면을 0.15 m 더 분리대 쪽에 둔다. 그래서 c021의 노란 줄은 판독보다 0.15 m 차도 쪽에 그려진다. 오차(0.2~0.3 m) 안이라 그대로 두었다. 노란 줄에 맞추면(`left`에서 0.15 m 빼기) c022 s 531 맞은편의 가장 좁은 면 사이가 0.36~0.43 m에서 0.21~0.28 m로 줄어 레일 검사 한계(0.2 m)에 가까워지므로, 분리대를 다시 고칠 때 함께 정한다.
- **곡리3길 합류** · gok-link는 `north1` 시작의 측량 왼쪽 차로에 맞추려고 끝 35 m에 걸쳐 5.9 m 옆으로 옮겨 붙는다(꺾임 최대 10.9°, 이전 10.8°). 지면 가드레일에도 충돌체가 다시 있고 버스 검사(`tests/bus-routes.mjs`)가 통과한다. 램프 네 곳의 간격(`join-n` 5.48, `join-s` 2.71, `exit-n` 7.55, `exit-s` 1.21 m)과 이 합류 간격은 8 m를 넘으면 `npm run scene`이 멈춘다.
- **위 안내판** · 북행 `north1` s 142.5와 남행 `south1` s 754의 안내판 기둥은 실측 오른쪽 연석에 맞춘다(차로가 2.5 m, 1.8 m 옮겨졌다). 이전에는 차로에서 5.1 m 오른쪽에 섰다.
- **현장 확인으로 남긴 것** · 분홍 안내선은 렌더러 색조 때문에 붉은 주황으로 그려진다(적색 행 모두에 해당). c022 s 63 부근 `exit-n` 분기점은 실제로 흰 얼룩말 무늬 빗금에 주황 드럼이 선 곳인데 모형은 실선 곡선과 풀밭 위 가드레일로 그린다. c028 다리 가장자리는 짙은 강철 빔 방호벽이고 노란·검정 줄은 끝에만 있다. 473814346에는 사진에 보이지 않는 옅은 황갈색 신축이음선이 그려져 있다.
- **보행 육교** · 약 (895, -147)의 c021 s 17 부근(c022 s 691~695)에 계단과 승강기 탑이 있는 보행 육교가 실제로 길 위를 지나간다. OSM 보행길 659474504((918.9, -137.0)에서 (887.6, -150.2))이며, 모형은 이 길을 지면 높이로 평평하게 그릴 뿐이다. `src/world/`에는 육교 모형이 없다(`footbridge.ts`는 강 위 육교다). 지금은 차로 선이 가려진 구간을 이어 그릴 뿐이다. 새로 만들어야 한다.
- **북행 모의 차로** · `NORTH` 모의 차로가 맨 왼쪽 차로에 있다. 오른쪽 차로로 옮기면 `exit-n`의 옆 이동(7.55 m), gok-link의 완화(5.91 m), 23번 버스가 정류장 1429로 들어가는 12.4 m 흔들림이 줄 가능성이 크다. 교통 가지와 함께 정한다.
- **검증 그림** · 모형을 직접 찍은 그림이다. [분리대 가드레일](verification/m4l-daero-median.webp)은 노란 줄 사이의 W빔과 기둥, [IC 위 바닥판](verification/m4l-daero-deck.webp)은 낮은 콘크리트 턱, [곡리3길 좌회전](verification/m4l-daero-gok-top.webp)은 빗금과 분리대가 열린 구간, [남행 5차로 구간](verification/m4l-daero-c021-top.webp)은 분홍 안내선과 화살표, [북행 끝 유턴 구간](verification/m4l-daero-pocket.webp)은 정류장 1429와 열린 분리대, [양산천 위 다리](verification/m4l-daero-bridge-top.webp)는 4+5차로와 분리대 레일을 보인다. 이 여섯 그림은 점선 간격을 바로잡기 전에 찍어 점선 틈이 짧다. 바로잡은 뒤의 점선은 [강 주변 도로](verification/m4l-dash-river.webp)와 [양산대로](verification/m4l-dash-daero.webp)의 위에서 본 그림(왼쪽 이전, 오른쪽 이후)에 있다.

## 고속도로와 IC 실측에서 넘긴 항목

2026년 12월 중앙고속도로지선과 남양산 IC 차로 실측(동·서 본선 c000·c108e·c059·c001, 양산대로 위를 건너는 연결로 c043, 요금소 진출·진입로 c002·c003, 연결로 c036·c040·c042·c048, 회차로 c102·c103, 접속 도로 c055·c063·c113·c114·c141·c146·c126·c105) 단계에서 보았지만 고치지 않은 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.

- **요금소** · c002 s 804~1091과 c003 s 447~736은 연석만 있고 표시와 가로등이 없다. 부스 줄(나가는 쪽 5곳, 들어오는 쪽 3곳과 하이패스), 지붕(c002 s 933~958, 폭 약 37 m), 섬은 주석으로만 남았다. `toll-out`·`toll-in` 모의 차로는 선이 없어 연석 가운데를 따른다. [요금소 위에서](verification/m4l-ic-plaza.webp)와 [진입로 시점](verification/m4l-ic-toll-in.webp)은 모형을 직접 찍은 그림이다.
- **고가와 고가 밑** · 금오로 고가가 c000 s 386~424 위를 지난다([위에서](verification/m4l-ic-geumo-overpass.webp)). c002 s 618~655는 본선(c000) 밑을 지난다([위에서](verification/m4l-ic-viaduct-cross.webp)). 둘 다 가려진 구간은 앞뒤 값을 이었다. 1177509831 바닥판(폭 16.27 m, 시작 (1000, -497.1))은 실측하지 않은 1177509835(c148)의 시작 40 m를 통째로 덮는다. 두 바닥판이 겹치는 곳(`edgeways.py`)은 서로 안쪽에 선 난간을 모두 열고 c148 바닥을 1177509831 높이에 맞춰 한 면으로 이어 그린다([위에서](verification/m4l-ic-fork.webp)). 폭은 줄이지 않았다. 가려진 구간 c002 s 1158~1208과 c003 s 889~918, 강 위 바닥판 아래의 c003 s 337~381도 같다.
- **회차로** · c102와 c103은 시야가 그늘에 가려 ±0.5 m, 입구 부채꼴에서 축이 연석 가운데에서 최대 2.36 m 벗어난다([위에서](verification/m4l-ic-turnaround.webp)). c103의 차로 수 `[0, 2]`는 판단이다(`[0, 1]`도 가능하다). 접속 도로 c126과 c105는 읽을 수 없는 구간(c126 s 12~41, c105 s 0~17과 50~75)을 선 없이 연석 가운데에 두었다.
- **가로등** · 113개를 새로 세웠다. 열린 면에 선 것 둘(275739726 오른쪽 15.1, 206.3)은 실측하지 않은 이음 길과 어귀 때문이다(`OPEN_KERB_LAMPS`). 바닥판 가로등이 난간에 막히면 바깥 면에 다시 세웠다. 남은 둘은 가로등 검사의 허용 목록에 있다. 275739727 오른쪽 172.2는 동쪽 고가 275739734 바닥판 곁(축에서 8.2 m, 반폭 7.79 m)이고 279969682(강변로) 오른쪽 245는 동쪽 바닥판 305952988 밑이다. 실제 바닥판 가로등은 팔이 하나인데 그리기는 둘을 낸다(앞 단계와 같다). 방음벽 쪽 가로등(c048)은 차로 끝에서 3.5 m 뒤에 서는데 생성기의 연석 위치가 1.5~2 m 가깝다. 이전의 일반 고속도로 가로등(높이 8.6 m, 간격 42 m)은 실제 기둥이 아니고 이번에도 바꾸지 않았다.
- **벽과 분리대** · 동·서 사이 분리대는 `divide(…, concrete)`가 두 왼쪽 연석면 가운데에 세우고 x -535~173에서 4.11 m 방음벽을 얹는다(범위는 판독자 메모에서). 바깥 방음벽 표와 c042 벽(s 150 너머, 위치를 못 찾았다)은 키가 없어 옛 하드코딩 표 그대로이고, 분리대 종류는 설정 키가 아니라 x 범위로 고른다. c000 s 0~140의 쌍 분리대(jersey)는 옛 파이프 레일과 낮은 분리대로 그렸다. 램프 `exit-e`가 c042 코에서 옛 동쪽 벽선에서 약 1.4 m 떨어지는 곳은 그 벽 조각을 빼서 가렸다(`screens.ts`). c002 분리대(s 326~780, 1099~1360)는 돌출한 연석 섬(황흑 줄무늬, 붉은 윗면)인데 `median` 키가 없어 따로 그리지 않았다.
- **쌍 바닥판의 가운데** · 마주 보는 두 바닥판의 연석면 사이가 1.2 m보다 좁으면(0.35~0.65 m) 양쪽에 포장과 난간이 설 자리가 없다. 생성기(`clip_twin_decks`)가 그 바닥판 윤곽을 연석면까지 줄여 쓰고, `roadDeck.ts`는 그 쪽에 포장과 난간을 그리지 않는다. 두 면 사이는 `divide()`의 낮은 분리대나 방음벽이 메운다. 305952977과 305952988은 연석면이 최대 0.65 m 겹친다(두 연석의 판독 오차 안). `road_survey.twin_overlaps()`가 가져오는 순간 바닥판 윤곽이 다른 차도에 들어가거나 면이 0.7 m보다 많이 겹치면 두 길과 자리를 대며 멈춘다. `divide()`의 허용도 -1.2 m에서 -0.7 m로 줄였고, c042 코의 4.09 m(EAST 축이 연석 가운데에서 0.79 m 벗어난다)를 받으려고 벌어짐 한도를 4 m에서 4.5 m로 넓혔다. 벽 안에서 한 줄이라도 빠지면 두 길과 자리를 대며 멈춘다.
- **연결로와 본선의 겹침** · 연결로가 본선 연석 위에서 끝나는 같은 높이 면적은 2,383 m²이고(양산대로 단계 1,267 m²) 두 회색이 깜박였다. 본선 띠에 더 센 깊이 오프셋을 주고, 본선과 같은 높이에서 겹친 연결로 점은 3 cm 낮춰 그린다(`transport.ts`의 `sunk`). `tests/test_twin_decks.py`가 면적이 2,400 m²를 넘지 않는지 본다.
- **키가 없는 것** · 흰 갈매기 고어(c000 s 1068~1124, 1478~1556, c059 s 195~262, c001 s 393~485, 655~705, c002 s 60~143, 758~787, 1071~1112, 1520~1567, c036 s 20~101, c040 s 262~345, c042 s 100~146, 320~345, c048 s 237~293), 제한 속도 100·80 표지와 노면 글자, 비스듬한 합류 화살표와 양보 삼각형, 안내판 교량(c000 s 1728.6, 2191, c059 s 239), 반사 말뚝, 하이패스 안내선, 요금 부스와 지붕이다. 주석으로만 남겼다.
- **더 읽어야 할 곳** · c001 s 731~756의 왼쪽 면 단차(1.35 m, 두 판독이 방음벽 윗면과 밑면을 갈랐다), c000 s 1485~1500 오른쪽 연석(램프 바깥 가장자리보다 1~1.5 m 안쪽, 코 완화), c040·c042 코의 연석(10~13 m가 3~8 m 안에 뛴다), c003 쐐기 연석 s 655~675(추정), c001의 짧은 점선 L3(L1 리듬), 서쪽 본선의 강 위 바닥판 줄(판독하지 못해 면에서 이었다), c000 s 840~1000과 1126~1190의 오른쪽 가장자리 선(벽 그림자 안)이다.
- **이음 어긋남** · 램프 시작·끝이 본선 축에서 벗어난 곳은 다음과 같다(생성기가 21 m에 걸쳐 이었다). 37377941이 서쪽 본선에서 1.53 m, 37377948이 동쪽 본선에서 2.27 m, 37377943이 동쪽 램프(305952980)에서 6.43 m(c040의 지도 선이 동쪽 차도를 가로질러 축에서 4.4 m 왼쪽에 있다), 양산대로 이음 892218809 2.0 m, 892218808 2.84 m, 37377942 4.98 m, 468186412 6.95 m. 뒤의 네 곳은 양산대로 쪽 넓힘이다(앞 세 곳은 앞 단계와 같고 468186412는 양산대로 접속이 끝을 7 m 당겨 5.51에서 6.95 m가 되었다). 37377943 쪽은 `join-e`가 `hold`로 동쪽 본선 축에서 오른쪽 3 m 이상에 머물게 했다(아래).
- **코드에 남은 것** · 생성기가 측량 축 끝의 갈고리(659444610 끝 26도, 659444609 시작 12도)를 지도 노드에 붙이며 남긴다. 이 때문에 모의 차로 지그재그 허용 목록에 east 53.8, west-out 25.1(둘 다 강 구간), village-s 19.7, village-n 15.6이 있다. 강 구간 바이트가 달라져서 고치지 않았다. 새 길 `join-w`(21.5)와 `join-n`(16.0)도 허용 목록에 있다(주행선이 없는 램프라 연석 가운데를 따른다).
- **모의 차로** · 동·서 본선은 `edge` 규칙의 주행선이 있어 ne1~3, sw1~3은 왼쪽에서 두 번째 차로, ne-fast·sw-fast는 맨 왼쪽 차로를 따른다(실제 차로 사용은 확인하지 못한 선택). 램프(`exit-e`, `exit-w`, `join-e`, `join-w`, `toll-in`, `toll-out`, `exit-n`, `exit-s`)에는 주행선이 없어 램프 연석 가운데를 따른다. 램프 최소 간격은 exit-e 0.37, exit-n 0.03, exit-s 0.01, exit-w 0.02, join-n 0.31, join-w 0.02, join-s 0.90 m이고 `join-e`는 본선 선을 일부러 가로지른다(-4.22 m). 본선은 차로가 시작하거나 끝나는 고어 곁에서만 점선을 넘는다(서쪽 1177509853 s 100~130, 275739729 s 150~170, 305952977 s 120~190, c001 s 280~320, 동쪽 305952988 s 420~540, 305952980 s 200~270).
- **나무, 교각 발, 건물** · `valley.py`의 나무 정리가 새 바닥판 곁에도 미치고(밸리 나무 17011 → 16995), `outer_streets.py`의 `clear_piers()`가 다른 길의 차도에 선 교각 발을 밀어낸다(048c44b3 435→438, 14272b04 28→25와 56→57). 두 길의 그림은 따로 확인하지 못했다. `district.py`의 건물 하나((1255.25, -632.5))는 동쪽 본선과 8.7 m가 되게 깊이를 21.5에서 16.0 m로 줄였다.
- **검사에 남은 곳** · 차로 검사에서 EAST/WEST 모두 최소 간격은 0.70 m 이상이 되었고(ne-fast 0.70, 나머지 1.40~1.70) 5%는 1.45~1.71 m다. 이전의 0.00 m는 본선 차로가 연석 가운데를 달리던 값이었다.
- **교통** · 8시간 모의 운행은 이전과 같다(통과 146,196회, 순간 최대 453대, 최장 정지 63.2초, 급제동 0, 완료 59,331). 앞쪽 30분 칸이 하나만 1대 다르다. 본선 차로 길이가 최대 3.7 m 바뀌었다. 램프 합류 지점은 `ramp-in-exit-n` 3.01 m, `ramp-in-exit-s` 1.58 m, `into-n-join-n` 1.17 m, 나머지는 1 m 안에서 움직였다(c022 축이 옮겨 간 탓이다).
- **검증 그림** · 모형을 직접 찍은 그림이다. [요금소 위](verification/m4l-ic-plaza.webp), [진입로 시점](verification/m4l-ic-toll-in.webp), [회차로](verification/m4l-ic-turnaround.webp), [금오로 고가](verification/m4l-ic-geumo-overpass.webp), [본선 밑을 지나는 연결로](verification/m4l-ic-viaduct-cross.webp), [분기](verification/m4l-ic-fork.webp). [쌍 바닥판 사이](verification/m4l-ic-twin-median.webp), [c042 코의 방음벽](verification/m4l-ic-wall-nose.webp), [연결로 끝이 본선과 겹친 곳](verification/m4l-ic-ramp-end.webp)도 있다. 그 앞 단계의 [분리대](verification/m4l-express-median.webp)와 [코](verification/m4l-express-nose.webp)도 있다.

## 청운로 동쪽 실측에서 넘긴 항목

2026년 12월 청운로 동쪽 차로 실측(c016 = 488866617 + 275735653, c017 = 170417862 + 800631678, c034 = 659444612, 이음 길 c088·c075·c077·c087 = 659444606·659444607·659444602·659444604) 단계에서 보았지만 고치지 않은 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.

- **트렌치 깊이(다방지하차도 서쪽 입구 단계에서 고침)** · 문틀의 머리보 윗면이 바닥에서 약 8 m, 개구부가 5.0 m라 바닥이 해발 1.6 m(±0.7)임을 사진(`dp-z3`, `dp-z1`, `dp-n4`, `dp-p1`)과 네이버 파노라마 상대 고도가 같이 보여 준다. 옛 "해발 6.2~6.4 m"는 위성 지형 지붕(11.3 m)에서 5 m를 내린 값이었다. 이제 모형의 문틀 바닥은 해발 1.6 m이고 x 860은 2.4 m다. 자세한 것은 아래 다방지하차도 서쪽 입구 항목이다. 포털 벽면 가운데 x 899 너머는 c096·c097의 것이다. [분리대와 난간](verification/m4l-cw-median-obl.webp)과 [고가 쪽](verification/m4l-cw-portal-obl.webp)은 깎기 전 모형 그림이다.
- **분리대에 없는 것** · c016|c017 화단의 나무, 트렌치 속 철망 판과 가운데 가로등 기둥(c016 s 약 711, 736, 761, 786), c016 s 148~150의 충격 흡수 장치, 납작한 띠(s 150~247)의 비스듬한 줄무늬, c017 s 645~653의 빗금 코는 그리지 않았다. [화단 분리대](verification/m4l-cw-via-top.webp)는 나무 없이 풀만 있다.
- **이음 틈** · 659444610과 c016 이음에 두 길 사이 각 2도에서 오는 0.15 m 머리카락 틈이 남았다. c017과 659444609 이음의 점선은 갈고리 때문에 조금 꺾인다. 두 곳 모두 생성기가 끝을 노드에 붙이며 남기는 갈고리 탓이고 생성기를 바꾸면 강 구간 바이트가 달라져 고치지 않았다([그림](verification/m4l-cw-jn-top.webp)은 양산역로 앞 교차로다).
- **c034 · c016 · c017 판독이 흐린 곳** · c017 s 693~763의 나가는 차로 바깥 연석이 칠 안쪽 0.5~1 m일 수 있다(모의가 쓰지 않는 차로). c016·c017 오른쪽 연석은 나무 밑에서 ±0.5 m, 고가 밑 c016 s 598~657과 c017 s 129~182는 앞뒤 값이다. c034 오른쪽 연석 s 262~425와 왼쪽 s 330~405는 나무에 가려 추정이고 정차 구역 끝 s 128~152는 그림자에 가렸다. c075 s 125~169와 c077 s 36~41(왼쪽 연석 단차 -0.4에서 +2.8 m)은 읽은 대로 두었다. c034 시작이 r3(659444609 끝, 659444610 시작)과 0.4~0.8 m 어긋나 Y 이음의 35 m 완화가 이를 받는다.
- **c034 끝** · 경계에 놓은 c034 끝은 축이 연석 가운데에서 1.84 m 벗어나고 c017 끝도 0.69 m 벗어난다. [Y](verification/m4l-cw-y-top.webp)와 [c034 화단](verification/m4l-cw-c034-median.webp)은 모형 그림이다.
- **키가 없는 것** · 자전거 그림(c034 왼쪽 연석 차로 s 160~330, 395~472, 오른쪽 s 118~130, 368~376, 405~409), 정차 구역 글자, 교차로 상자 안의 점선 안내선, c019·c025 북·남쪽 팔의 칠, 신호 기둥과 마스트, c034 s 108~111의 SLOW 빗금 글자, 이음 길의 노란 갈매기(c075 s 118~169, c077 s 6.8~38), 횡단보도(c077 s 38.6~44), 다이아몬드 표지, c075의 양보 표지, 트렌치 벽의 배수구다.
- **옆길 상수** · 범어길 쪽 문의 모의 정지는 실측 연석에서 0.19 m(북서)와 4.21 m(남동) 밖이고 테스트는 0~4.5 m를 받는다. 옆길 상수(결정 6)는 바꾸지 않았다.
- **모의 차로** · 차로 검사의 여섯 직진 차로는 c034 s 0과 s 470(Y 이음과 고정한 경계 끝)에서만 1 m 아래(0.86 m)다. `turn-w`(-7.28 m)와 `turn-n`(-6.32 m)은 옆길 칠을 가로지르게 만들어 음수다. 지그재그 허용 목록의 `east`와 `west-out`이 빠졌다. `turn-w`는 6.5도(1/4 원이라 꼭짓점마다 더 돈다)로 남았다.
- **교통** · 8시간 모의 운행이 전과 조금 다르다(통과 146,097회, 순간 최대 457대, 최장 정지 62.45초, 급제동 0, 완료 59,402; 전 146,196 / 453 / 63.2 / 0 / 59,331). 양산역로 교차 중심이 5.3 m 북쪽으로 옮겨 `west-in` 끝이 (391.33, -333.56)에서 (392.60, -328.40)이 되었고 `turn-w`와 `turn-n`이 길어졌다. 갈래 구간(`west-in`)은 11.8 m에서 11.1 m로 줄었다. 구역별 통과 수가 최대 약 100 움직이고(`into-s` 3,861 → 3,762, `into-sw` 3,882 → 4,000, `gok` 6,622 → 6,517) 모두 살아 있다. 1시간 기준 교통 측정은 합친 뒤 다시 한다.
- **검증 그림** · 모형을 직접 찍은 그림이다. [분리대와 난간](verification/m4l-cw-median-obl.webp), [화단 분리대](verification/m4l-cw-via-top.webp), [Y](verification/m4l-cw-y-top.webp), [c034 화단](verification/m4l-cw-c034-median.webp), [고가 쪽](verification/m4l-cw-portal-obl.webp), [양산역로 앞](verification/m4l-cw-jn-top.webp).

## 메기로·신주로 실측에서 넘긴 항목

2026년 12월 메기로(c008e = 468198769 + 461217748, c007 = 461217749 + 468964982), 신주로(c010 = 668874503 + 668874502), 이음 길 c064·c044n·c044s·c056(659444611·659444613·659444614·659444615) 차로 실측 단계에서 보았지만 고치지 않은 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.

- **c008e 분리대 대역** · s 1001~1040은 펜스가 있는 분리대 자리에 노란 선 한 쌍을 대신 두었다(두 번째 노란 면이 보이지 않았다). 실제 분리대 모양은 그리지 않았다. s 1040~1075는 건물에 가려 앞뒤 값이고 그 위로 1번 출구 기둥 넷이 선다. 기둥 발 1.4 m와 c008e·461217748 연석의 틈은 서쪽 둘 6.2·6.9 m, 동쪽 둘 3.5·3.8 m이고 칠과 연석이 기둥을 지나지 않는 것을 위와 옆에서 모형으로 확인했다.
- **c008e 시작 25 m** · 경계에 고정한 시작 때문에 축이 가운데에서 최대 3.73 m 쏠려 오른쪽 모의 차로가 구분선에 0.12 m(차로 검사 0.26 m)까지 붙는다. 왼쪽 주행선은 s 0~28에서 노란 가장자리선 바깥으로 달려(최대 2.5 m) 선을 s 21쯤 가로질렀다. 가운데 선 한 쌍이 s 15에서야 시작해 생성기가 가장자리선을 가운데 선으로 읽은 탓이다. `m1`의 `pin`으로 s 0~30의 왼쪽 주행선을 바깥 차로 가운데에 박았다. 생성기의 부호 있는 검사(`test_drive_lines_stay_inside_the_outer_line`)가 주행선이 바깥 실선을 넘으면 거절한다. 시작 폭과 축 어긋남(`m1`의 `start`)을 다시 읽으면 박은 값은 필요 없어진다.
- **c010 학교 앞(s 575~650)** · 오른쪽 반이 붉은 어린이 보호구역 포장이고 속도 표시 타원이 있다. 이 구간 가까이에는 로드뷰가 없어 항공사진만으로 읽었고 차로 수는 확인하지 못했다(3 m 차로 셋). 오른쪽 주행선은 두 선(+2.0, +5.1) 사이의 통과 차로(t 3.24~3.58)에 있고 붉은 바깥 차로에는 없다(붉은 차로가 학교 구역인지 버스 차로인지는 사진으로 가리지 못했다). 학교 표시 글자(s 784.5~795)는 그리지 않았다.
- **c044s·c056** · 항공사진에서 흰 그림이 있는 연두색 띠로 보여 자전거길일 가능성이 크다. 로드뷰가 이 구간을 보여 주지 않아 인도 아닌 차로 이음 길로 남겼다. 사진으로 보행로임이 드러나면 c044s s 62~183과 c056 s 0~33을 뺀다. 사용자가 보낸 2026년 1월 로드뷰에서 c044s 시작부는 붉은 띠 횡단보도가 있는 한 차로 찻길이고 방음벽을 따라 멀리 차가 보인다. 갈라지는 곳에는 노란 빗금과 주황 말뚝이 있다(모형에는 키가 없어 그리지 않았다). s 62~183의 연두색 띠는 아직 직접 보지 못했다.
- **c064 학교 쪽 보도** · 사용자가 보낸 로드뷰(2026년 1월)에서 범어고 동쪽 c064는 학교 쪽에 노란 빗금 완충과 주황 말뚝을 두고, 그 너머 초록 벽돌 보도에 가로등과 가로수가 선다. 이제 오른쪽을 s 29.9부터 끝까지 `walk`로 그려 연석 밖에 보도가 이어진다. 항공사진을 1 m에 32 px로 키워 보니 빗금 완충은 s 78~139에서 차로 선 밖으로 1.8~2.5 m였고 연석은 그 바깥에 있었다. 그래서 그 구간 연석을 빗금 바깥 경계로 옮기고 사이를 `hatch`로 칠했다(±0.3 m). 축은 그 구간에서 약 1.2 m 옮겨졌고 길이는 239.2 m에서 238.2 m가 되어 뒤쪽 가로등과 횡단보도의 s가 1 m 줄었다(자리는 6 cm 안). 주황 말뚝과 s 17~32 연석의 노란 칠은 키가 없어 그리지 않았다. 보도는 모형 공통의 회색 포장이고 실제는 초록 벽돌이다. 신주로 s 787~810(c064 s 0~30 뒤)은 c064 시작이 신주로 차도에 겹쳐 열어 두었으므로 아직 보도가 없다. 모형 그림은 [눈높이](verification/m4l-mg-c064-buffer.webp)와 [위에서](verification/m4l-mg-c064-top.webp)다.
- **c007 정지선** · s 523.9의 흰 정지선은 로드뷰(11 m 앞에서 북쪽을 봄)에 보이지 않아 뺐다. 붉은 차선 시작 가장자리일 수 있다.
- **키가 없는 것** · 실측에 있지만 키가 없어 그리지 않은 것: 다이아몬드와 앞 표지 글자, 자전거와 학교 글자, 글자 상자, 점선 회전 안내선(c008e s 570~610, 976~998)과 상자 안내 점선, 4437 정류장의 붉은 갈색 승강 포장과 쉘터, 신호 기둥과 마스트, c008e s 1009~1011.5의 흰 상자, 나무 구덩이, c007 빗금 곁의 주황 말뚝(s 515~537), c064 빗금 완충(s 78~139)의 주황 말뚝, c064의 고어 갈매기(c010 s 790~831의 빗금만 있다), c044s의 보행자 다이아몬드와 섬 삼각형, c056 문 포장과 기둥, 옆길 횡단보도(c019·c025·c084·c067·c020 어귀), c007 s 186~225의 어두운 아스팔트 조각이다.
- **불완전한 신주로 가로등** · c010 가로등은 그림자에 가려 9개만 읽었다(오차 ±1.5~3 m). 메기로 c008e 왼쪽 가로등 후보(s 646.6, 674.5, 711.8, 747, 785.2, 817.4)와 c007 c056 쪽 가로등은 적지 않았다. 신주로 가로등은 옛 반복 배치 33개와 실측 9개(42개, 이전 38개)다. 옛 가로등 38개 가운데 셋은 실측 기둥이 대신하고 둘은 설 곳이 없어 빠졌다. 오른쪽 s 818.3은 빗금 완충 위이고, 왼쪽 s 847.4는 c007(468964982) 차로 안이다. 오른쪽 s 784.3은 되살렸다. 로드뷰로 잡은 이 보도의 실제 기둥은 s 788, 바깥으로 약 3 m에 있어 모형 가로등과 약 4.9 m 떨어진다. 가로등 위치 규칙은 가로수 틀 곁 이동을 옛 그대로 지킨다.
- **신주로 열린 어귀(사진으로 확인)** · 실측 연석이 열려 있어 보도 조각 892개가 817개로 줄었던 곳을 2026년 1월 로드뷰와 항공사진으로 하나씩 보았다. 옆길이면 열어 두고, 보도가 이어지면 되살려 지금은 842개다(가게 63개는 그대로). 되살린 곳은 `sinjuWalk()`의 `lowered` 목록에 이유를 한 줄씩 적었고 연석 자료와 차로는 건드리지 않았다. 위치는 길 `668874502`의 가닥 거리 s이고 오차는 약 ±1.5 m다.
  - 왼쪽(북동) 87~110: 신주1길 네 거리다. 길목에 횡단보도가 있고 보도는 건너지 않는다. 열어 둔다. 다만 모퉁이 보도가 곡선으로 휘기 전 87~90.5와 108.5~110은 되살렸다.
  - 왼쪽 641~663: 아파트 단지 차량 출입구다. 횡단보도와 두 대의 차가 보이고 울타리와 보도가 양쪽에서 끊긴다. 열어 둔다.
  - 왼쪽 670~679와 오른쪽 670~679: 길 가운데 횡단보도가 내려앉는 자리다. 점자 블록과 말뚝이 있고 뒤로 울타리와 학교 앞 보도가 이어진다. 옆길이 아니라서 둘 다 되살렸다.
  - 왼쪽 812.5~840: 소나무 섬 앞이다. 812.5~820은 장식 울타리와 좁은 보도가 이어져 되살렸다(뒤 폭은 모형의 4 m보다 좁다). 820~840은 모퉁이와 횡단보도, 북쪽 이음 길 갈림이라 열어 둔다.
  - 오른쪽 440.5~454.6: 삽량로 네 거리의 서쪽 모퉁이다. 열어 둔다(모퉁이 섬 보도는 연석 기준 조각으로 놓을 수 없다).
  - 오른쪽 545.1~554.7: 어린이 보호구역 보도가 끝나고 아파트 진입로가 갈라지는 곳이다. 열어 둔다.
  - 오른쪽 762.7~840: 옆길은 없다. 762.7~785.5는 보도와 울타리가 찻길 바로 곁에 있어 보도를 놓았다(767.3~776.5는 전에도 비어 있던 곳이라 새로 놓은 것이다). 785.5부터는 모형의 c064 차로가 연석선에 닿는다. 검토에서 항공사진의 c064 화살표와 글자로 보면 실제 c064 차로는 모형보다 1~2.4 m 바깥이라 778~785.5의 보도 조각과 가로등이 실제로는 c064 차로에 걸릴 수 있다는 의견이 나왔다. 현장 대조는 찻길 곁 보도로 읽어 둘이 엇갈리고, 사진으로 아직 가리지 못했다. 787~828은 진짜 보도가 c064 차로 뒤(축에서 약 11~15 m)에 있어 옛 조각을 놓으면 차로 위에 얹히므로 열어 둔다. 그 학교 앞 보도는 모형 어디에도 없다. 828~840은 사진으로 가리지 못했다(불명).
  - 가로등: 오른쪽 s 784.3은 되살렸다(실제 기둥은 약 4.9 m 떨어진 s 788에 있다). 오른쪽 818.3은 빗금 완충 위이고 기둥이 보이지 않아 뺐다. 왼쪽 847.4는 c007 차로 안이라 뺐다(사진은 반대쪽을 보았으므로 이 결정은 차로 자리에 근거한다).
  - 그림: [되살린 오른쪽 보도](verification/m4l-mg-c10-restored.webp)는 오른쪽 762.7~787을 위에서 찍은 모형 그림이다.
  - 보지 못한 곳: 오른쪽 309~337은 전에 보도 11조각과 s 314.6의 점자 블록이 있었는데 실측 열린 어귀라 빠졌다. 횡단보도 두 개가 닿는 자리일 수 있어 사진으로 다시 보아야 한다. 오른쪽 479.5의 한 조각(열린 어귀 442.3~480.3의 끝)도 같다. 왼쪽 312~335, 442~480, 563~573은 전에도 열려 있었고 이번에는 보지 않았다.
- **신호** · 새로 칠한 정지선만 있는 상자에는 신호 기둥을 새로 세우지 않았다. 신호 다섯 곳과 마스트는 전과 같다.
- **신주로 보도와 나무** · `sinjuWalk()`가 실측 연석 옆에 보도, 가게 폭, 격자 틀 30개와 나무 둘레, 점자 블록, 가로등을 다시 그린다(점자 블록은 16곳이다. 전의 14곳과 비교해 오른쪽 314.6이 빠지고 오른쪽 567.4와 670~679 양쪽 횡단보도 자리 둘이 더해졌다. 횡단보도 가운데가 열린 어귀에 걸려도 끝이 닫힌 연석이면 그린다. 정류장 승강장 뒤 보도는 승강장 앞뒤에서 연석 틈이 열려도 그대로 잇는다). 신주로 가로수(종류 7) 30그루가 실측 축을 따라 최대 1.42 m 움직여 손으로 놓은 나무(종류 3~10)의 바이트가 전과 달라졌고 격자 틀은 연석에서 0.5~1.44 m 밖에 선다. 2026년 1월 로드뷰로 가로수 18그루(가게 쪽 11, 학교 쪽 7)를 재어 보니 실제 줄기는 연석에서 0.35~1.4 m이고, 새 위치의 평균 오차(0.52 m)가 옛 위치(1.14 m)보다 작아 나무 검사는 신주로 선택지(`--kind7-follows-axis`)로 통과한다. 다만 가게 쪽 s 343~447과 536~550에서는 새 위치가 실제보다 0.4~0.8 m 가게 쪽이다. 격자 틀에서 가게까지 최소 간격은 4.157 m이고 시험의 바닥을 4.5에서 4.1 m로 낮췄다(나무 위치는 0.1 m 단위로 저장된다). 한 가게 앞(s 405~411)에서 잰 줄기와 벽 사이는 4.4~6.4 m라 옛 4.5 m를 확인하지도 뒤집지도 못한다. 가로수가 실측 축을 따라 옮겨지는 것은 사용자가 승인했다(2026-12-16). 실제 줄기와 어긋난 간격(길 방향 1~7 m), 실제로는 나무가 없는 세 자리(가게 쪽 s 427.1과 447.4, 학교 쪽 447.57은 삽량로 교차로 아스팔트 위)와 연석 기준 배치는 가로수(V03) 작업에서 고친다.
- **c007 서쪽 연석 곁의 쐐기** · c064가 c007에 붙어 달리는 (-414, -365) 곁에 연석 쐐기와 주름진 아스팔트가 보인다. 이음 길 지오메트리에서 오는 것이다.
- **c020 동쪽 횡단보도** · 실측 횡단보도(way s 481~488)가 왼쪽 보도 위로 약 4 m 올라온다. 실측 자료라 고치지 않았다.
- **횡단보도 위치** · 실측 횡단보도는 문(gate)보다 4.9 m 앞에 있고 모형의 줄무늬 가운데는 정지선 앞 약 6 m다. 자료 `sinju-road.json`의 건널목은 옛 지도 위치 그대로다.
- **옛 노란 가장자리선** · `paintSinju`의 옛 노란 가장자리선은 실측이 칠을 정하므로 다시 그리지 않았다.
- **옆길 어귀** · c037과 c045는 이 차분에 없어 c008e의 옆길 어귀 둘은 열려 있다.
- **정류장** · 4484 승강장을 way s 302.12에서 299.0으로 옮겨 정류장 버스가 실측 정지선 뒤에 서게 했다(버스 정보 시스템 위치에서 7.3 m, 시험 허용 7.5 m). 4437은 승강 포장을 그리지 않았다.
- **교통** · 8시간 모의 운행은 통과 146,572회, 순간 최대 456대, 최장 정지 63.2초, 급제동 0, 완료 59,396이다(전 146,097 / 457 / 62.45 / 0 / 59,402). 문 위치가 `sinju-se` 434.302 → 431.322, `station-square-megi-n` 1124.418 → 1125.517, `station-square-beomeo-se` 712.339 → 710.046으로 움직였다.
- **검증 그림** · 모형을 직접 찍은 그림이다. [c008e 분리대 빗금 상자](verification/m4l-mg-c8-box.webp), [c008e 유턴 차로](verification/m4l-mg-c8-uturn.webp), [c010 어린이 보호구역](verification/m4l-mg-c10-school.webp), [신주로 가게 거리](verification/m4l-mg-c10-shops.webp), [c007·c010·c064 Y](verification/m4l-mg-y.webp), [역 광장 곁 횡단보도](verification/m4l-mg-court.webp)다.

## 네 차로 길 실측에서 넘긴 항목

2026년 12월 범어로(c019 = 672601505), 양산역2길(c076 = 229418546), 금오15길(c038 = 255562453), 남양산길(c026 = 469363025 + 469363027) 차로 실측 단계에서 보았지만 고치지 않은 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.

- **양주동 뒷길 c027(229418540 + 471714701, 사용자 승인 2026-12-17)** · 사용자가 종류 4 손으로 놓은 나무 한 그루((270.1, −594.4))의 지면 높이 1 cm 재맞춤(−1.53 → −1.52, x·z 그대로, 길 끝에서 47 m)을 허용해 이 길을 만들었다. 실측 폭이 7.78 m와 7.04 m라 `test_yangju_school_frontage`의 471714701 줄을 (2, 6.2)에서 (2, 7.04)로 고쳤다(시험 파일에 사용자 승인 주석). 나무 검사(엄격)는 종류 3~10 101그루 가운데 이 한 그루의 y만 다르고(직접 비교로 확인) 길 안의 나무는 4그루 그대로다. 절차 변경 나무는 숫자만 적는다(종류 0 이동 14,721, 종류 1 1,006, 종류 2 1,013, 전체 39,568 → 39,465). 골짜기 파일 둘은 바이트까지 같고 바깥 길 파일은 R1의 세 숫자(경로 295 시작, 425 시작·끝)만 다르다. 모의 길(`mobility.json`)은 `yangju-e`, `yangju-w` 두 경로의 높이만 0.01 m 달라진다.
  - 옛 모형과 비교(R5): 옛 모형은 이 길에 가로등, 포장 보도, 횡단보도, 정류장이 없었고 노란 가운데선 하나만 끝까지 이어졌다. 처음에는 잃은 시설물이 가운데선 조각뿐이라 보았으나, 양주로 471832255의 연석·보도·가로등 손실이 더 있어 다음 항목에서 바로잡았다. 어귀 상자 s 168~187(c027 서비스도로 어귀)과 s 403~447(사거리)은 항공사진에 상자 안 가운데선이 없어 끊은 채 둔다. 끝 중립 구간(s 635~658)은 c023 쪽 어귀 상자라 선이 없다. 붉은 턱 구간 s 281~310에서는 옛 모형이 가운데선을 곧은 선으로 이었다. 새 모형은 아래처럼 항공사진 호를 따라 이었다.
  - 양주로 471832255(R5, 바로잡음): c027의 실측 폭이 사거리 모퉁이에서 27 m까지 나팔처럼 벌어져 이 폭의 발자국이 양주로의 연석 열림을 약 31 m(구간 30~39, x 207.8~239)로 넓혔고, 그 바람에 어귀 곁의 연석, 보도, 가로등이 빠졌다(구간 33~36이 옛 6.3 m 대신 열림). 항공사진은 모퉁이가 좁고 서쪽 갈래 노란 횡단보도(x 약 208~215)가 양쪽 연석의 보도 위에 놓임을 보여 준다. 그래서 `pipeline/profiles.py`의 `exclusions()`가 이 길에서 진짜 어귀 x 약 216.5~231.5 밖(x 200~239)의 연석 열림을 거두어 옛 모형처럼 닫는다(구간 33~36, 곧 x 217.8~230.4는 열린 채이고 옛 6.3 m보다 넓은 진짜 어귀다). 양주로 동쪽 x 229.3 뒤는 양주로 전용 보도 그리기가 맡는다. 이 길의 다른 연석 값은 옛 모형과 같다(x 239 이후는 손대지 않음). 줄어든 것: 옛 보도 조각과 가로등은 모두 되살아났다. 남는 제거는 없다. 그림: [양주로 어귀 앞(왼쪽)과 뒤(오른쪽), 낮](verification/m4l-fl-finishfix-yangju.webp). 밤 그림은 로컬 작업물이다.
  - 솟은 붉은 턱(s 290~310, 두 노란 횡단보도 사이): 항공사진과 2026-01 로드뷰 둘에서 두 횡단보도 사이 노면 전체가 붉게 칠해져 있고 얇은 노란 가운데선이 그 위를 호로 지난다. 옛 모형에는 붉은 칠이 없었다. 새 모형은 붉은 칠(s 290.4~305.6, 연석에서 연석까지)과 항공사진을 읽은 노란 호(가운데에서 최대 3.3 m 왼쪽, 굽이에서 모형 축이 실제 길 가운데에서 벗어난 만큼)를 더했다. 턱은 칠로만 나타내고 높이는 올리지 않았다(열린 항목). 굽이에서 실제 길이 모형 차도보다 왼쪽으로 치우쳐 있어 호가 왼쪽 연석 가까이 그려진다(열린 항목).
  - 시작(s 0~13)과 학교 앞(s 20~170): 모형 그림을 로드뷰와 항공사진에 견주어 횡단보도, 정지선, 붉은 막대, 보도가 맞는 것을 확인했다.
  - 열린 항목(옛 모형에도 없던 것이라 잃은 것은 아니다): ① 양쪽 연석을 따라 노란 가장자리선(왼쪽은 두 줄, 오른쪽은 한 줄)이 있다(로드뷰). 연석에서 0.3~0.4 m라 쓰지 않았다. ② s 187~220에 가운데 말뚝 분리대와 붉은 차선 칠이 있다(로드뷰). 칠하지 않았다. ③ 서비스도로 어귀(s 177)의 노란 횡단보도(항공사진)와 사거리(s 425)의 이중 노란 횡단보도, 붉은 접근 띠(항공사진)는 옆길 쪽이라 쓰지 않았다. ④ 붉은 턱의 높이와 굽이의 모형 길 위치.
  - 그림: 수리 설정 이전과 이후, 낮 14시와 밤 21시 모형 그림은 위의 검증 그림 [양주동 붉은 턱](verification/m4l-fl-c027-table.webp)이다. 사진과 항공사진은 저장소에 넣지 않았다.
  - 보류가 풀렸다: 설정 보관본 `cfg/f4.held-gate1.py.txt`는 기록으로 둔다. 금오13길 c029, 범구로 c025, 양산역로 c023, c053, 범구6길 c083은 사용자의 나무 규칙으로 이번에 만들지 않았다.
- **어귀 곁 보도 조각(마무리에서 항공사진 띠와 사진으로 확인, 바로잡음)** · 그려진 보도(걷는 줄에 닫힌 가장자리를 더한 것)는 이 가지의 첫 빌드에서 c019 왼쪽 583.1 → 539.2 m, 오른쪽 575.4 → 544.9 m, c038 왼쪽 367.8 → 324.5 m, 오른쪽 347.9 → 297.4 m였다. 연석 바로 뒤 0~2.6 m를 연석을 따라 펼친 항공사진 띠(모형 횡단보도와 s 정렬을 약 0.3 m로 맞춤)와 연석 상태를 얹은 로드뷰를 장소마다 보았다. 결론은 이렇다. 빠진 곳 가운데 약 35 m(스무 곳)는 모퉁이 보도가 아니라 실제 어귀 안의 아스팔트나 횡단보도였고 옛 모형이 거기에 보도를 그린 것이 틀린 것이었다. 앞서 마무리 쪽에서 "모두 어귀 곁"이라 적은 것은 틀렸다. 지도의 횡단 보행로 886654783(우미린 진입로)과 886654780(반도 진입로)이 되살린 띠를 가로지르기도 했다. 그래서 되살린 범위를 항공사진 띠에서 읽은 모퉁이까지로 줄이고, 어귀 아스팔트 위에 놓인 범위는 거두어 연석을 열어 둔다.
  - 지금 `src/world/loweredKerb.ts`의 `loweredKerb`는 c019 11곳 23.7 m와 c038 7곳 43.4 m를 되살린다(그 가운데 `seen: false`, 사진에는 보도가 있으나 끝을 읽지 못해 옛 보도를 지킨 곳: c019 2.3 m, c038 25.8 m, R5). 그려진 보도는 c019 왼쪽 548.8 m(옛 583.1), 오른쪽 558.5 m(옛 575.4), c038 왼쪽 342.3 m(옛 367.8), 오른쪽 323.3 m(옛 347.9)이다. [시험](../tests/lowered-kerb.test.ts)은 되살린 범위가 횡단보도 줄무늬, 정지선, 정류장 틈, 모의 차로뿐 아니라 이 길을 가로지르는 지도의 횡단 보행로 위에도 얹히지 않는지 본다.
  - 연석을 열어 둔 곳, 어귀 안(R5: 항공사진 띠가 어귀 아스팔트나 횡단보도를 보여 준다. 띠 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다): c019 672601505 왼쪽 125.6~129.1(반도 진입로, 횡단 보행로 886654780, 띠 BL)과 136.6~139.2(나머지 139.2~140.1은 되살림), 오른쪽 119.6~125.1(범어1길 횡단보도, 띠 BR), 왼쪽 327.2~333.8(우미린 진입로, 횡단 보행로 886654783, 띠 EL, 진입로 폭은 모형 7 m가 아니라 약 13 m)과 340.8~341.6, 오른쪽 329.2~333.8과 340.8~343.1(옆길 469351064의 횡단보도, 띠 ER), 왼쪽 482.1~488.9와 오른쪽 482.1~488.9(범어2길 횡단보도와 나팔, 띠 HL·HR), 왼쪽 496.7~498.7과 오른쪽 496.7~498.2(범어2길 어귀 가장자리, 띠 HL·HR), 왼쪽 650.3~651.9(횡단보도가 650.4에서 시작, 띠 IL), 오른쪽 654.7~657.0(나팔, 띠 IR). c038 255562453 왼쪽 97.8~99.7과 오른쪽 97.8~99.7, 오른쪽 107.5~108.8(단지 문 앞 아스팔트와 횡단보도, 띠 JL·JR), 왼쪽 306.2~311.6과 319.5~322.6(단지 문 앞 아스팔트, 띠 KL), 오른쪽 385.9~391.5(금오16길 사거리: 연석 뒤 0~5 m가 모두 사거리 아스팔트이고 횡단보도는 약 5.3 m 뒤에서 시작, 띠 LR). 확인 못 한 것(c019 오른쪽 119.6~125.1과 654.7~657.0, c038 왼쪽 306.2~311.6)도 항공사진 띠에서 아스팔트가 읽혀 열어 둔다.
  - 연석을 열어 둔 곳, 횡단보도 줄무늬가 연석을 1 m 넘게 넘음(줄무늬를 연석까지 줄이면 사진에서 벗어난다. 로드뷰에는 모퉁이 보도가 있으나 줄무늬 끝도 사진에 맞게 읽힌 것이라 둘 다 옳을 수 없어 열어 둔다): c019 왼쪽 394.2~400.7(줄무늬 394.56 블록이 연석을 0.9~1.3 m 넘음), 437.0~437.6(2.3 m), c038 왼쪽 298.5~306.2(1.4~1.5 m), 322.6~329.6(0.9~1.2 m), 오른쪽 92.9~97.8과 108.8~117.3(2.9 m, 줄무늬가 보도 위로 이어지는 자리), 379.1~385.9(항공사진 띠에서 연석 뒤 2.6 m까지 아스팔트).
  - 줄무늬와 정지선 끝을 연석까지 줄여 되살린 곳(1 m 이하, 0.05 m 반올림, 끝은 연석에서 0.1 m 안쪽): c038 왼쪽 줄무늬 93.3~97.4의 왼쪽 끝 0.7 m(설정 -6.6 → -5.9)와 보도 95.5~97.2 되살림, c019 왼쪽 정지선 s 345.24의 끝 0.7 m(설정 -8.0 → -7.3)와 보도 341.6~345.6 되살림. 줄무늬는 연석까지 이어지고 길이 변화는 1 m 이하다. 설정은 `cfg/f1.py`·`cfg/f2.py`이고 이전 것은 `.before-finishfix.py.txt`로 두었다.
  - 옛 설명의 바로잡음: 옛 문서가 c038 오른쪽 손실에 정류장 5169 틈 15.5 m가 있다고 적은 것은 틀렸다(5169는 s 209.8). 또 "다른 지도 길과 겹침이 없다"는 말도 틀렸다(위 두 횡단 보행로).
  - 되살리지 않은 곳(옛 모형에는 있었다): ① 정류장 틈 가장자리(c019 왼쪽 154.6~156.2, 172~174.9, 308.5~309.8, 오른쪽 168.1~168.9, 312.3~313.1, 모두 1~3 m): 로드뷰에서 쉘터 뒤로 보도가 이어지지만 그 자리는 승강장 단이 그리는 자리라 따로 놓으면 승강장 위에 얹힌다. ② 실측 횡단보도 줄무늬가 보도 띠(연석 + 0.3 m)까지 나오는 곳(c019 왼쪽 394.2~400.7, 437~437.6, c038 왼쪽 95.5~97.8, 298.5~306.2, 322.6~329.6, 오른쪽 92.9~97.8, 108.8~117.3, 379.1~385.9): 사진에는 줄무늬 끝에 모퉁이 보도가 이어지지만 실측 줄무늬 끝이 연석 밖으로 0.2~0.9 m 읽혀 있어 보도를 놓으면 칠 위에 얹힌다. 열린 항목이다(줄무늬 끝을 연석에 맞추면 되살릴 수 있다). ③ c019 왼쪽 344.9~345.6: 정지선 행과 겹친다.
  - 사진에 보도는 보이나 끝 위치를 읽지 못해 옛 보도를 되살리고 확인 못 함으로 표시한 곳: c019 오른쪽 119.6~125.1, 654.7~659.3(합 10.1 m), c038 오른쪽 91~92.9, 117.3~118, 298.5~311.6, 319.5~329.6, 왼쪽 306.2~311.6(합 31.2 m). 목록의 `seen: false`다.
  - 이 항목의 앞 판은 c038 오른쪽 빠진 곳에 5169 정류장 틈 15.5 m가 들어 있다고 적었으나 틀렸다. 빠진 54.8 m는 모두 사거리와 단지 진입로 곁이다(5169는 s 209.8이고 새로 생긴 4.3 m만 그 틈 가장자리다).
  - 그림: [범어로 s 337 곁](verification/m4l-fl-finish-c019-corner.webp)과 [금오15길 s 314 진입로](verification/m4l-fl-finish-c038-gate.webp)의 전(왼쪽)후(오른쪽), 위가 낮 아래가 밤이다.
- **삽량로 상자의 오른쪽 정지선 행(마무리에서 고침)** · 범어로 s 약 11.1~12.0의 정지선 행이 짧았다(왼쪽 끝이 가운데 겹노란선 안쪽 0.3 m, 오른쪽 끝이 오른쪽 노란 가장자리선에서 1.1 m 앞). 로드뷰 `ra-w1`은 실제 선이 가운데 줄의 오른쪽 노란 줄에서 오른쪽 노란 가장자리선까지 닿는 것을 보여 준다. 행을 [t 2.09, 5.19]로 고쳐 두 끝이 선에서 0.04 m와 0.08 m 안에 든다(허용 0.15 m). 문 `beomeo-sap-beomeo-se`의 sM은 11.36으로 그대로다(11.358). [그림](verification/m4l-fl-finish-stoprow.webp)은 고친 뒤 모형의 낮(왼쪽)과 밤(오른쪽)이다.
- **손으로 그린 횡단보도 줄무늬(승인 필요)** · `beomeo-sap` 신호 문 둘의 손으로 그린 줄무늬 13개(s 28~32와 60~64 둘레)와 금오15길 학교 쪽·은행 쪽 줄무늬(c011 문 둘의 겹친 줄무늬 포함)를 그리지 않는다. 규칙은 `gateMarks.ts`에 있다: 정지선 행이 있는 문(`kerbM`)은 칠이 실측이라 손 줄무늬가 없고, 정지선 행이 없는 학교·은행 쪽 문은 측정한 횡단보도가 정지선 위나 앞(진행 방향)으로 12 m 안에 있을 때만 줄무늬를 거둔다(전에는 뒤쪽까지 거리만 보았다). 지금 손 줄무늬를 거두는 문은 `into-bank-rivera`, `into-bank-bank-approach`, `geumo-south-geumo15-e` 셋이고 `tests/gate-marks.test.ts`가 이 목록을 못 박는다. 측정한 횡단보도 위에 걸리는 손 정지선은 그리지 않고 큐가 횡단보도 위에 서게 한다(지금 그런 문은 없다. 금오15길 정지선은 횡단보도 뒤 s 386.9에 남는다. 아래 "모양이 맞지 않는 곳"). 실측 횡단보도(c019 s 13~19.5와 65.2~71.5, c038 s 377~385)가 대신한다. `beomeo-sap`의 손으로 그린 정지선은 이제 없다: 삽량로 상자의 로드뷰가 횡단보도 앞 정지선(오른쪽 s 10.8, 왼쪽 s 75.2, ±0.7 m)을 보여 주어 정지선 행 둘을 더했고 두 문이 거기에 붙는다(25.573 → 11.36, 637.25 → 630.499; 문 둘 다 `kerbM`/`halfM`을 얻어 `streetkit.ts`는 손으로 그린 줄을 그리지 않고 신호 기둥은 연석 + 0.65 m에 선다). 사진 확인(결정 11, 1 m 넘게 옮긴 문 모두): 삽량로 상자 `beomeo-sap-beomeo-se`(−14.2 m)와 `beomeo-sap-beomeo-nw`(−6.8 m)는 로드뷰 두 장씩에서 정지선이 횡단보도 앞 2.2 m와 3.6 m에 있다. c034 상자 `beomeo-beomeo-se`(−4.48 m)와 `beomeo-beomeo-nw`(−10.0 m)는 사진에서 정지선이 횡단보도 앞에 있고 `station-square-beomeo-se`는 −2.5 m(3 m 아래)다. 교통 가지에 넘김: 두 문의 큐 자리가 바뀐다.
- **노란 연석 가장자리선(승인 필요)** · 범어로와 금오15길의 옛 흰 가장자리선이 연석에서 0.2 m 안쪽 노란선으로 바뀐다. 로드뷰에서 양쪽 연석을 따라 노란선이 보였다. 양산역2길의 옛 노란 가운데선 하나는 s 34~53(옆길 어귀 708707048), 60~85.3(솟은 횡단보도의 포장), 141~162(c023 사거리)에서 빠졌다. 로드뷰가 s 85~141의 가운데선을 보여 주어 그 구간은 되살렸다(추정, ±0.5 m). 서쪽 어귀 가장자리의 범어로 접근부 s 0~13에는 노란 줄 한 쌍(겹노란선), 왼쪽의 흰 점선 하나, 노란 가장자리선을 그렸다. 로드뷰는 거기에 말뚝 분리대도 보여 주지만 자료에 `median` 키를 쓰지 않아 말뚝 분리대는 그리지 않았다(열린 항목, 아래 "현장 확인으로 남긴 것").
- **칠하지 않은 가운데선(승인 필요, 사진에도 없거나 읽히지 않은 곳)** · 옛 모형은 길 전체에 가운데선을 그렸다. 로드뷰가 보여 주는 곳은 되살렸다(양산역2길 s 85~141, 남양산길 s 38~62·125~133·250~263.7, 범어로 s 0~13). 남은 곳은 사거리 상자나 어귀 안이라 칠하지 않았다: 양산역2길 s 34~53(옆길 어귀 708707048)·60~85.3(솟은 횡단보도 포장)·141~162(c023 사거리), 남양산길 469363025 s 143~161(c031 상자), s 264~296과 469363027 s 0~37(c006 사거리), 469363027 s 169.0~190.0(21 m: c053 어귀의 왼쪽 옆길과 오른쪽 서비스 도로가 만나는 작은 사거리다. 항공사진에는 그 안에 가운데선이 없고 흰 점선 안내만 있어 되살리지 않았다. 자료의 가운데 노란 줄은 s 169.0에서 끝나 190.0에서 다시 시작하고, 181.7에서 시작하는 노란 줄은 오른쪽 연석 곁이라 가운데선이 아니다. 앞 판에는 169~182로 적혀 있었다). 범어로 서쪽 접근부 s 0~13의 오른쪽 흰 실선 차선(로드뷰에는 보이지만 읽은 오른쪽 연석 +5.6과 맞지 않아 자리를 못 정했다)도 그리지 않았다. 전후 그림은 [양산역2길](verification/m4l-fl-c076-top.webp)과 [남양산길](verification/m4l-fl-c026-eye.webp)이다.
- **`pavedStreets`** · `roadDeck.ts`의 포장 목록에 672601505와 255562453을 더했다. 목록이 없으면 보도가 맨땅 띠가 된다. `tests/paved-streets.test.ts`가 네 차로 길 가운데 걷는 줄과 `drive`를 함께 가진 길이 이 목록에 있는지 검사한다.
- **추정한 것** · 가로등은 c019 32개(옛 31개를 옮기고 읽은 s 293.4 하나를 더했다. 기둥을 읽은 것은 s 193.3, 293.4뿐), c038 22개(모두 추정, ±10 m, 횡단보도와 사거리 안의 세 쌍은 115.1 → 120.0, 228.0 → 224.0, 299.6 → 295.5로 옮김), c026 여섯(±3 m)이다. 가려진 구간(c019 s 72~197)의 주행선은 앞뒤 값으로 이었다. c019의 `S` 화살표 넷(s 391.0과 448.2 둘레)은 옛 건널목 화살표를 옮긴 것이라 차로 가운데는 추정이다. 가로등은 사진에서 읽을 수 없는 곳은 옛 반복 배치 자리를 지켰고 어느 것도 차도나 어귀에 걸리지 않았다.
- **테스트를 고친 곳** · `buses.test.ts`의 문틈 한계는 4430 하나만 −0.023 → −0.03이고(문이 0.025 m 넘는다), 몸체 한계는 호출 4431의 way s 277~293에서만 −0.25다(왼쪽 연석 주머니에서 *나올* 때 몸체가 연석 밖으로 최대 0.21 m 넘친다: way s 284.9, 정류장 뒤 11 m. 들어갈 때가 아니다). 나머지 호출과 자리는 0을 지킨다. `bus.ts`의 나옴 동작은 교통 가지의 몫이다, `traffic.test.ts`의 보도 너비 `walk > 15`를 `> 2 * (half + 1.39) - 0.2`로, `test_mobility.py`의 c019 핀(폭 13.07, 최소 10.65, 최대 22.29; 처음에는 연석이 읽은 면보다 0.2 m 바깥이라 13.47, 11.01, 22.68이었다)과 가장자리 검사, `test_scene.py`의 `test_entrance_paths`(금오15길)와 `test_east_yards`(남양산길)가 공칭 폭 대신 실측 `footprint()`로 잰다. 나무 검사와 `test_city_bus_stops`는 고치지 않았다.
- **키가 없는 것** · 실측에 있지만 그리지 않은 것: c019 상자(c020·c049·c034 어귀)의 자전거 그림, 타원, 글자, 점선 안내선, s 456~473의 파란 버스 차로 칠과 c034의 붉은 띠, c076 다이아몬드와 주차 표시, 신호 마스트. 정류장 4704와 5169 차로의 파란 버스 상자는 코드를 찾지 못했고 그림에서는 그대로 남았다.
- **모양이 맞지 않는 곳** · 금오15길 정지선: 실제 정지선(s 373.5)은 신호 문(s 386.9)보다 13.4 m 앞이다. 문이 정지선을 쓰지 않아(정지선 행 없음) 손으로 그린 정지선이 횡단보도 뒤에 남는다. 남양산길 c026 s 254 둘레 어귀 포장이 세차장 659461985에서 0.08 m이고, 오른쪽 아스팔트 밖은 턱 없는 콘크리트 주차장이라 연석을 아스팔트 가장자리에 두었다.
- **땅 면과 바깥 길(`outer-streets`)(주 대화 결정으로 받아들임, 2026-12-17)** · 길 하나를 바꾸면 그 둘레의 땅 면이 그 길의 연석 표본으로 다시 풀린다. c076은 도시 북쪽 경계에 있어 이 둘레가 바깥 길까지 닿는다. 그래서 `height.bin.gz`는 c076에서 약 60 m 안의 757칸이 최대 0.08 m 움직이고, 9 m 안의 도시 길 여섯(708707047, 494397261, 494396017, 494397260, 494688131, 493371094)의 높이가 최대 0.05 m 달라진다. `outer-streets.json.gz`는 숫자 셋만 0.01~0.03 m 다르다(경로 295의 시작 −0.95 → −0.96, 경로 425의 시작 −1.00 → −1.02와 끝 −0.99 → −1.02). 바깥 길은 땅을 따라가므로 c076의 노면에 다시 맞춘 것이 아니라 땅 면이 바뀐 결과다. 평면은 그대로이고 `valley`와 `valley-low`는 바이트까지 같으며 손으로 놓은 나무는 움직이지 않았다. c076만 빼고 f1·f2·f3을 돌리면 `outer-streets.json.gz`가 개발 가지와 같다.
- **교통** · 8시간 모의 운행(시드 42)은 통과 145,736회, 순간 최대 458대, 최장 정지 64초, 완료 59,278, 급제동 0이다(전 146,572 / 456 / 63.2 / 0 / 59,396). 병합 가지의 `pastStop` 고침을 얹은 상태에서 잰 숫자다. 고침 없이는 급제동이 1이다. 원인은 차로 자료가 아니라 모의의 잠복 결함이다. 변경한 길에서 1,100 m 떨어진 신호 없는 합류 문 `into-s-south2`에서 앞차 속도가 3.6 m/s 밑으로 떨어지는 순간 `boxed` 판정이 켜져 정지선 0.74 m 앞의 차(2.48 m/s)가 한 걸음에 멈춘다(49.7 m/s²). 변경 전 가지도 시드 1에서 같은 급제동 1회가 난다(길 하나를 바꾸면 8시간 난수열 전체가 움직여 시드 42에서 드러났을 뿐). 고침(`pastStop`: 4.6 m/s²로 0.83 m 여유 안에 더는 설 수 없는 차는 늦게 뒤집힌 `boxed`·`clearing` 판정을 따르지 않는다)은 `src/sim/traffic.ts`의 한 줄이고 별도 커밋으로 먼저 들어간다. 그 커밋만 얹은 dev는 dev와 같은 숫자(146,572 / 456 / 63.2 / 0 / 59,396)를 낸다. 문이 `beomeo-beomeo-nw` 269.511 → 259.546(−9.96 m)과 `beomeo-beomeo-se` 398.088 → 393.606(−4.48 m)로 움직인 것은 실측 정지선(c019 s 445.3과 393.2)에 붙었기 때문이다. 삽량로 상자 두 문은 위 줄무늬 항목에 있다.
- **신호 기둥** · 정지선 행이 없는 실측 길의 문도 기둥을 실측 오른쪽 연석에서 0.65 m 뒤에 세운다(`gateMarks.ts`의 `rightKerbOf`). 전에는 `beomeo-` 차로의 문이 고정값 3.18 m에 기둥을 세워, 삽량로 상자가 열리는 자리에서 기둥 밑이 실측 차도 안 1.48 m에 있었다(수리 A에서 상자 두 문이 정지선 행을 얻어 `kerbM + 0.65`를 쓰게 되며 이미 풀렸다). `tests/gate-marks.test.ts`가 실측 길 위 모든 신호 문의 기둥 밑이 실측 차도 밖인지 검사한다. 예외 하나: 양산대로 원형 교차로의 `gok-daero-n`은 이 가지가 바꾸지 않은 문이고, 이 검사의 반폭 잣대로 3.3 m 안쪽에 선다(원형 교차로라 차도가 띠가 아니다). 열린 항목이다.
- **양산대로 원형 교차로의 신호 기둥 둘(열린 항목)** · `gok-south3`: 수리 B의 규칙(`gateMarks.ts:182-183`, 정지선 행이 없는 실측 길의 문은 기둥을 실측 오른쪽 연석 + 0.65 m에 세운다)이 양산대로(1500221266) 위의 이 문에도 닿아 기둥 밑이 바깥으로 3.39 m 움직였다(양산대로 반폭 안 2.72 m → 바깥 0.68 m, 신호등 팔이 3.39 m 길어짐, 신호등 머리는 같은 자리). 전(왼쪽)후(오른쪽)와 낮·밤 그림은 [여기](verification/m4l-fl-finish-gok-mast.webp)다. 모형의 연석에는 맞는다. 다만 로드뷰(2026년 1월)와 항공사진은 이 문 곁 서쪽에 신호 기둥을 보여 주지 않는다(가로등과 붉은 자전거길뿐이고 신호등은 더 먼 교차로 팔에 있다). 모형의 이 정지선 자리 자체가 사진으로 확인되지 않아 팔이 3.4 m 긴 것이 틀렸는지 맞는지는 가리지 못했다. 항공사진의 실제 연석은 모형 연석보다 약 2.4 m 동쪽이라 실제로 기둥이 있다면 옛 위치와 새 위치 사이일 것이다. 고친다면 이동을 1 m로 제한하거나 이 규칙을 이 가지가 실측한 길에만 쓴다. `gok-daero-n`: 170417855 위에서 3.31 m 안쪽에 서는 기둥은 이 가지 이전부터 있었고 이 가지의 바깥이다(위 "신호 기둥"의 예외).
- **현장 확인으로 남긴 것(열린 항목)** · 모두 옛 모형에도 없던 것이거나 실측 밖의 일이라 잃은 것은 아니다. 범어로 s 약 100~330과 s 0~13에 검은 노란 말뚝 분리대가 있다(로드뷰 4704, 4430, 4431, 4705 부근, 모형에는 겹노란선만 있다). 범어로 s 0~13 오른쪽 흰 실선 차선(위). 범어로 s 560~570 왼쪽: 로드뷰는 좁은 보도, 나무 띠, 울타리 친 공터인데 모형은 더 넓은 보도와 풀밭이다(연석선은 맞는다). 남양산길 469363027(체인 s 259~661)에는 가로등이 없다: 휘어진 팔 기둥이 오른쪽 연석 뒤 4 m 넘게 서 있어 가로등 행(연석 + 0.75 m)으로 놓지 못했다(s 약 604, 443, 416). 남양산길 s 약 243~250(x 약 681, z 약 −228)에는 항공사진과 로드뷰가 보여 주는 옅은 자갈 포장의 솟은 횡단보도를 그리지 않았다. 남양산길의 서비스 도로 663391183은 469363027 s 210.8에서 만나는데 `kerb` 구간(190.3~218.8)의 열린 곳은 s 208.0~211.5뿐이라 도로 폭 4.2 m보다 좁다. 읽은 열린 구간 218.8~231.8이 항공사진의 주차장 입구와 맞아 지도 도로 끝이 약 8 m 어긋난 듯하다. 금오15길 학교 쪽 사거리 상자 안에 항공사진은 점선 회전 안내선을 보이나 모형은 평평한 회색 상자다. `OPEN_LAMPS`의 (279969682, 왼쪽, 754.5) c011 가로등은 금오15길 어귀 안 0.35~0.4 m에 서 있다(가로등이 아스팔트 위): c011을 다시 고칠 때 옮긴다. `treegate.py`는 나무 수 합계만 비교하고 −0.3 m 완충이 있어, 한 그루가 차도로 들어가고 다른 한 그루가 나오면 통과한다(이 가지는 나무별 검사에서 그런 경우가 없었다). `crossing.ts`의 대체값(2.08/6.45, `megi-n` 3.98/6.7)은 두 역 문이 모두 `kerbM`·`halfM`을 가져 죽은 코드다. 주석의 "12.9 m 폭"은 정지선에서 12.8 m, 축 끝에서 13.29 m다. 값이 없을 때 오래된 값을 쓰지 말고 문 이름을 담은 오류를 내야 하는데, `src/sim`은 교통 가지의 몫이라 쪽지에 넘겼다.
- **승인 목록(수리 B 뒤)** · 이 가지가 옛 모형에서 거둔 것과 그 승인이다. (1)~(4)는 사용자가 2026-12-18에 원칙으로 허락했다: 로드뷰와 항공사진으로 실제에 없다고 확인한 칠과 보도는 지우고, 지운 자리마다 길, s 범위, 이유, 사진 이름을 이 문서에 적는다. 사진이 가리지 못하는 곳은 옛 요소를 남긴다. (1) 어귀 곁 보도 조각(위: 항공사진 띠와 사진으로 확인해 c019 23.7 m와 c038 43.4 m만 되살렸다. 열어 둔 곳은 위 목록의 어귀 안, 줄무늬가 1 m 넘게 넘는 곳, 정류장 틈 가장자리 1~3 m; 확인 못 해 되살린 곳 28.1 m); (2) 칠하지 않은 가운데선(양산역2길 s 34~53, 60~85.3, 141~162, 남양산길 469363025 s 143~161, s 264~296, 469363027 s 0~37, 169~190, 범어로 s 0~13의 오른쪽 흰 선); (3) 옛 흰 연석 가장자리선이 노란선으로 바뀜; (4) 손 횡단보도 줄무늬를 거둔 문 셋(위)과 `beomeo-sap`의 손 정지선(정지선 행으로 대체). (5)~(8)은 주 대화가 정했다: (5) 문 `sM` 이동 다섯과 큐 자리 변화(교통 가지 쪽지); (6) 완화한 시험 한계(`buses.test.ts` 4430 문틈과 4431 몸체 구간, `traffic.test.ts` 보도 너비, `test_mobility.py`의 c019 핀, `test_scene.py` 둘); (7) 땅 면이 c076 둘레 약 60 m에서 최대 0.08 m 바뀌고 바깥 길 숫자 셋이 0.01~0.03 m 달라짐(주 대화 결정 R1, 위 항목에서 받아들임); (8) 잠복 결함 `pastStop`(병합 때 별도 커밋으로 고쳤고 8시간 검사의 급제동은 0이다). (9) c027 양주동 뒷길: 종류 4 나무 한 그루의 1 cm 재맞춤은 사용자가 2026-12-17에 허용했고 만들었다(위 항목). 더 묻는 것은 없다.
- **검증 그림** · 모형을 직접 찍은 그림이다. [범어로 c020 상자](verification/m4l-fl-c019-box.webp), [범어로 4704 정류장](verification/m4l-fl-c019-bus.webp), [양산역2길](verification/m4l-fl-c076-top.webp), [금오15길 학교 쪽](verification/m4l-fl-c038-school.webp), [금오15길 5169 정류장](verification/m4l-fl-c038-bus.webp), [남양산길](verification/m4l-fl-c026-eye.webp)이다.

## 골목 실측(B1)에서 넘긴 항목

2026년 12월 남양산 쪽 골목 다섯 길 c012 남양산1길(469363030), c031 남양산2길(661086005), c058(469363028), c074(469363031), c053(469363032)을 합친 단계에서 본 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. 모두 합쳤고 보류한 길은 없다.

- **검사(이 묶음을 합친 때의 값; 합친 최종 값은 맨 아래 검토 절)** · 종류 3~10 나무 101그루는 기록 하나하나까지 같다(엄격 나무 검사 통과, 길 안 나무 4그루 그대로). 만들어 내는 나무는 종류 0이 29,585에서 29,580, 종류 1이 6,487에서 6,477, 종류 2가 3,292에서 3,298로 다시 섞였다. 계곡 나무 파일 둘, 바깥 길(`outer-streets`), 교통 자료(`mobility.json`)는 이 묶음 때 바뀌지 않았다. 시험은 고치지 않았다.
- **c053의 나무 네 그루** · 네 차로 묶음에서 미룬 이유(오른쪽 연석 안 나무 s 192, 200.6, 207, 215.6)는 모두 종류 0~2였다. 지금 길 안 나무는 4그루 그대로다.
- **없앤 가운데선(A4, 사진에 선이 없는 곳)**
  - c012: s 0~135(`al-c012-z000`, `s000f`, `s100f`, `s100b`, `z060`: 가운데 표시 없음, 처음 가운데 점선은 s 132 근처), s 258~308(c053 사거리 상자, `z240`, `s290f`, `z300`), s 484~500(c058 어귀 상자, `z480`), s 640~668(공장길로 바뀌는 자리, `z660`), s 830~848(`s820f`, 선이 보이지 않음).
  - c012(469363030) s 500~640: 옛 일반 노란 가운데 실선을 사진이 보이는 흰 점선으로 바꿨다(설정 `d 500:1.2 … 640:1.8`). 이 구간에는 노란 실선이 없고 흰 가운데 점선이 있다: `al-c012-s570f`, `al-c012-s500f`(흰 가운데 점선), 항공사진 `al-c012-z540`. 앞 줄의 s 484~500과 640~668은 선을 그리지 않은 자리이고 이 s 500~640은 점선으로 바꾼 자리다(검증 4에서 이 항목이 빠진 것을 채웠다).
  - c031: s 0~8, 140~172(c058 사거리 상자, `z120`), 260~292(남쪽 어귀, `z240`), 342~384(c053 사거리 상자, `z360`), 582~598(끝 어귀, `s598b`). c058: s 0~14, 104~138(c031 사거리 상자, `z120`), 250~268(c012 끝 어귀). c074: s 0~10, 158~169(c031과 c012에 닿는 끝). c053: s 0~25, 104~146, 225~280(`al-c053-start`, `al-c053-end`).
  - 옛 모형의 가운데 노란 실선은 길 끝까지 이어져 있었다. 선이 있는 곳은 다시 그렸다.
- **연석을 그리지 않은 자리(A4, 사진이 연석 없는 아스팔트를 보이는 곳)** (s는 생성된 길 안 값; 지운 것이 아니라 새로 그리지 않은 자리다)
  - c012 양쪽 s 650~848(연석 없는 공장길과 트럭 주차장, `z660`, `z720`, `s650f`, `s740f`, `s820f`), 왼쪽 s 0~9와 262~297(남양산길 아스팔트와 c053 갈래), 오른쪽 s 0~17(맥도날드 어귀, `z000`, `s000f`), 262~302(c053 남쪽 갈래, `z240`, `s290f`), 488~497(c058 어귀, `z480`), 570~586(c074 어귀, `z540`).
  - c031 양쪽 s 0~8과 590~598(끝), 142~172(c058 사거리), 343~382(c053 사거리), 왼쪽 215~246(트럭 판매장 진입로, `s230f`), 오른쪽 262~290(남쪽 어귀)과 70~86(c074 어귀, `z060`). c058 s 0~12와 104~136, 왼쪽 252~, 오른쪽 177~199(남쪽 주차장 진입, `z180`)과 254~. c074 s 0~9와 160~169. c053 s 0~12, 106~144, 245~280.
  - 옛 모형은 이 길에 연석을 그리지 않았고(`drive` 키가 없어 `streetkit.ts`가 일반 연석을 건너뛴다) 1.7 m 땅 띠만 있었다. 그래서 위 s 범위는 지운 연석이 아니라 새 연석·보도를 그리지 않은 자리이고, 새 모형의 연석과 보도는 모두 더한 것이다. 새 모형은 `walk`(c012 오른쪽 s 17.8~262, 301.7~486, c031 왼쪽 대부분과 오른쪽 s 8~64·86~142·290~343·382~590, c058 왼쪽 s 199~252, c074 왼쪽 s 9~120)와 `kerb`를 읽은 대로 그린다. 건물이 연석에서 0.3~1.9 m 안에 서 있어 `walk` 띠(연석 0.3~2.6 m)가 건물을 파고드는 곳은 `kerb`로 두었다(S8): c031 오른쪽 s 64~70과 172~262, c058 왼쪽 s 136~199, c074 오른쪽 s 9~160. 띠가 건물 안에 든 면적은 c074 130.7 m², c031 125.6 m², c058 17.3 m²에서 모두 0이 되었다(수리 단계).
- **부모 길 연석 표지** · c053의 두 끝이 남양산길(왼쪽 s 432~443)과 양산대로(오른쪽 s 265~269)의 연석 닫힘 표지를 열었다(`al-c053-start`, `al-c053-end`: 아스팔트가 이어진다). c012의 시작은 남양산길 왼쪽 s 35.2~37.7을 닫고 42.6~47.6을 열었다. 이 자리는 `open` 구간이라 보이는 변화가 없다. 옆 작은 길 659270485, 659270490, 659270492, 663452938, 720393909의 어귀 8번 비트(가운데선 끊김) 표지가 바뀌지만, 이 길들은 폭 4.2 m(720393909는 3.58 m)라 옛 모형도 가운데선을 그리지 않아(`transport.ts` 422행: 폭 5 m 미만은 건너뜀) 보이는 변화가 없고 잃은 칠도 없다. 가로등, 정류장, 신호 문 계획, 횡단 보행로는 바뀐 것이 없다(가로등 1,525개, 실측 676개, 빠진 것 1개 그대로).
- **더한 것** · 주차 칸은 더하거나 줄어든 것이 없다. `city.json`의 칸 2,508개는 옛 모형과 같은 목록이고, G5가 새로 센 세 칸(c012 469363030의 [819.0, −89.3], [824.2, −98.8], [829.4, −108.3]; 검증 3에서 센 값이고 앞서 쓴 네 칸의 c031 [744.4, −158.6]은 목록에 없다. 칸 목록 2,508개는 그대로다)은 옛 모형에 이미 있던 칸이 12 m 창 안으로 옮겨 들어온 것이다(`parked.ts`와 `grounds.ts`는 조건 없이 모든 칸을 그린다).
- **열린 항목** ① c012 왼쪽 주차 띠 연석 −2.7~−3.1 m는 항공사진에서 ±0.4 m 더 바깥일 수 있다. ② 정지선 c012 s 13과 s 561은 가로 범위를 읽지 못해 쓰지 않았다. 횡단보도 가로 범위는 ±1 m다. ③ 가로등은 읽지 않았다(옛 가로등 그대로). ④ c012 s 305~398의 +0.2 m 가는 가운데선은 항공사진에 보이지 않아 `y!` 한 줄로 쓰고 사진 `s380f`의 이중 노란 줄(왼쪽 연석)은 양쪽에 썼다. ⑤ 닳은 점선(노란색 포함)은 실선, c012 s 500~640 점선은 [3.0, 6.0]으로 썼다. ⑥ c012 끝은 남양산IC 연결로 c103과 만나는 열린 마당이라 끝 폭 8.1 m로 맞췄다.
- **그림**: [남양산1길 c053 사거리](verification/m4l-al-c012-box.webp)와 [남양산2길 c053 사거리](verification/m4l-al-c031-box.webp)의 전(왼쪽)후(오른쪽) 낮 14시 모형 그림이다. 사진과 항공사진은 저장소에 넣지 않았다.

## 골목 실측(B2)에서 넘긴 항목

2026년 12월 범어2길 c062(916892459), 신주1길 c084(229543653), 신주로 옆길 c067(255626465)을 합친 단계에서 본 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. 셋 모두 합쳤고 보류한 길은 없다.

- **검사** · 종류 3~10 나무 101그루는 기록 하나하나까지 같다(엄격 나무 검사 통과, 길 안 나무 4그루 그대로). c067은 신주로 종류 7 나무가 18 m 안에 있었으나 바뀌지 않았다. 만들어 내는 나무는 종류 0이 29,585에서 29,554, 종류 1이 6,487에서 6,498, 종류 2가 3,292에서 3,298로 다시 섞였다. 계곡 나무 파일 둘은 바이트까지 같다. 바깥 길 `outer-streets`는 0870333f(보행로 668874505에서 시작해 거기서 끝나는 바깥 길이며 c084의 국경 이음이 아니다)의 시작 땅 높이 4.62에서 4.61 한 값만 다르고, `mobility.json`은 땅 높이 0.01 m 이하만 다르다(x·z 그대로라 `test:traffic`은 돌리지 않았다). 시험은 고치지 않았다.
- **없앤 가운데선(A4, 사진에 선이 없는 곳)** (s는 설정 안 값)
  - c062: 전체 s 0~254. 사진 `al-c062-s040f`, `s080f`, `s120f`, `s160f`, `s200f`와 항공사진 `z0`~`z3`에 가운데선도 가장자리선도 없다(양쪽에 주차한 차가 길 가장자리까지 서 있다).
  - c084: s 0~4(국경 시작)와 s 104~124(신주로 어귀 상자, `al-c084-s090f`, `z1`, `s124b`). s 4~104는 실제 노란 가운데선(t +0.5)으로 다시 그렸다.
  - c067: s 0~36(신주로 어귀와 넓은 왼쪽 면, `al-c067-z0`, `s040f`: 가운데선 없음), s 50~60(솟은 횡단보도 위), s 184~210(c020 어귀 상자, `z3`, `s190f`). s 36~50과 60~184는 노란 실선으로 다시 그렸다.
  - 옆 서비스도로 668874492(c084 시작)와 672510296(c067 어귀)의 8번 비트(가운데선 끊김) 표지가 바뀌지만, 폭 4.2 m라 옛 모형도 가운데선을 그리지 않아(`transport.ts` 422행) 보이는 변화가 없고 잃은 칠도 없다.
  - c089(663708115) 오른쪽 흰 가장자리선 s 114.7~116.3(가운데선이 아니라 가장자리선이다; 검증 4에서 빠진 것을 채웠다): 옛 모형이 그린 줄이 663708117의 아스팔트 밑에 깔려 끝의 점만 보였다. 지금 줄은 663708117의 서쪽 가장자리선에서 끝난다(`al-c089-s105f`).
- **연석을 그리지 않은 자리(A4, 사진이 연석 없는 아스팔트를 보이는 곳)** (s는 설정 안 값; 지운 것이 아니라 새로 그리지 않은 자리다)
  - c062 왼쪽 s 14~240은 연석 없는 울타리와 자갈·공영주차장이라 `open`(`al-c062-s040f`, `s080f`, `s120f`, `s160f`, `s200f`, `z0`~`z3`). 오른쪽 s 14~48도 `open`(주차장, `s000f`, `z0`). 양쪽 s 0~6과 s 244~254는 범어로 아스팔트 안이다. 새로 그려지는 연석은 왼쪽 14.1 m, 오른쪽 194.1 m다(길 244.0 m 안).
  - c084 양쪽 s 0~4와 s 110~124(신주로 아스팔트 안). 새 연석 왼쪽 106.7 m, 오른쪽 109.9 m(길 123.8 m).
  - c067 왼쪽 s 0~9와 61~73(옆 서비스도로 어귀, `z1`와 겹친 그림), 186~210(`z3`), 오른쪽 s 0~9, 83~91(서비스도로 672510340 어귀, `z1`), 186~210. 새 연석 왼쪽 163.0 m, 오른쪽 160.8 m(길 207.7 m).
  - 옛 모형은 이 길에 연석을 그리지 않았고(`drive` 키가 없어 `streetkit.ts`가 일반 연석을 건너뛴다) 1.7 m 땅 띠만 있었다. 그래서 위 s 범위는 지운 연석이 아니라 새 연석·보도를 그리지 않은 자리이고, 새 모형의 연석과 보도는 모두 더한 것이다. 새 모형은 `walk`(c062 오른쪽 s 118~137, 190~244, 왼쪽 s 6~14, c084 양쪽 s 0~110, c067 양쪽 대부분)와 `kerb`(c062 오른쪽 s 6~14, 48~118, 137~190, 왼쪽 s 240~247)를 읽은 대로 그린다.
- **부모 길 연석 표지** · 신주로(668874502) 왼쪽 s 93.5~97.3, 104.9~108.6(c084 어귀)과 s 316.4~320.2, 328.1~332.1(c067 어귀)의 닫힘 표지가 열렸다. 신주로는 이 자리가 `open`이라 그려진 보도는 바뀌지 않았고 어귀 모퉁이(`lowered` 87~90.5, 108.5~110)는 그대로다. 범어로(672601505) 왼쪽 s 486.3~489.7이 열렸다(길이 3.4 m): 항공사진 겹친 그림에서 c062가 닿는 사거리의 아스팔트와 횡단보도 줄무늬가 연석 안쪽까지 이어진다(`al-c062-z3`). 그려진 범어로 보도는 바뀌지 않았다. 신호 문 계획, 횡단 보행로, 가로등(1,525개, 실측 676개, 빠진 것 1개), 주차 칸은 바뀐 것이 없다.
- **더한 것** · c062 횡단보도 셋(s 5~10, 121~125, 243~247), c084 신주로 어귀 횡단보도와 정지선 둘, c067 노란 솟은 횡단보도(s 51~59), 횡단보도 둘, 정지선 둘, 노란 가장자리선, 흰 점선(s 22~50). 주차 칸은 더하거나 줄어든 것이 없다.
- **열린 항목** ① c062 왼쪽 연석(−3.0~−3.6 m)은 연석 없는 주차장 가장자리라 아스팔트 색 경계로 읽었다(±0.4 m). s 123 왼쪽은 횡단보도 끝에서 읽은 값이다. ② c084의 폭은 노란 선 사이 6.4 m와 광선 6.9 m가 엇갈려 연석을 6.9 m 쪽으로 썼다(±0.3 m). ③ c067 s 12~50의 왼쪽 11 m 면은 바깥 점선 너머 초록 타일 띠(자전거 띠인지 보도인지 못 가렸다)를 보도로 읽었다. s 108~115의 둘째 노란 횡단보도는 먼 사진뿐이라 쓰지 않았다. ④ 화살표와 "30" 글씨, 표지, 말뚝은 그릴 수 없어 설정 주석이다. ⑤ 닳은 노란 선과 점선은 실선으로 썼다(c067 흰 점선만 점선 [2.8, 6.0]).
- **그림**: [범어2길 c062 중간](verification/m4l-al-c062-plaza.webp)과 [신주로 옆길 c067 턱](verification/m4l-al-c067-table.webp)의 전(왼쪽)후(오른쪽) 낮 14시 모형 그림이다. 사진과 항공사진은 저장소에 넣지 않았다.

## 골목 실측(B3)에서 넘긴 항목

2026년 12월 양산대로 옆 골목과 강변·역 쪽 짧은 길 열한 개 c125(659444623), c136(494397247), c145(660443910), c127(1309005345), c079(469363036), c072(1309005344), c068(1309005346, 469363038), c089(663708115), c134(667340978), c121(469363034), c128(229418564)를 합친 단계에서 본 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. 열한 길 모두 합쳤고 보류한 길은 없다.

- **검사** · 종류 3~10 나무 101그루는 기록 하나하나까지 같다(엄격 나무 검사 통과, 길 안 나무 4그루 그대로). 만들어 내는 나무는 종류 0이 29,585에서 29,486, 종류 1이 6,487에서 6,525, 종류 2가 3,292에서 3,290으로 다시 섞였다. 계곡 나무 파일 둘은 바이트까지 같다. 바깥 길 `outer-streets`는 41b22243(c134 국경 이음)의 차로 수 −2에서 −1, 7e007617(c068 국경 이음)의 시작 땅 높이 20.42에서 20.43, 0870333f의 0.01 m(B2에서 옴) 세 값만 다르다. `mobility.json`은 땅 높이 0.01 m 이하만 다르다(`test:traffic`은 돌리지 않았다). 시험은 `tests/test_valley.py`의 국경 도로 수 두 곳(이 묶음 때 33행·286행, 합친 뒤 39행·291행)만 31에서 32로 고쳤다(결정 A8, c128; 나무 수와 계곡 파일은 그대로, 주석에 c128은 10.8 m 폭). 같은 숫자가 두 시험에 있어 둘 다 고쳤다.
- **없앤 가운데선(A4, 사진에 선이 없는 곳)** (s는 설정 안 값)
  - c127 전체 s 0~39(`al-c127-s20f`, `s20b`, `al-c072-a45-o`: 칠 없음). c072 전체 s 0~180(`al-c072-s30f`, `s75f`, `s130f`, `s170f`, `a45-o`, `a120-o`: 흰 가장자리선뿐; 축을 `smooth=2`로 맞춘 수리 단계 뒤 왼쪽 줄이 s 39~176 끊김 없이 남고 오른쪽 줄은 검증 2에서 s 39~92와 s 158~176으로 줄였다). c068 전체 s 0~202(`al-c068-s30f`, `s70f`, `a40-o`, `a105-o`: 칠 없음; s 115 뒤는 항공사진뿐). c089는 가운데선이 옛 모형에도 없었다(`al-c089-s15f`, `s60f`, `s105f`, `a90-o`; 옛 모형은 폭 규칙으로 흰 가장자리선만 길 전체에 그렸고 가운데선 갈래는 건너뛴다). 흰 가장자리선은 아래 별도 항목으로 적었다. c134 전체 s 0~32.8(옛 모형은 일방 2차로 흰 점선을 한 줄 그렸다; `al-c134-s16f`, `al-c134-s16b`, `al-c134-a-o`: 차선 선이 없는 1차로, A4).
  - c079 s 0~4와 72~141(`al-c079-s65f`, `s110f`, `a95-o`: 가운데선은 s 4~72에만), c121 s 0~29.5(사거리 안 안내선, `al-c121-a-o`, `s15f`; 노란 가운데선은 s 29.5부터 다시 그렸다), c128 s 0~2와 27~38(어귀, `al-c128-x28-o`, `s18f`), c145 s 0~1과 11~18(c105 상자, `al-c145-a-o`, `s9f`).
  - c136은 옛 노란 가운데선 대신 흰 점선(t −1.3, s 14~31.8)을 썼다(`al-c136-s14f`, `s14b`, `al-xs2`: 흰 점선 하나). s 0~14(어귀와 정지선)는 칠이 없다. 왼쪽 흰 가장자리선(t −5.5)은 s 14~19만 그린다: 국경 끝을 6.2 m로 좁히는 구간(결정 A9)이 s 19.6 뒤로 연석을 선 안쪽으로 끌어들여 s 19~32는 그릴 수 없다.
  - 옆 서비스도로 660443903(c079 끝, s 65.5~69.3), 663675904(c136 어귀), 1309005343(c072, s 220.6~224.4)은 폭 4.2 m라 옛 모형도 가운데선을 그리지 않아(`transport.ts` 422행) 8번 비트 표지가 바뀌어도 보이는 변화가 없다. 663708117(c089 끝)은 폭 규칙으로 흰 가장자리선을 그리는 길이고 장면에 `edge` 배열이 없어(옛 장면도 같다) 그 표지(s 0~3.4)에는 바뀐 것이 없고(8번 비트 표지가 옛 것과 같다) 선이 잘리지 않는다: 두 흰 줄은 옛 모형 그대로 길 전체에 남는다(검증 3에서 장면 자료로 다시 확인했다. 앞서 "양쪽 흰 가장자리선 3.4 m를 지운다"고 쓴 것은 틀렸다. `al-c089-s105f`는 정지선 뒤로 이어지는 줄을 보이므로 지울 근거도 없었다).
- **연석을 그리지 않은 자리(A4, 사진이 연석 없는 아스팔트를 보이는 곳)** (새 모형에서 그려지는 연석 길이: 닫힘 표지이고 종류가 `walk`나 `kerb`인 곳; 옛 모형은 이 길에 연석을 그리지 않았다)
  - c125 왼쪽 s 33~41과 오른쪽 s 27~41은 강변로(c011) 어귀(`al-c125-a-o`, `s30f`). 새 연석 왼쪽 28.7 m, 오른쪽 27.2 m(길 41.6 m).
  - c136 왼쪽 전체 s 0~32는 연석 없는 주차장 가장자리(`al-c136-s14f`, `s14b`, `al-xs2`, `al-c136-x24-o`), 오른쪽 s 0~8은 c080 어귀. 새 연석 왼쪽 0.0 m, 오른쪽 23.9 m(길 31.8 m).
  - c145 왼쪽 전체 s 0~18은 차고 진입로(`al-c145-s9b`), 오른쪽 s 13~18은 c105 상자 안. 새 연석 왼쪽 0.0 m, 오른쪽 13.0 m(길 18.3 m).
  - c127 양쪽 s 30~39는 양산대로 어귀(`al-c127-s20f`, `s20b`). 새 연석 왼쪽 20.9 m, 오른쪽 20.4 m(길 38.8 m).
  - c079 양쪽 s 70~141은 콘크리트 마당·주차 띠·양산대로 어귀(`al-c079-a95-o`, `a140-o`, `s110f`, `s145f`). 새 연석 왼쪽 69.9 m, 오른쪽 62.3 m(길 141.4 m).
  - c072 왼쪽 s 0~16과 34~180, 오른쪽 전체는 연석이 없다(`al-c072-s75f`, `s130f`, `s170f`, `a45-o`, `a120-o`). 새 연석 왼쪽 18.0 m, 오른쪽 0.0 m(길 179.5 m).
  - c068 왼쪽 전체 s 0~202(화분·풀밭, 연석 없음; `al-c068-s30f`, `s70f`), 오른쪽 s 76~94(모퉁이). 새 연석 왼쪽 0.0 m, 오른쪽 185.8 m(길 합계 202.4 m).
  - c089 양쪽 s 0~12(c050 어귀 `al-c089-s15b`)와 s 108~117(마당 T, `s105f`). 새 연석 양쪽 96.0 m(길 116.3 m).
  - c134 양쪽 s 0~10(12 m 포장 어귀, `al-c134-s16b`). 새 연석 왼쪽 21.4 m, 오른쪽 22.8 m(길 32.8 m).
  - c121 양쪽 s 0~25(사거리 안, `al-c121-a-o`, `s15f`). 새 연석 왼쪽 11.1 m, 오른쪽 21.7 m(길 46.4 m).
  - c128 양쪽 s 30~38.5(어귀와 횡단보도, `al-c128-x28-o`). 새 연석 양쪽 30.0 m(길 38.2 m).
  - 옛 모형은 이 길에 연석을 그리지 않았고(`drive` 키가 없어 `streetkit.ts`가 일반 연석을 건너뛴다) 1.7 m 땅 띠만 있었다. 그래서 위 s 범위는 지운 연석이 아니라 새 연석·보도를 그리지 않은 자리이고, 새 모형의 연석과 보도는 모두 더한 것이다. 새 모형은 `walk`(c125 오른쪽 s 0~27, c136 오른쪽 s 8~32)와 `kerb`를 읽은 대로 그린다. c128 오른쪽의 가게 앞 보도는 `walk`를 쓰면 건물을 파고들어(22.8 m²) `kerb`로 두었다.
- **부모 길 연석 표지** · 양산대로(473814347) 오른쪽 s 494.9~498.9는 열지 않는다(c072의 13 m 어귀 면이 연석 뒤 화단 섬 위로 퍼져 처음에는 열렸으나 `pipeline/profiles.py`가 손으로 닫고, 검토 수리에서 c072의 오른쪽 면을 s 0~9에서 연석에 맞춰 끌어들이고 왼쪽 면도 s 0~12에서 약 1~2 m 끌어들여 이 어귀의 c072 아스팔트가 그려진 연석 띠를 덮는 면적을 12.4 m²에서 1.0 m²로 줄였다: 검토 겹친 항공사진 `c072-bare`, `c072-mouth-z`(조사 사진 폴더에 없고 검토자가 만든 겹친 그림이다)에서 연한 연석 띠가 s 약 499까지 끊김 없이 이어지고 어귀 아스팔트는 s 499.5부터다. s 498.9~508.9는 옛 모형대로 열려 있다). c080(229418558) 오른쪽 s 2.4~7.3이 열렸다(c128 어귀 횡단보도 줄무늬 아래, `al-c128-x28-o`; 4.9 m). c128 노드에서 갈라진 뒤쪽 반 229418549의 오른쪽(북쪽) 연석 s 73.9~77.7도 같은 어귀 아스팔트(항공사진 `al-c128-a-o`: 연석이 (161.3, −969)에서 (167, −963)로 휘어 (163.6, −962.5)는 어귀 아스팔트 위다)여서 `profiles.py`에서 연다(3.8 m; A4). 열린 만큼 줄어든 연석과 보도는 실제 어귀 아스팔트 위의 것이다. 이 둘(229418549 오른쪽 s 73.9~77.7의 보도 3.8 m와 c080 오른쪽 s 2.4~7.3의 보도 4.8 m, G5 닫힘 75.4 m에서 70.6 m)만이 옛 모형에서 실제로 지운 연석·보도다.
- **되살아난 부모 보도(확인 필요)** · 강변로(279969682) 왼쪽 s 823.3~827.7의 연석 닫힘 표지가 4.4 m 다시 닫혀 그 보도가 그려진다. 옛 모형은 c125 어귀를 폭+2.5 m로 열어 두었고 새 어귀는 실제 연석 모양대로(s 827.7~836.4, 8.7 m) 열린다. 항공사진 `al-c125-a-o`에서 그 4.4 m는 강변로 오른쪽 붉은 띠와 연석이 이어지는 곳으로 읽었지만 어귀 아스팔트일 가능성은 남는다(±2 m). 보이는 것은 4.4 m 보도 한 조각이다.
- **바뀐 길** · c134는 일방 1차로가 되어 바깥 길 41b22243의 차로 수가 −2에서 −1이 된다(결정 A9, 폭 6.2 m 그대로). 이름·차종·표지는 바뀐 것이 없다.
- **그 밖의 G5** · 가로등(1,525개, 실측 676개, 빠진 것 1개), 신호 문 계획, 횡단 보행로, 주차 칸은 바뀐 것이 없다. 더한 것: c125·c136·c089·c128 횡단보도, c145 붉은 바닥, 흰 가장자리선 c072·c089, 노란 가장자리선 c125·c128·c136·c145.
- **열린 항목** ① c079 s 84~125의 폭은 항공사진(−0.4~+7.5 m)과 로드뷰 쪽지(±3.5 m)가 엇갈려 항공사진을 썼다. ② c068 s 142~202(마당길)는 항공사진뿐이고 나무가 가려 낮은 신뢰, 노드(s 86)는 모퉁이를 `smooth=2`로 맞췄다. ③ c145와 c127은 그늘이라 ±1 m. ④ c089 솟은 횡단보도는 항공사진뿐. ⑤ c072 s 100~175 오른쪽 주차 칸 깊이(±1 m; 검증 2에서 칸 뒤 약 t +7.5까지 면을 되돌렸다). ⑥ c121의 왼쪽 목재 데크 길과 c128의 자전거 그림은 쓰지 않았다. ⑦ c079의 서북쪽 주차 마당(s 76~92)과 진입로(s 22~28)는 칠하지 않았다. ⑧ 화살표, 마름모, "30" 글씨, 주차 칸 선, 입구 아치, 차단기는 그릴 수 없어 설정 주석이다.
- **그림**: [양산대로 쪽 c089 턱](verification/m4l-al-c089-table.webp)과 [양산역5길 c128 어귀](verification/m4l-al-c128-mouth.webp)의 전(왼쪽)후(오른쪽) 낮 14시 모형 그림이다. 사진과 항공사진은 저장소에 넣지 않았다.

## 골목 실측(B4)에서 넘긴 항목

2026년 12월 남양산 남쪽 골목 셋 c073(469351065), c090(469929062), c086(279969663)을 읽고 c086만 합친 단계에서 본 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다.

- **검사(c086; 이 묶음을 합친 때의 값)** · 종류 3~10 나무 101그루는 기록 하나하나까지 같다(엄격 나무 검사 통과, 길 안 나무 4그루 그대로). 만들어 내는 나무는 종류 0이 29,585에서 29,486, 종류 1이 6,487에서 6,525, 종류 2가 3,292에서 3,290으로 다시 섞였다. 계곡 나무 파일 둘은 바이트까지 같다. 바깥 길 `outer-streets`는 7bf4fca5(c086 남쪽 갈래 279969664의 국경 이음, paths[588])의 시작 땅 높이 −0.58에서 −0.59 한 값이 이 길 때문에 바뀐다(0.01 m). 나머지 세 값은 B2·B3에서 온 것이다. `mobility.json`은 땅 높이 0.03 m 이하만 다르다(`test:traffic`은 돌리지 않았다). 시험은 `tests/test_valley.py`의 국경 도로 수 두 곳만 32에서 33으로 고쳤다(결정 A8, c086; 나무 수와 계곡 파일은 그대로, 주석에 c086).
- **보류한 길** · c073: 종류 3 나무 한 그루(x 79.8, z 736.0, 크기 5.45)의 땅 높이가 −0.55에서 −0.56 m로 1 cm 바뀌었다(길에서 약 26~38 m). 나머지 종류 3~10 나무는 그대로이고 계곡 파일과 바깥 길도 통과했다. 결정 A3에 따라 보류했고 사용자 확인이 필요하다. c090: 나무 검사와 계곡 파일은 통과했지만 바깥 길 path 96(666003235의 국경 이음)의 시작 땅 높이가 11.90에서 11.82 m로 0.08 m 바뀌어 한계 0.03 m를 넘었다. c090 끝에서 17 m 떨어진 옆 서비스도로의 이음이고 c090 자신의 바깥 이음은 그대로다. 같은 서비스도로 끝의 땅 높이가 666003232 0.09 m, 666003233 0.18 m, 666003235 0.08 m, 666002823 0.07 m 바뀌었다(c090 축이 최대 2.7 m 옮겨서 이음 높이가 다시 풀린 것). 두 길 모두 읽은 값은 만들어 두었다.
- **없앤 가운데선(A4, 사진에 선이 없는 곳)** (s는 설정 안 값)
  - c086 전체 s 0~120(`al-c086-s20f`, `s60f`, `s60b`, `s100f`, `z1`, `z2`: 가운데선도 가장자리선도 없는 아스팔트).
- **연석을 그리지 않은 자리(A4, 사진이 연석 없는 아스팔트를 보이는 곳)** (새 모형에서 그려지는 연석 길이: 닫힘 표지이고 종류가 `walk`나 `kerb`인 곳; 옛 모형은 이 길에 연석을 그리지 않았다)
  - c086 왼쪽은 s 0~9가 금오14길(c119) 어귀(`al-c086-z1`, `s20b`), 오른쪽은 s 0~9 어귀와 s 48~58, s 106.5~117 남쪽 두 갈래 어귀(`al-c086-z1`, `z2`, `s60f`, `s100f`)다. 새 연석 왼쪽 111.4 m, 오른쪽 90.9 m(길 120.4 m). 옛 모형은 이 길에 연석을 그리지 않았고(`drive` 키가 없어 `streetkit.ts`가 일반 연석을 건너뛴다) 1.7 m 땅 띠만 있었다. 그래서 위 s 범위는 지운 연석이 아니라 새 연석·보도를 그리지 않은 자리이고, 새 모형의 연석과 보도는 모두 더한 것이다. 새 모형은 오른쪽에 `walk`(s 9~48, 58~106.5, 117~120)를, 왼쪽에 `kerb`를 그린다.
- **부모 길 연석 표지** · 연석은 바뀐 것이 없다. c086의 남쪽 갈래 279969664(s 0~3.8, 폭 6.2 m, 차로 2)와 279969665(s 0~1.1, 같은 폭)는 c086 오른쪽 s 48~58과 s 106.5~117 어귀에 닿은 길이고(금오14길 c119 곁이 아니다) 8번 비트 표지가 바뀌어 옛 노란 가운데선 3.8 m와 1.1 m가 끊긴다. 항공사진 `al-c086-z1`, `al-c086-z2`에서 두 어귀 안은 가운데선 없는 아스팔트다(A4).
- **그 밖의 G5** · 가로등(1,525개, 실측 676개, 빠진 것 1개), 신호 문 계획, 횡단 보행로, 주차 칸(2,508)은 바뀐 것이 없다. 더한 것: c086 횡단보도 둘(s 7~11.2, 81~85.5)과 정지선(s 88).
- **열린 항목** ① c086 왼쪽 보도는 `walk` 띠가 건물을 파고들어 `kerb`로 두었다. 실제 보도(초록 벽돌 약 2 m)는 그려지지 않는다. ② c086 s 0~11 횡단보도는 항공사진에서 차선 가운데부터 남쪽 연석까지만 줄무늬가 보여 그렇게 썼다(로드뷰 쪽지는 전체 폭). ③ c086 서쪽 방향 정지선 s 88은 항공사진뿐이다. ④ 마름모 표지, 횡단보도 표지, 주황 말뚝, 점자 블록 줄, 주차 칸 선은 그릴 수 없어 설정 주석이다. ⑤ c073의 둘째 솟은 횡단보도(s 110~123)는 길과 비스듬히 놓여 직사각 줄무늬로 정확히 그릴 수 없다. 읽은 설정에서는 세 층의 붉은 띠와 노란 줄무늬 세 개로 근사했고, c073을 합칠 때 다시 본다.
- **그림**: [금오14길 c086 횡단보도 s 81](verification/m4l-al-c086-zebra.webp)와 [금오14길 c086 어귀](verification/m4l-al-c086-mouth.webp)의 전(왼쪽)후(오른쪽) 낮 14시 모형 그림이다. 사진과 항공사진은 저장소에 넣지 않았다.

## 골목 실측(B5)에서 넘긴 항목

2026년 12월 금오14길 c119(279969662)를 합친 단계에서 본 것들이다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. 보류한 길은 없다.

- **검사** · 종류 3~10 나무 101그루는 기록 하나하나까지 같다(종류 8 열세 그루 포함, 엄격 나무 검사 통과, 길 안 나무 4그루 그대로). 만들어 내는 나무는 종류 0이 29,486, 종류 1이 6,525, 종류 2가 3,290으로 B4와 같다. 계곡 나무 파일 둘은 바이트까지 같다. 바깥 길 `outer-streets`는 이 길 때문에 바뀐 것이 없고 `mobility.json`은 땅 높이 0.03 m 이하만 다르다. 시험은 고치지 않았다(폭 6.82 m라 국경 도로 수 그대로).
- **없앤 가운데선(A4, 사진에 선이 없는 곳)** (s는 설정 안 값)
  - c119 전체 s 0~50(`al-c119-s20f`, `s20b`, `s45f`, `s45b`, `z1`: 가운데선도 가장자리선도 없는 아스팔트).
- **연석을 그리지 않은 자리(A4, 사진이 연석 없는 아스팔트를 보이는 곳)** (새 모형에서 그려지는 연석 길이: 닫힘 표지이고 종류가 `walk`나 `kerb`인 곳; 옛 모형은 이 길에 연석을 그리지 않았다)
  - c119 왼쪽은 s 0~9가 금오16길 어귀, s 33~42가 금오14길(c086) 어귀(`al-c119-z1`, `s45f`), 오른쪽은 s 0~9 어귀다. 새 연석 왼쪽 29.8 m, 오른쪽 41.4 m(길 50.4 m). 옛 모형은 이 길에 연석을 그리지 않았고(`drive` 키가 없어 `streetkit.ts`가 일반 연석을 건너뛴다) 1.7 m 땅 띠만 있었다. 그래서 위 s 범위는 지운 연석이 아니라 새 연석·보도를 그리지 않은 자리이고, 새 모형의 연석과 보도는 모두 더한 것이다. 새 모형은 양쪽 `walk`(왼쪽 s 9~33, 42~50, 오른쪽 s 9~50)를 그린다.
- **부모 길 연석 표지** · 금오16길(914949136)은 바뀐 것이 없다. c119 어귀가 오른쪽 s 39.4~43.3과 51.1~55.0의 연석 닫힘 표지를 열었으나, 이 길의 보도는 고정 구간 [7.15, 43]·[50.5, 125.37]을 그리는 `shopWalk`(`geumo16Walk.ts`)가 닫힘 표지를 보지 않고 그려서 보도는 그대로이고 흰 가장자리선만 양쪽 약 4 m 짧아졌다. 항공사진 `al-c119-mouth-a`에는 그 자리(x 160~164, x 173.5 동쪽)에 흰 가장자리선이 있어 A4가 덮지 못한다. 그래서 수리 단계에서 `pipeline/profiles.py`가 옛 상태(s 43.3~51.1만 열림)로 되돌렸다.
- **그 밖의 G5** · 가로등(1,525개, 실측 676개, 빠진 것 1개), 신호 문 계획, 횡단 보행로, 주차 칸(2,508)은 바뀐 것이 없다. 더한 것: c119 횡단보도(s 11~15).
- **열린 항목** ① c119 끝(남쪽 국경)은 오늘의 6.2 m로 좁혔고 실제는 6.8 m 그대로다(결정 A9). ② 어귀 화살표, 횡단보도 표지, 주황 말뚝, 점자 블록 줄, 주차 칸 선, 가로수 구덩이는 그릴 수 없어 설정 주석이다. ③ 왼쪽 s 35~42 횡단보도(금오14길을 건너는 것)는 c086 쪽에 그렸다.
- **그림**: [금오14길 c119 어귀](verification/m4l-al-c119-mouth.webp)의 전(왼쪽)후(오른쪽) 낮 14시 모형 그림이다. 사진과 항공사진은 저장소에 넣지 않았다.

## 골목 실측 수리(B1~B5 검토 뒤)에서 넘긴 항목

골목 첫~다섯째 묶음을 검토해 찾은 문제를 고친 단계다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다.

- **c089 흰 가장자리선과 길 위치** · 기본 평활 9 m가 s 10~35 굽이를 잘라 축이 길 가운데에서 2.2 m 벗어났고, 옛 `w!` 행 둘이 반폭 한계(연석 0.28 m 안쪽)에 걸려 왼쪽 줄 s 15~76, 오른쪽 줄 s 88~102가 잘렸다. 설정에 `smooth=1`을 주어 축 어긋남이 0.18 m가 되었고 두 줄이 s 15.8 근처에서 105.9 근처까지 끊김 없이 남았다(`al-c089-s15f`, `s60f`: 양쪽 연석에 흰 가장자리선). 이 수리에서 "옛 흰 가장자리선은 `w!` 행으로 다시 그렸다"고 쓴 것은 s 0~16과 s 106~117의 약 2×(12+4) m에는 맞지 않았다: 이 자리는 아래 검토 절에서 다시 그렸다.
- **c072 흰 가장자리선** · 같은 이유로 왼쪽 줄 57.9 m, 오른쪽 줄 22.9 m가 잘렸고 남은 오른쪽 조각은 차선을 비스듬히 가로질렀다. `smooth=2`로 축 어긋남을 0.27 m로 줄이고 왼쪽 행을 연석 0.55 m 안쪽으로 옮겨 두 줄이 s 39~100(오른쪽)과 s 39~176(왼쪽)에 끊김 없이 남았다(오른쪽 줄은 검증 2에서 다시 줄였다)(항공사진 `al-c072-a45-o`, `a120-o`).
- **c136 흰 가장자리선** · 국경 끝 좁히기(결정 A9)가 s 19.6 뒤로 연석을 선 안쪽으로 끌어들여 옛 `w!` 행(s 14~32)이 통째로 잘렸다. 행을 s 14~19로 줄여 4.8 m를 그린다. s 19~32의 왼쪽 가장자리선은 그리지 못한다(옛 모형도 이 길에는 가장자리선이 없었다).
- **c031 s 385~540의 길 위치** · 항공사진(`al-c031-a448`)과 로드뷰(`s460f`)에서 아스팔트가 축 기준 왼쪽 −6 m에서 오른쪽 +0.8 m(그려진 면은 −2.4~+3.4 m)이고 가운데선이 한가운데에 있었다. 설정의 면을 s 398~540에서 아스팔트에 맞춰(왼쪽 −5.6, 오른쪽 +1.3, s 500~520에서 원래 폭으로 돌아옴) 옮기고 노란 가운데 행도 −2.5로 옮겼다. 그려진 길이 가운데선·노란 가장자리선과 함께 실제 길 위에 선다.
- **B1의 `walk` 띠가 건물을 파고든 곳(S8)** · c074 오른쪽(130.7 m²/255.4 m²), c031 오른쪽(125.6 m²), c058 왼쪽(17.3 m²)을 `kerb`로 바꿨다(위 B1 항목).
- **양산대로 오른쪽 s 494.9~498.9, 금오16길 s 39.4~43.3·51.1~55.0, 229418549 s 73.9~77.7** · 위 B3와 B5의 부모 길 항목에 적었다. 앞의 둘은 도로 닫았고 셋째는 열었다.
- **c134 흰 점선** · 옛 모형이 일방 2차로 점선을 32.8 m 그렸다. 사진과 항공사진에 선이 없어 A4로 지운 것이다(위 B3 없앤 칠 항목에 적었다).
- **바깥 길 문서 오류** · 0870333f는 c084의 국경 이음이 아니라 보행로 668874505에서 시작하고 끝나는 길이다. c086은 7bf4fca5(paths[588], 시작 땅 높이 −0.58에서 −0.59)를 바꾼다. 위 B2와 B4의 검사 줄을 고쳤다.
- **생성기** · `mklanes_all.py`가 `w`·`y`·`d`·`k` 행이 반폭 한계에 걸려 점이 잘릴 때마다 길 이름과 s 범위를 `WARN line`으로 찍는다(출력은 그대로다). 이 묶음의 길 가운데 남은 경고는 없다.
- **남은 작은 것** · c067 오른쪽 `walk` 띠가 s 19~32에서 건물에 1.9 m² 겹친다(B2에서 온 것, 건드리지 않았다).

## 골목 1차 검토 뒤 수리(검증 1)에서 넘긴 항목

세 검증자가 찾은 문제를 고친 단계다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. 아래 s는 생성된 길 안 값이다.

- **c089 흰 가장자리선(A4)** · 옛 모형은 폭 규칙(`transport.ts` 418행)으로 흰 가장자리선 두 줄을 길 전체 s 0~116.9에 그렸다. 새 선은 `w!` 행이다. (검증 1의 "오른쪽 s 107.3에서 끝, 마당 T 안 두 선이 s 약 110에서 끝난다"는 틀렸다: 검증 2에서 사진 `al-c089-s105f`가 두 선이 정지선(s 약 113)까지 이어짐을 보여 늘렸다. 검증 2의 값은 정지선 앞에서 끝나 정지선 뒤 줄 3.6 m와 2.6 m를 근거 없이 지웠고, 검증 3에서 두 줄을 길 끝 s 116.3까지 이었다. 현재 값은 아래 검증 3 절.) 칠하지 않은 곳은 s 0~4.7(c050 사거리 안, `al-c089-s15b`: 흰 선이 난간을 따라 s 약 4까지 내려오다 어귀에서 끝난다)과 오른쪽 줄 끝 s 114.7~116.3뿐이다: 왼쪽 줄은 s 4.7~116.3, 오른쪽 줄은 s 4.9~114.7이다. 옛 모형이 그린 오른쪽 s 114.7~116.3은 663708117의 아스팔트 밑에 깔려 끝의 점만 보였고, 지금 줄은 그 길의 서쪽 가장자리선에서 끝난다(`al-c089-s105f`; 아래 검증 4 절). (옛 모형은 s 0~116.9, 길이 s 116.3에서 끝나 끝 0.6 m는 길 밖이다).
- **c089 면** · s 5~17 오른쪽 면이 실제 난간보다 0.8~2.2 m 도랑 쪽으로 나가 있었다(항공사진 띠에서 난간이 t +0.85/+1.1/+1.6/+2.0 at s 10/12/15/17). 오른쪽 면을 난간에 맞춰 끌어들이고(`al-c089-s15b`) s 30~75는 분홍 가로 띠 끝(+3.6~+3.8)과 난간(+4.1~+4.4) 사이로 넓혔다(`al-c089-s60f`: 오른쪽 난간 아래 좁은 턱). (검증 1의 "흰 선은 연석 0.3 m 안쪽, 왼쪽 면은 나무가 가려 그대로"는 틀렸다: 왼쪽 면은 다시 읽지 않았고 분홍 띠 끝이 보였다. 검증 2에서 왼쪽 면을 다시 읽었다.)
- **c072 오른쪽 가장자리선과 면(검증 2에서 되돌림)** · 검증 1은 오른쪽 면을 s 103~176에서 +3.5 m로 끌어들이고 "옛 모형의 아스팔트 2~3 m가 사진들로 지워졌다"고 적었으나 전제가 틀렸다: 그 자리는 아스팔트와 이어진 비스듬한 주차 칸(s 133~142의 초록 전기차 칸 포함)이고 사진 `al-c072-s130f`, `s130b`, `s170b`와 항공사진 띠가 칸을 t +2.5~+8에 보인다. 아스팔트는 지워진 것이 아니고 칸을 잘못 지웠던 것이다. 검증 2에서 오른쪽 면을 칸 뒤까지 되돌렸다(아래 검증 2 절). 열린 항목 ⑤는 다시 열려 있다.
- **c072 어귀 면** · c072의 13 m 어귀가 양산대로 오른쪽 연석 뒤 화단 섬을 덮었다(어귀 안 연석 띠 위 아스팔트 12.4 m²). 면은 연석이 아니라 c072 쪽에서 고친다(c125와 같다): 오른쪽 면을 s 0~9에서 연석에 맞추고 왼쪽 면을 s 0~12에서 약 1~2 m 끌어들였다. 그려진 연석 띠 위의 c072 아스팔트는 12.4 m²에서 1.0 m²(s 494.9~498.9의 0.3 m²와 s 508.9~511.9의 0.7 m²)가 되었다. 어귀 안 아스팔트(s 498.9~508.9)는 그대로다. 항공사진: 검토 겹친 그림 `c072-mouth-z`, `c072-bare`.
- **c031 가운데선(s 476~540)** · 칠한 선이 s 506~524에서 +0.65~+1.2 m 오른쪽으로 굽는데(항공사진 `al-c031-z480`, 검토 항공사진 띠) 옛 행은 굽이 안에 점이 없었다. 5 m마다 점을 읽어 그려진 선이 항공사진 선과 0.2 m 안(s 473~539, 최대 0.19 m)에서 맞는다. 면은 그대로다. 또 s 538.6~540.6의 2 m 틈을 이었다(`al-c031-s540f`, `s540b`: 선이 끊기지 않는다).
- **c031 횡단보도(c053 사거리의 두 팔)** · s 344.5~351.5(서쪽 팔, 두 줄, 항공사진 `al-c031-z300`), s 374.5~378.8(동쪽 팔, `al-c031-z360`, 로드뷰 `s380b`)에 횡단보도를 더하고 서쪽 정지선 s 341을 더했다(눈으로 읽어 ±0.5 m). c012 쪽 같은 팔은 이 검토가 안 봤다(열린 항목).
- **c012 가운데선 s 396~402** · 6 m 틈을 1.3 m 옆걸음으로 이었다. 옛 모형은 선이 이어졌고 사진 `al-c012-zc385`는 이 자리에 선이 아예 없고 `s380f`는 흰 점선만 보여 사진이 지울 수 없다(A4: 옛 요소 유지).
- **포장이 지워진 곳(A4)** · 새 길의 아스팔트가 `courtwalks`의 현관 앞 포장을 덮었다(옛 모형 포장 `tiles/14`에서 54.5 m², `tiles/07`에서 2.1 m²). 앞의 B4·B5 문장 "옛 모형은 포장 보도는 없었다"는 틀렸다. 지운 곳과 근거:
  - c086 왼쪽(북쪽) s 0.1~77.8(51.3 m²)과 s 84~100 t 약 −4.2(2.3 m²): 항공사진 `al-c086-z1`, `z2`에서 북쪽 연석(t −3.4)까지 아스팔트가 이어지고 주차한 차가 서 있다. 로드뷰 `al-c086-s20f`, `s60f`도 같다.
  - c119 오른쪽 s 9.1~12.1(1.4 m²): `al-c119-z1`에서 횡단보도 줄무늬가 이 자리까지 아스팔트 위에 있다(`s20f`).
  - c079(469363036) 끝 근처 (954.5, −106.3)(2.1 m²): `al-c079-a35-o`에서 이 점은 길 북쪽 가장자리(z 약 −108.5) 안쪽 아스팔트 위다. `s145f`는 이 자리가 아니라 양산대로를 본다.
- **지운 가운데선·가장자리선·연석 가운데 실제로 지운 것** · 위와 B3·B5의 항목 외에 229418549 오른쪽 s 73.9~77.7 보도 3.8 m와 229418558 오른쪽 s 2.4~7.3 보도 4.8 m(위 B3 부모 길 항목), c086 남쪽 갈래 279969664와 279969665의 노란 가운데선 3.8 m와 1.1 m(B4)다. 연석은 옛 모형이 이 길들에 그리지 않았으므로 나머지 연석 줄은 지운 것이 아니다.
- **땅 높이(받아들여야 함)** · 길 폭이 실제로 좁아져 `relief.clear`가 옛 폭만큼 파던 곳이 덜 파인다(차로 아스팔트 가장자리에서 바깥으로 45도로 오르는 절단면이 `core`(반폭)에서 시작한다). 801×801 격자(2.5 m)에서 d2bca70과 비교해 0.05 m 넘게 바뀐 칸 5,328개, 0.2 m 넘게 1,343개(48 무리), 0.5 m 넘게 421개, 1 m 넘게 1개(−1.26 m). 건물 밑면 48개(최대 663708123 10.93 → 10.44)와 체인 밖 도로 139개(y만, 최대 0.19 m)가 땅을 따라 움직인다. 큰 무리(칸 수, 최대 변화): c072 서쪽 비탈 (887.5, 115) +0.81 m 100칸·(855, 155) +0.60 m 141칸; c136 어귀 (92.5, −965) −1.26 m 4칸; c068 곁 (982.5, −7.5) +0.95 m 87칸·(865, −17.5) −0.57 m 83칸·(872.5, −7.5) −0.36 m 178칸·(950, −32.5) +0.35 m; c089 곁 (770, 495) −0.60 m 144칸; c012 곁 (590, 72.5) +0.59 m 295칸(c012 47 m)·(512.5, 325) −0.54 m 16칸·(772.5, −87.5) +0.24 m 143칸; 양산대로 664947824 (967.5, −742.5) −0.53 m 4칸(c134 곁); c127·c072 어귀 (842.5, 22.5) +0.51 m; c079 곁 (907.5, −62.5) +0.49 m; c072 곁 (825, 32.5) −0.40 m·(855, 47.5) −0.40 m; c053 곁 (730, 45) −0.34 m; c128 어귀 (155, −957.5) −0.34 m; 신주로 c084 곁 (−932.5, −920) −0.30 m. 0.2~0.29 m의 작은 무리 열일곱은 c012(720393909, 720393910 둘레), c068, c079 곁이다. 앞서 받아들인 c076(757칸, 최대 0.08 m)보다 크다. 비탈이라 줄어든 절단이 실제인지(실제 길은 좁다) 땅 격자가 거친지는 가르지 못했다. (이 수치는 검증 1 때의 것이다. 최종 값과 무리별 원인은 아래 검증 2 절. 주 대화가 검증 2의 조건으로 받아들였다.) `ground.webp`와 `land.png`도 같은 원인으로 바뀌었다(나무 그늘 셔플과 섞여 있다).
- **그림** · [양산대로 쪽 c089 턱](verification/m4l-al-c089-table.webp)의 후 그림을 수리 뒤 최종 장면으로 다시 찍었다.
- **열린 항목(검증 1에서 넘김)** ① c012 두 팔의 횡단보도(c012 × c053), c012 s 305~398 노란 가운데선이 실제로 있는지(`al-c012-s380f`는 연석 쪽 이중 노란선과 가운데 흰 점선만 보인다). ② 강변로 279969682 왼쪽 s 823.3~827.7의 4.4 m 보도: 검증자의 항공사진 판독으로는 실제 동쪽 연석이 s 약 824까지만 그려진 선을 따르고 s 827.7에서는 1.8 m 동쪽이다(`al-c125-a-o`, 검토 겹친 그림 `c125-corner-bare`). 왼쪽/오른쪽 표기도 섞여 있다. 아직 고치지 않았다. ③ c031 오른쪽 s 457~471은 차가 걸쳐 서는 평평한 콘크리트 주차 마당(`al-c031-s460f`), 왼쪽 s 525~532는 주차장 진입로(`al-c031-s540b`)지만 연석·보도로 그려진 채다(옛 모형도 닫혀 있었다). ④ c067 오른쪽 s 19~32의 `walk` 1.9 m²가 건물에 걸치지만 사진(`al-c067-s000f`, `s040f`)이 그 자리의 포장 보도를 보이므로 유지한다. ⑤ c128 동쪽 면이 229418549의 열린 모퉁이를 1.9×2.6 m 못 덮는다(꾸밈). ⑥ 금오16길 914949136 s 39.4~43.3·51.1~55.0에서 c119 모퉁이 아스팔트가 연석 띠에 1.6 m²·1.5 m² 겹친다(꾸밈). ⑦ c072 왼쪽 선은 연석 0.55 m 안쪽인데 `al-c072-s75f`는 0.3 m 정도를 보인다; 오른쪽 선(s 39~92)이 오토타운 입구(s 75~85)를 가로지르는지 가르지 못했다. ⑧ `profiles.py` 손 규칙 셋의 고정 시험은 검증 2에서 더했다(`tests/test_profile_hand_rules.py`). ⑨ 설명 인용 사진 `al-c072-bare`, `al-c072-mouth-z`는 조사 사진 폴더가 아니라 검토 겹친 그림이다. ⑩ c089 s 40~58의 붉은 미끄럼 방지 띠 다섯(`al-c089-s60b`, `a30`)과 c121의 "30" 글씨(`al-c121-s35b`)는 그리지 않았다. ⑪ c058 s 4~14의 왼쪽 노란 가장자리선(`al-c058-s010f`)은 행이 s 14에서 시작해 약 10 m 비어 있다. ⑫ c125 s 0~14의 폭(4.4~3.4 m 대 실제 약 3.3 m)과 c074 s 0~20의 벽돌 보도 종류(`al-c074-s010f`는 낙엽 덮인 화단 띠)는 작은 어긋남이다. ⑬ G5(`job1/g5.py`)는 실측한 표지만 보므로 일반 가운데선·가장자리선·현관 앞 포장은 이 검사로 못 잡는다. 다음 묶음은 그 검사도 해야 한다. ⑭ `alignment.json.gz`의 y 값 셋이 mobility와 같이 0.01 m 안에서 바뀌었다(해롭지 않음).

## 골목 2차 검증 뒤 수리(검증 2)에서 넘긴 항목

검증 1을 다시 검사해 남은 다섯 가지와 작은 것을 고친 단계다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. s는 설정 안 값이다.

- **c072 오른쪽 면(되돌림, 검증 4에서 s 143 뒤를 다시 읽음)** · 오른쪽 면을 칸 뒤까지 되돌렸다(검증 1의 +3.5는 틀린 전제였다). 검증 4 뒤 값(설정 t): s 90~97에서 +3.0에서 +7.0으로 올라오고, s 97~108에서 +7.0~+7.6, s 108~142에서 +7.6~+7.8, s 146~157에서 +9.0~+9.2, s 160~166에서 +9.0에서 +8.0으로, s 166~172에서 +8.0에서 +4.0으로, 그 뒤 +3.8까지 좁아진다(검증 3 값: s 97~158 +7.0~+7.8, s 158~172 +4.0까지. 검증 2는 s 96~108에서 3.7에서 6.9로 천천히 올라 첫 칸 한둘을 약 1.5 m 잘랐다: 항공사진 띠에서 첫 칸 선은 s 96.8부터 t +4.6~+7.8에 선다). 문서가 "면이 칸 뒤에 닿는다"고 일괄해 쓴 것은 틀렸었다: 검증 3 값의 면은 s 143~152에서 칸 뒤(+9.0~+9.4)보다 1.6~2.2 m 안쪽에 멎었다(그래서 검증 4에서 s 146~166을 +9.0~+9.2로 내보냈다, ±0.3 m는 s 145~155, ±0.5 m는 s 155~165). s 134~142의 +7.8은 전기차 칸 뒤(+6.7)를 약 1.1 m 넘지만 덤불 위라 그대로 둔다(+7.0으로 낮추면 면이 좁아져 왼쪽 흰 줄 s 134~141이 반폭 한계에 걸려 잘린다). s 97~128은 칸 뒤 읽기가 +7.0~+8.6이고 0.5 m 안으로 가려지지 않아 옛 면을 남겼다. s 166~172는 돌 비탈과 가드레일이 안으로 들어오는 자리라 ±1 m다. 항공사진 띠에서 칸은 t +2.5~+8이고 `al-c072-s130f`는 초록 전기차 칸(s 133~142)을 아스팔트와 같은 높이로 보인다. 면은 `open`(칸은 아스팔트와 이어져 연석이 없다)이다. 오른쪽 흰 줄은 s 39~92(검증 2)이고 칸 앞 줄은 아래 "c072 칸 앞 흰 줄"에 적었다(검증 3의 "s 97~176 한 줄"은 검증 4에서 칸 앞 줄이 축과 나란하지 않다는 것이 밝혀져 바뀌었다). 검증 3의 "s 100~145 사이에서는 어느 사진도 칸 앞의 이어진 선을 보이지 않는다"는 틀렸다(`al-c072-s130b`, `s130f`는 칸 앞을 따라 이어지는 흰 선을 보인다). 그 자리에 옛 모형도 흰 줄이 없었으므로 A4 삭제가 아니라 칸 윤곽을 렌더러가 그리지 못해(A12) 빠져 있던 것이다. 칸 사이 구분선은 그리지 못한다. 검증 1의 "아스팔트 2~3 m가 지워졌다"와 자료 설명의 "오른쪽 면을 +3.5 m로 끌어들였다"는 정정했다.
- **c089 왼쪽 면과 흰 줄 간격** · 왼쪽 면을 분홍 띠 끝과 항공사진에서 다시 읽었다. s 30~60에서 분홍 띠는 흰 줄 사이에 있고(`al-c089-s60b`) 줄은 t −2.15와 +3.1(옛 축 틀) 곧 5.25 m 간격이다. 면은 줄 0.3 m 바깥에 두었다. 그려진 줄은 새 축에서 ±2.6~2.7 m다. s 0~24 왼쪽 아스팔트 가장자리는 t −4.1~−4.75(s 0~8)와 −3.2~−4.1(s 10~24)였고(`c089-z-0-25` 띠, `al-c089-s15b` 크롭) 옛 왼쪽 연석은 −2.1~−2.8이었다. 이제 왼쪽 면이 그 가장자리를 따른다. 검증 1의 "나무가 왼쪽 가장자리를 가린다"는 문장은 틀렸다: s 30~60 띠 끝은 나무 아래에서도 보인다. `w!` 행은 설정에서 면 0.33 m 안쪽이다(0.3 m는 반폭 한계 0.28 m와 4 m 평활 때문에 줄이 잘려 쓰지 못했고, 면이 빨리 꺾이는 왼쪽 s 8~20과 오른쪽 s 100~106은 0.55~0.6 m 안쪽에 둔다). 만든 장면의 연석면과 줄 사이 간격은 오른쪽 줄 s 5~8 0.56~0.72 m, s 8~20 0.36~0.56 m, s 20~98 0.30~0.42 m, s 98~116 0.37~0.44 m, 왼쪽 줄 s 5~8 0.40~0.48 m, s 8~20 0.34~0.40 m, s 20~98 0.29~0.39 m, s 98~106 0.33~0.46 m다(검증 3에서 다시 잰 값; 앞서 쓴 "0.45~0.6 m, s 8~20과 s 98~106"은 설정값이고 s 5~8 오른쪽은 0.72 m까지 떨어진다). 평활 `smooth=1`은 그대로다.
- **c089 줄 끝(A4 정정, 검증 3에서 다시 고침)** · 사진 `al-c089-s105f`(크롭 오른쪽·왼쪽)는 오른쪽 흰 줄이 정지선(s 약 113)까지 가서 그 뒤 모퉁이 연석 곡선을 따라 콘 뒤로 이어지고, 왼쪽 줄도 정지선을 지나 마당 쪽으로 계속됨을 보인다. 검증 2는 줄을 정지선 앞에서 끝냈다(왼쪽 s 4.7~113.7, 오른쪽 s 4.9~112.7; 오른쪽 줄 끝과 정지선 사이 0.38 m 틈, 정지선 오른쪽 끝이 줄을 0.38 m 넘어섬). 옛 모형은 두 줄을 s 116.9까지 그렸으므로 이것은 사진이 보이는 칠 오른쪽 약 3.6 m(s 112.7~116.3)와 왼쪽 약 2.6 m(s 113.7~116.3)를 근거 없이 지운 것이었다("실제로 칠이 없는 곳은 s 0~4.7뿐"이라는 앞의 문장과 맞지 않았다). 검증 3에서 두 줄을 길 끝(s 116.3)까지 이었다: 왼쪽 s 4.7~116.3, 오른쪽 s 4.9~116.3. 오른쪽 줄은 정지선을 지나 모퉁이 연석 되돌림을 따라 오른쪽 면 안쪽 0.55~0.57 m의 꺾은선(설정 s 110, 113.4, 115, 117)으로 이었고(곡선은 못 그려 직선 둘이다), 정지선 오른쪽 끝을 줄 위(t 3.74, 줄 3.75)로 맞춰 틈과 넘침이 없다. 오른쪽 줄은 s 100 뒤에서 면에서 0.55~0.6 m 안쪽에 두어야 4 m 평활과 0.28 m 한계에 잘리지 않는다(0.33 m이면 s 102.5부터 줄이 잘렸다). 왼쪽 줄은 s 106~116에서 연석면 0.46~0.96 m 안쪽이다(왼쪽 면이 마당 쪽으로 벌어진다). 앞 절의 "마당 T 안 두 선이 s 약 110에서 끝난다", "합계 약 25 m"는 틀렸다.
- **c031 s 506~536** · 오른쪽 면을 가운데선의 S 굽이에 맞춰 벌렸다(s 512~530에서 t 4.2~4.6; 항공사진에서 아스팔트가 s 530에 +3.75까지). s 512~521의 오른쪽 차로가 2.1 m에서 약 2.8 m가 되었다(나무가 가려 더는 못 읽었다: ±0.5 m).
- **c012 s 402** · 두 행으로 나뉘어 0.43 m 옆걸음이 있던 가운데선을 검증 2에서 한 행으로 합쳤으나, 생성기가 45 m 넘는 행을 8 m로 평활해 합친 행이 s 403~410에서 옛 읽기(두 번째 행, y4)에서 최대 0.42 m 벗어났다. 검증 3에서 1.3 m 이동 자체를 s 390~408의 18 m 행(평활하지 않는다)으로 두고 앞뒤 긴 행을 s 390까지와 s 408부터로 나눴다. 만든 행은 두 읽기와 s 376~424에서 0.01 m 안이고 이동은 s 396~402의 1.3 m(최대 기울기 0.21)다. 항공사진 `al-c012-a393`에서 s 400 뒤 길은 건물 지붕 가장자리 밑으로 들어가 가운데 줄이 보이지 않으므로 이동 위치를 사진이 정하지 못한다. A4에 따라 옛 읽기를 그대로 둔다.
- **시험** · `tests/test_profile_hand_rules.py`가 `profiles.py` 손 규칙 셋(229418549, 473814347, 914949136)이 고정 좌표 둘레의 길 조각에 계속 맞는지 고정한다. 기존 시험은 고치지 않았다.
- **최종 검사** · 종류 3~10 나무 101그루는 기록 하나하나까지 같고(엄격 나무 검사 통과) 차도 안 나무는 4그루 그대로다. 만들어 내는 나무는 종류 0이 29,585에서 29,510, 종류 1이 6,487에서 6,510, 종류 2가 3,292에서 3,280으로 다시 섞였다(합계 39,465에서 39,401; 검증 4 뒤 값, 검증 2 뒤는 29,518·6,496·3,280, 합계 39,395). 계곡 나무 파일 둘은 바이트까지 같다. 바깥 길 `outer-streets`는 네 값만 다르다(paths[45] 시작 4.62→4.61, paths[349] 차로 수 −2→−1, paths[588] −0.58→−0.59, paths[600] 20.42→20.43). `mobility.json`은 땅 높이 열 값이 0.01 m 안에서만 다르다(그래서 `test:traffic`은 돌리지 않았다). `alignment.json.gz`는 y 세 값이 0.002 m. 건물 밑면 50개(0.05 m 넘게 6개, 최대 663708123 −0.38 m와 659270484 +0.45 m)와 도로 115개(장면 도로 기록 945개의 고유 id 920개 가운데 d2bca70과 평면 점이 같고 y만 다른 id, 최대 0.19 m; 그중 차로 실측 도로 4개, 나머지 111개는 체인 밖 도로. 같은 조건을 기록 945개로 세면 116개다(id 24개가 기록 둘 이상으로 나온다). 평면이 달라진 도로는 id로도 기록으로도 22개(점 수가 달라진 20개와 점 수는 같고 점이 움직인 667340978, 660443910)이고 축을 다시 만든 것이라 y만 다른 도로에 세지 않았다)가 땅을 따라 움직인다. (검증 4 뒤 값. 검증 3의 "114개, 116개, 47개"는 센 기준이 맞지 않았다: 평면이 달라진 도로는 47개가 아니라 22개다. 같은 방식으로 세면 e419844도 id 115개, 기록 116개다. 검증 3의 114개는 id의 기록이 모두 바뀐 것만 센 값이다: 668874505는 기록이 둘이고 하나는 y가 바뀌고 하나는 같다. e419844와 9fe6915 사이에 바뀐 도로는 셋뿐이고(1309005344는 평면, 1309005345는 y만이지만 d2bca70과는 이미 평면이 달라 점이 12개에서 19개, 1309005347은 e419844에서 이미 y만) 검증 4는 y만 다른 id를 더하지 않았다.)
- **땅 높이(받아들임, 조건 이행)** · 801×801 격자(2.5 m)에서 d2bca70과 비교해 0.05 m 넘게 바뀐 칸 5,553개, 0.2 m 넘게 1,457개(50무리), 0.5 m 넘게 531개, 1 m 넘게 129개(최대 +2.50 m, 최소 −1.26 m; 검증 3 뒤 값, 검증 4 뒤는 5,564·1,468·544·157개, 최대 +3.22 m이고 아래 검증 4 절에 적었다. 검증 2의 값은 5,520, 1,448, 527, 127이었다). 1 m 넘는 칸 129개 가운데 128개는 c072 서쪽 주차 칸 둑이고 1개는 c136 어귀 (92.5, −965)의 −1.26 m 칸이다(검증 1의 c072 면이 틀려 있던 동안은 c136의 1개뿐이었다. 검증 2는 "127개 모두 c072"라 썼으나 126개였다). 무리별(칸 수 순, 4칸 이상):
  - (590.0, 72.5) +0.59 m, 295칸, 가장 가까운 체인 c012(47 m): 길 폭 변화 없음(15 m 안): 터 평지 높이가 새 둑에 맞춰 다시 정해짐
  - (860.0, 122.5) +2.50 m, 254칸, 가장 가까운 체인 c072(15 m): 길을 넓혀 성토 둑이 올라옴(검증 4 뒤: (865.0, 135.0) +3.22 m, 265칸)
  - (872.5, -7.5) -0.36 m, 181칸, 가장 가까운 체인 c068(3 m): 넓힘과 좁힘이 섞인 자리(절단 경계)
  - (772.5, -87.5) +0.24 m, 143칸, 가장 가까운 체인 c012(48 m): 길 폭 변화 없음(15 m 안): 터 평지 높이가 새 둑에 맞춰 다시 정해짐
  - (782.5, 490.0) -0.49 m, 133칸, 가장 가까운 체인 c089(7 m): 넓힘과 좁힘이 섞인 자리(절단 경계)
  - (882.5, 107.5) +0.81 m, 96칸, 가장 가까운 체인 c072(12 m): 길을 넓혀 성토 둑이 올라옴
  - (982.5, -7.5) +0.95 m, 88칸, 가장 가까운 체인 c068(8 m): 길을 좁혀 비탈이 덜 파임
  - (865.0, -17.5) -0.57 m, 83칸, 가장 가까운 체인 c068(9 m): 길을 좁혀 절단 경계가 달라짐
  - (737.5, 485.0) +0.20 m, 27칸, 가장 가까운 체인 c089(10 m): 넓힘과 좁힘이 섞인 자리(덜 파임과 성토)
  - (950.0, -32.5) +0.35 m, 26칸, 가장 가까운 체인 c068(6 m): 길을 좁혀 비탈이 덜 파임
  - (512.5, 325.0) -0.54 m, 16칸, 가장 가까운 체인 c012(10 m): 넓힘과 좁힘이 섞인 자리(절단 경계)
  - (907.5, -62.5) +0.49 m, 11칸, 가장 가까운 체인 c079(11 m): 넓힘과 좁힘이 섞인 자리(덜 파임과 성토)
  - (825.0, 32.5) -0.40 m, 10칸, 가장 가까운 체인 c072(9 m): 길을 넓혀 절단면이 더 파임
  - (800.0, 490.0) -0.64 m, 10칸, 가장 가까운 체인 c089(9 m): 넓힘과 좁힘이 섞인 자리(절단 경계)
  - (-932.5, -920.0) -0.30 m, 7칸, 가장 가까운 체인 c084(11 m): 길 폭 변화 없음(15 m 안): 터 평지 높이가 새 둑에 맞춰 다시 정해짐
  - (842.5, 22.5) +0.51 m, 7칸, 가장 가까운 체인 c127(1 m): 길을 넓혀 성토 둑이 올라옴
  - (855.0, 47.5) -0.40 m, 7칸, 가장 가까운 체인 c072(7 m): 길을 넓혀 절단면이 더 파임
  - (730.0, 45.0) -0.34 m, 6칸, 가장 가까운 체인 c053(7 m): 길을 넓혀 절단면이 더 파임
  - (715.0, 480.0) +0.26 m, 5칸, 가장 가까운 체인 c089(7 m): 넓힘과 좁힘이 섞인 자리(덜 파임과 성토)
  - (92.5, -965.0) -1.26 m, 4칸, 가장 가까운 체인 c136(6 m): 길을 넓혀 절단면이 더 파임
  - (155.0, -957.5) -0.34 m, 4칸, 가장 가까운 체인 c128(5 m): 길을 넓혀 절단면이 더 파임
  - (967.5, -742.5) -0.53 m, 4칸, 가장 가까운 체인 c134(9 m): 길을 넓혀 절단면이 더 파임
  - (852.5, -152.5) +0.22 m, 4칸, 가장 가까운 체인 c012(7 m): 길을 넓혀 성토 둑이 올라옴
  - 3칸 이하 무리 27개(0.2 m 넘음): (840, 20) +0.44 m c127; (152, -960) -0.33 m c128; (842, 28) +0.29 m c072; (965, -730) +0.25 m c134; (865, -182) +0.24 m c012; (975, -25) +0.24 m c068; (858, 12) -0.24 m c068; (830, 15) +0.23 m c072; (700, 482) +0.23 m c089; (-925, -925) -0.23 m c084; (838, 18) +0.23 m c127; (760, 485) +0.23 m c089; (875, -162) +0.22 m c012; (982, -22) +0.22 m c068; (750, 482) +0.22 m c089; (848, -145) +0.21 m c012; (820, -158) +0.21 m c012; (815, -150) +0.21 m c012; (812, -145) +0.21 m c012; (810, -140) +0.21 m c012; (928, -95) +0.21 m c079; (702, 465) -0.21 m c089; (782, 475) -0.21 m c089; (905, -92) +0.20 m c079; (902, -88) +0.20 m c079; (688, 478) -0.20 m c089; (915, -45) +0.20 m c068.
  - 원인 확인(검증 3 값; 검증 4 뒤는 (865, 135) +3.22 m 265칸, 아래 검증 4 절): c072 (860, 122.5) +2.50 m 254칸은 전부 길 오른쪽(서쪽)이고 길을 넓힌 데(칸 앞 8~12.6 m)서 서쪽 비탈이 성토 둑으로 올라온 것이다. 사진 `al-c072-s170b`는 그 쪽에 돌 쌓은 비탈과 가드레일이 길 아래로 내려가는 모습을 보이므로 둑이 있는 것이 맞다. 좁힘이 원인이 아니다. (882.5, 107.5) +0.81 m 96칸은 반대쪽이다: 96칸 모두 길 왼쪽(동쪽)이고, 8969f11에서 왼쪽 면을 −4.5~−5.0 m로 넓힌(옛 폭 6.2 m) 데서 왔다. (검증 2의 문장은 두 무리를 모두 오른쪽 비탈이라 썼다. 검증 3에서 칸마다 길 축의 어느 쪽인지 세었다.) c012 (590, 72.5) +0.59 m 295칸과 (772.5, −87.5) +0.24 m 143칸은 길에서 15 m 넘게 떨어진 공장 터 평지(높이가 한 값인 평지)가 c012 s 406과 s 159 곁의 넓힌 둑에 맞춰 다시 정해진 것이다(건물 659270484 밑면 +0.45 m와 같은 원인). 나머지는 표의 넓힘·좁힘 면적으로 가린 것이다(넓힘 또는 좁힘이 섞인 c068 곁 큰 무리들은 두 쪽이 다 있다).
  - 확인한 그림: 가장 큰 여섯 무리와 건물 밑면이 가장 크게 움직인 여섯 곳을 옛(d2bca70)과 새 장면에서 같은 카메라로 낮 14시에 눈높이와 위에서 찍어 비교했다(모형 그림, 저장소 밖). 둑이나 절벽, 계단, 구멍이 새로 생긴 곳은 없다. 격자 칸 사이 최대 높이 차는 전후 같고(7.27 m, 바뀐 칸 안은 3.48에서 3.41), 바뀐 곳의 1 m 넘는 칸 단차 수는 검증 3의 방법(2.5 m 칸의 네 모서리 가운데 하나라도 0.05 m 넘게 바뀐 칸, 칸의 단차는 가로·세로 모서리 차의 큰 값)으로 269에서 259로 줄었다(검증 2의 "248에서 241"은 왼쪽 위 모서리 하나만 보는 방법이라 더 작았고 최대값 3.48 → 3.41은 두 방법이 같다). 건물 밑면과 그 아래 땅의 차이는 전후 0.13 m 안(모두 땅 아래 약 0.85~1.1 m로 같은 자리에 앉아 있다)이라 떠 있거나 묻힌 건물이 없다.
  - `tests/facility.mjs`의 카메라 여섯을 땅이 바뀐 만큼 같은 눈높이로 옮겼다: ic-menu +0.14, ic-deli +0.10, gye-front +0.11, agency-ke +0.18, east-freight +0.14, grace-side −0.05 m.
- **열린 항목** ① c072 s 97~165 칸 뒤 위치는 ±0.5 m(칸 뒤가 나무에 가려 있다). ② c072 왼쪽 s 160~176의 주차 칸(항공사진 왼쪽 위)은 면 밖이다(이번에 건드리지 않았다). ③ c089 s 8~15 왼쪽은 나무 아래라 ±0.4 m. ④ c031 s 512~530 오른쪽 면 ±0.5 m. ⑤ 검증 1의 열린 항목 ①②③④⑤⑥⑨~⑭는 그대로다(⑧은 닫음).

## 골목 3차 검증 뒤 수리(검증 3)에서 넘긴 항목

검증 2를 다시 검사해 남은 한 가지(c089 줄 끝)와 작은 아홉 가지를 고친 단계다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. s는 설정 안 값이다. 그림은 모두 모형 그림이다.

- **c089 흰 줄(검증 2에서 끝을 너무 일찍 자른 것 되돌림)** · 위 "c089 줄 끝" 항목에 적었다. 두 줄을 길 끝 s 116.3까지 이었고(검증 3의 값은 왼쪽 s 4.7~116.3, 오른쪽 s 4.9~116.3이다. 검증 4가 오른쪽을 s 114.7에서 끝냈다: 왼쪽 s 4.7~116.3, 오른쪽 s 4.9~114.7. 옛 모형 s 0~116.9에서 칠이 없는 곳은 s 0~4.7과 오른쪽 s 114.7~116.3(663708117의 아스팔트 밑)뿐) 정지선 오른쪽 끝이 줄 위에 앉는다. 663708117의 두 줄은 지워진 적이 없다(위 B3 항목 정정).
- **c072 첫 칸** · 오른쪽 면이 s 96~108에서 천천히 올라 첫 칸 한둘을 약 1.5 m 잘랐다. 항공사진 띠(`c072-z-95-180`)에서 첫 칸의 선이 s 96.8부터 t +4.6~+7.8에 선다. 이제 면은 s 90에서 +3.0, s 94에서 +4.6, s 97에서 +7.0이고 s 97~158은 +7.0~+7.8, s 158~172는 +4.0까지 좁아진다(검증 3 값; s 142 뒤는 검증 4에서 다시 읽어 바꿨다. 위 "c072 오른쪽 면"과 검증 4 절). 앞서 문서에 쓴 "+7.0~+7.8, s 97~165"는 s 165에서 +5.8이라 맞지 않았다. 이 변경으로 왼쪽 줄 s 86.4~89.2가 반폭 한계에 걸려 잘려 왼쪽 줄 설정을 s 84~92에서 −3.75(연석 −4.5에서 0.75 m 안쪽; 앞은 0.55 m)로 옮겼다.
- **c072 칸 앞 흰 줄** · 검증 3에서 s 97~176 한 줄(설정 t +3.0~+3.2)로 더했으나 검증 4가 틀린 것으로 가렸다(아래 검증 4 절): 칸 앞 선은 축과 나란하지 않고 비스듬하다. 지금은 두 줄(s 98.3~131.9와 s 143.3~174.8; 장면 t +3.3에서 0.0으로, +3.8에서 +3.2로)이다. 옛 모형은 s 98~158에 흰 줄이 없었으므로 이 두 줄은 A4 삭제가 아니라 더한 것이고, 칸 사이 구분선은 그리지 못한다(A12).
- **c012 s 402** · 위 항목. 단차를 평활하지 않는 18 m 행으로 따로 두었다. 사진이 가르지 못해 옛 읽기를 따랐다.
- **문서 숫자 정정** · ① 검증 2의 원인 문단이 c072의 두 무리를 오른쪽(서쪽) 비탈이라 쓴 것을 고쳤다: (860, 122.5)의 254칸은 서쪽이고 (882.5, 107.5)의 96칸은 모두 길 왼쪽(동쪽)이며 8969f11에서 왼쪽 면을 넓힌 데서 왔다. ② 1 m 넘는 칸은 129개이고 128개가 c072 서쪽 둑, 1개가 c136(−1.26 m)이다. ③ 땅을 따라 움직인 도로: 검증 3 값은 d2bca70과 평면 점이 같고 y만 다른 도로가 고유 id 기준 114개(차로 실측 도로 4개, 체인 밖 도로 110개, 최대 0.19 m), 기록 기준 116개이고 평면이 달라진 도로가 "47개"라고 적었다. 검증 4가 다시 셌다: 장면 기록 945개, 고유 id 920개(24개 id가 여러 번 나온다)에서 평면이 달라진 도로는 id로도 기록으로도 22개(점 수가 달라진 20개와 667340978, 660443910)이고 47개는 틀렸다. y만 다른 도로는 id 기준 115개(차로 실측 4개, 체인 밖 111개), 기록 기준 116개다(같은 방식으로 세면 e419844도 id 115개, 기록 116개다. 검증 3의 114개는 id의 기록이 모두 바뀐 것만 센 값이다: 668874505는 기록이 둘이고 하나는 y만 바뀌고 하나는 같다. 기준: 기록 945개, 고유 id 920개, 기록이 둘 이상인 id 24개(기록 49개); 차로 실측 4개는 130211348, 469363025, 473814347, 672601505, 최대 0.19 m). ④ 바뀐 곳의 1 m 넘는 칸 단차: 2.5 m 칸의 네 모서리 가운데 하나라도 0.05 m 넘게 바뀐 칸을 세면 269에서 259(최대 3.48에서 3.41)이고 왼쪽 위 모서리만 보면 248에서 240이다. ⑤ c072 폭: 도시 자료의 폭 중앙값 9.30 m(정점 폭의 중앙값, 7.5~12.6 m)이고 도로 한 줄 폭은 9.76 m다. 앞서 쓴 9.25 m는 설정 정점 폭의 중앙값이었다. ⑥ B3의 사진 이름은 `al-c136-xs2`가 아니라 `al-xs2`다. ⑦ B1 "G5가 새로 센 네 칸"은 세 칸이다. ⑧ c089 오른쪽 줄 간격은 위 c089 왼쪽 면 항목에 구간별로 적었다.
- **건물 ec6bb86e(Overture, 범어2길 916892459 s 51~64 곁; 검증 4에서 근거 정정)** · 8969f11의 새 길 면이 건물을 다시 잘라 윤곽이 7개에서 11개 점, 면적 603.3에서 621.7 m²(+18.5 m²)가 되었다(9044e91과 같다). 앞서 이 절은 "옛 윤곽이 길 모퉁이를 더 깊이 파고 있었고 새 윤곽은 항공사진의 둥근 모서리를 따라 옛보다 항공사진에 가깝다"고 적었으나 틀렸다. 항공사진(타일은 서쪽 가장자리 z −44~−24 전체를 확인하고, 띠 `al-c062-z1`은 z 약 −33~−42만 보인다)에서 실제 지붕의 서쪽 가장자리는 x 약 −507.0(z −44)에서 −508.1(z −24)까지 곧고 북서 모서리는 직각이며, 범어2길 c062 동쪽 연석(x 약 −512.5~−512.9)과 건물 사이에는 주차된 차와 나무 줄이 있다. 새 서쪽 벽은 z −24~−38에서 연석을 따라 x −511.5~−512.9에 선다. d2bca70의 벽보다 서쪽으로 z −24·−25에서 0, −28에서 0.3, −30에서 0.6, −32에서 0.9, −34에서 1.4, −36에서 2.1, −37에서 2.3, z −37.7에서 최대 2.5, −38에서 2.3, −40에서 1.3, −42에서 0.2 m 옮겼다. 곧 0~약 2.5 m이고 1.3 m 이상은 z −33~−39뿐이며, 실제 지붕 벽에서 옛보다 최대 약 2.5 m 더 멀다. 원인은 건물 윤곽이다: Overture 윤곽이 실제 지붕보다 약 3.3~4.0 m 서쪽, 약 7.5~7.7 m 북쪽에 놓여 있다(윤곽은 z −53.5~−22.2, 카카오 항공사진의 실제 지붕은 x −500에서 z −44.7~−15.3이고 둘 다 길이 약 29.4 m다. 윤곽의 북쪽 약 8 m는 항공사진에서 주차된 차 위에 놓인다. 건물 높이가 약 7 m라 지붕 기울기로는 설명되지 않는다). 윤곽은 길 공간에 잘려 모양이 바뀐다. 윤곽 덮어쓰기가 없고 건물은 이 작업 범위가 아니라서 윤곽은 고치지 않았다. 고친 길이 이미 있던 윤곽의 어긋남을 드러냈다고 보고 이번 작업에서 받아들였다(주 대화 결정). 길 축에서 건물까지 3.18에서 3.14 m, 그려진 길 면과 겹침은 3.15에서 3.29 m²로 거의 같다. 열린 항목: 이후 건물 작업에서 항공사진으로 이 건물 윤곽을 고친다.
- **c089 왼쪽 면 s 0~5(열린 항목)** · 밝기 단면은 밝은 띠를 약 −4.0 m에 두는데 면은 −3.5 m다. 항공사진 띠(`c089-z-0-40`)에서 이 자리는 나무 그늘이고 밝은 띠는 −3.3~−2.2(띠 틀) 사이에 걸쳐 있어 0.5 m 어긋남이 사진으로 가려지지 않는다. 바꾸지 않고 열린 항목으로 둔다(±0.5 m).
- **시험** · `tests/test_profile_hand_rules.py`가 손 규칙마다 맞는 조각 수와 그 조각이 이루는 길의 s 범위까지 고정한다(229418549 1개 s 73.86~77.72, 473814347 1개 s 494.93~498.92, 914949136 1개 s 39.35~43.29와 1개 s 51.10~54.98, 허용 0.05 m). 기존 시험은 고치지 않았다.
- **땅 높이: 나무 메쉬를 숨긴 그림** · 검증 2의 그림은 눈높이에서 나무 수관만 보였다. 이번에는 `window.ys`(vite dev)의 `canopy-*` 인스턴스 메쉬 45개를 카메라 레이어에서 빼고(검증용, 나무 코드·자료·시험은 건드리지 않았다) c072 서쪽 둑 (860, 122.5)과 동쪽 (882.5, 107.5), c012 공장 터 (590, 72.5), c089 (782.5, 490)을 옛(d2bca70)과 새 장면에서 같은 카메라로 낮 14시에 위에서 70 m, 비스듬히 약 30 m(높이 14 m, 양쪽에서)로 찍어 견주었다. 둑이 올라온 c072 서쪽은 절벽, 계단, 구멍이 없이 길 가장자리에서 완만한 풀 비탈로 이어지고(나무가 없으면 둑이 맨 비탈로 드러난다; 사진 `al-c072-s170b`가 보이는 길 아래로 내려가는 비탈과 가드레일과 모순되지 않는다), 비탈 너머 건물 터는 옛과 같은 높이로 서 있다. 동쪽 무리와 c012 터, c089 곁에서도 새 절벽·계단·구멍, 떠 있거나 묻힌 건물은 없었다. c012 터의 건물 659270484는 밑면이 0.45 m 올랐고 바닥과 벽이 그대로 맞닿는다(밑면과 그 아래 땅 차이는 전후 −0.84/−0.97 m로 같은 자리에 묻혀 앉는다). 땅 높이 변경 뒤 카메라: 9044e91의 시설 카메라와 견줘 땅이 0.05 m 넘게 바뀐 곳은 없어 `tests/facility.mjs`는 그대로다(9044e91과 이번 값 사이 0.05 m 넘게 바뀐 칸 45개, 최대 +0.41 m는 c072 오른쪽 면을 올린 둑이다).
- **최종 검사** · 생성기는 `a r1 r2 r3 y1 y2 y3 e1 e2 e3 e4 w1 w2 w3 w4 m1 m2 m3 f1 f2 f3 f4 g0 g1 g2 g3 g4 g5`를 이름으로 주어 돌렸고 앞선 도로는 바이트까지 같으며(`road-lanes.json`의 d2bca70 부분이 접두 바이트) 골목 길에 경고가 없다. `npm run scene`을 두 번 돌려 `public/scene`과 `data/overrides`의 파일 171개가 같다. 종류 3~10 나무 101그루는 기록 하나하나까지 같고(엄격 나무 검사 통과) 차도 안 나무는 4그루다. 만들어 내는 나무는 종류 0이 29,518, 종류 1이 6,496, 종류 2가 3,280이다(합계 39,395, 검증 2와 같다). 계곡 나무 파일 둘은 바이트까지 같다. 바깥 길 `outer-streets`는 네 값만 다르고(검증 2와 같다) `mobility.json`은 땅 높이 열 값이 0.01 m 안이며 `alignment.json.gz`는 y 세 값이 0.002 m다(그래서 `test:traffic`은 돌리지 않았다). 땅은 0.05 m 넘게 5,553칸, 0.2 m 넘게 1,457칸(50무리). 건물 밑면 50개(0.05 m 넘게 6개)가 땅을 따라 움직인다. `test:geo` 123, `test:sim` 101, 빌드, prettier, ruff, 차로 검사(옛과 같다), G5(잃은 가로등·칸·신호 문 계획·횡단 보행로 없음)를 통과했다. 브라우저 검사: `tests/facility.mjs`를 포함한 40개 모두 통과(실패 0).
- **열린 항목** ① c072 오른쪽 면 s 90~97의 오름은 항공사진 띠에서 읽은 첫 칸 선에 맞췄을 뿐 앞선 칸 폭은 ±0.5 m다. ② c072 칸 앞 줄은 칸 사이 구분선 없이 한 줄이다. ③ c089 정지선 뒤 줄은 곡선이 아니라 직선 둘이다. ④ c089 왼쪽 면 s 0~5는 위와 같다. ⑤ c012 s 396~402의 가운데선 이동 위치는 사진이 정하지 못한다. ⑥ 검증 1·2의 열린 항목은 그대로다.

## 골목 4차 검증 뒤 수리(검증 4)에서 넘긴 항목

e419844를 다시 검사해 남은 네 가지(c072 칸 앞 줄과 오른쪽 면, 건물 ec6bb86e 근거, 문서의 센 기준, 빠진 A4 항목)와 작은 둘(B3 문장, c089 오른쪽 줄 끝)을 고친 단계다. c072의 오른쪽은 세 번 바뀌어 둘째 의견이 처음부터 다시 읽었고 이 수리는 그 읽기를 따랐다. 사진 이름은 로컬 작업 그림의 것이고 저장소에는 넣지 않았다. s와 t는 설정 안 값이다. 설정 t는 장면 t(연석 중앙선에서 잰다)보다 s 100~165에서 1.1~2.3 m 크다(차 D는 s 100에서 1.1, s 105~120에서 1.3, s 125에서 1.4, s 130~135에서 1.5, s 140에서 1.7, s 145에서 1.9, s 150에서 2.2, s 155에서 2.3, s 160에서 2.1, s 165에서 1.6, s 170에서 0.6, s 175에서 0.0). 둘째 줄은 s 143.3에서 장면 t 약 +3.8로 시작한다.

- **c072 칸 앞 흰 줄(검증 3 정정)** · 검증 3의 한 줄 `w! 97:3.0 130:3.1 158:3.1 176:3.2`는 s 97~110과 s 143~156에서 칸 앞에 있지 않았고(장면 t +2.02~+1.59, 항공사진의 길과 나란한 흰 선은 s 104~108에서 +2.6~+3.6, s 147~152에서 +4.0~+4.6) s 114~132에서는 칸 안쪽 1.2~1.6 m에 있었다. 칸 앞 선은 축과 나란하지 않고 비스듬한 직선이다: 설정 t +4.3(s 98~105)에서 +1.85(s 118~128)로 내려가고 전기차 칸(s 133~139)에서 +1.0~+1.4다. 전기차 칸 끝은 사선으로 s 143.5에서 +5.6으로 건너뛰고 거기서 천천히 내려가 s 168의 +3.8에서 +3.1~+3.2 가장자리선이 된다. 두 줄로 바꿨다(각 45 m 안이라 평활하지 않는다): `w! 98.2:4.3 105:4.2 108:3.6 110:3.3 114:2.55 118:1.9 127:1.85 132:1.5`와 `w! 143.5:5.6 152:5.7 156:5.3 160:4.8 164:4.2 168:3.8 172:3.4 176:3.15`. 만든 장면에서 두 줄은 s 98.3~131.9(장면 t +3.33에서 0.02)와 s 143.3~174.8(+3.76에서 +3.22)이다. 근거: 항공사진 띠(오른쪽은 s 95~105와 s 145~150만 밝고 s 155~180은 그늘이라, s 155~176의 줄은 사진 투영에 기댄다)와 사진 `al-c072-s130f`, `s130b`, `s170b`, `s170f`의 땅 투영(카메라 높이 3.0 m, 방위 보정 −2.75도), 새로 찍은 파노라마 장면 여덟 장(`x2-n101r`, `x2-n111r`, `x2-n121r`, `x2-n131r`, `x2-n141r`, `x2-n150r`, `x2-n160r`, `x2-n170r`). 불확실성은 s 96~110과 145~165에서 ±0.3~0.5 m, s 110~132에서 ±0.5 m(항공사진이 나무 그늘이라 사진 투영뿐이다)이다. 검증 3의 "`al-c072-s170b`가 s 158~169에서 줄과 맞는다"는 확인되지 않았다: 칸 앞은 설정 t +4.8~+3.8이고 옛 줄(+3.1)과 0.7~1.7 m 어긋났다. 내가 항공사진 띠에 줄을 겹쳐 본 결과 밝은 구간(s 143~152)의 줄이 보이는 흰 선 위에 앉았고 둘째 의견과 0.5 m 넘게 어긋나는 곳을 찾지 못했다. 그늘 구간 s 111~143은 따로 가리지 못했고 둘째 의견의 읽기를 그대로 썼다.
- **c072 그리지 않은 자리(A12: 0.5 m 안으로 가려지지 않음)** · s 91~98은 노란 사선 줄무늬 안전지대와 주황 말뚝이 자갈 마당 어귀에 있는 자리이고 칸이 아니다(`x2-patchA`, `x2-patchB`, `x2-patchC`; 항공사진에서 크림색). 앞서 문서가 "면 밖의 밝게 표시된 자국(x 849~851, z 77~82, s 91~96)이 칸인지 가려지지 않았다"고 둔 것은 이로써 칸이 아닌 것으로 가려졌다. 줄무늬와 말뚝은 그릴 수 없어 그리지 않았다(A12). s 132~143.5는 전기차 칸(초록)과 그 끝의 사선이라 길과 나란한 선이 아니고 ±0.7 m라 그리지 않았다. 이 둘이 줄에서 보이는 틈이다.
- **c072 오른쪽 면** · s 146~163을 칸 뒤까지 내보냈다(칸 뒤 설정 t +9.0~+9.4, 검증 3의 면 +7.6에서 +5.8은 1.6~2.2 m 짧았다). 새 값은 `146:9.0 150:9.2 157:9.2 160:9.0 163:8.5 166:8.0 169:6.2 172:4.0 180:3.8`이다(s 97~142 값은 그대로). 둘째 의견은 s 134~142를 전기차 칸 뒤 +6.7에 맞춰 +7.0으로 낮추라고 했으나(1.1 m 넘음), 면이 좁아지면 왼쪽 흰 줄 s 134~141이 반폭 한계에 걸려 잘려서(생성기 경고) 낮추지 않았다. 사진은 그 뒤가 덤불이라고 보이므로 이 1.1 m는 아스팔트가 아닌 자리를 칠한 것일 수 있어 열린 항목에 둔다. 따라서 "면이 칸 뒤에 닿는다"는 말은 s 146~166에서만 맞고 s 97~142는 ±0.5~1.1 m, s 166~172는 ±1 m다. 지운 것은 없다. 설정 값은 e419844보다 s 146~166에서 1.3~2.5 m(s 165에서 2.5 m) 나갔고, 장면에서는 면이 s 146에서 +1.0 m, s 158~160에서 최대 +2.0 m, s 166에서 +1.5 m 나갔다. 생성기 평활이 c072 왼쪽 면을 s 160~168에서 0.1~0.2 m 안으로, s 174~178에서 0.1~0.2 m 밖으로 옮겼다(왼쪽은 d2bca70보다 여전히 넓다; A4로 지운 것이 아니다).
- **땅 높이(검증 4 뒤)** · d2bca70과 비교해 0.05 m 넘게 바뀐 칸 5,564개, 0.2 m 넘게 1,468개(50무리), 0.5 m 넘게 544개, 1 m 넘게 157개(최대 +3.22 m, 최소 −1.26 m). 1 m 넘는 157개 가운데 156개는 c072 서쪽 둑(x 850~872, z 90~150)이고 1개는 c136(−1.26 m)이다. e419844와 비교하면 180칸이 0.05 m 넘게 바뀌었고(x 847.5~895, z 115~160, 최대 +1.19 m, 최소 −0.13 m) 모두 c072 서쪽 둑과 그 가장자리다. 면이 설정에서 1.3~2.5 m 나간 만큼 둑이 이어져 둘째 의견의 추정(+0.3~0.8 m)보다 더 올랐다. 무리표(검증 3과 달라진 것만): (860.0, 122.5) +2.50 m 254칸이 (865.0, 135.0) +3.22 m 265칸으로, (882.5, 107.5)가 +0.81에서 +0.83 m(96칸)로 바뀌었다. 나머지 무리는 검증 3과 같다. 가장 가까운 체인은 c072이고 길을 넓혀 성토 둑이 올라온 것이다. 격자 칸 사이 단차: 2.5 m 칸의 네 모서리 가운데 하나라도 0.05 m 넘게 바뀐 칸 기준으로 1 m 넘는 칸이 273에서 259(최대 3.48에서 3.41), 왼쪽 위 모서리만 보면 251에서 239다.
- **땅 높이 그림 확인** · 나무 메쉬 45개를 카메라 레이어에서 빼고(검증용, 나무 코드·자료·시험은 건드리지 않았다) c072 둑을 옛(d2bca70), 검증 3(e419844), 새 장면에서 같은 카메라로 낮 14시에 위에서와 눈높이와 비스듬히 찍었다(모형 그림, 저장소 밖). 둑이나 절벽, 계단, 구멍이 새로 생긴 곳은 없고 서쪽 성토는 매끈한 풀 비탈로 이어진다. 둑 위에 건물이 없고 건물 윤곽 아래 땅은 e419844와 같으며 떠 있거나 묻힌 건물이 없다. `tests/facility.mjs` 카메라는 e419844와 견줘 땅이 0.05 m 넘게 바뀐 것이 없어 옮기지 않았다.
- **c089 오른쪽 줄 끝** · 오른쪽 줄이 길 끝(s 116.27, t 3.99)까지 가서 663708117의 차선 안(그 길 중앙선에서 0.22 m, 그 길의 아스팔트 면에 가려짐)에서 끝났다. 줄을 663708117의 서쪽 가장자리선(중앙선에서 1.77 m)에서 끝내도록 마지막 설정점을 `(115, 4.75), (115.45, 4.8)`로 줄였다. 만든 줄은 s 114.74(t 3.63)에서 끝난다. 옛 모형이 그린 s 114.7~116.3은 663708117의 아스팔트 밑이라 끝의 점만 보였으므로 A4 지운 칠 등록(위 B3 없앤 칠 항목)에 더했다. 왼쪽 줄은 건드리지 않았다.
- **c089 줄과 면 간격 정정** · 왼쪽 줄은 연석면에서 s 0~8에 0.40~0.49 m, s 8~20에 0.34~0.40 m, s 20~106에 0.29~0.46 m, s 106~116.3에 0.47~0.99 m 안쪽이다(앞서 "0.29~0.48 m"와 "s 106~116에서 0.46~0.96 m"는 장면 값과 달랐다; 장면 `marks.lines`와 `widths`를 0.25 m마다 읽은 값이다). 오른쪽 줄은 s 5~8에 0.57~0.72 m, s 8~20에 0.36~0.56 m, s 20~106에 0.30~0.43 m, s 106~114.7에 0.42~0.66 m 안쪽이다.
- **c072 폭(검증 3 정정 ⑤ 이후)** · 면을 s 146~166에서 내보낸 뒤 도시 자료의 정점 폭 중앙값은 9.48 m(7.5~13.65 m), 도로 한 줄 폭은 10.18 m다(검증 3 값 9.30 m, 9.76 m).
- **세는 기준** · 위 "문서 숫자 정정" ③과 "최종 검사"에 적었다: 도로 기록 945개, 고유 id 920개, 평면이 달라진 도로 22개(id로도 기록으로도), y만 다른 도로 id 115개·기록 116개.
- **최종 검사(검증 4)** · 종류 3~10 나무 101그루는 기록 하나하나까지 같고(엄격 나무 검사 통과) 차도 안 나무는 4그루 그대로다. 종류 0이 29,585에서 29,510, 종류 1이 6,487에서 6,510, 종류 2가 3,292에서 3,280(합계 39,465에서 39,401)이다. 계곡 나무 파일 둘은 바이트까지 같다. `outer-streets.json.gz`, `mobility.json`, `alignment.json.gz`는 e419844와 바이트까지 같아 d2bca70과의 차이는 검증 3의 값(바깥 길 네 값, mobility 땅 높이 0.01 m 안)과 같다. 생성기 경고 56줄은 모두 다른 체인의 것이고 골목 체인의 경고는 없다. `road-lanes.json`의 d2bca70 부분은 바이트 접두부다. `npm run scene`을 두 번 돌려 `public/scene`과 `data/overrides`의 171개 파일이 같다.
- **열린 항목** ① c072 칸 앞 줄은 s 110~132에서 ±0.5 m다(항공사진이 나무 그늘이라 사진 투영뿐이다). ② c072 s 91~98의 안전지대 줄무늬와 말뚝, s 132~143.5의 전기차 칸과 사선 끝은 그리지 못했다. ③ c072 오른쪽 면 s 97~142는 칸 뒤 읽기가 ±0.5~1.1 m이고 s 166~172는 ±1 m다. ④ 건물 ec6bb86e의 윤곽은 실제 지붕보다 약 3.3~4.0 m 서쪽, 약 7.5~7.7 m 북쪽에 있다. 이후 건물 작업에서 항공사진으로 고친다. ⑤ 검증 1~3의 열린 항목은 그대로이고, 검증 3 열린 항목 ②(칸 앞 줄이 한 줄)는 비스듬한 두 줄로 바뀌어 대체됐다.
## 다방지하차도 서쪽 입구에서 넘긴 항목

2026년 12월 다방지하차도(c096 = 275735658, c097 = 170417856)의 서쪽 입구를 항공사진과 로드뷰로 읽어 지붕, 트렌치, 문틀을 모형에 더한 단계에서 보았지만 고치지 않은 것들이다. 방법과 오차는 [자료 설명](../data/README.md#지하차도-입구)에 있다. 읽은 값은 반올림한 숫자만 저장소에 있고 사진과 항공사진은 넣지 않았다.

- **바꾼 것: 지붕(1단계)** · 터널 지붕은 맨땅 광장과 나무가 아니라 아스팔트 도로다. 청운로 남쪽 길(c055 = 275739726)과 북쪽 길(c063 = 275739727)이 지붕 위에서 양산대로 서쪽 가장자리까지 합쳐진다. 항공사진 `u13-dabang-w`와 거리 사진 `u13-roof-north`, `dp-r2`, `dp-r3`이 아스팔트만 보여 준다(나무도 풀도 없다). 지붕은 두 길의 왼쪽 연석면(c055 s 223.85~251.58, c063 s 52.42~21.51) 사이를 이은 면으로 문틀에서 양산대로 서쪽 가장자리(문틀과 6° 기울어진 선)까지 간다. 노란 도류대 둘(서쪽 D 모양 호 셋은 문틀 쪽이 열려 있고, 동쪽 섬은 겹 윤곽 셋)과 흰 양보 삼각형, 지붕 위로 두 길의 횡단보도를 잇는 줄무늬 22개(길 방향의 짧은 줄을 남쪽 길 왼쪽 연석에서 북쪽 길 왼쪽 연석까지 0.92 m 간격으로 쌓았다. 처음에는 줄을 길과 직각으로 그려 여섯 개의 긴 줄이 되었다가 고쳤다)를 항공사진(항공사진 읽기 ±0.3 m)에서 읽어 그렸다. 자료는 `data/overrides/underpass-portals.json`, 그리기는 `src/world/portals.ts`, 땅은 `pipeline/portals.py`다.
- **바꾼 것: 남동 모퉁이 교통섬(1단계, 사용자가 말한 연한 들쭉날쭉한 쐐기)** · 쐐기는 c055 오른쪽 가장자리, 661090809(연결로, 폭 5 m) 왼쪽 가장자리, 양산대로 서쪽 가장자리 사이에서 어느 도로 면에도 덮이지 않은 땅이었다(1 m 칸에 보도 색으로 칠해 연하고 들쭉날쭉했다). 항공사진 `dp-a2`에서 이곳은 노란 선으로 둘러싼 회록색 보행 섬이다. 아홉 꼭짓점이 세 길의 가장자리에 닿게 놓고 `curb` 묶음의 보도 무늬로 칠하고 노란 윤곽선(0.15 m)을 그렸다. 높이는 붙은 길 가장자리에서 오고, 양산대로 쪽이 c055 쪽보다 약 1 m 높아 섬이 그만큼 오른다. 측량하지 않은 길 661090809에 닿는 세 꼭짓점은 그 길을 그리는 `roadEdges`의 가장자리 높이(축 높이와 땅 + 0.113 중 높은 쪽)에 놓아 틈이 없다(처음에는 0.113 m 떠 있었다). 섬의 서쪽 끝과 c055 오른쪽 연석, 연결로 661090808의 왼쪽 가장자리 사이에 남은 좁은 맨땅 쐐기(x 908~917, 최대 1.4 m 폭, 약 6 m²)와 661090808의 끝과 661090809의 시작 사이 틈은 항공사진 `u13-dabang-w`에서 노란 가장자리선이 있는 아스팔트라서 `fills`의 두 번째 윤곽(`tone: asphalt`)으로 `road` 묶음에 같은 아스팔트 색으로 덮었다.
- **지운 것(사진이 도로라고 보여 준다)** · ① 지붕 위 맨땅 광장(x 897~925, z −330~−351)과 그 위의 가로수 여덟 그루: (903.5, −334.5), (898.5, −346.5), (913.5, −336.5), (909.5, −349.5), (919.5, −352.5), (923.5, −339.5), (923.5, −342.5), (923.5, −352.5), 모두 종류 2이고 앞의 두 그루는 어귀 구덩이(Y −0.7)에 서 있었다. 사진 `dp-a1`, `dp-a2`, `dp-r2`, `dp-r3`, `u13-roof-north`, `u13-dabang-w`는 이 자리 전체가 아스팔트임을 보여 준다(`u13-roof-south`는 트렌치 안에서 문틀을 본 사진이라 지붕을 보여 주지 않아 근거에서 뺐다). 같은 광장 둘레의 세 그루((905.5, −360.5), (896.5, −357.5), (885.5, −355.5))는 지붕 밖이라 남았다. ② 연한 쐐기 땅(위). ③ c055 왼쪽 `open` 가장자리 띠 가운데 지붕 포장 밑으로 들어간 부분(눈에 보이던 맨땅 띠).
- **지형(1단계)** · 지붕·교통섬·아스팔트 쐐기 아래 땅은 `pipeline/portals.py`의 `pave()`가 내린다. 교통섬과 쐐기는 그 자리에서 가장 가까운 가장자리 높이(칸 대각선 2.5 m×√2 안의 가장 낮은 곳)보다, 지붕은 그 x에서 두 연석 가운데 낮은 쪽보다 0.15 m 아래로 내린다. 그래서 "면보다 0.15 m 아래"는 면의 가장 낮은 자리에서만 맞고 높은 쪽은 더 내려간다: 지붕 동쪽 끝, 양산대로 서쪽 가장자리 밑은 최대 1.2 m 내려가는데(x 925와 927.5 칸, 모두 양산대로 노면 밑이다) 지붕이 양산대로보다 낮기 때문이다(아래 승인 필요 ③). 처음 커밋은 교통섬 전체를 가장 낮은 꼭짓점 높이(3.05)로 내려 (925, −327.5)를 1.33 m 내렸고 661090808·661090809 남쪽 풀밭(x 911~917, z −323.9~−323.0)을 옛 모형보다 최대 0.29 m 낮췄다. 이제 섬 가장자리 높이를 따르게 해서 풀밭은 0.10 m 이내(풀밭과 도로 가장자리 틈 0.1 m 안쪽)이고 (925, −327.5)는 −1.04 m다. 지붕 윤곽은 c055와 c063의 왼쪽(지붕 쪽) 연석이다. 처음에는 부호 오류로 오른쪽(바깥) 연석을 써서 두 길 전체와 바깥 연석 밖 3.5 m까지 내렸다(양산대로 밑 한 칸 −0.72 m, 교통섬 서쪽 끝 −0.3 m). 고쳤고 `tests/test_portals.py`가 지붕 윤곽이 두 길의 중심선과 바깥 연석을 덮지 않는지 검사한다. 면에 한 귀퉁이라도 닿는 땅 칸은 그 꼭짓점이 모두 내려가므로 면 바깥 한 칸(2.5 m) 안의 땅도 함께 눌린다(바깥 한 칸 안의 눌림이 면 가장자리 연석과 도로 면 밖에서 보이지 않는지 모형 그림으로 확인했다). 건물 바닥은 0.01 m만 움직였고(아래 2단계 항목) `tests/facility.mjs` 카메라 아래 땅도 0.05 m 넘게 움직이지 않았다.
- **나무(1단계)** · 종류 3~10은 101개 그대로(하나씩 같음)이고 `valley.bin.gz`와 `valley-low.bin.gz`는 바이트 동일하다. 종류 0~2(절차 나무)는 길 면이 바뀌어 재배치된다: 종류 0 29,510 → 29,488, 종류 1 6,510 → 6,526, 종류 2 3,280 → 3,272(전체 39,401 → 39,387; 골목 실측과 교통 개선이 들어온 `dev` 5047b01 기준으로 다시 쟀다). 두 장면에 모두 있는 39,374곳에서 종류가 바뀐 곳 4,891, 크기가 바뀐 곳 16,621, 높이가 바뀐 곳 224곳이고, 사라진 27곳 가운데 지붕 위 여덟 그루(위 목록, 모두 종류 2)를 뺀 19곳은 지도 가장자리 곳곳의 먼 자리(종류 0 열여덟, 종류 1 하나)다. 이 열아홉 그루의 원인은 이 커밋이 바꾼 길 면이 절차 나무를 다시 뽑게 한 것이다: 파이프라인을 처음부터 다시 돌리면 바이트 동일하게 같은 장면이 나온다. 새로 생긴 13곳은 모두 포탈에서 멀다. 지운 나무는 위의 여덟 그루다.
- **승인 필요(1단계)** · ① c063 왼쪽의 지붕 구간(s 약 21~52)은 `kerb`(높은 연석)로 그려지는데 사진(`dp-a2`, `u13-roof-north`)은 흰 점선 가장자리와 흰 점선 고어((895.4, −348.6) → (904.8, −350.4))를 보여 준다. 차로 설정 `kerb` → `open`과 점선이 필요해 건드리지 않았다. ② c055의 오른쪽 가장자리는 x 908 동쪽에서 실제 연석보다 약 2 m 남쪽이라 실제 교통섬의 일부를 덮는다. 모형의 틈만 포장했다. ③ 양산대로의 평평한 단면이 x 925 둘레에서 청운로보다 높다. 교통섬은 이를 비탈로 잇는다. 지붕 동쪽 끝은 옛 이음을 그대로 두지 않았다: 전에는 광장 땅(4.22~4.41)이 양산대로 서쪽 가장자리(4.42~4.80)에서 0.2~0.4 m 안쪽이었고, 지금은 지붕의 마지막 줄이 (925.45, −336.84)에서 (926.54, −357.64)까지 4.03에서 3.50이라 양산대로보다 0.73~0.94 m 낮은 채 약 21 m를 맞닿는다. 양산대로의 열린 가장자리 앞치마가 지붕 위로 0.5~0.75 m 내밀고 그 밑 땅(3.27~3.33)은 `pave()`가 약 1.1 m 낮췄다. 이음을 맞추려면 지붕이나 양산대로 가장자리의 높이를 바꾸어야 해서 하지 않았고 승인이 필요하다.
- **바꾼 것: 트렌치 깊이와 옹벽(2단계)** · c016(275735653)의 끝과 c017(170417862)의 시작이 해발 6.39 m에서 1.60 m(Y −0.61 → −5.39)로 내려가고 x 815에서 875까지 5.9, 4.8, 3.5, 2.3, 1.7 m로 내려간다(사진 `dp-p1`, `dp-p2`, `dp-z1`, `dp-z3`, `dp-n4`와 네이버 파노라마의 상대 고도, 서쪽 방향 차로 x 815~865에서 −4.7 m, 동쪽 방향 차로 x 852까지 −3.8 m; 읽기 오차 ±0.7 m). 옹벽은 `road-structures.json`의 `walls`(x 805에서 끝까지)로 땅이 따라 내려가게 했고 `trench()`가 옆 지상 길(c055, c063)의 연석까지 크림색 타일 면을 세우고 갓돌을 그 연석에 맞춰 덮개 틈이 없다. 노란 강관 세 줄(바닥 위 1.2, 2.4, 3.6 m)과 황흑 줄무늬 연석을 트렌치 전 구간으로 늘렸고 강관 난간은 그대로다. 줄무늬 연석 띠가 경사에서 바탕 띠와 겹쳐 깨지던 것은 1.2 cm 띄워 고쳤다. 설계 값 x 860 바닥 −4.7은 평활화 뒤 −4.56이다.
- **바꾼 것: 문틀(3단계)** · 문틀 선(c016 끝 1.1 m 앞, c017 시작 0.43 m 앞, 항공사진 기울기 6°)에 연한 회색 콘크리트 머리보(트렌치 바닥에서 개구부 5.0 m 위부터 지붕 위 0.25 m까지, 두 옹벽 안으로 0.6 m씩, 깊이 1.2 m), 가운데 분리대 위의 크림 타일 기둥(폭 1.3 m, 밑에 흑황 띠)과 안쪽 4 m, 8 m 기둥(사진이 열린 기둥 줄을 보여 준다), 어두운 안쪽 12 m(바닥, 노란 타일에 남색 판을 붙인 옆벽과 노란 강관, 천장, 뒷벽, 벽 위 LED 띠), 머리보 위의 강관 난간(트렌치 난간과 이어진다), 이름 "다방지하차도"와 청록 원 로고(북쪽 개구부 위)와 높이 제한 4.8 m 표지(남쪽 개구부 위, 지름 0.9 m)를 더했다. 사진 `dp-z1`, `dp-z3`, `dp-n1`, `dp-n2`, `dp-n4`, `dp-p1`, `u13-portal-trench`와 OSM 4.8 m(way 170417856의 `maxheight`)다. 머리보 면 높이는 3.15 m, 바닥에서 위까지 약 8.1 m(사진 3.0 m와 8 ± 0.6 m)다. 이름의 글자 높이는 0.6 m로 두었고 사진으로 재지 못했다(±30 %). 어귀 땅은 `pave()`의 어귀 상자(문틀에서 12 m, 벽에서 벽까지)가 바닥 9 cm 아래로 내린다.
- **지형·나무·교통(2단계, 옛 모형 d2bca70 대비)** · 0.2 m 넘게 바뀐 칸 묶음은 넷이다. ① 트렌치 바닥, 지붕과 교통섬 아래 466칸(x 808~928, z −355~−322, −8.62~−0.20 m, 모두 낮아졌고 0.2 m 넘게 높아진 칸은 없다): 도로 높이표의 깊은 바닥, 옹벽 `walls`의 0.35 비탈, `relief.clear`가 두 지상 길(c055, c063) 안쪽 가장자리 둘레를 낮춘 것, 지붕·교통섬·쐐기 아래 `pave()`, 어귀 바닥이다. ② (897.5, −357.5)와 (900, −357.5) −0.35, −0.32 m(c063 북쪽 보도의 바깥 가장자리), ③ (887.5, −355) −0.23 m, ④ (857.5, −355) +0.20 m: 세 곳은 `settle()`이 시작하기 전 땅 맞춤 단계의 값이다(`settle()` 직전에 (897.5, −357.5)가 이미 1.89 m였고 `relief.clear`와 `pave()`는 건드리지 않는다). `road-structures.json`에 더한 옹벽 구간(0.35 비탈)이 c017 북쪽 땅 맞춤을 바꾼 것으로 보지만 옹벽 구간을 빼고 돌려 확인하지는 않았다. 칸당 0.2~0.35 m가 2.5 m 칸 한 개에 퍼져 있고 c063 북쪽 보도 바깥 가장자리 풀밭이다. 모형 그림(위에서, 보도 바깥 가장자리 쪽)에서 풀밭에 계단이나 파임이 보이지 않았다. 처음 커밋은 c063 북쪽 한 줄(x 887~903, z −358~−355)을 최대 −1.68 m까지 내렸다. 원인은 `relief.clear`의 1:1 비탈이 옹벽을 몰라 트렌치 c017(바닥 −5.4)에서 9 m까지 땅을 깎은 것이고, 어귀 쪽 8 m의 지하 구간(`Terrain.mouths`)도 같았다. 이제 옹벽이 서는 구간(`road-structures.json`의 `walls`)은 `settle()`의 뼈대가 옹벽을 갖고 `clear()`가 옹벽 쪽을 `beds`처럼 가파르게(0.35 m당 1 m) 올려, 옹벽 뒤 땅이 지상 높이를 지킨다. 그런데 그 비탈이 연석 바로 옆 칸에서 시작하자 그 칸의 땅이 2.5 m 격자 보간으로 포장 밑에서 솟아 포장 위로 최대 0.39 m 나왔고(c017 s 29.5 (866.9, −343.1) 24.7 m², c016 s 491.5 (861.1, −326.9) 15.4 m²) 옹벽, 흑황 연석, 노란 강관이 땅에 얹힌 틀을 따라 최대 0.49 m 올라 물결쳤다(옛 모형에서는 땅이 포장 위로 최대 0.08 m, 틀 0.19 m). 그래서 옹벽 쪽 비탈은 연석에서 한 칸 대각선(3.6 m, `relief.WALL_ROOM`) 밖에서 시작한다. 이제 땅은 두 길 포장 모두 0.07 m 이상 아래에 있고 틀의 들뜸은 최대 0.04 m이며 `tests/portals.test.ts`가 이를 검사한다. 대신 연석 뒤 3.6 m 안의 땅은 도로 높이라 첫 커밋보다 최대 6.5 m 낮고, 옹벽은 옆 지상 길 연석까지 서므로 눈에 보이는 높이는 같다(옹벽이 서는 정거장은 c016 쪽 76개 가운데 44, c017 쪽 46개 가운데 42이고 `screens.ts`가 최소 수를 지킨다).
  지붕·교통섬 쪽에서는 `pave()`가 닿는 칸으로만 한정돼 처음 커밋의 약 3.5 m 띠가 사라졌다. 문틀 둘레에서 −5.48 m인 격자 점은 76개다(어귀 바닥 높이): 34개는 어귀 상자(`mouths()`, 문틀에서 12 m, 벽에서 벽까지) 안, 19개는 문틀 선 서쪽의 트렌치 바닥, 23개는 문틀 동쪽으로 상자 밖 최대 3.2 m의 지붕·청운로 두 길 노면 아래다(상자 밖은 불투명한 면 아래이거나 트렌치 안이다). 건물: 바닥이 0.05 m 넘게 움직인 것은 없다(이 단계의 숫자는 모두 `dev` 5047b01 기준이며, 옛 d2bca70 기준으로는 건물 넷이 0.01 m 움직였으나 5047b01 기준으로는 건물이 모두 같다). `city.json.gz`는 바이트가 같지 않다: 275735653과 170417862의 점 높이가 최대 4.78 m 내려가고 `walled`가 붙었으며, 숨은 터널 170417856과 275735658이 1.87 m와 2.01 m, 보도 아홉 곳이 최대 0.048 m, 서비스 도로 셋이 0.010 m 달라졌다(5047b01 기준). 바깥 길(`outer-streets.json.gz`)과 계곡 파일은 바이트 동일이다. 나무: 종류 3~10 101개는 하나씩 같고(나무 검사 통과) 종류 0~2(절차 나무)는 길 면이 바뀌어 지도 전체에서 다시 뽑혔다. 5047b01 기준 나무는 39,401 → 39,387그루이고 사라진 27곳(지붕 여덟과 지도 가장자리 곳곳 열아홉)은 위 1단계 줄과 같다. 지붕 밖 세 그루의 높이는 (905.5, −360.5) 그대로, (896.5, −357.5) 2.19 → 1.95, (885.5, −355.5) 1.66 → 1.60이다. 교통 8시간 모의(시드 42)는 5047b01에서 `dev`와 이 가지가 같은 값을 낸다: 통과 146,871, 순간 최대 475, 최장 정지 73.5초, 완료 59,563, 급제동 0. `mobility.json`은 5047b01과 두 길(경로 74와 77)의 y 배열만 다르고 4.78 m 내려갔으며, 모의 코드(`src/sim`)는 바꾸지 않았다.
- **승인 필요(3단계)** · 문틀 앞에서 차량이 사라지고 나타나는 자리(`east` 차로는 문틀 1.1 m 안에서 끝나고 `west-in`은 0.6 m 밖에서 시작한다)는 그대로다. 두 차로를 어두운 안쪽으로 10 m 늘리는 것은 교통 쪽 변경이라 하지 않았다.
- **다음 단계** · 동쪽 입구(x 약 990, z −370, 모형 가장자리)와 남부지하차도(664947821, (973.6, −796.6))는 같은 뼈대(맨땅 덩어리, 문틀 없음; 입구를 `underpass-portals.json`에 더하면 `portals.ts`가 같은 부품으로 그린다. 남부는 타일 색, 남색 띠, 기둥 폭, 지붕 위 격자 가림막과 화단이 다르다)이고 이 단계에서 건드리지 않았다. 지상 쪽(c055·c063 바깥)의 돌무늬 난간벽과 그 위 난간, 트렌치 벽의 새장 사다리, 신호 기둥((904, −329), (907, −326), (923, −355)), 지붕 위 대각선 횡단보도(661090809 위 x 917~922, z −327.6~−322.8)와 분리대 양쪽 팔 가로등과 그물 판은 그리지 않았다.
- **검증 그림(다방지하차도 서쪽 입구)** · 모형을 직접 찍은 그림이다. [사용자 시점 사선](verification/m4-dabang-user.webp)(지붕, 도류대, 교통섬, 문틀과 트렌치), [트렌치 위에서 내려다본 문틀, 밤 21시](verification/m4-dabang-portal-night.webp), [남동 교통섬 끝과 풀밭 가장자리](verification/m4-dabang-tip.webp), 트렌치 안 눈높이 두 장([서쪽 트렌치에서 동쪽 문틀을 봄](verification/m4-dabang-trench-w.webp), [문틀 앞에서 서쪽 출구를 봄](verification/m4-dabang-trench-e.webp)). 사진과 항공사진은 저장소에 넣지 않았다.
