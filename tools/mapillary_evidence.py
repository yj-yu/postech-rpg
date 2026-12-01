#!/usr/bin/env python3
"""Mapillary evidence inventory for campus scenery; never edits game geometry."""
import argparse
import json
import math
import os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError

FIELDS = "id,computed_geometry,geometry,computed_compass_angle,compass_angle,camera_type,captured_at,creator,sequence"
ROAD_SAMPLE_RADIUS = 250
TYPES = {"primary","secondary","tertiary","unclassified","residential","service","living_street","pedestrian","footway","path","cycleway"}

def xy(lon, lat, origin):
    return ((lon-origin[0])*111320*math.cos(math.radians(origin[1])), -(lat-origin[1])*110574)

def gps(x, z, origin):
    return (origin[0]+x/(111320*math.cos(math.radians(origin[1]))), origin[1]-z/110574)

def distance_segment(x, z, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    f = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz or 1)))
    return math.hypot(x-a[0]-f*dx,z-a[1]-f*dz)

def sample_roads(campus, centers, spacing=35, radius=100):
    points = {}
    for road in campus["r"]:
        if road.get("tu") or road.get("t") not in TYPES: continue
        path = road.get("displayPath") or road["p"]
        for a,b in zip(path,path[1:]):
            n=max(1,math.ceil(math.dist(a,b)/spacing))
            for i in range(n+1):
                x,z=(a[j]+(b[j]-a[j])*i/n for j in range(2))
                if min(math.hypot(x-c[0],z-c[1]) for c in centers)>radius: continue
                key=(round(x/spacing),round(z/spacing))
                points.setdefault(key,(round(x,2),round(z,2)))
    return sorted(points.values(), key=lambda p:min(math.dist(p,c) for c in centers))

def query(token, lon, lat, radius=250):
    dx=radius/(111320*math.cos(math.radians(lat))); dy=radius/110574
    params=urlencode(dict(bbox=f"{lon-dx},{lat-dy},{lon+dx},{lat+dy}",limit=100,fields=FIELDS))
    req=Request("https://graph.mapillary.com/images?"+params,headers={"Authorization":"OAuth "+token})
    try:
        with urlopen(req,timeout=25) as f: result=json.load(f)
    except HTTPError as exc:
        raise RuntimeError("Mapillary HTTP "+str(exc.code)) from None
    except URLError:
        raise RuntimeError("Mapillary network error") from None
    if "data" not in result: raise RuntimeError("Mapillary response missing data")
    return result["data"]

def excluded(counts, reason):
    if counts is not None:
        counts[reason] += 1
    return None

def rank(row, building, origin, counts=None):
    coords=(row.get("computed_geometry") or row.get("geometry") or {}).get("coordinates")
    if not coords or len(coords)!=2: return excluded(counts, "building_invalid_coordinates")
    x,z=xy(*coords,origin)
    ring=building.get("p",[])
    if len(ring)<2: return excluded(counts, "building_missing_outline")
    distance=min(distance_segment(x,z,a,b) for a,b in zip(ring,ring[1:]+ring[:1]))
    if distance>80: return excluded(counts, "building_distance")
    heading=row.get("computed_compass_angle")
    if heading is None: heading=row.get("compass_angle")
    dx,dz=building["c"][0]-x,building["c"][1]-z
    bearing=math.degrees(math.atan2(dx,-dz))%360
    error=abs((bearing-heading+180)%360-180) if isinstance(heading,(int,float)) else None
    pano=row.get("camera_type") in {"spherical","equirectangular"}
    if not pano and error is not None and error>100: return excluded(counts, "building_heading")
    ident=str(row.get("id",""))
    if not ident.isdigit(): return excluded(counts, "building_invalid_id")
    creator=row.get("creator") or {}
    return dict(id=ident,url="https://www.mapillary.com/app/?pKey="+ident,creator=creator.get("username"),
                license="CC BY-SA (verify image terms)",captured_at=row.get("captured_at"),camera_type=row.get("camera_type"),
                sequence=row.get("sequence"),distance_m=round(distance,1),heading_error_deg=round(error,1) if error is not None else None,
                score=round(distance+(0 if pano else error*.45 if error is not None else 30),1),
                position=[round(x,1),round(z,1)],gps=list(coords),heading=heading)

def validate(campus):
    origin=campus.get("origin")
    if campus.get("prototype") or not isinstance(origin,list) or len(origin)!=2 or not all(isinstance(v,(float,int)) and math.isfinite(v) for v in origin):
        raise ValueError("real georeferenced campus required; synthetic map rejected")
    if not (-180<=origin[0]<=180 and -85<=origin[1]<=85):
        raise ValueError("invalid GPS origin")
    if not campus.get("r") or not campus.get("b"):
        raise ValueError("real road and building data required")

def street_candidate(row,p,origin,counts=None,radius=250):
    coords=(row.get("computed_geometry") or row.get("geometry") or {}).get("coordinates")
    ident=str(row.get("id",""))
    if not ident.isdigit(): return excluded(counts, "street_invalid_id")
    if not isinstance(coords,list) or len(coords)!=2: return excluded(counts, "street_invalid_coordinates")
    if not all(isinstance(v,(int,float)) and math.isfinite(v) for v in coords): return excluded(counts, "street_nonfinite_coordinates")
    x,z=xy(*coords,origin)
    d=math.dist(p,(x,z))
    if d>radius: return excluded(counts, "street_distance")
    heading=row.get("computed_compass_angle")
    if heading is None: heading=row.get("compass_angle")
    return dict(id=ident,url="https://www.mapillary.com/app/?pKey="+ident,
        gps=coords,position=[round(x,2),round(z,2)],heading=heading,captured_at=row.get("captured_at"),
        creator=(row.get("creator") or {}).get("username"),sequence=row.get("sequence"),
        camera_type=row.get("camera_type"),distance_m=round(d,2),license="CC BY-SA; verify applicable terms")

def get_token():
    names = ("MAPILLARY_ACCESS_TOKEN", "MAPILLARY_TOKEN")
    selected = os.environ.get("MAPILLARY_PREFERRED_SECRET")
    if selected in names:
        names = (selected,)
    for name in names:
        token=os.environ.get(name,"").strip()
        if token and not any(ch.isspace() or ord(ch)<33 or ord(ch)>126 for ch in token):
            return token
    raise ValueError("No usable Mapillary Actions secret delivered")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--campus",default="campus-real.json")
    parser.add_argument("--buildings",nargs="+")
    parser.add_argument("--max-queries",type=int,default=60)
    parser.add_argument("--search-radius",type=int,default=250,help="Mapillary search radius in metres (50..500)")
    parser.add_argument("--output",default="evidence/mapillary-evidence.json")
    parser.add_argument("--dry-run",action="store_true")
    args=parser.parse_args()
    if not 1<=args.max_queries<=250: parser.error("max-queries must be 1..250")
    if not 50<=args.search_radius<=500: parser.error("search-radius must be 50..500")
    campus=json.loads(Path(args.campus).read_text(encoding="utf-8"))
    try: validate(campus)
    except ValueError as exc: parser.error(str(exc))
    buildings=[b for b in campus["b"] if b.get("c") and (str(b.get("d")) in args.buildings if args.buildings else b.get("n") and b.get("in",True))]
    if not buildings: parser.error("no matching named buildings")
    samples=sample_roads(campus,[b["c"] for b in buildings],radius=ROAD_SAMPLE_RADIUS)
    if not samples: parser.error("no public road samples")
    # Evenly cover the road inventory rather than only the first cluster.
    if len(samples)>args.max_queries:
        samples=[samples[i*len(samples)//args.max_queries] for i in range(args.max_queries)]
    if args.dry_run:
        print(json.dumps(dict(queries=len(samples),buildings=len(buildings),road_sample_radius_m=ROAD_SAMPLE_RADIUS,search_radius_m=args.search_radius,samples=[gps(*p,campus["origin"]) for p in samples]),ensure_ascii=False));return
    try: token=get_token()
    except ValueError as exc: parser.error(str(exc))
    # Street counters count response rows. Building counters count image/building pairs.
    totals = dict.fromkeys((
        "response_candidates", "empty_searches", "street_invalid_id", "street_invalid_coordinates",
        "street_nonfinite_coordinates", "street_distance", "duplicate_images", "street_display_limit",
        "building_invalid_coordinates", "building_missing_outline", "building_distance", "building_heading",
        "building_invalid_id", "building_sequence_limit", "building_result_limit",
    ), 0)
    final_ids = set()
    rows={}; streets=[]
    for p in samples:
        found=[]
        response = query(token,*gps(*p,campus["origin"]),args.search_radius)
        totals["response_candidates"] += len(response)
        totals["empty_searches"] += int(len(response) == 0)
        for row in response:
            candidate=street_candidate(row,p,campus["origin"],totals,args.search_radius)
            if candidate:
                totals["duplicate_images"] += int(candidate["id"] in rows)
                rows[candidate["id"]]=row
                found.append(candidate)
        found.sort(key=lambda v:v["distance_m"])
        unique={v["id"]:v for v in found}
        totals["street_display_limit"] += max(0, len(unique) - 8)
        streets.append(dict(position=p,gps=gps(*p,campus["origin"]),candidates=list(unique.values())[:8],review="unreviewed"))
    result=[]
    for b in buildings:
        ranked=sorted((v for row in rows.values() if (v:=rank(row,b,campus["origin"],totals))),key=lambda v:v["score"])
        selected=[]; counts={}
        for index, v in enumerate(ranked):
            key=v["sequence"] or v["id"]
            if counts.get(key,0)>=3:
                totals["building_sequence_limit"] += 1
                continue
            selected.append(v);counts[key]=counts.get(key,0)+1
            final_ids.add(v["id"])
            if len(selected)>=12:
                totals["building_result_limit"] += len(ranked) - index - 1
                break
        result.append(dict(building=b.get("d") or b.get("osm") or b.get("n"),name=b.get("n"),center=b["c"],candidates=selected,review="unreviewed"))
    totals["final_images"] = len(final_ids)
    output=dict(collection_counts=totals,schema=2,provider="Mapillary",query_count=len(samples),road_sample_radius_m=ROAD_SAMPLE_RADIUS,search_radius_m=args.search_radius,unique_images=len(rows),origin=campus["origin"],streets=streets,buildings=result,
        note="Metadata only; no verified visibility or asset changes. First API page per query.")
    path=Path(args.output);path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(output,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Collected",len(rows),"unique image candidates.")

if __name__=="__main__": main()
