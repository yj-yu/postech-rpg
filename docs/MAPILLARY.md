# Mapillary 기반 캠퍼스 현실화

관악 RPG의 [수집 도구](https://github.com/yj-yu/gwanak-rpg/blob/main/tools/mapillary_evidence.py)를 기반으로 개발한다. GPS 변환은 campus.json 스키마의 동쪽 +x, 남쪽 +z, 111320 cos(lat), 110574 m/deg와 일치한다. 실제 지도 파일만 허용하며 합성 지도는 거부한다. POSTECH의 실제 지도와 범위 검증은 선행 조건이다. campus-real.json은 현재 생성 도구의 별도 출력이며 CI에서 사용할 수 있도록 검증된 파일을 제공해야 한다.

## 실행
Python 3.9+. `python -m unittest discover -s tests -p test_mapillary.py` 로 오프라인 검사. `python tools/mapillary_evidence.py --campus campus-real.json --dry-run` 으로 표본 확인. GitHub repository Actions secret MAPILLARY_TOKEN을 등록하고 Actions에서 Mapillary campus evidence를 실행한다. 토큰은 앞뒤 공백 제거, 내부 공백 거부, Authorization 헤더 전용. 매주 화요일 04:23 KST 수집 예약. 지도 미준비 시 요청하지 않으며 명시적 blocked 요약을 남긴다.

도로 35m 표본, 50m 후보 거리, 최대 60회 기본 요청, 첫 페이지만 수집. 건물별 외곽 거리/방향 점수와 시퀀스 제한. GPS/촬영 방향/날짜/작성자/출처 링크를 JSON artifact에 기록. API 오류는 실패 처리. 사진 자체는 저장하지 않는다.

## 검토 및 변경 게이트
- 사진을 열어 실제 가시성, 촬영 날짜, 위치, 방향, 저작자, 라이선스를 확인한다. [API](https://www.mapillary.com/developer/api-documentation/), [라이선스](https://help.mapillary.com/hc/en-us/articles/115001770409-CC-BY-SA-license-for-open-data).
- 기존 3D 화면과 동일 시점 비교. 차폐 또는 위치 불명확 시 보류. 얼굴/번호판 식별이나 실제 제한시설 조사 금지.
- 가로등, 벤치, 볼라드, 연석, 표지판, 조경부터 개선. 건물 전체/지도/저장/충돌 변경 금지. 독립 Three.js 소품 모듈 및 증거 ID 기록.
- PR에 출처, 변경 전후 스크린샷, 모바일 FPS/드로콜, 보행/운전 회귀 테스트를 기록하고 명확히 좋아진 경우만 병합한다.
- 수집 workflow는 읽기 전용이며 main을 자동 수정하지 않는다. 실제 AI 이미지 비교 및 에셋 생성/검증은 아직 연결되지 않았다.

## 상태
메타데이터 수집기, 검증/표본화, 오프라인 테스트, 주간 Actions 설정 구현. 실 API, 사진 검토, 에셋 교체, 화면 비교 및 모바일 테스트는 미검증. 실제 지도 준비 전에는 수집하지 않는다.

## UW 방식 연동 업데이트
이제 workflow가 실제 OSM 지도를 자체 생성하며 두 secret 이름(MAPILLARY_TOKEN, MAPILLARY_ACCESS_TOKEN)을 검사한다. UW `tools/review_mapillary.py`의 메타데이터/썸네일 다운로드 방식으로 최대 30장 검토 JPEG와 출처를 evidence artifact에 보관한다. 토큰 및 CDN URL 미출력. 사진은 검토 전용이며 Pages에 자동 게시하지 않는다. SNU BuildingGeometry 원본을 이식하고 OSM 기반 기본 벽·창·층·지붕 모델을 적용했다. 사진 기반 변경은 `facade-observations.js`에 승인된 OSM ID별 profile과 출처를 작성할 때만 적용된다. 현재 승인 사진은 없음. 실제 API 실행 및 공개 배포는 아직 미확인.


## Sparse coverage search
A successful token/API preflight is not evidence of imagery coverage. Metadata showed 60 queries and 0 image candidates at the initial 50m radius. The search now uses a 250m bbox around each sampled OSM road point and retains candidates within 250m; building association remains stricter (80m to footprint plus compass direction). This broader search may return nearby off-campus roads, but only images geometrically matched to a campus building should be reviewed. No image profile is approved automatically.


## Collection diagnostics
Each evidence run now records integer counters for API response rows, empty searches, malformed IDs/coordinates, distance and heading exclusions, duplicates, per-street display limits, per-building sequence/result limits, and final matched image IDs. Search radius is 250m around each OSM road sample; final building matching remains 80m plus camera heading. This separates successful authentication from actual image coverage.

## 2026-12-02 bounded coverage follow-up
Run [46682743035](https://github.com/yj-yu/postech-rpg/actions/runs/46682743035) authorized the alternate secret and completed 60 searches at 250 m with zero response candidates and zero review images. The next workflow probes a 400 m API bbox/candidate radius, while the road-sample radius remains fixed at 250 m from named campus buildings and facade matching remains 80 m plus heading. The diagnostic artifact records both radii. This is a coverage probe, not verified imagery; do not approve facade profiles without reviewing actual photos and attribution. Scheduled and unrelated-code push retries are paused to avoid redundant requests; manually dispatch only if coverage or the search method changes. Next: inspect the new run and review artifact; if all 60 searches remain empty, record no imagery returned in the sampled area and do not repeat this query. Continue official-source modeling after checking the existing Pages smoke. No changes to fictional expansions.

## 2026-12-02: coverage probe closed
[Run 46687795860](https://github.com/yj-yu/postech-rpg/actions/runs/46687795860), artifact 15510131563, was downloaded and inspected. The alternate secret was authorized; the other secret was missing. The 400 m probe (250 m road-sample radius) completed 60 queries with response_candidates=0, empty_searches=60, unique_images=0, final_images=0, photo-review.json=[] and no JPEGs. No imagery returned in the sampled area/first API pages, not a claim about all Mapillary coverage in Pohang. Do not repeat the same query; manual collection only if coverage or method changes. No approval profiles added.
