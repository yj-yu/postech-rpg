/* SNU indexed BuildingGeometry.shell adapter. Generic OSM-based facade treatment;
   reviewed photo-derived profiles are opt-in and never inferred from candidate metadata. */
PRPG.facadeProfile=function(b,reviewed){
 const tag=String(b.mat||"").toLowerCase(),kind=b.k;
 const material=/glass/.test(tag)?"glass":/brick/.test(tag)?"brick":/concrete|stone/.test(tag)?"concrete":kind==="dorm"?"brick":"concrete";
 const base={material,wall:material==="brick"?"#a58270":material==="glass"?"#789aa4":"#c4c2ba",roof:"#858b8d",window:"#355565",floors:Math.max(1,Math.min(30,Number(b.fl)||Math.round((Number(b.h)||8)/3.7))),bay:3.4,windowWidth:.67,windowHeight:.58};
 // Official POSTECH facility page lists five above-ground floors; window spacing remains schematic.
 if(Number(b.osm)===135973462)base.floors=5;
 const color=x=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x);
 if(color(b.col))base.wall=b.col;if(color(b.rcol))base.roof=b.rcol;
 if(!b.osm||!reviewed||reviewed.review!=="approved"||!Array.isArray(reviewed.sources)||!reviewed.sources.length||!reviewed.sources.every(s=>/^\d+$/.test(String(s.id))&&s.creator&&s.license&&s.url==="https://www.mapillary.com/app/?pKey="+s.id))return base;
 const q=reviewed.profile||{};for(const k of ["wall","roof","window"])if(color(q[k]))base[k]=q[k];for(const [k,a,z] of [["bay",1.4,8],["windowWidth",.15,.95],["windowHeight",.15,.9]])if(Number.isFinite(q[k]))base[k]=Math.max(a,Math.min(z,q[k]));return base;
};
PRPG.makeFacadeMaterial=function(T,profile,cache){
 const key=JSON.stringify([profile.material,profile.wall,profile.window,profile.bay,profile.windowWidth,profile.windowHeight]);
 if(cache.has(key))return cache.get(key);const cv=document.createElement("canvas");cv.width=cv.height=256;const c=cv.getContext("2d");c.fillStyle=profile.wall;c.fillRect(0,0,256,256);
 if(profile.material==="brick"){c.strokeStyle="#d5c5b377";c.lineWidth=1.5;for(let y=0;y<256;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke();for(let x=(y/16%2)*16;x<256;x+=32){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+16);c.stroke()}}}
 const W=profile.windowWidth*256,H=profile.windowHeight*256,x=(256-W)/2,y=(256-H)/2;c.fillStyle="#494b4a";c.fillRect(x-4,y-4,W+8,H+8);c.fillStyle=profile.window;c.fillRect(x,y,W,H);const gl=c.createLinearGradient(x,y,x+W,y+H);gl.addColorStop(0,"#e1eef455");gl.addColorStop(.5,"#b0d0e520");gl.addColorStop(1,"#10222e55");c.fillStyle=gl;c.fillRect(x,y,W,H);c.fillStyle="#b9c2c4";c.fillRect(x+W/2-1.5,y,3,H);c.fillRect(x,y+H*.68,W,2);c.fillStyle="#eeeeee55";c.fillRect(0,250,256,6);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const m=new T.MeshStandardMaterial({map,roughness:.83});cache.set(key,m);return m;
};
PRPG.makeCampusBuilding=function(T,b,ring,height,cache,reviewed){
 const profile=PRPG.facadeProfile(b,reviewed),g=BuildingGeometry.shell(ring,height,false);
 const uv=g.getAttribute("uv"),pos=g.getAttribute("position"),wallStart=g.groups[1].start,indices=g.index.array,store=new Set();
 for(let i=wallStart;i<indices.length;i++)store.add(indices[i]);
 // Normalize each original four-vertex wall panel to repeated bays and actual floor count.
 const ordered=[...store].sort((a,b)=>a-b);for(let i=0;i<ordered.length;i+=4){const a=ordered[i],b=ordered[i+1],c=ordered[i+2],d=ordered[i+3];if(d===undefined)break;const len=Math.hypot(pos.getX(b)-pos.getX(a),pos.getZ(b)-pos.getZ(a));const bays=Math.max(1,Math.round(len/profile.bay));uv.setXY(a,0,0);uv.setXY(b,bays,0);uv.setXY(c,bays,profile.floors);uv.setXY(d,0,profile.floors)}
 uv.needsUpdate=true;const rk="roof:"+profile.roof;if(!cache.has(rk))cache.set(rk,new T.MeshStandardMaterial({color:profile.roof,roughness:.96}));const mesh=new T.Mesh(g,[cache.get(rk),PRPG.makeFacadeMaterial(T,profile,cache)]);
 if(b.osm===136961863)mesh.add(gymTruss(T,ring,height));
 return mesh;
};

// AURUM building record 58 documents exterior steel pipe trusses.
// The placement and bay dimensions below are schematic, not survey data.
function gymTruss(T,ring,height){
 let length=0, start, end;
 for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(d>length){length=d;start=a;end=b;}
 }
 const bays=Math.max(2,Math.round(length/5));
 const span=length*.94, depth=1.8;
 const frame=new T.InstancedMesh(new T.CylinderGeometry(.16,.16,1,8),
   new T.MeshStandardMaterial({color:0xb6bdc0,roughness:.65}),bays+2);
 frame.name="gym-steel-truss";
 const up=new T.Vector3(0,1,0), transform=new T.Object3D();
 function pipe(index,x1,y1,x2,y2){
   const direction=new T.Vector3(x2-x1,y2-y1,0);
   transform.position.set((x1+x2)/2,(y1+y2)/2,0);
   transform.scale.set(1,direction.length(),1);
   transform.quaternion.setFromUnitVectors(up,direction.normalize());
   transform.updateMatrix();frame.setMatrixAt(index,transform.matrix);
 }
 pipe(0,-span/2,0,span/2,0);pipe(1,-span/2,depth,span/2,depth);
 for(let i=0;i<bays;i++)pipe(i+2,span*(i/bays-.5),(i%2)*depth,
   span*((i+1)/bays-.5),((i+1)%2)*depth);
 frame.position.set((start[0]+end[0])/2,height+.15,(start[1]+end[1])/2);
 frame.rotation.y=-Math.atan2(end[1]-start[1],end[0]-start[0]);
 return frame;
}
