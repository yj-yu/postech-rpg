#!/usr/bin/env python3
"""UW Mapillary review download adapter, upstream b8e5cb39efdbe41cfb5884e65f7fc762ed78c4cf. Evidence only."""
import argparse,json,math
from pathlib import Path
from urllib.parse import urlencode,urlparse
from urllib.request import Request,urlopen
from urllib.error import HTTPError,URLError
from collections import defaultdict,deque
from mapillary_evidence import get_token
def fetch_metadata(ident,token):
    q=urlencode({"fields":"id,creator,thumb_1024_url,captured_at,camera_type"})
    req=Request("https://graph.mapillary.com/"+ident+"?"+q,headers={"Authorization":"OAuth "+token})
    with urlopen(req,timeout=20) as f: return json.load(f)

def select_images(buildings,limit):
    cells=defaultdict(deque)
    for b in buildings:
        if not b.get("candidates"): continue
        x,z=b["center"]
        cell=(math.floor(x/200),math.floor(z/200))
        for c in b["candidates"][:3]:
            if str(c.get("id","")).isdigit(): cells[cell].append(str(c["id"]))
    out=[]; seen=set()
    while cells and len(out)<limit:
        for key,q in list(cells.items()):
            while q and q[0] in seen: q.popleft()
            if not q: del cells[key];continue
            i=q.popleft();seen.add(i);out.append(i)
            if len(out)>=limit: break
    return out

def main():
    p=argparse.ArgumentParser();p.add_argument("--limit",type=int,default=30);a=p.parse_args()
    if not 1<=a.limit<=60:p.error("limit must be 1..60")
    root=Path("evidence"); data=json.loads((root/"mapillary-evidence.json").read_text())
    selected=select_images(data["buildings"],a.limit)
    token=get_token();photos=root/"photos";photos.mkdir(exist_ok=True);report=[]
    for ident in selected:
        item={"id":ident,"url":"https://www.mapillary.com/app/?pKey="+ident,"license":"CC BY-SA (verify image terms)","review":"unreviewed"}
        try:
            m=fetch_metadata(ident,token)
            creator=m.get("creator") or {}
            item["creator"]=creator.get("username") if isinstance(creator,dict) else None
            item["captured_at"]=m.get("captured_at")
            url=m.get("thumb_1024_url")
            if not url or urlparse(url).scheme!="https":item["status"]="thumbnail unavailable"
            elif not item["creator"]:item["status"]="creator attribution unavailable"
            else:
                with urlopen(Request(url,headers={"User-Agent":"POSTECH-RPG evidence review"}),timeout=25) as r:
                    data=r.read(8*1024*1024+1)
                if len(data)>8*1024*1024 or not data.startswith(b"\xff\xd8\xff"):raise ValueError("invalid JPEG")
                (photos/(ident+".jpg")).write_bytes(data);item["status"]="downloaded";item["file"]="photos/"+ident+".jpg"
        except HTTPError as e:item["status"]="HTTP "+str(e.code)
        except (URLError,TimeoutError,ValueError,OSError):item["status"]="download or format error"
        report.append(item)
    (root/"photo-review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
    n=sum(x["status"]=="downloaded" for x in report)
    print("Review JPEGs downloaded:",n,"/",len(report))
    if selected and not n:raise SystemExit("No review JPEGs downloaded")
if __name__=="__main__":main()
