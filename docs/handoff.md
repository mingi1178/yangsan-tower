# 양산타워 이어서 작업하기

2026-12-15 · 드론 비행이 고정 자리 대신 보던 시점에서 출발하도록 바꿔 `main`에 올렸다. 그 전에 삽량교 상부구조(강상자 거더, T형 교각, 장식 난간과 아치, 서쪽 접속부 방음벽)를 거리 사진과 국가 교량 현황으로 다시 그렸고, 도로 차로 수 확인의 1차로 삽량교, 삽량로 서쪽과 옆 서비스도로 5개를 항공사진으로 실측했다. 다음은 남은 도로의 차로다. Three.js · TypeScript · Python으로 M0~M4를 구현해 현재 M4의 세부 검수 중이다. 이 문서를 먼저 읽고 해당 작업에 필요한 파일만 열면 된다. 이력은 [진행 기록](progress.md) 끝부분에 있다.

## 유지할 내용

- 사용자가 **V02 수림 4개, V03 지도 수목 134개를 나중에 하겠다**고 했다. 두 항목의 개별 배치·검수·체크를 진행하지 않는다. V01 공원 경계 20개는 완료했다.
- [거리 목록](street-review.md)과 [개별 대장](review/street-sites.md)을 구분한다. 건물은 [별도 기록](building-review.md)에 있다. 추정과 직접 대조한 범위를 구분해 기록한다.
- 받침대는 지질 단면이 바닥까지 내려가고 그 아래에 틀이나 띠를 두르지 않는다. 사용자가 없애 달라고 했다.
- 드론은 보던 시점에서 출발하므로([규칙](07-camera-system.md#드론-출발)) 브라우저 검사가 예전 고정 출발(타워 북동쪽 지표 위 80 m)을 전제하면 `enter('drone')` 뒤에 `drone.place()`와 `recenter()`를 부른다. `valley.mjs`, `picking.mjs`, `flight.mjs`, `facility.mjs`가 그렇게 한다.
- 최초 시각은 낮, 야경은 **주황 기본**(`0734024`)이다. 디오라마는 원근, 평면 지도는 직교다. 추적 중 가려져도 유지한다. 전망대는 북서 포함 8방향이다. UI는 ‘도시철도’를 쓴다.
- 좌표는 타워 기준 m 단위로 +X 동쪽, +Y 위, +Z 남쪽이다. 자료 파일의 높이는 해발이고 모형 Y는 해발에서 7을 뺀다. 거리 사진으로 높이를 읽는 방법과 오차는 [자료 설명](../data/README.md#지면-높이와-제방)에 있다. 사용자가 보낸 양주교·남부교 사진 자리는 `ref-yangju`, `ref-nambu` 카메라로 다시 비교한다. 기존 설계는 [문서 목차](README.md), [지리 자료](02-geodata.md), [카메라](07-camera-system.md)를 참조한다.
- 각 단계마다 실제 브라우저에서 스크린샷을 검수하고 docs에 남긴 뒤 해당 파일만 커밋해 비공개 `mingi1178/yangsan-tower`의 `main`에 푸시한다. 기존 미추적 `.github/workflows/pages.yml`은 별도 작업이므로 건드리지 않는다. 공개 배포 요청은 없다.

## 다음 작업

[거리 목록](street-review.md)의 미완료 항목을 S06 → V04 → V05 → M01 → M02 → T01 → T02 → T03 → T05 → S01 → S02 순서로 진행한다. 그 앞에 도로 차로 수와 다리 모양을 마친다. 차로는 도로마다 [실측 차로](../data/overrides/road-lanes.json)에 적고 방법은 [자료 설명](../data/README.md#실측-차로)에 있다. 1차분(삽량교와 삽량로 서쪽)과 삽량교 상부구조를 마쳤다. 다음은 강 주변 도로, 양산대로, 고속도로와 IC, 메기로, 신주로, 골목, 삽량로 동쪽(170472141의 73 m 이후) 순서로 차로를 잰다. 지하차도 입구와 메기로 폭처럼 [지형 재조사에서 넘긴 항목](street-review.md#지형-재조사에서-넘긴-항목)과 메기로 높이처럼 [삽량교 상부구조에서 넘긴 항목](street-review.md#삽량교-상부구조에서-넘긴-항목)을 함께 본다. 강 주변 도로 차로는 `lanes/river` 가지(작업 공간 `../양산-lanes`)에서, 사용자가 요청한 교통 알고리즘 개선은 `traffic/algorithm` 가지(`../양산-traffic`)에서 진행 중이며 둘 다 아직 `main`에 합치지 않았다. S06은 절반쯤 진행한 상태로 이 컴퓨터의 `wip/s06-parking` 가지에만 있다. V02와 V03은 제외한다. 커밋 메시지는 한국어로 쓴다.

1. `git status --short`로 다른 작업을 확인한다. 개별 지점은 [대장](review/street-sites.md)에서 `검수 대기`를 찾는다.
2. 자료를 바꾸면 `npm run scene`으로 장면을 다시 만들고 `npm run build`, `npm run test:geo`, `npm run test:sim`을 실행한다. 주행선이 바뀌면 `npm run test:traffic`도 실행한다. 지면 높이가 바뀌면 `tests/facility.mjs` 카메라의 발밑 지면을 이전 장면과 비교해 같은 눈높이로 옮긴다. 이번 지형 단계에서 503개를 옮겼다.
3. 개발 서버가 없으면 `npm run dev -- --port 5187`로 시작한다. `PREFIX=after- node tests/facility.mjs <카메라>`의 `work/shots` 이미지를 직접 확인하고 필요한 것만 `docs/verification`에 webp로 남긴다.
4. 보행 공간을 바꾸면 `node tests/footpaths.mjs && node tests/stroll.mjs`도 실행한다. 전체 회귀 검사는 개발 서버를 켠 상태에서 `npm test`와 `npm run test:routes`다.
