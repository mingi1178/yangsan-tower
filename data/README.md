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
- [선형 가공](../pipeline/transit.py)은 두 지도에서 공통으로 이어진 도형을 연결하고 양산역·부산대양산캠퍼스역 사이의 상세 구역만 원래 시뮬레이션에 남긴다. 서쪽·남쪽 선로의 OSM 164775773과 1548519907은 기존 `map.json.gz`에 들어 있다. `regional-rail.json.gz`는 경계에서 양산중앙역까지, 남쪽 증산역 구내까지의 복선과 양산선의 분기·합류를 XYZ m 배열로 전달한다. 2호선 선로 높이는 아래 [선로 높이표](overrides/rail-heights.json)를 따른다. 건축물 좌표는 고정된 OSM과 Overture 도형에서 읽었다. 사진은 외관 비교에만 사용했다.
- `skyline.bin.gz`의 마지막 16비트 필드에 0x40이 켜진 네 도형은 원경 전용 건축 모델을 사용한다. 건물 간격과 접지 음영 계산은 원래 평면을 쓴다. 양산역, 증산역, 종합운동장 관중석 지붕, 실내체육관이다. 선로·지붕 고도와 승강장 세부 구조는 추정값이다. 2026년 12월 15일까지 이 남쪽 역을 부산대양산캠퍼스역으로 잘못 표기했다. 실제 [부산대양산캠퍼스역](overrides/campus-station.json)은 (−933, 1061)에서 정밀 구역 경계에 걸쳐 있어 두 건물 집합 어디에도 들어가지 않으므로, 지도 윤곽과 메기로 거리 사진에서 읽은 높이(약 1.5 m 오차)로 따로 그린다.

## 양산천 상하류와 다방천 원경

- 기존 OSM 수면 도형을 [하천 단면](../pipeline/valley.py)으로 가공했다. 원점에서 1,000~3,040 m까지 5 m 간격이며 북·동·남쪽 각 409개다. `riverbeds.json.gz`는 각 절단선의 첫 물가와 마지막 물가를 데시미터 단위로 저장한다. 물길이 여러 번 접히는 곳은 외곽을 연결한다. 강바닥의 깊이와 둔치 경사는 시각화에 필요한 추정이며 수심 자료로 쓸 수 없다.
- [양산천 보](https://www.openstreetmap.org/way/229422011)와 [수상 분수](https://www.openstreetmap.org/way/665797115)는 위 북쪽 구역 원본과 Esri 항공영상을 비교해 중심과 방향을 정했다. 갈대섬 두 곳의 단면과 시설의 마감은 [원경 모델](../src/world/riverside.ts)에서 근사했다. 물금 음악분수공원과는 별개다. 항공사진 원본은 배포하지 않는다.

## 지면 높이와 제방

2026년 12월에 지면, 도로, 양산천·다방천 제방, 요금소와 2호선의 높이를 거리 사진과 공식 지도로 다시 맞췄다. 모든 파일의 높이는 해발 m이고 모형 Y는 해발에서 7.0을 뺀 값이다. 거리 사진, 항공사진과 배경지도 원본은 배포하지 않고 반올림한 측정값만 싣는다.

- 높이는 카카오맵·네이버 거리뷰의 카메라 위치와 방향을 맞춰 읽었다. 카카오 카메라는 노면 위 2.85 ± 0.1 m다. 카카오 뷰어는 요청한 기울기보다 약 1° 덜 돌아가고 파노라마가 1~1.8° 기울어진 경우가 있어 수평·수직선으로 다시 세웠다. 네이버 사진은 일정하게 0.5~0.75° 높게 읽혀 그만큼 뺐다.
- 방향과 수평은 사진의 먼 산 능선을 Copernicus GLO-30으로 계산한 능선에 겹쳐 맞췄다. 겹친 점이 약 250개를 넘으면 결과가 안정적이었고, 그보다 적은 사진은 이웃 사진과 함께 풀어 검산했다. 나무 줄을 능선으로 잡지 않았는지 사진마다 확인했다. 8°보다 비스듬히 보이는 면은 읽지 않았다.
- 한 지점을 여러 사진에서 함께 풀고, 보강토 블록 한 단 0.2 m, 계단 단수, 교각과 난간처럼 크기를 아는 구조물로 검산했다. 정밀 구역 안의 오차는 대체로 0.2~0.4 m다.
- 평면 위치는 [국토정보맵](https://map.ngii.go.kr/ms/map/NlipMap.do)의 공식 배경지도와 카카오 항공사진(0.125 m)에서 읽었다. 배경지도는 EPSG:5179라서 모형과 0.87° 돌아가 있다. 항공사진은 남양산역 부근에서 높이 1 m마다 약 0.33 m 남쪽으로 밀려 보이므로 높은 구조물의 위치는 공식 지도를 따랐다.
- 하천 수면은 해발 0.8 m다. 파이프라인의 `WATER_Y`와 [화면 코드](../src/world/batch.ts)의 `WATER`가 같은 값(−6.2)이어야 하며 [제방 시설 검사](../tests/levee-works.test.ts)가 이를 확인한다. 물가 돌은 수면보다 낮은 땅 가운데 실제 물과 이어진 곳의 가장자리에만 놓는다.
- 도로 옆 비탈은 다른 지상 차도 밑을 깎지 않는다. 다만 낮은 도로의 연석에서 3.75 m(격자 한 칸 반) 안쪽은 낮은 도로 높이를 따른다. 그러지 않으면 격자점 사이에서 땅이 낮은 도로 가장자리 위로 올라온다. 그 폭만큼 들뜨는 높은 도로 가장자리는 옹벽(`walls`)이나 다리(`decks`)로 처리한다.

| 파일 | 내용 |
|---|---|
| [도로 높이](overrides/road-heights.json) | OSM 도로 ID마다 중심선을 따라 `[x, z, 해발]` 점을 구간별로 적는다. 만나는 도로는 교차점에서 한 높이를 공유하고 [지형 처리](../pipeline/relief.py)가 그 사이의 평지를 매끈한 면으로 잇는다. 같은 점에서 시작하고 끝나는 두 점 구간은 고리 전체를 뜻한다. 494956679 고리의 시작 높이는 보정에서 교차점에 묶이지 않아 6.25 m로 남아 있던 것을 교차점 높이 6.92 m로 고쳤다. 길이가 0.1 m 미만인 구간은 빌드를 멈춘다. |
| [도로 구조](overrides/road-structures.json) | 도로 ID별 양 끝점으로 `decks` 다리(OSM에 `bridge:structure=beam`만 있고 `bridge` 태그가 빠진 중앙고속도로지선 연결로 7개와, 그 사이를 잇는 OSM 다리 3개도 전 구간을 다리로 적는다), `banks` 성토, `walls` 옹벽과 그 방향, `grade` 고속도로·주간선이 평지 높이로 지나는 구간을 적는다. `crossroads`는 교차로 중심, `spots`는 램프 사이 지면의 점 높이, `lots`는 건물 ID별 대지 높이, `yards`는 건물이 바닥을 정하는 마당, `flats`는 비탈을 깎거나 메운 포장 마당과 옹벽 쪽 처리(`edge`)다. `mounds`는 30 m 위성 지형에서 사라지는 식재 둔덕의 둑마루 높이, 윗면 반폭(`top`), 1 m 내려갈 때의 수평 거리(`pitch`)다. |
| [제방](overrides/levees.json) | `river`는 수면, `banks`는 양산천·다방천 구간별 단면으로 육지 쪽 끝, 둑마루, 강 쪽 끝, 둔치와 물가의 `[x, z, 해발]`이다. `creek`은 다방천 물길, `basins`는 남부유수지 바닥, `inlets`는 배수문, `shore`는 항공사진에서 읽은 물가선과 모래톱, `beyond`는 정밀 구역 밖의 근사다. |
| [제방 녹지](overrides/levee-green.json) | 둔치의 잔디 띠, 맨땅, 갈대섬과 둑마루 관목. 경계는 항공사진에서 읽었고 높이는 거리 사진에서 어림했다. |
| [제방 시설](overrides/levee-works.json) | 계단, 블록옹벽, 벽, 쉼터, 화장실, 물놀이장, 징검다리, 배수구와 포장 마당. |
| [강변 산책로](overrides/riverside-walks.json) | 길별 중심선(`traces`), 지도에 없어 더한 길(`added`), 폭, 포장과 색, 다리와 연결부. 항공사진을 길을 따라 펴서 읽었다. |
| [요금소](overrides/toll-plaza.json) | `axis`는 지붕 중심과 방향이다. 그 좌표계에서 포장 경계, 섬 9개, 차선, 노면 글자, 전광판 틀, 보행 육교, 사무동과 마당을 적는다. 항공사진과 거리 사진에서 읽었다. |
| [2호선 높이](overrides/rail-heights.json) | `rail`은 z별 레일 해발로 정밀 구역 안에서 ±0.4 m, 밖에서 최대 1.7 m다. `offset`은 실제 상판 축이 지도 선로보다 동쪽으로 떨어진 거리다. |

- [도시철도 2호선 고가](overrides/viaduct.json)는 남양산역 밖의 교각, 거더, 방음벽과 전차선주를 정한다. `z`는 타워 남쪽 거리, 높이는 레일 윗면 기준, 좌우 거리는 두 선로의 중간 기준이다. `piers`는 교각 형식과 위치, `heads`는 형식별 교각 머리 단면, `haunches`는 하천 교각 위에서 거더가 두꺼워지는 구간이다. `fences`는 구간별 방음벽과 울타리, `masts`는 마주 선 전차선주, `beams`는 그중 가로보가 있는 곳, `frames`는 제방로 위 콘크리트 교량이다. `beyond`는 정밀 구역 밖에 쓰는 규칙이며 실측이 아니다. 추정값은 `note`에 적었다.
- [남양산역](overrides/station.json)의 `rail`은 승강장 선로의 모형 높이 8.5 m, 곧 해발 15.5 m로 2호선 높이표와 같은 값이다. `roof`는 다섯 지붕의 경계, `stop`은 전동차가 멈추는 중심, `northCourt.kerb`는 3번 출입구 앞 연석의 위치다. 역 중심에서 잰 거리이며 선로 방향은 북쪽, 가로 방향은 강 쪽이 +다. 2026년 1월 16일 카카오맵 로드뷰와 항공사진으로 읽어 위치 0.5~1 m, 높이 0.3~0.5 m의 오차가 있다. 2번 출입구의 문과 다리, 철탑 세부, 3번 출입구 로비의 뒷면과 북쪽 면, 강 쪽 끝벽, 자전거 이용 대수는 추정이다.

## 지질 단면

- [지질 단면 표](overrides/geology.json)는 2 km 경계 네 면에서 각 층의 바닥 높이를 해발고도(EL, m)로 적는다. 모델 Y는 EL에서 7을 뺀 값이다. 행은 `[위치, 성토층, 상부 모래·자갈층, 연약층, 하부 자갈층, 근거]`이며 위치는 북·남쪽 면에서 x, 동·서쪽 면에서 z다. `null`은 그 층이 없다는 뜻이고 안산암은 맨 아래에 놓인다. [곡선 계산](../src/world/strata.ts)은 행 사이를 매끄럽게 잇고 지형보다 높은 경계를 지형에서 자른다.
- 실측(`measured`)은 [한국토지공사 토질조사보고서(1999)](https://www.codil.or.kr/filebank/original/RK/OTKLRK020129/OTKLRK020129.pdf)의 석산교 시추공 BB-1~4다. 안산암은 EL −14.4, −33.1, −15.6, −12.5 m에서 나온다. 시추공은 동쪽 면에서 70~81 m 안쪽에 있으며 하천 중심까지의 거리를 유지해 면으로 옮겼다. 보고서 좌표를 변환한 위치의 오차는 약 ±30 m다.
- 지질도(`mapped`)는 [한국지질자원연구원 1:50,000 동래·월내 도폭(1978)](https://data.kigam.re.kr/map/)에서 읽은 충적층과 안산암의 경계다. 안산암은 동쪽 면 z −182 이남과 남쪽 면 x 625 동쪽에서 지표에 드러나고, 동쪽 면 z −545~−467에서는 도로 성토 바로 아래까지 올라온다. 지질도에서도 추정선이며 위치 오차는 약 ±50 m다. 높이는 모델 지형을 따른다.
- 추정(`interpolated`)은 나머지 전부다. 북·서·남쪽 면에는 확인된 시추 자료가 없어 수 m씩 다를 수 있다. [양산천 충적층이 40 m보다 두껍다는 보고](https://koreascience.kr/article/JAKO201205759626879.pdf)에 따라 x −300 부근의 암반을 EL −34 m에 놓았다. 모래층 5.5 m와 연약층 최대 14 m는 [양산 지역 현장의 평균 5.8 m와 15.0 m](https://koreascience.or.kr/article/CFKO200533239331743.pdf)에 맞추고 [물금 시험 부지의 점토 깊이](https://koreascience.or.kr/article/JAKO199711919835742.page)와 비교했다. 성토 전 지면은 EL 3 m로 가정했다.
- 숨은 단층은 같은 지질도에서 북쪽 면 x 291, 남쪽 면 x −273을 지난다. 이름은 적혀 있지 않지만 양산단층으로 보인다. [금산리 조사(2023)](https://koreascience.kr/article/JAKO202332657717727.pdf)의 위치와는 150~300 m 차이가 난다. 동쪽 경사 75°와 파쇄대 폭 60 m는 [양산단층 연구 종합(2020)](https://jgsk.or.kr/xml/26036/26036.pdf)의 지역 범위에서 고른 가정값이다.
- 지도와 보고서, 논문의 그림은 저장소에 넣지 않고 읽어 낸 수치만 반올림해 썼다. 자료별 재사용 조건은 확인하지 못했다. 이 단면은 시각화용이며 지반 조사나 설계에 쓸 수 없다.
- [지질 단면 검사](../tests/geology.test.ts)는 층 순서와 모서리 연결, 시추공 네 곳의 경계값, 암반 노출 구간, 물길 아래 지층을 확인한다.
