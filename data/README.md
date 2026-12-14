# 공간자료 재현

[수집 명세와 SHA-256](snapshot/sources.json) · 2026-12-13 수집. 실행 시 외부 지도 API를 호출하지 않는다.

`uv sync --frozen` 후 `uv run python -m pipeline.validate`로 원점과 기준점을 검사한다. 재현에는 저장소의 `snapshot/`만 사용한다. 각 압축 파일 해시는 로드할 때 확인한다.

- `map.json.gz`는 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)의 노드, 선, 관계를 가공한 자료다. 사용자 메타데이터와 불필요한 태그를 제거했다.
- `extra.json.gz`는 [Overture Maps Foundation 건물](https://stac.overturemaps.org/2026-11-18.0/buildings/building/collection.json) 2026-11-18.0의 [동아시아 건물](https://doi.org/10.5281/zenodo.8174931) 후보를 잘라낸 자료다. Qian Shi, Jiajun Zhu, Zhengyu Liu, Haonan Guo, Mengxi Liu, Zihong Liu, Xiaoping Liu의 원자료는 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)이다. 두 벡터 파일과 결합해 가공한 지도 데이터베이스는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)을 적용한다.
- `dem.i16.gz`는 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) N35 E128·129를 투영한 30 m 간격 801 × 801 표면 높이다. 수직 기준은 EGM2008, 단위는 0.1 m다. [제품 설명과 이용 조건](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)에 따른 표기는 다음과 같다.

  produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

- `vegetation.i16.gz`는 [Sentinel-2 L2A](https://registry.opendata.aws/sentinel-2-l2a-cogs/) 2025-08-01 촬영본의 적색·근적외선 밴드에서 계산한 10 m 간격 221 × 221 NDVI에 10,000을 곱한 값이다. 수종과 개별 나무 위치는 연출이다. Contains modified Copernicus Sentinel data 2025.
- 두 격자는 little-endian 부호 있는 정수, 행 우선, 북서쪽에서 남동쪽 순서다. 중심 셀이 타워 기준점이다. 재표본화와 제방 보정 후에도 원자료의 정밀도가 개선된 것으로 보지 않는다.
- [양산시 소개](https://www.yangsan.go.kr/yangsantower/contents.do?mid=0101000000), [시설안내](https://www.yangsan.go.kr/yangsantower/contents.do?mid=0102000000), [안내도](https://www.yangsan.go.kr/yangsantower/contents.do?mid=0103000000)와 [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)는 형상과 위치 대조용이다. 사진, 배경지도와 원본 위성영상은 배포하지 않는다.

## 원자료를 다시 가져올 때

로컬 `raw/`에 원본 파일을 보관한다. 새로 수집하려면 별도 작업 복제본에서 `uv run python -m pipeline.ingest --date YYYY-MM-DD`로 실제 수집일을 지정한다. 기존 파일은 재사용한다. 네트워크와 DuckDB httpfs 확장이 필요하다. OSM은 갱신되며 응답 생성기 이름만 달라져도 바이트 해시가 달라진다. 좌표와 객체 ID, 도로 접속 관계를 확인한 뒤 스냅샷을 교체한다.

### 관람 경계 밖

[파이프라인](../pipeline/horizon.py)이 동일한 Overture 배포판의 OSM과 동아시아 건물, 동일한 Sentinel-2 장면을 사용해 원경을 만든다. `region.rgb.gz`는 10 m 격자 1200 × 1200의 R, G, B 순서 영상이다. `skyline.bin.gz`는 부호 있는 little-endian 16비트로 저장한 6,450개 건물의 중심 X·Z(0.25 m), 폭·깊이·높이(0.1 m), 평면 회전(0.001 라디안), 출처 비트 순서다. 비트 0은 OSM, 비트 1은 원래 높이 또는 층수 정보가 있음을 뜻한다. 원경에는 1,422개 건물에만 높이·층수 정보가 있다. 원경은 탐색 가능한 정밀 지도의 일부가 아니다.

`regional-plans.json.gz`는 위 표와 같은 순서로 분류와 각 동의 다각형을 0.1 m 단위로 담는다. [가공 과정](../pipeline/district.py)에서 별도 역사와 중복을 제외하고 여러 동이 한 객체로 묶인 경우 분리한다. 배포본 `skyline.bin.gz`의 비트 2~4는 입면 유형, 비트 5는 정밀 단지와 같은 입면 모델을 쓰는 동이다. [경계 너머의 33동](overrides/outer-homes.json)은 수치지형도 동별 윤곽과 건축물대장 열을 연결해 좌표와 높이를 보정했다. `pipeline.ledger` 실행 시 이 목록의 높이와 층수도 함께 대조한다. 정밀 구역 건물 743개와 집계를 구분한다. 배포본 `outlines.json.gz`에 중심 기준 5 cm 단위 윤곽, 필요하면 지붕 삼각형·안뜰 시작점·옥상 설비를 배치할 내부 중심과 반경(0.1 m)을 저장한다. 외장재, 창 구성과 턱의 높이는 건물 유형에 따른 추정이다.

높이는 `dem.i16.gz`에서 60 m 간격으로 추출한다. 지표와 수목의 경계 및 건물 높이의 급변은 주변 표본으로 완화했다. 원본 사진, 민간 항공사진과 지도 서비스 타일은 웹 앱에 포함하지 않는다. 가공한 데이터의 출처·조건은 위와 같다.

### 고도 확장 후의 배경 자료

`regional-links.json.gz`는 [Overture Transportation 2026-11-18.0](https://stac.overturemaps.org/2026-11-18.0/transportation/segment/collection.json)의 [해당 지역 조각](https://stac.overturemaps.org/2026-11-18.0/transportation/segment/00122/00122.json)에서 추출했다. 후보 8,003개 중 모든 출처가 OpenStreetMap, ODbL 1.0인 경로만 사용했다. 원경용 도로와 철도 3,684개 구간의 ID, 분류, 표현 폭(m), 로컬 X·Z(0.1 m)를 기록한다. 구간별 터널·공사 중·폐선·덮개 표식을 적용했다. 실제 통행 가능 여부나 완공을 보증하지 않는다.

[도로 연장 처리](../pipeline/edgeways.py)는 같은 경로 중 7개를 경계 안의 선형과 이어 `edgeways.json.gz`에 기록한다. 원근 카메라 전용 구간의 높이, 접속부, 폭, 교각 간격은 경계의 도로 단면과 고도 자료, 교차 지점으로 추정했다.

- 2 km 정밀 구역의 도로와 같은 way는 모형의 폭을 우선하고 나머지 도로는 종류별 폭을 사용한다. 7.68 km 정사각형 안에서 도로와 철도를 바닥에 그린다. 고가도로와 도시철도 일부는 입체로 연장하며 클릭 대상은 정밀 구역 안에 둔다.
- `valley.bin.gz`는 북서쪽부터 시작하는 3072 × 3072 단일 채널 도로 격자, 1536 × 1536 건물 아래 그늘, 수목 중심 X·Z(0.1 m, little-endian int16)를 넣었다. `valley-low.bin.gz`는 1536 × 1536 도로, 768 × 768 그늘과 절반의 수목을 담는다. 그늘은 중심 3.84 km 정사각형이다. 위성영상의 색과 도로·건물·수면 마스크에서 정한 배치로, 실사에서 나무를 한 그루씩 판독한 위치는 아니다.
- 기존 OSM 양산천·다방천 형상을 원경에 연장한다. `region.webp` RGB는 위성영상에 식생과 범람원 색을 적용한 결과이고 알파는 수면 점유율과 물가로부터 거리의 부호화다. WebP 사진을 그대로 배경으로 쓰는 용도에는 맞지 않는다. 색과 재질의 재구성은 [생성기](../pipeline/horizon.py)와 [셰이더](../src/world/horizon.ts)를 함께 참고한다.

### 시설동 외관의 기준

[정은엔지니어링의 양산 자원회수시설 계획안](https://jeun96.com/projects/?bmode=view&idx=2704090), [양산시 전경](https://www.yangsan.go.kr/yangsantower/img/main/main_visual.jpg), 사용자가 제공한 강 건너 사진과 항공 사진을 비교했다. 2004년 계획도와 준공 이후 사진의 전망부 형상이 다르다. 실물의 2단 유리 외피를 적용했으며 외장 곡률과 굴뚝, 저장 탱크, 부속동 높이는 [사진 비례로 추정했다](../docs/progress.md#m4--강-건너-사진과-항공-사진에-맞춘-시설동). 건물 윤곽과 부속 보행교 자리는 OSM을 따랐다. 계획도와 제공 사진 파일은 배포하지 않는다.

## 건축물대장

[국토교통부 건축물대장 표제부](https://www.data.go.kr/data/15044720/fileData.do)의 [건축데이터개방](https://www.hub.go.kr/portal/opn/lps/idx-lgcpt-pvsn-srvc-list.do?opnLgcptTaskSeCd=03) 2026년 10월 자료를 사용했다. 원본은 `mart_djy_03.txt`이며 구분자는 `|`다. 지역 코드는 양산시 48330이다. [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do) 2026년 9월 경남 자료의 주소 좌표와 공개 시설 안내는 대조에 사용했다. 상가 위치는 동의 중심과 다를 수 있다. 이름, 주소, 항공사진의 평면, 건축면적과 부속동 관계를 함께 비교했다.

- 건물별 조정표는 `overrides/번호-구역.json`이다. 키는 장면의 건물 ID, `register`는 표제부 관리건축물대장 PK다. 긴 식별자는 문자열로 보존한다. [선별본](snapshot/ledger.json)에는 건축면적, 높이, 지상·지하 층수, 지붕과 주용도만 남긴다. 전국 원본과 업체 자료는 저장소에 넣지 않는다.
- `uv run python -m pipeline.ledger 경로/표제부.zip`으로 같은 월의 선별본을 다시 만들 수 있다. 압축을 푼 텍스트 경로도 지원한다. 일반 빌드에는 선별본만 있으면 된다. `npm run scene` 뒤 `uv run python -m pipeline.review`로 대장과 비교한다.
- 지표면 표본의 중앙값에 등록 높이를 더한다. 0은 누락으로 본다. 지붕의 경사, 옥탑과 안테나 등은 별도로 구분한다. `shared`는 지도상 한 부분만 대응하거나 복수의 윤곽이 표제부 하나에 대응하는 사례다. 높이 차가 보이면 각 부분에 별도의 추정치를 쓴다. 표제부만으로 지붕 재료, 층별 창호와 현관 위치는 확정할 수 없다.

- [상가정보](https://www.data.go.kr/data/15083033/fileData.do)의 2026년 9월 주소점, 도로명 주소와 항공영상의 건물 중심은 서로 다를 수 있다. 도로와 출입구 방향, 건축면적, 높이와 주변 동 간격을 함께 비교한다. 주소점은 모양을 확정하는 경계로 쓰지 않는다.
- `pad`에 동·남 좌표, 폭과 깊이를 순서대로 주면 그 중심의 직사각형을 쓴다. 두 좌표만 주면 해당 기준점의 `plan` 정점을 사용한다. `degrees`는 동쪽에서 남쪽으로 양수인 평면 회전각이다. `add`로 새 평면을 등록하고 `omit`에는 제외 근거를 적는다. 모든 좌표와 길이는 m 단위다.

- 13번 지역의 단지별 `*-plans.json`은 [국토지리정보원 연속수치지형도 건물](https://www.data.go.kr/data/15125047/fileData.do)과 [개별 단지 자료](../docs/building-review.md#13가-양주로-33과-39)를 참고해 대표 외곽을 재구성했다. `outline`의 각 점에는 다음 점으로 향하는 변의 역할을 붙인다. `stair`가 지형에 생성하는 현관 접근로는 주차·식재에서도 제외한다. `runs`는 처마의 양쪽 끝을 두 점씩 묶은 지붕 단면 목록이다. `yard-*.json`은 `axis`의 원점과 회전각을 따르는 현지 좌표다. 주차·녹지·포장의 수치는 좌측 위 기준점과 폭·깊이를 m로 기록했다.

## 버스 정류장

양산시·국토교통부의 공공데이터포털 공개 CSV를 대조했다. [선별본](snapshot/bus.json)에는 상세 구역에 필요한 번호·명칭·평면 좌표, 확인 노선, 인접 정류장 쌍과 원본 SHA-256만 남긴다.

| 내려받은 자료 | 기준 | 로컬 파일과 용도 |
|---|---|---|
| [양산시 버스 정류장](https://www.data.go.kr/data/15156436/fileData.do) | 2025-12-12 | `15156436.csv` CP949 · 시설 번호와 WGS84 좌표 |
| [국토교통부 전국 버스정류장](https://www.data.go.kr/data/15067528/fileData.do) | 2026-11-09 | `stops.csv` CP949 · 번호와 위치 교차 확인 |
| [양산시 노선별 정류장](https://www.data.go.kr/data/15160339/fileData.do) | 2026-06-16 | `15160339.csv` UTF-8 · 기준일 유효 노선 |
| [양산시 정류장 간 이동시간](https://www.data.go.kr/data/15160349/fileData.do) | 2026-07-15 | `15160349.csv` UTF-8 · 인접 정류장 순서 확인 |

- 같은 디렉터리에 네 파일을 저장한 뒤 `uv run python -m pipeline.bus_import 디렉터리`로 새로 뽑는다. 전국 자료의 경도가 반올림돼 더 세밀한 시 좌표를 썼다. 가상 정류장 9505·9506을 빼고 51곳이다. 일부 노선명이 날짜 형태라 노선명 판별을 통과하고 두 시 자료에 모두 있는 경우만 썼다. 정류장별 노선 229건과 구역 내 인접 정류장 50쌍을 포함한다.
- [방향과 도로](overrides/platforms.json)는 정류장 번호를 OSM 선형에 결합하는 설정이다. `chainage`는 도로 시작점부터의 수평 거리, `inset`은 차도 끝부터 대기공간 중심까지의 거리다. `walks`는 정차대에 겹친 보행로를 각 방향 보도로 옮긴다. [터미널 앞 두 곳](overrides/sapnyang-road.json)은 기존 지도 승강장 위치를 따른다.
- `npm run scene` 후 `uv run python -m pipeline.review`로 [정류장 대장](../docs/review/bus-stops.md)을 갱신한다. 실시간 정보가 아니며 실제 운행을 확인할 때는 [양산시 버스정보시스템](https://bus.yangsan.go.kr/)을 쓴다.

## 원경 도시철도와 종합운동장

- 2026년 12월 14일 [OpenStreetMap의 북쪽 추가 구역](https://api.openstreetmap.org/api/0.6/map.json?bbox=129.0217,35.3339,129.0364,35.3469)에서 2호선과 양산선, 양산역·양산중앙역, 종합운동장·실내체육관과 양주근린공원 일대 도형 19개를 골랐다. [수집 코드](../pipeline/ingest.py)의 `northern_rail`은 원본 ID와 경·위도 좌표만 [고정 자료](snapshot/northern-rail.json.gz)에 저장한다. 북쪽 자료와 최초 2 km 영역의 수집일이 다르므로 [출처 목록](snapshot/sources.json)에 따로 기록했다. © OpenStreetMap contributors · ODbL 1.0.
- [선형 가공](../pipeline/transit.py)은 두 지도에서 공통으로 이어진 도형을 연결하고 양산역·부산대양산캠퍼스역 사이의 상세 구역만 원래 시뮬레이션에 남긴다. 서쪽·남쪽 선로의 OSM 164775773과 1548519907은 기존 `map.json.gz`에 들어 있다. `regional-rail.json.gz`는 경계에서 양산중앙역까지, 남쪽 부산대양산캠퍼스역 구내까지의 복선과 양산선의 분기·합류를 XYZ m 배열로 전달한다. 건축물 좌표는 고정된 OSM과 Overture 도형에서 읽었다. 사진은 외관 비교에만 사용했다.
- `skyline.bin.gz`의 마지막 16비트 필드에 0x40이 켜진 네 도형은 원경 전용 건축 모델을 사용한다. 건물 간격과 접지 음영 계산은 원래 평면을 쓴다. 양산역, 부산대양산캠퍼스역, 종합운동장 관중석 지붕, 실내체육관이다. 선로·지붕 고도와 승강장 세부 구조는 추정값이다.

## 양산천 상하류와 다방천 원경

- 기존 OSM 수면 도형을 [하천 단면](../pipeline/valley.py)으로 가공했다. 원점에서 1,000~3,040 m까지 5 m 간격이며 북·동·남쪽 각 409개다. `riverbeds.json.gz`는 각 절단선의 첫 물가와 마지막 물가를 데시미터 단위로 저장한다. 물길이 여러 번 접히는 곳은 외곽을 연결한다. 강바닥의 깊이와 둔치 경사는 시각화에 필요한 추정이며 수심 자료로 쓸 수 없다.
- [양산천 보](https://www.openstreetmap.org/way/229422011)와 [수상 분수](https://www.openstreetmap.org/way/665797115)는 위 북쪽 구역 원본과 Esri 항공영상을 비교해 중심과 방향을 정했다. 갈대섬 두 곳의 단면과 시설의 마감은 [원경 모델](../src/world/riverside.ts)에서 근사했다. 물금 음악분수공원과는 별개다. 항공사진 원본은 배포하지 않는다.
