# 자료 이용 조건

이 저장소의 지도·지형·건물 자료는 아래 공개 자료를 가공해 만들었다. 자료마다 원래의 이용 조건이 그대로 적용된다. 수집 방법과 파일별 설명은 [공간자료 재현](data/README.md)에, 앱 안내창에 나오는 출처 목록은 [출처 목록](data/credits.json)에 있다.

## 가공 데이터베이스는 ODbL 1.0

`data/snapshot/`과 `public/scene/`의 가공 데이터베이스(`map`, `extra`, `northern-rail`, `regional-links`, `regional-plans`, `skyline`, `city`, `tiles/*`, `edgeways`, `outer-streets`, `outlines`, `regional-rail`, `riverbeds`, `alignment`, `mobility` 등)는 OpenStreetMap과 Overture Maps Foundation 자료를 다른 자료와 결합해 만든 파생 데이터베이스다. 이 데이터베이스는 [Open Database License(ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공한다. 쓰거나 고쳐 배포할 때는 아래 출처를 밝히고, 고친 데이터베이스도 같은 ODbL 1.0으로 제공해야 한다.

모형을 찍은 화면과 이미지(`docs/verification/`, `public/scene/overview.webp` 등)는 ODbL의 산출물(Produced Work)이며 © OpenStreetMap contributors를 표시한다.

## 출처

- **지도**: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
- **Overture Maps Foundation** 2026-11-18.0 ([overturemaps.org](https://overturemaps.org), [원출처 표기](https://docs.overturemaps.org/attribution/)): 건물과 교통 자료 가운데 원출처가 OpenStreetMap(ODbL 1.0)이거나 아래 동아시아 건물(CC BY 4.0)인 것만 썼다.
- **동아시아 건물**: Qian Shi, Jiajun Zhu, Zhengyu Liu, Haonan Guo, Mengxi Liu, Zihong Liu, Xiaoping Liu, [doi:10.5281/zenodo.8174931](https://doi.org/10.5281/zenodo.8174931), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **표면 높이**: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- **위성 영상에서 만든 자료**(식생 격자, 원경 색): Contains modified Copernicus Sentinel data 2025.
- **공공데이터포털**(이용허락범위 제한 없음):
  - 국토교통부 [건축물대장 표제부](https://www.data.go.kr/data/15044720/fileData.do)
  - 소상공인시장진흥공단 [상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do)
  - 양산시 [버스 정류장](https://www.data.go.kr/data/15156436/fileData.do), [노선별 정류장](https://www.data.go.kr/data/15160339/fileData.do), [정류장 간 이동시간](https://www.data.go.kr/data/15160349/fileData.do)
  - 국토교통부 [전국 버스정류장 위치정보](https://www.data.go.kr/data/15067528/fileData.do)
- **국토지리정보원 [연속수치지형도 건물](https://www.data.go.kr/data/15125047/fileData.do)**: 공공누리 제1유형(출처표시). 일부 단지의 대표 외곽을 재구성할 때 참고했다.
- **지질과 시추**: 한국지질자원연구원 1:50,000 지질도 동래·월내 도폭(1978)과 한국토지공사 양산물금지구 토질조사보고서(1999)에서 경계 위치와 깊이를 읽어 반올림한 수치만 썼다. 지도와 보고서 자체는 넣지 않았다.
- **양산시** [양산타워 시설 안내](https://www.yangsan.go.kr/yangsantower/contents.do?mid=0101000000)의 건축 제원.

## 저장소에 넣지 않은 것

모양과 위치를 대조하려고 본 거리 사진, 로드뷰, 항공·위성 지도 서비스 화면, 사용자가 보낸 사진은 저장소에 넣지 않았다. 거기서 읽은 치수와 위치는 반올림해, 방향 표지에서 읽은 글자와 숫자는 그대로 기록했다. 읽지 못한 글자는 지어내지 않고 비워 두었다.

이 모형은 측량 성과가 아니다. 설계, 시공, 법적 판단에 쓰지 않는다.
