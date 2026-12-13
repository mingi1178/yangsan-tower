# 양산타워와 두 물길

양산타워를 중심으로 **2 km × 2 km**의 도시를 둘러보는 웹 3D 디오라마 프로젝트다. 전경에서는 양산천과 다방천, 남양산역과 나들목의 위치를 한눈에 본다. 열차를 고르면 고가 선로로 내려가 전동차를 따라가고, 타워에서는 전망층 높이에서 강 쪽을 바라본다.

[제작 기록과 진행 단계](docs/progress.md) · [공간자료와 이용 조건](data/README.md)

## 실행 방법

Node.js 22.13 이상에서 다음 명령을 실행한다. 장면 자료는 `public/scene`에 포함되어 있다. 키나 외부 지도 서버가 필요하지 않다.

```sh
npm ci
npm run dev -- --port 5187
```

[로컬 뷰어](http://127.0.0.1:5187/)를 연다. `npm run build`는 정적 호스팅용 `dist`를 만든다. 공간자료 재생성은 `uv sync --frozen` 후 `npm run scene`으로 한다. 개발 서버를 실행한 상태에서 별도 터미널로 `npm test`를 실행하면 빌드와 Python 검사, 로컬 Google Chrome을 이용한 검증을 순서대로 진행한다.

![양산타워와 주변 디오라마](public/scene/overview.webp)

[설계 문서 모음](docs/README.md) · [카메라 전환과 추적](docs/07-camera-system.md) · [개발 순서와 검수](docs/06-delivery.md)

![양산타워 주변의 두 하천, 남양산역과 남양산IC를 표시한 배치도](docs/figures/site-plan.svg)

지도 데이터 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · ODbL · [조사 범위와 좌표 기준](docs/02-geodata.md)

## 두 가지 시점으로 보는 도시

| 관람 방식 | 화면 | 첫 시연 목표 |
| --- | --- | --- |
| 디오라마 | 직교 투영으로 모형을 회전하고 확대한다 | 전경, 타워 외관, 물길, 역, 나들목, 위에서 보기 |
| 현장 탐색 | 원근 투영으로 대상에 접근한다 | 2호선 열차를 따라가고 타워 6층 높이에서 조망한다 |

두 카메라는 같은 지형과 교통 상태를 사용한다. 첫 시연 이후 양산천 산책, 차량 추적, 드론과 자동 투어를 추가할 계획이다.

## 구현 출발점

1. [공간자료](docs/02-geodata.md)의 원점과 대조 지점으로 좌표 변환을 검증한다.
2. Python으로 가공한 지형과 경로를 [Three.js 뷰어](docs/04-architecture.md)에서 열고 전경을 배치도와 비교한다.
3. [남양산역의 복선](docs/05-mobility.md)에 한 편성을 놓고, 전경에서 추적 시점으로 전환한 뒤 원래 구도로 돌아오는 동작을 검수한다.
