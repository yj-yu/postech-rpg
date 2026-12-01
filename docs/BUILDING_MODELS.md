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
