# 양산타워 이어서 작업하기

2026-12-14 · S05를 거리뷰로 다시 조사해 바로잡고 `main`에 올렸다. 다음은 사용자가 요청한 도로 차로 수와 다리 모양 확인이다. Three.js · TypeScript · Python으로 M0~M4를 구현해 현재 M4의 세부 검수 중이다. 이 문서를 먼저 읽고 해당 작업에 필요한 파일만 열면 된다. 이력은 [진행 기록](progress.md) 끝부분에 있다.

## 유지할 내용

- 사용자가 **V02 수림 4개, V03 지도 수목 134개를 나중에 하겠다**고 했다. 두 항목의 개별 배치·검수·체크를 진행하지 않는다. V01 공원 경계 20개는 완료했다.
- [거리 목록](street-review.md)과 [개별 대장](review/street-sites.md)을 구분한다. 건물은 [별도 기록](building-review.md)에 있다. 추정과 직접 대조한 범위를 구분해 기록한다.
- 최초 시각은 낮, 야경은 **주황 기본**(`0734024`)이다. 디오라마는 원근, 평면 지도는 직교다. 추적 중 가려져도 유지한다. 전망대는 북서 포함 8방향이다. UI는 ‘도시철도’를 쓴다.
- 좌표는 타워 기준 m 단위로 +X 동쪽, +Y 위, +Z 남쪽이다. 기존 설계는 [문서 목차](README.md), [지리 자료](02-geodata.md), [카메라](07-camera-system.md)를 참조한다.
- 각 단계마다 실제 브라우저에서 스크린샷을 검수하고 docs에 남긴 뒤 해당 파일만 커밋해 비공개 `mingi1178/yangsan-tower`의 `main`에 푸시한다. 기존 미추적 `.github/workflows/pages.yml`은 별도 작업이므로 건드리지 않는다. 공개 배포 요청은 없다.

## 다음 작업

[거리 목록](street-review.md)의 미완료 항목을 S06 → V04 → V05 → M01 → M02 → T01 → T02 → T03 → T05 → S01 → S02 순서로 진행한다. 그 앞에 도로 차로 수와 다리 모양을 확인한다. S06은 절반쯤 진행한 상태로 이 컴퓨터의 `wip/s06-parking` 가지에만 있다. V02와 V03은 제외한다. 커밋 메시지는 한국어로 쓴다.

1. `git status --short`로 다른 작업을 확인한다. 개별 지점은 [대장](review/street-sites.md)에서 `검수 대기`를 찾는다.
2. 자료를 바꾸면 `npm run scene`으로 장면을 다시 만들고 `npm run build`, `npm run test:geo`, `npm run test:sim`을 실행한다.
3. 개발 서버가 없으면 `npm run dev -- --port 5187`로 시작한다. `PREFIX=after- node tests/facility.mjs <카메라>`의 `work/shots` 이미지를 직접 확인하고 필요한 것만 `docs/verification`에 webp로 남긴다.
4. 보행 공간을 바꾸면 `node tests/footpaths.mjs && node tests/stroll.mjs`도 실행한다. 전체 회귀 검사는 개발 서버를 켠 상태에서 `npm test`와 `npm run test:routes`다.
