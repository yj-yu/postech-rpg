/* Portable materials and original road/vegetation adapter. Textures: Poly Haven CC0 via KAIST RPG. */
// Retain the CC0 grass photograph's blade pattern in the softer Gwanak lawn palette.
function toneCampusGrass(texture) {
 const photo = texture.image;
 const canvas = document.createElement("canvas");
 const scale = Math.min(1, 512 / Math.max(photo.width, photo.height));
 canvas.width = Math.max(1, Math.round(photo.width * scale));
 canvas.height = Math.max(1, Math.round(photo.height * scale));
 const context = canvas.getContext("2d");
 if (!context) return;
 context.drawImage(photo, 0, 0, canvas.width, canvas.height);
 const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
 const rgb = pixels.data;
 const luminance = i => .2126 * rgb[i] + .7152 * rgb[i+1] + .0722 * rgb[i+2];
 let total = 0;
 for (let i = 0; i < rgb.length; i += 4) total += luminance(i);
 const mean = total / (rgb.length / 4);
 // Offset the existing seasonal material tint. Vary blade brightness about
 // the target rather than multiplying an already dark photograph.
 for (let i = 0; i < rgb.length; i += 4) {
   const variation = (luminance(i) - mean) * .68;
   rgb[i] = 170 + variation;
   rgb[i+1] = 201 + variation;
   rgb[i+2] = 139 + variation;
 }
 context.putImageData(pixels, 0, 0);
 texture.image = canvas;
 texture.needsUpdate = true;
}
PRPG.groundTexture=function(T,name){
 const onLoad = name === "grass" ? toneCampusGrass : undefined;
 const texture = new T.TextureLoader().load("content/ground/"+name+".jpg", onLoad);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 return texture;
};
PRPG.worldUV=function(T,g,scale){const p=g.attributes.position,uv=[];for(let i=0;i<p.count;i++)uv.push(p.getX(i)/scale,p.getZ(i)/scale);g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));return g};
PRPG.isWalkingRoad=t=>/^(footway|path|steps|cycleway|pedestrian|bridleway|corridor)$/.test(t);
PRPG.isMotorRoad=t=>/^(primary|secondary|tertiary|unclassified|residential|service|living_street|primary_link|secondary_link|tertiary_link)$/.test(t);
PRPG.roadWidth=t=>/^(primary|secondary|tertiary)$/.test(t)?8:PRPG.isWalkingRoad(t)?(t==="pedestrian"?4:2):4;
PRPG.roadRibbon=function(path,width,ground,offset=.16){
 const verts=[];const p=path.filter((v,i)=>!i||Math.hypot(v[0]-path[i-1][0],v[1]-path[i-1][1])>.01);if(p.length<2)return verts;
 const normals=[];for(let i=1;i<p.length;i++){const dx=p[i][0]-p[i-1][0],dz=p[i][1]-p[i-1][1],l=Math.hypot(dx,dz);normals.push([-dz/l,dx/l])}
 const edges=p.map((q,i)=>{const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)];let x=a[0]+b[0],z=a[1]+b[1],n=Math.hypot(x,z);if(n<.05){x=b[0];z=b[1];n=1}x/=n;z/=n;const m=Math.min(width,width/2/Math.max(.5,x*b[0]+z*b[1]));return [[q[0]+x*m,q[1]+z*m],[q[0]-x*m,q[1]-z*m]]});
 for(let i=1;i<p.length;i++){const n=Math.max(1,Math.ceil(Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])/2));const at=(t,s)=>{const a=edges[i-1][s],b=edges[i][s],x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return [x,ground(x,z)+offset,z]};for(let j=0;j<n;j++){const a=at(j/n,0),b=at(j/n,1),c=at((j+1)/n,0),d=at((j+1)/n,1);verts.push(...a,...b,...c,...b,...d,...c)}}return verts;
};
/* Project the existing road ribbon onto the exact triangles of the campus DEM.
 * Clip in grid coordinates before lifting vertices: a triangle crossing a DEM
 * diagonal can otherwise cut below the rendered ground even when all its
 * vertices have the correct height. This is a local georeferencing adapter. */
PRPG.drapeRoadTriangles=function(vertices,D,ground,offset=.16){
 const [x0,z0,x1,z1]=D.bounds,m=D.hm.n-1,dx=(x1-x0)/m,dz=(z1-z0)/m,out=[];
 function clip(p,dist){
  const q=[];if(!p.length)return q;
  let a=p[p.length-1],da=dist(a);
  for(const b of p){
   const db=dist(b);
   if((da>=0)!==(db>=0)){const t=da/(da-db);q.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
   if(db>=0)q.push(b);a=b;da=db;
  }
  return q;
 }
 function emit(p){
  for(let k=1;k+1<p.length;k++){
   const a=p[0],b=p[k],c=p[k+1];
   if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-12)continue;
   for(const v of [a,b,c]){const x=x0+v[0]*dx,z=z0+v[1]*dz;out.push(x,ground(x,z)+offset,z);}
  }
 }
 for(let k=0;k+8<vertices.length;k+=9){
  const p=[0,3,6].map(i=>[(vertices[k+i]-x0)/dx,(vertices[k+i+2]-z0)/dz]);
  const u=p.map(v=>v[0]),v=p.map(v=>v[1]);
  const i0=Math.max(0,Math.floor(Math.min(...u))),i1=Math.min(m-1,Math.floor(Math.max(...u)));
  const j0=Math.max(0,Math.floor(Math.min(...v))),j1=Math.min(m-1,Math.floor(Math.max(...v)));
  // Common case: the ribbon triangle already lies on a single DEM face.
  // Keep boundary-crossing triangles on the exact clipping path.
  if(i0===i1&&j0===j1&&p.every(a=>a[0]>=i0&&a[0]<=i0+1&&a[1]>=j0&&a[1]<=j0+1)){
   const d=a=>i0+j0+1-a[0]-a[1];
   if(p.every(a=>d(a)>=0)||p.every(a=>d(a)<=0)){emit(p);continue;}
  }
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   let q=clip(p,a=>a[0]-i);q=clip(q,a=>i+1-a[0]);q=clip(q,a=>a[1]-j);q=clip(q,a=>j+1-a[1]);
   // Three PlaneGeometry uses NE-SW, the same diagonal as heightSampler.
   const d=a=>i+j+1-a[0]-a[1];
   emit(clip(q,d));emit(clip(q,a=>-d(a)));
  }
 }
 return out;
};
// Intermediate ribbon elevations are discarded by the DEM clipper.
PRPG.drapedRoadRibbon=function(path,width,D,ground,offset=.16){
 return PRPG.drapeRoadTriangles(PRPG.roadRibbon(path,width,()=>0,0),D,ground,offset);
};
/* Decode the self-contained Kenney glTF JSON subset used by the imported nature kit. */
PRPG.loadNature=async function(T,url){
 const res=await fetch(url);if(!res.ok)throw Error("nature asset "+res.status);const d=await res.json(),node=d.nodes[0],mesh=d.meshes[node.mesh],buf=Uint8Array.from(atob(d.buffers[0].uri.split(",")[1]),c=>c.charCodeAt(0)),dv=new DataView(buf.buffer);
 function attr(i){const a=d.accessors[i],v=d.bufferViews[a.bufferView],n=a.type==="VEC3"?3:1,bytes=a.componentType===5126?4:2,arr=[];for(let j=0;j<a.count;j++)for(let k=0;k<n;k++){const off=(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||bytes*n)+k*bytes;let x=a.componentType===5126?dv.getFloat32(off,true):a.componentType===5122?dv.getInt16(off,true):dv.getUint16(off,true);if(a.normalized)x=a.componentType===5122?Math.max(-1,x/32767):x/65535;arr.push(x)}return arr}
 const group=new T.Group();for(const p of mesh.primitives){const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(attr(p.attributes.POSITION),3));geo.setIndex(attr(p.indices));geo.computeVertexNormals();const c=d.materials[p.material].pbrMetallicRoughness.baseColorFactor;const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:new T.Color(c[0],c[1],c[2])}));group.add(m)}if(node.scale)group.scale.fromArray(node.scale);if(node.translation)group.position.fromArray(node.translation);group.updateMatrixWorld(true);return group;
};
PRPG.addNature=async function(w){
 const T=THREE;const model=await PRPG.loadNature(T,"models/kenney/nature/tree_oak.json");const box=new T.Box3().setFromObject(model),height=box.max.y-box.min.y;if(!(height>0))return;
 const points=[],D=w.D,[x0,z0,x1,z1]=D.bounds,ground=w.ground||(()=>0);
 const polygons=(D.a||[]).filter(a=>/wood|forest|scrub/.test(a.t)&&a.p?.length>=3);
 function inside(x,z,p){let v=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])v=!v}return v}
 function nearRoad(x,z){for(const r of D.r||[]){if(r.tu)continue;const p=r.displayPath||r.p||[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<PRPG.roadWidth(r.t)/2+3)return true}}return false}
 for(let i=0;i<1200&&points.length<180;i++){const x=x0+((i*.61803398875)%1)*(x1-x0),z=z0+((i*.41421356237)%1)*(z1-z0);if(!D.prototype&&!polygons.some(a=>inside(x,z,a.p)))continue;if(D.prototype&&(Math.abs(x)<12||Math.abs(z)<12||D.poi.some(p=>Math.hypot(x-p.c[0],z-p.c[1])<18)))continue;if(!PRPG.canStand(x,z,2,w.solids,D.prototype?104:D.bounds)||nearRoad(x,z))continue;points.push([x,z,4+(i%7)*.65,i*2.39996])}
 if(!D.prototype){
  const avoid=(D.a||[]).filter(a=>/^(parking|water|pond|lake|pitch|track|grass)$/.test(a.t)&&a.p?.length>=3);
  // Irregular groves on the dormitory slopes and around the Jigok loop.
  // Keep the mapped playing fields, parking and the open hill lawn clear.
  const groves=[[-103,-50,32,29],[-22,-103,44,25],[-93,-121,60,19],
   [-173,-54,42,25],[-54,27,48,24],[-225,-166,48,30],
   [193,282,48,14],[-190,259,42,17],[19,252,48,19]];
  for(const [gx,gz,rx,rz] of groves){
   for(let i=0;i<58;i++){
    const angle=i*2.39996,r=Math.sqrt((i+.5)/58);
    const x=gx+Math.cos(angle)*rx*r,z=gz+Math.sin(angle)*rz*r;
    if(avoid.some(a=>inside(x,z,a.p))||nearRoad(x,z)||!PRPG.canStand(x,z,2,w.solids,D.bounds))continue;
    if(points.some(p=>Math.hypot(x-p[0],z-p[1])<4.8))continue;
    points.push([x,z,4.6+(i*7%11)*.50,angle]);
   }
  }
 }
 if(!D.prototype){
  // OSM natural=tree_row lines: one tree every ~7 m along the mapped row.
  const onRoad=(x,z)=>(D.r||[]).some(r=>{if(r.tu||r.t==='waterway')return false;const p=r.displayPath||r.p||[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<PRPG.roadWidth(r.t)/2+.8)return true}return false});
  for(const row of D.tr||[]){
   let carry=3.5;
   for(let i=1;i<row.p.length;i++){
    const a=row.p[i-1],b=row.p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let s=carry;s<len;s+=7){
     const x=a[0]+(b[0]-a[0])*s/len,z=a[1]+(b[1]-a[1])*s/len;
     if(Math.hypot(x,z)<900&&!onRoad(x,z)&&PRPG.canStand(x,z,1.5,w.solids,D.bounds)&&!points.some(p=>Math.hypot(x-p[0],z-p[1])<4))points.push([x,z,6+(points.length%5)*.6,s]);
    }
    carry=(carry-len)%7;if(carry<0)carry+=7;
   }
  }
 }
 if(!D.prototype){
  // Taller pines frame the library. Use the existing CC0 Nature Kit model
  // with irregular heights, rotations and crown spread from the reference.
  const library=D.b.find(b=>b.osm===136182168);
  if(library){
   const candidates=[[199.4,290.7,13.2],[208.1,289.7,11.6],[224.1,282.9,14.4],
    [232.8,275,13.1],[238.1,270.3,10.8],[145.8,247.7,12.8]];
   PRPG.loadNature(T,"models/kenney/nature/tree_pineTallA_detailed.json").then(pine=>{
    const box=new T.Box3().setFromObject(pine),height=box.max.y-box.min.y;
    if(!(height>0))return;
    const grove=new T.Group();grove.name='library-pines';
    candidates.forEach(([x,z,h],i)=>{
     if(!PRPG.canStand(x,z,1,w.solids,D.bounds)||nearRoad(x,z))return;
     const frame=new T.Group(),scale=h/height;
     frame.position.set(x,ground(x,z)-box.min.y*scale,z);
     frame.rotation.y=i*2.39996;frame.scale.set(scale*(.86+i%3*.11),scale,scale);
     frame.add(pine.clone());grove.add(frame);
    });
    w.scene.add(grove);
   }).catch(error=>console.warn('Optional library pines unavailable',error.message));
  }
 }
  if(!points.length)return;
 const dummy=new T.Object3D();
 model.traverse(m=>{
  if(!m.isMesh)return;
  const geo=m.geometry.clone().applyMatrix4(m.matrixWorld);
  const material=m.material.clone();
  const trunk=material.color.r>material.color.g;
  material.color.set(trunk?0x6b5542:0x496442);
  const inst=new T.InstancedMesh(geo,material,points.length);
  inst.name=trunk?'campus-tree-trunks':'campus-tree-canopy';
  const varied=new T.Color();
  points.forEach(([x,z,h,a],i)=>{
   const scale=h/height;
   dummy.position.set(x,ground(x,z)-box.min.y*scale,z);
   dummy.scale.set(scale*(.82+i%6*.075),scale,scale*(.89+i%4*.077));
   dummy.rotation.y=a;dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
   varied.setScalar(.78+i%7*.052);inst.setColorAt(i,varied);
  });
  inst.computeBoundingSphere();w.scene.add(inst);
 });
};
PRPG.paverTexture=function(T){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#99958b';ctx.fillRect(0,0,256,256);
 for(let row=0;row<8;row++){
  const offset=row%2*32;
  for(let column=-1;column<4;column++){
   const shade=175+(row*13+((column+4)%4)*23)%32;
   ctx.fillStyle='rgb('+shade+','+(shade-3)+','+(shade-9)+')';
   ctx.fillRect(column*64+offset+1,row*32+1,63,31);
  }
 }
 const map=new T.CanvasTexture(canvas);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
};

PRPG.parkingLots=function(D,ground){
 const lots=[];
 for(const {t,p} of D.a||[]){
  if(t!=='parking'||p?.length<3)continue;
  const center=p.reduce(([x,z],q)=>[x+q[0]/p.length,z+q[1]/p.length],[0,0]);
  const distance=Math.hypot(...center);
  if(distance>540)continue;
  const edges=p.map(([x,z],i)=>[p[(i+1)%p.length][0]-x,p[(i+1)%p.length][1]-z]);
  const longest=edges.reduce((best,e)=>Math.hypot(...e)>Math.hypot(...best)?e:best,[0,0]);
  const length=Math.hypot(...longest);
  if(length<5)continue;
  const [ux,uz]=longest.map(v=>v/length);
  const local=p.map(([x,z])=>[(x-center[0])*ux+(z-center[1])*uz,(x-center[0])*uz-(z-center[1])*ux]);
  const world=(u,v)=>[center[0]+ux*u+uz*v,center[1]+uz*u-ux*v];
  function inside(u,v){
   let hit=false;
   for(let i=0,j=local.length-1;i<local.length;j=i++){
    const [a,b]=local[i],[c,d]=local[j];
    if((b>v)!==(d>v)&&u<a+(v-b)*(c-a)/(d-b))hit=!hit;
   }
   return hit;
  }
  const minU=Math.min(...local.map(v=>v[0])),maxU=Math.max(...local.map(v=>v[0]));
  const minV=Math.min(...local.map(v=>v[1])),maxV=Math.max(...local.map(v=>v[1]));
  const slots=[],lines=[];
  for(let v=minV+3.4;v<=maxV-3.4;v+=8.5){
   for(let u=minU+1.8;u<=maxU-1.8;u+=3.6){
    const corners=[[-1.7,-3.25],[1.7,-3.25],[1.7,3.25],[-1.7,3.25]];
    if(!corners.every(([du,dv])=>inside(u+du,v+dv)))continue;
    const cornerHeights=corners.map(([du,dv])=>ground(...world(u+du,v+dv)));
    if(Math.max(...cornerHeights)-Math.min(...cornerHeights)>1.55)continue;
    slots.push([...world(u,v),Math.atan2(uz,ux)]);
    for(const side of [-1.65,1.65])lines.push([
     world(u+side-.045,v-2.9),world(u+side+.045,v-2.9),
     world(u+side+.045,v+2.9),world(u+side-.045,v+2.9)
    ]);
   }
  }
  lots.push({ring:p,distance,slots,lines});
 }
 return lots.sort((a,b)=>a.distance-b.distance);
};
