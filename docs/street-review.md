# 교통 시설물·거리 소품·녹지·이동수단 20종 검수 목록

[건물 사진 대조](building-review.md) · [시설별 지도 대장](review/street-sites.md) · [제작 기록](progress.md)

양산타워 중심 2 × 2 km를 기준으로 한다. **구현**은 화면에서 그리는 상태, **사진 대조**는 실제 형상이나 배치를 확인한 범위다. 체크 상자는 해당 행의 검수까지 끝난 경우에만 채운다. 사진이 없는 곳에 예시 모델을 쓰면 그 범위를 명시한다.

## 1. 교통 시설물

- [ ] **T01 신호등** — [차로 연동](../src/world/streetkit.ts)과 [신호 제어](../src/sim/traffic.ts). [양주로 3곳](building-review.md#14라-양주로-상가와-보호구역)을 포함해 [신호 제어 지점 18곳](#6차--양산시청역)에서 정지선 53개와 차량 신호기 75조를 연동했다. [금오13길](building-review.md#14가-금오13길-상가와-통학로)에서 양방향 3곳을 추가했다. [청운로](building-review.md#09-역세권-공공상업-시설)에서는 정지선 하나에 신호기 두 조를 쓴다. 실제 지도 노드 2개와 시뮬레이션 교차로를 구분해 확인한다. 좌·우회전 중간에 기둥이 차량을 관통하지 않는지, 진행 방향에서 신호가 읽히는지 본다.
- [ ] **T02 가로등** — [거리 조명](../src/world/night.ts)과 교량·산책로 조명. 도로 및 공원, 요금소의 광원 좌표는 첫 집계에서 931개였다. 금오13길을 추가한 뒤 다시 집계한다. 하천 쪽은 낮은 등, 간선도로는 긴 팔 형태다. 야경 사진과 다리 양끝, 교량 하부의 빛 번짐, 야간 저사양 화면을 확인한다.
- [ ] **T03 도로 표지판** — [방향 표지](../src/world/streetkit.ts) 10곳과 [요금소](../src/world/toll.ts) 차로 표시. 남양산IC 접근 사진에서 보이는 글자와 노면 유도선부터 확인한다. 도로명과 이동 방향, 가림 및 좌우 반전을 차량 시점에서 본다. 실제 길찾기 정보로 사용하지 않는다.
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

- [ ] **M01 승용차·SUV** — [차체](../src/world/vehicles.ts)와 [주차 차량](../src/world/parked.ts). 세단 4.58 × 1.83 × 1.46 m와 SUV 4.76 × 1.92 × 1.77 m의 차고 차이, 앞뒤 유리, 휠, 범퍼 및 전조·제동등을 각각 확인한다. 남양산IC 합류와 강변로 정지선, 주차면 안에서의 접지를 본다.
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

- **지하차도 입구(T05와 차로 조사)** · 남부·다방지하차도는 거리 사진에서 크림색 타일을 붙인 수직 옹벽, 남색(남부) 또는 노란(다방) 띠, 흑황 연석, 가드레일과 가로등이 선 중앙분리대, 이름을 쓴 흰 콘크리트 문틀과 가운데 벽으로 나뉜 두 개구부, 위쪽 난간과 내부 조명이 보인다. 모형은 흙 비탈이고 입구 안쪽 약 8.4 m만 평평한 바닥이다. 석산지하차도는 항공사진에서 z 970 무렵까지 지상이고 그 남쪽에 열린 옹벽 구간이 있는데, 지도는 z 951부터 지하로 표시한다.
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

- **트렌치 깊이** · 모형의 깎기는 1~2.5 m인데 실제 바닥은 약 5 m 아래(해발 6.2~6.4 m)다. 지금 옹벽과 강관 난간은 있는 땅을 따라 선다. 더 깊이 깎으려면 `road-structures.json`에 옹벽을 더하고 지형을 다시 돌려야 한다. 포털 벽면 가운데 x 899 너머는 c096·c097의 것이다. [분리대와 난간](verification/m4l-cw-median-obl.webp)과 [고가 쪽](verification/m4l-cw-portal-obl.webp)을 모형으로 찍은 그림이다.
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
