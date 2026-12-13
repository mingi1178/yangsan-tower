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
- 지면과 도로, 차선, 교량은 깊이를 분리했다. 교량 높이와 경사, 가로수와 건물 높이 366개는 추정이다. 경사로 일부 접속과 차선은 M3 주행 때 재검사한다. 다음 단계는 M2의 정밀 타워, 시설동, 역과 열차, 6층 조망과 후미 추적이다.

### M2 작업 메모

- [양산시 전경 사진](https://www.yangsan.go.kr/yangsantower/img/main/main_visual.jpg), [첨탑 교체 후의 정면](https://www.idomin.com/news/articleView.html?idxno=834137), [탑신과 처마 상세](https://img1.newsis.com/2021/10/13/NISI20211013_0000845581_web.jpg), [타워 옆면](https://www.koreaeaglenews.com/news/articleView.html?idxno=108908)과 근경을 대조했다. 금속 격자, 세로 창열, 전망부 2층, 시설동 차양과 채광창, 정문, 탱크를 구현했다. 사진은 대조에만 썼다. 160 m 최상단과 114·120 m 바닥은 공식 기준이고 나머지 치수, 재질, 간판은 추정이다.
- [남양산역 외관](https://commons.wikimedia.org/wiki/File:Busan-subway-242-Namyangsan-station-building.jpg), [승강장](https://commons.wikimedia.org/wiki/File:Busan-subway-242-Namyangsan-station-platform.jpg), [2호선 전동차](https://commons.wikimedia.org/wiki/File:Busan-subway-2000-27th-unit-20090223.jpg)를 참고해 승강장과 후미를 만들었다. 길이 105 m 6량, 12초 정차는 모형의 가상 운행이다. 남쪽 겹교량의 추정 고도를 조정했다. 주차장 폴리곤에 들어가고 도로와 건물, 경사 조건을 통과한 1,350면 중 일부에 주차 차량을 놓는다.

## M2 · 전망대와 2호선

[타워 상세](verification/m2-tower.webp) · [정문](verification/m2-entrance.webp) · [6층](verification/m2-deck.webp) · [열차 추적](verification/m2-rail.webp) · [승강장](verification/m2-platform.webp)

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
