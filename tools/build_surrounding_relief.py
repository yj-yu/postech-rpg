"""Build visual-only surrounding relief from public Terrarium DEM, not Seoul data.
Ring perimeter sampling adapted from Gwanak tools/build_surrounding_terrain.py @ 15863d8b5f51132f42930b521da25ed253856e7e.
"""
import json,math,io,urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
def perimeter(bounds, segments, distance):
    x0, z0, x1, z1 = bounds
    x0, z0, x1, z1 = x0-distance, z0-distance, x1+distance, z1+distance
    corners = np.array([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])
    t = np.arange(segments)[:, None] / segments
    return np.concatenate([a + t*(b-a) for a, b in zip(corners, np.roll(corners, -1, axis=0))])

def main():
    path=ROOT/'campus-real.json'
    d=json.loads(path.read_text(encoding='utf-8'))
    n=d['hm']['n']-1
    offsets=[0,30,60,120,240,480,800,1200,1800,2600,3800,5200,7000]
    rings=np.stack([perimeter(d['bounds'],n,dist) for dist in offsets])
    lon0,lat0=d['origin'];kx=111320*math.cos(math.radians(lat0));ky=110574
    z=12;size=2**z
    cache={}
    def sample(x,zpos):
        lon=lon0+x/kx;lat=lat0-zpos/ky
        fx=(lon+180)/360*size;fy=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*size
        tx,ty=int(fx),int(fy)
        if (tx,ty) not in cache:
            url=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png'
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'POSTECH-RPG-terrain/1.0'}),timeout=25) as r:
                a=np.asarray(Image.open(io.BytesIO(r.read())).convert('RGB'),dtype=float)
            cache[tx,ty]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
        a=cache[tx,ty];px=(fx-tx)*256;py=(fy-ty)*256;i,j=min(254,int(py)),min(254,int(px));u,v=min(1,px-j),min(1,py-i)
        return float((1-v)*((1-u)*a[i,j]+u*a[i,j+1])+v*((1-u)*a[i+1,j]+u*a[i+1,j+1]))
    a=np.array([[sample(x,zp) for x,zp in ring] for ring in rings])
    hm=np.array(d['hm']['v']).reshape(n+1,n+1)
    a[0]=np.concatenate([hm[0,:-1],hm[:-1,-1],hm[-1,:0:-1],hm[:0:-1,0]])
    if not np.isfinite(a).all() or a.min()<-50 or a.max()>2000:raise ValueError('Invalid surrounding elevations')
    d['relief']={'segments':n,'offsets':offsets,'v':np.round(a,1).reshape(-1).tolist(),'source':'Mapzen Terrarium z12, AWS; visual only'}
    path.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print('Surrounding relief:',len(offsets),'rings; range',float(a.min()),float(a.max()))
if __name__=='__main__':main()
