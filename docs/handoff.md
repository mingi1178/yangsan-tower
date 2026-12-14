# 양산타워 이어서 작업하기

2026-12-14 · 실행 코드의 마지막 검증 지점은 `main`의 `5105cc9`다. Three.js · TypeScript · Python으로 M0~M4를 구현해 현재 M4의 세부 검수 중이다. 이 문서를 먼저 읽고 해당 작업에 필요한 파일만 열면 된다. 이력은 [진행 기록](progress.md) 끝부분에 있다.

## 유지할 내용

- 사용자가 **V02 수림 4개, V03 지도 수목 134개를 나중에 하겠다**고 했다. 두 항목의 개별 배치·검수·체크를 진행하지 않는다. V01 공원 경계 20개는 완료했다.
- [거리 목록](street-review.md)과 [개별 대장](review/street-sites.md)을 구분한다. 건물은 [별도 기록](building-review.md)에 있다. 추정과 직접 대조한 범위를 구분해 기록한다.
- 최초 시각은 낮, 야경은 **주황 기본**(`0734024`)이다. 디오라마는 원근, 평면 지도는 직교다. 추적 중 가려져도 유지한다. 전망대는 북서 포함 8방향이다. UI는 ‘도시철도’를 쓴다.
- 좌표는 타워 기준 m 단위로 +X 동쪽, +Y 위, +Z 남쪽이다. 기존 설계는 [문서 목차](README.md), [지리 자료](02-geodata.md), [카메라](07-camera-system.md)를 참조한다.
- 각 단계마다 실제 브라우저에서 스크린샷을 검수하고 docs에 남긴 뒤 해당 파일만 커밋해 비공개 `mingi1178/yangsan-tower`의 `main`에 푸시한다. 기존 미추적 `.github/workflows/pages.yml`은 별도 작업이므로 건드리지 않는다. 공개 배포 요청은 없다.

## 다음 작업 S05 야외 운동기구

[초안](drafts/s05.patch)은 **현재 실행 코드에 적용하지 않았다.** [양산시 2021년 체력단련시설 현황](https://www.data.go.kr/data/15085736/fileData.do) 16곳 122대의 배치와 검수 카메라 8개다. 좌표는 장소 대표점이고 개별 기구 위치는 항공사진을 참고한 추정이다. 현장 수량으로 단정하지 않는다. 같은 Mac에 `work/gym/15085736.csv`(CP949), `work/shots/before-gym-*.png`, `work/ref/`의 항공 대조 자료가 남아 있다.

1. `git status --short`로 다른 작업을 확인한다. S05를 시작할 때만 `git apply --check docs/drafts/s05.patch` 후 `git apply docs/drafts/s05.patch`로 한 번 적용한다. `gymRef`는 CSV 헤더 제외 1부터 센 행 번호다. 이 초안만 적용하면 미지원 기구 이름 때문에 렌더링이 중단될 수 있다.
2. `src/world/fitness.ts`와 `publicParks.ts`에서 `legs`, `row`, `pull`, `pushup`, `raise`와 `+` 복합 기구를 구현한다. 복합 기구는 대장상 1대다. `musicGarden.ts`의 기존 4대와 `nambu.ts`의 기존 6대가 겹치지 않도록 교체한다. 음악분수공원의 `deck` 행은 기존 석재 데크 높이에 고무 매트를 올린다. 남양산역 2번 출입구와 자전거도로를 비워 둔다.
3. `npm run scene`으로 장면을 다시 만들고 `npm run build`, `npm run test:geo`, `npm run test:sim`을 실행한다. 데이터와 장면이 맞는지, 기구와 보행자 충돌 범위가 맞는지 확인한다.
4. 개발 서버가 없으면 `npm run dev -- --port 5187`로 시작한다. 다른 터미널에서 아래 명령을 실행하고 결과 이미지를 직접 확인한다.

```sh
PREFIX=after- MIRROR=1 node tests/facility.mjs gym-yard gym-wol gym-river gym-dabang gym-music gym-cheong gym-nam gym-geumo
node tests/footpaths.mjs && node tests/stroll.mjs
```

품질 검수 후에만 S05를 체크하고 이 초안은 정리한다. 전체 회귀 검사는 개발 서버를 켠 상태에서 `npm test`와 `npm run test:routes`로 실행한다.
