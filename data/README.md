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
