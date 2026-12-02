# POSTECH building detail models

The building meshes reuse the SNU/Gwanak BuildingGeometry.shell facade base and the OSM footprints/terrain from the POSTECH real campus map.

## Current detail passes

- **POSCO International Hall** — the official facility page lists five above-ground floors. The facade texture repeats five floor bands; individual window positions and floor heights remain schematic. https://www.postech.ac.kr/kor/college-life/posco_international_hall.do
- **Park Taejoon Digital Library** — the official library tour confirms a roof terrace on the sixth floor. A low parapet and deck are added as a separate child group; roof placement and dimensions are game approximations. https://libguides.postech.ac.kr/tour
- **Main Gymnasium** — the AURUM building record describes exterior painted steel pipe trusses. Procedural truss members are attached to the roof edge; spacing, height and colour are schematic. https://www.aurum.re.kr/Bits/BuildingDoc.aspx?num=58&page=1
- **Jigok Community Center** — POSTECH Times describes the curved form and dark-brown brick character. Instanced brick-course bands follow the OSM perimeter; course width and protrusion are approximations. https://times.postech.ac.kr/news/articleView.html?idxno=4423

No Mapillary photos were available in the last evidence artifact. The Mapillary token passed authorization but the 60 initial 50m searches returned zero images. A 250m road-sample search has been enabled. Photo-based profiles remain disabled until actual photos are downloaded, visually matched to a building, attributed and reviewed.


- **Jigok Community Center glass entrance** — POSTECH's international-member handbook describes a blue-glass facade and a large glazed entrance. A blue curtainwall, door, mullions and canopy are placed on the longest OSM frontage; exact entrance side and dimensions are schematic. https://www.postech.ac.kr/_res/postech/eng/etc/guide%20book.pdf
- **POSCO International Center curved roof** — the same official handbook describes a distinctive curved roof. A shallow barrel-roof shell is sized from the OSM footprint's principal axis; the arch rise and finish are visual approximations. https://www.postech.ac.kr/_res/postech/eng/etc/guide%20book.pdf


- **Student Union / Administration clock towers** — POSTECH Times identifies two granite-and-glass towers at the endpoints of the central pedestrian corridor, each with a 2.8m by 2.7m footprint. The towers are placed on the OSM building centroids; tower height and four-sided clock dials are schematic. https://times.postech.ac.kr/news/articleView.html?idxno=4423
- **78 Steps** — the same article documents 78 steps and a 13m rise. The 78-step OSM way is rendered as 78 instanced stone treads. Their vertical positions follow the local DEM (currently about 7.3m endpoint difference) to avoid floating; the official 13m and coarse DEM mismatch is recorded in userData rather than silently exaggerating terrain.

## 2026-12-02: C5 / convergence research building
[Official 2015-01-29 completion announcement](https://www.postech.ac.kr/kor/newscenter/university-news.do?articleNo=4680&mode=view) documents seven above-ground floors and one basement. The successful [Pages run 46690613499](https://github.com/yj-yu/postech-rpg/actions/runs/46690613499) artifact identifies C5 as OSM way 397201294 with four estimated floors and 15.8 m height. Only when OSM supplies neither height nor levels, the map builder now uses seven exterior floor bands for this exact named way; estimated height becomes 26.9 m using the existing formula. Footprint and SNU shell/texture code unchanged. Window geometry, materials, height and roof remain schematic; no photo or basement geometry added. Official campus map and brochure confirm the name; no imagery copied.

Validation: prior main Pages build/deploy succeeded; desktop/mobile screenshots inspected (general campus view, not C5 close-up). Five local Python campus-fact tests passed; isolated Chromium with actual Pages Three.js and shell generated seven UV floor bands and 26.9 m bounding box using C5 footprint. Local WebGL context creation failed; new C5 rendered appearance and fresh deployment remain unverified. Next: inspect new main Pages artifact, verify C5 metadata and capture close-up if available; investigate a different documented building (e.g. 무은재기념관). Mapillary probe closed; see MAPILLARY.md.


## 2026-12-02: RC and Mueunjae floor provenance
- RC (생활관 21동): [official RC introduction](https://freshman.postech.ac.kr/freshman/rc-program/about_rc.do) gives 13 floors, an exception to the ordinary dormitory range. Exact RC/21동 names plus the OSM dormitory tag are required before applying this fallback.
- Mueunjae Memorial Hall: [university-hosted press report](https://tjpark.postech.ac.kr/news/press-items/669.html) describes a five-story building; record as published_report, not a surveyed or primary official floor count. [Official campus map](https://postech.ac.kr/kor/university-introduction/campus_map.do) and [brochure](https://postech-brochure.com/status_04.php) corroborate the building name.
- Both fallbacks apply only if OSM has neither explicit height nor levels. Existing Gwanak shell/UV and OSM footprints remain intact; the existing estimated-height formula gives 49.1 m / 19.5 m respectively if applied. Materials, window layout, and roof remain schematic. No image or interior layout copied; no Mapillary approval.
- Validation: eight local Python unit tests passed, with uploaded code and test Git blob hashes matching the tested files. Prior Pages run 46690613499 build/deploy job success rechecked. New generated campus JSON and close-up browser render not yet verified; live campus JSON unavailable via this run's web access and commit workflow lookup returned no PR runs for previous main. Next: inspect this PR CI, confirm actual OSM names/tags and generated floor metadata for RC/Mueunjae/C5, and capture close-ups before claiming visual verification. If the OSM tag or name differs, verify identity before extending aliases. Mapillary bounded probe remains closed; no repeat requests.

### 지곡회관 북동쪽 도로 현관과 가로등

[네이버 거리뷰, 2025년 11월](https://map.naver.com/p/search/포항공과대학교?p=oJkhlMuktlkOnmNGNcgulg,-135,10,80,Float)에서 남서쪽으로 보면 낮고 넓은 계단, 밝은 디딤판 모서리, 짙은 유리문, 단이 진 벽돌색 차양이 보인다. 같은 지점에서 북쪽으로 돌리면 곡선 팔 끝에 밝은 등갓이 매달린 가로등이 보인다. 두 GLB는 사진 텍스처 없이 Blender에서 만든 원본 메시다. 현관 폭·단높이·유리 색과 가로등 높이·개별 등갓 배치·두 에셋 사이 거리는 게임용 근사다. 배치는 지곡회관 OSM 136173360의 북동쪽 외곽선을 기준으로 하며 측량한 문 좌표가 아니다.

지곡회관 지붕은 [북서 도로 측면·정면](https://map.naver.com/p/search/포항공과대학교?p=c8ikR8L4im8pTS4ZWruuXw,153.94,6.51,80,Float)과 위 북동 현관 거리뷰에서 확인한 낮은 활 모양 단면, 짙은 처마, 짧은 창띠, 분절된 은색 상부 덮개를 모델링했다. 연못 건너 시점은 나무에 가려 지붕 뒷면을 확정하기 어렵다. 곡률, 깊이, 창 개수 및 보이지 않는 면은 게임용 근사다.

## Photo-based campus exterior pass

- The library follows the [POSTECH library tour](https://postechlibrary.tistory.com/1130) and [official exterior references](https://www.postech.ac.kr/kor/college-life/digital_library.do). The model follows two mapped curtain-wall arcs and includes a projecting eave, a columned entrance and a grove using the existing Kenney CC0 pine asset.
- The ChangeUp Ground model follows the [POSTECH architectural overview](https://postech.ac.kr/kor/newscenter/university-blog.do?articleNo=42786&mode=view) and supplied street-level photos. The mapped outline controls its alignment. The recessed lower volumes, two upper slab bands, glazing and stepped roof are scaled estimates.
- The 78 stairs have 78 walkable treads on the mapped route. The coarse terrain gives about 7.3 m of elevation change along this line. The dormitory approach uses the existing OSM stair by Building 21 without a new elevation profile.
- The future scientist pedestal uses the [official campus map marker](https://www.postech.ac.kr/kor/university-introduction/campus_map.do?mode=getPlaceList&categoryId=56). Nobel's tabby model and patrol are original game geometry based on the submitted images. The bronze globe is placed in front of the Student Union for this scene.
- The main gate is modeled from the supplied photos and aligns to the [Cheongam-ro barrier node](https://www.openstreetmap.org/node/13959298803). Its dimensions are estimated.
- The PONIX easter egg uses the submitted mascot illustration, cropped to the character. The campus reference photographs are not bundled as textures.


## All-building A-quality target: residence reference pass
The [2026 housing guide](https://www.postech.ac.kr/_res/postech/kor/etc/dormitory%20guide_20260224.pdf), page 11, shows the campus housing layout and roof colour families. Twenty-four residence buildings (including RC and the women’s dorms) and four graduate apartment buildings receive individual reference-informed roof colour overrides only when no valid OSM roof colour is available. The [official RC introduction](https://postech.ac.kr/_res/postech/eng/etc/postech_rc.pdf), page 2, shows the RC 21 cream/orange/brick facade and glazed vertical strips, and LG Sangnam 20 red brick, large windows and light horizontal bands. New indexed exterior meshes reuse the SNU BuildingGeometry.quad writer. Existing footprint and collision are unchanged; window positions, unseen sides, dimensions and sampled colours remain approximations. Building 14's four floors are documented in the 2026 guide; 16, 18 and 20 use a four-floor midpoint of the official ordinary dorm range only if OSM has no explicit dimensions and names match. No photos are redistributed. Every OSM building now has an A-quality target in the browser inventory artifact, with mesh presence, data provenance, and partial reference status. This is NOT a claim of complete individual architectural reconstruction.


## Blender close-range residence pipeline
The existing photo-reference-informed RC 21 / LG Sangnam 20 plan is exported by Node into metric per-panel geometry. Blender builds actual solid window frames, glass, projecting sills and bevelled edges with distinct PBR materials; each GLB uses the OSM centroid as origin. The .blend authoring files, plan and triangle counts are available in the Pages smoke artifact when generation succeeds. At near distances the GLB replaces the planar facade overlay; at distance or if the Blender assets are absent, the original reference facade remains. The footprint, roof, ground, and collision geometry are unchanged. The model is still schematic, not photogrammetry. Local Blender is not installed in this session; successful generation and rendering must be established by the new CI run.
