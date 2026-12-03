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
# Second pass: gameplay places that are not uniquely *named* in OSM but are
# identified by public OSM tags or a mapped building. Each rule cites the
# stable OSM way it uses; nothing here invents a coordinate.
def centroid(ring):return [round(sum(p[i] for p in ring)/len(ring),2) for i in (0,1)]
def ring_area(ring):return abs(sum(ring[i][0]*ring[i-1][1]-ring[i-1][0]*ring[i][1] for i in range(len(ring))))/2
def exterior(ring,toward):
    """Point 3 m outside the footprint vertex closest to `toward`."""
    c=centroid(ring);a=min(ring,key=lambda p:math.dist(p,toward));dx,dz=a[0]-c[0],a[1]-c[1];l=math.hypot(dx,dz) or 1
    return [round(a[0]+dx/l*3,2),round(a[1]+dz/l*3,2)]
by_osm={b.get('osm'):b for b in d['b'] if b.get('osm')}
def place(qid,c,osm,source):
    q=next(x for x in old['poi'] if x['id']==qid)
    matched.append(dict(q,c=c,model='osm-placeholder',coordinate_source=source,osm=osm));missing.remove(qid)
GYM=136961863          # building=gymnasium, name=대학체육관
STADIUM_TRACK=677350312 # leisure=track sport=running around the lit soccer pitch next to 학생회관
STUDENT_UNION,ADMIN=135973505,136189133
if 'gym' in missing and GYM in by_osm:
    g=by_osm[GYM];place('gym',exterior(g['p'],[0,0]),GYM,'OSM building=gymnasium (대학체육관)')
track=next((a for a in d['a'] if a.get('osm')==STADIUM_TRACK and a.get('p')),None)
if 'sports' in missing and track:
    place('sports',centroid(track['p']),STADIUM_TRACK,'OSM running track of the main stadium')
if 'tennis' in missing and GYM in by_osm:
    gc=by_osm[GYM]['c']
    courts=[a for a in d['a'] if a.get('sport')=='tennis' and a.get('p') and math.dist(centroid(a['p']),gc)<350]
    if courts:
        court=max(courts,key=lambda a:ring_area(a['p']))
        place('tennis',centroid(court['p']),court['osm'],'OSM sport=tennis pitch, largest within 350 m of 대학체육관')
if 'dorm' in missing:
    dorms=[b for b in d['b'] if b.get('k')=='dorm' and b.get('in') and b.get('osm')!=136242911 and b.get('p')]
    if dorms:
        mid=[sum(b['c'][i] for b in dorms)/len(dorms) for i in (0,1)]
        hub=min(dorms,key=lambda b:math.dist(b['c'],mid))
        place('dorm',exterior(hub['p'],mid),hub['osm'],'OSM dormitory nearest the centre of the mapped residence cluster')
if 'clock' in missing and STUDENT_UNION in by_osm and ADMIN in by_osm:
    su=by_osm[STUDENT_UNION]
    place('clock',exterior(su['p'],by_osm[ADMIN]['c']),STUDENT_UNION,'Student Union rooftop clock tower (POSTECH Times), walkway side')
d['poi']=matched
d['unmatched_gameplay_ids']=missing
d['prototype']=False
assert matched, 'No named campus landmarks matched; refuse release'
(ROOT/'campus-real.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print('Real map:',len(d['b']),'buildings;',len(d['r']),'roads;',len(matched),'matched quest locations; unmatched:',','.join(missing))
