# Shared assets

- KAIST RPG commit 4e77c0d: content/ground/asphalt.jpg (Charlotte Baglioni, [Asphalt 07](https://polyhaven.com/a/asphalt_07)), grass.jpg (Charlotte Baglioni, [Grass Ground](https://polyhaven.com/a/grass_ground)), soil.jpg (eye-candy.xyz, [Forest Floor](https://polyhaven.com/a/forest_floor)). All CC0; processed versions documented in [KAIST credits](https://github.com/yj-yu/kaist-rpg/blob/4e77c0dd0bc7f65929a1f57331f97a27c07a8f35/docs/CREDITS.md).
- Gwanak RPG commit 1bbb8da: Kenney Nature Kit 2.1 oak and pine glTF JSON; CC0 license included in models/kenney/License-nature-kit.txt.
- Minimap and road adapters are original implementations informed by KAIST cached map and road rendering architecture. No Daejeon or Seoul location-specific data reused.

- Character geometry, student rig, and gait adapted directly from KAIST RPG player.js at 4e77c0dd0bc7f65929a1f57331f97a27c07a8f35 (same owner project); camera/input adapter follows its orbit math. No KAIST-specific map or save data imported.

- KAIST vehicle shell, wheels, cabin and door geometry adapted from vehicles.js @ fc4b531458eb7b6962fd8b5ee5fbe38edb563b3f; Korean/English shuttle labels made generic. Same-owner authorized source reuse; no upstream map routes copied.
- Gwanak RPG @ 15863d8b5f51132f42930b521da25ed253856e7e: 14 CC0 GLB props, per-asset author/source/license retained in models/cc0/library.json. Byte-identical to upstream. Three.js r160 GLTFLoader bundle (MIT) from same revision; Three.js MIT license distributed by Pages build in vendor/THREE-LICENSE.txt. Decorative placements are fictional.

- Seasonal particles adapted from Gwanak RPG tour.js and surrounding ring sampling from tools/build_surrounding_terrain.py at 15863d8b5f51132f42930b521da25ed253856e7e. Pohang relief uses Mapzen Terrarium z12 via AWS, no Seoul elevation or satellite imagery. Climate normals: [Pohang City / KMA, 1991–2020](https://pohang.go.kr/portal/contents.do?mid=0402040000). Weather probabilities are game tuning, not measured probabilities or live conditions.

- SNU/Gwanak authored FleetSpecs, FleetModels, FleetDetails, FleetRoadster and FleetPoliceModel imported from commit a58d442588db098b307e39819497ffcd7a21982c. Procedural shuttle uses untextured base, not SNU-specific livery. UI layout adapted from KAIST HUD conventions. No upstream map or server settings.

- Direct KAIST UI stylesheet: ebdc2710d7a6ea18964b6c9654c85f9e313d71bb (unchanged upstream file); POSTECH layout adapter separate. SNU vehicle-pose.js: a58d442588db098b307e39819497ffcd7a21982c (ground accessor adapter).

- SNU/Gwanak building-geometry.js copied from a58d442588db098b307e39819497ffcd7a21982c; generic procedural facade textures authored for POSTECH using OSM building tags, not actual photographic reproductions. UW review download adapter from b8e5cb39efdbe41cfb5884e65f7fc762ed78c4cf.

- POSTECH-specific building details: POSCO International Hall floor count from official POSTECH facility page; library terrace existence from POSTECH Library tour; gym steel truss reference from AURUM building record 58; Jigok brown brick/curved form from POSTECH Times campus architecture article. Geometry dimensions and placements are explicitly schematic, not photogrammetry. No Mapillary photograph is included in these models.

- Motor-road colour and normal textures use Gwanak RPG's processed Asphalt 05 pair from [tex/SOURCES.md at 11a7ce6](https://github.com/yj-yu/gwanak-rpg/blob/11a7ce6832ac07ea2e17ab02dd32c567feed470b/tex/SOURCES.md). Original scan by Amal Kumar, [Poly Haven, CC0](https://polyhaven.com/a/asphalt_05). The Jigok Pond shore colours and ripples are procedural artwork fitted to the mapped water boundary; the water level is a visual approximation.
