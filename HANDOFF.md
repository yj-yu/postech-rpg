# POSTECH RPG handoff

Sources: [KAIST HANDOFF](https://github.com/yj-yu/kaist-rpg/blob/main/HANDOFF.md), [Gwanak HANDOFF](https://github.com/yj-yu/gwanak-rpg/blob/main/HANDOFF.md).

Initial standalone prototype follows KAIST module boundaries, not a direct port. Three.js r160 CDN. Serve via python3 -m http.server 8000. campus.json is explicitly synthetic; no real geography. PRPG namespace and postech.* storage isolate projects. No vehicle physics, networking, collision, or real map yet. Next: pin upstream commits, review licensing, port shared input/vehicle/combat modules with adapters and tests; reuse OSM/elevation pipeline for public campus only; use Gwanak MiniGames.spot and RPGSave.register patterns for festivals and friendships. Do not copy KAIST-specific ground assets or server endpoints. POSCO and marine zones are fictional. Add Playwright desktop/mobile smoke tests before public release.


## 브랜치와 PR 정리(2026-12-06 사용자 방침)
- 작업 브랜치와 PR은 끝나면 바로 정리한다. main에 들어간 브랜치는 원격에서 지우고, 반영했거나 그만둔 PR은 바로 닫는다(열린 PR 브랜치와 다른 세션이 쓰는 중인 브랜치는 그대로). 클라우드 세션은 프록시가 브랜치 삭제를 막으므로(HTTP 403) 지울 브랜치를 `/mnt/project-files/branch-cleanup/pending.tsv`(저장소, 브랜치, SHA)에 적고 사용자에게 알린다.
- 인수인계 문서는 다음 AI가 읽기 부담 없게 짧게 유지한다. 끝난 할 일과 지난 기록은 그때그때 지우거나 `docs/archive/`로 옮기고, HANDOFF.md와 ACTIVE-WORK.md에는 지금 상태, 지킬 규칙, 다음 할 일만 둔다.

## Second prototype iteration
Added standalone vehicle driving/exit, speed HUD and five timed activity interactions. These are prototypes, not direct upstream ports. No collision, traffic AI, wanted system or multiplayer yet. Synthetic campus remains default. Map tooling outputs a separate file pending renderer migration.

## Named campus placeholders
Added official-map-based place names and original procedural placeholder geometry. All coordinates and appearances remain fictional; do not feed this map into Mapillary. Existing POI ids, save keys, controls and map bounds preserved. Naver street view and Mapillary not yet inspected. Replace individual assets after evidence review.

## Exploration quest book
Six data-driven exploration quests use existing postech.visits.v1 IDs. XP bonuses are derived, never incrementally granted; old saves remain compatible. Level is 1+floor(XP/100). Browser testing remains pending.

## Campus humor
memes.js adds ten fictional location-based jokes with separate postech.memes.v1 collection. Historical inspiration for 78공고 and phoenix references POSTECH Times; dialogue is original, not real student quotes. Browser test pending.

## Campus NPC prototype
Eight fictional student NPCs walk local loops and offer two original dialogue lines each. Separate postech.npc.talk.v1 collection. No real-person likenesses or schedule data. No NPC collision/pathfinding yet; browser tests pending.

## Synthetic lighting and street furniture
Added campus-lighting.js: device-clock-derived KST day/night (fixed stylized dawn/dusk, not astronomical time or weather), 24 original instanced streetlamps, two nearby point lights, window glow, stars, and shared box materials. Split crossing road surfaces to avoid z-fighting. No save/POI changes. These are fictional assets, not evidence-based reconstruction. Run `node tests/lighting.test.cjs`; actual WebGL/FPS/mobile visual review still pending. Mapillary remains blocked pending validated real campus geometry.

## Pages deployment
Push to main triggers static/unit checks, builds a minimal runtime site with pinned local Three.js and license, then Chromium desktop/mobile viewport smoke checks before Pages deployment. The mobile smoke uses injected movement keys and is not a full touch control test. Actual public deployment success must be verified in Actions and the public URL. If configure-pages cannot enable Pages, repository owner must select GitHub Actions under Settings > Pages.

## Research activities
Four original three-question games use campus POI proximity and separate postech.research.v1 best scores, with a research stamp for perfect scores. Inspired by Gwanak researchgames.js concepts; no dependency on its engine. Run node tests/research.test.cjs. Browser testing pending.

## Engine collision
Original collision.js provides substepped circle-vs-box sliding, bounded movement and safe vehicle exits. world.js records solid mesh footprints for tall synthetic boxes and tree trunks (not low decorative meshes or terrain). Walking and vehicles share collision; car speed stops on contact, blocked exits remain inside. Inspired by KAIST player/world separation and Gwanak modular hooks; no copied code, no map or save changes. Run node tests/collision.test.cjs. NPC/vehicle-to-vehicle collisions, stairs elevation, actual WebGL checks still pending.

## 2026-12-01: Pages regression follow-up
PRs #1–5 reviewed and merged into main: historical save, real mobile touch visit, RC laundry lore, project-subpath test, runner pin after Ubuntu 26.04 failed Chromium install. The existing collision commit arrived concurrently, so no duplicate collision module was pushed. Follow-up PR changes existing Pages smoke to serve ONLY under /postech-rpg/, verify every runtime script/asset HTTP 200, send genuine two-finger Chromium CDP touch events (no injected game keys), verify release and modal closure, and keep HUD scrollable. Browser CDP touch/release verified in isolated Chromium fixture; whole-game CI still pending. Next check current main deployment before merging this follow-up, then validate collision and integrate real geography. Real multiplayer and actual map are not yet implemented.

## Real geography migration
Pages builds OSM + Terrarium via existing tools, matches stable POI IDs only by unique named OSM features, publishes generated map as campus.json and requires actual geometry in smoke tests. Unmatched quest locations are listed and unavailable pending official coordinates. Original synthetic map remains local fallback only. Real renderer supports metre bounds, elevation interpolation, road strips, extruded footprints, polygon collision, road spawning and elevation-aware movement. Actual upstream download, build and browser deployment not yet verified. POSCO/marine fictional expansions not yet attached to real map; saved IDs retained. Next: verify Actions, correct POI names from official map, cache vetted map artifact and test performance.

## Science War practice (campus life)
Added an original five-question randomized practice quiz, available from HUD while on foot even when real map POIs are unmatched. Ten original science/math/CS questions, immediate explanations, replay, best-score badge at 5/5. Separate `postech.sciencewar.best.v1` key; existing activity/visit/research saves unchanged. Official festival source: https://www.postech.ac.kr/kor/college-life/festival.do (Science War includes science quiz). No actual competition scores or official questions; fictional practice, no physical location asserted. Run `node tests/science-war.test.cjs`. Pure rules and dialog flow exercised with JS test double; browser/Pages pending.

## Shared graphics assets and minimap
Imported three byte-identical CC0 Poly Haven ground textures from KAIST and two Kenney CC0 nature meshes from Gwanak. Added world-space ground UVs, joined road ribbons, instanced oak trees in mapped woodland and cached north-up minimap. Pine and soil are staged for later use. No campus-specific geometry imported. Browser visual/FPS verification pending. See docs/ASSET_CREDITS.md.

## Shared student rig and orbit camera
Ported KAIST procedural student mesh and gait, replacing box avatar with a group preserving root center/visibility semantics. Added mouse/touch orbit, pinch/wheel zoom, V/button camera presets and camera-relative walking. Works with both map modes by design; vehicle camera uses same orbit. Syntax and orbit math checked; browser appearance, gestures and full vehicle interaction pending. Existing saves unchanged.

## Merge and release freshness
Merged reviewed PRs #7–11 into main. Pages now stamps root script URLs and displays commit prefix, runs source-map artifact validation, and smoke-tests installed articulated student rig and camera preset switching. First-walk guidance no longer assumes a fixed compass direction. Public deployment and full browser tests not verified in this run.

## Direct shared asset migration
Both KAIST RPG (fc4b531458eb7b6962fd8b5ee5fbe38edb563b3f) and Gwanak/SNU RPG (15863d8b5f51132f42930b521da25ed253856e7e) are read-only upstream sources. Ported KAIST vehicle mesh factory, 3 vehicle body types and rotating/steering wheels; NPCs now use same articulated student model. Imported 14 CC0 Gwanak GLBs and r160 GLTFLoader, linked speculative props around named POIs away from road/building footprints. Map, save keys, quest IDs untouched. Model source credits retained. Syntax and pure math checked; WebGL model appearance, full collision, load/performance and live Pages still need validation. Existing GTA traffic/wanted/door transition not ported in this change.

## Climate and surrounding terrain
Ported Gwanak seasonal particle functions and ring perimeter sampling. POSTECH climate uses local seasonal mean temperature and relative precipitation for fictional weather, automatic KST season or user overrides. Visual-only distant DEM rings generated at Pages build and embedded in map; existing campus edge heights retained. DEM download is optional so network failure does not block campus deployment. No Seoul geographic assets. JS syntax and pure model checks passed; actual network generation and browser visual verification pending. Next: check Pages, tune fog/terrain seam and add verified vegetation seasonal materials.

## Fleet migration and HUD
Merged PRs 12–14, imported complete 15-type SNU procedural fleet catalogue and model factories, with POSTECH adapter. Replaced four local models by up to 15 safely spaced drivable models; actual count depends on free road points. Corrected steering sign (D/right positive, A/left negative, reverse inverted) and per-model collision radius. No SNU shuttle atlas; procedural bus used. SNU traffic, damage, racing, purchase, flight, wheel animation and multiplayer not ported. KAIST-style light HUD, XP bar, compact controls and dialogs. Syntax and catalogue/steering tests checked; full browser and Pages pending.

## Direct UI and vehicle pose reuse
Copied KAIST ui.css unchanged to kaist-ui.css from ebdc2710d7a6ea18964b6c9654c85f9e313d71bb; POSTECH DOM adapter uses upstream hud/overview/stat/quest/mini/hint classes, local UI stylesheet only for project-specific content and existing controls. Copied Gwanak vehicle-pose.js from a58d442588db098b307e39819497ffcd7a21982c with ground accessor adapter. Vehicle nose orientation and wheel contact use SNU +Z convention; chase camera follows vehicle direction with free-look grace, map marks heading. JS syntax checks passed. Browser rendering and live deployment not confirmed. No open PRs at initial check.

## Building names and options
Ported KAIST building-card function from ebdc2710d7a6ea18964b6c9654c85f9e313d71bb; real OSM named buildings get bounded nearby 3D sprite labels and footprint-distance interaction. No guessed names, floors marked estimated where default. Options dialog (gear/O) stores graphics resolution, building labels, vehicle chase follow and camera distance; existing season and weather controls moved into it. Minimap marks fleet positions. Syntax and distance/name checks passed; full browser and public deployment pending.

## Terrain contact and road allocation (2026-12-01)
Real terrain heights now use the same NE–SW triangle diagonal as Three.js PlaneGeometry, rather than a bilinear surface that can differ from the drawn ground in saddle cells. Removed unused duplicate road triangle allocation. Motor-road class allowlist controls spawn candidates; pedestrian/path/steps/cycleway materials are separated. This is a road-type heuristic, not verified access permission. Pure JS regression tests executed in an isolated JS runtime (not Node/Chromium); browser CI pending. No coordinates, save keys, POIs, or fictional expansion locations changed. Mapillary workflow still needs a validated real map and verified public campus boundary before collection; no token or photos accessed.

## Engine input ownership and fleet contact (2026-12-01)
Keyboard aliases and individual touch pointers now own their pressed actions independently; dialog focus, hidden page, pagehide and blur clear all input. Native focused buttons keep Space/Enter behavior. Vehicle movement collides with other parked vehicles using existing conservative circular fleet radii, and exit distance scales to the active vehicle's radius while excluding all vehicle envelopes. Removed duplicate per-frame driving camera update; shared camera remains authoritative. No changes to save keys, map IDs, UI markup or other repositories. Reviewed open PRs #15–17 (no runtime file overlap). Existing collision and new input/fleet contact assertions executed in isolated JS runtime; full Node/browser/Pages pending. Gwanak multiplayer v3/v4 hello/p/ps format reviewed; real network server/client and account persistence not implemented in this patch.

## SNU multiplayer v4 migration
Direct server core/Worker/Node import from a58d442588db098b307e39819497ffcd7a21982c; separate Worker name, DO namespace and local data. Browser adapter supports token login, creation, p/ps, chat, channels, moderation and character visit saves. Other gameplay messages disabled. Cloudflare deployment manual, endpoint via Pages variable. Syntax checked; server and browser tests not yet executed. See docs/MULTIPLAYER.md.

## Direct Gwanak UI migration
Copied Gwanak RPG inline base CSS, ui.css and menus.css from a58d442588db098b307e39819497ffcd7a21982c as gwanak-base.css, gwanak-ui.css and gwanak-menus.css. Ported original student-book menu shell from menus.js; local tabs bind POSTECH character, quest, campus, lobby and settings APIs. Replaced KAIST layout with SNU dark panel HUD, left minimap, start title, searchable campus map using real local data, mobile controls and separated lifestyle panel. No fake GPA/health/money or unimplemented SNU tabs. JS syntax verified; browser screenshots and public deployment not yet checked.

## Science War football practice (campus life)
Added a separate five-shot penalty practice in the campus-life panel (생활). Official 2026 schedule lists football at the main stadium: https://pokawar.postech.ac.kr/pokawar/index.do ; official facility description: https://www.postech.ac.kr/kor/college-life/stadium.do . Fictional local game, not real player identities, scores or probabilities. Explicit keeper position, three accessible direction buttons, no time pressure, randomized goalkeeper positions, immediate results, replay and best-score stamp in isolated `postech.penalty.best.v1`. Existing saves unchanged. Vehicle entry blocked; normal native-dialog keyboard handling retained. Node-compatible test `node tests/penalty-practice.test.cjs` added; rules, existing science quiz and simulated dialog flow executed in isolated JS runtime, not Node or Chromium. Full browser and Pages verification pending. Reviewed open PRs #15–22, no activity-module conflicts identified.


## Final SNU HUD layer
The screenshot reference is the *ui-polish.js* layout, not base ui.css. Imported original CSS from Gwanak ui-polish.js and quest-nav.js, original Panels module (POSTECH storage namespace), original buildBar/buildMini shell functions with POSTECH actions. HUD top-left, clock/minimap top-right, goals beneath, bottom dock, left chat and right action column. No fake inventory/HP/rankings. Pages CSS cache bust and latest-only concurrency, smoke updated for actual visible dock; browser and live deployment pending.

## UW Mapillary workflow and SNU building shell
Fixed missing real-map prerequisite in evidence workflow by generating OSM/DEM, accept both secret names, download attributed review photos with UW approach. Imported SNU BuildingGeometry.shell; actual footprint, roof/wall materials, window/bay and floor textures. Reviewed photo profile gate keyed by OSM way ID, intentionally empty until photos reviewed. No unverified Mapillary photograph used. JS syntax checked; API and browser deployment pending.

## SNU clock, sky and real waterways
Direct Gwanak clock/speed controls, solar/lunar formulas, sky shader and palette (Pohang coordinates), stream renderer. Default starts 08:20 in game, 1 game minute per 10 actual seconds; local clock save. SNU multiplayer common clock is not yet integrated. OSM waterways now render, source widths distinguished from estimates, covered channels skipped. Existing Mapzen terrain elevation retained; no surveyed depth or new downloaded photos verified. JS syntax checked, actual map and browser verification pending. Sources: https://www.mapzen.com/blog/terrain-tile-service/ and https://wiki.openstreetmap.org/wiki/Waterways .

## Mapillary preflight and public facility dimensions (2026-12-02)
Observed Actions run 46670625987: unit tests passed, secret delivery failed with `No usable Mapillary Actions secret delivered`; no artifacts or photos, API never called. Both names were mapped from repository secrets. New sanitized preflight distinguishes missing/malformed secrets, API HTTP failures and authorized empty results; tries alternate named secret on rejection, passes only selected secret NAME through GITHUB_ENV, uploads diagnostic even on failure. Repository owner must supply a usable repository Actions secret MAPILLARY_ACCESS_TOKEN (or MAPILLARY_TOKEN); no access to create secrets in this run. Official library tour https://libguides.postech.ac.kr/tour documents six floors; official residence page https://postech.ac.kr/kor/college-life/dormitory.do gives 3–5 floor range. New build fallback uses six library floors and midpoint four only for named dormitory blocks with no OSM height/levels. Floor source metadata retained, computed height explicitly estimated. No picture redistribution or approved photo profiles. Six new Python unit tests executed locally with mocked API. Latest Pages run 46676007749 generated real OSM/elevation successfully but browser smoke timed out on desktop movement (tests/pages-smoke.cjs:41); not a verified release. UI/engine thread should investigate, no UI changes made here. PRs #26–29 touch facade-models.js/real-world.js; untouched to avoid collision. Next: check new evidence run's sanitized artifact and verify actual generated floor metadata and photos when authorized; review pending building PRs, avoid duplicating their work.

## Node static hosting security refresh (2026-12-02)
PR #20 originally passed protocol CI but diverged from main. Reconciled with current main, preserved endpoint-connect test and expanded explicit root allowlist to every current index.html runtime JS/CSS. Added index-to-allowlist regression assertion. No credentials or deployment changes. Latest Pages run 46678941271 failed at desktop movement smoke line 41; previous successful Pages run 46677058594 is not latest main. Next: check refreshed PR CI before merge; diagnose desktop movement with actual keyboard/focus/frame telemetry, then verify mobile and two clients. Production POSTECH endpoint/Worker still unverified.


## PR integration and Mapillary radius expansion (2026-12-02)
Merged #15, #16, #19, #21–25 to main. #17 is superseded by Gwanak Panels; the POSTECH status panel now defaults collapsed on phones. Ported #18 facing-building ray labels into the current SNU HUD without the obsolete KAIST #menu container. Ported #20 Node static allowlist/security with the current runtime script/style allowlist, HEAD, MIME, nosniff, symlink and private-save protection; combined endpoint-connect and static tests. Building details from #26–29 combined: POSCO International 5 floors (official facility page; window layout schematic), library roof terrace (official six-floor tour; 18x10m schematic), gym pipe truss (AURUM source; geometry schematic), Jigok curved brown brick bands (POSTECH Times source; band dimensions approximate). PR comparison screenshots are developer-generated documentation, not Mapillary imagery.
Mapillary token is authorized but the first successful API run found 0 image candidates at 50m. Search radius widened to 250m around OSM road samples; only facade evidence within 80m of a building and acceptable heading may be approved. Photos remain unreviewed until a new artifact provides actual JPEGs and creator/license metadata. Added ray/profile tests and browser assertions for all four building features. Await new Mapillary and Pages runs.


## PR30–32 integration (2026-12-02)
Ported #30's PR-only Pages workflow (no deployment permissions on pull_request), real title-screen smoke path, HUD/minimap/goal/dock layout assertions, settings/quest/chat checks and delayed-dialog input fix. Ported #31 Gwanak bicycle-model steering with smoothed input and reverse-aware yaw; Node symmetry/wheelbase tests plus Chromium keyboard/multitouch browser test are now in Pages CI. Ported #32 Mapillary integer diagnostics while retaining 250m query radius and 80m building/heading filter. Run node tests/steering.test.cjs, python tests/engine-steering-browser.py, and python -m unittest discover -s tests -p 'test_mapillary*.py'.

Mapillary query radius signature fixed: the collector now passes the configured 250m radius into the Graph API bbox as well as road-candidate filtering. Added a mocked URL regression asserting a 500m bbox width. Earlier run failed before API collection due a stale three-argument query signature; the next run is the first valid widened search.


## Spring festival snack booth (2026-12-02)
Reused Gwanak researchgames snack catalogue, preference matching and subset feasibility/scoring in a fictional POSTECH spring-festival booth. Added to the existing campus-life activity panel, 3 untimed shopping rounds, generated fictional friends, local-only best score key, explicit no-real-prices/no-allergy-advice disclaimer. The original PR #34's source and unit test are included; check browser smoke before release.


## Official handbook building details (2026-12-02)
Added the POSTECH handbook's Jigok blue-glass facade/large entrance as a glazed entrance volume with mullions and canopy, alongside the existing curved-perimeter brick bands. Added POSCO International Center's distinctive curved roof as a shallow barrel-roof mesh scaled from its OSM footprint. Both placements and dimensions remain schematic because no licensed close-range building photos were returned by Mapillary. Pages smoke now asserts the Jigok glass entrance and POSCO curved roof alongside the previous four building features.

CI note: Python Playwright binding pinned to 1.51.0 because the runner's package mirror does not publish 1.51.1; both 1.51.0 and Node Playwright 1.51.1 use Chromium revision 1161.


## Central axis landmarks (2026-12-02)
Imported POSTECH Times clock-tower dimensions and material description into both endpoints of the Student Union–Administration pedestrian corridor. Added four-faced clock dials. Added 78 individual instanced stone treads on the named OSM 78계단 path; local Mapzen DEM shows only ~7.3m rise while POSTECH Times documents 13m, so mesh follows DEM for ground contact and records the official figure for future higher-resolution correction. Browser smoke now asserts both towers and all 78 stair instances.


Mobile HUD layout fix: the Gwanak panel manager sets an inline left coordinate; force the goal tracker to the right column so its minimized chip sits below the minimap rather than overlapping the status panel.


Responsive layout validation: desktop goal panel stays in the right column; on narrow phones the Gwanak panel manager intentionally collapses it to a compact chip under the left status panel while the minimap remains at top-right. Browser smoke now tests the two layouts separately.


## All-building A-quality target / housing reference pass
User explicitly requests A-quality for every civilian building, no B/C downgrades. Keep the real OSM inventory and each identity; do not label generic models A-complete. Official housing guide p11 and RC introduction p2 inspected visually: individual roof colour families for 28 mapped residence/apartment IDs, exterior indexed quad panels for RC21 and LG Sangnam20; correct missing floor fallbacks for 14/16/18/20 with provenance. Browser QA writes a full building inventory by OSM ID and checks each mesh plus the two facades. Exact dimensions and unobserved faces remain approximate. No source imagery distributed. Existing PR75 ordinary dorm sill changes remain separate; this pass changes real-world.js, not facade-models.js. Continue individual reference work and close-up renders until all buildings meet the same standard. Fictional marine theme remains separate from actual military locations. New browser deployment pending.

## Blender residence assets
Add an optional Pages build of Blender-authored RC21/Sangnam20 GLBs directly from the existing residenceFacadePlan. Real 3D bevelled frame/ledge boxes and material groups, source .blend archived, GLB metadata/budget validated, model/footprint match required at runtime. Near/far LOD uses original reference facade fallback. Browser smoke checks manifest load and LOD. Local Blender unavailable; CI result pending. Do not report Blender assets generated until the artifact and actual rendering are verified. Continue individual models, not blanket schematic A-grade certification.


## Wiki campus culture expansion
Read Gwanak lexicon.js at bd59541e9db26ebccb1994aab5cc1575c980522c and extended the existing direct-port discover/learn/save loop with 14 POSTECH entries and four fictional local jokes. Campus and club wiki topics paraphrased and explicitly marked unofficial; official club/committee references linked. Existing local save key and place IDs preserved. No real-person details, copied wiki prose or invented current club rules. Syntax and ID invariants checked in JS isolate; full browser and Pages CI pending.

## Main integration
Reconcile lexicon catalogue expansion with discovery regression from integration/fix-lexicon-release-bd7e0e3. Merge page8 best-score refresh (#82) without overwriting other research activities. Update static allowlist with all current runtime scripts/styles. Full CI pending.

Integrated staged net-rides bridge #81, no runtime activation; retain two-client verification gate.

Integrated #75 Gwanak dorm window sill geometry and fixed-camera A/B metrics into current main, preserving Blender and whole-campus inventory audits. Dimensions schematic; current combined CI pending.

Integrated #80 Blender export budget correction and independent rendered GLB audit; fallback remains explicitly distinguished from real generated assets. Combined CI pending.

Integrated #73 kickboard model/standing rider and steering/speed changes into latest engine, retaining recoil and other regression coverage. Earlier server allowlist issue addressed separately; combined CI pending.

Integrated #78 route/collision rejoin core and optional engine hooks while preserving kickboard. Runtime module intentionally not loaded until current browser/traffic collision checks and performance verification pass; it is staged, not live traffic.

## 거리뷰 도로 모델링 인수인계

현재 우선순위는 캠퍼스 도로·골목 전체의 거리뷰 대조와 3D 모델 갱신이다. 실제 게임에 배포된 `campus.json`으로 `python tools/streetview_review_map.py campus.json review.geojson`을 실행하면 OSM way별 대조 목록이 나온다. `docs/streetview-road-observations.json`에 파노라마 ID, 방향, 확인한 부분, 대응하는 도로 ID와 좌표를 남긴다. 한 촬영지에서 본 건물 앞부분은 부분 확인으로 기록한다. 다음 회차는 직전 관찰 범위의 끝에서 인접 교차로까지 이어 가거나 아직 기록이 없는 골목으로 옮긴다. 영상이 없는 구간은 사유를 명시하고 다른 구간으로 진행한다. 확인한 형태를 자체 모델로 구현한 뒤 보행 눈높이에서 검증하고 main에 푸시한다.


## Real-map exploration objectives
Pages 47052303435 successfully deployed main 4dea15a and reports 16 matched / 8 unmatched gameplay locations. Keep all six legacy quest IDs and visit saves unchanged; mark incomplete quests with absent destinations as preparation-only, exclude them from HUD active goals, and add three independently completable routes using existing mapped sites (Jigok evening, RC homecoming, campus exchange). XP remains based on actually visited objectives, including already completed legacy quests. Prototype catalogue unchanged. Current full browser/Pages verification pending.

## 에타버스 공개 사진
- P 또는 카메라 버튼으로 현재 게임 화면을 촬영한 뒤 확인 창의 올리기 버튼으로 공용 갤러리 `/photos`에 school=postech로 전송한다. 선택 닉네임과 설명을 사용하며 기존 멀티 서버와 별개다. 삭제 토큰은 `univ.myphotos`에 저장한다. 로컬 서버 정적 파일 허용 목록에 업로드 클라이언트를 추가했다. 공용 규격 검사: `node tests/etaverse-photo.test.cjs`.

## 실제 지도 장소 연결 (2026-12-03)
이름이 OSM에 따로 없던 게임 장소 5곳을 공개 OSM 태그와 이미 매핑된 건물로 이었다. 체육관은 building=gymnasium 대학체육관(way 136961863), 체육대회는 학생회관 옆 대운동장 달리기 트랙(677350312), 테니스장은 대학체육관 350 m 안에서 가장 큰 sport=tennis 코트, 생활관은 기숙사 무리 한가운데에 가장 가까운 기숙사(21동 RC 제외), 시계탑은 학생회관 옥상 시계탑의 본관 쪽 바깥 자리다. 좌표는 모두 OSM 도형에서 계산하고 `coordinate_source`에 근거를 남긴다. 이를 위해 build_campus.py가 면(area)에 `osm`, `sport`를 같이 낸다. 남은 미연결은 festival(해맞이한마당은 고정 장소 근거 없음), steel, marine(가상 구역) 3곳이고, 막혀 있던 옛 퀘스트 2개가 다시 열린다. 확인: `node tests/quests.test.cjs`, `python -m unittest tests/test_osm_artifact.py`.

## 운동장과 코트 (2026-12-03)
`sports-fields.js`가 OSM leisure=pitch, leisure=track 면(원점 700 m 안, 16곳)을 바닥 재질로 깔고 규격 치수 선을 각 발자국 안에 맞춰 그린다. 대운동장은 붉은 트랙 레인과 축구장 선, 골대, 테니스 코트는 패드 폭에 맞춰 1~2면과 네트, 농구장은 키, 3점선, 골대, 풋살장은 작은 골대. build_campus.py가 면에 `surface` 태그도 낸다(없으면 종목별 기본색). 발자국과 종목은 OSM 근거, 선 배치, 색, 골대 위치는 규격을 맞춘 도식이다. 그리기 호출은 색별 바닥 몇 개 + 선 1개 + 장비 InstancedMesh 1개. 시험 `node tests/sports-fields.test.cjs`.

## 거리 시설과 가로수 줄 (2026-12-03)
build_campus.py가 `fx`(OSM 노드: crossing, traffic_signals, bus_stop, gate, lift_gate, bollard, entrance와 crossing, bench, shelter, name 태그)와 `tr`(natural=tree_row 선)을 낸다. `street-features.js`가 표시된 횡단보도(unmarked 제외)를 가까운 차도 방향에 맞춘 줄무늬로, 신호등, 버스 정류장 표지와 벤치(bench=yes), 지붕(shelter=yes일 때만), 차단기(올라간 상태), 문기둥, 볼라드, 건물 출입구(가장 가까운 벽에 문과 차양, 전용 입구 모델이 있는 건물은 뺌)를 InstancedMesh 하나로 그린다. graphics-shared.js addNature는 가로수 줄을 7 m 간격 나무로 심는다. 위치와 태그는 OSM, 모양은 일반 도식. 시험 `node tests/street-features.test.cjs`.

## 건물 층수 근거 더하기 (2026-12-03)
- `tools/campus_facts.py`의 `_REPORTED`: OSM 길 번호와 지금 이름이 둘 다 맞을 때만 지상 층수를 넣는다. 근거는 포항공대신문 건립 기사(철강대학원 5, 포항금속소재산업진흥원 3, 바이오오픈이노베이션센터 3, 한국로봇융합연구원 4, 포스코국제관 5)와 나무위키 캠퍼스 문서(화학관 4, 생명과학관 3, `community_wiki`로 표시).
- OSM에 `height`나 `building:levels`가 있으면 그쪽이 먼저다(체인지업그라운드는 OSM 6층, 기사에는 지상 7층).
- 학교 캠퍼스맵(postech.ac.kr) 건물 창에는 사진과 위치만 있고 층수가 없다. 포항공대신문은 한꺼번에 많이 읽으면 403을 준다. 남은 기본값 건물은 약 70곳(제1~5공학관, 수리과학관, 대학본관, 학생회관, 지곡회관 등).

## 잔디, 공원, 광장, 놀이터 (2026-12-03)
- `landuse-surfaces.js`: OSM `grass`, `park`(노벨동산 등), `square`, `playground` 면을 지형에 붙여 그린다(지도 중심 900 m 안). 공학관 언덕 잔디는 real-world.js가 따로 그리므로 뺀다. 40 m² 넘는 놀이터에는 그네 틀과 미끄럼틀 자리 표시를 둔다(실측 아님). 확인: `node tests/landuse-surfaces.test.cjs`.
