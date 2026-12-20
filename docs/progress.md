# 제작 기록

[설계](README.md) · [단계별 검사](06-delivery.md) · [공간자료와 라이선스](../data/README.md)

## M0 · 2026-12-13

**공간 기준을 고정했다.** EPSG:5187 좌표를 타워 중심에서 동쪽 +X, 남쪽 +Z로 옮겼다. [검사 결과](verification/control.json)에서 원점과 네 지점은 표의 반올림 좌표와 최대 0.064 m 차이다. 지표의 측량 오차를 뜻하지 않는다. [검사용 배치도](verification/control.svg)에서 주황색은 Overture 추가 후보, 회색은 OSM 건물, 빨간색은 대조점이다.

- 원본은 로컬 `data/raw/`, 배포와 무관한 재현용 자료는 `data/snapshot/`에 둔다. 고정된 OSM 객체 19,488개 중 2 km 범위에 건물 태그가 붙은 윤곽은 532개, Overture의 추가 후보는 185개다.
- 지표는 EGM2008 기준 30 m 표면 자료를 완만하게 보정하고, 타워 기초 추정값 7 m를 빼서 로컬 높이로 사용한다. 청운로 교량과 둑길의 실제 평면 교차점에서 모델 상판과 보행면을 분리했다. 비교용 충돌체와 전망층, 둑길 진입점은 검증 JSON에 기록했다.
- 2025-08-01 Sentinel-2 적색·근적외선 밴드로 식생 지수를 계산했다. 양산시 사진과 항공영상을 비교해 원형 타워와 남서쪽 긴 저층 건물의 배치를 확인했다. 창가, 교각과 도로의 높이는 추정이다.
- 재시작은 `uv sync --frozen`, `uv run python -m pipeline.validate`, `uv run python -m pytest -q` 순서다. 지도와 수면 방향, 복선 접속 검사 3개를 통과했다.
- 다음 단계는 M1 주간 전경이다. 수면에 닿는 지형, 실루엣과 건물 중복부터 검사한다.

## M1 · 주간 전경

**정적 뷰어와 장면 생성을 연결했다.** [전경](verification/m1-all.webp)과 [북쪽 위 배치](verification/m1-plan.webp)는 로컬 Chrome에서 촬영했다. 북쪽 위에서는 양산천 서쪽에 남양산역, 타워 동쪽에 램프, 북동쪽에 붉은 옥상 단지가 온다. 오른쪽 끝을 덮던 모바일 버튼을 위로 옮기고 하단 구도에 여백을 추가했다. 항공사진과 비교해 나들목 안쪽 식재 밀도와 둔치 색을 줄였다.

- `npm run scene`이 파이프라인으로 지형 61,401삼각형과 타워 단면을 GLB로, 윤곽 644개, 도로·보행로 936구간과 21,459그루의 추정 수목을 압축 자료로 만든다. OSM 514개를 우선하고 겹치지 않는 Overture 130개를 더했다. 맞닿는 외벽 3쌍에서 최대 약 1 ㎡ 겹침을 찾아 분리했다. 건물 쌍별 교집합 면적 0.01 ㎡ 미만, 타워 1개와 최상단 160 m, 수목 뿌리와 지형 검사까지 Python 테스트 7개가 통과한다.
- React 없이 TypeScript, Three.js와 Vite를 사용한다. `npm run dev -- --port 5187` 실행 후 별도 터미널에서 `npm test`를 쓴다. `node tests/shots.mjs`로 여섯 구도, 앞에 `MOBILE=1`을 붙여 터치 에뮬레이션 구도를 저장할 수 있다. 원본은 `work/shots`에 남는다.
- Chrome에서 1440 × 900, 390 × 844, 844 × 390, 360 × 740을 검사했다. 세로 120 m, FOV 60°에 대응하는 거리는 103.923 m, 평면 표적 9개 투영 오차는 0.001 CSS px 미만이다. 두 카메라 모두 같은 중심 부재를 선택했다. 네 모서리가 메뉴와 캔버스 경계 안에 들어오며 북쪽 위 구도에서는 지도 북쪽이 화면 위다. WebGL 2 비활성과 필수 GLB 404에서 정적 전경, 안내, 재시도를 확인했다.
- 지면과 도로, 차선, 교량은 깊이를 분리했다. 교량 높이와 경사, 가로수와 건물 높이 366개는 추정이다. 경사로 일부 접속과 차선은 M3 주행 때 재검사한다. 다음 단계는 M2의 정밀 타워, 시설동, 역과 도시철도, 6층 조망과 후미 추적이다.

### M2 작업 메모

- [양산시 전경 사진](https://www.yangsan.go.kr/yangsantower/img/main/main_visual.jpg), [첨탑 교체 후의 정면](https://www.idomin.com/news/articleView.html?idxno=834137), [탑신과 처마 상세](https://img1.newsis.com/2021/10/13/NISI20211013_0000845581_web.jpg), [타워 옆면](https://www.koreaeaglenews.com/news/articleView.html?idxno=108908)과 근경을 대조했다. 금속 격자, 세로 창열, 전망부 2층, 시설동 차양과 채광창, 정문, 탱크를 구현했다. 사진은 대조에만 썼다. 160 m 최상단과 114·120 m 바닥은 공식 기준이고 나머지 치수, 재질, 간판은 추정이다.
- [남양산역 외관](https://commons.wikimedia.org/wiki/File:Busan-subway-242-Namyangsan-station-building.jpg), [승강장](https://commons.wikimedia.org/wiki/File:Busan-subway-242-Namyangsan-station-platform.jpg), [2호선 전동차](https://commons.wikimedia.org/wiki/File:Busan-subway-2000-27th-unit-20090223.jpg)를 참고해 승강장과 후미를 만들었다. 길이 105 m 6량, 12초 정차는 모형의 가상 운행이다. 남쪽 겹교량의 추정 고도를 조정했다. 주차장 폴리곤에 들어가고 도로와 건물, 경사 조건을 통과한 1,350면 중 일부에 주차 차량을 놓는다.

## M2 · 전망대와 2호선

[타워 상세](verification/m2-tower.webp) · [정문](verification/m2-entrance.webp) · [6층](verification/m2-deck.webp) · [도시철도 추적](verification/m2-rail.webp) · [승강장](verification/m2-platform.webp)

- 외부를 향한 창틀 사이로 시점을 옮겼다. 초기 후보는 `control.json`, 실제 사용한 바닥은 `views.json`의 (-11.02, 120, 3.07)이다. 눈높이는 121.6 m다. 디오라마의 받침대와 외부 띠를 숨기고 전망대 내부 바닥과 천장, 창턱 및 난간을 켠다.
- 지형과 주요 외형은 초기 자료에 둔다. 해당 구역 확대 시 500 m 단위 타일 16개 중 가까운 구역의 창호와 발코니, 출입구, 간판, 자갈과 물가 식생을 추가한다. 각 건물의 상세 형상은 중심이 들어간 타일이 소유한다. 나무는 같은 시드의 인스턴스를 유지하고 거리별 가지와 수관 모양을 전환한다. 첫 원근 진입에서만 별도 위성 색면과 산지·건물 실루엣 약 532 KiB를 받는다.
- [최초 기준선](verification/m2-desktop.json)은 Apple M5 Pro, Chrome, 1440 × 900 CSS px에서 10초 예열 후 각 30초 동안 측정했다. 수목 단계별 최적화와 건물 상세 타일을 추가하기 전이다. 실제 모바일과 구분한다. 최적화 후 전경의 초기 화면은 삼각형 225만 개에서 121만 개로 감소했다. M4에 다시 측정한다.
- 전동차는 운행 ID, 편성 중앙, 후미 위치와 시뮬레이션 시각을 따로 유지한다. 차량 길이와 승강장 위치는 모형 설정이다. A선 한 편성을 운행한다. 두 선로의 정차 검사는 `npm run test:sim`으로 재현한다. 후미 카메라에서 전차선 기둥이 가려서 바깥쪽 5 m·높이 8 m 초안을 복선 사이 2~2.64 m·높이 약 5.9 m로 수정했다. 플랫폼과 겹교량 구간은 높이를 더 낮춘다.
- Chrome에서 마우스와 터치로 M2 전 구간을 완주했다. 중단, 늦은 응답, 기기 회전, 복귀, 동작 줄이기와 대상 이탈을 확인했다. 20 Hz 시험에서 각 선로 3회씩 정차점 오차 0 m, 정차 240틱을 기록했다. `node tests/rail-visibility.mjs`로 기본 추적 자세를 2.5 m 간격으로 검사했다. 816개 위치에서 후미 중앙과 카메라 사이에 철도 구조물·교량·건물이 걸리거나 표적이 벗어난 경우가 없다. 사용자가 임의로 회전하는 모든 각도에 대한 보장은 아니다.
- 남은 단계는 M3의 교통 시뮬레이션·추적·산책과 M4의 조명·드론·투어·저장 및 최종 검수다. 도로와 난간, 급커브 및 고가의 간격을 먼저 확인한다. 검수는 M1의 명령에 이어 `node tests/sites.mjs`, `node tests/field.mjs deck rail platform`으로 재현한다.

### M2 추가 검수 · 방문객 입구

- 사용자 제보 후 [양산시의 입구·진입로·광장 및 주차장 사진](https://www.yangsan.go.kr/yangsantower/contents.do?mid=0301000000), [정면과 하트 조형물](https://yun-blog.tistory.com/1874), 다방천 쪽 사진과 확대 항공영상을 대조했다. 북서쪽 긴 벽의 탑신 개구부를 방문객 주출입구로 해석했던 것이 오류였다. 시설동의 긴 축과 탑 위치는 유지했다.
- 방문객 출입문은 [진입로](https://www.openstreetmap.org/way/471335246)와 [주차장](https://www.openstreetmap.org/way/471335247)을 향하는 북동쪽 짧은 면으로 약 90° 옮겼다. 모형의 출입문 바깥 법선 방위각은 52.32°다. 출입문 중심축과 진입로 표본이 가깝게 만나는지 `node tests/entry.mjs`로 검사한다. 0.18 m는 모델 축과 지도 표본 사이의 최소 횡거리다. 실제 출입구의 좌표와 광장 치수는 추정이다.
- [주차장에서 본 입구](verification/m2-from-parking.webp) · [로비 앞 계단](verification/m2-lobby.webp) · [북쪽 위 평면](verification/m2-entryplan.webp) · [다방천 쪽 개구부](verification/m2-creeksign.webp). 계단·경사로, 캐노피와 하트 조형물, 주차면, 창열도 수정했다. 원본 사진은 저장소에 포함하지 않는다.

### M3 작업 메모 · 광장 사진 대조

- 추가로 제공받은 낮·저녁 정면 사진 두 장을 기준으로 하트를 계단 중앙에 놓았다. 이전 왼쪽 배치 기록은 이 변경으로 대체한다. 계단의 파란 띠, 좁아지는 캐노피, 흰 띠 조명, 입구 유리문과 하트 글씨, 한 쌍의 조형물을 모델링했다. 사진 원본은 포함하지 않았다. 공공 기관 상징물·조형물의 외부 공개 조건은 별도 확인 대상이다.
- [낮 정면](verification/m3-court-day.webp)과 [저녁 정면](verification/m3-court-dusk.webp)은 실제 Chromium 화면이다. 폭 11.2 m로 가정한 계단 바깥 폭에 상대적으로 하트 폭 약 4 m, 눈높이 약 1.6 m, 낮 세로 화각 약 54°를 맞췄다. 조명은 사진 대조를 위한 고정 조건이다. `node tests/entry.mjs`를 실행하면 [주차장](verification/m3-from-parking.webp)과 [광장](verification/m3-lobby.webp) 구도도 저장한다. M4 이전에는 전역 시각 조작과 연결되지 않는다.

### M3 작업 메모 · 추가 근경과 사선 다섯 장

- [정면 근경](verification/m3-court-pair.webp) · [자전거 거치대 쪽](verification/m3-court-bikes.webp) · [측면](verification/m3-court-side.webp) · [계단 아래](verification/m3-court-door.webp). 위의 정면 및 주차장 화면도 갱신했다. 왼쪽에서 보면 하트가 오른편에, 오른쪽에서 보면 왼편에 놓이는 원근 관계를 확인했다. 위치·치수는 사진 비례 추정이며 대조용 사진과 방문객 모습은 화면에 넣지 않았다.
- 입체 한글 현판, 처마 밑 패널, 조명, 유리문 게시물, 경사로 지지면, 계단 띠 두 가지와 조형물의 손·옆면·받침을 손봤다. 오른쪽 경사로와 계단 사이에는 관목과 벤치, 광장 왼쪽에는 거치대와 자전거를 추가했다. 계단 화분은 일부 시기의 사진에서만 보여 기본 풍경에는 포함하지 않았다.
- `node tests/entry.mjs`로 정면과 양 사선, 접근로, 저녁 구도 등 9장을 저장한다. 설치 위치와 방향 검사도 함께 실행한다. 연결 작업은 M3 보행·주행 순서로 이어간다.

## M3 · 강변 산책과 차량 추적

[보행교](verification/m3-footbridge.webp) · [보행자 근경](verification/m3-passers.webp) · [둑길](verification/m3-walk.webp) · [차량 후미](verification/m3-drive.webp) · [사선](verification/m3-quarter.webp) · [고가 아래](verification/m3-below.webp) · [교차로](verification/m3-urban.webp) · [시내버스](verification/m3-bus.webp)

- 도로 중심선에 대응하는 38개 방향 경로, 15개 유입부, 6개 합류 지점과 신호 2곳을 구성했다. 강변로, 삽량로, 양산역로, 청운로, 양산대로와 중앙고속도로지선, 남양산IC 램프가 포함된다. 같은 차로와 접속 차로의 앞차, 합류 우선순위, 정지선과 상충 이동을 계산한다. 차종·배차·차로 수 일부·차로 높이·신호 현시와 표지는 연출이다. 전 구역 통행과 실제 교통량을 재현하지 않는다.
- 양산타워 → 입구 광장, 물길 → 강변 산책 또는 보행교, 남양산IC → 차량 따라가기 또는 차량 선택으로 진입한다. 움직이는 차량을 누를 수도 있다. W A S D 또는 왼쪽 스틱으로 걷고 드래그로 회전한다. 교통은 일시정지와 0.5·1·2배속을 지원한다. 광장 및 하천의 17개 보행 구간은 지도상 연결을 확인한 곳에서만 이어진다. 계단·차도 통행은 지원하지 않는다.
- 172명은 길 안에서 왕복하고 두 방향의 통행을 분리한다. 발 디딤과 팔·무릎 움직임을 걸음에 맞춰 계산한다. 버스 노선 표시와 차량 번호는 가상이다. 모델의 수목은 교통 공간을 다시 비워 21,359그루다. 3D 장면은 644동, 936개 도로 및 보행 구간, 지형 60,168삼각형으로 갱신됐다.
- [10분 검사](verification/m3-traffic.json)의 시드는 42다. 20 Hz로 12,000틱을 진행했고 동시 최대 296대, 도착 1,071대, 교차·합류 856회, 최장 대기 36.3초였다. 차량 쌍 1,050,413회 근접 검사에서 접촉이 없었다. 적색 진입·차선 이탈·중복 점유·점유 미해제·90초 대기·초당 8 m/s 이상 급감속이 모두 0건이었다. 유입 중지 뒤 남은 차량도 없다.
- [추적 검사](verification/m3-chase.json) 중 삽량로 양방향에서 2호선 상판과 카메라가 충돌했다. OSM의 [철도 고가](https://www.openstreetmap.org/way/1470187754)와 [도로 교량](https://www.openstreetmap.org/way/170472153) 높이 순서에 맞춰 북쪽 철도 종단을 올렸다. [수정한 복층 교차](verification/m3-metrocar.webp)를 포함한 승용차와 버스 경로를 30·60 fps로 계산했다. 406,244개 카메라 표본 중 2,160개는 정차 위치에서 360° 회전했다. 시험한 조건에서 정적 충돌체 관통, 방향 반전과 추적 중단이 없었다. 실제 렌더링 성능은 M4에서 별도로 측정한다.
- [보행 검사](verification/m3-footpaths.json)는 보행로 중앙과 좌우 0.61 m에서 0.5 m 간격으로 상·중·하단을 검사했다. 높이 보정과 교각 제외 후 46,791개 표본에서 구조물과 지면이 통행을 막지 않았다. 하트 주변은 추가로 통행을 제한한다. 모든 임의 조작에 대한 보증은 아니다.
- `npm run scene` 후 `npm test`와 `npm run test:routes`를 실행한다. 로그는 `REPORT=docs/verification/m3-chase.json node tests/chase.mjs`처럼 재생성한다. `node tests/road.mjs`는 정지 구도, `node tests/explore.mjs`는 데스크톱과 터치 흐름을 캡처한다. 다음 단계는 M4 조명과 계절, 드론, 투어, 이미지 저장, 복구와 성능 검수다.
- Chrome 158에서 `npm test`, `npm run test:routes`, Ruff 검사를 통과했다. [터치 광장](verification/m3-m-exp-entry.webp) · [터치 보행교](verification/m3-m-exp-bridge.webp) · [터치 차량 추적](verification/m3-m-exp-drive.webp)은 휴대폰 화면을 에뮬레이션한 것이다.

## M4 · 관람 기능 연결

[드론 야경](verification/m4-c-night-png.webp) · [밤의 보행교](verification/m4-reflect-summer-21-bridge.webp) · [겨울 아침 전망대](verification/m4-reflect-winter-8-deck.webp) · [가로 화면 조작](verification/m4-mf-landscape.webp) · [시간 패널](verification/m4-mc-settings.webp)

- 탐색 버튼은 드론, 자동 투어, 전망대, 입구 광장, 둑길, 보행교, 도시철도, 차량으로 연결한다. 광장과 둑길, 보행교는 한 산책 모드의 다른 출발점이다. 드론은 지표 위 10~5,000 m, 중심에서 동서남북 각 980 m 이내다. 72초 투어는 합류부, 남양산역, 타워 순으로 진행한다. 동작 줄이기를 켜면 세 장면을 직접 넘긴다. 모드를 바꿔도 최초 디오라마 구도를 유지한다.
- 시계에서 계절·시간·하루 재생·저사양 모드를 바꾼다. 여름 15시가 기본값이다. 대표일과 [NOAA 태양 위치 근사식](https://gml.noaa.gov/grad/solcalc/solareqns.PDF)으로 계산한 기하학적 태양 방향을 사용한다. 현지 기상이나 실제 야간 조명 일정은 반영하지 않는다. 하루는 180초로 교통과 독립적이다. 낙엽수는 같은 위치에서 색과 수관을 바꾼다.
- 지도에서 추정한 도로와 길에 가로등 874개를 배치했다. 등기구 위치와 도로 높이로 야간 노면을 밝히고 교량 아래로 번지는 빛을 줄였다. 관람 시점 근처의 그림자를 세밀하게 그리고, 수면에 비칠 만한 건축물과 하늘을 낮은 해상도로 투영한다. 저사양 모드에서는 반사를 끄고 수목 단계와 화소 수, 그림자 해상도를 낮춘다.
- 카메라 버튼과 시간 패널에서 PNG를 저장한다. 이미지 본문에는 OpenStreetMap 표기와 주소, PNG iTXt에는 자료 출처와 링크를 기록한다. Chrome에서 다운로드한 파일 네 개의 크기, 문자, 블록 CRC를 검사했다.
- 투어 4,320구간, 드론 이동 2,255회씩 데스크톱과 터치로 검사했다. 브라우저에서 초기 구도 복귀와 중단 후 단일 입력, 교통 정지와 시간 재생 분리를 확인했다. `npm test`와 `npm run test:routes`가 통과했다. `node tests/weather.mjs`와 `node tests/air.mjs`는 재촬영용이다.
- WebGL 2 비활성과 필수 자료 손상은 전경 및 재시도 화면으로 처리한다. 교통 누락 시에만 배치 자료를 따로 받아 역과 복선 고가를 유지한다. 원경·정밀 타일의 일시적 실패, 잘못된 CRS, 그래픽 컨텍스트 상실과 복구를 재현했다. 겨울 21시 드론에서 복구 전후 카메라 행렬과 시간을 비교했고 정지 상태에서는 GPU에 추가 프레임을 제출하지 않았다.
- macOS Safari 26.6.2와 iOS 27.2 시뮬레이터 Safari에서 열 개 장면을 검사했다. [iPhone 17e 정문](verification/m4-ios-session.webp) · [드론 야경](verification/m4-ios-night.webp). 이 시점에는 통제된 전송·프레임·메모리 측정, Android, 면허 검수, 화면별 보정과 최종 재검사가 남아 있다. 첫 Safari 실행 지연은 반복 측정과 분리한다.

### 관람 피드백 · 마우스 이동과 드론 높이

- 오른쪽 버튼 또는 휠 버튼을 누른 채 끌면 모형을 옮긴다. 왼쪽은 회전, 휠 스크롤은 줌이다. 두 버튼을 산책과 드론에서 사용하면 시선 방향을 유지하며 이동하고, 전망대와 추적 화면에서는 시선을 돌린다. 드론은 E로 상승, Q로 하강, Shift로 가속한다. 드래그로 위아래를 보면 자동 각도 조절이 멈추고 시선 정렬을 누르면 다시 타워 쪽을 본다.
- 고도 상한을 500 m에서 5,000 m로 올렸다. 높이에 따라 이동 속도와 원근 카메라의 근거리 절단면, 안개와 반사를 조절한다. 공간자료 정밀도는 기존 범위와 같다. [약 500 m](verification/m4-high-500.webp) · [약 2,800 m](verification/m4-high-2800.webp) · [세로 화면 5,000 m](verification/m4-m-high-5000.webp).
- Chrome으로 전경·타워·수직 지도에서 각각 두 버튼을 시험했다. 기준점 이동 오차 0.01 CSS px 미만, 버튼 해제 뒤 정지, 보행 및 드론 이동, 기존 줌·회전 동작을 확인했다. 1440 × 900과 390 × 844 모두 최고점에서 모형의 네 모서리가 화면 안에 든다. 지표 위 10~5,000 m 경계 재검사도 통과했다. 재현 명령은 `node tests/mouse.mjs`, `node tests/flight.mjs`, `node tests/height.mjs`다.
- 좌우 회전 방향을 수정했다. 직교 구도 6곳에서 가까운 면의 기준점을 화면에 투영해 왼쪽·오른쪽 각각 끌어 본 12개 경우가 모두 이동 방향과 일치했다. 추적은 대상을 중심으로 돌고, 제자리 둘러보기는 풍경을 잡고 끈다. 관람 안내에서 회전·이동의 좌우 반전, 설정 유지, 기존 버튼 동작을 따로 시험했다.

### 관람 피드백 · 움직이는 대상 바로 추적과 접속 화면

- [차량 선택](verification/m4-pick-hover-drive.webp) → [승용차 추적](verification/m4-pick-drive.webp) · [객차 선택](verification/m4-pick-hover-rail.webp) → [도시철도 추적](verification/m4-pick-rail.webp) · [보행교의 보행자](verification/m4-pick-walk.webp) · [터치 추적](verification/m4-pick-m-walk.webp).
- 화면에 표시된 차체·객차·보행자의 위치를 사용한다. 마우스를 올리면 이름을 표시하고, 클릭 또는 탭 한 번으로 해당 대상을 따라간다. 누른 시점에 운행 ID를 고정한다. 손가락 두 개나 드래그로는 시작하지 않는다. 추적 중 다른 대상을 눌러도 최초 디오라마 구도를 보관한다. 교통을 멈췄다면 추적 대상도 정지해 있다.
- 정적인 건물과 교량, 지면으로 가려진 대상은 시선 검사로 거른다. 전차선 주위의 빈 공간은 카메라 이동만 막고 클릭은 통과시킨다. 수목의 낱잎이나 모든 부속물의 픽셀 단위 가림을 판정하지는 않는다. 보행자 추적은 산책 모드의 추가 구도다. [보행자 13개 경로](verification/m4-stroll.json)에서 30 Hz로 한 바퀴씩 진행한 382,679개 위치의 시선·눈 위치 경로를 확인했다. 기본 거리에서 정적 충돌체 관통 0회다.
- [정상 접속](verification/m4-startup.webp) 시 정적 장면을 불러오지 않는다. 로딩 동안 필요한 안내를 표시한 뒤 바로 3D 화면을 연다. 지연 응답 중 대체 이미지 요청 0건, WebGL 2 미지원과 필수 파일 누락 시에만 대체 이미지 및 재시도를 확인했다. `node tests/picking.mjs`, `node tests/stroll.mjs`, `node tests/fallback.mjs`로 재검사한다.

### 관람 피드백 · 근접 회전

[시작 구도](verification/m4-near-court-start.webp) · [변경 전](verification/m4-old-near-court-orbit.webp) · [변경 후](verification/m4-near-court-orbit.webp) · [전망부](verification/m4-near-crown-orbit.webp) · [정차 차량](verification/m4-near-car-orbit.webp)

화면 가운데 목표를 놓아도 회전축이 원래 높이에 남아 가까운 물체가 회전과 동시에 화면에서 사라질 수 있었다. 이동·확대 후 화면 중앙에서 실제 장면까지 거리를 계산해 [회전축을 다시 맞춘다](07-camera-system.md#디오라마-근접-회전). 전경의 회전 속도는 유지하고 가까이에서는 낮췄다.

1440 × 900에서 교통을 멈추고 목표물을 중앙에 맞춘 뒤 오른쪽으로 60 CSS px를 끌었다. 표의 오차는 목표물이 화면 중앙에서 이탈한 거리다. 최초 구도와 조작량을 유지한 채 비교했다. `node tests/orbit.mjs`가 폭 유지, 회전량과 2 px 이내 이탈을 검사한다.

| 대상 | 가시 폭 | 이전 오차 | 수정 후 오차 | 수정 후 회전각 |
| --- | ---: | ---: | ---: | ---: |
| 입구 하트 | 43 m | 2910.36 px | 0.36 px | 7.50° |
| 전망층 중심 | 58 m | 2516.93 px | 0.01 px 미만 | 7.75° |
| 차량 | 38 m | 1271.38 px | 0.49 px | 7.45° |

### 모바일 그래픽 확인

- Android API 36 Pixel 8 에뮬레이터와 Chrome 133에서 전경·타워·광장·둑길·차량·도시철도·전망대·드론·야간·투어를 검사했다. [입구](verification/m4-android-entrance.webp) · [야경](verification/m4-android-night.webp). 412 × 784, DPR 2.625, 기기 내 소프트웨어 렌더러와 저사양 설정으로 첫 접속 후 준비까지 13.78초가 걸렸다. 10장 모두 캔버스의 밝기 분포와 WebGL 오류를 검사했다. 실물 휴대전화의 성능은 별도 측정이 필요하다.
- macOS 호스트 GPU를 전달하는 에뮬레이터 설정에서 셰이더 오류가 발생해 Android 에뮬레이터의 SwiftShader와 Vulkan 비활성 조합으로 확인했다. 이제 그래픽 프로그램 링크 오류도 대체 화면으로 안내한다. 소프트웨어 렌더링과 메모리 제약 기기는 저사양으로 시작한다. 소프트웨어 렌더링의 저사양 설정에서는 그림자도 생략한다.
- 건물·거리 장식의 정점 속성, 받침대 단면과 원거리 수목을 줄이고 화면에서 작은 철도·도로 세부 형상은 확대하면서 표시한다. 성능 검사는 `tests/cold.mjs`, `tests/profile.mjs`로 분리했다.

### 둑길에서 길게 걷기

브라우저에서 성능 구간을 점검하다가 기본 산책 시점에서 3.13 m쯤 전진하면 멈추는 현상을 재현했다. 굽은 길의 중앙선에 매 프레임 보행자를 다시 투영하면서 작은 전진량이 상쇄되던 문제였다. 유효한 발 위치를 유지하고 경계를 넘어설 때만 가장자리로 제한한다. [검사 결과](verification/m4-footpaths.json)에서 30·60·120 Hz로 40초씩 걸은 변위는 모두 59.63 m였다. 통행 폭 초과, 연결 누락과 정적 장애물 관통은 없었다. 광장 조형물과 난간에서는 여전히 멈춘다.

### 드론에서 본 양산천과 교외

[여름 오후](verification/m4-valley-summer.webp) · [겨울 오후](verification/m4-valley-winter.webp) · [야경](verification/m4-valley-night.webp) · [5 km 상공](verification/m4-high-5000.webp)

- 기존 강 윤곽을 정밀 지형 밖까지 사용하고 위성영상으로 교량과 둔치를 구분했다. 주변에 [지상 도로·철도 3,684구간과 수목 16,990그루](../data/README.md#고도-확장-후의-배경-자료)를 추가했다. 데스크톱과 작은 화면 모두 경계를 통과하는 폭 8.4 m 이상 지상 도로 29곳의 중심이 원경 도로 위에 있다. 경계 밖 도로는 시각 자료다.
- [브라우저 검사](verification/m4-valley.json)에서 고도 약 2,825 m로 이동해 양산천 남쪽·북쪽과 다방천 동쪽의 경계 안팎 20~40 m 지점 색상 중앙값을 비교했다. 여름 15시 RGB 채널 최대 차이는 93·90·81에서 4·14·1로 줄었다. 하폭 차이와 지형 간략화가 남는 북쪽 겨울 장면은 25다. 각 수치는 8비트 출력의 차이다. 재검사 명령은 `node tests/valley.mjs`다.
- 반사, 원경, 상세 구역이 한 번씩 준비된 뒤 6개 원근 모드와 디오라마를 기기별 24회 오갔다. [활성 자원 수](verification/m4-resources.json)는 관찰 구간에서 변하지 않았다. `node tests/resources.mjs`로 기하, 텍스처, 셰이더, 장면 객체, 구역 수, 장면 요청, 이벤트 리스너를 검사한다. 기기 전체의 RAM 사용량을 측정한 결과와 구별한다.

### 지상 식생과 야간 주행

- [여름 둑길](verification/m4-grass-walk.webp) · [반대 방향](verification/m4-grass-riverView.webp) · [가을 아침](verification/m4-flora-autumn-8-walk.webp) · [겨울 오후](verification/m4-flora-winter-15-walk.webp) · [주거지](verification/m4-grass-urban.webp). 지면 분류도 B 채널을 보도·건물·차로·광장을 제외한 잔디 영역으로 사용한다. 카메라 주변에만 휘어진 풀잎을 반복 사용하고 저사양 설정에서는 생략한다. 갈대, 자갈과 나무 외곽을 바꾸고 잎 밖으로 튀어나온 가지를 줄였다.
- [주행등](verification/m4-dipped-drive.webp) · [교량 야경](verification/m4-dipped-bridgecar.webp). 운행 차량 위치와 경사에 따라 가까운 차량 최대 16대의 전조등과 제동등이 노면에 닿는 영역을 계산한다. 고가와 하부 도로의 높이를 구별한다. 두 광원의 밝기, 주행등 범위는 시각적 연출이다. `HOUR=21 node tests/road.mjs drive bridgecar urban below`로 다시 확인한다.

### M4 · 강 건너 사진과 항공 사진에 맞춘 시설동

[강 건너 이전](verification/m4-prev-riverside.webp) · [같은 카메라로 수정 후](verification/m4-riverside.webp) · [항공 이전](verification/m4-prev-aerial.webp) · [항공 수정 후](verification/m4-aerial.webp) · [남동쪽 외장](verification/m4-cladding.webp) · [탱크와 굴뚝](verification/m4-flue.webp) · [냉각 설비](verification/m4-works.webp) · [둔치](verification/m4-levee.webp)

- [2004년 설계안](https://jeun96.com/projects/?bmode=view&idx=2704090)은 배치와 곡면 검토에 사용했다. 전망부 2개 층과 처마, 첨탑, 금색 띠 굴뚝과 저장 탱크는 사용자가 제공한 현장 사진과 항공 사진을 우선했다. 흰 외벽은 공사 가림막이 없는 시기를, ‘꿈이 이루어 지는 곳’은 문구가 보이는 사진을 따랐다. 서로 다른 시기의 모습을 종합했다.
- 타워 160 m와 OSM 저장 탱크 659270440·659270441의 중심과 직경을 기준으로 두 사진의 카메라와 설비의 높이를 추정했다. 축척이 다른 두 사진에 공통된 값으로 탱크 지붕 29.6 m, 굴뚝 중심 X −112 m, Z 154 m, 높이 약 80 m를 사용했다. 타워 기초 기준의 추정값이다. `node tests/facility.mjs`가 같은 장면에서 두 시점과 근경을 캡처한다.
- 타워 외장에 가로·세로로 굽은 금속 스크린을 만들고 탱크에는 서로 반대편으로 내려가는 외부 계단, 지붕 난간과 연결부를 냈다. 1448089985의 팬 네 기와 659270499의 연결 통로를 추가했다. 별도로 모델링한 시설동은 일반 건물 생성에서 제외했다. 모델의 건물 644개 중 층수 자료 277개, 사진 비례 8개, 용도별 추정 359개다.
- 강변로의 차도 170472156과 보도 659818714가 교각을 공유한다. 초록색 강재 거더, 보도 외측 흰 난간과 계단을 추가하고 다방천 합류부 하단 산책로와 제방 높이를 분리했다. 본체의 지형은 60,222삼각형, 수목은 21,457그루다.
- `node tests/flight.mjs`와 `node tests/footpaths.mjs`, `node tests/stroll.mjs`에서 비행·보행 검사 통과. `node tests/orbit.mjs`로 중앙에 놓인 탱크와 굴뚝도 가시 폭 38 m에서 60 px를 드래그했다. 중심 이탈은 각각 0.01 px 미만이었다.
- 다음 작업은 6층에서 본 다방천 너머 아파트와 반대쪽 고속도로변 아파트를 최근에 받은 사진에 맞추는 것이다. 이후 조명·성능·기기 검사를 반복한다.

### M4 · 6층에서 본 주변 경관과 사각 굴뚝

[북쪽 체육공원](verification/m4-deck-window-north.webp) · [다방천](verification/m4-deck-window-northeast.webp) · [동쪽](verification/m4-deck-window-east.webp) · [남양산 요금소](verification/m4-fix-window-southeast-close.webp) · [석산리](verification/m4-deck-window-south.webp) · [고속도로](verification/m4-deck-window-southwest.webp) · [남양산역](verification/m4-deck-window-west.webp) · [모바일 세로](verification/m4-deck-mobile-window-northeast.webp) · [가로](verification/m4-deck-mobile-window-southeast.webp)

- 전망대 모드 안에 창가 일곱 곳을 마련했다. 창 방향 버튼으로 이동하고 쌍안경으로 해당 지점을 확대한다. 조준점 버튼은 그 창의 처음 구도로 돌아온다. 휠과 두 손가락 줌은 중심 광선의 방위와 고도를 유지한다. `node tests/windows.mjs`에서 데스크톱 일곱 방향의 화면 중심에서 벗어난 점을 휠로 확대했을 때 오차가 모두 0.01 px 미만이었다. 모바일은 320~844 px 가로폭으로 방향 전환과 확대, 초기화, 버튼 겹침을 검사했다.
- 사용자가 제공한 주간 사진과 야경, [양산시 체육시설 안내](https://www.yangsan.go.kr/booking/contents.do?mid=0602040000), OSM 건물과 [항공 영상](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)을 대조했다. 북쪽 24개 동의 붉은 경사지붕, 남쪽 26개 동의 파란색과 회색 외장, 송전선 310281737, 트랙과 두 코트, 남양산역 연속 지붕, 제방과 고속도로 방음벽을 구분했다. 촬영일이 다른 자료를 조합했으며 현장과 동시에 일치한다고 볼 수 없다.
- OSM 305952938의 지붕 축에 맞춰 요금소 8개 통로와 분기 노면을 만들었다. 차로 수와 용도는 사진을 해석한 값이다. 차량·추적 카메라는 하나의 경로를 공유한다. [차종과 통로별 시험](verification/m4-toll.json) 20회, 15,728개 위치에서 차체와 시설물 접촉 0건, 추적 실패 0건이다. 600초 교통 시험에서 최대 296대, 1,071대 통과, 차체 1,047,208회 비교 중 접촉 0건. `node tests/chase.mjs`에서 차로 38개를 30·60 Hz로 검사한 406,244개 시점과 회전 2,160개에서 시점 충돌이 없었다.
- 원형 굴뚝은 OSM 노드 13286310360에 맞췄다. 사각 굴뚝은 사진 기준 X −152.1 m, Z 174.6 m, 폭 9.92 m, 높이 105 m 추정이다. 옛 테니스장 부근에 보이는 증축동을 추가하고 서비스 도로와 겹침을 조정했다. 건물 647개 중 OSM 514, Overture 130, 사진 3개다. 높이는 층수 기반 277, 사진 기반 15, 용도별 추정 355개다. 지형 61,588삼각형과 수목 21,131그루를 사용했다.

[수정 전 야간](verification/m4-original-glass-detail.webp) · [낮 근경](verification/m4-angle-day-glass-detail.webp) · [밤 근경](verification/m4-angle-glass-detail.webp) · [북면](verification/m4-angle-glass-north.webp) · [동면](verification/m4-angle-glass-east.webp) · [서면](verification/m4-angle-day-glass-west.webp) · [남면](verification/m4-angle-glass-south.webp) · [서쪽 야경](verification/m4-angle-neon-west.webp) · [남서쪽 야경](verification/m4-angle-neon-south.webp)

- `src/world/plantLayout.ts`에서 유리와 조명에 같은 꺾임선을 쓴다. 사용자가 판독한 북면 27~78 m 수평 경계와 동면 47% 깊이, 안쪽 36~68 m 수직선을 반영했다. 서면은 좌우 대칭으로 추정했고 남면은 사진에 드러나지 않아 흰 벽으로 가정했다. 동쪽 실선과 서쪽 점등은 각 측면의 경계를 따른다. 내부 연도 위치는 확정하지 않았다.
- [브라우저 광선 검사](verification/m4-glazing.json)에서 양옆 3,683개 표본과 남면 127개 표본이 설계와 일치했다. 두 장의 유리를 지나 강에 닿는 534개 표본 모두 물을 숨겼을 때 화면색이 바뀌었다. 서쪽 조명으로 향한 광선 15개 중 13개가 두 유리면을 지나 도달했고 2개는 불투명한 구조에 가렸다. 이 수치는 모델의 투시와 렌더링을 확인한 결과다. 제보한 사진 투영 오차를 독립적으로 측정한 값과 구분한다.
- `node tests/orbit.mjs`는 198°에서 원형을, 245°에서 사각 굴뚝을 확인한다. 원형이 가려진 245° 원래 구도에서도 전경 사각 굴뚝의 중심축이 60 px 드래그 후 0.01 px 이내로 유지됐다.
- 이어서 추가된 지상·공중 사진을 기준으로 탑신 창 위치, 목과 전망층, 상부 살대, 정문 높은 간판과 자원회수시설 남동측 외벽을 대조한다. 이후 남양산역, 동쪽 건물과 야간 원경을 다듬고 기기 검사를 다시 한다.

### M4 · 지상 정면과 남동측, 입구 광장 보정

[측면 전](verification/m4-base-oblique.webp) · [후](verification/m4-side-oblique.webp) · [외벽 근접](verification/m4-side-cladding.webp) · [항공](verification/m4-side-aerial.webp) · [원경 전](verification/m4-base-profile-b.webp) · [후 1](verification/m4-side-profile-a.webp) · [후 2](verification/m4-side-profile-b.webp) · [살대](verification/m4-side-under-disc.webp)

- 사용자 측면과 지상 사진을 기준으로 탑신 창의 남동향 열을 약 137°로 조정했다. 12칸씩 두 줄이며 반대편은 대칭 추정이다. 전망층 유리를 위아래로 구분하고 하단 목, 원반의 동심 루버 7개와 방사형 보 16개, 안테나 트러스를 분리했다. `tests/facility.mjs`의 두 원경 구도에서만 가까운 아파트를 잘라 형태를 비교한다. 실제 앱은 앞 건물을 그대로 그린다.
- 남동쪽 곡면 외벽은 높이 약 3.5~25.5 m로 낮추고 탑신 앞을 비웠다. 지붕 하부의 짙은 유리와 그늘, 은색 격자, 나무와 하천을 그린 벽면을 추가했다. 옛 사진에서 읽히는 글자와 색을 이용해 벽화를 새로 그렸다. 정문 방향 52.322°를 유지하고 정면 외곽 폭을 19.72 m, 안쪽 틈을 8.13 m로 조정했다. 금색 양산타워 글씨와 두 색 물결은 사진을 참고한 근사 형상이다. 수목은 21,271그루다.

[정면](verification/m4-side-portal.webp) · [아래에서](verification/m4-side-low-portal.webp) · [해 질 무렵](verification/m4-dusk-low-portal.webp) · [저녁 측면](verification/m4-dusk-oblique.webp) · [입구 왼쪽 전](verification/m4-old-entry-corner.webp) · [후](verification/m4-clear-entry-corner.webp) · [검사 결과](verification/m4-entry-corner.json)

- [OSM 471335245](https://www.openstreetmap.org/way/471335245)의 돌출부를 별개 유리 건물로 해석한 오류를 사용자 화면과 [양산시 광장 사진](https://www.yangsan.go.kr/yangsantower/contents.do?mid=0301000000)으로 확인했다. 현관 바로 왼쪽 X 26.41, Z 3.11 주변의 임의 상자와 지붕, 유리, 충돌체 및 식재 제한을 제거했다. 원본 지도는 보존했다. 측면의 실제 곡면 본관과 연결 통로 앞의 낮은 별동은 유지했다. 별동의 용도는 미확인이다.
- `node tests/landmark.mjs`로 상자 영역 81곳을 검사했다. 이전에는 광선 81개와 충돌 검사 77개가 막혔고 수정 후 둘 다 0개였다. 측면 개방부 84곳에서 탑신이 보였고 원반 단면에서 빈틈 119곳과 금속 107곳, 경계 13개를 확인했다. 지리·장면 시험 17개와 시뮬레이션 시험 8개, 입구·보행·회전·유리·비행 검사를 통과했다.
- 다음은 양산천의 붉은 자전거도로를 산책로와 분리하고 포장과 이동 경로를 검수하는 작업이다.

### M4 · 양산천 자전거도로와 다방천 보행교

[붉은 길 전](verification/m4-was-cycle-east.webp) · [후](verification/m4-path-cycle-east.webp) · [타워 앞](verification/m4-path-cycle-tower.webp) · [역 앞](verification/m4-path-cycle-west.webp) · [다방천](verification/m4-bank-cycle-track.webp) · [합류부](verification/m4-bank-cycle-joint.webp) · [보행교 진입 전](verification/m4-old-creek-crossing.webp) · [후](verification/m4-bank-creek-crossing.webp) · [위에서](verification/m4-bank-creek-bank.webp)

- 사용자 제보와 [양산시 자전거 안내서](https://ubike.yangsan.go.kr/bike/images/course/bikecourse_01_01.pdf#page=70)의 사진·노선 개요를 대조했다. [경로별 근거와 설정](05-mobility.md#양산천과-다방천-자전거도로)에 따라 빨간 자전거도로에 잔골재 질감과 부분적으로 닳은 양방향 노면 표시를 넣었다. 산책로 포장, 입구 벽돌, 운동장 트랙은 별개다. 차선과 표시 간격, 개별 구간 색상은 추정이다.
- 다방천에서 두 지도 선분을 이어 꺾임부 틈을 없앴다. 붉은 포장 양쪽의 둔치 높이를 고르게 하고, 자전거도로의 최대 경사는 7% 아래로 조절했다. 항공사진에서 보이는 짧은 목재 보행교 OSM 892174895와 둔치 사이의 끊긴 접근로를 이었다. 북쪽 끝의 평탄한 참에서 892174888로 걸어서 이동할 수 있다. 검증되지 않은 입구와 출입 제한 길은 연결하지 않았다. 지형 64,204삼각형, 수목 21,268그루다.

[자전거 선택](verification/m4-path-cycle-hover.webp) · [추적](verification/m4-path-cycle-follow.webp) · [측면](verification/m4-path-cycle-side.webp) · [보행교 아래](verification/m4-path-cycle-underpass.webp) · [야간](verification/m4-path-cycle-night.webp) · [모바일 선택](verification/m4-path-mobile-cycle-choices.webp) · [모바일 저녁](verification/m4-path-mobile-cycle-dusk.webp)

- 양산천 → 자전거 버튼을 누르거나 움직이는 자전거를 클릭·탭한다. 산책 모드의 추적 기능을 공유한다. 주행 거리에 맞춰 두 바퀴와 페달을 회전시키고 다리를 굽힌다. 가로등과 전조등은 실제로 그린 포장면을 밝히며 물에 비친 조명은 반사 화면 크기를 반영한다. 4개 자전거 경로 총 4,722 m, 자전거 42대, 보행 경로 16개, 보행자 103명이다.
- [바퀴와 입력](verification/m4-cycling.json) 검사 49,380곳에서 누락 0, 포장과의 높이 편차 99백분위 1.9 mm, 최대 6.1 mm. [사람과 자전거 추적](verification/m4-stroll.json) 273,716개 시점 중 자전거 66,853개였다. 탑승자 충돌·추적 이탈·시야 차단·카메라 충돌 0건. [보행 경로](verification/m4-footpaths.json) 27,522곳 중 막힘 0건. 수치는 모형 내부 정합도다. 지리·장면 18개와 시뮬레이션 9개를 통과했다.
- 다음 작업은 사용자가 제공한 양산주민편익시설 정면·항공·근접·안내탑 사진에 맞춰 471840293의 추정 2층 외관을 교체하는 것이다. 서쪽에서 본 열병합발전소 사진, 남양산역과 동쪽 건물, 원경, 기기별 성능 확인이 남았다.

## M4 · 2026-12-14 · 건물 대장과 양산주민편익시설

- [건물 647개 대장](review/inventory.md)과 [건물별 사진 기록](building-review.md), [교통·거리 소품·녹지·이동수단 20종](street-review.md), [시설 지도 대장](review/street-sites.md)을 추가했다. 점검한 행에서 체크 표시와 검수 메모를 수정한 뒤 `uv run python -m pipeline.review`로 집계한다. 모바일에서도 찾기 쉽도록 탐색에 주민편익시설과 자전거 추적을 넣었다.
- [강변로 264-1](building-review.md#01-양산주민편익시설)에 두 지붕, 유리와 타일, 테라스·난간, 전면 안내 기둥과 광장, 양쪽 주차열을 추가했다. 지도 평면을 쪼개 하부와 지붕 가림 검사에 반영했다. 주민편익시설과 양주문화체육센터는 다른 장소다.
- 지도 평면 수 647, 높이 근거는 층수 277, 사진 16, 자동 추정 354다. 근거리 나무 21,278그루, 지형 64,550 삼각형, 추정 주차면 1,421개, 보행 경로 17개, 보행자 105명과 자전거 42대다. `npm run test:geo` 19개, `tests/resident.mjs` 4개 화면 크기, 보행 27,636표본 및 추적 274,552표본을 검사했다. 다음은 타워 남쪽 부속동, 열병합발전소, 남양산역 순이다.

### M4 · 건물 검수 02

[타워와 남쪽 부속동](building-review.md#02-양산타워와-자원회수시설)을 재검수했다. `src/world/annex.ts`는 지도 네 꼭짓점에 지붕과 입면을 맞추고 `plant.ts`와 `utilities.ts`에서 통로와 지붕 돌출부를 연결한다. `tests/facility.mjs recovery-annex recovery-courtyard oblique`로 재현한다. 새로 찾은 굴뚝 서면과 남면 사진은 03에서 적용한다.

### M4 · 타워 중심과 주차장

[항공영상 8판 대조와 검수 화면](review/tower-site.md)을 기준으로 지상 원통의 중심을 (18.2, 6.95) m에 두었다. 지도 원점은 유지했다. 정문, 하트, 주차 15 + 6면, 다방천 쪽 나무와 강변로 표지, 상부 처마의 빈 공간과 조명을 보정했다. 총 주차 1,440면, 수목 21,255그루, 보행로 22개다. 건물 수는 647개다.

- `npm run test:geo` 20건 통과. 실제 Chrome에서 4개 화면 크기로 통로·광장 왕복, 경사로→유리문→계단 왕복을 검사했다. `node tests/footpaths.mjs` 28,059지점에 막힘과 경로 틈이 없다. 좁은 출입구는 경로의 허용 폭 안에서 가장자리까지 검사한다. 외피 아래 기둥과 차양은 별도로 충돌을 판정한다.
- [원통과 개구부](verification/m4-landmark.json)에서 측면 광선 84개로 원통을 확인했고 정문 사선 시료 384개 중 109개는 하늘로 통한다. [사각 굴뚝](verification/m4-glazing.json)은 보정한 전망대 위치에서 유리 너머 하천을 확인했다. 다음은 두 번째 야간 배색과 건물 목록 03이다.

### M4 · 타워 야경 두 가지

최근의 낮은 시점 두 장과 북서쪽에서 본 전신 사진을 기준으로 조명을 나눴다. 사용자 제공 사진에 보이는 배색을 추정 재현했다. 점등 시기와 운영 일정은 확인되지 않았다. [청록 측면](verification/m4-light-blue-tower-amber.webp) · [주황 측면](verification/m4-light-tower-amber.webp) · [아래에서 본 등기구](verification/m4-light-blue-night-rim.webp) · [모바일 타워](verification/m4-light-tower-amber-390.webp)

- 청록은 녹백색 원통 조명, 따뜻한 하부 등과 청록색 띠다. 주황은 철탑과 차양, 상하부 창의 다른 색온도, 흰색 원통 상향등과 세로 창의 파란 점등을 사용한다. 기존 야간 등기구와 같은 버퍼를 쓰고 유니폼으로 조절한다.
- `node tests/lights.mjs`로 데스크톱과 터치 화면에서 선택, 낮과 밤의 전환, 일몰 시각 유지, 화면 넘침을 검사한다. `PALETTE=amber HOUR=21 SEASON=3 node tests/facility.mjs tower-amber`는 사용자 사진을 근사한 카메라로 측면을 다시 찍는다. `node tests/climate.mjs`로 PNG 저장과 시간 재생도 확인한다.

### M4 · 건물 검수 03

[양산 열병합발전소](building-review.md#03-양산-열병합발전소) 9건을 대조했다. 상세 구역은 건물 649개, 수목 21,254그루다. 증설동에 가려진 구내도로를 정리하고 3개 지붕과 철골 사이를 따로 충돌 판정한다.

- `npm run test:geo` 21건, `npm run test:sim` 10건, `npx tsc --noEmit` 및 Chrome `node tests/glazing.mjs` 통과. 굴뚝 북면에서 서면으로 빠져나가 강물까지 닿은 시료 554개와 반대편 등 13개를 확인했다.
- `node tests/facility.mjs heating-near heating-west heating-south heating-court glass-west glass-south glass-detail`로 재촬영한다. 다음은 04 남양산역, 05 양주문화체육센터다.

### M4 · 도시철도 표기 통일

남양산역에서는 ‘도시철도 따라가기’, 탐색창에서는 ‘도시철도 추적’, 추적할 때는 ‘도시철도 2호선 추적’으로 표시한다. 클릭 힌트, 대기·이탈 안내, 조작 도움말과 설계 문서도 같은 용어를 쓴다. `node tests/metro-labels.mjs`로 320·390·844·1440 px에서 이름, 버튼과 상단 제목의 잘림 여부를 검사했다. 내부 모드 키 `rail`은 유지했다.

### M4 · 건물 검수 04

[남양산역과 역 뒤 건물](building-review.md#04-남양산역과-역-뒤-건물) 2개 동과 역사를 확인했다. 역 좌표와 높이는 `data/overrides/station.json`을 공유한다. 3개 출입구와 보도, 기둥·교량을 따로 충돌 판정한다. 양방향 정차 시 48개 문 중심을 확인했고, 남쪽 끝 13.5 m는 선로 곡선에 따라 승강장 가장자리를 조정했다. 문 중심 차이 3 mm 이내, 간격 5.1 cm 초과는 모델 안의 검증 기준이다.

- `npm run test:geo` 22건 및 `npm run test:sim` 11건 통과. `node tests/rail-visibility.mjs` 816곳의 후미 시야와 `node tests/footpaths.mjs`의 보행로 확인. `node tests/facility.mjs station-west station-door station-north station-zoom station-podium station-platform`으로 재촬영한다. 다음은 이동수단 M04와 건물 05다.

### M4 · 상단 제목

‘양산타워’ 왼쪽의 로고를 제거하고 제목과 안내 버튼의 안쪽 여백을 조정했다. 브라우저 탭의 아이콘과 실물 건물의 외벽 표식은 유지했다. Chrome에서 [320 px 전경](verification/m4-title-compact-all.webp)과 [1440 px 타워 근경](verification/m4-title-heading-tower.webp)을 확인했다.

### M4 · 이동수단 M04

[도시철도 양방향 운행](street-review.md#m04-도시철도)을 반영했다. 양산행과 장산행을 클릭하거나 현장 탐색에서 운행 중인 편성을 추적할 수 있다. M2의 단일 편성은 시험 호환을 위해 `world.train`으로 참조하고 운행과 화면은 `world.trains`를 쓴다.

- `npm run test:sim` 12건 통과. `node tests/metro.mjs`로 양쪽 문 간격과 주야간 9개 구도, `node tests/picking.mjs`로 마우스·터치 선택과 이탈, `node tests/metro-labels.mjs`로 4개 화면 크기를 확인했다. `node tests/journey.mjs` 및 `node tests/entry.mjs` 통과.
- 교행 시 카메라를 중앙으로 옮기면 전차선이 31개 위치에서 시야에 들어왔다. 위치를 보정하고 `node tests/rail-visibility.mjs`로 두 방향 합계 1,632곳을 재검사했다. 기본 후미 구도에서 화면 이탈과 고정 구조물 가림은 0건이다. 다음은 건물 05다.

### M4 · 건물 검수 05

[양주문화체육센터와 남부유수지체육공원](building-review.md#05-양주문화체육센터와-남부유수지체육공원) 3동을 대조했다. 현장 탐색의 양주문화체육센터는 지상 보행 모드에서 광장 약 34 m를 왕복하는 진입점이다. 광장의 반복 줄무늬는 XZ 평면의 삼각형을 위로 향하게 고쳤다. 좁은 세로 화면은 목록 여백을 조정했다.

- `npm run scene` 후 `node tests/resident.mjs`에서 1440·390·320·736 px 메뉴와 실제 왕복, `node tests/footpaths.mjs`에서 28,254개 보행 위치를 확인했다. `node tests/facility.mjs yangju-air yangju-yard yangju-deck yangju-pump yangju-rink`로 건물과 광장을 촬영한다. 공원 식재 검사와 펌프장 분류는 `tests/test_scene.py`에 있다. 다음은 06 남양산IC와 요금소다.

### M4 · 건물 검수 06

[남양산IC](building-review.md#06-남양산ic와-요금소)의 서로 다른 입면, 요금소 차로와 표지, 북동쪽 부속동, 방음벽을 대조했다. 650동 중 18동을 검수했다. 요금소 본체는 별도 모델이다.

- `npm run scene`, `npm run test:geo` 24건, `npm run test:sim` 12건 통과. `node tests/facility.mjs toll-deck toll-near toll-city toll-air`, `node tests/road.mjs tollOut tollIn tollTruck below`로 재촬영한다. `tests/toll.mjs`의 8차로 15,728개 위치와 `tests/chase.mjs`의 38개 경로 406,244개 시점에서 충돌과 추적 실패는 없었다. 다음은 07 동쪽 물류·자동차 시설이다.

### M4 · 건물 검수 07

[동쪽 물류·자동차 시설](building-review.md#07-동쪽-물류자동차-시설) 39동을 확인했다. 4개 중복·불확실 후보를 빼고 건물 대장은 57 / 646동이다. 항공 판독과 지상 사진의 검수 범위는 [대장](review/inventory.md)에 구분했다.

- `npm run scene`과 `uv run python -m pipeline.review`로 자료와 체크 상태를 갱신한다. `data/overrides/07-east.json`은 원본 ID를 키로 쓰고 각도는 평면 +X에서 +Z 방향으로 잰 도 단위, 높이는 건물 주변 지면 대비 m 단위다. `src/world/roofProfile.ts`에서 중정과 꺾인 처마, 설비 여유 폭을 처리한다.
- `npm run test:geo` 25건과 `npm run test:sim` 15건을 통과했다. 원거리 화물차의 색상 버퍼가 비던 문제를 수정했다. `tests/browser.mjs`는 WebGL 오류도 수집한다. `node tests/facility.mjs east-area east-course east-roof east-post`로 확인한다. 야간은 `HOUR=21 PREFIX=night-`를 앞에 붙인다. `node tests/parking.mjs`에서 타워 주차장도 재확인했다. 다음은 08 장례식장과 관공서 5동이다.

### M4 · 08 장례식장과 관공서 및 표제부

- [5동의 자료와 화면](building-review.md#08-장례식장과-관공서)을 정리했다. 지상·옥상 주차, 2층 현관, 곡면 코너와 지붕 단차, 부지별 경사를 수정했다. `node tests/facility.mjs agency-walk agency-roof agency-court agency-labor agency-dispatch agency-ke`로 다시 본다. 야간은 `HOUR=21 PREFIX=night-`를 앞에 붙인다.
- 국토교통부의 2026년 10월 표제부 26건을 [선별](../data/README.md#건축물대장)했다. 07과 08의 29개 윤곽이 연결됐다. 이 가운데 21개에 등록 높이를 직접 적용했다. 나머지는 지붕이 분리되어 있거나 일부인 경우다. 07 형지 옥상 코트와 7층 별동도 재확인했다.
- `npm run test:geo` 27건과 `npm run test:sim` 16건이 통과했다. 옥상 주차면, 나무 간섭, 코트 수평, 대장 연결을 검사한다. 다음은 09 역세권과 10 학교이며 01~03의 대장과 사진 높이도 비교한다.

### M4 · 사진 검수 09 역세권과 청운로

- [역세권 52개](building-review.md#09-역세권-공공상업-시설)를 대조했다. 12개 추가와 2개 제외로 114 / 656동이다. 04의 두 동을 포함해 지금까지 표제부 78건을 선별했고 71개 윤곽에 등록 높이를 직접 적용했다.
- `SEASON=2 HOUR=15 node tests/facility.mjs west-corner west-beom west-white west-arch west-pension west-deck`로 촬영한다. `HOUR=20.55 PREFIX=night-`로 야간을 본다. 진열장 안쪽은 시선이 닿는 가상 벽, 천장 조명과 진열대로 그린다. 입점 업체·실내 배치와 조명은 예시다.
- `npm run test:geo` 29건, `npm run test:sim` 16건, `node tests/chase.mjs` 406,238표본과 회전 2,160회 통과. 600초 교통 시험에서 접촉·신호 위반·급제동·정체 잔류는 0건이다. 5곳의 신호 주기는 예시로 설정했다. 다음은 역 옆 음악분수공원과 10 학교·생활 시설이다.

### M4 · 음악분수공원

- [음악분수공원](building-review.md#음악분수공원)과 관리동·팔각정 두 동을 확인했다. 누적 116 / 656동이다. 다음 순서는 10의 나머지 학교와 생활시설 23개다.
- `HOUR=14.19 node tests/facility.mjs music-air music-jet music-steps music-hall music-leap music-arc`, `HOUR=20.17 PREFIX=night- node tests/facility.mjs music-jet music-air`로 재촬영한다. `node tests/fountain.mjs`는 1440×900, 390×844, 320×568, 736×339에서 보행·야간·동절기 정지, 재생과 일시정지, 동작 줄이기 시작 상태를 검사한다.
- `npm run test:geo` 30건, `npm run test:sim` 18건 통과. 수조 안에서 분수 궤적을 검사하고 나무와 보행 경로의 겹침을 검사했다. `node tests/footpaths.mjs`에서 28,650개 표본의 단절·막힘이 없었다. 무대에 오를 때 한 번에 올라간 높이는 최대 6.7 cm였다.

### M4 · 10 학교와 생활 시설

- [검수 10](building-review.md#10-학교와-생활-시설) 전체 33개를 대조했다. 앞서 완료한 공원 2개에 건물 31개를 더했다. 체육관과 별관 6개를 분리하고 차양·지붕 중복 5개를 제외해 누적 147 / 657개다. 표제부 92건, 등록 높이를 직접 쓴 윤곽 83개다.
- `HOUR=14.51 node tests/facility.mjs school-south school-geum school-seok school-fence school-jung school-sap school-edge school-kind`로 촬영한다. `MOBILE=1 DPR=2 HOUR=16.47 PREFIX=touch-`로 844×390 가로 기기를 재현한다. `HOUR=21 PREFIX=night-`는 야간이다.
- 지리 32건, 시뮬레이션 18건, 경로 검사와 도시철도 표기 검사 통과. 10개 운동장의 지면 최대 편차는 1 cm다. 3개 경계 건물과 외곽 단순 건물의 겹침은 0건이다. 다음은 11 북쪽 아파트부터 단지별 동수, 대장, 창·지붕과 사용자가 준 전망대 사진을 다시 맞춘다.

### M4 · 11 북쪽 아파트

- [검수 11](building-review.md#11-북쪽-아파트)에서 주거동 24개와 부속 시설 5개를 확인했다. 기존 중복·미확인 윤곽 11개를 제외해 누적 176 / 646개다. 주거동은 같은 평면 자료로 지형, 충돌, 외벽과 지붕을 만든다. 창은 세로 한 줄을 한 면으로 묶고 유리·커튼·난간과 야간 조명은 32개 층에 걸쳐 다르게 그린다.
- `HOUR=14.52 node tests/facility.mjs north-terrace north-balcony north-edge north-court north-gate north-chairs north-royal-door`. 야간은 `HOUR=20.8 PREFIX=night-`, 모바일 가로는 `MOBILE=1 W=844 H=390 DPR=2`로 확인했다.
- 지리 34건과 시뮬레이션 18건, 전망대 북·북동 확대, 보행 28,650개 표본과 유리 검사를 통과했다. 두 단지 24동 모두 도로와 겹치지 않는다. 노면 주차 줄·출입 통로의 수목 겹침은 0건이다. 다음은 12 남쪽 이지더원 리버포레·반도유보라 5차다.

### M4 · 12 남쪽 아파트

- [검수 12](building-review.md#12-남쪽-아파트)에서 두 단지 26개 주거동과 저층 9곳을 확인했다. 33개 대장과 11종 평면, 경비실이 붙은 진입부, 창에 비치는 현관, 어린이집·경로당·학습관과 네 상가를 반영했다. 중복·미확인 후보 8개를 빼고 3곳을 추가해 누적 211 / 641개다.
- `HOUR=14.51 node tests/facility.mjs south-terrace eg-door eg-front eg-roof ubora-court ubora-gate ubora-side ubora-shop ubora-hall`. 야간은 `HOUR=21.25 PREFIX=night-`로 촬영했다. `node tests/windows.mjs south southeast`로 데스크톱·모바일 창 전환과 확대를 확인했다.
- 지리 35건과 시뮬레이션 18건을 통과했다. 주거동 26개와 부속동 9개는 지상 도로와 겹치지 않는다. 41개 현관 앞, 세 진입로와 수목 배제 영역, 보행 표본 28,650개와 사각 굴뚝 유리를 검사했다. 다음은 13 나머지 주거지 343개다. 아파트별로 구분하고 주택으로 분류된 상가·공공시설과 기존 지붕의 중복을 따로 확인한다.

### M4 · 13가 양주로

- [13가](building-review.md#13가-양주로-33과-39)에서 아파트 20동과 부속동 9개를 정리했다. 기존 윤곽 4개를 제외하고 4개 추가해 누적 240 / 641개다. 13번은 계속 검수 중이다. 다음은 쌍용, 청어람과 주변 단지다.
- `data/overrides/13-yangju.json`, `yangju-plans.json`, `yard-yangju.json`의 동별 표제부·평면 13종·외부 공간을 사용한다. `HOUR=14.5 node tests/facility.mjs easy-west easy-shops blue-roof dongwon-garden dongwon-street blue-pitch blue-brick yangju-terrace`로 다시 촬영한다. 야간은 `HOUR=20.6 PREFIX=night-`이다.
- 차량이 현관 진입 폭을 침범했던 초기 배치를 수정했다. 주차 199면, 동별 층수, 도로·건물 중첩을 검사했다. 지리 37건, 시뮬레이션 18건과 보행 28,650표본을 통과했다.

### M4 · 13나 쌍용과 청어람

- [13나](building-review.md#13나-쌍용과-청어람) 39곳의 사진과 동별 자료를 대조했다. 주거동 34개와 저층 5개를 반영했다. 도로변 상가 1개를 추가하고 8개를 제외해 누적 279 / 634개다.
- `HOUR=14.52 node tests/facility.mjs ss-air ss-turn ss-door ss-brick ss-cross ch-roof ch-gate ch-porch ch-terrace`, 야간 `HOUR=20.91 PREFIX=night-`. 타워에서 본 상가 위쪽을 확대하고 쌍용 104동과 어린이집의 투영 순서를 확인했다.
- 지리 38건, 시뮬레이션 18건, 보행 28,650표본 통과. 양주로 네 단지 노면 주차 649면의 차체가 아파트 현관을 침범하지 않는다. 112동과 맞은편 상가 주소를 회귀검사에 포함했다. 다음은 양산물금7단지와 북쪽 경계다.

### M4 · 13다 북쪽 경계

- [13다](building-review.md#13다-북쪽-경계와-금잔디어린이집)에 뜰안채와 중부현대의 건물 17개를 추가 검수했다. 3개 제외, 2개 추가로 누적 296 / 633개다. 10번에서 외관을 추정했던 금잔디어린이집도 사진을 찾아 다시 제작했다.
- `HOUR=14.62 node tests/facility.mjs yard-pair yard-orbit yard-facing hyundai-north ipark-112 gold-lane gold-grass school-gold`. 야간은 `HOUR=20.62 PREFIX=night-`로 확인했다. 지리 39건, 시뮬레이션 18건과 보행 28,650표본 통과. 평면 4개에 대해 전체 형상과 ±1,000 m로 자른 지형의 일치를 검사한다. 원경 직사각형과의 교차는 없었다.
- 다음은 남부동 양산물금7단지, 서쪽·남쪽 단지 순이다. 7단지는 양주로 58·62 표제부와 항공영상에 맞추고 위치가 불확실한 동 번호는 구분한다.

### M4 · 13라 양산물금7단지

- [13라](building-review.md#13라-양산물금7단지) 주거 11동, 복지관, 상가와 주차동 14곳을 처리했다. 자동 추출 4곳 제외 후 누적 310 / 629개다. 7단지의 두 방향, 주차동, 교량에서 본 높이와 야간 불빛을 Chrome에서 확인했다.
- 지리 검사 40건과 시뮬레이션 18건, 보행 28,650표본 통과. 경사로와 양쪽 서비스 도로의 최소 간격은 0.62 m다. 13번 단지 정원에 수목과 낮은 관목을 보강했다. 다음은 서쪽 반도유보라2차와 우남퍼스트빌 등이다.

### M4 · 13마 범어로와 신주로

- [13마](building-review.md#13마-범어로와-신주로) 반도유보라2차·우남퍼스트빌·현진에버빌·물금우미린 주거 30동과 저층 8곳 검수. 누락 상가 2곳 추가, 오인식·중복 3곳 제외해 누적 348 / 628개다.
- 지리 41건, 시뮬레이션 18건, 보행 28,650표본 통과. 수목 보강 뒤 예비 측정(M5 Pro, Chrome, 예열 3초, 표본 4초)에서 타워 근접 데스크톱 약 601만 삼각형, 모바일 화면 에뮬레이션 약 344만이다. 500 m 단위 식생의 근거리 전환을 보완한 후 서쪽 나머지 단지와 남쪽을 계속한다.

### M4 · 수목의 근거리 정밀도

- 500 m 구역마다 가장 가까운 나무를 기준으로 모든 잎을 동시에 바꾸던 처리를 분리했다. 원경은 구역 단위로 화면 밖을 제외하고, 중경과 근경은 나무별 거리·크기·화각을 따져 수형별로 묶는다. 경계에서 나뭇잎이 떨리지 않도록 진입·이탈 거리를 다르게 했다.
- `tests/trees.mjs`는 PC와 모바일 화면에서 사계절, 전경, 지상, 단지, 전망대, 절전 전환에 걸쳐 28,696그루의 위치·중복 여부와 여름 복귀 시 색을 비교했다. 브라우저의 계절 전환·자원 회수 검사도 통과했다.
- 13마와 같은 단기 표본으로 렌더링한 삼각형 수의 중앙값(만 개)을 비교했다. 데스크톱은 전경 288→290, 타워 601→318, 보행 458→325다. 390×844, DPR 3은 각각 230→232, 344→272, 272→241이다. 후자는 데스크톱 Chrome의 모바일 에뮬레이션 결과다.

### M4 · 13바 신주로와 범구로, 단지 안 보행로

- [6개 단지와 비교 사진](building-review.md#13바-신주로와-범구로). 주거 53동과 저층 8곳을 확인했다. 4곳 추가, 전체 409 / 633개. 세부 구역에서 효성백년가약 105동과 양산e편한세상2차 복지관의 높이는 추정이다.
- 13번 주거지의 현관 앞 261개 표본에서 가까운 보행로나 진입로까지 포장이 이어지는지 검사했다. [114동](verification/m4-sinju-gate.webp) 앞까지 들어오던 관목과 낮은 가지를 걷어내고 사진에서 확인한 왼쪽 자동문·중간 기둥·오른쪽 난간을 반영했다. 식생 32,852그루, 지리 검사 43건, 시뮬레이션 18건, 보행 28,650표본 및 계절·자원 회수 검사 통과.
- 다음은 동면 석산리 남쪽과 동쪽 주거지. 16번에서 서쪽 경계 바깥의 동원 301·302동 등 원경 전환부와 산자락을 보완한다.

### M4 · 13사 석산리 남쪽 6개 단지

- [금오로 주변](building-review.md#13사-금오로-주변) 71개 확인, 9개 추가와 2개 제외 후 480 / 640개. [반도유보라6차 문주](verification/m4-seoksan-ivy.webp)의 기둥과 글자가 간섭하던 부분을 조정했다. 금호어울림에서 끊기던 현관 앞 길 두 곳을 북쪽 보행로에 연결했다.
- 단지 안 현관 335곳, 총 식생 39,473그루. 지리 43건, 시뮬레이션 18건, 보행 28,650표본, 계절·식생 검사 통과. 다음은 13번 동쪽 극동·신우석산·일동미라주와 남은 저층부 분류다. 대장 13번 중 저층 주택으로 잘못 분류된 동면민원사무소 등은 개별 사진과 주소를 대조한다.

### M4 · 13아 동면 동쪽 3개 단지와 골목

- [계석로와 월리길](building-review.md#13아-계석로와-월리길) 14개 확인. 신규 3개와 중복 제외 1개, 기존 상업 시설 3개 재분류. 건물 대장 494 / 642개. [월리길 102동](verification/m4-wolri-end.webp)의 영문 표기와 맞은편 낮은 점포를 사진과 대조했다.
- [지형 보정](../pipeline/terrain.py)에서 부지와 접속도로 높이를 함께 조정했다. 건물 모서리 높이 차이와 도로 종단 경사 검사를 추가했다. 지리 44건, 시뮬레이션 18건, 보행 28,650표본, 계절·식생 검사 통과.
- 다음은 13번에 남은 저층 건물의 용도·주소 정리. 양산대로와 월리길, 범어리 상업 시설이 섞여 있어 대장 분류를 먼저 확인한다.

### M4 · 13자·14가 동면민원사무소와 금오13길

- [공공시설 한 곳](building-review.md#13자-동면민원사무소)과 [도로변 상가 다섯 곳](building-review.md#14가-금오13길-상가와-통학로)을 수치지형도 윤곽과 표제부로 수정했다. 건물 대장 500 / 642개. 안내 부스, 소화전, 차양, 과일 상자는 상세 사진 범위에서 근사했다. 유리 안의 물품과 민원 창구는 시선 방향에 맞춰 그린다.
- 강변로와 금오13길을 양방향 우회전으로 이었다. 화면에서 한 대씩 생기지 않도록 발차점과 소멸점을 지도 경계로 옮겼다. 36 m 직진 연결부에서 버스가 우선순위를 받기 전에 막히던 정체를 고쳤다. 갈림길 직후 직진과 선회 차량의 차체가 닿던 사례도 수정했다. 600초, 20 Hz, 1,433,147회 차체 검사에서 접촉·과도한 제동·적색 진입 0건. 지리 검사 45개와 시뮬레이션 검사 18개, 브라우저 보행 경로 28,650곳 및 계절 수목·유리 검사를 통과했다.
- 다음은 13~15번 미검수 142개의 주소와 지형 대조. 남양산IC 상업 시설과 월리길 소형 상가, 범어리, 끝단을 이어서 검수한다.

### M4 · 14나·15가 남양산길과 남양산2길

- [매장·세차장·정비동](building-review.md#14나-남양산길-매장과-매매단지) 검수 후 514 / 641개. 기존 07번의 3개를 다시 확인하고 14개를 추가로 처리했다. 신규 3개와 중복·불확실 후보 제외 4개. 5.51㎡ 부속동은 대장 확인 후 작은 조각 필터에서 분리했다.
- [세 차로의 방향·정지선·안내판](../data/overrides/drive-through.json)을 공통 배치로 관리한다. 카페 안내판이 주차면에 침범하던 문제를 수정했다. 길과 부속동 사이 최소 여유 0.36 m, 두 기둥은 차도 끝에서 최소 1.68 m 떨어진다. 지리 46개, 시뮬레이션 18개, 브라우저의 사각 굴뚝 유리와 수목 검사, 보행 28,650표본을 통과했다. 야간 세차장의 후벽을 부드럽게 조명하고 실제 브라우저에서 다시 확인했다.
- 다음은 다방천과 양산대로 북쪽의 저층 시설, 월리길과 남단, 범어리 단독·상업시설, 외곽부다.

### M4 · 13차·14다 강변로와 장례식장 곁

- [남부공원·남부빗물펌프장](building-review.md#13차-강변로와-남부공원), [창고시설](building-review.md#14다-남양산2길-60) 확인. 518 / 640개. 단층 쉼터 1개 복원, 불명확한 주택 2개 제외. 높이 표제부를 직접 적용한 동 437개. 남부공원 운동장 안 수목 78그루를 걷어 내고 39,712그루가 됐다.
- [검사](../tests/test_scene.py) 47개와 시뮬레이션 18개 통과. 브라우저 보행 28,650표본 및 동행 279,507표본에서 중단·가림·접촉 0건. 계절별 식생 검사 통과.
- 다음은 양주로 36~46의 5동, 남부동 북쪽 공원과 터미널, 양산대로와 동면·물금읍 남은 건물이다.

### M4 · 14라 양주로와 S04 놀이터

- [양주로 상가](building-review.md#14라-양주로-상가와-보호구역) 5동을 더해 523 / 640개. 높이 표제부 442개. [놀이 공간](street-review.md#2-거리-소품)의 5개 도형 검수 완료. 마감 면적의 98.5% 이상이 각 등록 경계 안에 들어가는지 검사한다. 놀이기구의 형식은 추정이다.
- 강변로 분기와 양주로 노선으로 차량 경로 46개, 신호 11곳과 합류 8곳, 나무 39,801그루. 고정 차체와 주행 버스 폭, 가로수와 보호틀 중심, 북쪽 외곽 도로 연결 33곳을 검사한다. [측정 결과](verification/m4-yangju-traffic.json). `tests/facility.mjs`의 `yj-` 지점에 주야간과 겨울 카메라를 재사용한다.
- 다음은 양산시외버스터미널과 삽량로 교차로 주변, 동면·물금읍 등에 남은 건물 117개와 S05의 공원 운동 공간이다.

## M4 15나 · 양산시외버스터미널

- 524 / 640개 처리. 15번 6개가 끝났다. 표제부 443개, 나무 39,798그루다. 다음은 14마 삽량로 일대 상가, 13·14번의 나머지, 16번 경계와 통합 검수다.
- [사진과 변경 내용](building-review.md#15나-양산시외버스터미널). [배치표](../data/overrides/terminal.json)의 북서 모서리를 원점으로 정했다. 주동의 외곽선은 구역 경계 밖까지 그린다. 주차 차량과 구획이 같은 좌표를 사용한다. 양산역1길을 포함해 외곽 연결을 검사하는 너비 8.4 m 이상 도로 끝점은 34개다. 14라의 놀이대 수직 기둥이 길이 0으로 판정되는 경우도 고쳤다.
- TypeScript, 지리 검사 50개, 시뮬레이션 18개, Chrome 보행 28,650개, 가로수, 배경, 산책 279,507개 통과. 터미널은 별도 검사에서 2층과 옥상 주차 차량, 서쪽 버스와 대지, 가로수·차로 중심을 대조한다. `node tests/facility.mjs term-air term-lot term-gate term-street term-corner term-cars`, 야간은 `HOUR=21.35 PREFIX=night- node tests/facility.mjs term-door term-street term-gate`.

## M4 14마 · 삽량로 상가와 시외버스터미널 정류장

- [상가·주유소 12동](building-review.md#14마-삽량로-상가) 추가 검수. 536 / 640개 처리, 표제부 455개, 가로수 포함 39,714그루. 13·14번 104개, 16번 외곽과 통합 검수가 남았다.
- 지도 정류장 2곳, 가로수 10그루, 횡단보도 10곳과 뒤편 16면을 검사한다. 양산역로 쪽 도로와 지면의 표고 차는 표본 최대 0.284 m. 시내버스의 정차 경로는 별도 작업이다. 보행로와 차량 추적, 승강장과 신호 시점은 다시 검사한다.
- TypeScript와 지리 검사 51개, 시뮬레이션 19개 통과. 46개 차량 경로, 교차로 20곳에서 600초간 차체 대조 1,945,456회, 통과 2,524회, 위반·접촉·급제동 0건이다. Chrome에서 보행 28,650개, 산책 279,507개, 추적 483,824개, 수목과 유리 검사를 통과했다. `node tests/facility.mjs sap-air sap-bread sap-line sap-visionwalk sap-gold sap-oil sap-cross`로 촬영하고 `HOUR=21.15`로 야경을 비교한다.

## M4 13카·14바 · 신주로 35~66

- [단지 상가 2동과 주민복지관](building-review.md#13카-신주로-점포), [신주로 상가 6동](building-review.md#14바-신주로-상가)을 대조했다. 중복 점포 2개를 제외해 542 / 638개 처리, 표제부 461개, 나무 39,337그루. 13·14번 96개와 16번 외곽 검수가 남았다.
- 높이 보정 뒤 운동장을 평탄화했다. 가로수 30개, 횡단보도 7곳과 상가 앞 유효 폭을 검사한다. TypeScript, 지리 52개, 모의 주행 19개, Chrome 보행·산책·추적·수목 검사 통과. `node tests/facility.mjs sj-office sj-front sj-fruit sj-street sj-rise sj-compose`로 재현한다.
- 다음은 T04 정류장 위치·시설, M03 시내버스 노선별 정차다. 신주로는 아직 교통 신호와 운행 경로가 없다.

## M4 T04 · 시내버스 정류장

- [51개 정류장](review/bus-stops.md)을 방향별로 검수했다. 고가도로 끝 접근로, 양주로 가로수와 배송차, 금오초중학교 앞 울타리, 보도와 정차 구획, 승강장 조명도 수정했다. [원본 파일과 선별 기준](../data/README.md#버스-정류장), [사진과 추정 범위](street-review.md#t04-버스-정류장), [모델 생성](../pipeline/stops.py).
- TypeScript, 지리 53개, 모의 주행 19개와 Chrome 지점 검사 927개, 수목·산책·차량 추적 검사를 통과했다. 다음은 M03 노선별 버스 운행, 정차와 추적이고 13·14번 건물 잔여 96개, 16번 외곽, 기기별 통합 검수가 이어진다.

## M4 M03 · 시내버스 1차

- [29곳에서 정차하는 12개 노선 구간](street-review.md#m03-시내버스)에 차로 진입·승하차·노선판·승객·차량 추적을 연결했다. [8시간 검사](verification/m4-bus-long.json)에서 강변로 정체가 누적되지 않았다. TS, 지리 54개, 모의 주행 및 승객 22개, 데스크톱과 모바일 Chrome에서 정차 지점과 추적 화면을 확인했다.
- 남은 22곳은 석산동, 남양산역, 신주로, 구역 가장자리에 있다. 실제 연결로와 신호, 고가 횡단을 확인하고 주행 차로를 확장한다. 이어서 13·14번 건물 96개, 16번 외곽과 기기별 검수가 남아 있다.

## M4 M03 · 석산동

- 8번 양방향의 [석산동 9곳](street-review.md#2차--석산동)을 연결했다. 승하차 38/51곳이다. 기둥과 겹치던 우회전과 추적 카메라, 보도 단절, 교량 접속 높이, 황색 신호 전 대기를 점검했다. [8시간 검사](verification/m4-seoksan-flow.json), 지리 55개, 모의 주행 22개, 데스크톱과 모바일 승차 화면을 통과했다.
- 다음은 범어로와 남양산역 6곳, 신주로 4곳, 석산마을·양산시청역 3곳이다. 이후 건물 13·14번의 96개와 외곽, 차량·시설물 검수, 기기별 성능 측정이 남아 있다.

## M4 M03 · 범어로와 남양산역

- [반도유보라2차·우미린아파트·남양산역](street-review.md#3차--범어로와-남양산역) 양방향을 연결해 44/51곳에서 정차한다. 역 삼거리의 차량과 보행 신호, 3번 출입구 앞 보도와 자전거 거치대를 함께 조정했다. [8시간 모의 운행](verification/m4-beomeo-flow.json), 지리 55개, 시뮬레이션 23개, 차체 776,934구간·승객 396구간·버스 추적 113,754시점과 63개 주행 경로를 확인했다.
- 다음은 신주로와 삽량로 사이 네 곳, 석산마을과 양산시청역 세 곳이다. 이후 13·14번 건물 96개와 외곽, 거리 시설물·차량·식생 검수와 기기별 측정을 이어간다.

## M4 M03 · 신주로

- [신주로와 삽량로](street-review.md#4차--신주로와-삽량로)의 직진과 네 방향 회전을 분리했다. 정류장 48/51곳, 차로 73개다. 황색 신호 중 재출발, 4484 정차 구획과 정지선의 간섭을 보정하고 다시 검사했다. 지리 56개, 시뮬레이션 24개와 [8시간 검사](verification/m4-sinju-flow.json), 모바일·데스크톱 추적과 도시철도 표기 검사를 통과했다.
- 다음은 석산마을 회전교차로와 양산시청역 쪽 지도 경계다. 남은 세 정류장을 처리한 뒤 건물 96개, 경계 외곽과 차량·시설물·식생, 기기별 검수로 이어간다.

## M4 M03 · 석산마을

- [23번 석산마을 양방향](street-review.md#5차--석산마을)과 중앙섬, 보도와 합류로를 수정했다. 승하차 50/51곳이다. 지리 57개, 시뮬레이션 25개, 79개 주행 차로 647,546시점, 차량·승객 간섭 및 [8시간 운행](verification/m4-gok-flow.json)을 확인했다.
- 다음 정류장은 북동쪽 5230 양산시청역이다. 11번의 신도시현대·청어람 연결, 10번의 양주로 방향을 확인한다. 이후 13·14번 건물 96개와 외곽, 거리 시설물·차량·식생, 기기별 측정이 남아 있다.

### M4 · 시내버스 6차와 양산시청역

[동쪽 경계에서 10·11번을 연결](street-review.md#6차--양산시청역)해 지도 안의 승강장 51곳 모두에서 승하차와 클릭 추적을 확인했다. 양주로 굽이와 분기 대기열 보정 뒤 [8시간 검사](verification/m4-city-flow.json)에서 급제동·신호 위반이 없었다. 전체 노선 시간표 재현은 범위에 포함하지 않았다. 다음은 동쪽 경계 상가와 남은 건물의 사진·대장 대조다.

### M4 · 양산대로 682~690과 옥곡8길

[14사](building-review.md#14사-양산대로와-옥곡8길) 처리 뒤 549/639개다. 하늘채교회는 10번 항목을 재검수했다. JM빌딩 위치 확인을 보류하고 별도 대장과 항공영상이 있는 18번을 반영했다. [세차장과 주유소](verification/m4-daero-top.webp)는 열린 지붕 아래 충돌체를 분리했다. 동쪽 경계의 양산선 고가 구간과 나머지 주거지 72개, 상가 18개, 통합 시점·성능 검사가 남았다.

### M4 · 양산선 동쪽 경계

[양산선 시운전](street-review.md#양산선-시운전)을 추가했다. 상세 경계 안의 176 m 고가교와 밖의 시청역을 연결하고 2량 편성을 클릭으로 추적한다. 방향별 317시점과 기존 2호선 1,632시점에서 시야 가림과 화면 이탈이 없었다. 화면 재현은 `TRIAL=112 node tests/facility.mjs yangsan-lip yangsan-104`로 한다. 동남쪽 덮개와 모형 밖의 고속도로 연결, 회색 원경의 밀도와 재질은 16번 통합 검수에서 보강한다. 다음은 신주로 11이다.

### M4 · 신주로 11 종교시설

[14아](building-review.md#14아-신주로-11-양산온누리교회)까지 건물 550/639개를 확인했다. 같은 카메라로 `HOUR=13.4 node tests/facility.mjs onnuri onnuri-air onnuri-school`을 실행할 수 있다. 다음은 금오16길 상가와 센텀빌딩, 동면·물금읍의 미확인 저층 건물이다.

### M4 · 금오16길의 점포와 보도

[14자](building-review.md#14자-금오16길-상가)까지 562/639개다. 12동에 건축물대장 높이를 반영했다. 8번 버스가 지나는 정류장의 승하차, 나무와 거치대 여유, 새 포장과 수목 겹침을 검사했다. `node tests/facility.mjs geum-walk geum-stop geum-cross geum-east`로 재현한다. 이후 양산대로 524~538과 월리길, 동면의 구릉지 및 물금읍을 점검한다.

### M4 · 남양산IC 동쪽 매장과 주유소

[14차](building-review.md#14차-남양산ic-옆-양산대로와-석금산로)에서 13개를 대조하고 7개를 복원했다. 건물 575/646개, 지리 62건, 운행 27건, 정류장 51곳을 검사했다. `node tests/facility.mjs ic-stores ic-shop ic-gas ic-coffee ic-desk` 및 `HOUR=21 node tests/facility.mjs ic-coffee ic-gas-fore`로 비교한다. 다음 검수는 월리길·곡리3길과 양산대로 542번지 뒷골목이다.

### M4 · 월리길 주택가

[13타](building-review.md#13타-월리길-주택가)까지 598/656개를 확인했다. `HOUR=14.51 node tests/facility.mjs wol-hill wol-apartment wol-turn wol-bend`, `HOUR=20.8 node tests/facility.mjs wol-plate wol-bend`로 비교한다. 지리 검사 63건, 운행 검사 27건, 보행로·수목·추적·조명 화면을 확인했다. 다음은 곡리3길과 양산대로 542 부근이다. [양산시 야외운동기구 기록](https://www.data.go.kr/data/15085736/fileData.do)은 S05의 별도 위치 대조에 사용한다.

### M4 · 곡리3길과 곡리4길

[13파](building-review.md#13파-곡리3길과-곡리4길)에서 624/679개까지 대조했다. `HOUR=11.65 node tests/facility.mjs gok-auto gok-sofa gok-roofs gok-four`, `HOUR=20.71 node tests/facility.mjs gok-auto gok-sofa`로 재현한다. 지리 64건과 운행 27건, 보행·수목·정비소 충돌 검사를 통과했다. 초기 스크립트는 화면과 3D 장면으로 분리했고, Vite 경고 기준은 유지했다. 다음은 양산대로 542번지 주변의 공장과 골프연습장, 서쪽 주거·상업 구역이다.

### M4 · 양산대로 542 일대

[14카](building-review.md#14카-양산대로-542-일대)에서 11동을 수정하고 6동을 보완했다. 641/685개 검토. `HOUR=14.7 node tests/facility.mjs spur-yard spur-works spur-iron spur-inside spur-lpg spur-loading spur-outlet`, `HOUR=21.6 node tests/facility.mjs spur-lpg spur-inside`로 비교한다. 개방 지붕 충돌에서 2m 지하 여유를 빼고 `node tests/daero-spur.mjs`와 `node tests/gongni.mjs`로 390·1360px, 동선 17개씩 확인했다. 지리 65건, 운행 27건과 보행·식생 검사를 통과했다. 다음은 542-45 도로공사 부속동과 542-65 골프연습장, 서편 미검토 구역이다.

### M4 · 동쪽 산기슭과 곡리 회전교차로

[14타](building-review.md#14타-그레이스골프클럽과-도로공사-동측)까지 647/685개 대조. `HOUR=14.22 node tests/facility.mjs grace-side grace-parking grace-tees grace-net`과 `HOUR=21.11 node tests/facility.mjs grace-side grace-range grace-tees`로 본다. 약 7,786㎡ 그물 안의 나무 0그루, 테니스장 163개 지점 12.33~12.34m. 지리 67건, 운행 27건과 양산대로·곡리 충돌, 수목, 보행, 버스 경로 검사를 통과했다.

13파에서 추가한 경사로가 곡리 북행 차로에 번진 문제도 찾아 차도 윤곽에서 보간을 끝냈다. [수정 전](verification/m4-before-gok-northbound.webp) · [수정 후](verification/m4-gok-northbound.webp). `node tests/bus-routes.mjs`에서 차체 843,957회, 승하차 459회, 추적 카메라 126,610회 접촉 0건. 다음은 범구4·6길과 범구3·5·7길 주택가, 물금읍 남서부 다섯 동이다.

### M4 · 범구로 첫 줄

[14파](building-review.md#14파-범구로와-범구6길) 17동 반영 후 664/690개 검토. `HOUR=14.51 node tests/facility.mjs beom-air beom-meal beom-cake beom-west beom-seom beom-row`, `HOUR=21.1 node tests/facility.mjs beom-meal beom-cake beom-seom`으로 재검수한다. 길가 보호판과 나무는 같은 도로 거리표에서 만들고 보행로 포장은 보호판만큼 오려냈다. 12곳 모두 줄기와 보행로가 겹치지 않는다. 주차 5면을 확인했고 지리 68건, 운행 27건, 수목과 보행 검사를 통과했다. 다음은 범구3·4·5·7길 주택가와 물금읍 남서부 5동이다.

### M4 · 범구3길과 주택가

[13하](building-review.md#13하-범구3길과-주변-주택가) 74동과 가로등, 가로수 보호판, 주차장 및 전시장. 738/743동 검토. `node --import tsx tests/villas.mjs`에서 모바일과 데스크톱 각 401개 경로를 확인했다. 지리 69건, 운행 27건, 나무·보행·버스 검사 통과. `HOUR=14.51 node tests/facility.mjs villa-air villa-car villa-corner villa-lane villa-dining villa-gate`와 `HOUR=21.25`로 비교한다. 다음은 메기로 319 부지의 두 동, 제방로 345 일대 세 동과 상세 구역 바깥의 원경이다.

### M4 · 부산대 연구동과 범어야구장

[14하](building-review.md#14하-부산대학교-양산캠퍼스) 2동. 740/743동을 확인했다. 터미널 나무 좌표가 전체 좌표 배열을 덮어쓰던 오류를 수정해 [남부공원 흙 운동장](verification/m4-nb-clay.webp)과 타워 정문 주변의 잔디 제외 영역도 복구했다. `node tests/daero-spur.mjs`에서 두 화면 크기로 연구동 출입구와 상인방, 그물망과 통로를 확인했다. 지리 70건, 운행 27건, 보행과 수목 검사 통과. `HOUR=14.51 node tests/facility.mjs pnu-field pnu-open pnu-parking beomeo-diamond beomeo-home nb-clay parking-plan parking-aisle parking-board`와 `HOUR=20.22 node tests/facility.mjs beomeo-diamond`로 재현한다. 다음은 제방로 345 일대 3동이다.

### M4 · 13·14번 완료와 제방로 화물터미널

[13거와 14거](building-review.md#13거와-14거-양산icd-1단지)를 반영해 상세 건물 [743/743동](review/inventory.md)의 대조를 마쳤다. 표제부 높이 625동, 사진 기반 높이 54동, 그 외 추정 64동이다. 위치 대조와 각 면의 확인 수준은 별개이며 배경 3D 도시는 이 수에 포함하지 않는다. 지리 71건, 운행 27건 통과. `node tests/daero-spur.mjs`에서 데스크톱과 모바일 출입 동선, 세 단계의 적재물 위치 및 582개 표시 개수를 검사했다. `HOUR=14.51 node tests/facility.mjs icd-site icd-gate icd-office icd-main icd-wash icd-shed icd-under icd-bay icd-slots`와 `HOUR=21.34 node tests/facility.mjs icd-site icd-wash icd-office`로 재현한다. 다음은 16번 통합 검수에서 동쪽의 양산선 배경과 상세 경계의 도로, 건물, 지형을 정리한다.

### M4 · 16가 외곽 고가도로와 양산선 연결

- [외곽 도로 검수](building-review.md#16가-외곽-고가도로와-양산선-연결)에서 고가·연결로 7개, 차량 경로 8개, 양산선 동쪽 덮개를 경계 너머로 연장했다. 지리 검사 72건, 시뮬레이션 27건과 30·60fps 차량 추적, 8시간 교통 검사를 통과했다.
- 다음은 역사와 산업지 가까이에서 보이는 원경 건물과 밝게 번진 지면, 녹지와 가로 시설물을 확인한다.

### M4 · 16나 원경 건물 6,448개와 지표

- [배경 자료와 검수](building-review.md#16나-원경-건물의-실제-평면과-창)를 갱신했다. Overture 평면과 외장 유형, 창 난수, 지붕과 건물 아래 그늘을 분리했다. 건물과 도로를 피해서 원경 수목은 16,818그루, 저사양에서는 8,409그루를 둔다. 원근 화면에 들어갈 때 외곽 건물 코드를 가져오고 방위별로 보이지 않는 묶음을 제외한다.
- [여름](verification/m4-valley-summer.webp) · [겨울](verification/m4-valley-winter.webp) · [밤](verification/m4-valley-night.webp)에서 수면 연결을 검사했다. 다음은 같은 단지에서 경계 밖으로 넘어간 아파트 동별 높이와 외벽, 역 주변 지면과 차로 점검이다.

### M4 · 교통 파일이 없을 때의 복구

- 실제 Chrome에서 교통 경로 요청을 404로 막으면 양산대로 좌회전 선과 빈 버스 행선판의 그래픽 코드가 초기화를 중단했다. 해당 경로가 없을 때 유도선을 건너뛰고 행선판 한 줄의 크기를 실수형으로 전달한다.
- [교통 파일을 차단한 모바일 화면](verification/m4-missing-mobility.webp)에서도 정지 도시와 역이 보인다. [복구 검사](../tests/resume.mjs)에서 재시도 후 2호선, 버스와 좌회전 차로가 돌아오는지 점검했다. 8번 버스 추적, 타일 및 원경 요청 실패, 잘못된 좌표계, [그래픽 장치 복구](verification/m4-restore-after.webp)도 검증했다.

### M4 · 16다 아파트 단지 경계

- [외곽 8개 단지 33동](building-review.md#16다-아파트-8개-단지의-원경-33동)을 건축물대장에 연결했다. 원경 6,448개 중 해당 33개는 간략화한 벽을 그리지 않고 상세 모델의 창 텍스처와 입면을 공유한다. 수목은 16,811그루, 저사양 8,406그루다. 수치지형도와 표제부의 대응은 배치와 치수로 판단했다.
- 평면·외벽·지붕과 수목 이격, 창 재사용, 양산극동 벽 충돌, 데스크톱·모바일 조망과 야간을 확인했다. 다음은 양산시청역 주변과 가까운 원경의 도로·식재다.

### M4 · 16라 양산시청역과 남부지하차도

- [주간·야간과 모바일 비교](building-review.md#16라-양산시청역과-남부지하차도)를 마쳤다. 2 km 경계의 도로 면을 연결하고 원경의 확장 격자에서 도로가 놓이는 삼각형 높이를 직접 구한다. 구역 내 수목 39,942그루, 원경 16,845그루와 저사양 8,423그루다.
- 지리 검사 74개, 시뮬레이션·지형 검사 29개, Chrome에서 양산선 클릭·추적, 원경 경계, 보행로, 수목, 86개 차로 추적 카메라 검사를 통과했다. 원경 선로가 기존 선로와 한 점에서 만나며 [5 m 이내에 건물과 수목이 없다](../tests/test_valley.py). [지형 대조](../tests/valley-grid.test.ts)는 데스크톱과 모바일의 네 방향 격자에서 삼각형 내부의 예상 고도와 실제 표본을 비교한다.
- 다음은 경계 바깥에서 끊긴 도로와 고가 끝을 연결하고, [거리 목록](street-review.md)의 운동 시설과 공원, 주차 구획, 가로 시설물과 차량을 검수하는 일이다.

### M4 · 16마 원경 도시철도와 운동장

- [양산역, 부산대양산캠퍼스역, 양산중앙역과 양산종합운동장 사진 검수](building-review.md#16마-양산역과-양산중앙역-종합운동장)를 기록했다. [19개 도형의 추가 지도](../data/snapshot/northern-rail.json.gz)는 12월 14일 기준이다. 원경 수목은 17,248그루와 저사양 8,624그루다.
- [선로 검사](../tests/test_valley.py)에서 2호선 양 끝과 양산선에서 이어지는 XYZ 일치, 합류 좌표와 간격, 역사 외 건물과 수목 이격을 확인했다. 기존 운행·승하차 구간은 그대로다. 다음은 역 앞과 정밀 구역 바깥의 평면 도로, 횡단보도, 하천 교량, 식생이다.

### M4 · 16바 양산천 교량 3곳

- [새들교·영대교·구름다리](building-review.md#16바-양산천-새들교영대교구름다리)를 역과 종합운동장 주변에 추가했다. 원경 수목 17,247그루, 저사양 8,624그루다. 기존 하천 바닥의 도로 무늬와 영대교 동쪽 보도·차로 위 나무를 정리했다.
- [광선 검사](../tests/valley-bridges.test.ts)로 데스크톱과 저사양 각각 49점에서 보행면·연석·차로 높이를 검사했다. [하천 바닥과 수목 간격](../tests/test_valley.py)을 확인했다. Chrome에서 도시철도 표기, 원경 경계, 식생 전환을 다시 확인했다.
- 다음은 아치와 교각 아래의 하천 경계, 도시철도 주변 도로와 둔치, 자전거도로의 원경 연결이다.

### M4 · 16사 원경 하천과 수상 분수

- [하천 단면·보·갈대섬·분수](building-review.md#16사-원경-하천-단면과-양산천-음악분수)를 확인했다. 기존 지면과 수면 재질을 공유하고 갈대는 7,767개 군집, 저사양 3,386개를 한 번에 그린다. 수목 14그루를 수면에서 제외해 원경은 17,233그루, 저사양 8,617그루다.
- [단면 및 식재 검사](../tests/test_valley.py)와 [지형 높이·계절별 분수 검사](../tests/riverbeds.test.ts)를 포함해 지리 77개, 시뮬레이션과 지형 34개를 통과했다. `MIRROR=1`을 지정해 [고정 카메라](../tests/facility.mjs)에서도 드론 반사를 확인할 수 있다.
- 다음은 시가지와 강변 자전거도로가 정밀 구역 경계를 넘는 지점, 양산역과 부산대양산캠퍼스역 주변의 도로·보도와 교차로다.

### M4 · 전망대 8방위

- 기존 사진 구도 기준의 북 3.8°와 북동 26.2°를 [북 0°](verification/m4-compass-window-north.webp)와 [북동 45°](verification/m4-compass-window-northeast.webp)로 벌렸다. [북서 315°](verification/m4-compass-window-northwest.webp)를 추가했다. 서쪽 기본 창도 정서 270°로 맞췄다. 일곱 관람 모드 안의 전망대에만 적용된다.
- 48칸 중 여섯 칸마다 눈 위치를 놓고 카메라 방위와 망원경 목표를 분리했다. 다방천 수면과 북동 광선이 만나는 (232, −207) 부근, [양산천 교량](verification/m4-compass-window-northwest-close.webp) (−286, −297) 부근을 겨냥한다. [북서 야간](verification/m4-night-oct-window-northwest.webp)도 확인했다.
- `node tests/windows.mjs`에서 실제 중심 광선 8개와 창 위치·방향 순서·화면 안 버튼·쌍안경·시선 복귀·마우스 확대를 검사했다. [320px 세로](verification/m4-compass-mobile-window-northwest.webp), [568px 가로](verification/m4-compass-landscape-northwest.webp)도 통과했다. 짧은 가로 화면에서는 확대 도구를 재생과 탐색 사이에 배치했다. `tests/test_scene.py` 48개 통과.
- 다음은 16아 양산역·부산대양산캠퍼스역 바깥 도로와 양산천 자전거길의 연결부를 확인한다.

### M4 · 16아 외곽 도로와 자전거길

- [항공영상 대조와 화면 기록](building-review.md#16아-외곽-도로와-양산천-자전거길)을 남겼다. 약 123.35 km의 차도·보행로·자전거도로 자료가 원근 모드에 42,147 B 추가된다. [생성기](../pipeline/outer_streets.py)와 [표면·교각·조명](../src/world/valleyStreets.ts)은 길이 방향 거리와 지면 높이를 공유한다.
- 외곽 수목은 17,807그루, 저사양 8,904그루다. 새로 그린 도로·자전거길의 조명은 820개와 613개다. 정밀 구역 잔디를 경계 밖 48 m에서 원경 색과 섞는다.
- 지도 79개·시뮬레이션 36개, `tests/valley.mjs`, `trees.mjs`, `windows.mjs`, `glazing.mjs`를 실행했다. `tests/profile.mjs`의 전망대 측정은 여덟 창을 이동하며 회전한다. 3초 예열·6초 측정 시 M5 Pro Chromium 1440×900 및 390×844 DPR 3 에뮬레이션에서 전망대·산책·드론 모두 중앙값 59.88 fps였다. 실제 모바일 성능은 별도 확인이 필요하다.
- 다음은 [거리 목록](street-review.md)의 야외 운동 공간·공원 등 지도 지점을 확인하고 16 통합 검수에서 기기·성능을 다시 측정한다.

### M4 · 가려져도 추적 유지

- [카메라 설계](07-camera-system.md#3인칭-추적)와 [가림 처리](../src/view/tether.ts)를 수정했다. 차량에서 0.52초가 지나면 종료하던 동작, 보행자와 자전거가 가까워지면 즉시 종료하던 동작을 제거했다. 시야가 막혀도 현재 모드와 대상 ID를 보존한다. 사용자의 복귀·장소 선택과 실제 관람 구간 이탈은 그대로 둔다. 도시철도는 기존의 후미 추적과 역 지붕 회피를 유지한다.
- [승용차](verification/m4-arm-wall.webp)와 [버스](verification/m4-arm-bus.webp)는 방음벽 끝에 도달하기 전 진행 방향을 따라 각도를 바꾼다. [요금소](verification/m4-arm-toll.webp)는 부스 옆 요금 단말기와 작은 기둥까지 반영했다. [보행자](verification/m4-arm-person.webp)와 [자전거](verification/m4-arm-cycle.webp)는 시선을 몸통에 두고 장애물이 끝나면 거리를 복구한다. [세로 승용차](verification/m4-arm-touch-wall.webp) · [세로 버스](verification/m4-arm-touch-bus.webp) · [세로 자전거](verification/m4-arm-touch-cycle.webp).
- [회귀 검사](../tests/occlusion.mjs)를 `npm run test:routes`에 포함했다. Chrome 1440×900과 390×844 에뮬레이션 각각 6개 구도에서 추적 중 6.1초간 모든 시선 검사를 강제로 막았다. 줌을 바꾸고 되돌렸을 때 대상 변경·강제 종료가 없었고 시야가 열린 뒤 정지 구도 위치 오차는 1 cm 미만이었다. Esc, 터치 복귀와 실제 운행 종료를 따로 확인했다.
- [옆보기 검사](verification/m4-occlusion.json)는 길이 75 m 이상 경로에서 두 차종과 양방향 90°를 조합했다. 화면별 394,400 프레임에서 시점의 장애물 관통과 차체 중심의 화면 이탈은 0건이다. 장애물이 차체 중심을 일시적으로 가린 프레임은 각각 2,682개와 4,633개였다. 이 검사는 충돌용 도형을 사용하며 다른 이동체와 낱잎까지 픽셀 단위로 판정하지 않는다. 기본 차량 추적 649,230개, 보행·자전거 279,507개, 요금소 15,728개, 버스 시점 126,610개도 통과했다.
- 이어서 삽량근린공원과 남부어린이공원 현장 대조를 진행한다.

### M4 · 남부동 공원 두 곳

- [공원 기록](street-review.md#삽량근린공원과-남부어린이공원)의 다섯 지도 항목을 확인했다. 시설별 실측 여부와 추정 범위도 적었다. 새 포장과 운동 공간은 기존 보행·추적 카메라의 장애물 검사에 연결했다.
- 화단 세 곳에서 끊긴 길을 둘레 포장으로 이었다. 도형·장면 검사 81건, 시뮬레이션 36건, 보행 경로와 식생, 279,507개 보행·자전거 추적 표본을 통과했다. 다음은 동면의 석산강변·석산들·석금산 어린이공원과 석산근린공원이다.

### M4 · 디오라마 원근 전환

- [전경과 주요 장소 네 곳](07-camera-system.md#디오라마의-원근과-지도)을 원근으로 그린다. 수직 지도, 받침대, 디오라마 경계, 7가지 관람 모드와 가려져도 유지되는 추적을 보존했다. 화면 높이만 바뀌었을 때도 복귀 구도를 다시 맞춘다.
- 마우스, 중앙 회전, 차량·보행자·자전거 선택, 아홉 해상도의 모서리 여백, 터치 화면을 포함한 복귀 검사를 진행했다. 운행 종료·취소 시 원래 구도로 돌아간다. 야간과 기기별 비교는 [검사 문서](07-camera-system.md#디오라마의-원근과-지도)에 남겼다. 다음은 동면 공원이다.

### M4 · 동면 어린이공원 세 곳

- [석산강변·석산들·석금산](street-review.md#동면-어린이공원-세-곳)을 확인했다. 사진이 불명확하던 녹지에는 그림자가 다른 2025-03-27 공개 항공영상과 시설 대장을 함께 썼다.
- 지상 카메라에서 보이지 않던 골대의 높이축을 바로잡고, 아파트 외부 공간에 관목 한 그루가 남지 않도록 보충 식재에도 동일한 여유 공간을 적용했다. 지리·데이터 81건과 모형·시뮬레이션 37건, 보행·수목·근접 회전·추적을 다시 확인했다. 다음은 석산근린공원의 광장과 바닥분수다.

### M4 · 석산근린공원

- [시청 사진에 맞춘 분수와 정자](street-review.md#석산근린공원)를 반영했다. 탐색에서 석산근린공원으로 이동할 수 있다. 분수 광장과 안개 산책로를 연결해 보행 경로가 26개가 됐다.
- [브라우저 검사](../tests/splash.mjs)는 1440·390·320·844 px에서 주야간 작동, 겨울 정지, 일시정지, 보행자 둘과 원근 디오라마 복귀를 확인한다. 중앙과 양옆 66 cm에서 편도 82.5 m씩 왕복했다. 왕복 뒤 오차는 5 mm 이내다. 보행 경로 전체 29,151개 표본에서 충돌과 단절은 없었다. 다음은 남양산·성산·새싹 어린이공원과 체육시설 자료의 나머지 지점이다.

### M4 · 물금읍 어린이공원

- [남양산·새싹·성산](street-review.md#물금읍-어린이공원)의 시설을 대조했다. 공원 4개 경계와 기존 놀이터 1개의 검수 메모를 갱신했다. 새싹은 경계 목록 바깥의 공원으로 별도 기록했다. 다음은 강변의 나머지 공원과 완충녹지다.
- 부지 안의 시설과 건물·차도·수목 중첩 검사를 통과했다. 공원 모델을 별도 파일로 묶어 장면 파일의 빌드 경고를 해소했다. 81개 지리·데이터 검사, 37개 시뮬레이션·모형 검사와 브라우저에서 보행로, 나무, 원근 디오라마, 석산 바닥분수를 확인했다.

### M4 · 기본 타워 야경 변경

- 첫 방문의 주간 시각을 유지한다. 야경으로 바꾸거나 하루 재생으로 해가 지면 [주황 조명](verification/m4-night-default-1440.webp)이 기본이다. [휴대폰](verification/m4-night-default-390.webp)과 [입구 저각](verification/m4-firstamber-night-rim.webp)도 같은 배색이다. [청록](verification/m4-tower-cyan-1440.webp)으로 바꾸면 시각이 바뀌어도 선택을 유지한다.
- [테스트](../tests/lights.mjs)를 일반 브라우저 검사에 넣었다. 1440·390·320·736 px에서 기본 선택, 야경 바로가기, 주황·청록 전환, 노을 시각 유지와 패널 크기를 확인했다. 고정 카메라 검수도 기본값을 따른다. 청록 자료는 `PALETTE=cyan`으로 재현한다.

### M4 · 범구길 광장과 V01 마감

- [대장](review/street-sites.md#v01-공원--20개)의 V01 경계 20개를 대조했다. 범구길 광장 두 곳, 주변 산책로 세 곳, [네 횡단보도](street-review.md#범구길과-경계-녹지)를 반영했다. 범어3길 굴곡에서 중앙선 끝이 약 16 cm 밀리던 문제를 평면 좌표와 표시 높이를 분리해 수정했다.
- 지리·데이터 81개와 모형·시뮬레이션 38개, 브라우저 보행로 29,151개 표본과 산책·카메라 투영 검사를 통과했다. 양방향 정지선 추가 뒤 네 도로의 노면 검사와 최종 화면을 재확인했다.
- 사용자 요청에 따라 **V02 수림 4개 및 V03 지도 수목 134개는 추후 작업**이다. 검수와 개별 배치 보정 대상에서 제외하고 기존 상태를 유지한다. 다음은 S05 야외 운동시설 대조다.

### M4 · Claude Code 인수인계

사용자 요청으로 새 구현을 멈췄다. [인수인계](handoff.md)에 `5105cc9` 이후 진행 중인 S05와 검수 방법을 남겼다. 초안은 별도 패치로 보존했고 실행 장면에는 적용하지 않았다. V02와 V03은 추후 사용자가 이어서 진행한다.

### M4 · S05 야외 운동기구

- [16곳 122대](street-review.md#s05-야외-운동기구)를 시설 현황과 맞췄다. 음악분수공원 4대와 남부공원 6대의 이전 모델은 새 자료로 교체했다. 복합형의 공용 기둥과 새 기구 여섯 종류를 추가했다.
- 브라우저 화면에서 남양산역 부속동 문을 막던 배치, 기구를 덮은 나무, 남부공원 포장 위로 나온 예전 모래 바닥을 찾아 고쳤다. 지리·데이터 83개와 모형·시뮬레이션 39개, 보행로와 산책 충돌 검사를 통과했다.
- `PREFIX=after- MIRROR=1 node tests/facility.mjs gym-yard gym-wol gym-river gym-dabang gym-music gym-cheong gym-nam gym-geumo gym-exit gym-dual gym-raise`로 재현한다. 다음은 S06 주차장 구획선이다.

### M4 · S05 운동기구 재조사

- 사용자가 기구 위치가 실제와 다르다고 알려 줘 16곳을 거리뷰와 항공사진으로 다시 조사했다. 처음 배치는 사진 확인 없이 대장의 대수만 맞춘 것이었다. [12곳 98대](street-review.md#s05-야외-운동기구)를 실제 자리로 옮기고 4곳은 비웠다. 종류를 확정하지 못한 28대는 `guess`로 남겼다.
- 기구 모델을 사진의 색과 형식에 맞춰 새로 그렸고, 주변 정자·쉼터·화단 나무와 공원 바닥을 함께 고쳤다. 강변 산책로와 삽량근린공원 산책로 끝도 항공사진에 맞춰 옮겼다.
- 시점이 통과하지 못하는 구역을 기구·정자·쉼터의 실제 크기에 맞췄다. 이전 계산은 구역의 양 끝이 둥글다고 가정해 기구와 정자 일부를 지나갈 수 있었다. 같은 문제가 있던 그늘막·파고라 지붕·둥근 화단·로프 놀이대·그물 오름대도 고쳤고 [검사](../tests/collision.test.ts)를 추가했다.
- 드론이 올라갈 때 타워를 옮기기 전 위치를 바라보던 오차를 바로잡았다. `node tests/height.mjs`가 실제 타워 중심을 기준으로 확인한다.
- 지리·데이터 83개와 모형·시뮬레이션 43개, 보행로·산책·버스·자전거·추적 충돌 검사와 브라우저 검사를 통과했다. `PREFIX=after- node tests/facility.mjs gym-wolri gym-bank gym-creek gym-creek-top gym-sprout gym-namyang gym-stone gym-stone-south gym-field gym-field-east gym-geum gym-shore gym-sap gym-nambu gym-hill`로 재현한다.
- 석산강변어린이공원의 모래밭과 길은 항공사진과 달라 다시 맞춰야 한다. 다음은 도로 차로 수와 다리 모양 확인이다.

### M4 · 지형 높이 재조사

- 사용자가 지형 높낮이가 실제와 다르고, 남양산IC 지형과 강 둑이 덜 됐으며 요금소가 이상하다고 알려 줬다. 30 m 위성 지형은 지붕, 나무와 성토가 섞인 표면이어서 거리 사진의 카메라 위치로 높이를 다시 읽었다. 방법과 오차는 [자료 설명](../data/README.md#지면-높이와-제방)에 있다.
- 도로 408개의 중심선 높이를 [도로 높이표](../data/overrides/road-heights.json)에 적고, 만나는 도로가 교차점에서 한 높이를 쓰게 했다. 평지는 도로 사이를 잇는 매끈한 면으로 만들고 양산대로 동쪽 숲 비탈만 위성 지형을 남겼다. 다리, 성토, 옹벽, 건물 대지와 마당은 [도로 구조](../data/overrides/road-structures.json)에서 따로 정한다. 노면 위로 땅이 올라오는 곳은 최대 8 cm다.
- 남양산IC 램프 안쪽 삼각지 두 곳은 실제 해발 2.8~3.1 m인데 5~7 m로 메워져 있었다. [요금소](building-review.md#06-남양산ic와-요금소)는 항공사진과 거리 사진으로 다시 만들었고 광장은 해발 약 4 m로 이전보다 3.4~3.7 m 낮다.
- 양산천과 다방천의 물가선을 항공사진에서 다시 읽었다. 지도 물가선은 일부 구간에서 5~12 m 어긋나 있었다. 둑 단면은 구간별로 실측했다. 양산천 둑마루는 해발 약 9~10.7 m이고 다방천 둑마루는 대부분 8~10 m로 이전 모형보다 최대 약 2 m 낮다. 둔치 잔디 띠, 갈대섬, 둑 위 관목, 계단·블록옹벽·쉼터 같은 [제방 시설](../data/overrides/levee-works.json)을 넣고 둑길 11곳을 더하며 약 40곳의 중심선을 항공사진에 맞췄다.
- 양주문화체육센터 경기장 바닥은 해발 7.05 m로 0.43 m 낮추고 남부유수지 바닥은 약 2 m로 내렸다. 범어빗물펌프장 취수 시설은 항공사진보다 건물 쪽으로 7 m 붙어 땅에 묻혀 있어 옮겼다. 남양산역 남쪽 메기로 보도 뒤에는 높이 0.9~1.2 m의 [식재 둔덕](verification/m4t-megi-bank.webp)과 테니스장 진입로 일대의 해발 5.85 m 평탄지를 더했다.
- 지하차도 입구 안쪽 약 8.4 m는 평평한 바닥으로 두어 막 빠져나온 버스 꼬리(4.9 m)가 땅에 닿지 않게 했다. 지면은 2.5 m 격자를 보간하므로 꼬리 끝보다 격자 대각선 하나만큼 더 깎는다. 실제 입구의 타일 옹벽과 이름 문틀은 차로 단계에서 만든다.
- 사용자가 보낸 [양주교](verification/m4t-ref-yangju.webp)와 [남부교](verification/m4t-ref-nambu.webp) 거리뷰 자리를 `ref-yangju`, `ref-nambu` 카메라로 고정했다. 같은 카메라로 겹치면 둑마루, 사면, 둔치, 물가와 역의 위치와 높이가 사진과 맞는다. 다리 난간과 가로등, 사진보다 낮은 송전탑은 다리 조사에서 고친다. 땅이 낮아지거나 둑이 높아진 요금소·양주·역 시점 카메라는 같은 눈높이로 옮겼다.
- 커밋 전 검토에서 나온 문제를 고쳤다. 지하차도 입구 바닥과 낮은 도로의 비탈이 옆 지상 차도 밑까지 깎아 13개 도로가 0.6~4.3 m 떠 있었다. 이제 비탈은 다른 지상 차도 밑에서 멈추고, 낮은 도로 연석에서 3.75 m 안쪽만 낮은 도로 높이를 따른다. 노면 위로 땅이 올라오는 도로는 늘지 않았다. 정밀 구역 동쪽 끝의 중앙고속도로지선 연결로 7개는 OSM에 `bridge:structure=beam`만 있고 `bridge` 태그가 빠져 있어 최대 13 m 성토로 바뀌어 하늘채교회 남쪽 벽을 덮었다. 이전처럼 [교량](verification/m4t-edge-portal.webp)으로 되돌렸고 [교회](verification/m4t-school-church.webp) 앞 비탈도 사라졌다. 그 사이를 잇는 OSM 다리 3개(1177509840, 1177509854, 1177509855)는 다리 범위가 옛 성토 앞에서 끊겨 있어, 다리와 다리 사이에 길이 7~10 m, 높이 최대 14 m의 흙더미 4개가 남았다. OSM대로 전 구간을 다리로 고쳤다.
- 물가 돌을 실제 물과 이어진 낮은 땅의 가장자리에만 놓는다. 노면을 낮춘 양산대로 동쪽에서 757개가 다방천 수위보다 낮은 마른 땅의 가장자리에 흩어져 [세차장 마당](verification/m4t-daero-wash.webp)까지 들어와 있었다. 같은 점에서 시작하고 끝나는 측량 구간은 고리 전체로 읽고, 길이가 없는 구간은 조용히 버리지 않고 오류로 멈춘다. 494956679 고리의 시작 높이는 보정에서 교차점에 묶이지 않아 0.67 m 낮게 남아 있어 교차점 높이로 맞췄다.
- 갈대섬 두 곳의 모래 바닥이 뒤집혀 위에서 보이지 않던 것, 부산대양산캠퍼스역 지붕 동쪽 끝이 약 2.6 m 처지던 것, 남부유수지 그늘막이 바닥에서 0.7 m 떠 있던 것, 2호선 북쪽 경계에서 고가 상판이 1.38 m 끊겨 있던 것을 고쳤다. 남쪽 경계의 0.95 m 틈은 이 단계 전부터 있던 본선 끝의 문제라 남겨 둔다. 화면 코드의 하천 수면이 측량 수위와 같은지 확인하는 검사를 더했다.
- 시설 검수 카메라 712개를 HEAD와 새 지면에 대 보았다. 503개의 발밑 지면이 1~4 m 낮아지거나 5~10 m 높아져 떠 있거나 묻혀 있었으므로 지면 변화만큼 옮겨 같은 눈높이로 맞췄다. 정밀 구역 경계 밖 유치원을 보는 `school-kind`는 새 지면 위 1.6 m로 다시 놓았다. 타워 기준 상대 카메라 9개는 그대로다. 남부지하차도 접근로 위의 `yangsan-road`는 이제 절토 안에서 본다.
- 지리·데이터 83개, 모형·시뮬레이션 59개, 브라우저와 경로 검사 37개, 장시간 교통 검사를 통과했다. `PREFIX=after- node tests/facility.mjs ref-yangju ref-nambu megi-bank toll-deck toll-air toll-near toll-city yangju-air yangju-rink`로 재현한다.
- 정정: 원경의 남쪽 역(−1267, 2015)은 부산대양산캠퍼스역이 아니라 증산역이었다. 위 16마·16아 기록의 해당 역 이름은 증산역으로 읽는다. 실제 부산대양산캠퍼스역은 정밀 구역 경계에 걸쳐 빠져 있었으므로 새로 그렸다.
- 남은 일: 남부·다방·석산지하차도 입구, 정밀 구역 경계에 걸쳐 절반만 그려진 건물 29동, 역 남쪽 시립2테니스장과 고가 아래 주차장, 사진보다 약 0.7 m 높아 보이는 양주교와 제방로 노면, 정밀 구역 밖 제방의 근사.

### M4 · 도시철도 2호선 고가

- 남양산역 밖 고가를 거리뷰와 항공사진으로 다시 만들었다. 교각 28기의 위치와 네 가지 형식, 강철 상자거더 두 줄, 하천 교각 위의 곡선 거더, 방음벽과 전차선주 48쌍을 실제 배치에 맞췄다. 제방로 위는 거더가 아니라 기둥이 있는 콘크리트 교량이어서 바꿨다. 남쪽 z 497부터는 옹벽 사이 성토다. 정밀 구역 밖은 같은 단면과 규칙적인 간격으로 이어진다.
- [검사](../tests/viaduct.test.ts)는 교각 간격, 열차와 팬터그래프의 통과 공간, 도로 위 여유 높이를 확인한다. 양주교 북쪽 교각(z −319)에 0.44 m 걸치던 보행로는 서쪽으로 0.6 m 옮겼다.
- 남은 문제: 제방로에는 가운데 기둥이 설 중앙분리대가 없다. 금오대교 아래 전차선주 한 쌍과 남쪽 교대 위치는 추정이다. 제방로 지하도 옆 벽의 색 띠는 그리지 않았다.

### M4 · 남양산역 재조사

- 사용자가 보낸 남부교 거리뷰를 계기로 [남양산역](building-review.md#04-남양산역과-역-뒤-건물)을 다시 조사해 지붕과 외벽, 하부 기둥, 1~3번 출입구를 새로 만들었다.
- 선로가 실제보다 약 2.4 m 높았다. 해발 15.5 m(디오라마 기준 8.5 m)로 내렸다. 1번 출입구의 유리 통로는 서쪽으로 13 m 벗어나 있었고, 3번 출입구 로비는 처마 밖에 있었다. 지붕을 7 m 옮겨야 한다는 앞선 판단은 틀렸으며 지붕 위치는 그대로다.
- 역 검사는 승강장 높이, 조사한 선로 높이와의 차이, 최대 기울기 35‰, 도로 위 여유 4.6 m를 확인한다.
- 남은 일은 메기로 폭(모형 13.4 m, 실제 약 24 m), 역 아래 주차장의 차량과 구획선, 보도의 어린 가로수와 녹색 포장이다.

### M4 · 지질 단면

- 사용자가 받침대의 지질 단면이 맞지 않는 것 같다고 했다. 이전 단면은 네 면 모두 같은 수평 띠였고 남동쪽 산까지 흙으로 칠해져 있었다.
- [한국지질자원연구원 1:50,000 동래·월내 도폭(1978)](https://data.kigam.re.kr/map/)의 충적층·안산암 경계와 [1999년 토질조사보고서](https://www.codil.or.kr/filebank/original/RK/OTKLRK020129/OTKLRK020129.pdf)의 석산교 시추공 4곳에 맞춰 네 면을 다시 그렸다. 산은 안산암이 지표에 드러나고, 평지는 위에서부터 성토층, 상부 모래·자갈층, 연약한 점토·실트·모래층, 하부 자갈·호박돌층, 안산암이다. 시추공의 안산암은 해발 −14.4, −33.1, −15.6, −12.5 m에서 나온다.
- 동쪽 면에 [시추공 막대 네 개](verification/m4g-east-bores.webp)와 층 경계 눈금을 그렸다. 암반 윗선은 시추공 사이에서만 실선이고 추정한 곳은 끊어 그렸다. 지질도에 추정으로 표시된 숨은 단층(양산단층으로 보임)은 북쪽 면 x 291, [남쪽 면](verification/m4g-south-fault.webp) x −273에 회보라색 띠로 암반 안에만 둔다. 폭 60 m와 경사 75°는 지역 연구에서 고른 가정값이다.
- 단면은 Y −58 m(해발 −51 m), 받침대는 Y −70 m까지 내렸다. 층 높이와 근거는 [지질 단면 표](../data/overrides/geology.json)와 [자료 설명](../data/README.md#지질-단면)에 있다. 북·서·남쪽 면은 시추 자료가 없어 수 m씩 다를 수 있고, 암반과 충적층의 경계는 약 50 m, 단층 위치는 150~300 m 오차가 있다.
- [지질 단면 검사](../tests/geology.test.ts)는 층 순서와 모서리 연결, 시추공 네 곳의 경계값, 암반 노출 구간, 물길 아래 지층을 확인한다. 시작 화면 그림도 새 단면과 현재 모형으로 다시 찍었다. 지리·데이터 83개, 모형·시뮬레이션 64개, 브라우저와 경로 검사 37개를 통과했다.

### M4 · 차로 실측 1차: 삽량교와 삽량로 서쪽

- 사용자가 도로 차로 수와 다리 모양을 확인해 달라며 삽량교 항공사진을 보냈다. 항공사진에서 차선·연석·중앙분리대·정지선·횡단보도를 읽어 [실측 차로](../data/overrides/road-lanes.json)를 만들고, 파이프라인과 화면이 이 값으로 폭·주행선·노면 표시·보도·난간을 그리게 했다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다. 1차분은 삽량교, 삽량로 서쪽과 옆 서비스도로 5개다.
- 삽량교는 3+3차로다. [다리 위](verification/m4l-sap-deck.webp)의 노란 줄무늬 분리대와 보도, 2단 파이프 난간, [서쪽 삽량로](verification/m4l-sap-west.webp)의 이중 중앙선과 차선분리봉, [동쪽 접속부](verification/m4l-sap-joint.webp)를 거리 사진과 같은 자리에서 비교했다. [위에서 본 모습](verification/m4l-sap-top.webp)은 항공사진과 대조했다. 옆 서비스도로는 본선보다 최대 3.35 m 낮게 고쳤고 정류장 3곳 위치를 사진에 맞췄다. 차들은 새 주행선을 따라 달린다.
- 지형 재조사 뒤의 지면 처리와 합치면서 실측 도로의 지면도 지점별 폭을 따르게 했다. 발밑 지면이 0.52 m 오른 시설 카메라 `sap-171` 하나를 옮겼다.
- 검토에서 찾은 것을 고쳤다. 다리 앞 구간의 지면이 선 반대쪽 끝의 높이를 읽던 것(최대 2 cm), 북쪽 버스 베이 끝의 톱니, 서쪽 횡단보도가 연석 밖으로 넓어지던 것, 난간과 돌림띠가 구간 끝에서 어긋나던 것, 이어지는 점선의 간격, 실측 연결로가 갈라지는 강변로 구간에서 차선이 끊기던 것이다. 실측 표에 처리가 모르는 이름을 쓰면 장면 만들기가 멈춘다. 정류장 4419는 쉘터 바로 옆 가로등(2026년 1월 로드뷰)이 버스 두 문 사이에 오지 않도록 승강장을 1.6 m 남서쪽으로 옮겼다.
- 실측 폭으로 다리가 31 m가 되어 겨울 15시에는 그늘이 북쪽 강물을 덮는다. [경계 검사](../tests/valley.mjs)는 북쪽 비교점을 다리 밖으로 옮기고 겨울에는 건너뛴다. [궤도 검사](../tests/orbit.mjs)는 클릭으로 잡는 차체 상자의 중심을 따라가고, [승강장 검사](../tests/platforms.mjs)와 [지도 검사](../tests/test_mobility.py)는 지점별 연석에서 잰다. 빌드, pytest 84개, sim 64개, 브라우저 검사 37개를 통과했다. 8시간 모의 운행은 교차로를 146,196회 지났고 순간 최대 453대, 최장 정지 63.2초였으며 신호 위반·충돌·급제동은 없었다.
- 남은 일: 다리 상부구조(장식 난간과 아치, 거더, 서쪽 접속부 방음벽), 삽량로 동쪽(170472141의 73 m 이후), 강 주변 도로, 양산대로, 고속도로와 IC, 메기로, 신주로, 골목.

### M4 · 받침대 장식 제거

- 사용자가 지질 단면 맨 아래의 노란 줄과 검은 판이 무엇인지 물었다. M1 때 단면(Y −58 m) 아래에 두른 높이 12 m의 짙은 받침 틀(`#26383d`)과 그 위 높이 0.8 m의 황갈색 띠(`#bd986a`)였고, 지질과는 관계없는 장식이었다.
- 사용자 요청으로 둘 다 없앴다. 암반과 절리, 단층 띠는 받침대 바닥인 Y −70 m(해발 −63 m)까지 이어진다. 받침대 바닥과 그림자 높이는 그대로라 모형이 뜨지 않고 카메라 구도도 같다. [전](verification/m4-before-base-corner.webp)·[후](verification/m4-base-corner.webp) 모서리와 [북쪽 면](verification/m4-base-north.webp)을 같은 자리에서 찍었다.
- [투영 검사](../tests/projection.mjs)는 받침대 바닥을 없어진 틀 대신 단면의 가장 낮은 점에서 읽는다. 브라우저와 경로 검사 37개를 통과했다.
- 정정: 이 단계에서 모형·시뮬레이션 검사를 다시 돌리지 않아, 받침대 바닥이 단면 바닥보다 낮아야 한다는 [지질 단면 검사](../tests/geology.test.ts) 하나가 실패한 채 올라갔다. 다음 커밋에서 검사를 두 바닥이 같다는 조건으로 고치고, 바닥 아래로 최대 8.5 cm 내려가던 단면 기호의 모서리를 바닥에서 잘랐다. 모형·시뮬레이션 검사 64개를 다시 통과한다.

### M4 · 삽량교 상부구조

- 사용자가 다리 모양도 확인해 달라고 했다. 이전 삽량교는 다른 고가도로와 같이 두께 1.25 m의 회색 판과 36 m마다 선 둥근 기둥 두 개였다. 2026년 1월 카카오 로드뷰, 항공사진, 공공데이터포털의 국가 교량 현황(2025년 12월 31일 기준)으로 [상부구조](../data/overrides/sapnyang-bridge.json)를 다시 만들었다. 근거, 오차와 추정값은 [자료 설명](../data/README.md#삽량교-상부구조)에 있다.
- 차로마다 연청록 강상자 거더 3개를 두고 상·하행 사이 틈은 어둡게 했다. 가로보, 이음판, 받침, 머리가 둘인 T형 교각 6기와 점검로, 28°와 31° 기운 교대 2곳을 더했다. 보도 난간은 흰 기둥과 살, 칸마다 하트 모양 곡선 무늬, 여섯 칸마다 연청록 아치와 그 안의 흰 막대·소용돌이(북쪽 28개, 남쪽 24개)이고, 남동·북동·북서 끝에 돌기둥을 세웠다. 서쪽 접속부 북쪽 s 100~165에는 높이 5.0 m의 방음벽(콘크리트 턱, 비스듬한 살과 네 칸마다 마름모 무늬가 있는 갈색 아랫단, 유리, 노란 가로대)을 세웠다.
- [P1 교각](verification/m4b-p1.webp)([전](verification/m4b-before-p1.webp)), [북쪽 옆모습](verification/m4b-north.webp)([전](verification/m4b-before-north.webp)), [난간](verification/m4b-railing.webp), [방음벽](verification/m4b-noise-wall.webp), [거더 밑](verification/m4b-underside.webp)을 로드뷰와 같은 자리에서 비교했고, [위에서 본 모습](verification/m4b-top.webp)은 항공사진과 대조했다. 첫 결과는 난간 무늬가 작고 어두웠고 방음벽은 검은 판처럼 보였으며 강재가 사진보다 어두웠다(화소 평균 47,107,98 대 137,190,173). 무늬, 방음벽, 강재 색, 거더 사이 틈의 밝기, 점검로 받침을 한 번 더 고쳤다. 야경에는 새 빛이 없고 가로등은 그대로다.
- 다리 밑 여유 높이는 메기로 위 4.37 m, 강변로 위 4.84 m, 보도 위 2.58 m와 2.70 m다. 국가 교량 현황은 9경간이라고 적지만 사진으로는 약 50 m 경간 7개만 확인되어 모형은 7경간이다. 메기로가 다리 밑에서 사진보다 약 1.2 m 높아 거더 깊이는 서쪽 끝 2.8 m에서 P3의 3.3 m까지 늘어난다.
- 공통 도로 코드에는 실측 도로가 자기 가장자리를 그릴 때 난간 그림과 돌림띠를 건너뛰는 선택지를 더하고, 가장자리를 자르는 규칙과 다리 위 판정을 다리 코드와 함께 쓰도록 꺼냈다. 충돌면은 그대로이고, 삽량교가 아닌 실측 도로는 그림과 충돌면이 이전 커밋과 값 하나까지 같다. [삽량교 검사](../tests/sapnyang-bridge.test.ts) 11개가 받침 위치, 여유 높이, 기둥 자리, 난간 리듬, 충돌면, 가로등, 버스와 자전거 통과, 방음벽을 확인한다.
- 코드 검토(코드리뷰어·랏코·우사기)에서 찾은 것을 고쳤다. 교각 머리의 충돌면이 머리 전체 길이에서 가장 깊은 3.8 m를 써서, 끝으로 갈수록 얇아지는 머리보다 최대 2.5 m 아래까지 내려와 있었다. 그래서 드론과 카메라가 보이지 않는 벽에 막히고, 두 머리 사이 틈으로 보이는 버스를 가려진 것으로 판정했다. 이제 충돌면은 약 1.5 m 계단으로 머리 모양을 따른다. 데이터에 있지만 코드가 읽지 않던 아치 높이와 머리 안쪽 끝 간격을 읽게 하고, 쓰지 않는 값 하나를 지웠다. 받침 선이나 돌기둥 자리가 데이터에서 빠지면 조용히 0을 쓰는 대신 이름을 대며 멈춘다. 다리 근처를 지나지 않아 아무것도 확인하지 않던 이동 경로 여섯 개를 검사에서 빼고, 거더 끝과 교대 사이 0.05 m, 그린 삼각형 수의 하한, 방음벽 옆의 높은 경사로를 확인하게 했다. 고친 뒤에도 그림은 정점 하나까지 같다.
- 670줄이던 다리 그리기 함수는 바닥판 가장자리, 거더, 가로보, 교각, 교대로 나누고 방음벽은 [별도 파일](../src/world/sapnyangWall.ts)로 옮겼다. 나누기 전후 장면의 정점, 색, 충돌면이 하나까지 같은지 비교해 확인했다.
- 빌드, pytest 84개, sim 75개, 브라우저와 경로 검사 37개를 통과했다.
- 남은 일: 메기로 높이, 계단과 경사로, 방음벽 동쪽 끝, 남서쪽 돌기둥, 경간 수. [삽량교 상부구조에서 넘긴 항목](street-review.md#삽량교-상부구조에서-넘긴-항목)에 적었다.

### M4 · 드론 출발 시점

- 사용자가 드론 비행을 보던 위치에서 시작하게 해 달라고 했다. 이전에는 어느 화면에서 들어가도 타워 북동쪽(184, −143) 지표 위 80 m의 고정 자리에서 타워를 보며 출발했다.
- 이제 디오라마에서 들어가면 드론 시야각(55°, 세로 화면은 최대 65°)으로 회전 중심을 같은 크기로 보는 자리에서 같은 방향을 보며 출발한다. 그 자리가 비행 구역(±980 m, 지표 위 10~5,000 m) 밖이면 시선을 따라 구역 안으로 들어온 자리에서 시작하고, 고도를 바꿔도 회전 중심을 화면 가운데에 둔다. 산책·전망대·추적·투어에서는 그 카메라의 위치와 방향을 그대로 쓴다. 이미 비행 중이면 그대로 둔다. 시선 정렬은 전처럼 타워를 바라본다. 규칙은 [카메라 문서](07-camera-system.md#드론-출발)에 있다.
- 출발 자리가 건물 안이면 회전 중심 쪽, 반대쪽, 위쪽 순서로 빈 곳을 찾는다. 원근 모드에서는 앞뒤 중 가까운 쪽, 위쪽 순서다. 벽에 두께가 없어 바닥판 가운데는 비어 보이므로 위가 지붕에 막힌 자리도 건물 안으로 본다. 빈 곳이 없으면 이전 고정 자리에서 출발하고 안내 문구를 띄운다.
- [삽량교 시점](verification/m4-drone-bridge-view.webp)에서 들어가면 이전에는 [타워 옆](verification/m4-drone-before.webp)으로 옮겨 갔지만 이제 [같은 구도](verification/m4-drone-bridge.webp)로 지표 위 96 m에서 출발한다. 처음 전경에서는 [남서쪽 모서리](verification/m4-drone-opening.webp)에서 북동쪽을 37° 내려다보며 출발한다. 높이는 화면 비율에 따라 지표 위 약 320~710 m다(1600×900에서 690 m, 세로 휴대전화에서 약 400 m).
- 코드 검토(코드리뷰어·랏코·우사기)에서 찾은 20건을 모두 고쳤다. 벽 사이 빈 바닥판을 빈 곳으로 받아들이던 문제, 화면 가운데 판정에 깊이 값이 섞여 늘 실패했을 브라우저 검사 두 개, 숫자가 아닌 입력, 가장자리 20 m 안쪽의 회전 중심, 가까운 시점에서 시선이 가운데를 벗어나게 하던 1 m 하한 등이다.
- [드론 출발 검사](../tests/drone-start.test.ts) 14개가 구역 밖·천장 위·바닥 아래·건물 안에서의 출발과 대체 출발을 확인한다. 브라우저 검사는 출발 위치와 방향, 고도를 올릴 때의 회전 중심, 비행 중 다시 고를 때의 유지, 전망대에서의 출발, 시선 정렬 뒤의 타워를 확인한다. 이전 고정 출발을 전제로 한 검사(차량 고르기, 계곡, 시설 카메라의 반사 기록, 비행 하강)는 고정 출발을 직접 지정한다.
- 빌드, pytest 84개, sim 89개, 브라우저와 경로 검사 37개를 통과했다.

### M4 · 저장소 공개와 배포

- 사용자가 배포 방식으로 저장소 공개를 골랐다. 공개 전에 GitHub에 있던 커밋 109개 전체를 비밀값, 개인정보, 자료·이미지 재배포 조건, 숨은 메타데이터의 네 갈래로 훑고 따로 교차 검증했다. 키·토큰, 로컬 경로, 전화번호는 없었다. 이미지 1,254개에는 EXIF 같은 메타데이터가 없었고 직접 본 300여 장은 모두 모형 렌더였으며, 사진·로드뷰·항공영상 원본도 없었다. 공개되는 개인정보는 사용자가 알고 받아들인 커밋 작성자 이메일뿐이다.
- 가공 데이터베이스를 ODbL 1.0으로 제공한다는 [자료 이용 조건](../DATA-NOTICE.md)을 더하고 README에서 연결했다. 빠져 있던 국토지리정보원 연속수치지형도(공공누리 제1유형)와 Overture 원출처 안내를 [출처 목록](../data/credits.json)에 넣어 앱 안내창의 출처가 17개가 됐다. 건물은 원출처가 OpenStreetMap이나 동아시아 건물인 것만 쓴다는 것을 수집 코드에서 확인했다.
- `main`에 푸시하면 [Pages 워크플로](../.github/workflows/pages.yml)가 `npm ci`와 `npm run build`로 만든 `dist`(12 MB, 파일 49개)를 GitHub Pages에 올린다. 첫 배포는 빌드 21초, 배포 8초였다. [배포된 첫 화면](verification/m4-deploy-pages.webp)을 데스크톱과 휴대전화 크기로 열어 오류가 없는 것을 확인했다.
- 도메인 miniyangsan.kr을 Pages에 연결했다. 가비아 DNS 관리툴에 A 레코드 4개와 `www` CNAME을 넣었다. 도메인을 DNS보다 먼저 등록해 인증서 요청이 시작되지 않았으므로, 도메인을 지웠다가 다시 넣자 2분 만에 인증서가 나왔다. HTTPS 강제를 켜서 `http`, `www`, 예전 github.io 주소가 모두 https://miniyangsan.kr/ 로 넘어간다.
- 링크를 공유할 때 보이는 [미리보기 이미지](../public/og.jpg)(1200×630, 228 KB)와 설명·Open Graph 태그를 [첫 화면](../index.html)에 넣었다. 그림은 처음 열릴 때의 시각(여름 15시) 그대로 중심 (−60, 0, 60), 방위 300°, 내려다보는 각 30°, 폭 1,300 m로 찍고 제목 카드와 OpenStreetMap 출처를 얹었다. 300 px 크기와 2:1·정사각 자르기에서도 제목이 읽히는 것을 확인했다. 사이트 이름은 시의 공식 양산타워 누리집과 헷갈리지 않도록 도메인으로 적었다. 모형이 크게 바뀌면 같은 시점으로 다시 찍는다.
- 빌드, pytest 84개, sim 89개, 브라우저와 경로 검사 37개를 통과했다.

### M4 · 시작 그림과 링크 미리보기

- 사용자가 처음 화면에 시작 그림이 바로 보이게 해 달라고 했고, 링크 미리보기 이미지도 같은 그림으로 하자고 했다. ba65c81이 사용자 요청 없이 시작 그림을 없앴던 것을 되돌렸다. 그 뒤로는 휴대전화(4G)에서 약 7.5초, 데스크톱에서 약 3.4초 동안 빈 종이 바탕에 로딩 표시만 보였다.
- 예전 `overview.webp`는 받침대 틀과 띠를 없애기 전 그림이었고 삽량교 상부구조도 없었다. 지금 모형으로 다시 찍었다. 배경이 투명해서 종이 바탕 그라디언트가 그대로 비치고 모형 그림자도 3D 화면처럼 얹힌다. 화면 비율에 따라 한 장만 받는다. `overview.webp`(2160×1350, 269 KB)와 세로 화면용 `overview-portrait.webp`(620×1395, 56 KB)이며, `<picture>`가 가로세로비 3:4 이하에서 세로용을 고른다. 처음에는 2:3을 기준으로 잡았으나 계산해 보니 3:4 근처에서 오차가 같아져 3:4로 했다. 가로용은 화질 0.70까지 낮춰도 200 KB에 들지 않아 상한을 280 KB로 올렸다.
- 그림은 첫 3D 프레임과 같은 계산(`fitBoard`, 렌즈 수렴)으로 화면 크기마다 크기와 자리를 정해 둔다([poster.ts](../src/ui/poster.ts)). 모형 여덟 꼭짓점을 최소제곱으로 맞추며 데이터를 읽기 전에 끝난다. 그림이 뜨면 로딩 표시 아래에서 기다리다가 첫 프레임이 그려지면 0.4초 동안 겹쳐 바꾸고(동작 줄이기에서는 바로) 컨텍스트를 잃으면 페이드를 멈추고 그림과 오류 안내를 남긴다. 그림 파일이 없으면 예전처럼 로딩 표시만 보인다. 모바일에서 그림 원본 크기가 문서를 넓혀 화면 폭이 620 px로 바뀌던 문제는 `#fallback`에 `overflow:hidden`을 주어 막았다.
- 자리 오차(꼭짓점 최대 오차, 모형 폭 대비): 1440×900 1.8 px, 390×844 0.5 px, 360×640 0.75 % 안팎, 1280×720~2560×1440 0.9 % 이하, 가로 휴대전화(844×390) 1.4 %. 세로 태블릿(768×1024)과 울트라와이드는 2~3 %라 겹쳐 바뀌는 동안 아주 옅은 겹침이 보인다. 실제 화면에서 시작 그림과 3D의 윤곽 겹침(IoU)은 1440×900에서 0.985, 390×844에서 0.988이었다.
- 시작 그림은 휴대전화 4배 느린 CPU·9 Mbps 조건에서 1.0초에, 3D 첫 화면은 15.4초에 떴다(이 조건이 예전 7.5초 측정보다 가혹하다). 데스크톱은 0.06초와 2.5초다. [휴대전화 로딩 화면](verification/m4-start-picture-390.webp), [데스크톱 로딩 화면](verification/m4-start-picture-1440.webp)에서 모형이 처음 화면 자리에 놓인 것을 확인했다.
- `tests/poster.mjs --write`가 두 그림과 `og.jpg`를 다시 찍는다(`--write`가 없으면 검사만 한다). 모든 그림을 먼저 인코딩하고 검사를 마친 뒤에야 파일을 쓰며, 페이지 오류가 있으면 쓰지 않는다. 첫 시점·여름 15시·픽셀 비율·GPU 렌더러(소프트웨어 렌더러는 거부)를 확인하고 모형이 가장자리에 닿지 않는지 보며 용량 상한을 지킨다. 링크 미리보기 이미지는 이 그림을 그대로 쓰되 종이 바탕과 출처 표시만 얹었고 제목 카드는 없다. 앞서 넣은 첫 미리보기 이미지(방위 300°, 제목 카드)는 이 그림으로 바뀌었다. GitHub 소셜 미리보기용 1280×640은 같은 스크립트가 `work/`에 만들어 주므로 설정에서 손으로 올린다. `export.ts`의 출처 표시를 `drawCredit`으로 나눠 저장 이미지와 공유했다.
- 세로 태블릿 절충: 768×1024는 세로용 그림을 받아 조금 흐리다(화면 1 px에 그림 0.83 px, 가로용이면 2.49 px). 대신 자리 오차가 2.48 %로 가로용 2.76 %보다 낮고, iPad mini 744×1133은 세로용이 훨씬 잘 맞는다(1.90 % 대 2.91 %).
- 검토 중 이미 있던 문제를 하나 찾았다. 844×390(3배)에서 `svg#needle`이 2 px 넘친다. 이번 변경과 무관해 고치지 않았다.
- 검사: `tests/poster.test.ts`(첫 시점이 views.json과 같음, 자리 오차, 전환 기준), `tests/startup.mjs`(그림 위치와 3D 프레임의 모형 윤곽 IoU, 중심 차이 3 px 미만, 첫 화면에서 세부 타일을 부르지 않음), `tests/fallback.mjs`(그림 요청 1회, 3D가 뜬 뒤 화면을 돌려도 다른 그림을 받지 않음, 그림 404, 페이드 중과 3D가 뜬 뒤의 컨텍스트 손실, WebGL 2 없음에서 그림이 보이고 제자리에 있음, `start picture:` 경고 없음)와 `tests/browser.mjs`의 `open()`이 페이드가 끝나길 기다린다.

### M4 · 탐색 메뉴 정리와 타워 야경 한 가지

- 사용자 요청으로 현장 탐색 메뉴에서 '타워 주차장' 항목을 뺐다. 주차장 보행 시작점은 코드에 남아 있고, [주차장 검사](../tests/parking.mjs)는 메뉴에 항목이 없음을 확인한 뒤 같은 시작점으로 직접 들어간다.
- 사용자가 청록 야경을 없애 달라며 실제 야경 사진을 보냈다. 사진의 타워는 흰 몸통과 세로 창의 파란 점등, 주황 지붕, 그 아래 청록 띠, 푸른 흰빛 첨탑이 한 장면에 함께 켜져 있다. 이전 모형은 이를 주황과 청록 두 배색으로 나눠 '타워 야경'에서 고르게 했다.
- 선택 줄과 청록 배색을 없애고 한 가지 조명으로 합쳤다. 주황 배색을 바탕으로 전망대 아래 고리를 주황에서 청록으로, 전망대 창을 따뜻한 흰빛에서 청록으로, 첨탑을 주황에서 푸른 흰빛으로 바꿨다. 몸통 상향등, 파란 점등, 붉은 항공등, 지붕의 주황, 기단 조명은 그대로다. [옆모습](verification/m4-night-tower-side.webp)([전](verification/m4-light-tower-amber.webp)) · [기본 야경](verification/m4-night-tower-1440.webp) · [조작 패널](verification/m4-night-panel-390.webp)
- 두 배색을 섞던 셰이더 값과 조명 점의 배색 구분 속성을 없앴다. 바꾸기 전후를 같은 카메라로 찍으면 첨탑·지붕·전망대 범위 밖은 화소 하나까지 같다(움직이는 차 제외). 낮고 가로로 긴 화면에서 시각 바로가기가 패널 폭을 다 쓰도록 배치를 고쳤다.
- [조명 검사](../tests/lights.mjs)는 색 버튼이 없는지, 야경 바로가기로 타워가 켜지는지, 1440·390·320·736 px에서 패널이 넘치지 않고 시각 바로가기가 패널 폭을 쓰는지 확인한다. `PALETTE` 설정은 없어졌고, 주면 시설 카메라 검사가 멈춘다.
- 색의 세기와 첨탑 밝기는 사진 한 장을 보고 맞춘 추정이다. 점등 시기와 운영 일정은 확인되지 않았다.

### M4 · 차로 실측 2차: 강 주변 도로

- 강 주변 도로 열 개를 2026년 카카오 항공사진과 1월 로드뷰로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 동안 강변로·남부교(170472136, 170472156, 279969682), 제방로·금오대교 접속부(170417863, 170417861, 612148951, 612148952, 612148953), 양주교(659444609, 659444610)다. 도로마다 연석면, 차선, 빗금, 횡단보도, 화살표와 가로등 자리를 읽었다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있고, 1차분 일곱 개의 값은 그대로다.
- 모형의 차로 수가 실제와 달랐다. 동안 강변로는 1+1(폭 10.3 m)에서 2+2(12.2~15.2 m), 금오대교 접속부는 2+2에서 3+3, 제방로는 1+1에서 남쪽 3+3과 북쪽 2+2, 옆 서비스도로는 1+1에서 1+2, 양주교는 방향마다 2차로에서 3차로, 금오로는 2+2에서 4+3(교차로 앞 회전 차로를 더하면 5+4)이 되었다.
- [양주교](verification/m4l-river-yangju.webp)와 [금오대교 접속부](verification/m4l-river-geumo.webp)는 로드뷰와 같은 자리, 같은 방향에서 찍어 차로 수, 분리대, 적색 포장을 비교했다. [남부교](verification/m4l-river-nambu-top.webp)는 항공사진과 같은 범위를 위에서 찍어 2+2 차로, 양쪽 보도, 보행교 위치를 대조했다. [금오대교 남쪽 끝](verification/m4l-river-edge.webp)에서는 제방로와 강변로가 이어지는 모습을 보았다.
- 남부교 보도는 20 m 바닥판 안쪽으로 옮기고, 따로 그리던 강변 보도(659818714)와 버스 정류장 만입 네 곳을 없앴다. 양주교의 방음벽 끝(x −137)과 금오대교 접속부의 옹벽(s 47~220)을 사진에 맞췄다.
- 가로등 330개가 닫힌 연석 옆에 서는지 확인하는 검사를 더했다. 다른 도로 안이나 보도 없는 곳에 서지만 판독 오차 안에서 옮길 수 없는 7개는 이유와 함께 [넘긴 항목](street-review.md#강-주변-도로-실측에서-넘긴-항목)에 남겼다.
- 검토에서 찾은 것을 고쳤다. 양주교 서쪽 이음 도로 c034를 동쪽 끝으로 잘못 적은 것, 열린 구간 목록이 낡아도 지나가던 검사, 경계 끝 검사 범위(990 m)다.
- 빌드, pytest 86개, sim 89개, 브라우저 검사 38개와 도로 검사, 장시간 교통 검사(순간 최대 453대, 급제동 0)를 통과했다.
- 남은 일: 양주교·금오대교·남부교 상부구조(거더, 교각, 난간 틀, 한 팔 가로등), 금오대교 가로등 위치 재측정, c034 실측. 차로 수가 다른 나머지 51구간은 양산대로, 고속도로와 IC, 청운로 동쪽, 메기로, 신주로, 골목, 삽량로 동쪽 순서로 실측한다.

### M4 · 차로 실측 3차: 양산대로

- 양산대로 13개 도로를 2026년 카카오 항공사진과 거리 사진으로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 남행(1500221269, 1500221268, 1500221267, 1500221266, 1500204257), 북행(1500204260, 170417855, 661085830, 892218811, 473814347), 양산천 위 구간(1500221270, 473814346, 305952962)이다. 앞선 17개의 값은 그대로다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.
- 모형의 차로 수가 실제와 달랐다. 남북 본선은 3차로(폭 10.45 m)에서 3·5·6·4차로(폭 9.9~22 m)가 되었고, 양산천 위 구간은 폭 12.8 m에서 15.8~34 m가 되었다.
- 두 차도 사이는 노란 줄 두 개 사이의 평평한 포장 위에 W빔 가드레일이 선 모양이다. 낮은 콘크리트 턱은 IC 위 바닥판 둘에만 있다. [분리대](verification/m4l-daero-median.webp)와 [바닥판](verification/m4l-daero-deck.webp)을 그렸고, 곡리3길 좌회전이 건너는 구간과 유턴 구간은 열어 두었다.
- [곡리3길 좌회전](verification/m4l-daero-gok-top.webp), [남행 5차로 구간](verification/m4l-daero-c021-top.webp), [북행 끝 유턴 구간](verification/m4l-daero-pocket.webp), [양산천 위 다리](verification/m4l-daero-bridge-top.webp)를 위에서 찍어 항공사진과 차로 수, 화살표, 분홍 안내선, 정류장 자리를 대조했다.
- 램프 네 곳(남양산IC 출입)은 본선 차로 끝에 붙여 30 m에 걸쳐 옮겼다. 위 안내판 둘(`north1`, `south1`)은 실측 연석에 기둥을 다시 세웠다. 승강장 1429·5139·2808은 BIS 점에서 4.00 m, 4.67 m, 2.14 m 움직이고, 5139의 버스 비켜서기는 32 m로 줄였다.
- 연석 열림과 횡단보도 띠를 손으로 적던 두 곳(1500221266, 170417855)은 실측 값을 따르게 하고, 다리 밑 기둥 여유는 실측 폭을 쓰게 했다. 버스 정류장 검사 세 곳(정류장 이동 중앙값 2.7 → 2.9 m, 문 틈 상한, 승강장 통로 여유)은 새 수치와 이유를 검사에 적었다.
- 검토에서 찾은 것을 고쳤다. 곡리3길 합류(gok-link)가 `north1` 시작에서 58도 꺾이던 것을 35 m 완화로 바꿨다(최대 꺾임 10.9도). 램프 간격이 8 m를 넘으면 `npm run scene`이 멈춘다. 지면 가드레일의 충돌체를 되살렸다. 문서에 적힌 정류장 틈과 분리대 폭(노란 줄 간격에서 0.3 m를 뺀 값)을 실제 값으로 바로잡았다.
- 점선 값 `dash`를 [칠 길이, 주기]로 바로잡았다. 강 주변 도로 열 개와 양산대로 열세 개를 [칠, 틈]으로 적어 3.0 m 칠이 3.3 m마다 오는 거의 이어진 선으로 그려지고 있었다. 지금은 [3.0, 6.3], [4.0, 9.7] 같은 값이다. 주기가 칠의 1.8배보다 짧으면 `npm run scene`이 [칠, 틈]으로 적었는지 묻고 멈추며, 검사 한 줄을 더했다. [강 주변 도로](verification/m4l-dash-river.webp)와 [양산대로](verification/m4l-dash-daero.webp)를 위에서 찍어 전후(왼쪽 이전, 오른쪽 이후)를 비교했다.
- 남행 `south1`(73도)과 북행 `north3`(34도)에 생기던 짧은 꺾임은 도로를 이을 때 이음 근처 점을 버리게 해 줄였다. `south1`은 c028 이음에서 0.6 m 옆으로 어긋난 채 남아 있었는데, 측량 축 끝의 1.19 m 토막이 오프셋 뒤에 갈고리가 되어서였다. 이제 남행 경로 끝에서 그 토막을 버려 가장 큰 꺾임이 4.2도다(다른 차로는 바뀌지 않았다). 값이 없는 연석면, 줄 사이 틈, 안내판 연석을 조용히 대신하던 대체값 네 곳은 이제 오류를 낸다. 정류장 검사의 승강장 통로 여유는 기울어진 쉘터 둘(1429, 5139)만 0.05 m, 나머지는 0.011 m다.
- 빌드, pytest 86개, sim 94개, 브라우저 검사 39개와 도로·주차·시설 카메라 검사, 장시간 교통 검사(통과 146,196회, 순간 최대 453대, 최장 정지 63.2초, 급제동 0, 완료 59,331)를 통과했다. 교통 결과는 강 주변 도로 단계와 같다.
- 남은 일: 양산천 위 다리의 한 팔 가로등과 보도 겹침, 도랑 끝 20 m 맞춤, 곡리3길 정지선(c033 s 361)과 회전교차로 노면 원, c021 위 보행 육교(계단과 승강기 탑)와 현장 확인 항목(분홍 안내선 색, exit-n 분기점, c028 방호벽), 북행 모의 차로를 오른쪽으로 옮기는 일, c021 분리대 쪽 노란 줄 0.15 m, 석산(c092, c098, c116, c120, c100), c099, 시청 앞(c030, c133). 다음은 고속도로와 IC, 청운로 동쪽, 메기로, 신주로, 골목, 삽량로 동쪽 순서다.

### M4 · 차로 실측 4차: 고속도로와 IC

- 중앙고속도로지선과 남양산 IC의 도로 44개를 2026년 카카오 항공사진과 거리 사진으로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 동·서 본선 18개, 양산대로 위를 건너는 연결로 4개, 요금소 진출·진입로 7개, 연결로 5개, 회차로 2개, 접속 도로 8개다. 앞선 30개 중 29개의 값은 바이트까지 그대로다(양산대로 c022 하나만 아래처럼 바뀌었다). 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.
- 양산대로 `y2`의 c022 오른쪽 연석에 가속 차로를 더했다. 이 한 도로(473814347)만 축이 최대 1.49 m 움직이고 만든 폭이 최대 3.04 m 넓어졌으며 선과 주행선은 세계에서 같은 자리다.
- 동·서 두 차도 사이에는 연석면 가운데에 콘크리트 분리대를 세우고 강바닥 다리부터 고가까지는 4.11 m 방음벽을 얹었다. 바깥 방음 울타리는 실측 오른쪽 연석에 선다. 안내판(`ne1`, `sw1`, `exit-w`)의 기둥도 실측 연석에 섰다. 바닥판 가로등이 난간에 막히면 바깥 면에 다시 세웠다(열여섯 중 열네 개). 모형 그림은 [분리대](verification/m4l-express-median.webp), [코](verification/m4l-express-nose.webp), [요금소](verification/m4l-ic-plaza.webp), [진입로 시점](verification/m4l-ic-toll-in.webp), [회차로](verification/m4l-ic-turnaround.webp), [금오로 고가](verification/m4l-ic-geumo-overpass.webp), [본선 밑 연결로](verification/m4l-ic-viaduct-cross.webp), [분기](verification/m4l-ic-fork.webp)다.
- 모의 차로가 연석 가운데가 아니라 차로 가운데를 달린다. 생성기에 `edge`·`drive`·`drive_left` 키를 더해 동·서 두 차도에 `drive.right`와 `drive.left`를 적었다. 차로 검사의 최소 간격은 0.00 m에서 0.70~1.70 m가 되었다. 램프 넷(`exit-e`, `exit-w`, `join-e`, `join-w`)은 본선 차로에 `meet`로 붙고 붙는 틈은 최대 4.95 m다.
- 앞서 검사를 보강했다. 점선 값은 유한한 두 수, 칠 > 0, 주기 1.8~5배만 받고, 주행선 s는 늘어나야 하며, 이음이 틈이나 뒤로 가는 걸음을 이름과 함께 알린다. 모의 차로의 10 m 지그재그 검사도 더했다(허용 목록에 강 구간 두 곳과 마을 길 둘, `join-w`, `join-n`).
- 코드도 바꿨다. 측량 도로는 `smoothway`를 건너뛴다(짧은 불규칙 걸음이 생겼다). 두 바닥판 사이 완화를 폭에 맞추고 `c043` 높이를 다시 정해 서쪽 교차 아래 여유를 6.20에서 6.75 m로 늘렸다. 요금소 교차 지점은 `road_survey.halves()`를 쓴다. 나무 정리가 바닥판 곁에도 미치고 교각 발이 다른 길 차도에서 밀려난다. 건물 하나는 동쪽 본선과 8.7 m가 되게 깊이를 줄였다. 램프 접속 틈 한계 8 m는 그대로 `npm run scene`이 확인한다.
- 수리 단계: 바깥 바닥판 분기(1177509831과 1177509835)는 겹치는 곳의 난간을 열고 높이를 맞췄다. 쌍 바닥판의 연석면 사이가 1.2 m보다 좁은 곳은 바닥판 윤곽을 연석면까지 줄이고(포장과 난간 없음) 검사(`twin_overlaps`)를 더했다. 방음벽은 c042 코의 9 m 구멍을 메웠고 구멍이 생기면 두 길과 자리를 대며 멈춘다. 연결로와 본선의 같은 높이 겹침은 깊이 오프셋과 3 cm 낮춤으로 깜박임을 없앴다. 계석로(469363033)는 다시 양방향이다. 고친 뒤의 [분기](verification/m4l-ic-fork.webp), [쌍 바닥판 가운데](verification/m4l-ic-twin-median.webp), [연결로 끝](verification/m4l-ic-ramp-end.webp), [방음벽 코](verification/m4l-ic-wall-nose.webp)를 위에서 찍어 확인했다.
- 빌드, pytest 103개, sim 94개, 브라우저 검사 39개와 장시간 교통 검사(통과 146,196회, 순간 최대 453대, 최장 정지 63.2초, 급제동 0, 완료 59,331)를 통과했다. 교통 결과는 양산대로 단계와 같다.
- 남은 일: 실측 자료에 키가 없는 요금소 부스 줄과 지붕(지금은 [요금소 모형](../data/overrides/toll-plaza.json)이 그린다), 본선 안내판 교량, 흰 갈매기 고어와 노면 글자, 바깥 방음벽 표와 c042 벽, 분리대 종류의 설정 키, c001 s 731~756 단차 재독, c040·c042 코 연석 맞춤, c148(1177509835) 실측, 램프 주행선(`drive` 없는 램프 여덟), 한 팔 바닥판 가로등. 쌍 바닥판의 그린 구간과 비운 구간이 만나는 끝의 난간 조각, 강 위 바닥판의 콘크리트 색, 비스듬한 분홍 안내선의 계단 모양, c043 합류 고어의 작은 삼각형도 남았다. 청운로 밑의 c055 s 0~72와 c063 s 145~249는 아직 재지 않은 청운로 길(c016·c017)과 겹쳐 분리대 포장과 점선이 두 겹으로 보이는 곳이 있다(합치기 전보다는 덜하다). 이 구간은 청운로 단계에서 정리한다. 다음은 청운로 동쪽, 메기로·신주로, 신주로 주변 네 차로 길, 골목, 삽량로 동쪽 순서다.

### M4 · 차로 실측 5차: 청운로 동쪽

- 청운로 동쪽 도로 아홉 개를 2026년 카카오 항공사진과 거리 사진으로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 동쪽 방향 c016(488866617, 275735653), 서쪽 방향 c017(170417862, 800631678), 양주교 서쪽 끝에서 경계까지 양방향 c034(659444612)와 이음 길 넷(c088, c075, c077, c087)이다. 생성된 도로는 모두 83개다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.
- 앞선 도로 가운데 다섯 곳이 일부러 바뀌었다. 고속도로 접속 도로 c055 s 0~72와 c063 s 145~249는 c016·c017과 같은 땅이라 중립(표시·연석·가로등 없음)으로 바꿔 분리대 포장과 점선이 두 겹으로 보이던 것을 없앴다(c114 축이 0.01 m 움직였다). c009의 왼쪽 `walk`는 s 735.4, c015의 오른쪽 `open`은 s 801.6에서 시작한다.
- 양주교 서쪽 c034(폭 24.6~32.7 m)의 이음이 약 7 m 어긋나던 것을 재서 고쳤다. 점선은 c016 [3.3, 7.6], c017 [3.3, 7.8], c034 [3.2, 8.0]이다. 실측 가로등은 63개이고 열린 구간에 서는 것은 없다. 허용 목록에서 다섯 개가 빠졌다(`OPEN_KERB_LAMPS`의 659444610 오른쪽 셋과 c055 s 15.1, 가로등 검사의 275739727 오른쪽 172.2).
- 그리기: c016과 c017 사이를 구간마다 그린다(`screens.ts`의 `island()`: 화단, 말뚝 띠, W빔 띠, 황흑 줄무늬 연석의 트렌치 가운데). 트렌치 옹벽·갓돌·강관 난간(`trench()`), c016 오른쪽 줄무늬 연석, c063 겹노란선의 주황 말뚝도 세웠다. 안내판 `west-in`의 기둥은 c017 오른쪽 연석에, `east`는 (-119.98, -310.48)에 선다. 노면 구간은 끝의 2 m 아래 갈고리가 길 방향을 따라 659444610과 c016 이음의 맨땅 쐐기(약 2.5 m)가 0.15 m 틈으로 줄었다.
- 모의 차로: c034는 양쪽 `drive`, c016과 c017은 오른쪽 `drive`를 따른다. 양주교 서쪽 끝의 Y 이음(c034 시작)은 `ease()`가 35 m에 걸쳐 부드럽게 붙이고 두 이음의 짧은 그루터기는 뗐다. 지그재그 53.8도(`east`)와 25.1도(`west-out`)가 5도 아래가 되어 허용 목록에서 빠졌다. 정지선 8곳이 모두 `kerbM`을 갖는다. 차로 검사에서 여섯 직진 차로의 최소 간격은 0.86 m(c034 s 0, s 470)다.
- 보수: `island()`의 간격을 부호 있는 값으로 바꿔 겹침(-0.7 m 아래)이 멈추게 했고, c016 왼쪽 면을 항공사진의 띠 가장자리로 고쳐 말뚝 띠 폭이 0.8~1.1 m가 되었다. c055 왼쪽 면은 s 73부터 c016 오른쪽 면을 따르고, 트렌치 옹벽 자리는 바깥 길을 `kerb`로 두어 옹벽을 한 번만 그린다. c017 중앙 열림 빗금이 그려지고 c075 양쪽 노란 가장자리선(s 40~118)이 생겼다. 8시간 모의 운행 수치는 그대로다.
- 나무: 손으로·사진으로 심은 나무(금오13길 9그루 등 여덟 무리)는 자리와 크기가 그대로다. 프로그램이 흩뿌리는 나무는 39,719그루에서 39,833그루가 되었고, 그 가운데 16,642그루가 대개 1~3 m 옆으로 옮겨 갔다(앞선 고속도로·IC 단계는 2백여 그루). 아파트 화단의 관목·방풍수 단계(`landscape.py`의 `garden.permutation(len(sample))`)는 후보 칸이 한 칸만 달라도 뽑는 순서 전체를 새로 섞는데, 청운로 가로수 줄이 화단 곁에서 옮겨 간 것이 그 한 칸이 되었다. 차도 안에 선 나무는 합치기 전후 모두 같은 4그루(170417855, 이전부터)이고 새로 생긴 것은 없다. 나무 단계를 고치는 일은 V02·V03와 함께 나중에 한다.
- 검사: 장면은 바이트까지 되풀이되고 빌드, pytest 110개, sim 94개, 브라우저 검사와 8시간 교통 검사(통과 146,097회, 순간 최대 457대, 최장 정지 62.45초, 급제동 0, 완료 59,402)를 통과했다. 양산역로 교차 중심이 5.3 m 북쪽으로 옮겨 `turn-w`와 `turn-n`이 길어졌고 교통 수치가 양산대로 단계와 조금 다르다. 모형 그림은 [분리대와 난간](verification/m4l-cw-median-obl.webp), [화단 분리대](verification/m4l-cw-via-top.webp), [Y](verification/m4l-cw-y-top.webp), [c034 화단](verification/m4l-cw-c034-median.webp), [고가 쪽](verification/m4l-cw-portal-obl.webp), [양산역로 앞](verification/m4l-cw-jn-top.webp)이다. 넘긴 항목은 [청운로 동쪽 실측에서 넘긴 항목](street-review.md#청운로-동쪽-실측에서-넘긴-항목)에 있다.
- 남은 일: 트렌치를 실제 깊이(약 5 m)로 깎는 일(옹벽과 지형 다시), 화단의 나무, 트렌치 속 철망 판과 가운데 가로등 기둥, 충격 흡수 장치, 이음 머리카락 틈, 자전거 그림과 노면 글자, 옆길 상수, 1시간 교통 기준 다시 재기. 다음은 메기로·신주로, 신주로 주변 네 차로 길, 골목, 삽량로 동쪽 순서다.

### M4 · 차로 실측 6차: 메기로·신주로

- 메기로 c008e(468198769, 461217748)와 c007(461217749, 468964982), 신주로 c010(668874503, 668874502), 이음 길 c064·c044n·c044s·c056(659444611·659444613·659444614·659444615) 열 개를 2026년 카카오 항공사진과 로드뷰로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 생성된 도로는 모두 93개다. 앞선 도로는 바이트까지 같다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.
- 점선은 c008e [3.4, 8.3], c007 [3.3, 8.1], c010 [3.2, 7.9]다. 실측 가로등은 68개이고 열린 구간에 서는 것은 없다. c008e s 487~603의 오른쪽 주행선 구멍(116 m)은 분리대 줄 여섯 개로 메웠다. 생성기에 방향별 주행선 `drive=(오른쪽, 왼쪽)`과 구멍 한계 100 m가 들어왔다.
- 코드: 경계 끝 판정(`outer_streets.leaving_roads`), 범어로 접속(`station.align_approach`, 한계 3.0 m), 정지선이 칠한 가장자리까지 거리 `halfM`를 돌려주는 사슬(`road_survey.stop_line` → `mobility.zone` → `crossing.ts`, `crosswalk.ts`), c056 자르기(메기로 축 끝 s 90)와 높이 점, 신주로 보도(`sinjuWalk`)를 실측 연석 옆으로 옮겼다. 역 북쪽 광장 연석은 -16.6에서 -15.05로 옮겨 실측 연석에 맞췄다.
- 모의 차로: 긴 차로(100 m 이상)는 `lanes.soften`으로 다듬고(메기로 0.008, 신주로 0.004 rad/m), 고속도로 이음 꺾임도 줄였다(최대 꺾임 0.182 → 0.044 rad/m 등). 문이 움직였다(`sinju-se` 434.302 → 431.322, `station-square-megi-n` 1124.418 → 1125.517). 4484 승강장은 way s 302.12에서 299.0으로 옮겼다. 8시간 모의 운행은 통과 146,572회, 순간 최대 456대, 최장 정지 63.2초, 급제동 0, 완료 59,396이다.
- 보수: 신주로 가로등은 가로수 틀 곁 이동을 옛 그대로 지키고, 정류장 승강장 뒤 보도와 점자 블록을 되살렸다. 신호 마스트 아래등은 팔 끝에 매달린다. c008e 왼쪽 주행선은 s 0~30을 `pin`으로 바깥 차로 가운데에 박았고 부호 있는 시험이 가장자리선 밖 주행선을 거절한다.
- 신주로 열린 어귀: 실측으로 열린 곳에서 사라진 보도를 2026년 1월 로드뷰와 항공사진으로 하나씩 보았다. 옆길(왼쪽 87~110 중간, 641~663, 820~840, 오른쪽 440.5~454.6, 545.1~554.7)은 열어 두고, 보도가 이어지는 곳(양쪽 670~679, 왼쪽 87~90.5·108.5~110·812.5~820, 오른쪽 762.7~785.5)은 `sinjuWalk()`의 `lowered` 목록으로 되살렸다(보도 조각 817개에서 842개, 가게 63개 그대로, 점자 블록 16곳). 가로등은 오른쪽 s 784.3만 되살렸고(42개) 오른쪽 818.3과 c007 차로 안의 왼쪽 847.4는 뺐다. 격자 틀과 가게 간격 시험의 바닥은 4.5에서 4.1 m로 낮췄다(실측 4.157 m).
- 나무: 손으로·사진으로 심은 나무(종류 3~10) 101그루 가운데 신주로 가로수(종류 7) 30그루가 실측 축을 따라 최대 1.42 m 옮겨 가 바이트가 같지 않다(사용자가 승인했다. 2026년 1월 로드뷰로 18그루를 재니 새 위치의 평균 오차가 0.52 m, 옛 위치가 1.14 m이고, 옛 위치에 두면 가게 쪽 4그루가 실측 차도 안에 선다. 나무 검사는 신주로 선택지로 통과한다). 차도 안에 선 나무는 전후 같은 4그루, 전체 나무는 39,833그루에서 39,568그루가 되었고 프로그램이 흩뿌린 옛 나무 17,377그루(종류 0 14,833, 종류 1 1,173, 종류 2 1,341)가 옮겨 갔다. 나무 단계를 고치는 일은 나중에 한다.
- 모형 그림은 [분리대 빗금 상자](verification/m4l-mg-c8-box.webp) 등 `docs/verification/m4l-mg-*.webp`다.
- 검사: 차로 생성기와 장면은 바이트까지 되풀이되고, 빌드, pytest 119개, sim 96개, 브라우저 검사, 나무 검사(신주로 선택지)와 8시간 교통 검사(통과 146,572회, 순간 최대 456대, 최장 정지 63.2초, 급제동 0, 완료 59,396)를 통과했다.
- c064 학교 쪽 보도: 사용자가 보낸 2026년 1월 로드뷰대로 c064 오른쪽(범어고 쪽)을 s 29.9부터 `walk`로 바꿔 연석 밖 보도를 그렸다. 항공사진을 1 m에 32 px로 키워 보니 s 78~139에는 차로 선 밖에 노란 빗금 완충이 1.8~2.5 m 있고 연석은 그 바깥이었다. 그 구간 연석을 빗금 바깥 경계로 옮기고 사이를 `hatch`로 칠했다. c064 축은 그 구간에서 약 1.2 m 옮겨지고 길이가 239.2 m에서 238.2 m가 되었다(가로등과 횡단보도 자리는 6 cm 안). c064는 교통 경로에 없다. 손으로 심은 나무는 바이트까지 같고 차도 안 나무도 4그루 그대로다. 모형 그림은 [눈높이](verification/m4l-mg-c064-buffer.webp)와 [위에서](verification/m4l-mg-c064-top.webp)다. 검사: 차로 생성기와 장면은 바이트까지 되풀이되고, 빌드, pytest 119개, sim 96개, 브라우저 검사 39개, 나무 검사와 8시간 교통 검사를 통과했다(교통 수치는 앞 단계와 같다).
- 남은 일: c008e 시작 25 m의 오른쪽 모의 차로 쏠림(왼쪽 주행선은 `pin`으로 박음), 신주로 오른쪽 s 787~810의 학교 앞 보도(c064 s 0~30 뒤, 모형에 없음), 오른쪽 309~337(보도 11조각과 점자 블록 하나)과 479.5 한 조각의 사진 확인, 오른쪽 778~785.5 보도와 가로등이 실제 c064 차로에 걸리는지, 왼쪽 312~335·442~480·563~573 열린 어귀 확인, 신주로 가로수의 연석 기준 배치와 실제 줄기 위치(가로수 작업), c008e s 1001~1040 분리대 자리의 노란 줄 한 쌍, 키가 없는 칠과 신호, 신주로 가로등 보충, c010 학교 앞 차로 수 확인(로드뷰 없음), 4437 승강 포장, `sinju-road.json` 건널목 위치, 횡단보도 위치 어긋남(4.9 m 대 약 6 m). c064 빗금 완충의 주황 말뚝(키 없음). 다음은 신주로 주변 네 차로 길, 골목, 삽량로 동쪽 순서다.

### M4 · 차로 실측 7차: 네 차로 길

- 범어로 c019(672601505), 양산역2길 c076(229418546), 금오15길 c038(255562453), 남양산길 c026(469363025, 469363027), 양주동 뒷길 c027(229418540, 471714701) 다섯 길을 2026년 카카오 항공사진과 로드뷰로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 생성된 도로는 모두 100개다(93 → 100). 앞선 도로는 바이트까지 같다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.
- 점선은 c019 [3.3, 8.0], c076 [3.0, 7.8], c038 [3.3, 8.0], c026 [3.0, 8.3]이다. 가로등은 c019 32개(옛 31개와 읽은 하나), c038 22개, c026 6개이고 기둥을 읽은 것은 c019 s 193.3과 293.4뿐이며 나머지는 옛 반복 배치의 s를 지킨 추정이다(가로 자리는 읽은 연석에서 0.75 m 바깥). 옛 보도와 가로등은 옮겼고 어귀 안과 정류장 틈 가장자리의 보도 조각만 빠졌다(첫 빌드의 그려진 보도 c019 왼쪽 583.1 → 539.2 m, 오른쪽 575.4 → 544.9 m, c038 367.8 → 324.5 m와 347.9 → 297.4 m. 마무리 수리에서 항공사진 띠와 로드뷰로 모퉁이만 되살리고 어귀 안 아스팔트와 횡단보도 위의 범위는 거두어 c019 548.8과 558.5 m, c038 342.3과 323.3 m가 되었다. 줄무늬·정지선 끝 셋을 연석까지 줄였다. 양주로 471832255는 c027 나팔 폭 때문에 잃었던 연석, 보도, 가로등을 진짜 어귀 x 약 216.5~231.5 밖에서 되살렸다). 승인 필요 목록은 [검토 문서](street-review.md#네-차로-길-실측에서-넘긴-항목)에 있다.
- 범어로 연석면은 읽은 값에서 0.2 m 안쪽으로 옮겼고(만든 폭 − 읽은 폭 0.007~0.028 m) 폭 핀은 13.07, 최소 10.65, 최대 22.29다. 칠: 양산역2길 가운데선 s 85~141, 남양산길 가운데선 셋, 범어로 서쪽 접근부 s 0~13(말뚝 분리대 양옆 노란 줄)을 로드뷰로 되살렸다. 삽량로 상자 정지선 둘(오른쪽 s 10.8, 왼쪽 s 75.2)을 더했다.
- 코드: `beomeo_flow.py`의 마지막 77~27 m 1.86 m 스윙(메기로로 꺾기 전 역 광장 `beomeo_flow.station`)을 없앴다. `station.align_approach`가 점을 지울 때 폭 항목도 지우고 길이가 어긋나면 길 이름을 담아 멈춘다. 새 `gateMarks.ts`가 신호 문의 손 정지선·줄무늬·기둥 자리를 정한다: 측정한 횡단보도 위의 손 정지선은 그리지 않고, 정지선 행이 없는 실측 길의 기둥은 실측 오른쪽 연석에서 0.65 m 뒤에 서며, 줄무늬는 정지선 위나 앞의 측정한 횡단보도가 있을 때만 거둔다. `roadDeck.ts`의 `pavedStreets`에 672601505와 255562453이 있고 시험이 지킨다. 생성기의 주행선 이어 가기 `carry`는 행이 길 밖이면 체인 이름을 담아 멈춘다.
- 모의 차로: 문 `beomeo-sap-beomeo-se` 25.573 → 11.36, `beomeo-sap-beomeo-nw` 637.25 → 630.499, `beomeo-beomeo-se` 398.088 → 393.606, `beomeo-beomeo-nw` 269.511 → 259.546, `station-square-beomeo-se` 710.046 → 707.58(`kerbM` 4.14, `halfM` 6.2)로 실측 정지선에 붙었다. 정류장 4431 2.348, 4704 1.844, 5169 2.442는 모두 2.9 m 아래다. `sap-in`·`sap-out` 점 아홉 개씩이 높이로 0.01 m 올랐다. c026과 c076에는 모의 차로가 없다.
- 나무: 종류 3~10 101그루는 바이트가 같고 차도 안 나무는 전후 4그루다. 프로그램이 흩뿌린 나무는 39,568그루에서 39,468그루가 되었다(옮겨진 것은 종류 0 14,724, 종류 1 1,005, 종류 2 1,013). 계곡 나무 파일은 같다. 땅 면은 c076 자신의 연석 표본으로 다시 풀려 c076에서 약 60 m 안의 757칸이 최대 0.08 m, 9 m 안의 도시 길 높이가 최대 0.05 m 움직이고, 바깥 길은 그 땅을 따라 숫자 셋이 0.01~0.03 m 달라진다(c076의 노면에 다시 맞춘 것이 아니다). 계곡 파일은 같고 손으로 놓은 나무는 움직이지 않았다. 주 대화가 받아들였다.
- 양주동 뒷길 c027: 사용자가 2026-12-17에 종류 4 나무 한 그루((270.1, −594.4))의 지면 높이 1 cm 재맞춤(−1.53 → −1.52)을 허용해 만들었다. 종류 3~10은 이 한 그루의 y만 다르고 길 안 나무는 4그루 그대로다. `test_yangju_school_frontage`의 471714701 줄을 (2, 6.2)에서 (2, 7.04)로 고쳤다. s 290~310의 솟은 붉은 턱을 붉은 칠과 노란 호로 그렸다(높이는 올리지 않았다). 금오13길 c029, 범구로 c025, 양산역로 c023, c053, 범구6길 c083은 사용자의 나무 규칙으로 만들지 않았다.
- 검사: 장면은 두 번 돌려 파일 171개의 md5가 같고 커밋된 장면과 같다. 빌드, pytest 119개, sim 101개, 브라우저 검사 39개(와 도로·시설)를 통과했다. 8시간 교통 검사(시드 42)는 통과 145,736회, 순간 최대 458대, 최장 정지 64초, 완료 59,278, 급제동 0이다. 병합의 `pastStop` 고침(아래)을 얹은 상태이고, 고침만 얹은 dev는 dev와 같은 146,572 / 456 / 63.2 / 59,396 / 0이다.
- 모의 고침(`src/sim/traffic.ts`, 별도 커밋): 4.6 m/s²로는 합류·신호 막대 앞에서 더 설 수 없게 된 차는 뒤늦게 바뀐 `boxed`·`clearing` 판정을 무시한다(`pastStop`). 빨강과 `blocked`는 그대로 세운다. 신호 없는 합류 문 `into-s-south2`에서 앞차가 3.6 m/s 밑으로 느려지는 순간 0.74 m 앞의 차가 한 걸음에 서던 49.7 m/s² 급제동의 원인이다. 변경 전 가지도 시드 1에서 같은 급제동이 났다.
- 모형 그림은 [범어로 c020 상자](verification/m4l-fl-c019-box.webp) 등 `docs/verification/m4l-fl-*.webp`다.
- 남은 일: c027 열린 항목(붉은 턱 높이, 노란 가장자리선, 말뚝 분리대), 어귀 안 보도 조각과 칠하지 않은 가운데선 승인, 현장 확인 열린 항목(말뚝 분리대, 남양산길 자갈 횡단보도와 휘어진 팔 가로등, 범어로 s 560~570 보도 폭, 금오15길 점선 안내선), 자전거 그림·타원·글자·점선 안내선·파란 버스 차로 칠·붉은 띠는 키가 없어 그리지 않았다.

### M4 · 차로 실측 8차: 골목 1차

- 남양산 골목 c012·c031·c058·c074·c053, 범어2길 c062, 신주1길 c084, 신주로 옆길 c067, 양산대로 옆과 강변·역 쪽 짧은 길 열한 개(c125·c136·c145·c127·c079·c072·c068·c089·c134·c121·c128), 금오14길 c086·c119, 모두 스물한 길을 2026년 카카오 항공사진과 로드뷰로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 생성된 도로는 100개에서 122개가 되었고 앞선 도로는 바이트까지 같다. 방법과 오차는 [자료 설명](../data/README.md#실측-차로)에 있다.
- 사용자 허락(2026-12-18): 로드뷰와 항공사진이 실제에 없다고 보여 주는 칠과 보도(선 없는 골목의 가운데선, 사거리·어귀 안의 가운데선, 실제 어귀 아스팔트 위의 보도와 연석)는 지운다. 지운 자리는 길, s 범위, 이유, 사진 이름과 함께 [검토 문서](street-review.md)에 적었다. 사진이 가리지 못하는 곳은 옛 요소를 남겼다. 가로등, 어귀 밖 부모 길의 보도, 주차칸, 횡단보도는 하나도 잃지 않았다(가로등 일반 1525, 실측 676, 빠진 것 1개는 앞과 같다).
- 지운 가운데선: c062 전체, c084 s 0~4·104~124, c067 s 0~36·50~60·184~210, c086 s 0~120, c119 s 0~50, c134 s 0~32.8 등이다(c089는 옛 모형도 가운데선이 없었고 흰 가장자리선은 s 0~4.7과 오른쪽 s 114.7~116.3(663708117의 아스팔트 밑)만 칠이 없다: 검증 3에서 사진이 보이는 줄을 길 끝 s 116.3까지 이었고 검증 4에서 오른쪽을 s 114.7에서 끝냈다). 부모 길이 실제로 열린 곳은 229418549 오른쪽 s 73.9~77.7(보도 3.8 m)과 c080 229418558 오른쪽 s 2.4~7.3(보도 4.8 m), 신주로 c010와 c019 몇 군데이다. 양산대로(473814347)와 금오16길(914949136)의 표지는 옛 상태로 되닫아 같다. 옛 모형은 이 길들에 연석을 그리지 않았으므로(`drive` 키 없음) 새 연석·보도는 모두 더한 것이다. 지운 현관 앞 포장(c086 53.6 m², c119 1.4 m², c079 2.1 m²)과 근거는 검토 문서 맨 아래에 있다. 땅 높이는 최대 +3.22/−1.26 m, 0.2 m 넘는 칸 1,468개(50무리)가 바뀌었다. 가장 큰 +3.22 m(265칸, (865, 135))는 c072 오른쪽 주차 칸을 아스팔트 높이로 맞추려 길을 넓힌 성토 둑이고, 나머지는 길을 넓히거나 좁힌 곁의 비탈 절단과 c012 곁 공장 터 평지의 높이 재조정이다. 무리별 원인과 전후 그림 확인은 검토 문서 맨 아래 검증 2 절에 있고 주 대화가 그 조건으로 받아들였다. `tests/facility.mjs` 카메라 여섯을 옮겼다.
- 검증 4(e419844 재검사 뒤): c072 칸 앞 흰 줄을 축과 나란한 한 줄에서 칸 앞의 비스듬한 두 줄로 바꾸고(s 98.3~131.9와 s 143.3~174.8; 전기차 칸 s 132~143.5와 s 91~98의 안전지대 줄무늬는 그리지 않았다) 오른쪽 면을 s 146~166에서 칸 뒤까지 1.3~2.5 m 내보냈다(장면에서는 s 146에서 +1.0 m, s 158~160에서 최대 +2.0 m, s 166에서 +1.5 m; s 97~142는 그대로, 칸 뒤 읽기 ±0.5~1.1 m). 이 때문에 c072 서쪽 성토 둑이 +2.50 m에서 +3.22 m로 올랐다(1 m 넘는 칸 129개에서 157개; 나무 메쉬를 숨긴 그림에서 절벽·구멍 없음). c089 오른쪽 줄은 663708117의 서쪽 가장자리선(s 114.7)에서 끝낸다. 건물 ec6bb86e(Overture)의 서쪽 벽이 옛보다 실제 지붕 벽에서 최대 약 2.5 m 더 먼 것은 건물 윤곽이 실제 지붕보다 약 3.3~4.0 m 서쪽, 약 7.5~7.7 m 북쪽에 있는 탓이며 윤곽은 이후 건물 작업에서 고친다. 빠진 A4 항목(c012 s 500~640 노란 실선을 흰 점선으로 바꿈)과 문서의 센 기준(평면이 달라진 도로 22개, y만 다른 도로 id 115개·기록 116개)을 바로잡았다. 세부는 [검토 문서](street-review.md)의 맨 아래 절에 있다.
- 보류한 두 길(사용자 결정이 필요하다): c073은 종류 3 나무 한 그루((79.8, 736.0), 크기 5.45)의 지면 높이가 -0.55에서 -0.56 m로 1 cm 움직여 나무 규칙(A3)에 걸렸다. c090은 바깥 길 경로 96(서비스 길 666003235의 이음)의 시작 높이가 11.90에서 11.82로 0.08 m 움직여(한계 0.03) 판정 2에 걸렸다. 설정 초안은 저장소 밖에 있다. c060(A2)은 처음부터 제외했고 c083과 범구 블록은 다음 골목 작업으로 넘겼다.
- 나무: 종류 3~10 101그루는 하나하나 같고 차도 안 나무는 4그루 그대로다. 계곡 나무 파일 둘도 같다. 프로그램이 흩뿌린 나무는 종류 0 29585 → 29510, 종류 1 6487 → 6510, 종류 2 3292 → 3280으로 다시 뽑혔다(검증 4 뒤 최종 값; 합계 39,465 → 39,401). 시험은 `test_valley.py`의 경계 횡단 수 31을 33으로 고친 두 줄(두 곳의 단언)과 그 주석뿐이다(c128과 c086, 결정 A8, 계곡 파일과 나무 수는 같다).
- 코드: 바깥 길은 5곳이 달라졌고(0870333f, 7bf4fca5, 7e007617 시작 높이 0.01 m, 41b22243 차로 수 -2 → -1(결정 A9), b05d5a8d 폭 5가 5.0으로 표기만) 모의 차로(mobility)는 땅 높이만 0.01 m 안에서 움직였다. `pipeline/profiles.py`에 손 규칙 셋(양산대로 473814347 s 494.9~498.9 닫음 유지, 금오16길 914949136 s 39.4~43.3·51.1~55.0 닫음 유지, 229418549 s 73.9~77.7 열기)이 들어갔고 생성기는 선이 잘리면 경고를 찍는다. 흰 가장자리선 `w!`는 c072·c089·c136이, `smooth` 항목은 c072·c068·c089·c136이 쓴다.
- 모형 그림은 `docs/verification/m4l-al-*.webp`다. 넘긴 항목은 [골목 실측에서 넘긴 항목](street-review.md#골목-실측b1에서-넘긴-항목)과 이어지는 B2~B5·수리 절에 있다.
- 검사: 장면은 두 번 돌려 파일 171개의 md5가 같다. 빌드, pytest 123개(손 규칙 고정 시험 넷 포함), sim 101개, 브라우저 검사, 나무 검사, 차로 검사를 통과했다.
- 남은 일: 보류한 c073·c090, 골목 2차(B6~B10b와 c083, 범구 블록), 삽량로 동쪽. 작은 열린 항목(c012 왼쪽 주차 띠 연석 0.4 m, c062 왼쪽 가장자리 ±0.4 m, c084 폭 6.9 대 6.4 m, c067 왼쪽 타일 띠 구분, 닳은 점선 노란선을 실선으로 그림, 화살표와 "30" 글자 없음)은 검토 문서에 있다.

### M4 · 차로 실측 9차: 골목 2차 앞부분

- 범구6길 c083(916892472)·c070(229543627), 금오대교 곁 연결로 c045(229543611)·c037(707963317), 곡리4길 c090(469929062)를 2026년 카카오 항공사진과 로드뷰로 실측해 [실측 차로](../data/overrides/road-lanes.json)에 더했다. 생성된 도로는 122개에서 127개가 되었고 앞선 도로는 바이트까지 같다. 교통 알고리즘, 방향 표지, 다방지하차도 서쪽 입구가 들어온 `dev`(c867e73) 위에서 한 커밋으로 합쳤다.
- 사용자 허락(2026-12-18)에 따라 사진으로 실제에 없다고 확인한 칠만 지웠다. c090은 일반 노란 가운데선만 지웠고 왼쪽 연석 74.0 m를 새로 그렸다. 지운 자리와 사진 이름은 [검토 문서](street-review.md#골목-실측b8에서-넘긴-항목)에 있다. 가로등 1,525개, 주차 칸, 횡단보도, 신호 문은 잃은 것이 없다.
- 땅 높이(c867e73 기준): 0.2 m 넘게 바뀐 칸 1,112개, 13무리, 최대 +5.21 m(c045 옆 옹벽 비탈). 다방지하차도 입구 땅(x 790~935, z −410~−280)은 바뀌지 않았다. 건물 바닥 둘(−0.36, −0.31 m)이 움직였고 눈높이와 위에서 찍은 전후 그림에서 새 절벽이나 구멍은 없었다. `tests/facility.mjs` 카메라 넷을 같은 눈높이로 옮겼다.
- 코드: `pipeline/profiles.py`의 `FLUSH_JOINS`(c037·c045가 이웃 길과 같은 높이로 만나는 자리의 부모 연석을 연다), `src/world/streetkit.ts`의 어귀 곁 가로등 규칙, 시험 `tests/test_profile_hand_rules.py`와 `tests/mouth-lamps.mjs`.
- 나무: 종류 3~10 101그루는 `dev`와 하나하나 같고 차도 안 나무 4그루, 계곡 파일 둘은 바이트까지 같다. 만들어 내는 나무는 합계 39,387에서 39,552로 다시 섞였다(종류 0이 29,488에서 29,616, 종류 1이 6,526에서 6,583, 종류 2가 3,272에서 3,252; 기준은 c867e73의 `trees.bin.gz`). `mobility.json`은 땅 높이 0.01 m 열두 점만 바뀌었고 8시간 교통 검사는 `dev`와 같다.
- 검사: 장면 두 번 같은 md5, 빌드, pytest 179개, sim, prettier, ruff, 브라우저 42개 통과.
- 남은 일: 골목 2차의 남은 묶음(B6, B7, B9, B10b), 삽량로 동쪽, 보류한 c073(종류 3 나무 한 그루의 지면 높이 1 cm, 사용자의 답을 기다린다).

### M4 · 드론 마우스 끌기 방향

- 사용자가 드론 비행에서 마우스로 끌 때 방향이 반대라고 했다. 이제 드론에서 마우스로 끌면 끄는 쪽으로 시선이 돈다(오른쪽으로 끌면 오른쪽, 위로 끌면 위를 본다. 방향키와 같다). 손가락 드래그와 산책은 예전처럼 풍경을 잡고 끈다. 관람 안내의 회전 좌우 반전은 드론에서도 좌우를 뒤집는다. `tests/mouse.mjs`가 드론과 산책의 두 방향을 확인한다.

### M4 · 방향 표지 대조

- 사용자가 강변로 북행의 초록 안내판 '양산천 ↑'이 실제로 없다고 짚었다. 2026년 1월 카카오 로드뷰로 그 자리를 앞뒤에서 보니 가로등과 제한 속도·단속 표지뿐이라 지웠다(fbf23a2).
- 같은 시기에 사진 없이 만든 나머지 아홉 곳도 같은 진행 방향으로 판 앞 250 m부터 뒤 100 m까지 로드뷰와 대조하고 반박 검사로 다시 확인했다. 사용자 허락("없는 안내판은 확인되면 바로 지워줘")에 따라 두 검사가 모두 '없음'인 강변로 남행 '양산타워 ↑', 청운로 다리 동행 '양산시청 ↑', 남양산IC 고리 램프 '양산 · 물금 ↑'을 지웠다. 남은 방향 표지는 여섯 곳이다.
- 남은 여섯 곳(고속도로 동·서행, 양산대로 남·북행, 청운로 서행, 삽량로 동행)은 실제 판이 그 자리나 18~340 m 떨어진 곳에 있지만 글자, 화살표, 판 모양이 다르다. 판정과 사진 이름은 [검수 목록 T03](street-review.md#t03-방향-표지)에 있다.
- 코드: `streetkit.ts`의 안내판 목록에서 세 줄을 지우고, 더 쓰이지 않는 강변·요금소·램프용 기둥 간격과 연석 대상 목록의 `exit-w`를 지웠다.
- 검사: 빌드, pytest 123개, sim 101개, 브라우저 검사 39개 중 38개를 통과했다. `journey`는 지우기 전 커밋(fbf23a2)에서도 같은 값으로 실패했다(지도로 돌아온 시점이 저장한 시점과 약 8 m 어긋남). 같은 커밋이 한 시간 전에는 통과해 시각에 따라 달라지는 기존 문제로 보고 따로 본다.

### M4 · 교통 알고리즘 개선

- 사용자가 교통 알고리즘을 개선해 달라고 했다. `traffic/algorithm` 가지의 작업을 `dev`에 한 커밋으로 합쳤다. 설계서의 단계는 T1a(측정 도구), T1b(진입 대기열과 진입 간격), T4a(현시 종류), T4b(감응 신호), T4r(한 현시 묶기), T2(운전자 모형), T3a(차체 겹침 구간 계산), T3(지퍼 합류), T2c(곡선 앞 감속)이고, T2c는 1~5차까지 다섯 차례 고친 뒤 R5 수리를 한 번 더 했다. 합치기 전에 골목 1차 실측이 들어간 `dev`를 가지에 합쳐 같은 자료 위에서 다시 쟀다.
- 보는 사람에게 달라진 점. 신호는 정해진 길이 대신 차가 오는 만큼 늘고 줄어드는 감응식이다. 서로 길이 겹치지 않는 움직임을 한 현시에 묶은 곳은 은행 진입 교차로(`into-bank`)의 `rivera`와 `geumo-n` 하나뿐이다(주기 67초 → 43초). `city-hall`과 `cheongun`은 시도했으나 그대로 두었다([모의 문서](05-mobility.md)). 차마다 운전자 모형(가속과 간격 습관이 조금씩 다른 IIDM)을 갖고 있어 앞차를 따라가는 모습이 부드럽다. 합류 구간에서는 차가 번갈아 한 대씩 끼어드는 지퍼 합류를 하고, 합류 막대(gate)는 먼저 온 차를 먼저 보낸다. 굽은 길 앞에서는 미리 속도를 줄인다. 진입 간격은 `sap-in` 9.7 → 14.3초, `beomeo-se` 15.5 → 23.8초로 늘었다. 기존 모델이 실제로 들여보내던 양에 맞춘 값이고, 원래 값에서는 하류 신호의 대기열이 계속 늘어난다.
- 가지 안에서 드러났다가 합치기 전에 고친 것. 가지의 중간 단계는 범어로 `beomeo-se`의 빨간불 진입에서 한 틱에 4.4 m/s² 넘게 줄이는 차가 8시간 시드 18에서 671대 중 148대였고, 차로 이음 `toll-in`과 `seoksan-n`에서 한 걸음에 급제동하는 차가 있었다. R5 수리가 이를 646대 중 0대로, `toll-in` 0~20 m 칸의 최저 제동 틱을 50/53 → 0/1(시드 18/19, 기준 1/1)로, `seoksan-n`을 14/5 → 없음으로 고쳤다. `toll-in`의 결함은 기준(1/1)에는 없다가 가지 안에서 생겼다. `beomeo-se`는 기준(275/319)에도 이미 같은 수준(수리 전 289/282)이어서 이 가지의 어느 단계에서 생겼는지는 가리지 못했고, 수리 뒤 51/25다. `dev`의 모의는 측정 도구가 없어 이 지점을 재지 못했으므로 이 수리가 `dev`보다 나아진 것인지는 말하지 않는다.
- 숫자의 기준. 아래 숫자는 `dev`의 옛 모의와 견준 것이 아니다. 기준(base)은 "곡선 앞 감속(T2c) 전 단계의 같은 가지 모의"다. 감응 신호, 운전자 모형, 지퍼 합류를 이미 포함하고 같은 자료와 같은 시드로 쟀다(`traffic.ts`와 `merges.ts`는 T3의 마지막 커밋 것, `curves.ts`는 뺀 상태). `dev`의 옛 모의는 측정 도구가 없어 같은 방법으로 잴 수 없었다. 그래서 아래는 T2c와 그 수리의 효과이고 작업 전체를 `dev`와 견준 값이 아니다.
- 기준과 견준 숫자(수리 뒤 가지, 1시간 시드 3개, 8시간 포화 시드 19개, 24시간 포화 시드 6개). 가로 가속도 99분위수 2.36~2.42 → 2.04~2.06 m/s²(13~15 % 감소). D1(굽은 구간에서 제한 속도보다 0.3 m/s 넘게 가속한 틱)은 기준 191,764틱 중 36,420에서 수리 뒤 244,438틱 중 0이 됐다. 호 구간 시험(반지름 20 m, 90도 호를 홀로 지나는 운전자 60명이 가로 가속 한계의 1.1배 + 0.2를 넘는지)은 60명 모두 넘던 것(한계의 3.2~4.7배)이 0명(1.14~1.18배)이 됐다. 가속도 변화율(jerk) 10 m/s³ 넘는 사건은 0.86배(1시간 시드 42에서 6,204 대 7,195)이고 jerk 99분위수는 1.93 → 2.17(한계 2.3)이다. 합류 최장 대기는 8시간 포화에서 최대 29.4초 → 22.0초, 24시간에서 23.2초 이하(한계 30초). 안전 점검 19가지(빨간불 진입, 잃은 차, 급제동, 막힘, 합류 위반·역전 등)는 모든 실행에서 0이고, 별도로 센 접촉 수도 0이며, 최대 감속은 4.6 m/s²다. 순간 최대 차량 수는 28번의 실행에서 461~490대(한계 512 미만)이고 완료한 통행 수는 기준의 99.8~100.3 %다. CPU는 시뮬레이션 1시간에 12.1초(기준 10.9초, 쌍 비교 중앙값 1.11배, 예산 22초)다.
- 값을 치른 곳. 서남쪽 합류 `into-sw`는 기준보다 정지 횟수가 1.49배, 정지 시간이 1.51배다(시드 7개: 774/519, 3,206/2,125). 19개 시드로 보면 2,060/1,469 = 1.40배, 8,005/5,778 = 1.39배다. 원인은 합류 차로 마지막 150 m에서 굽은 길 앞 감속과 지퍼 합류가 겹치는 모의 쪽 규칙이다. 그 구간의 런을 뺀 가정을 두 가지로 재면 19개 시드에서 정지 횟수 1.04~1.07배, 정지 시간 1.01~1.02배로 내려가므로 자료 탓이 아니다. 대신 이 합류의 합류 차로(`join-w`)에서 가로 가속도 3 m/s²를 넘는 틱의 비율이 9.7 %에서 2.1 %로 줄었고 최장 대기는 16.3초다.
- 솔직히 적는다. 계획서의 판정선 셋이 미리 정한 시드 7개(또는 6개)로는 글자 그대로 통과하지 못했다. `into-s` 정지 1.150배(한계 1.15)와 정지 시간 1.226배, `into-sw`의 마지막 150 m 런을 뺀 가정에서 정지 시간 1.056~1.060배(한계 1.05), 합류 `join-n`의 느린 속도 하위 10 % 중앙값(1.625, 필요 1.845)이다. 더 큰 시드 묶음에서는 `into-s`가 1.026 / 1.019, `join-n`이 24개 시드 중앙값 1.54(기준 1.77에서 0.5를 뺀 1.27 이상)로 통과한다. `into-sw`의 가정은 런을 가르는 기준에 따라 19개 시드에서 1.042 / 1.017(통과) 또는 1.069 / 1.009(정지 횟수가 1.05 초과)여서 분명한 통과도 실패도 아니다. 이 선들을 큰 묶음으로 판정한 것은 주 대화의 결정이고, 문턱값은 바꾸지 않았다.
- `dev`의 `pastStop`(b9126f3)은 가져오지 않았다. 이 가지의 상자 대기, 황색 진행 취소, 합류 허가는 4.6 m/s²로 설 수 있는 동안에만 판정을 바꿔서 한 걸음 급정지가 생길 수 없다(`tests/paststop.test.ts`가 고정한다). 교통 재작성이 `pastStop`을 대신한다. 위쪽의 `pastStop` 기록은 그날의 이력이라 그대로 둔다.
- 합치기 검사: 골목 1차가 들어온 `dev`를 합쳐 장면을 다시 만들었다. 이 가지의 파이프라인이 만드는 파일 여섯 개(모의 차로, 매니페스트, 가장자리 길, 계곡 나무 둘, 바깥 길)만 `dev`와 다르다. 종류 3~10 나무 101그루는 하나하나 같다. `valley.bin.gz`는 칸이 같고 사용자가 2026-12-17에 승인한 13그루만 더해졌다. `valley-low.bin.gz`는 17,008그루에서 한 그루씩 걸러 만든 파일이라 13그루가 끼면 8,504개 중 6,675개가 바뀐다(결정 D2가 허용한 뒤따르는 재섞임). 새 자료로 모의가 달라지는지 쟀더니 1시간 시드 3개와 8시간 포화 시드 7개의 모든 값이 합치기 전과 같았다(CPU 시간만 다름). 그래서 판정선 재측정은 하지 않았다. 빌드, 장면 시험 161개, sim 시험, 8시간 교통 검사를 통과했다. 브라우저 검사는 `journey`가 매번, `picking`이 간헐적으로 실패하는데 `dev`(e829c90)에서도 같은 값으로 같게 실패하는 기존 문제다(43272ea의 항목과 같다).
- 남은 일(세부는 [인수인계](handoff.md)): 신주로 상자 막힘, 출구 분기점 앞 NEXT 제동, 고속도로 속도의 가드 누수, 선 앞에서 물러서 서는 홀더, 청운로 서쪽 진입 신호 앞 제동, 금오15길 맨 앞 차의 횡단보도 정차, 8시간 포화에서 정해진 수요를 되돌리는 T4n 기준(T2c 상태에서 다시 쟀으나 통과하지 못했다) 등.

### M4 · 방향 표지 다시 만들기

- 무엇을: 남은 여섯 판(`ne1`, `sw1`, `south1`, `north1`, `west-in`, `sapa`)을 실제 자리, 구조(벽걸이·외팔·문형), 크기와 읽은 글자로 다시 만들었다. 판별 자리와 비운 것은 [검수 목록 T03](street-review.md#다시-만든-여섯-판-2026-12-18)에 있다.
- 자료: `guideBoardData.ts`의 칸 단위 자료. 읽지 못한 칸은 이유를 단 `blank`로 두고 그리지 않는다. 글자, 화살표, 방패, 나가는 곳 판이 모두 이 자료에서 나온다.
- 그리기: 글자판 2048×1024 하나(1 m에 128 px, 재질 하나, 밤 밝기 0.31)에 판 12장을 싣는다. 글자는 그려 본 먹물 높이로 칸에 맞춘다(글꼴 정보는 한글에서 어긋난다). 기둥·팔·트러스는 `road-hardware`, 충돌은 `guide`/`sign`이다.
- 높이: 그 자리 차도 노면 최고점 기준이고, 차도 위 모든 부재는 5 m 이상이다(그릴 때 검사해 어기면 멈춘다). `ne1`을 읽은 4.0 m에서 5.0 m로 올렸다. `sw1`은 연석면, 바닥판 가장자리, 노면 높이를 그릴 때 장면 자료에서 읽어 c043 합류부 고침을 따라간다.
- 코드: 옛 목록과 고리, `kerb`·`rightKerb`, `al`을 지웠다. `signAtlas` 세로 크기, `screens.ts`(`OUTER_SCREEN`)·`sapRoad.ts` 내보내기를 더했다(그림은 같다). 교통 자료 없이 시작하면 판을 달 차로가 없어 판 없이 연다.
- 그림: `docs/verification/t03r-*.webp` 24장(낮, 밤, 위, 고치기 전).
- 검사(교통 알고리즘 M4를 합친 `dev` 위에서 마지막으로 돌림): 빌드, pytest 161개, sim 396개(새 `tests/guide-boards.test.ts` 포함), 새 `tests/guide-boards.mjs`(판 12장 5 m 이상, 발이 길 밖)를 포함한 브라우저·길 검사 41개를 모두 통과했다. `resume`은 처음에 교통 자료 없는 시작에서 판을 달 차로가 없어 실패해 고쳤다.
- 남은 일: 모형에 없는 실제 판 넷 (905, -208), (525, 806), (-64, 292), (452, -155). `ne1`은 모형 방음벽 면이 사진의 면보다 가까워 판 중심이 잡은 점에서 1.5 m 도로 쪽이다. `sw1` 합류부 고침(fix/c043-merge)과 합친 뒤 노드 시험과 `sw1` 그림을 다시 돌린다.

### M4 · 승용차·SUV 모양

- 세단 뒷유리를 앞으로 당겨 트렁크 덱을 만들고 기둥과 램프, 그릴, 번호판, 문 선을 차체에 붙은 칠과 납작한 면으로 바꿨다(차체 밖으로 1 cm 넘게 나온 부품 없음, 예외는 거울·바퀴·샤크핀·루프레일·트렁크 립·손잡이). SUV는 앞 유리를 약 10 cm 뒤로 옮기고 낮은 레일을 붙였다. 화물차 앞유리를 가리던 운전실 상자를 줄였고 주차 차량 먼 모형은 새 유리 선을 따른다.
- 거울은 쐐기꼴 하우징에 뒤로 기운 유리 면과 어깨와 유리에 묻히는 짧은 지지대를 붙인 모양이다(차체 밖으로 세단 21.4 cm, SUV 21.7 cm, 이전 31.3 cm). 수평 170 m에서 바뀌는 먼 모형도 방향지시등, 보조 제동등, 거울, SUV 루프레일을 갖췄고 바퀴는 검은 판 대신 팔각 기둥이다. 주차 차량 먼 모형에는 방향지시등과 SUV 레일을 더했다.
- 정점 수는 근거리 세단 5,618 → 2,742, SUV 5,682 → 2,616, 먼 모형 세단 854 → 712, SUV 854 → 760, 주차 먼 모형 세단 72 → 80, SUV 72 → 88이다. 차 크기와 `src/sim`은 그대로다.
- 솔직히 적는다. 지붕 뒤 스포일러와 정지등 상자, 문 경첩 막대, 뒷유리 후미등 리브는 없앴고, 막대 안테나는 샤크핀으로, 그릴 세로 막대는 가로 살로 바꿨고, 배기 상자와 배지 상자는 합쳤다. 세단·SUV 앞 크롬 가로 막대 3개도 없앴고 낮은 앞 크롬 입술은 세단에서 가운데 띠 하나로, SUV에서 은색 칠로 바꿨다. 밤 발광 점은 경사길에서도 램프 면 1 cm 앞에 붙도록 차체 기저로 놓았다(세단 뒤 점은 호박색 데칼이 아니라 빨간 램프 앞으로 옮김). 전체 목록은 [검수 기록](street-review.md#m01-승용차suv)에 있다. 코드를 정리한 뒤 모든 모형의 정점 해시가 같음을 확인했다.
- 남양산IC 합류, 강변로 정지선, 주차면 접지는 보지 않아 M01 항목은 열어 둔다. 근거는 [검수 기록](street-review.md#m01-승용차suv)과 [세단 후면](verification/m4-car-sedan-after.webp), [SUV 앞면](verification/m4-car-suv-after.webp), [160 m와 180 m 전환](verification/m4-car-sedan-lod.webp) 그림이다.

### M4 · 다방지하차도 서쪽 입구

- 사용자가 말 없이 보낸 그림(다방지하차도 서쪽 입구)에서 맨땅 광장과 나무 열한 그루, 없는 문틀, 얕은 트렌치, 남동 모퉁이의 연한 쐐기를 보았다. 항공사진과 로드뷰로 읽어 세 단계로 고쳤다: ① 터널 지붕을 두 청운로 길 사이의 아스팔트로 포장하고 노란 도류대 둘, 양보 삼각형, 줄무늬와 남동 교통섬을 그렸다(지붕 위 절차 나무 여덟 그루가 빠졌다), ② 트렌치 바닥을 문틀에서 해발 1.6 m로 낮추고(옛 6.4 m) 옹벽을 옆 지상 길의 연석까지 크림 타일로 세웠다, ③ 문틀(머리보, 두 개구부, 기둥, 어두운 안쪽, 이름, 4.8 m 표지, 난간)을 세웠다.
- 트렌치 옆 지상 길(c055, c063)의 회색 옹벽면은 트렌치의 크림 타일 벽이 서는 구간에서 그리지 않는다(돌 띠와 난간은 그대로, `src/world/trenches.ts`). 문틀 머리보와 난간은 지붕 연석 사이에서 멈춘다.
- 자료는 `data/overrides/underpass-portals.json`, 그리기는 `src/world/portals.ts`, 땅은 `pipeline/portals.py`다. 종류 3~10 나무 101개와 계곡 파일은 그대로이고 8시간 교통 모의 수치는 같다. 열린 항목(c063 왼쪽 연석 종류, 차량이 문틀에서 사라지는 자리, 동쪽 입구, 남부지하차도)은 [거리 목록](street-review.md#다방지하차도-서쪽-입구에서-넘긴-항목)에 있다. 모형 그림은 docs/verification/m4-dabang-*.webp다. 여러 타일의 포장 배열에서 삼각형 수가 조금 다른 것(예: 타일 07 2,643 → 2,615)은 포탈 주변 높이 변경에 따른 지형 재삼각화이며 눈에 보이는 손상이 아니다.

### M4 · 다방지하차도 동쪽 입구

- 사용자가 말 없이 보낸 그림(다방지하차도 동쪽 입구, 양산대로 동쪽 모퉁이)에서 터널 지붕 위의 맨땅 덩어리와 나무, 반쪽만 있는 횡단보도, 문틀과 트렌치 없음, 연한 쐐기를 보았다. 항공사진과 로드뷰로 읽어 단계를 나누었고 이 커밋에는 ①과 코드 정리까지 들어갔다. ① 지붕 위 아스팔트: `underpass-portals.json`에 `dabang-east`를 더했다. 문틀 선의 채움 꼭짓점 둘은 지붕 첫 줄(c114 s 53.6, c113 s 21.13)에 5 mm 안으로 붙여 머리카락 틈(최대 4.6 cm, 길이 약 11.6 m)을 없앴다. 지붕은 c114(915405641) 왼쪽 연석 s 53.6→12.79와 c113(915405620) 왼쪽 연석 s 21.13→49.12 사이, 노란 도류대 선 셋(바깥 선 0, −1, −2 m)과 머리 섬 둘레 호, 흰 양보 삼각형, 횡단보도 A(줄무늬 21개, 간격 약 21 m)를 칠한다. 바깥 도류대 선의 북서 모서리는 c113 실측 횡단보도 칠(첫 줄이 x 약 966.8까지)에서 0.45 m 떼어 (966.3, −368.2)에 두었다. 항공사진 읽기 오차는 도류대 ±0.3 m, 호의 첫 점은 지붕 밖(979.0, −376.5)이어서 1.1 m 안쪽 (979.0, −375.4)로 옮겼다. 검토 뒤 고친 것: 횡단보도 A는 줄 0.46 m, 간격 0.92 m로 `roadPaint`와 맞추고, 남쪽은 c114 자기 횡단보도의 간격을 이어 시작하며 북쪽은 c113의 실측 횡단보도(`marks.zebra`) 바깥 가장자리에서 끝낸다(`zebra.measured`; 이전에는 c113 횡단보도와 겹쳐 폭 2.3 m 흰 덩어리였다). 북동 역은 c113 s 41.9로 옮겨 가장자리가 항공사진의 x 약 965.2에 오게 했고, 도류대 바깥 선의 서쪽 변을 x 966.3으로 옮겨(안쪽 두 선도 1 m, 2 m 안쪽으로 다시) 줄무늬 끝과 약 0.475 m 떨어뜨렸다(1 px 밝은 선 x 965.0은 항공 사진의 5 m 격자선이었다). 문틀 선(x 약 985~995)에서 지붕과 접근 길(170417852, 275731393) 사이의 띠에 아스팔트 채움 하나를 더했다(전에는 y 3.75의 맨땅이 0.15~0.36 m 깊이, 0.4~1.35 m 폭의 홈으로 두 차로를 가로질렀다).
- 코드: `portals.ts`의 `Spec`을 인터페이스로 바꾸고 터널 쪽 방향(접근 길 먼 끝의 반대쪽)과 바닥 높이(두 길의 문틀 쪽 끝 중 낮은 쪽)를 자료에서 읽게 했다. `face`가 없는 명세는 지붕, 도색, 채움만 그린다. `pipeline/portals.py`의 `mouths()`도 같은 규칙이고 서쪽 장면은 바이트까지 같았다(기준과 `public/scene` 전 파일 같음).
- 나무: 종류 3~10 101그루는 기록마다 같고 `valley.bin.gz`, `valley-low.bin.gz`, `mobility.json`, `outer-streets.json.gz`는 바이트까지 같다. 절차 나무(종류 0~2)는 39,451→39,444그루(전체 나무 39,552→39,545): 종류 0 29,616→29,649, 종류 1 6,583→6,549, 종류 2 3,252→3,246. 지붕 위에서 사라진 여섯 그루(모두 종류 2): (959.5, −350.5)·(959.5, −360.5)(횡단보도 A), (967.5, −368.5)(도류대 안), (977.5, −372.5), (971.5, −355.5)(아스팔트), (981.5, −358.5)(양보 삼각형에서 1.28 m 밖, 아스팔트 위). 그 밖은 지도 전체에서 다시 뽑혔다: 여섯 그루가 빠지면서 `pipeline/landscape.py`의 상록·크기 난수 열이 밀려 21그루(종류 0 17, 종류 1 4)가 사라지고 20그루가 다른 곳에 생겼으며, 자리가 같은 절차 나무 16,616그루가 크기나 종류가 바뀌었고(종류가 바뀐 것 4,846) `ground.webp`도 지도 전체에서 바뀌었다(8단계 넘게 308,355픽셀, 교차로 상자 안은 1,171픽셀, 나무 그늘 항, 문틀 선 채움으로 5,331픽셀이 더; 지붕 검토 수정 뒤에는 기준 대비 308,251픽셀, 상자 안 1,005픽셀). 이 밀림은 서쪽 입구 때와 같은 구조다. 남긴 나무 열한 그루도 모두 크기가 달라졌고 셋은 종류도 바뀌었다(`treegate.py` 통과). 보호 나무(종류 3~10)의 기록은 같지만 `src/world/trees.ts`가 모든 나무의 수관 반지름·회전·색을 하나의 난수 열에서 차례로 뽑아서 그리는 모양이 달라진다([거리 목록](street-review.md#다방지하차도-동쪽-입구에서-넘긴-항목) 참고).
- 땅: 0.2 m 넘게 바뀐 칸은 한 무리, 20칸(x 955~962.5, z −360~−345, −0.41~−0.21 m, 횡단보도 A 서쪽 끝과 양산대로 쪽 지붕 아래). 건물 바닥은 움직이지 않았다.
- 이 커밋에 없는 것(다음 단계): 북서·남서 교통섬과 사이 아스팔트(`fills`에는 문틀 선의 홈을 메우는 아스팔트 채움 하나만 있고 교통섬 채움은 없다. 교통섬은 꼭짓점을 길 가장자리에 붙이는 읽기가 필요하다. 그래서 (962.5, −380.5)의 나무는 아직 서 있다), 횡단보도 B·C, 문틀, 반지하 접근 구간, 모형 가장자리(x = 1000)의 단면과 탐색 모드 마감, 머리 위 시설.

### M4 · 다방지하차도 동쪽 입구: 문틀, 반지하 접근 구간, 모형 가장자리

- 앞 단계가 남긴 ②를 만들었다. 접근 길 170417852(c146, 북쪽 서행)와 275731393(남쪽 동행, 실측 안 한 폭 10.6 m)을 문틀 쪽으로 해발 2.75·1.73 / 1.74·2.46 m에서 낮췄다(`road-heights.json`; 평활화가 끝점을 0.1 m 안팎 움직여 설계값 2.61·1.83과 1.86·2.39에서 그만큼 비껴 넣었다). 장면에서 c146은 Y −4.43에서 −5.14 m, 275731393은 −5.09에서 −4.64 m로 목표(−4.39, −5.17, −5.14, −4.61) 안 0.05 m 안이다. 옹벽 두 줄을 `road-structures.json`에 적었다.
- 문틀(`dabang-east.face`): 선 (985.5, −377.8)~(992.8, −363.8), 기둥 (989.0, −371.0) 폭 1.3 m, 개구부 5.0 m, 난간 0.95 m 높이 돌 난간, 이름 "다방지하차도"(가운데)와 그 왼쪽(남쪽)의 청록 로고, 북쪽 개구부 위 원형 표지(높이 제한 4.8 m, 지름 0.95 m; 기둥 북쪽 4.0 m, `sign.south` −4.0). 처음 적은 '남쪽 개구부 위'는 틀렸다. 문틀 앞 폭 1.3 m의 회색 앞마당을 깔았다. 서쪽 문틀과 같은 코드(`portals.ts`)가 `name.logo`, `apron`, `parapet`, 음수 `sign.south`를 새로 읽는다.
- 반지하 트렌치(`src/world/portalTrench.ts`, 새 파일): 문틀 안쪽 옹벽 두 줄(북쪽 6점, 남쪽 2점)을 크림색 타일, 윗줄과 돌 난간, 노란 배관(남쪽 1.2·0.7 m, 북쪽 0.6 m), 흑황 줄무늬 발치 연석 0.5 m, c146 왼쪽 연석을 따르는 줄무늬 분리대와 W빔 난간으로 그린다. 옹벽 위의 높은 지붕 둘레 면(c113·c114의 왼쪽 연석에서 옹벽 뒤까지)은 `pipeline/portals.py`의 `rims()`가 포장 면으로 더해 그 아래 땅은 내리지 않는다(`paved()`와 `section()`만 읽고, 땅은 옹벽 곁 평평한 절단과 둑이 이미 낮춘다). 땅은 모형 가장자리까지 이어서 단면으로 드러난다.
- 모형 가장자리 x = 1000: `terrain.py`가 `portals.section()`을 불러 옹벽 뒤 가장자리 칸(z −390.0, −387.5, −365.0, −362.5)을 지붕 둘레 높이(Y 3.81~3.92)로 되살린다(옹벽 끝에서 `두께 + 1.5 m` 밖). 트렌치 안 칸은 도로 높이를 따라 −4.6~−5.1이다. 디오라마 단면은 땅 색 층(`geology.ts`의 `unitColors`)으로 옹벽을 막고 가장자리에 덮개를 둔다. 탐색 모드는 `horizon.ts`와 `valleyGrid.ts`의 `sealed()`가 트렌치 입구를 막고 안쪽에서 보이는 회색 벽을 더한다. 바깥 길이 가장자리에서 약 4 m 높이로 시작하는 것은 같다.
- 바꾼 것: C2의 문틀 선 홈 채움(`fills`의 아스팔트 쐐기)을 지웠다. 길이 내려가자 그 쐐기가 해발 −5에서 +4 m로 솟는 비탈 벽이 되었다. 같은 이유로 `transport.ts`와 `portals.ts`의 아스팔트 면은 `trenchWays`(트렌치가 있는 길)를 땅에 덮지 않는다. `geology.ts`의 `line()`은 모서리를 바닥뿐 아니라 땅에서도 자르는데(BB-1 막대가 남쪽 옹벽 곁 가파른 면 밖으로 나오지 않게) 기존 코드 한 줄을 고쳤다. `pipeline/profiles.py`의 `dim()`은 275731393의 차로를 2로 적었다(폭은 그대로).
- 나무: 종류 3~10 101그루는 C2 및 기준(054a31b)과 기록마다 같고 `valley.bin.gz`, `valley-low.bin.gz`, `mobility.json`은 기준과 바이트까지 같다. 절차 나무는 한 그루도 늘거나 줄지 않았다(종류 0 29,649, 종류 1 6,549, 종류 2 3,246, 합계 39,545; 이전 커밋 4387e10과 견주어 위치 28개 그대로, 높이 열만 바뀜: 23그루 0.01 m, 다섯 그루 0.31~0.73 m로 (981.5, −387.5), (989.5, −393.5), (996.5, −403.5), (989.5, −399.5)·(992.5, −351.5) 부근 둘레 땅이 내려간 곳). 따라서 이 단계에서 일부러 지운 나무는 없다.
- 땅: 4387e10 대비 0.2 m 넘게 바뀐 칸은 한 무리 193칸(x 965~1000, z −405~−350, −9.09~−0.20 m, 트렌치와 둘레 비탈). 기준(054a31b) 대비로는 두 무리 215칸(앞 무리와, C2 몫인 x 955~962.5, z −360~−345의 20칸 −0.41~−0.21 m)이다. 건물 바닥과 `tests/facility.mjs` 카메라(문틀 근처에는 없다)는 0.05 m 넘게 움직이지 않았다. 외곽 길은 path 24 끝 높이 4.02에서 −4.43 m, path 908 시작 4.03에서 −4.64 m, 점 하나(n −3에서 −2)가 바뀐다. 이어지는 바깥 길은 모형 가장자리에서 약 4 m 높이로 내려간다. `mobility.json`은 기준과 글자까지 같아 `test:traffic`은 돌리지 않았다. 레벨 검사는 "0 places, 8 allowed" 그대로다.
- 검사: `npm run scene` 두 번의 md5가 같고, 차로 생성기는 `road-lanes.json`을 그대로 다시 만든다. pytest 188개, sim 426개, 빌드 통과, prettier 통과. 새 시험은 `tests/portals.test.ts`(문틀 선과 길 끝, 바닥 −5.17 m, 옹벽과 연석 거리, 가장자리 끝, 지붕 둘레 높이)와 `tests/test_portals.py`(깊이, 가장자리 복구)다. 모형 그림은 `docs/verification/m4-dabang-e-*.webp`다.
- 이 커밋에 없는 것: 머리 위 시설(격자 가림막, 화단, 감시 기둥), 횡단보도 B·C, 교통섬 둘, 북서 아스팔트, x = 1000 너머로 이어지는 트렌치, 설정 패치가 필요한 항목(거리 목록 참고).

### M4 · 다방지하차도 동쪽 입구: 모퉁이 교통섬, 횡단보도 B, 머리 위 시설

- 교통섬과 채움(`dabang-east.fills`): 북서 교통섬(청록 `refuge`, 면적 약 55 m², 꼭짓점 11개)은 양산대로 동쪽 연석, c113(915405620) 오른쪽 연석, 슬립 길 661090812 왼쪽 가장자리 사이 삼각형이고 x 969.3의 현에서 닫는다. 이유: 항공사진 a5(30 px/m)에서 청록 기운(초록−빨강)이 x 959~969(z −377.5~−380.5)까지 이어지고 x 970 넘어서는 사라진다. 설계 문서의 x 963 현은 이 읽기와 맞지 않아 x 969.3으로 옮겼다. 현 동쪽은 아스팔트 쐐기(`asphalt`, 꼭짓점 4, 약 2 m²)다. 남서 교통섬은 c114 오른쪽 연석에서 661090811 띠 쪽으로 가장 넓은 곳 3 m인 초승달(x 957.3~966.5)이다. 이유: 모형에서 661090811 띠(폭 5 m)와 c114 띠가 약 2 m 겹쳐 두 길 가장자리 사이에 땅이 없어서 설계의 "c114 오른쪽 연석 – 661090811 왼쪽 가장자리"를 그대로 쓸 수 없다. 그래서 꼭짓점을 661090811 띠 위 쪽 −0.55~0.98로 적었다(높이 3.8~3.9, c114 바닥판 밑).
- 나무: 북서 교통섬 위 종류 2 나무 (962.5, −380.5) 한 그루가 덮였다. 종류 3~10 101그루는 기록마다 같고(treegate 통과) `valley.bin.gz`, `valley-low.bin.gz`, `mobility.json`, `outer-streets.json.gz`, `city.json.gz`는 31114e7과 바이트까지 같다. 종류별 수 31114e7 → 이 커밋: 종류 0 29649→29653, 1 6549→6546, 2 3246→3245(이 숫자는 틀렸다. 덮인 나무가 난수 열을 밀어 지도 전체의 절차 나무 16,620그루의 종류나 크기가 바뀌었고, 위치가 사라진 것이 25그루, 새로 생긴 것이 25그루였다. 바로잡은 것은 아래 수리 항목).
- 횡단보도 B(`crosswalks`): 슬립 길 띠와 북서 교통섬 위에 줄 7개(0.46 m, 간격 0.92 m)를 칠한다. 항공사진 a5의 줄 끝점을 읽었다. 횡단보도 C는 그리지 않았다: a6에서 읽은 자리(x 957~961, z −338~−332)가 모형의 661090811 띠(z −343~−336) 남쪽 2.5~4 m, 즉 풀밭이라 칠할 노면이 없다.
- 머리 위 시설(`head`, 사진 dpe-h4·h5·h6·f1c, 항공사진 a5): 갈색 격자 가림막(길이 11 m, 높이 3 m, 문틀에서 1.5 m 뒤, 북쪽 끝에 높이 2.3 m 문 패널 2.5 m), 화단(돌 연석, 흙, 낮은 울타리, 높이 2 m 향나무 6그루; 윤곽은 항공사진 a5의 초록 띠), 감시 기둥 둘(북쪽 (983.7, −374.1)의 4.5 m, 남쪽 5 m), 양보 표지, 빨강·흰 말뚝 둘, 낮은 콘크리트 덮개. 높이와 위치는 사진 비례로 읽어 ±0.5 m다. 문틀 남쪽 끝의 덕트 띠와 붉은 갈색 미끄럼 방지 줄은 사진에서 크기를 정할 수 없어 그리지 않았다.
- 땅: 31114e7 대비 0.2 m 넘게 바뀐 칸은 두 무리 19칸(북서 교통섬과 그 둘레 x 957.5~970, z −385~−375 17칸, −0.23~−0.53 m; 남서 교통섬 x 955~960, z −343~−335 2칸, −0.22·−0.63 m). 원인은 `pave()`가 교통섬 밑 땅을 면 높이 −0.15 m로 낮춘 것이다. 북서 교통섬은 한쪽이 길 아래 3.3 m, 다른 쪽이 연석 4.0 m라 가장 낮은 가장자리를 보는 거리를 채움마다 정하는 `reach`(14 m)를 새로 두었다(없으면 칸 사이 땅이 면을 0.26 m 뚫는다; `pipeline/portals.py`의 `_along_edge`). 서쪽 입구는 `reach`가 없어 그대로다. 건물과 `facility.mjs` 카메라(island-creek (948, 25.3, −318))는 움직이지 않았다.
- 검사: `npm run scene` 두 번의 md5가 같고, 차로 생성기는 `road-lanes.json`을 그대로 다시 만든다. 레벨 검사 0곳, 허용 8곳 그대로. 새 테스트: 채움 꼭짓점이 길 연석에 닿음과 모양·넓이, 횡단보도 B 줄 수와 노면 위 놓임, 머리 시설이 지붕 위에 섬(`tests/portals.test.ts`).
- 이 커밋에 없는 것: 북쪽 청록 교통섬(x 965~980, z −392~−386; 모형에 가장자리가 되는 길이 없다), 횡단보도 C, 설정 패치가 필요한 항목, x = 1000 너머 트렌치.

### M4 · 다방지하차도 동쪽 입구 검토 반영(트렌치 연석, 탐색 모드 봉인, 나무 난수, 가장자리 땅)

- 줄무늬 연석: `portalTrench.ts`의 옹벽 발치 연석(폭 0.5 m)과 분리대 연석(폭 0.6 m)이 `Batch.box`에 `-angle`을 넘겨 상자마다 벽과 약 58° 어긋난 톱니로 보였다. `angle`로 바꿨다(같은 파일의 난간과 `screens.ts`는 부호를 뒤집지 않는다). 새 시험은 모든 줄무늬 상자의 긴 변이 옹벽이나 c146 연석의 방향과 10° 안에 있는지 본다. 되돌리면 실패한다.
- 테두리 바닥: 북쪽 아스팔트와 남쪽 콘크리트 덮개를 그림자를 드리우는 `poles` 묶음에 그려 자기 그림자 줄이 생겼다. 그림자를 드리우지 않는 `kit.curb` 묶음에 그렸다(`portalTrench()`가 `ground` 묶음을 새로 받는다). 그런데 `kit.curb`의 재질은 0.5 m 타일 포장 셰이더라 바닥이 회색 블록 포장으로 보였다. 아래 '재검사 수리'에서 바닥 전용 묶음으로 옮겼다.
- 탐색 모드 봉인: `horizon.ts`의 봉인 면이 바깥 절단면과 같은 감김이라 법선이 동쪽을 향해 트렌치 쪽(서쪽)에서 보면 컬링됐다. 탐색 모드에서 트렌치 끝이 하늘색으로 열렸다. 감김을 뒤집은 `sealWall()`로 빼냈고 시험이 법선의 x가 음수인지 본다. 앞 커밋 31114e7의 '탐색 모드도 막았다'는 이 수리 전까지 사실이 아니었다.
- 나무: 덮인 나무를 `selected` 뽑기 전에 빼서 뒤의 난수 뽑기가 모두 밀렸다(31114e7과 C4는 위치가 사라진 나무 25그루, 새 나무 25그루, 종류 0↔1 4,823그루, 크기 16,614그루 변화였다. 앞 문서의 '25그루 빠지고 24그루 생김'은 틀렸다). 이제 `landscape.py`가 동쪽 문틀 포장을 뺀 `street_free`와 `near_free`로 후보와 선택을 기준(054a31b)과 똑같이 뽑고, 모든 뽑기가 끝난 뒤 포장이 덮은 나무만 뺀다(`portals.paved(roads, only)`로 서쪽 문틀 포장은 기준과 같이 앞에 둔다). 결과: 기준 대비 위치가 사라진 나무 7그루뿐, 모두 종류 2, 새 나무 0, 남은 39,545그루의 종류와 크기는 기록마다 같다. 종류별 수(기준 → 지금): 종류 0 29,616 → 29,616, 종류 1 6,583 → 6,583, 종류 2 3,252 → 3,245, 합계 39,552 → 39,545. 일부러 지운 7그루(종류 2 가로수, 교통섬·횡단보도·지붕 포장 밑): (959.5, −350.5), (959.5, −360.5), (962.5, −380.5), (967.5, −368.5), (971.5, −355.5), (977.5, −372.5), (981.5, −358.5). 종류 3~10 101그루는 기록마다 같고(treegate 통과), `valley.bin.gz`, `valley-low.bin.gz`, `mobility.json`은 기준과 바이트까지 같다.
- 모형 가장자리 땅: 4387e10과 견주어 가장자리 너머 맨땅이 의도 없이 최대 1.11 m 내려가 있었다. 원인은 `relief.py`의 `beds()`에서 170417852의 1:1.9 둑이다. 길 선이 x ≈ 1000.5까지 가는데 옹벽 끝점이 x = 1000.0이라 선의 첫 0.5 m에 투영되는 칸이 옹벽 구간 밖이었고, 분리대 쪽(왼쪽)에는 옹벽이 없어 둑이 275731393, 남쪽 옹벽, c114를 넘었다. `road-structures.json`의 170417852 옹벽 끝점을 선 끝 너머로 밀고 `left` 항목을 더했으며 275731393의 옹벽 끝점도 밀었다. 그 뒤 재검사에서 275731393의 분리대 쪽(왼쪽)에도 옹벽이 없다는 것이 드러났다: `road-structures.json`에 `right` 항목만 있어 1:1.9 둑이 c146, 북쪽 옹벽, c113을 넘고 c113 북쪽 맨땅(x 972.5~992.5, z −395~−377.5, c113 차로 위 3칸 포함) 25칸을 0.21~0.84 m 낮췄다(예: (980, −387.5) 3.67→2.83, (990, −395) 3.71→3.08). 앞서 이 줄이 원인으로 적은 `WALL_ROOM`은 틀렸다(`WALL_ROOM`은 `relief.clear()`에서만 쓰이고, 낮춤은 `settle()` 앞에서 이미 땅에 들어가 있었다). 지붕 밑 x 965~977.5, z −372.5~−357.5의 23칸도 같은 둑에 0.2~3.3 m 눌려 있었다(e3f707b). 275731393에 `left` 항목(끝점은 `right`와 같은 991.89, −367.92 → 1002.0, −373.7)을 더해 고쳤다. 이제 x 955 이상, z −420~−300에서 4387e10과 0.02 m 넘게 다르면서 트렌치 안이 아닌 칸은 63칸이다. C4 북서 교통섬 25칸(x 957.5~972.5, z −385~−375, −0.53~−0.02 m, 918d6e4가 3.41로 편 것이 대부분이고 예: (957.5, −375) 3.94→3.41, (957.5, −377.5) 3.93→3.41), C4 남서 교통섬 21칸((955~967.5, −345~−335), −0.63~−0.03 m, 그 가운데 (955, −342.5) −0.63과 (960, −335) −0.22), c113 북쪽과 트렌치 북쪽 가장자리 14칸(x 980~1000, z −392.5~−380, −0.85~−0.02 m, 31114e7에서 바뀐 것, 예: (987.5, −382.5) 3.76→2.91, (995, −387.5) 3.80→2.97, (997.5, −390) −0.49, (990, −385) −0.35), 남쪽 가장자리 3칸((992.5, −357.5) +0.17, (997.5, −360) +0.19, (1000, −362.5) +0.04). 새 시험(`tests/test_portals.py`)이 보는 칸은 두 갈래다. 가장자리 시험은 x 992.5~1000의 z −405~−395와 −355~−350 칸이 3.3 m 이상인지 본다(교통섬과 트렌치 북쪽 가장자리 칸은 보지 않는다). 새 시험 `test_the_banks_of_the_south_approach_...`는 275731393의 `left` 항목을 지키려고 c113 북쪽(x 972.5~990, z −390·−387.5가 3.3·3.4 m 이상, x 987.5~992.5, z −395·−392.5가 3.5 m 이상)과 지붕 밑(x 965~970, z −372.5~−357.5가 3.7 m 이상)을 본다.
- 땅 요약(재검사 뒤 다시 잰 값): C4(918d6e4) 대비 0.2 m 넘게 바뀐 칸은 83칸이다. 올린 것 81칸(+0.20~+3.34 m): 지붕 밑 27칸(x 965~977.5, z −372.5~−355, +0.21~+3.34), c113 북쪽 맨땅 24칸(x 972.5~992.5, z −395~−377.5, +0.21~+0.84), 북쪽 가장자리 18칸(x 990~1000, z −405~−395, +0.25~+1.11), 남쪽 가장자리 12칸(x 990~1000, z −357.5~−350, +0.20~+1.00). 내린 것 2칸은 트렌치 바닥 ((995, −375) −0.27, (997.5, −372.5) −0.22). e3f707b 대비는 50칸(25칸 +0.21~+0.84, 23칸 +0.21~+3.33, 트렌치 바닥 2칸 −0.27, −0.22). 4387e10 대비는 132칸이다: 트렌치 바닥 106칸(−9.09~−8.26 m), 트렌치 가장자리 4칸((987.5, −382.5) −0.85, (995, −387.5) −0.83, (997.5, −390) −0.49, (990, −385) −0.35), C4 교통섬 22칸(북서 20칸 x 957.5~972.5, z −385~−375, −0.53~−0.21 m와 남서 2칸 (955, −342.5) 4.35→3.72, (960, −335) 3.92→3.70, 모두 918d6e4에서 바뀐 것이고 C2 몫이 아니다). 건물과 `facility.mjs` 카메라는 이 칸에 없어 움직이지 않았다. `mobility.json`은 기준과 바이트까지 같고 `outer-streets.json.gz`는 e3f707b와 같아 `test:traffic`은 돌리지 않았다.
- 고친 것(작은 것): `portals.py`의 `section()`은 이름의 쪽(`north`·`south`)을 읽고 순서에 기대지 않는다. `portals.ts`의 주석과 시험 이름(1000.35, 40 %)을 단언에 맞췄다. 이전 항목에서 `street-review.md:699`의 로고·표지 자리는 서쪽 입구 글이고 서쪽 자료(`sign.south` 1.2, 지름 0.9)와 맞아 고치지 않았다. 틀린 것은 동쪽을 적은 `progress.md`의 줄뿐이다.
- 이어서 남은 것: 아래 '다음 단계'와 같다. 장애물(`obs.add`)은 트렌치가 드론·걷기 경계(980) 밖이라 아직 없다. `section()`의 열 선택이 격자 위인지 확인은 없고 `max` 대신 설계의 `min`은 (1000, −362.5)를 3.88에서 3.92로 올린다(그대로 둠). 키가 빠졌을 때 조용히 건너뛰는 곳(`portals.ts` border, `portalTrench.ts` `if (!f) return`)은 그대로다. 봉인 면은 평평한 어두운 회색(0x666b63)이다.
- 검증: `npm run scene` 두 번의 md5가 같다. 차로 생성기는 `road-lanes.json`을 그대로 다시 만들었다. 레벨 검사 0곳, 허용 8곳 그대로. `npm run build`, `test:geo` 189, `test:sim` 432, prettier, ruff(바꾼 파일) 통과, 브라우저 검사 42개 모두 통과. 그림 일곱 장(`m4-dabang-e-*.webp`)은 모형을 다시 찍었다(연석이 곧고 테두리 바닥이 매끈하다).
- 재검사 수리(dev 308bdbb 병합 뒤): ① 275731393의 `left` 옹벽 항목을 더했다(위 '모형 가장자리 땅'). 4387e10 대비 낮아졌던 c113 북쪽 맨땅 25칸(c113 차로 위 3칸 포함)과 지붕 밑 23칸이 되살아났고 나무 세 그루의 높이도 되돌아왔다((981.5, −387.5) 2.97→3.70 m 등). ② 테두리 바닥(북쪽 아스팔트, 남쪽 콘크리트 덮개)을 자기 묶음 `portal-floor`에 그린다: 평평한 정점 색 재질, 그림자 없음. `detail.ts`의 먼 곳 숨김 목록과 `night.ts`의 가로등 불빛 목록에 이름을 더했다. 시험이 바닥이 이 묶음에 있고 그 메시가 타일 셰이더나 무늬 없이 그림자를 드리우지 않는지 본다. ③ 문서의 숫자를 데이터에 맞췄다(`street-review.md`의 나무 수와 `ground.webp`, 이 파일의 땅 요약). 보호 나무의 모습은 dev 308bdbb가 원인을 없앴다는 것을 `forest()`로 증명했다(`street-review.md`). 검증: `npm run scene` 두 번의 md5가 같고(`data/overrides` 포함) `road-lanes.json`은 그대로이며 차로 생성기도 같게 다시 만든다. 나무 검사 통과(종류 3~10 101그루 같음, 종류 0 29,616, 1 6,583, 2 3,245, 기준에서 지운 일곱 그루 외에 위치·크기·종류가 바뀐 나무 없음, 종류 0·1의 22그루는 y만 0.01 m 다르다: 21그루 +0.01, (980.5, −397.5) 1그루 −0.01), `valley.bin.gz`, `valley-low.bin.gz`, `mobility.json`은 기준과 바이트까지 같다. 건물 `city.json.gz`의 건물 항목과 `facility.mjs` 카메라 640대 중 0.05 m 넘게 움직인 것은 없다. 레벨 검사 0곳, 허용 8곳 그대로. 남은 것: 탐색 모드 봉인 면이 어둡고 세로 줄이 있으며 윗가장자리가 바깥 길을 따라 V로 꺾인다(재질의 평면 uv 때문이고 셰이더를 건드려야 해 두었다), 트렌치 끝 면과 덮개는 아직 그림자를 드리우는 `poles` 묶음에 있다, 사진 dpe-h8의 북쪽 노란 가장자리 선은 아직 없다, 그 밖의 열린 항목(장애물, `section()`의 최대와 최소, 키가 빠졌을 때의 조용한 건너뜀, 터널 길 끝 고정, 횡단보도 C, 북쪽 청록 교통섬, 줄무늬 주머니, `staged/`의 설정 패치).

### M4 · c043 합류와 분홍 안내선

- 사용자가 남양산IC 서행 합류(c043이 서행 연결로 1177509853에 들어오는 곳)의 스크린샷에서 하얀 난간, 갈색 포장, 노랑·검정 연석이 차로를 비스듬히 가로지르고 분홍 안내선이 계단 모양이라고 짚었다. 853 오른쪽 바닥판의 띠·난간·포장이 s 107~176에서 c043 차로를 가로질렀고, c043은 겹치는 곳에서 853보다 0.70~0.76 m 낮았고, 838은 275739730보다 0.01~0.69 m 낮았다(겹친 구간 중앙값 0.41 m).
- 높이: c043의 x 877 서쪽 제어점 여섯 개를 열네 개(x 877.27~768.7)로 바꾸고(최대 0.77 m 올림) 838 시작을 c043 끝 14.52 m(EL)에 맞췄다. 높이 차는 c043−853 −0.019~+0.014 m(s 150~220), 838−730 −0.012~−0.001 m다. c043 첫 길 1177509841에서 중앙고속도로지선 연결로 1177509830·1177509831까지의 높이 차에서 1.747 m를 뺀 여유는 04c0440 위에서 다시 재어 5.460 m와 5.642 m다(`tests/test_mobility.py`가 4.9 m 넘음을 본다; 가장자리 길 파일은 04c0440과 바이트까지 같고 양산대로가 아니다). 다른 도로 높이는 730이 0.002 m 이하로만 움직였다.
- 표시와 칠: 853 오른쪽 s 105.2부터 `kerb`, c043 왼쪽 s 145.5부터 `open`, c043 오른쪽 s 216.8까지 `deck`, 853의 c043 쪽 분홍 24조각과 흰 선 둘·점선을 항공사진으로 다시 읽었고, 37377942 오른쪽 보도 끝을 s 433으로 줄였다(왼쪽 연석은 그대로). 검토 뒤 853 흰 선 `lines[3]`이 끝에서 옆으로 0.19 m 꺾이던 것(s 172·174.87이 0.72·0.70이고 끝이 0.89)을 두 점을 0.81·0.875로 올려 한 점으로 모이게 했다(사진 대조는 못 했다). 1177509839 `deck.right`의 쓸데없는 점 하나(s 216.8)를 지우고 853 분홍 두 조각의 폭을 0.3에서 0.4 m로 맞췄다(생성기가 쓰는 값).
- 그리기: 같은 높이로 겹친 높은 연결로는 3 cm 낮추고 받는 연결로는 본선 오프셋을 쓴다(`sinkHosts`, `sunk`). 다른 바닥판 안에 든 바닥판 옆면은 그리지 않는다(`innerFaces`). 분홍 안내선은 `redChains`·`redBand`가 19줄 556조각을 가운데를 지나는 띠로 그린다(자료 형식은 그대로, 112행은 상자 그대로; 04c0440이 c090의 한 행을 더했다).
- 검사: `road_survey.level_overlaps()`가 `npm run scene`에서 돌고, pytest 여덟과 sim 파일 둘(`tests/red-chains.test.ts`, `tests/merge-deck.test.ts`)을 더했다. 닫힌 연석·보도 띠와 구간별 높이 꼬리도 본다. 허용 목록은 가구 두 곳(170417861 왼쪽 바닥판 난간, 468186412 보도 띠)과 높이 꼬리 여섯 줄이다. 짝이 더는 보이지 않는 항목은 따로 '낡은 허용 항목'으로 알리고, 짝은 보이는데 한도(s 범위, 깊이, 높이 차, 꼬리의 가장 큰 단차)를 넘으면 찾은 값과 허용 범위를 나란히 적는다. 170417861의 두 항목은 골목 2차(04c0440)가 두 연결로를 실측해 올리고 섬 바닥판을 되살린 뒤 다시 보았다. 707963317(c037)과의 겹침은 없어져 그 항목을 지웠다. 229543611(c045)과는 왼쪽 난간이 s 49.0~56.0에서 c045 윤곽(c045 s 239~246, 폭 3.7~6.0 m) 안으로 2.60 m, 높이 +0.46 m 들어서 있다. 위, c045 위 차 눈높이, 바닥판 위에서 찍어 보니 난간은 c045 차선의 왼쪽 가장자리에 서고 바닥판 밑 차도 면은 가려지며 그 자리에는 모의 차 길도 없다(`mobility.json`의 가장 가까운 길이 12 m 밖). 골목 열린 항목 ⑧과 같은 곳(두 실측이 섬 가장자리를 두 자리에 놓아 c045 윤곽이 바닥판 밑 2.6 m까지 들어가 가려진다)이고 칠한 차선은 비어 있어 바닥판은 그대로 두고 항목을 측정값(s 48~57, 깊이 2.7 m, 높이 차 0.6 m)으로 고쳤다([위에서](verification/mg-861-gore-top.webp), [c045 위 차 눈높이](verification/mg-861-gore-car.webp), [바닥판 위](verification/mg-861-gore-deck.webp)). 검사가 찍은 다른 줄은 없다.
- 합치기: 골목 2차 앞부분(04c0440, 부모 c867e73)을 받은 `dev` 위에서 한 커밋으로 다시 만들었다. 장면은 합치지 않고 다시 만들었고(`npm run scene` 두 번, `public/scene`·`data/overrides` 172개 파일의 md5가 같음), 차로 자료는 공유 생성기 설정에서 `a r1 r2 r3 y1 y2 y3 e1 e2 e3 e4 w1 w2 w3 w4 m1 m2 m3 f1 f2 f3 f4 g0 g1 g2 g3 g4 g5 g8a g8 g4c` 순서로 다시 만들어 바이트까지 같다. 손 고침은 설정 패치(`cfg/e1.py`, `cfg/e2.py`)와 새 설정 키 `hand`(853 `lines[3]`~`lines[5]`)로 옮겼다([자료 설명](../data/README.md#실측-차로)). 설정 없이 돌린 증명: 패치 전 설정으로 `… g5`는 c867e73의 파일과, `… g5 g8a g8 g4c`는 04c0440의 파일과 바이트까지 같다. 04c0440 대비 `road-lanes.json`은 1177509839, 1177509853, 37377942 세 길만 다르고 `road-heights.json`은 04c0440의 c045·c037 점과 이 가지의 1177509838·1177509839 점을 둘 다 가진다.
- 확인(04c0440 대비): 종류 3~10 나무 101그루는 기록 하나하나 같고, `trees.bin.gz`, `valley.bin.gz`, `valley-low.bin.gz`, `outer-streets.json.gz`, `height.bin.gz`, `ground.webp`는 바이트까지 같다(절차 나무 종류 0~2도 한 그루 안 움직였다: 29,616/6,583/3,252 그대로). 땅 높이는 한 칸도 안 바뀌어 다방지하차도 트렌치(x 800~930, z −320~−360)도 그대로다. 장면에서 달라진 것은 `city.json.gz`(1177509838·1177509839·1177509853, 37377942, 275739730의 점 높이 +0.01 m 열 개), `manifest.json`, `mobility.json`(`sw1`과 `sw-fast`의 땅 높이 +0.01 m 열 점)뿐이다. 빌드, pytest 187개, sim 414개(`tests/guide-boards.test.ts` 포함), prettier, ruff, 브라우저 검사 42개 모두 통과, `lanecheck`는 04c0440과 같은 출력, 8시간 교통(`npm run test:traffic`, 시드 42)은 04c0440과 같은 값이다(통과 146,871회, 최대 475대, 최장 정지 73.5초, 급제동 0, 완료 59,563). 방향 표지 `sw1` 그림은 04c0440과 같고 분홍 띠만 다르다([낮](verification/mg-sw1-board-day.webp), [밤](verification/mg-sw1-board-night.webp)). 합류 그림은 [시점](verification/mg-c043-merge-owner.webp)(고치기 전 [04c0440](verification/mg-c043-merge-owner-before.webp), [밤](verification/mg-c043-merge-owner-night.webp)), [위](verification/mg-c043-merge-top.webp)([04c0440](verification/mg-c043-merge-top-before.webp)), [고어 눈높이](verification/mg-c043-merge-gore.webp)([04c0440](verification/mg-c043-merge-gore-before.webp))다. 남은 항목은 [검토 문서](street-review.md)에 있다.

### M4 · 지도 레이어

- 까닭: 사용자가 방문자가 켜고 끌 수 있는 지도 레이어 셋(도로망, 행정구역, 대중교통)을 요청했다. 표시는 "모형 위에 칠하기"이고 건물은 레이어가 하나라도 켜지면 흐려지며 모든 시점에서 보인다. 기본은 모두 꺼짐이고, 모두 끄면 모형은 오늘과 같아야 한다.
- 내용: 버튼 하나(lucide `Waypoints`, `.tools` 안 절대 위치, 실행 때 HUD와 겹치지 않는 자리를 계산)만 첫 적재 코드이고 패널·선 그리기·이름표·경계 자료는 처음 누를 때 `src/layers/`에서 불러온다. 선은 화면 픽셀 굵기 리본 셰이더(`lines.ts`, 인스턴스 사각형, 둥근 끝, 점선, 줌 이득)이며 모든 시점에서 같은 규칙으로 그려진다(높이 문턱 없음). 식생(나무·관목·산울타리·갈대), 유리 방음벽, 흐려진 건물 위로는 보이고, 지형·타워와 주 그림의 나머지 단단한 메시는 선을 가린다: 다리 상판, 고가, 시설 외벽(열병합 발전소, 양주문화체육센터, 양산시 홍보관), 주차한 차, 달리는 차·열차, 사람, 표지, 가로등·방음벽 기둥(`occluders.ts`: 가릴 메시에만 층 비트 6을 달고 선을 그리기 전에 깊이만 쓰는 한 패스를 더한다. 비트는 켠 뒤 2초마다 다시 매긴다). 뺀 것과 까닭: 식생(이름으로 거른다: 선이 나뭇잎 위로 보이는 것이 정한 규칙), 땅에 깔린 길·보도·칠·포장 묶음(`streets`, `pavement`, `paint` 등 `GROUND_COVER`: 선이 그 위 0.15 m에 놓이게 만들어졌다), 물 면, 투명·잘라낸·셰이더 재질(유리, 그물, 글자판, 물보라: 주 그림에서도 깊이를 쓰지 않는다), 흐려진 건물(주 그림을 떠났다). 유리 방음벽 판은 투명이라 가리지 않고, 기둥과 아랫단은 `road-hardware` 묶음에 가로등과 함께 있어 나눌 수 없으므로 가로등처럼 가린다. 다리 위 선은 모형 도로 높이에 놓는다(`drapeAbove`: 도로 높이가 땅보다 0.8 m 이상 높으면 도로 높이 +0.45 m, 아니면 땅 위 +0.15 m. 상판 윗면이 도로 높이보다 최대 0.28 m 높아 +0.15 m로는 자기 상판에 가려졌다). 상판 밑을 지나는 선은 상판에 가려진다. 길 자신의 가구(중앙분리대, 섬, 연석, 턱, 계단: 선 위 0.7 m 안의 옆면 아닌 단단한 면)는 그 길의 선을 가리지 않는다(5차 수리 규칙): 선은 자기 위 약 0.5 m 안의 움직이지 않는 면 위에 놓이고, 상판·지붕·캐노피·부스·기둥·벽·정면처럼 정말 길 위나 앞에 선 구조물은 계속 선을 가린다. `clearance.ts`가 선 점을 1 m 간격 표본으로 격자에 넣고 움직이지 않는 가림 메시(사람·차·열차와 흐려질 건물은 뺀다)의 삼각형을 한 번 훑어, 표본 사이 구간과 겹치는 면(옆면이 아닌 것) 가운데 선 위 0.7 m 안에서 가장 높은 면 위 0.06 m로 선을 올리고 (구간을 보므로 1 m보다 좁은 기둥도 찾는다) 올림이 시작하고 끝나는 곳은 한 걸음(1 m) 경사로 잇는다. 도로망은 `city.roads`를 등급별로(고속도로 36, 간선 88, 골목 454, 보행로 367 기록) 덧입히고 터널은 점선, 대중교통은 버스 길 13개 노선과 정류장 51곳, 2호선, 양산선, 남양산역이다. 행정구역은 행정동 4개를 굵은 선과 옅은 색칠, DOM 이름으로 그린다. 건물은 층 비트(`ghost.ts`)로 주 그림·그림자·반사에서 빼고 한 장의 반투명 재질로 다시 그리며, 끄면 저장한 층 마스크를 되돌린다.
- 자료: 행정동은 통계청 SGIS 2026-10-01(공공누리 제1유형)을 vuski/admdongkor가 가공한 CC BY 4.0 판이다. `data/snapshot/boundaries.json`(`pipeline/boundary_import.py`, `python -I`)과 `public/scene/boundaries.json`(`pipeline/boundaries.py`, 5.1 KB)만 새 파일이다. 네 행정동이 판(4,000,000 m²)을 빈틈과 겹침 없이 덮고 안쪽 경계선은 다섯 줄 4,120.5 m다. OSM admin_level 8과는 가장자리 약 2.5 %, 선은 대부분 15 m 안(한 구간 약 70 m)에서 다르다. 출처 두 줄은 `credits.json`에 `map-layers` 꼬리표로 두고 장면 credits와 안내창에서는 거르며, 행정구역을 켜면 안내창 출처, 패널 출처 줄, 내보낸 PNG의 띠와 iTXt에 더한다.
- 보류: 법정동·리(가는 선)는 로그인·키 없이 받고 가공본 재배포가 허락되는 공개 자료를 얻지 못해 빈 배열로 두었다(`legal`, `legalLines`; 코드 경로는 준비됨). 후보와 거부 이유는 [data/README.md 행정구역 경계](../data/README.md)에 옮겼다. 사용자가 국가공간정보포털에서 직접 받아 주거나 다른 공개 링크를 알려 주면 선별본과 장면 파일만 바뀐다. 사용자가 2026-12-19에 정했다: 지금은 행정동만 두고 법정동·리 가는 선은 나중에 더한다(이번 가지에서 건드리지 않는다).
- 확인: `public/scene`은 dev(6a6d08b)와 md5 비교에서 `manifest.json`과 새 `boundaries.json`만 다르다. 나무 파일(`trees.bin.gz`, `valley.bin.gz`, `valley-low.bin.gz`)은 바이트까지 같고 나무 코드·자료·시험은 건드리지 않았다. 모두 꺼진 기본 화면은 dev와 1440x900·390x844의 전경, 위에서, 타워, 물길, 역, 나들목, 21:00, 전망대 열여섯 장에서 모든 채널이 같다(다른 픽셀 0). 켰다 끄면 시작 그림과 픽셀 단위로 같다(`tests/map-layers.mjs`). 건물 흐림·층 마스크 복원, 반사와 그림자 무효화가 이 시험에 걸린다.
- 비용: 첫 적재는 색인 JS 81,430 → 85,503 B(+4,073 B 원본, gzip -9 31,558 → 33,168 B, +1,610 B)와 CSS 22,131 → 22,531 B(+400 B)다(버튼·배치 코드·아이콘·출처 두 줄·프레임 가드; gzip -9는 각 가지의 `npm run build` 뒤 `gzip -9c`로 `dist/assets/index-*.js`를 쟀다. 5차 수리 코드는 모두 지연 조각이라 이 수는 4차와 같고, 지연 조각 이름이 들어 있어 gzip만 몇 바이트 다르다), 새 파일 없음, 지연 조각은 `modulepreload`에 없다. plans는 크기까지 같고, parks와 district는 크기가 같지만 가져오는 이름이 달라 파일 이름의 해시만 바뀌었다. three는 +9 B, scene +4 B, simulation +12 B(내보내기 줄)이며 `index.html`은 같다. 켠 뒤 움직이는 프레임은 건물 흐림·땅 복사·선에 더해 깊이 패스(주 그림의 단단한 메시 전부, 위 규칙)가 든다. 전체 비용(세 레이어 모두 켬, 같은 시점의 끔 대비, 교통을 멈춘 같은 프레임): 데스크톱 전경 끔 600 호출·7.76 M 삼각형 → 켬 658 호출·10.16 M(+58 호출, +2.40 M), 휴대폰 전경 끔 573 호출·6.24 M → 켬 630 호출·8.10 M(+57, +1.85 M). 켠 데스크톱의 다른 시점: 타워 332·10.21 M, 물길 525·11.62 M, 역 364·10.50 M, 나들목 406·11.42 M, 산책 423·11.49 M, 차 따라가기 456·10.99 M(교통 상태에 따라 달라진다: 이전 재측정은 514·12.49 M), 드론 15 m 541·12.05 M, 35 m 540·12.04 M, 45 m 539·12.04 M, 80 m 551·12.11 M, 투어 491·12.39 M (휴대폰: 산책 313·9.53 M, 드론 35 m 458·10.20 M, 투어 401·10.24 M). 깊이 패스만 떼면 전경 +83 호출·+1.42 M, 산책 +92·+2.47 M, 드론 +93·+2.43 M이다(4차와 같다: 5차의 선 올림은 호출과 삼각형을 더하지 않는다. 잘린 차량의 두 번째 깊이 그리기는 열차가 시야에 있을 때만 몇 호출 더한다). 비용을 눌러 둔 방법: 색도 빛도 없는 재질 하나를 모든 메시에 덮어 쓰고(`colorWrite: false`), 그림자 갱신과 행렬 갱신을 끄며, 가장 삼각형이 많은 식생(나무 수관만 수십만)과 땅 덮개·투명·셰이더 재질은 아예 그리지 않고, 지형·타워 깊이는 `ground.depth`가 이미 그리므로 다시 그리지 않으며, 묶음(batch) 메시는 그대로 한 호출씩 쓴다. 층 비트 다시 매기기(`mark`, 2초마다 한 번)는 실제로 훑을 때 데스크톱에서 중앙값 0.3 ms(최대 0.7 ms), CPU 4배 늦춤에서 중앙값 0.9 ms(최대 3.1 ms)다(앞 문서의 0.05 ms는 틀렸다). 선 올림(5차, 6차)의 비용은 그리기가 아니라 CPU와 메모리다. 세 레이어를 모두 켤 때 움직이지 않는 가림 메시 49개(삼각형 1,806,463개; 전경에서 숨겨진 메시 12개가 들어 있다: 6차 재검토가 잰 이름은 barrier-trim, river-benches, catenary, music-rail, music-nozzles, park-bicycles, parked-sedan-close, parked-suv-close, parked-truck-close와 판 밖 양산시청역 출입구 메시 셋)를 훑는 데 데스크톱에서 합쳐 240 ms(조각 하나 최대 8.3 ms, 켜는 동안 8 ms 조각, 켠 뒤 프레임당 3 ms 한도)이고 CPU를 4배 늦춘 크롬(CDP `setCPUThrottlingRate` 4)에서 합쳐 약 0.9 s(903 ms, 조각 최대 9.9 ms)다. 선 리본을 바꿔 끼우는 데 데스크톱 도로망 6.8·행정구역 0.5·대중교통 1.6 ms, 4배 늦춤 27.2·2.0·6.9 ms(레이어당 한 번이고 프레임마다 한 레이어까지만 바꾼다), 올림 계산(`lifted`) 데스크톱 1.2·0.4·0.1 ms, 4배 늦춤 3.7·1.2·0 ms이며 `Field`를 만들 때 분리대 발자국 2,589조각을 얹는 데 도로망 +2 ms다. 메인 스레드에서 50 ms를 넘는 조각은 없다(4배 늦춤에서 레이어를 켤 때의 긴 작업 두 개는 이번 재측정에서 109·92 ms였고 5차 재측정은 88·94 ms, 4차 코드는 85·91 ms였다. 이 수리가 더한 계산은 위의 +2 ms뿐이다). 레이어를 눌러 '켬'이 되기까지(모듈을 불러 둔 뒤, 스캔 포함) 데스크톱 도로망 256 ms·행정구역 149 ms·대중교통 134 ms, 4배 늦춤 861·467·565 ms. 메모리: 표본·격자 도로망 6.84 MB(131,932 표본), 대중교통 3.96 MB(32,530), 행정구역 2.32 MB(5,023, 격자가 성김), 합쳐 13.1 MB이고 꺼도 다시 켤 때를 위해 남는다(6차에 표본마다 올림 위 면 높이와 분리대 올림을 더해 5차의 11.8 MB보다 늘었다). 헤드리스 크롬은 수직 동기에 묶여 GPU 시간은 측정하지 못했다.
- 그림: 모형 화면만(webp, EXIF·XMP·ICCP 없음): `verification/map-layers-desktop-day.webp`(15:00)와 `-desktop-night`(21:00), `-desktop-panel`·`-desktop-night-panel`(패널을 연 모습), 휴대폰은 `-phone-day`, `-phone-night`, `-phone-panel`, `-phone-night-panel`. 모두 15:00와 21:00 모형 화면이며 행정구역이 보이므로 SGIS·vuski 출처를 함께 밝힌다. 3차 수리(깊이 패스), 4차 수리(선 가림 규칙: 다리 상판 밑 선이 가려진다), 5차 수리(길 자기 가구 위로 선 올림, 밤 범례 견본)에서 여덟 장 모두 다시 찍었다. 선 올림 확인용 앞뒤 그림(모형 화면만, 위: 깊이 패스 켬, 아래: 끔)은 `verification/map-layers-clearance-toll.webp`(톨게이트, 선이 섬 위로 지나가고 캐노피 밑에서만 가려진다), `-clearance-daero`(양산대로 중앙분리대), `-clearance-toll-ne`(톨게이트를 북서쪽 끝에서)다.
- 수리(검토 뒤): 켜지 않은 채로 도는 `MutationObserver` 되먹임(같은 `hidden` 값을 다시 쓰던 것: 단추·이름표 덮개)을 값이 바뀔 때만 쓰고 같은 값 기록을 무시해 없앴다. 건물 흐림 전환의 마지막 걸음이 그려지지 않던 것(교통을 멈췄거나 교통 자료가 없을 때)은 `busy()`가 그 프레임에 전환이 움직였는지를 보게 해 고쳤다. 첫 경계 적재 중 켬·끔·켬이 리본을 둘 만들던 것은 슬롯마다 진행 중인 build 하나를 재사용하고 옛 메시를 장면에서 빼 고쳤다. 땅 가까운 시점의 선이 사람·가로등 위로 그려지던 것은 위 깊이 규칙으로 고쳤다. 휴대폰에서 굵기가 두 번 줄던 것은 `uPhone` 한 번으로 모았다. 닫힌 패널에서도 적재 실패를 안내창으로 알리고, 프레임 안 예외는 한 번 기록한 뒤 모든 레이어를 끄고 건물을 되돌린다. `boundaries.json`은 읽을 때 모양을 검사한다. (3차 수리) 프레임 예외 뒤에는 `abort()`가 '멈춤' 표시를 남기고 `set(id, true)`가 건물을 흐리지 않은 채 상태를 오류로 바꾸고 새로 고침 안내를 띄운다(전에는 다시 켜면 건물이 세션 끝까지 사라졌다). 그림 내보내기도 같은 가드를 지난다. 레이어를 처음 켤 때 셰이더를 먼저 컴파일해(1 px 대상에 한 번 그림) 실패가 그 레이어의 오류가 되고 전체 화면 대체로 번지지 않는다. 행정구역 출처 링크는 줄 번호가 아니라 URL로 고른다. 땅 가까운 시점은 40 m 문턱 대신 위 깊이 패스로 모든 높이에서 같게 보인다(산책, 차 따라가기, 드론 15·35·45·80 m, 투어, 디오라마 여섯 시점을 데스크톱·휴대폰 낮·밤으로 확인). (4차 수리) ① 두 레이어를 한꺼번에 처음 켜면 셰이더 오류 처리기(`renderer.debug.onShaderError`)를 await 사이에 바꿔 끼워 페이지 처리기가 새로 고침까지 사라졌다. three 0.187은 오류를 컴파일 도중이 아니라 첫 그리기에서만 알리므로 임시 처리기를 1 px 동기 그리기 둘레에만 두고 곧 돌려놓는다(`compile`). 셰이더가 한 번 실패하면 `shaderLog`에 남겨 다시 눌러도(three는 실패한 프로그램을 캐시에 두고 다시 알리지 않는다) 바로 오류로 남기며 새로 고침까지 유지한다. ② 프레임 예외 뒤 `abort()`가 이름표를 지우고(`labels.set([])`) `paint`는 레이어가 하나도 없으면 아무것도 그리지 않는다. 전에는 저장한 PNG에 행정동 이름이 남았다. ③ 선 가림 규칙을 허용 목록(사람·차·가로등)에서 위 '단단한 메시 전부, 식생·땅 덮개·흐려진 건물 제외'로 바꿨다(발전소, 체육센터, 홍보관 외벽과 IC 다리 상판 밑에서 보이던 선이 없어졌다). 다리 위 선은 상판 높이로 올렸다. ④ 걷기 중 가까운 사람(14 m 안) 몸 위에 이름이 앉지 않게 사람 화면 상자와 겹치는 이름은 숨긴다(`figures()`; 휴대폰 강변 산책 첫 장면에서 '양주동'이 머리에 앉아 있었다). ⑤ 시험: 두 레이어 동시 켜기와 셰이더 실패 유지(14), 예외 뒤 PNG가 처음 PNG와 같음(13; 재시도 두 번의 이름을 `first retry`, `second retry`로), 가리는 메시 규칙(15), 걷기 이름·사람 겹침(16), 다리 위 선 높이(`tests/map-layers.test.ts`). 33dc933에서 13, 14, 16은 실패한다(13: PNG 5,549 픽셀이 다름, 14: 페이지 처리기가 사라짐, 16: 이름 '양주동'이 사람 위).
- 수리(5차, 검토 뒤): ① 4차의 단단한 메시 전부 규칙이 길 자신의 낮은 가구(중앙분리대: 올림면 +0.2 m, 줄무늬 띠 0.28 m, 톨게이트 섬, 둑 시설, 가로등·바닥 기구 몇 곳)를 선 위로 두어 선이 사라졌다(양산대로, 170417861, 제방로, 금오로, 청운로, 톨게이트 연결로 등: 드론 12~20 m, 걷기, 차 따라가기, 투어). 4차 재검토의 위 방향 광선 시험(선 구간 중점 42,618개 대 가림 삼각형 125만 개)에서 선 위 0~0.5 m에 면이 있는 점이 279개(다리 묶음 250, 남양산 톨게이트 19, 둑 시설 5, 가로등 묶음 4, 분수 1)였다. 5차는 위 규칙대로 `clearance.ts`가 그 선을 면 위로 올린다. 같은 광선 시험(점 44,240개)에서 0~0.5 m는 5개, 0.5~1.5 m는 16개, 1.5~3 m는 45개가 남았다(아래 분류). ② 시험 `tests/map-layers.mjs` 15b: 선의 모든 꼭짓점과 구간 중점(88,545점) 위 0~0.5 m에 움직이지 않는 단단한 면이 없어야 한다. 허용 목록은 이유와 함께 6곳이다(다리 난간 위 0.74 m 가로막이 길 한가운데에 선 세 곳(6차에서 이 세 곳은 가로막이가 아니라 중앙분리대 끝 상자였음이 밝혀져 지웠다), 강 위 상판 밑 행정동 경계, 연결 램프 밑 경계, 톨게이트 부스). 306985f의 `src/layers`에서는 576점이 걸려 실패하고 5차 코드에서는 통과한다. ③ 깊이 패스가 잘림 평면을 무시하던 것(`occluders.ts`의 덮어쓰기 재질은 물체의 `clippingPlanes`를 못 따라 터널 입구에서 잘려 안 보이는 열차 부분도 선을 가렸다): 잘림 평면이 있는 메시(2호선 열차와 양산선 시운전 차량 42개 메시)는 층 비트 5로 따로 모아 같은 평면을 단 깊이 재질로 두 번째 그리기에서 그린다. 시험 15c(평면으로 반을 자른 상자 위의 선 한 장: 자른 쪽은 선이 보이고 안 자른 쪽은 가려진다)는 4차 코드에서 실패(자른 쪽 선이 가려짐)한다. ④ 식생 이름은 부분 문자열이 아니라 통째 이름이나 낱말로 맞춘다(`streets`·`trunk-streets`가 `tree`로 잡히던 것; 시험 `vegetation`은 `streets`, `trunk-streets`, 지어낸 `street-x`와 실제 식생 이름 17개). 이로써 `canopy-soffit`(타워 입구 캐노피 처마)는 식생이 아니라 캐노피로 선을 가린다. ⑤ 이름표: 사람이 가까이 있어 쉬지 않고 다시 보던 확인이 목록이 비면 멈춰 사람 위에 숨은 이름이 카메라가 움직일 때까지 숨어 있을 수 있었다. 마지막 사람이 떠난 뒤 한 번 더 확인한다. `figures()`는 지난 프레임의 카메라 행렬을 쓰던 것을 먼저 갱신한다. ⑥ 패널 범례 견본은 낮·밤 두 색을 갖고 밤에는 선의 밤 색을 따른다(행정동 견본이 밤에도 검었다. 시험 5: 낮 `rgb(16, 40, 44)`·밤 `rgb(243, 246, 242)`, 도로망·버스 견본 포함). ⑦ 줄 리본을 만드는 `geometry`는 숫자 배열 대신 형 배열을 쓰게 해 바꿔 끼우는 시간을 반으로 줄였다.
- 확인(5차, d6a80fb 대비): 빌드, pytest 197개, sim 454개(`tests/map-layers.test.ts` 12개: 식생 이름, 선 올림 두 개), prettier, 브라우저 43개 모두 통과. `public/scene`의 모든 파일이 dev와 md5까지 같고 다른 것은 `manifest.json`과 새 `boundaries.json`뿐이다(`trees.bin.gz`, `valley.bin.gz`, `valley-low.bin.gz`도 같다). `src/world`와 나무 코드·자료·시험은 d6a80fb와 같다. 모두 꺼진 기본 화면은 dev(d6a80fb)와 1440x900·390x844의 전경, 위에서, 타워, 물길, 역, 나들목, 21:00, 전망대 열여섯 장과 PNG 내보내기에서 다른 픽셀이 0이고 HUD 상자도 같다.
- 5차 수리 뒤에 남은 선 위 면의 분류(0~3 m 위에 움직이지 않는 면이 있는 선 점, 모두 정말 길 위나 앞에 선 구조물): 다리 묶음 상판(0~3 m 위: 중앙고속도로지선 275739730·275739734 고가가 x 523~715, z −324~−215 구간의 도로 위를 지나 도로 선 위 1.5~2.8 m(4.8~6.7 m는 그 고가의 모형 y(표고 − 7)이지 높이가 아니다. 상판은 아래 보행로 490344076 위 약 2.4~2.8 m다), 같은 고가 둘레의 보행교 490344079·490344080·490344068·659909179·892174895, 연결 램프 661090806이 지나는 행정동 경계, 삽량교 둘레 강 위 낮은 상판 밑 경계 — x 555~715, z −324~−246의 0.5~3 m 점은 길 자신의 램프나 상판이 아니라 다른 길(중앙고속도로지선) 상판이다: 아래 길의 선 점은 위 길 상판보다 약 2.4~2.8 m 낮다. 위 길의 모형 y가 4.8~6.7 m라는 것은 높이가 아니다); 남양산 톨게이트 구조물(부스·계단·캐노피, 선이 부스 안을 지나는 몇 점); 분수 공원 건물 껍질 `fountain-shells`(선 위 1.9 m); 가로등 묶음 `road-hardware`(선 위 1.0 m의 기둥 한 점). 4차(앞)와 5차(뒤)의 점 수: 0~0.5 m 279 → 5, 0.5~1.5 m 14 → 16, 1.5~3 m 42 → 45(선이 올라 위 면과의 거리가 줄어든 점이 더해졌다).
- 수리(6차, 재검토 뒤): ① 가드레일 중앙분리대(살대 rail·그물 mesh·말뚝 posts·울타리 fence, 삽량로 옆 `sapRoad`의 분리대, 금오로 `geumoRoad`의 관 분리대)는 말뚝·덮개·끝 상자 때문에 그 길 자신의 선을 가렸고, 5차의 면마다 올림은 말뚝 하나마다 0.65 m 올랐다 내려갔다(짧은 올림 116곳). 이제 `src/layers/medians.ts`가 분리대 띠(`median()`과 같은 `marks.median` 행과 `roadFrame`, 손수 만든 두 길은 `axis()`와 자료 파일의 구간) 발자국 2,589조각을 만들고, `Field`가 발자국 안을 지나는 모든 레이어의 선(도로, 버스, 양산대로를 따르는 행정동 경계)을 도로면 위 분리대 실제 꼭대기 +0.06 m로 한 번에 올린다(말뚝 0.75, 울타리 0.83, 살대 0.88, 그물 1.3, 삽량로 옆 1.09, 금오로 1.04 m. 선이 도로면 −0.5~+0.6 m에 있을 때만 올리므로 위 상판의 선은 올리지 않는다). 양 끝 밖 2.5 m는 경사로 이어 끝 상자(띠 안에 있다)를 지나지 않는다. 일반 올림에는 올린 높이 위 0.3 m 안에 다른 면이 더 있으면(구조물이 위로 계속되면) 올림을 버리는 규칙을 더했다(톨게이트 연결로 37377941의 (316.3, 318.8) 같은 곳은 부스가 선을 가린다). 판단: 걷기(눈높이 1.8 m), 차 따라가기 높이(3 m), 드론 12 m·20 m에서 분리대 위로 선이 하나의 이어진 띠로 지나가고 끝에서 도로면으로 내려오며 말뚝마다 튀지 않는다. 그래서 대체안(얇은 가림을 깊이 패스와 올림에서 빼기)은 쓰지 않았다: 그 방법은 `bridges`·`barrier-trim` 같은 합쳐진 묶음을 쪼개거나 걸러 낸 색인을 따로 만들어야 하는데, 띠로 올려도 모든 시점에서 읽히기 때문이다. 확인 그림 `verification/map-layers-clearance-daero.webp`는 양산대로 가드레일 구간(s 380 둘레, 드론 14 m)에서 다시 찍었다(위: 깊이 패스 켬, 아래: 끔). 43a4b25(5차)에서 새 시험 15b는 선 위 0~0.5 m에 면이 있는 점 543개(176곳)와 짧은 올림 136개(133곳)로 실패하고(43a4b25 그대로는 15b와 15e가 `f.level is not a function`으로 먼저 실패한다. 이 수와 아래 15e의 시간 초과는 `level = lift` 심을 끼워 잰 것이다), 6차 코드에서는 81개(15곳)와 22개(22곳)로 허용 목록 안에서 통과한다. ② 시험 15b를 바꿨다: 숨은 메시까지 모든 움직이지 않는 가림 메시(`occluders.statics()`, 49개, 삼각형 1,806,463개, 전경에서 숨겨진 12개 포함)를 점 636,980개(모든 레이어 선, 구간 안 0.25 m마다)에 놓고, 허용 항목은 층·길(경계는 두 구역 코드)·중심·반지름 2.5 m 이하·이유로 적으며, 0.5 m 이상 3 m 이하의 짧은 올림도 센다. 0.74 m 가로막이라 부르던 세 항목(허용 목록의 `bridges` 세 곳)은 분리대 끝 상자라 지웠고, 남은 것은 톨게이트(부스, 섬의 계단식 덮개, 볼라드 덮개), 강둑·램프 밑 행정동 경계, 다리 끝 경사, 가장자리 강철 레일 등 12곳과 짧은 올림 22곳이다(각 이유는 시험에 있다). ③ `set()`의 올림·건물 흐림·표시 처리가 던지는 예외를 build·compile처럼 잡아 상태를 오류로, 목표를 0으로 돌리고 다시 던져 패널이 안내 글을 보이게 했다(전에는 행이 영원히 '불러오는 중'이었고 세 번째 누름이 '켬'이라 읽었다). 시험 15d는 5차 코드(43a4b25)에서 시간 초과로 실패한다. ④ `Field`: 위치 없는 메시는 `n = 0`으로 훑지 않고, `step`이 메시마다 예외를 잡아 이름과 함께 한 번 기록하고 그 메시를 끝난 것으로 표시해 계속한다(올림은 꾸밈이라 한 메시 때문에 프레임 가드가 모든 레이어를 끄면 안 된다). 개수 0인 `InstancedMesh`는 끝난 것으로 본다(주차 차량 세 `-close` 메시가 타워 원점에 차체 한 대를 얹던 것). `tests/map-layers.test.ts`에 위치 없는 메시 뒤의 올바른 판이 여전히 올라가는지, 개수 0 메시, 위로 계속되는 구조물, 분리대 하나의 띠를 더했다(15개). ⑤ 멈춘 화면 다시 그리기: `ribbon.replace()` 뒤 `dirty`를 세워 바꿔 끼운 선이 카메라가 움직일 때까지 안 그려지던 것을 고치고, `occluders.mark()`를 `sync()`에서도 불러(`mark`는 비트·정적·잘림 목록이 바뀌었는지 돌려준다) 2초 안에 새 메시가 표시되고 올려지게 했다. 바뀐 때만 다시 그리므로 정착한 화면은 2초마다 그려지지 않는다. 시험 15e(줄인 움직임, 시뮬레이션 멈춤, 선 위 0.3 m 판이 새로 생김: 2초 안에 올려지고 그려진 지오메트리가 올린 것이며 5초 동안 다시 그린 횟수 1 이하)는 5차 코드에서 시간 초과로 실패한다. ⑥ 그 밖: 켜는 도중 껐거나 중단된 뒤에는 스캔 반복이 멈춘다(전에는 4배 늦춤에서 약 450 ms 더 훑었다). 리본이 이미 있는 레이어도 훑는 동안 '불러오는 중'이라 두 번째 누름이 끄기다. 레이어 셋을 켠 한 프레임에 한 레이어의 선만 바꿔 끼운다. 범례 견본은 낮밤 전환 대신 선과 같은 섞임(`--ml-night`, 0~1)을 따른다(19:30의 선 섞임 0.25에서 견본도 섞인 색; 시험 5). ⑦ 시각 확인 두 곳: 170417861 다리 먼 쪽 가장자리에서 선이 안 보이던 곳(드론 12 m)은 길 자신의 가구가 아니다. 깊이 패스를 끈 화면과 견준 자홍 픽셀은 먼 가장자리 줄무늬 가로막이(0.74 m, 카메라 쪽에 선 것) 뒤로 숨는 선이고, 15b는 그 둘레 어느 선 점 위 0.5 m 안에서도 면을 찾지 않는다(가로막이가 선 위에 서 있지 않다). 바로 위 22 m에서 보면 가장자리 선이 가로막이 저쪽에서 보인다. 그래서 올리지 않고 앞에 선 가로막이가 가리는 것으로 둔다. (-181, -191)과 (-185, -192) 제방 계단은 바로 위에서 보면 점선이 계단 위를 이어서 지난다. ⑧ 역 범례 견본의 '역'은 2호선 색 테두리 하나인데, 판 안의 역은 남양산역 하나(2호선)뿐이라(시험 7) 양산선 역의 견본을 따로 두지 않았다. 판 안에 양산선 역이 생기면 `transitStrokes`가 이미 그 선 색으로 그리니 범례만 더하면 된다.
- 확인(6차, d6a80fb 대비): 빌드, pytest 197개, sim 457개(`tests/map-layers.test.ts` 15개), prettier, 브라우저 43개 모두 통과. `public/scene`의 모든 파일이 dev와 md5까지 같고 다른 것은 `manifest.json`과 새 `boundaries.json`뿐이다(`trees.bin.gz`, `valley.bin.gz`, `valley-low.bin.gz`도 같다). `src/world`와 나무 코드·자료·시험은 d6a80fb와 같다. 모두 꺼진 기본 화면은 dev(d6a80fb)와 1440x900·390x844의 전경, 위에서, 타워, 물길, 역, 나들목, 21:00, 전망대 열여섯 장과 PNG 내보내기에서 다른 픽셀이 0이고 HUD 상자도 같고 레이어 요청도 없다. 첫 적재는 색인 JS 81,430 → 85,503 B(gzip -9 31,558 → 33,168 B), CSS 22,131 → 22,531 B(gzip 5,716 → 5,806 B)이고 5차와 같다(6차 코드는 모두 지연 조각이다: `mapLayers` 40,320 B, `panel` 7,432 B, CSS 4,676 B). 호출·삼각형은 5차와 같다(데스크톱 전경 끔 600·7.76 M → 켬 658·10.16 M, 휴대폰 573·6.24 M → 630·8.10 M. 깊이 패스와 선 그리기는 바꾸지 않았다). 독립 광선 시험(숨은 메시까지 모든 움직이지 않는 가림 메시 49개 대 선 점 650,767개, 구간 안 0.25 m마다)에서 선 위 0~0.5 m에 면이 있는 점은 47개(11곳: 톨게이트 4곳, 가장자리 강철 레일 2곳, 다리 묶음 3곳, 가로등 묶음 1곳, 강변 벤치 1곳)이고 0.5~1.5 m는 202개(다리 묶음 156, 톨게이트 35), 1.5~3 m는 660개(다리 묶음 629, 분수 껍질 18, 벤치 9, 톨게이트 9)다. 5차 문서의 같은 계급 수 5·16·45개는 구간 중점만 센 것이고, 같은 점(구간 중점 44,986개)만 세면 지금은 9·15·45개다.
- 알려진 한계(열린 항목): ① 이름은 화면 위 글자(DOM)라 단단한 구조물 위에도 뜬다(지도 이름표의 관례로 둔다. 나중에: 단단한 구조물이 이름의 닻을 덮으면 숨기기). 걷기 중에는 가까운 사람 몸 위만 피한다. ② 방음벽 기둥과 아랫단은 가로등과 같은 `road-hardware` 묶음에 있어 가로등처럼 선을 가린다(나누려면 세계 코드를 바꿔야 해서 지금은 받아들인다. 유리판은 가리지 않는다). ③ 약한 휴대폰의 실제 GPU 비용은 재지 못했다(헤드리스 크롬은 수직 동기에 묶인다). ④ 늦게 불려 온 메시는 다음 층 비트 갱신(최대 2초) 뒤에야 선을 가리기 시작하고, 선 올림도 같은 때 조각으로 따라온다(6차부터 멈춘 화면도 그때 다시 그려진다). 메시가 없어져도 올림은 남는다(선이 조금 높을 뿐이다). ⑤ 선 올림은 1 m 표본 사이 구간과 면의 겹침을 보고, 시험은 선 위 0.25 m마다 잰다(그보다 좁은 가구는 재지 않는다). ⑥ 선 위 0.7 m보다 높은 구조물(부스, 기둥, 벽, 다리 상판)은 선을 가린다(길 자신의 가드레일 분리대는 6차부터 한 물체로 올린다). 도로 가장자리 강철 레일과 난간 받침처럼 선이 그 위를 지나는 짧은 올림 몇 곳은 허용 목록에 이유와 함께 적어 두었다(15b). 그 밖: 흐려진 건물은 그림자와 반사에서 빠지고 레이어가 켜진 동안 건물은 클릭 선택에서 빠진다. 상가 단지 포장은 건물과 같은 묶음이라 함께 흐려진다. 선은 판 가장자리(±1000 m)에서 잘려 양산시청역은 안 나온다. 정류장 이름은 확대 0.5 px/m부터다. 이름은 화면 위 글자(DOM)라 지형 말고는 가려지지 않는다: 시설 외벽 앞에서도 이름이 벽 위에 뜨고, 걷기 중에는 가까운 사람 몸 위만 피한다. 유리 방음벽의 기둥과 아랫단은 가로등 묶음에 섞여 있어 선을 가리지만 유리판은 가리지 않는다. 층 비트는 2초마다 다시 매기므로 새로 불려 온 메시가 선을 가리기까지 최대 2초 걸린다. 시각 규격에서 의도해 바꾼 것: 테두리 불투명 1.0, 터널은 색 섞기, 흐림은 한 재질, 행정동은 4개(규격의 본양산은 옛 이름).
- 6차 검토 뒤 남긴 것: 6차 검토에서 화면 확인과 오류 경로 점검(랏코)은 통과했고, 재검토와 외부용병 검토는 아래 ①~③ 때문에 실패했다. 사용자가 "6차까지만 해"라고 해서 7차 수리 없이 2026-12-20에 `dev`에 합쳤다. 모두 레이어를 켰을 때만 보이는 겉모습이나 시험·문서 보강이고, 꺼진 화면은 dev와 픽셀까지 같다. ① 말뚝(`posts`) 분리대 띠: `posts`는 3 m마다 선 폭 0.09 m 탄성 말뚝인데 띠가 연속된 벽처럼 선을 길 위 약 0.8 m로 띄우고 띠 양 끝 경사에서 꺾인다(신주로 668874502, 삽량로 130211348, 170472153; 띠 7개, 411 m, 표본 150개. 외부용병 그림은 띠를 끈 같은 화면에서 선이 길 위에 놓이고 말뚝이 선을 거의 가리지 않음을 보인다). 고칠 것: `src/layers/medians.ts`의 `TOP`에서 `posts`를 빼면 면마다 올림과 `over` 규칙이 말뚝을 다룬다(띠를 끈 측정에서 새 짧은 올림은 생기지 않았다). 그리고 긴 올림 밑에 이어진 면이 없으면 실패하는 띄움 검사를 시험에 더한다. 울타리(`fence`, 0.83 m, 가는 관 셋)와 금오로 관 분리대의 띠도 맨 위 관보다 약 0.3 m 떠 있다(띠가 없어도 관 사이로 선이 보인다). 이 둘은 같이 다시 볼 만하다. ② 시험 15b: 허용 목록의 두 이유가 틀렸다. 490344080 (927.6, −231.5)와 1446179077 (930.2, −237.2)는 1500221270의 울타리 분리대가 아니라 고가 도로 473814346의 살대 분리대(s≈12, s≈18)를 비스듬히 건너는 곳이다. 1446179077의 1.17 m는 보행로가 도로면보다 0.23 m 낮아서다. 또 15b는 3 m 칸마다 첫 점만 허용 반경과 견주므로 칸의 모든 점을 견주게 고친다. 15b는 전경의 정적 메시 49개만 본다(걷기에 들어가면 92개. 지금은 늘어난 메시가 선 근처를 가리지 않음을 광선 시험으로 확인했다). ③ 시험 15e는 `ribbon.replace()` 뒤 다시 그리기를 지키지 못한다(`mapLayers.ts`의 그 `dirty = true`를 지워도 통과한다. 표시 변화가 같은 프레임에 다시 그리기를 일으키기 때문이다). 늦은 훑기가 여러 프레임에 걸치도록 큰 메시를 함께 넣고, 바꿔 끼운 뒤의 그리기를 확인하게 고친다. 다음 넷을 지키는 시험도 없다: `Field.step`의 메시별 예외 잡기, 끈 뒤 훑기 멈춤, 다시 훑는 동안의 '불러오는 중', 한 프레임 한 교체. 코드는 넷 모두 맞게 동작함을 재검토가 확인했다. 단위 시험 '훑을 수 없는 메시는 한 번 보고되고 다음 메시는 훑는다'는 던지는 메시가 없어 늘 통과한다. ④ 지금 자료로는 생기지 않는 오류 경로(랏코): 행이 없는 분리대 하나가 있으면 띠 만들기가 실패해 세 레이어가 모두 같은 안내 글로 켜지지 않는다. 띠는 한 번 만들어 실패하면 기록하고 빈 띠로 두어야 한다. 또 세계 코드가 분리대를 그리지 않는 길(`transport.ts`의 강변·터널·얹힌 길·계단·`sapMain`·`busStreet`)은 띠에서도 빼야 한다. 그 밖에 프레임 안의 교체 실패는 모든 레이어를 끄고(레이어마다 잡을 것), 띠 표면 높이가 NaN이면 그 선 조각이 사라진다(`Number.isFinite` 검사). `Field.medians()`는 `dirty`를 세우지 않는다(다른 면이 세워 주어 지금은 해가 없다). ⑤ 범례 견본은 `color-mix()`만 쓰므로 Chrome 111·Safari 16.2보다 옛 브라우저에서는 투명해진다(`@supports`로 낮·밤 색을 대신 줄 것). ⑥ 그 밖의 관찰: 다른 길의 띠가 그 위를 건너는 선을 작은 천막처럼 올린다(보행로 490344080·1446179077과 도로 661090810이 473814346 살대를, 659444611이 668874502 말뚝을 건넌다). 선 올림은 높아지기만 하고 메시가 사라져도 남는다. 그래서 걷기에 들어간 적이 있는지에 따라 타워에서 600 m 밖 도로 표본 87개가 다르다. 셰이더는 선을 원근에서는 거리에 비례해(0.9988배, 200 m에서 약 0.24 m), 정사영에서는 2 m만큼 카메라 쪽으로 당긴다. 그래서 무엇이 선을 가리는지가 카메라 방식에 따라 조금 다르다. 흐려지지 않는 손으로 만든 구조물(열병합 발전소, 체육센터, 시청역 바깥, 상가 앞면)은 건물이 흐려질 때도 선을 가린다(설계 선택). 휴대폰에서 레이어를 켰다 끈 뒤 타워 시점은 '전망대에서 보기' 단추의 눌린 색만 다르다. 역 시점의 차이(5,681 px)는 저장해 보지 않았다. 170417861 다리 먼 쪽 가장자리 선은 낮은 시점에서 0.74 m 줄무늬 가로막이 뒤로 숨는다(바른 가림). 양산대로 s 400 말뚝 덮개 한 곳의 선에 작은 홈이 보인다(드론 3 m).

### M4 · 나무 모양 시드

- 까닭: `forest()`가 모든 나무의 모양(수관 높이·너비·방향·색·밝기)을 `random(152)` 한 줄기에서 버킷 순서대로 뽑았고, 계절 색은 배열 번호로 시드했다. 그래서 길 작업이 절차 나무(종류 0~2)를 바꾸기만 해도 기록이 같은 종류 3~10 나무 101그루와 계곡 나무 17,008그루의 모양이 바뀌었다. 054a31b와 09b0d24의 `trees.bin.gz`(절차 나무 39,451 대 39,446, 종류 3~10은 100그루가 같고 한 그루만 y가 −55에서 −56 cm)를 옛 코드로 비교하면 수관 폭이 71그루에서 달라지고(비 0.70~1.41, 15 % 넘게 28그루) 여름 색이 71그루, 계절 색은 101그루 모두 달랐다.
- 내용: 나무 모양은 이제 자기 기록 (x, z, 종류)에서만 나온다. 키를 `fmix32`(murmur3 마무리)에 세 번 통과시켜 기존 `random()`에 넣고, 목적마다 소금(모양 1, 계절 2, 계곡 전나무 3)을 달리해 나무 하나당 줄기를 따로 쓴다. 높이와 y는 키에 넣지 않아 크기만 바뀐 나무는 모양을 지킨다. 범위, 팔레트, 뽑는 순서와 횟수는 그대로이고 [`src/world/treeLook.ts`](../src/world/treeLook.ts)에 순수 함수로 모았다. 나무의 위치·종류·크기, 자료 파일, 파이프라인, 기존 나무 시험, `public/scene`, `data/overrides`는 건드리지 않았다. 모든 나무의 모양이 한 번 바뀐다(사용자 승인 2026-12-19).
- 증명: 같은 코드에서 두 `trees.bin.gz`를 번갈아 띄워 네 계절 모두 비교하면, 새 코드는 종류 3~10 101그루의 행렬과 색이 같고(한 그루 y 0.01 m만 다르다) 계곡 17,008그루도 같으며, 옛 코드는 모양 71그루, 여름 71그루, 봄·가을·겨울 101그루가 다르다. 데스크톱과 모바일 계곡 나무도 이제 같은 모양이다. 분포는 옛 코드와 견준 칸별 최대 차이가 수관 비율 0.55 %p, 전나무 색(n 11,383) 1.55 %p, 산울타리 색(n 3,252) 2.43 %p, 금색(n 3,252) 1.14 %p다. 산울타리는 과제가 정한 2 %를 넘지만 표본 잡음 약 2.1σ 안이라서 작은 팔레트(전나무·산울타리·금색)에는 4.5σ 한도(산울타리 5.24 %p)를 쓴다. 겹치지 않는 무작위 기록 60만 개에서도 팔레트 고르기에 치우침이 없어(χ² 정상) 이 한도를 받아들였다. 계곡 전나무 비율은 0.2837(옛 0.2822), 이웃 0.1 m의 첫 값 상관은 |r| ≤ 0.009다. 시험은 [`tests/tree-seeds.test.ts`](../tests/tree-seeds.test.ts)(다른 기록을 넣고 빼고 뒤집어도 모양이 그대로: 옛 코드에서 43,672개 중 43,672개가 달라져 실패)와 [`tests/tree-looks.test.ts`](../tests/tree-looks.test.ts)(분포, 전나무 비율, 이웃·같은 나무 상관은 `treeLook`·`seasonLook`의 결과로 재고, `forest()`와 `extend()`의 계곡 17,008그루도 `valleyFir`·`treeLook`과 맞춰 본다; 역 앞 광장 규칙(계곡 81그루, 수관 4.47~6.79 m)도 본다; 마무리 함수를 빼면 이웃 상관으로, 계절 줄기가 모양 줄기와 같으면 같은 나무 상관 r = 1.00으로, 계곡 전나무 판정을 모양 줄기로 하면 `extend()` 일치와 같은 나무 상관으로, 광장 경계를 미터로 견주면 광장 시험으로 실패)다. 빌드, pytest 187개, sim 423개, 브라우저 검사 42개, prettier 모두 통과했고 `trees.mjs`의 그리는 삼각형·근경·중경 수는 054a31b와 같으며 첫 화면까지 걸린 시간도 같다(3.7 s대). 그림은 [전경](verification/m4-tree-seeds-overview-summer.webp), [숲 여름](verification/m4-tree-seeds-forest-summer.webp)·[봄](verification/m4-tree-seeds-forest-spring.webp), [신주로 가을](verification/m4-tree-seeds-sinju-autumn.webp), [금오13길 겨울](verification/m4-tree-seeds-geumo13-winter.webp), [계곡](verification/m4-tree-seeds-valley-summer.webp)(왼쪽 전, 오른쪽 후)이고, 다른 나무 목록에서도 신주로 나무가 그대로인 비교는 [새 코드](verification/m4-tree-seeds-proof-new-code-sinju-autumn.webp)와 [옛 코드](verification/m4-tree-seeds-proof-old-code-sinju-autumn.webp)에 있다. 시작 화면 그림(`overview*.webp`, `og.jpg`)은 `public/scene`을 바꾸지 않는 조건이라 다시 찍지 않았다. 열린 항목: 시작 화면 그림이 옛 모양이고(열었을 때 척도에서 수관당 1~3 px 차이), 길 작업 때 파이프라인이 절차 나무의 종류를 다시 뽑으면(두 커밋 사이 1,160그루) 그 나무들은 여전히 바뀐다.

## M4 · 모바일 디오라마 조작 성능

2026-12-20 · 한 손 회전과 두 손 확대·이동 중 끊김을 줄였다. [회전 중](verification/m4-mobile-gesture-orbit.webp) · [손을 뗀 뒤](verification/m4-mobile-gesture-end-orbit.webp) · [확대 중](verification/m4-mobile-gesture-pinch.webp) · [가로 화면에서 이동](verification/m4-mobile-gesture-wide-pan.webp)

- 두 손가락 위치를 프레임마다 한 쌍으로 읽는다. 손가락 하나가 먼저 움직인 순간의 거리를 배율에 반영하던 중복 계산을 줄였다. 손을 떼기 전에 마지막 입력까지 반영한다.
- `src/world/mobileBoard.ts`에서 넓은 구역을 차지하는 건물과 도로의 삼각형 인덱스를 처음 한 번 128 m 구역과 크기로 정렬한다. 세 꼭짓점을 포함하는 경계로 화면 밖을 거르고 가까운 그리기 구간을 묶는다. 원래 위치·색·법선 버퍼를 공유하고 정렬 후에 클릭 판정용 인덱스를 만든다. 투명체와 여러 객체가 공유하는 지오메트리는 제외한다.
- 기존 모바일 판정(처음 너비 740 CSS 픽셀 미만 또는 터치 등 `pointer: coarse` 장치)을 따른다. 디오라마를 드래그하거나 시점이 전환되는 동안 작은 면을 덜 그리고 기존 저사양 수목 단계를 사용한다. 3D 해상도 배율 상한은 일반 1, 저사양 0.83이고 총 54만 픽셀 이내다. 조작 버튼과 글자 해상도는 그대로다. 그림자 갱신과 새 상세 구역 요청은 동작이 끝날 때 재개한다.
- 정지 시 원래 배율과 세부 묘사를 복원한다. 일시정지·터치 취소에도 마지막 프레임을 다시 그린다. 그림자를 새로 그릴 때는 화면 밖 물체도 포함하며 사진 저장 전에는 해상도를 복원한다. 낮에는 빛이 0인 창문 주변 가산 조명을 건너뛴다.
- 정지 화면 검증은 Chrome 390 × 844, DPR 3에서 진행했다. 전경·타워·남양산역·평면도·타워 근접·야간을 각각 같은 프레임에서 구역 선별을 켜고 끈 두 번의 렌더링으로 비교했다. 여섯 장면의 RGBA 차이는 모두 0이었다. 이는 같은 빌드에서 선별이 보이는 면을 누락하는지 확인한 결과다.

### 재현 방법

1. `npm run dev -- --port 5187`로 개발 서버를 띄운 뒤 `node tests/mobile-gestures.mjs`를 실행한다. `WIDE=1`은 가로, `SHOTS_PREFIX=mobile-`은 캡처, `REPORT=work/mobile.json`은 측정값 저장 옵션이다. 수정 전 버전은 `BASELINE=1`로 새 성능 기준을 제외한다. 시간 비교 때는 캡처를 끈다.
2. 에뮬레이터용으로 `npx vite build --mode test --outDir work/bench` 뒤 `node tests/serve.mjs`를 실행한다. iOS에서 `http://127.0.0.1:5189/__qa?gestures&name=ios-gestures`를 열고 Android에서는 호스트를 `10.0.2.2`, 이름을 `android-gestures`로 바꾼다. `work/probe`에 기록한다. 이 검사는 카메라 경로를 재생하며 실제 터치 처리는 위의 Chrome 검사에서 별도로 확인한다.

### 측정 결과

Chrome에서 390 × 844, DPR 3으로 터치 이동 64회를 보냈다. 수정 전은 `ad926c9`이고 배포 중인 `64cbea5`와 실행 코드가 같다. 프레임별 삼각형 수와 주 장면 GPU 시간의 중앙값이다. Mac의 M5 Pro에서 모바일 화면과 입력을 모사했다.

| 동작 | 수정 전 삼각형 | 수정 후 삼각형 | 감소율 | 수정 전 GPU ms | 수정 후 GPU ms |
|---|---:|---:|---:|---:|---:|
| 전경 회전 | 3,940,634 | 2,006,556 | 49% | 4.52 | 3.97 |
| 두 손가락 확대 | 4,866,353 | 2,037,478 | 58% | 4.85 | 4.26 |
| 타워 회전 | 4,441,705 | 1,134,998 | 74% | 4.46 | 4.06 |
| 두 손가락 이동 | 4,462,796 | 1,234,552 | 72% | 4.15 | 4.59 |
| 전망대 근접 회전 | 4,250,226 | 935,517 | 78% | 4.25 | 3.31 |

- 두 손가락 이동 시 그리기 호출 중앙값은 227회에서 297회로 늘었다. 이 실행에서 GPU 시간 중앙값은 약 0.44 ms 늘고 95백분위는 5.60 ms에서 5.36 ms로 줄었다. 이동 36회로 곧바로 두 버전을 이어서 재검사했을 때 이동 중앙값은 4.95 → 3.98 ms, 확대 중앙값은 4.38 → 4.72 ms였다. 두 동작의 시간 개선은 일관되지 않았다. 삼각형 감소율을 프레임률 상승 폭으로 해석할 수 없다.
- iPhone 17e 시뮬레이터 Safari의 390 × 699 화면에서는 수정 후 다섯 동작 모두 평균 60 fps였다. 시작 직후의 컴파일·캐시 상태가 달라 첫 접속 시간은 비교하지 않았다.
- Android 36 Pixel 9 에뮬레이터에서 같은 Chrome 133, 412 × 790, DPR 2.625, SwiftShader 저사양 설정으로 비교했다. 수정 전후 평균 fps는 전경 회전 0.4 → 0.5, 확대 0.4 → 0.6, 타워 회전 0.4 → 1.2, 이동 0.5 → 1.2, 근접 회전 1.1 → 1.4였다. 소프트웨어 렌더링으로 동작당 5회 간격만 모았으며 여전히 매우 느리다. 브라우저 자동 업데이트와 에뮬레이터 종료로 중단된 실행은 제외했다.
- 빌드와 Prettier(src, tests), 지리 197개, 시뮬레이션·단위 459개, 기존 브라우저 스크립트 33개와 새 세로·가로 터치 검사가 통과했다. 정적 테스트 서버에서 TypeScript 원본을 가져오는 시작 화면 검사부터는 Vite 개발 서버에서 이어서 확인했다. `tests/resources.mjs`의 모바일·데스크톱 각 24회 모드 왕복 후 자원 수가 준비 직후와 같았다.
- 배포용 로컬 빌드에서 손가락을 움직이는 동안 PNG를 저장했다. 캔버스 너비가 604 → 390 → 604 픽셀로 변하고 PNG는 604 픽셀로 저장됐다. 실제 휴대폰에서 장시간 조작과 발열, 끊김은 추가 검증이 필요하다.

## M4 · 2026-12-20 · 갤럭시 A32의 지속적인 끊김

삼성 인터넷에서 손을 떼고 있어도 끊긴다는 제보를 받았다. 기존 저사양 모드도 조작이 끝나면 모든 세부 단계를 복원하고 교통이 움직일 때마다 도시 전체를 다시 그렸다.

- 모바일의 기종 문자열에 SM-A325 또는 SM-A326이 있거나 브라우저가 메모리 4GB 이하를 보고하면 첫 프레임부터 저사양 모드를 쓴다. 기종을 알 수 없는 삼성 인터넷에서도 처음부터 다중 샘플링을 생략한다. 안드로이드는 재생 중 50ms 초과 프레임마다 1점, 그 외에는 2점씩 차감해 8점이 되면 자동 전환한다. 같은 세션에서 직접 끄면 그 선택을 유지한다. 다중 샘플링은 WebGL 생성 시 정해져 스위치로 바뀌지 않는다.
- 모바일 저사양은 실시간 그림자를 끄고 화면을 최대 32만 픽셀, 디오라마 조작 중 18만 픽셀로 제한한다. 먼 나무는 기울인 잎 두 장으로 표현하고 작은 소품과 화면 밖 차량을 덜 그린다. 차량의 운행 계산과 선택한 차량은 유지한다. V02·V03의 배치와 검수 상태는 바꾸지 않았다.
- 시점이 고정된 디오라마와 전망대에서는 불투명한 도시의 색과 깊이를 저장한다. 교통, 신호, 물, 분수와 반투명 물체를 다시 그린다. 정지 시점의 배경 애니메이션은 약 20fps로 제한한다. 입력, 시간 변화, 계절 전환, 새 구역 로딩, 화면 회전에는 즉시 다시 그린다. 지도 레이어를 쓰거나 하루 재생 중이면 재사용하지 않는다.
- 기존 저사양 모드와 수정본을 PC Chrome 터치 환경(390 × 844, DPR 3)에서 비교했다. 아래는 프레임당 삼각형 수다. 고정 시점은 교통 재생 중 저장한 장면을 재사용하는 프레임, 조작 중은 같은 터치 경로의 중앙값이다. 차량 위치에 따라 조금씩 달라진다.

| 장면 | 수정 전 | 수정 후 |
|---|---:|---:|
| 전경 고정 | 3,808,806 | 188,522 |
| 타워 고정 | 1,533,446 | 29,612 |
| 전경 회전 | 1,964,130 | 1,412,952 |
| 두 손가락 확대 | 1,880,690 | 1,210,715 |
| 타워 회전 | 1,136,870 | 607,410 |
| 두 손가락 이동 | 1,206,528 | 632,724 |

전경 첫 그리기에는 약 147만 개가 필요하다. 화면을 저장하는 프레임에도 도시를 한 번 그린다. 위 수치는 A32 실측 FPS나 속도 향상률로 해석할 수 없다.

[전경](verification/m4-a32-all.webp) · [타워](verification/m4-a32-tower.webp) · [겨울 밤](verification/m4-a32-night.webp) · [가로 화면](verification/m4-a32-landscape.webp) · [전망대](verification/m4-a32-deck.webp)

- Chrome에서 `node tests/phone-budget.mjs`로 일반 그리기와 재사용 화면을 픽셀 단위로 비교했다. 버퍼와 뷰포트의 서로 다른 반올림 방식으로 인한 흔들림과 하늘이 전망대 앞을 덮는 현상을 수정했다. 기종을 숨긴 삼성 인터넷 문자열과 느린 프레임을 별도로 모의해 자동 전환과 수동 해제 유지도 확인했다.
- `LITE=1 FRAMES=20 node tests/mobile-gestures.mjs`로 회전·확대·이동·취소를 확인했다. 브라우저 검사는 개발 서버 또는 `--mode test` 빌드에 `APP_URL`을 지정한다. 남은 검증은 실제 A32 삼성 인터넷에서 장시간 재생, 터치 응답과 발열 측정이다.
- 사용자 요청으로 `e53a29b`를 `main`에 반영하고 [GitHub Pages 배포](https://github.com/mingi1178/yangsan-tower/actions/runs/50625158372) 성공을 확인했다. 운영 사이트의 HTML, `index-B3PI1Eay.js`, `scene-D73-CU_t.js`가 로컬 빌드와 바이트 단위로 일치했다. Chrome 터치 환경에서 삼성 인터넷 SM-A325N 사용자 에이전트를 설정하자 자동으로 저사양 모드가 켜지고 회전·확대·이동 시 캔버스 너비가 각각 384 → 265 → 384픽셀로 바뀌었다. 데스크톱은 일반 모드를 유지했다. 두 환경의 화면과 콘솔을 확인했고, 검증용 방문은 GPC를 켜서 통계에서 제외했다.

## M4 · 2026-12-20 · 삼성 인터넷 조작 중 앱 종료 대응

갤럭시 A32에서 회전·확대·이동 중 삼성 인터넷 자체가 종료된다는 제보를 받았다. 실기기 로그가 없어 원인은 확정하지 못했다. 브라우저의 캔버스 재할당과 그래픽 메모리 부담을 함께 줄였다.

- `src/phone.ts`에서 모바일이고 메모리 보고값이 4GB 이하이거나 A32 계열인 경우, 또는 기종 문자열이 가려진 안드로이드 삼성 인터넷에서 작은 리소스와 저사양 모드를 처음부터 적용한다. 저사양일 때 3D 화면은 픽셀 비율 최대 0.85, 최대 24만 픽셀이다. 손을 대거나 떼어도 버퍼를 다시 만들지 않는다. 실제 창 크기 변경이나 수동 화질 전환은 반영한다.
- 큰 캔버스 그림과 지표 이미지는 가로·세로를 절반으로 줄이고, 일반 색은 8비트로 압축한다. 주거 건물은 건물 단위로 묶음을 나눠 큰 임시 배열을 빨리 놓아 준다. 화질 전환으로 원본 리소스를 다시 만들지는 않는다. WebGL 복구 후에는 추가 화면 버퍼를 쓰지 않는다.
- Chrome 모바일 에뮬레이션(390 × 844, DPR 3, SM-A325N)에서 15회 조작 시 캔버스 너비·높이 속성을 다시 쓴 횟수가 60회에서 0회로 줄었다. 수정본에서는 45회 연속 조작 중에도 0회였고 WebGL 손실도 없었다. 첫 화면의 `bufferData` 누적 업로드는 180 → 155MB, `texStorage2D`를 RGBA 4바이트로 환산한 할당량은 241 → 96MB였다. 실제 프로세스 메모리, 앱 종료 원인, 기기별 FPS는 이 측정으로 판단할 수 없다.
- 빌드, 시뮬레이션 459개, `tests/phone-budget.mjs`와 `tests/mobile-gestures.mjs`를 통과했다. 기종이 가려진 조건에서 화면 방향을 네 번 바꾸고 WebGL 컨텍스트를 잃었다가 복구하는 시험도 통과했다. [타워](verification/m4-safe-a32-tower.webp) · [45회 조작 후](verification/m4-safe-crash-stable.webp). 남은 검증은 실제 A32에서의 재발 여부와 종료 직전 기기 로그 확인이다.
- [운영 배포](https://github.com/mingi1178/yangsan-tower/actions/runs/50626338331) 후 `3bc3246`의 로컬 빌드와 miniyangsan.kr의 HTML 및 주요 JS 두 파일이 바이트 단위로 일치했다. 운영 주소에서 Chrome으로 SM-A325N을 모사해 회전·두 손가락 확대·이동을 실행했다. 각 조작 전·중·후 캔버스 너비는 331픽셀이었고 크기 재설정과 WebGL 손실은 모두 0회였다. 데스크톱은 일반 화질로 시작했다.

## M4 · 그래픽 품질 슬라이더

2026-12-20 · 개발 브랜치에만 반영

- 시계 메뉴의 저사양 스위치를 5단계 슬라이더와 자동 버튼으로 바꿨다. [자동 3단계](verification/m4-quality-auto.webp) · [수동 1단계](verification/m4-quality-manual.webp)
- 드래그 중에는 단계와 눈금만 갱신한다. 손을 뗄 때 렌더링에 반영하고 브라우저에 기기 유형별로 저장한다. 자동 버튼을 누르면 저장값을 지우고 기존 기기별 자동 조절로 돌아간다. 모바일에서 그래픽 연결이 복구될 때 3단계 이상이면 수동 선택을 해제하고 2단계로 낮춘다.
- [설정표](../src/quality.ts)에서 A32 등 메모리 제약이 큰 기기의 3D 화면 상한을 단계별로 10만·16만·24만·32만·42만 픽셀로 제한한다. 모든 단계에서 실시간 그림자와 수면 반사를 끄고, 지도 조작 중에는 해상도를 유지한다. 일반 휴대폰은 4단계부터, 일반 데스크톱은 3단계부터 수면 반사와 더 세밀한 묘사를 사용한다.
- Chrome의 SM-A325N 모바일 에뮬레이션(390 × 844, DPR 3)에서 1~5단계 캔버스 너비는 214·271·331·384·440픽셀이었다. 여러 단계를 지나며 터치로 이동하는 동안 크기 속성 변경은 0회였고 손을 떼면 너비와 높이를 한 번씩 설정했다. 새로고침 후 선택 유지와 자동 복귀도 확인했다.
- 검증 명령은 `npm run build`, `npm run test:sim`(459개), `node tests/quality.mjs`, `node tests/climate.mjs`, `node tests/phone-budget.mjs`, `node tests/mobile-gestures.mjs`다. 실제 삼성 인터넷에서의 발열과 종료 여부는 미검증이다.

## M5 · 스마트폰 공통 메모리 절감

2026-12-20 · 개발 브랜치에서 검증

- Android, iPhone, 터치 중심 기기에 공통으로 적용한다. 가로로 시작하거나 기기 메모리 수치를 제공하지 않아도 동작한다. 터치 중심 태블릿도 대상이다. A32와 메모리 제약이 큰 기기는 기존의 고정 화면 버퍼와 낮은 화질 상한을 유지한다.
- [초기 설정](../src/phone.ts)에서 저장한 품질을 읽고, 큰 정적 이미지와 간판의 가로·세로 배율을 1~5단계에서 각각 31.25%, 37.5%, 50%, 62.5%, 75%로 정한다. 자동은 일반 모바일 75%, 제약 기기 50%다. 제약 기기는 수동도 최대 50%다. 간판 묶음은 작은 캔버스에 직접 그린다. 저장된 1~3단계에서는 모바일 MSAA를 요청하지 않는다.
- 해상도와 상세 구역 보관량은 단계 변경 즉시 반영한다. 큰 정적 이미지와 WebGL 생성 옵션은 다음 로딩에서 반영한다. 이미지 배율을 바꿨을 때만 안내가 나타난다. 조작 중에 도시 전체를 다시 만들지 않는다.
- 큰 정적 모델에서 0~1 범위의 색상은 8비트, 해당 범위의 텍스처 좌표는 16비트 정규화 배열로 저장한다. 위치와 반복 무늬의 범위 밖 좌표는 기존 정밀도를 유지한다. 주거 건물은 건물 경계에서 나눠 임시 배열과 32비트 인덱스 사용을 줄였다.
- [상세 구역](../src/world/tiles.ts) 보관 목표는 2·4·6·10·12개다. 가까운 구역이 더 많으면 모두 유지하고 범위를 벗어난 뒤 사용 시점이 오래된 순으로 정리한다. 이미 지나간 곳의 늦은 응답은 모델로 만들지 않는다. 구역별 형상과 간판은 해제하되 보도 재질과 자갈 원본은 공유한다. 보관 개수가 같아도 내용 변경을 감지해 정지 화면을 다시 그린다. 일반 화질과 경량 화질 사이를 전환할 때 사용하지 않는 반사 또는 정지 화면 버퍼를 축소한다.

### 첫 화면 비교

Chrome에서 iPhone 사용자 에이전트, 390 × 844, DPR 3, 메모리 정보 없음으로 맞춰 직전 개발판 `ef34ac1`과 비교했다. 단위는 100만 바이트다.

| 측정 항목 | 자동 변경 전 → 후 | 1단계 변경 전 → 후 |
|---|---:|---:|
| 장면의 지오메트리 배열 합계 | 251.8 → 216.6 | 251.8 → 216.6 |
| WebGL bufferData 누적 업로드 | 180.1 → 152.6 | 179.7 → 152.1 |
| texStorage2D 할당을 RGBA 기준으로 환산 | 256.1 → 171.9 | 240.0 → 66.2 |

세 지표는 합산하지 않는다. 실제 휴대폰의 프로세스 메모리나 최대 사용량을 나타내지 않는다. Chrome의 iPhone 13·Pixel 7과 WebKit의 iPhone 13 에뮬레이션에서 1단계로 16개 구역을 방문하고 첫 구역으로 복귀했다. 구역 중심에서 최대 2개, 중앙 경계에서 4개를 유지했고 구역 재생성 및 공유 재질 보존을 확인했다. [WebKit 화면](verification/m5-webkit-iPhone-13.webp) · [Chrome 화면](verification/m5-chrome-Pixel-7.webp)

- 재현은 개발 서버에서 `node tests/mobile-memory.mjs` 및 `WEBKIT=1 node tests/mobile-memory.mjs`로 한다. WebKit 검증은 Playwright WebKit 설치가 필요하다.
- 빌드와 시뮬레이션 461개, A32 조작·슬라이더, 일반 모바일 제스처, 시간 패널과 저장, 데스크톱·모바일 관람 모드 24회 왕복 자원 검증이 통과했다.
- 남은 확인은 실제 iOS Safari·Android Chrome·삼성 인터넷 장시간 탐색 중 메모리 최고치, 발열, 앱 종료 재발 여부다. 이번 변경에서 차량·보행자 수와 V02·V03 식생은 수정하지 않았다.

### M5 운영 배포

2026-12-20 · 사용자 요청으로 `main`을 `3bc3246`에서 `b30059a`로 갱신해 [GitHub Pages 배포](https://github.com/mingi1178/yangsan-tower/actions/runs/50630542291)를 완료했다. [미니양산](https://miniyangsan.kr/)의 HTML, 진입·장면·시뮬레이션 JS, CSS가 로컬 빌드와 일치했다.

- Chrome에서 SM-A325N 삼성 인터넷을 모사해 3단계 자동 시작, 회전·두 손가락 확대·이동 중 캔버스 너비 331픽셀 유지, 크기 속성 변경 및 WebGL 손실 0회를 확인했다.
- 1단계 변경 후 새로고침에서도 214픽셀을 유지했고 자동 복귀 시 3단계 331픽셀로 돌아왔다. 데스크톱에서는 자동 5단계로 시작했다. 두 환경 모두 콘솔 오류가 없었다. 실기기에서의 앱 종료 재발 여부는 확인하지 못했다.

- 2026-12-20 · 개발판에서 그래픽 품질 슬라이더 양끝을 저사양·고사양으로 변경했다. 빌드 후 Chrome에서 [320px 화면](verification/m5-quality-label-320.webp)과 390·844·1440px 너비에서 문구가 잘리거나 겹치지 않음을 확인했다.

### 스마트폰 기본 품질 2단계

2026-12-20 · 개발판에서 스마트폰 첫 접속 및 자동 복귀를 [2단계 · 낮음](verification/m5-phone-default-2.webp)으로 설정했다. 수동 선택은 저장값을 우선한다. 스마트폰의 자동 설정으로 시작할 때도 저장된 2단계와 동일하게 대형 이미지 배율 37.5%와 MSAA 비활성화를 적용한다. 태블릿과 데스크톱 기본값은 유지한다.

빌드, 기기 판별 단위 테스트, 슬라이더와 A32 조작 검증을 통과했다. Chrome의 A32·Pixel 7 및 WebKit의 iPhone 13 에뮬레이션에서 자동 2단계, 일반 데스크톱 Chrome에서 자동 5단계 시작을 확인했다. 실기기 검증은 남아 있다.

### 기종별 예외 제거

2026-12-20 · 개발판의 메모리 제한과 기본 단계 판정에서 갤럭시 A32 LTE·5G 모델명 조건을 제거했다. 브라우저가 4GB 이하를 보고하거나 Android 삼성 인터넷에서 기종이 가려진 경우에는 공통 제한을 유지한다. 기종이 보이고 메모리 정보가 없으면 모델명으로 제한하지 않는다.

빌드와 단위 테스트 4개, 슬라이더·조작 테스트를 통과했다. Chrome에서 같은 SM-A325N 문자열로 보고 메모리만 바꾸어 확인했다. 390 × 844 화면에서 4GB와 8GB 모두 자동 2단계로 시작했고, 3D 화면 너비는 각각 271·384픽셀이었다. [8GB 조건에서 수동 5단계](verification/m5-phone-regular.webp)로 바꾸면 일반 스마트폰처럼 그림자가 켜진다. 실기기 검증은 남았다.

### 스마트폰 기본 2단계 운영 반영

2026-12-20 · 사용자 요청으로 운영 브랜치를 `b30059a`에서 `e1c79cc`로 갱신했다. [GitHub Pages 배포](https://github.com/mingi1178/yangsan-tower/actions/runs/50631396701) 후 [운영 사이트](https://miniyangsan.kr/) HTML과 진입·장면·시뮬레이션 JS 및 CSS가 로컬 빌드와 일치했다.

- Chrome에서 SM-A325N 사용자 에이전트로 4GB와 8GB를 각각 모사했다. 두 경우 모두 자동 2단계로 시작했고 3D 캔버스 너비는 각각 271·384픽셀이었다. [운영 화면](verification/m5-live-e1c79cc.webp)에서 저사양·고사양 표시를 확인했다.
- 4GB 조건에서 회전·확대·이동 중 캔버스 크기 재설정과 WebGL 손실은 없었다. 수동 1단계가 새로고침 후 유지되고 자동으로 복귀하면 다시 2단계가 됐다. 8GB 조건에서 수동 5단계와 자동 2단계 전환, 일반 데스크톱에서 자동 5단계 시작을 확인했다. 실제 기기에서의 장시간 안정성은 미검증이다.
