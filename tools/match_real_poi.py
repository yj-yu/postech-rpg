"""Match stable gameplay IDs only to named public OSM features; never invent geographic coordinates."""
import json,re,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/'campus-real.json').read_text())
old=json.loads((ROOT/'campus.json').read_text())
assert d.get('origin') and len(d['b'])>10 and len(d['r'])>10
def norm(s):return re.sub(r'[^0-9a-z가-힣]','',str(s or '').lower())
features=[]
for b in d['b']:
    if b.get('n') or b.get('en'):features.append((b.get('n'),b.get('en'),b['c'],b.get('p'),b.get('osm')))
for p in d['poi']:
    if p.get('n'):features.append((p.get('n'),p.get('en'),p['c'],None,None))
for a in d.get('a',[]):
    if a.get('n') and a.get('p'):
        c=[sum(p[i] for p in a['p'])/len(a['p']) for i in (0,1)]
        features.append((a['n'],None,c,a['p'],None))
# The named staircase is an OSM way rather than a landmark node.
for road in d['r']:
    if road.get('t') != 'steps' or norm(road.get('n')) != '78계단' or len(road['p']) < 2:
        continue
    path = road['p']
    lengths = [math.dist(a, b) for a, b in zip(path, path[1:])]
    remaining = sum(lengths) / 2
    for a, b, length in zip(path, path[1:], lengths):
        if 0 < length and remaining <= length:
            center = [round(x + (y - x) * remaining / length, 2) for x, y in zip(a, b)]
            features.append((road['n'], None, center, None, road['osm']))
            break
        remaining -= length
aliases={'jigok':['지곡회관 (Jigok Community Center)'],'library':['박태준학술정보관','청암박태준학술정보관','태준박학술정보관','Tae-Joon Park Digital Library'],'admin':['대학본관','본관','Administration Building'],'cabin':['통나무집','통집'],'pond':['지곡연못'],'rc':['Residential College','RC','기숙사 21동','생활관 21동','Dormitory 21 Residential College'],'research':['지곡연구동'],'international':['POSCO 국제관','포스코국제관']}
matched=[];missing=[]
for q in old['poi']:
    keys={norm(s) for s in [q['n'],*aliases.get(q['id'],[])]}
    hits=[f for f in features if norm(f[0]) in keys or norm(f[1]) in keys]
    preferred_osm = {'stairs': 135956305, 'jigok': 136173360, 'rc': 136242911}.get(q['id'])
    if preferred_osm:
        mapped = [f for f in features if f[4] == preferred_osm]
        if mapped:
            hits = mapped
    if len(hits)!=1:
        missing.append(q['id']);continue
    n,en,c,ring,osm=hits[0]
    coordinate_source = 'OSM name match'
    if q['id'] == 'stairs':
        coordinate_source = 'OSM staircase midpoint'
    if q['id'] == 'rc' and osm == 136242911:
        # The mapped RC approach meets the stair on the east side of Building 21.
        approach = next((r['p'] for r in d['r'] if r.get('osm') == 286022554 and r.get('t') == 'steps' and r.get('p')), None)
        if approach:
            c = min((approach[0], approach[-1]), key=lambda point: math.dist(point, c))
            ring = None
            coordinate_source = 'OSM stair approach to Building 21'
    if ring:
        # Select an exterior point near the edge, not an inaccessible building centroid.
        a=max(ring,key=lambda p:math.dist(p,c));dx,dz=a[0]-c[0],a[1]-c[1];l=math.hypot(dx,dz) or 1
        c=[round(a[0]+dx/l*3,2),round(a[1]+dz/l*3,2)]
    matched.append(dict(q,c=c,model='osm-placeholder',coordinate_source=coordinate_source,osm=osm))
d['poi']=matched
d['unmatched_gameplay_ids']=missing
d['prototype']=False
assert matched, 'No named campus landmarks matched; refuse release'
(ROOT/'campus-real.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print('Real map:',len(d['b']),'buildings;',len(d['r']),'roads;',len(matched),'matched quest locations; unmatched:',','.join(missing))
