# 양산타워 이어서 작업하기

2026-12-15 · 사용자가 배포 방식으로 저장소 공개를 골라 저장소를 공개로 바꾸고 GitHub Pages 배포를 붙였다. 같은 날 드론 비행이 고정 자리 대신 보던 시점에서 출발하도록 바꿨다. 그 전에 삽량교 상부구조(강상자 거더, T형 교각, 장식 난간과 아치, 서쪽 접속부 방음벽)를 거리 사진과 국가 교량 현황으로 다시 그렸고, 도로 차로 수 확인의 1차로 삽량교, 삽량로 서쪽과 옆 서비스도로 5개를 항공사진으로 실측했다. 다음은 남은 도로의 차로다. Three.js · TypeScript · Python으로 M0~M4를 구현해 현재 M4의 세부 검수 중이다. 이 문서를 먼저 읽고 해당 작업에 필요한 파일만 열면 된다. 이력은 [진행 기록](progress.md) 끝부분에 있다.

## 유지할 내용

- 정상 기동 때 시작 그림을 먼저 보인다. 2026-12-16 사용자가 되돌려 달라고 했다(ba65c81이 요청 없이 없앴었다). 3D 첫 프레임과 겹쳐 바뀌므로 `board.ts`의 `fitBoard`·`margins`나 `all` 시점을 바꾸면 `src/ui/poster.ts`의 `OPENING`과 `tests/poster.test.ts`를 함께 보고, 그림은 `tests/poster.mjs --write`로 다시 찍는다.
- 사용자가 **V02 수림 4개, V03 지도 수목 134개를 나중에 하겠다**고 했다. 두 항목의 개별 배치·검수·체크를 진행하지 않는다. V01 공원 경계 20개는 완료했다.
- [거리 목록](street-review.md)과 [개별 대장](review/street-sites.md)을 구분한다. 건물은 [별도 기록](building-review.md)에 있다. 추정과 직접 대조한 범위를 구분해 기록한다.
- 받침대는 지질 단면이 바닥까지 내려가고 그 아래에 틀이나 띠를 두르지 않는다. 사용자가 없애 달라고 했다.
- 드론은 보던 시점에서 출발하므로([규칙](07-camera-system.md#드론-출발)) 브라우저 검사가 예전 고정 출발(타워 북동쪽 지표 위 80 m)을 전제하면 `enter('drone')` 뒤에 `drone.place()`와 `recenter()`를 부른다. `valley.mjs`, `picking.mjs`, `flight.mjs`, `facility.mjs`가 그렇게 한다.
- 최초 시각은 낮, 타워 야경은 실제 사진을 바탕으로 한 한 가지 배색이고 선택 버튼은 없다. 디오라마는 원근, 평면 지도는 직교다. 추적 중 가려져도 유지한다. 전망대는 북서 포함 8방향이다. UI는 ‘도시철도’를 쓴다.
- 좌표는 타워 기준 m 단위로 +X 동쪽, +Y 위, +Z 남쪽이다. 자료 파일의 높이는 해발이고 모형 Y는 해발에서 7을 뺀다. 거리 사진으로 높이를 읽는 방법과 오차는 [자료 설명](../data/README.md#지면-높이와-제방)에 있다. 사용자가 보낸 양주교·남부교 사진 자리는 `ref-yangju`, `ref-nambu` 카메라로 다시 비교한다. 기존 설계는 [문서 목차](README.md), [지리 자료](02-geodata.md), [카메라](07-camera-system.md)를 참조한다.
- 각 단계마다 실제 브라우저에서 스크린샷을 검수하고 docs에 남긴 뒤 해당 파일만 커밋해 `mingi1178/yangsan-tower`의 `dev`에 푸시한다. 2026-12-15 사용자가 개발은 `dev` 가지에서 하라고 했다. `main`은 배포용이라 사용자가 배포를 요청할 때만 `dev`를 합친다.
- 저장소는 2026-12-15부터 **공개**다. 사용자가 배포 방식으로 골랐다. `main`에 푸시하면 [Pages 워크플로](../.github/workflows/pages.yml)가 `npm ci`와 `npm run build`로 만든 `dist`를 https://miniyangsan.kr/ 에 올린다. 예전 주소 mingi1178.github.io/yangsan-tower/와 `www`, `http`는 이 주소로 넘어간다. 링크 미리보기는 `public/og.jpg`와 `index.html`의 Open Graph 태그이고, 처음 화면에 먼저 보이는 시작 그림(`overview.webp`, `overview-portrait.webp`)과 같은 그림(전경, 여름 15시)이다. 모형의 모습이 바뀌면 ① 5187이 아닌 포트로 개발 서버를 직접 띄우고 ② `APP_URL=… node --import tsx tests/poster.mjs --write [소셜 미리보기 경로]`로 그림을 모두 다시 찍고(`--write`가 없으면 검사만 하고 아무것도 쓰지 않는다) ③ `UV_NO_SYNC=1 npm run scene`으로 manifest를 갱신하고 ④ `APP_URL=… node --import tsx tests/startup.mjs`로 자리를 확인한 뒤 ⑤ GitHub 설정의 소셜 미리보기는 손으로 올린다. 공개 전에 GitHub에 있던 커밋 109개 전체를 비밀값, 개인정보, 재배포 조건, 숨은 메타데이터로 훑었고 막을 것은 없었다. 앞으로도 키·토큰, 로컬 경로, 개인정보, 사진·로드뷰·항공영상 원본은 커밋하지 않는다. 가공 자료는 [자료 이용 조건](../DATA-NOTICE.md)에 따라 ODbL 1.0으로 제공하므로 새 출처를 쓰면 그 문서와 [출처 목록](../data/credits.json)에 함께 적는다. 코드에는 아직 라이선스를 붙이지 않았다(사용자 결정 사항). 도메인 miniyangsan.kr(가비아, 2027-12-14까지)은 네임서버가 가비아이고, 가비아 DNS 관리툴에 A 레코드 4개(`@` → 185.199.108~111.153)와 `www` CNAME(`mingi1178.github.io.`)이 들어 있다. HTTPS 강제가 켜져 있고 인증서(Let's Encrypt)는 GitHub이 자동으로 갱신한다. 도메인을 DNS보다 먼저 등록하면 인증서 요청이 시작되지 않으니, 그럴 때는 Pages 설정에서 사용자 도메인을 지웠다가 다시 넣는다.

## 다음 작업

[거리 목록](street-review.md)의 미완료 항목을 S06 → V04 → V05 → M01 → M02 → T01 → T02 → T03 → T05 → S01 → S02 순서로 진행한다. 그 앞에 도로 차로 수와 다리 모양을 마친다. 차로는 도로마다 [실측 차로](../data/overrides/road-lanes.json)에 적고 방법은 [자료 설명](../data/README.md#실측-차로)에 있다. 1차분(삽량교와 삽량로 서쪽), 강 주변 도로, 양산대로와 삽량교 상부구조를 마쳤다. 다음은 고속도로와 IC, 청운로 동쪽, 메기로, 신주로, 골목, 삽량로 동쪽(170472141의 73 m 이후) 순서로 차로를 잰다. 점선 값 `dash`는 [칠 길이, 주기]다. 차로 조사 도구(항공사진 띠와 확대, 생성기 `mklanes_all.py`와 묶음별 판독 파일)와 148구간 판독 메모는 저장소 밖 `work/lanes-tools/`(git 제외)에 있고 쓰는 법은 그 폴더의 `README.txt`에 있다. 고속도로와 IC의 계획은 그 폴더의 `plans/ic-plan.md`, 판독을 묶은 설정 초안은 `lanes/cfg-ic/`에 있다. 지하차도 입구와 메기로 폭처럼 [지형 재조사에서 넘긴 항목](street-review.md#지형-재조사에서-넘긴-항목)과 메기로 높이처럼 [삽량교 상부구조에서 넘긴 항목](street-review.md#삽량교-상부구조에서-넘긴-항목)을 함께 본다. 사용자가 요청한 교통 알고리즘 개선은 `traffic/algorithm` 가지(`../양산-traffic`, 계획은 `work/traffic-plans/final.md`와 `addendum.md`)에서 진행 중이며 T1b까지 마쳤고 아직 `dev`에 합치지 않았다. S06은 절반쯤 진행한 상태로 이 컴퓨터의 `wip/s06-parking` 가지에만 있다. V02와 V03은 제외한다. 커밋 메시지는 한국어로 쓴다.

1. `git status --short`로 다른 작업을 확인한다. 개별 지점은 [대장](review/street-sites.md)에서 `검수 대기`를 찾는다.
2. 자료를 바꾸면 `npm run scene`으로 장면을 다시 만들고 `npm run build`, `npm run test:geo`, `npm run test:sim`을 실행한다. 주행선이 바뀌면 `npm run test:traffic`도 실행한다. 지면 높이가 바뀌면 `tests/facility.mjs` 카메라의 발밑 지면을 이전 장면과 비교해 같은 눈높이로 옮긴다. 이번 지형 단계에서 503개를 옮겼다.
3. 개발 서버가 없으면 `npm run dev -- --port 5187`로 시작한다. `PREFIX=after- node tests/facility.mjs <카메라>`의 `work/shots` 이미지를 직접 확인하고 필요한 것만 `docs/verification`에 webp로 남긴다.
4. 보행 공간을 바꾸면 `node tests/footpaths.mjs && node tests/stroll.mjs`도 실행한다. 전체 회귀 검사는 개발 서버를 켠 상태에서 `npm test`와 `npm run test:routes`다.
