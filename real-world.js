/* Georeferenced OSM terrain renderer. The map's metre coordinates are never rescaled. */
PRPG.heightSampler=function(D){
 const [x0,z0,x1,z1]=D.bounds,n=D.hm.n,v=D.hm.v,base=Math.min(...v),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 return (x,z)=>{const u=clamp((x-x0)/(x1-x0)*(n-1),0,n-1),w=clamp((z-z0)/(z1-z0)*(n-1),0,n-1),i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(w)),a=u-i,b=w-j;const nw=v[j*n+i],ne=v[j*n+i+1],sw=v[(j+1)*n+i],se=v[(j+1)*n+i+1];/* Three PlaneGeometry uses the NE–SW diagonal, not a bilinear patch. */return (a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b))-base};
};
// Visual-only estimated plinth for ordinary dorms with fallback heights.
// Reuse the original shell; never change OSM coordinates, DEM or collision.
// A conservative half-storey cap avoids inventing large foundations from coarse DEM.
// Actual finished-floor elevations are unknown; this is NOT a surveyed feature.
PRPG.dormPlinthPlan=function(b,ring,ground,height,baseY){
 if(b.hs!=="default"||b.floor_source!=="estimated_official_range"||
    !/^(남자|여자) 기숙사 [0-9]+$/.test(b.n||"")||
    !Number.isInteger(b.fl)||b.fl<3||b.fl>5)return null;
 return PRPG.estimatedPlinthPlan(b,ring,ground,height,baseY);
};
// Shared visual foundation calculation, directly reused for the steep
// Engineering 1 footprint. The official register establishes four floors,
// not finished-floor elevation. Do not lift buildings with measured heights.
PRPG.estimatedPlinthPlan=function(b,ring,ground,height,baseY){
 if(!Number.isInteger(b.fl)||b.fl<1||!Number.isFinite(height)||height<=0||
    !Number.isFinite(baseY)||!Array.isArray(ring)||ring.length<3||typeof ground!=="function")return null;
 const step=height/b.fl,ys=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],end=ring[(i+1)%ring.length],len=Math.hypot(end[0]-a[0],end[1]-a[1]);
  if(!Number.isFinite(len))return null;
  if(!len)continue;
  const n=Math.ceil(len/2);
  for(let j=0;j<n;j++){
   const t=j/n,y=ground(a[0]+(end[0]-a[0])*t,a[1]+(end[1]-a[1])*t);
   if(!Number.isFinite(y))return null;
   ys.push(y);
  }
 }
 if(!ys.length)return null;
 ys.sort((a,b)=>a-b);
 if(ys[ys.length-1]-baseY<step)return null;
 const median=(ys[Math.floor((ys.length-1)/2)]+ys[Math.floor(ys.length/2)])/2;
 const lift=Math.min(step*.5,Math.max(0,median-baseY));
 if(lift<.5)return null;
 const bottom=Math.min(baseY,ys[0])-.1;
 return {baseY:baseY+lift,bottom,lift,source:"estimated-dem-plinth"};
};
PRPG.buildingPlinthPlan=function(b,ring,ground,height,baseY){
 if(Number(b.osm)===136189135&&b.hs==="default"&&b.floor_source==="official"&&b.fl===4){
  return PRPG.estimatedPlinthPlan(b,ring,ground,height,baseY);
 }
 return PRPG.dormPlinthPlan(b,ring,ground,height,baseY);
};
PRPG.validRealMap=D=>!D.prototype&&Array.isArray(D.origin)&&D.origin.length===2&&D.origin.every(Number.isFinite)&&Array.isArray(D.bounds)&&D.bounds.length===4&&D.bounds.every(Number.isFinite)&&D.bounds[2]>D.bounds[0]&&D.bounds[3]>D.bounds[1]&&Number.isInteger(D.hm?.n)&&D.hm.n>=2&&D.hm.n<=256&&D.hm.v?.length===D.hm.n**2&&D.hm.v.every(Number.isFinite)&&D.b?.length>10&&D.r?.length>10;
// Cut only the mapped pond out of the coarse visual terrain. All terrain
// coordinates are already in world metres; other surfaces use their usual shader.
function cutPondFromTerrain(T, material, ring) {
 const points=ring.map(([x,z])=>new T.Vector2(x,z));
 const bounds=new T.Box2().setFromPoints(points);
 material.onBeforeCompile=shader=>{
  shader.uniforms.pondRing={value:points};
  shader.uniforms.pondBox={value:new T.Vector4(bounds.min.x,bounds.min.y,bounds.max.x,bounds.max.y)};
  shader.vertexShader='varying vec2 pondXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\npondXZ=position.xz;');
  shader.fragmentShader='varying vec2 pondXZ; uniform vec4 pondBox; uniform vec2 pondRing['+points.length+'];\n'+
   shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if(all(greaterThanEqual(pondXZ,pondBox.xy)) && all(lessThanEqual(pondXZ,pondBox.zw))){
     bool inside=false;
     vec2 a=pondRing[${points.length-1}];
     for(int i=0;i<${points.length};i++){
      vec2 b=pondRing[i];
      if((a.y>pondXZ.y)!=(b.y>pondXZ.y)){
       if(pondXZ.x<(b.x-a.x)*(pondXZ.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
      }
      a=b;
     }
     if(inside) discard;
    }`);
 };
 material.customProgramCacheKey=()=> 'jigok-basin-'+points.length;
}
// One static texture per pond, in metres. Shore colour follows the OSM ring.
function styleJigokPond(T, mesh, ring, ground) {
 const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
 const x0=Math.min(...xs), z0=Math.min(...zs);
 const width=Math.max(...xs)-x0, depth=Math.max(...zs)-z0;
 if (!width || !depth) return;
 const canvas=document.createElement('canvas');
 canvas.width=512; canvas.height=256;
 const ctx=canvas.getContext('2d');
 const project=([x,z])=>[(x-x0)/width*canvas.width,(z-z0)/depth*canvas.height];
 const path=new Path2D();
 ring.map(project).forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));
 path.closePath();
 const water=ctx.createLinearGradient(0,0,320,230);
 water.addColorStop(0,'#516f64');water.addColorStop(.57,'#335356');water.addColorStop(1,'#68887a');
 ctx.fillStyle=water;ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.lineJoin='round';
 for (const [lineWidth,color] of [[28,'#517977'],[16,'#648882'],[6,'#83988b']]) {
  ctx.lineWidth=lineWidth;ctx.strokeStyle=color;ctx.stroke(path);
 }
 ctx.lineWidth=1;ctx.strokeStyle='rgba(201,222,211,.20)';
 for(let i=1;i<275;i++){
  const x=(i*173)%512, y=(i*83)%256;
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+3,y-1,x+6+i%6,y);ctx.stroke();
 }
 // Floating leaves cluster along the banks, with clear water between them.
 ctx.save();ctx.clip(path);
 for(const [cx,cy,rx,ry] of [[120,72,82,43],[311,158,85,34],[427,128,52,35]]){
  for(let i=1;i<180;i++){
   const a=i*2.39996,r=Math.sqrt(i/180),x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;
   ctx.fillStyle=['#667b46','#788854','#506c41','#99a269'][i%4];
   ctx.beginPath();ctx.ellipse(x,y,1.4+i%5*.47,1+i%4*.35,a,.24,6.04);ctx.fill();
  }
 }
 ctx.restore();
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const geom=mesh.geometry,pos=geom.getAttribute('position'),uv=geom.getAttribute('uv');
 for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)-x0)/width,1-(pos.getZ(i)-z0)/depth);
 mesh.material=new T.MeshStandardMaterial({map:texture,roughness:.48,side:T.DoubleSide});
 mesh.name='jigok-pond-water';
 // The DEM cannot resolve the basin. Set water just below its lowest rim
 // and join the existing land to a submerged inner bank without a vertical wall.
 mesh.position.y=Math.min(...ring.map(([x,z])=>ground(x,z)))-.18;
 const cx=(x0+Math.max(...xs))/2,cz=(z0+Math.max(...zs))/2;
 const bank=[],colors=[];
 function profile([x,z]){
  const rise=ground(x,z)-mesh.position.y;
  const inset=Math.min(.38,Math.max(.06,(rise+.45)*1.7/Math.max(1,Math.hypot(cx-x,cz-z))));
  return [[x,rise,z],[x+(cx-x)*inset,-.28,z+(cz-z)*inset]];
 }
 for(let i=0;i<ring.length;i++){
  const [a,b]=profile(ring[i]),[c,d]=profile(ring[(i+1)%ring.length]);
  bank.push(...a,...c,...d,...a,...d,...b);
  for(const v of [a,c,d,a,d,b])colors.push(...(v[1]<0?[.18,.17,.11]:[.30,.32,.18]));
 }
 const bankGeometry=new T.BufferGeometry();
 bankGeometry.setAttribute('position',new T.Float32BufferAttribute(bank,3));
 bankGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 bankGeometry.computeVertexNormals();
 mesh.add(new T.Mesh(bankGeometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide})));
 // Sparse deciduous trees along the southern bank, as seen from the road.
 // Positions follow the visual slope; exact planting locations are schematic.
 const south=ring.filter(([x,z])=>z>cz).sort((a,b)=>a[0]-b[0]);
 const trees=[];
 for(const rim of south){
  if(trees.some(tree=>Math.hypot(tree.x-rim[0],tree.z-rim[1])<10))continue;
  const [outer,inner]=profile(rim),t=.18;
  trees.push({x:outer[0]*(1-t)+inner[0]*t,y:outer[1]*(1-t)+inner[1]*t,z:outer[2]*(1-t)+inner[2]*t});
 }
 const stems=new T.InstancedMesh(new T.CylinderGeometry(.13,.22,1,7),
  new T.MeshStandardMaterial({color:0x67584a}),trees.length*3);
 const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
  new T.MeshStandardMaterial({roughness:1}),trees.length*2);
 const pose=new T.Object3D(),up=new T.Vector3(0,1,0);
 trees.forEach(({x,y,z},i)=>{
  const fork=new T.Vector3(x,y+2.4,z);
  function branch(index,a,b){
   const dir=b.clone().sub(a);
   pose.position.copy(a).lerp(b,.5);pose.quaternion.setFromUnitVectors(up,dir.clone().normalize());
   pose.scale.set(1,dir.length(),1);pose.updateMatrix();stems.setMatrixAt(index,pose.matrix);
  }
  branch(i*3,new T.Vector3(x,y-.15,z),fork);
  for(let j=0;j<2;j++){
   const side=j?1:-1,end=new T.Vector3(x+side*1.25,y+4.4+j*.7,z+side*.45);
   branch(i*3+j+1,fork,end);
   pose.position.copy(end);pose.rotation.set(0,i+j,side*.2);pose.scale.set(2.1,1.8+j*.25,1.9);
   pose.updateMatrix();leaves.setMatrixAt(i*2+j,pose.matrix);
   leaves.setColorAt(i*2+j,new T.Color([0x89944d,0xb69550,0x8a995f,0xab8751][(i+j)%4]));
  }
 });
 mesh.add(stems,leaves);
}
// Model Jigok's brown brick cladding along its curved OSM perimeter.
function longestBuildingEdge(ring){
 let best=0,edge=null;
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>best){best=d;edge={a,b,length:d};}}
 return edge;
}
// Official campus guidebook describes Jigok Community Center's blue glass facade and large glazed entrance.
// The longest OSM frontage is used as a schematic entrance location, not a surveyed door position.
function addJigokGlazedEntrance(T,mesh,ring){
 const e=longestBuildingEdge(ring);if(!e||e.length<10)return;
 const width=Math.min(16,Math.max(8,e.length*.55)),cx=(e.a[0]+e.b[0])/2,cz=(e.a[1]+e.b[1])/2;
 const group=new T.Group();group.name="jigok-glazed-entrance";group.position.set(cx,0,cz);group.rotation.y=-Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0]);
 const glass=new T.MeshStandardMaterial({color:0x4b91ad,transparent:true,opacity:.62,metalness:.2,roughness:.22,side:T.DoubleSide});
 const frame=new T.MeshStandardMaterial({color:0x9aaab0,metalness:.55,roughness:.48});
 const dark=new T.MeshStandardMaterial({color:0x173e56,metalness:.25,roughness:.2});
 const pane=new T.Mesh(new T.BoxGeometry(width,3.5,.16),glass);pane.position.set(0,1.75,0);group.add(pane);
 for(const x of [-width/2,width/2,-width/4,0,width/4]){const mullion=new T.Mesh(new T.BoxGeometry(.12,3.7,.24),frame);mullion.position.set(x,1.85,.02);group.add(mullion);}
 const door=new T.Mesh(new T.BoxGeometry(2.3,2.65,.2),dark);door.position.set(0,1.325,.13);group.add(door);
 for(const x of [-1.15,1.15]){const stile=new T.Mesh(new T.BoxGeometry(.07,2.7,.24),frame);stile.position.set(x,1.35,.16);group.add(stile);}
 const canopy=new T.Mesh(new T.BoxGeometry(width+1.4,.24,1.8),frame);canopy.position.set(0,3.72,.65);group.add(canopy);
 for(const x of [-width/2,width/2]){const support=new T.Mesh(new T.BoxGeometry(.18,3.5,.18),frame);support.position.set(x,1.75,1.3);group.add(support);}
 mesh.add(group);
}
// Roadside entrance seen looking southwest from northeast of Jigok Hall.
// NW approach, Naver panorama c8ikR8L4im8pTS4ZWruuXw, heading 151 degrees.
// The curve follows mapped service-road vertices. Widths, spacing and colors are interpretive.
function addJigokCurb(T,scene,roads,ring,ground){
 const start=[-71.1,-99.3],end=[-86.4,-87.3];
 let path;
 for(const road of roads){
  if(road.t!=="service")continue;
  const pts=road.displayPath||road.p;
  const near=p=>q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.8;
  const i=pts.findIndex(near(start)),j=pts.findIndex(near(end));
  if(i>=0&&j>=0&&i!==j){path=pts.slice(Math.min(i,j),Math.max(i,j)+1);if(i>j)path.reverse();break;}
 }
 if(!path||path.length<2)return;
 const roadHalf=PRPG.roadWidth("service")/2;
 const rows=[];
 for(let i=0;i<path.length;i++){
  const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
  const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz);
  if(n<.1)return;
  rows.push({x:path[i][0],z:path[i][1],nx:dz/n,nz:-dx/n});
 }
 // Guard against a changed map closing the space between road and building.
 function clearance(x,z){
  return Math.min(...ring.map((a,i)=>{
   const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];
   const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
   return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
  }));
 }
 const vertices=[],colors=[];
 function point(a,b,t,offset,lift){
  const x=a.x+(b.x-a.x)*t+(a.nx+(b.nx-a.nx)*t)*offset;
  const z=a.z+(b.z-a.z)*t+(a.nz+(b.nz-a.nz)*t)*offset;
  return [x,ground(x,z)+lift,z];
 }
 function quad(a,b,c,d,color){
  for(const p of [a,b,d,b,c,d]){vertices.push(...p);colors.push(color.r,color.g,color.b);}
 }
 const shade=n=>new T.Color(n);
 const stone=shade(0xcdc6b6),yellow=shade(0xe8b535),mortar=shade(0x74685e);
 const bricks=[0xa47862,0xb38870,0x9c7364,0xab806c].map(shade);
 const metal=shade(0x4e5050),slot=shade(0x282d2c);
 const group=new T.Group();group.name="jigok-northwest-curb";
 const postMaterial=new T.MeshStandardMaterial({color:0xe97532});
 const bandMaterial=new T.MeshStandardMaterial({color:0xe4e0d4});
 const postGeo=new T.CylinderGeometry(.078,.11,.64,8),bandGeo=new T.CylinderGeometry(.088,.090,.09,8);
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],len=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.ceil(len/.55);
  if(!steps)continue;
  const road=roadHalf;
  let fits=true;
  for(let j=0;j<=steps;j++){
   const p=point(a,b,j/steps,road,0);
   if(clearance(p[0],p[2])<2.2){fits=false;break;}
  }
  if(!fits)continue;
  function strip(t0,t1,w0,w1,y0,y1,color){
   quad(point(a,b,t0,w0,y0),point(a,b,t1,w0,y0),point(a,b,t1,w1,y1),point(a,b,t0,w1,y1),color);
  }
  for(let j=0;j<steps;j++){
   const t=j/steps,u=(j+1)/steps;
   strip(t,u,road-.28,road-.16,.191,.191,yellow);
   strip(t,u,road,road,.18,.34,stone);
   strip(t,u,road,road+.22,.34,.34,stone);
   strip(t,u,road+.22,road+1.82,.292,.292,mortar);
   for(let k=0;k<4;k++)strip(t+.009/len,u-.009/len,road+.23+.4*k,road+.60+.4*k,.30,.30,bricks[(k+j+i)%4]);
  }
  const p=point(a,b,.5,road-.40,.18);
  for(const [g,m,dy] of [[postGeo,postMaterial,.32],[bandGeo,bandMaterial,.49]]){
   const part=new T.Mesh(g,m);part.position.set(p[0],p[1]+dy,p[2]);group.add(part);
  }
  if(i===2){
   // Square grate set into the brick apron behind the curb.
   const grateSize=Math.min(.66,len*.5),t0=.5-grateSize/(2*len);
   strip(t0,t0+grateSize/len,road+.82,road+.82+grateSize,.314,.314,metal);
   const pitch=grateSize/6;
   for(let col=0;col<5;col++)for(let row=0;row<5;row++){
    const t=t0+(col+.8)*pitch/len,w=road+.82+(row+.8)*pitch;
    strip(t,t+.55*pitch/len,w,w+.55*pitch,.32,.32,slot);
   }
  }
 }
 if(!vertices.length)return;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
 group.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9})));
 scene.add(group);
}
// RC21, Naver EnO6sfgu8i_17vHgkg0baw, November 2025, facing 61°.
// The mapped frontage and service road constrain the schematic apron and right-hand curb.
function addRc21Arrival(T,scene,D,ground){
 const building=D.b.find(b=>b.osm===136242911),road=D.r.find(r=>r.osm===136240935);
 const near=(x,z)=>p=>Math.hypot(p[0]-x,p[1]-z)<.5;
 const door=building?.p.find(near(-214,-232.2));
 const a=road?.p.find(near(-230.9,-253.2)),b=road?.p.find(near(-211.1,-199.2));
 if(!door||!a||!b)return;
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
 const t=(door[0]-a[0])*ux+(door[1]-a[1])*uz,cx=a[0]+t*ux,cz=a[1]+t*uz;
 const depth=(door[0]-cx)*uz-(door[1]-cz)*ux,edge=PRPG.roadWidth(road.t)/2;
 if(depth<edge+2||depth>15)return;
 const point=(s,d)=>[cx+ux*s+uz*d,cz+uz*s-ux*d];
 const mat=color=>new T.MeshStandardMaterial({color,roughness:.93,side:T.DoubleSide});
 // The ribbon is only 0.16 m above the DEM while this apron sits at 0.215 m.
 // Lap the surfaces at the mouth to hide terrain visible under the edge at eye level.
 const apronMouth=edge-.55;
 const apron=[point(-2.45,apronMouth),point(2.45,apronMouth),point(2.1,depth-.45),point(-2.1,depth-.45)];
 PRPG.addLandmarkSurface(T,scene,D,ground,apron,'rc21-entrance-apron',mat(0x888d90),.215);
 const curve=[[8,edge],[3.1,edge]];
 for(let i=1;i<=8;i++){
  const angle=i*Math.PI/16;
  curve.push([3.1-.7*Math.sin(angle),edge+.7*(1-Math.cos(angle))]);
 }
 curve.push([2.4,depth-.55]);
 function ribbon(inner,outer){
  const rows=curve.map(([s,d],i)=>{
   const prev=curve[Math.max(0,i-1)],next=curve[Math.min(curve.length-1,i+1)];
   const x=next[0]-prev[0],z=next[1]-prev[1],n=Math.hypot(x,z);
   return [inner,outer].map(k=>point(s+z*k/n,d-x*k/n));
  });
  return rows.slice(1).map(([a,b],i)=>[rows[i][0],a,b,rows[i][1]]);
 }
 PRPG.addLandmarkSurfaces(T,scene,D,ground,ribbon(0,.2),'rc21-entrance-curb',mat(0xc2bdb3),.29);
 PRPG.addLandmarkSurfaces(T,scene,D,ground,ribbon(-.29,-.19),'rc21-entrance-edge-line',mat(0xe4dfcd),.195);
}
function addJigokRoadEntrance(T, mesh, ring, ground, floor) {
 const target = [-24, -88];
 const side = ring.map((a, i) => {
  const b = ring[(i + 1) % ring.length];
  return {a, b, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2};
 }).find(e => Math.hypot(e.x-target[0], e.z-target[1]) < 2);
 if (!side) return;
 const group = new T.Group();
 group.name = 'jigok-road-front';
 group.position.set(side.x, ground(side.x, side.z)-floor, side.z);
 group.rotation.y = Math.atan2(-(side.b[1]-side.a[1]), side.b[0]-side.a[0]);
 mesh.add(group);
 const loader = new T.GLTFLoader();
 loader.load('models/jigok-road-entrance.glb', asset => group.add(asset.scene));
 loader.load('models/jigok-globe-lamp.glb', asset => {
  const lamp = asset.scene;
  lamp.position.set(5.5, 0, 3.1);
  const point = lamp.position.clone().applyEuler(group.rotation);
  lamp.position.y = ground(side.x+point.x, side.z+point.z)-floor-group.position.y;
  group.add(lamp);
 });
}
// November 2025 street views show a dark projecting skirt below a shallow
// arcuate roof, a short row of lights and a segmented metal ridge fitting.
function addJigokRoof(T, shell, ring, height) {
 const roof=new T.Group();
 roof.name='jigok-layered-roof';
 roof.position.y=height;
 const center=ring.reduce(([x,z],p)=>[x+p[0]/ring.length,z+p[1]/ring.length],[0,0]);
 const point=([x,z],scale,y)=>[center[0]+(x-center[0])*scale,y,center[1]+(z-center[1])*scale];
 const skirt=[], fascia=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  const lo=point(a,1.025,.12),end=point(b,1.025,.12);
  const hi=point(a,.87,1.38),next=point(b,.87,1.38);
  skirt.push(...lo,...hi,...end,...end,...hi,...next);
  fascia.push(...lo,...end,...point(a,1.025,-.22),...end,...point(b,1.025,-.22),...point(a,1.025,-.22));
 }
 const material=color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.72});
 function surface(vertices,color){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  roof.add(new T.Mesh(geometry,material(color)));
 }
 surface(skirt,0x975044);surface(fascia,0x63392f);
 const deck=new T.ShapeGeometry(new T.Shape(ring.map(p=>{const [x,y,z]=point(p,.87,0);return new T.Vector2(x,-z)})));
 deck.rotateX(-Math.PI/2);
 const top=new T.Mesh(deck,material(0xa05849));top.position.y=1.38;roof.add(top);
 // Pale ridge cap over the low red pitched roof in the aerial references.
 const ridge=[];
 for(let i=13;i<20&&i+1<ring.length;i++){
  const a=point(ring[i],.51,1.47),b=point(ring[i+1],.51,1.47);
  const c=point(ring[i],.55,1.47),d=point(ring[i+1],.55,1.47);
  ridge.push(...a,...b,...d,...a,...d,...c);
 }
 if(ridge.length)surface(ridge,0xd0bba6);
 shell.add(roof);
}
// Official POSTECH guidebook describes a curved roof, but not its measured profile.
// Fit a schematic barrel to an interior rectangular strip of the OSM footprint.
// Intersect polygon cross-sections at every vertex interval, so a concave outline
// cannot produce a roof spanning empty space. Axes remain in campus metres.
function fitRoofStrip(ring){
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
 const alongZ=Math.max(...zs)-Math.min(...zs)>=Math.max(...xs)-Math.min(...xs);
 const points=ring.map(([x,z])=>alongZ?[z,x]:[x,z]);
 const cuts=[...new Set(points.map(p=>p[0]))].sort((a,b)=>a-b);
 function cross(u){
  const hits=[];
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   if((a[0]>u)===(b[0]>u))continue;
   hits.push(a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]));
  }
  hits.sort((a,b)=>a-b);const out=[];
  for(let i=1;i<hits.length;i+=2)out.push([hits[i-1],hits[i]]);
  return out;
 }
 function intersect(a,b){const out=[];for(const p of a)for(const q of b){const lo=Math.max(p[0],q[0]),hi=Math.min(p[1],q[1]);if(hi>lo)out.push([lo,hi]);}return out;}
 const strips=[];
 for(let i=1;i<cuts.length;i++){
  const a=cuts[i-1],b=cuts[i],eps=Math.min(.0001,(b-a)/4);
  strips.push(intersect(cross(a+eps),cross(b-eps)));
 }
 let best=null,area=0;
 for(let i=0;i<strips.length;i++){
  let common=strips[i];
  for(let j=i;j<strips.length&&common.length;j++){
   if(j>i)common=intersect(common,strips[j]);
   const span=(cuts[j+1]-cuts[i])*.92;
   for(const [lo,hi] of common){
    const radius=(hi-lo)*.47;
    if(radius<3||span<8||2*radius*span<=area)continue;
    area=2*radius*span;const u=(cuts[i]+cuts[j+1])/2,v=(lo+hi)/2;
    best={x:alongZ?v:u,z:alongZ?u:v,radius,span,alongZ};
   }
  }
 }
 return best;
}
// POSTECH Dining Services exterior photograph: blue panel surround, glazed
// lobby and framed canopy. Dimensions and alignment to the OSM arrival loop
// are approximate. All pieces are generated here with one instanced box mesh.
function addPoscoEntrance(T, shell, ring, height, ground, floor, roads) {
 const court = [-151.1,122.2];
 let wall, nearest = Infinity;
 for (let i=0; i<ring.length; i++) {
   const a=ring[i], b=ring[(i+1)%ring.length];
   const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
   if (length<1) continue;
   const t=Math.max(0,Math.min(1,((court[0]-a[0])*dx+(court[1]-a[1])*dz)/(length*length)));
   const x=a[0]+t*dx, z=a[1]+t*dz, distance=Math.hypot(court[0]-x,court[1]-z);
   if (distance<nearest) { nearest=distance; wall={x,z,angle:Math.atan2(dz,dx)}; }
 }
 if (!wall || nearest>22) return;
 const facing=Math.cos(wall.angle)*(court[1]-wall.z)-Math.sin(wall.angle)*(court[0]-wall.x);
 const turn=-wall.angle+(facing<0?Math.PI:0);
 const bottom=Math.max(0,ground(wall.x,wall.z)-floor);
 const rise=height-bottom;
 if (rise<4) return;
 const width=Math.min(18,rise*1.15), jamb=width*.16, clear=width-2*jamb;
 const header=rise*.16, glassHeight=rise-header, canopyY=glassHeight*.34;
 const parts=[];
 function box(x,y,z,w,h,d,color) { parts.push([x,y,z,w,h,d,color]); }
 box(0,glassHeight/2,.14,clear,glassHeight,.18,0x72949e);
 for (const side of [-1,1]) box(side*(width-jamb)/2,rise/2,.3,jamb,rise,.55,0x28657b);
 box(0,rise-header/2,.3,clear,header,.55,0x28657b);
 for (let column=1;column<6;column++) box(clear*(column/6-.5),glassHeight/2,.26,.09,glassHeight,.10,0x46616a);
 for (let row=1;row<5;row++) box(0,glassHeight*row/5,.26,clear,.10,.10,0x526c74);
 const canopyWidth=clear*.86, reach=Math.min(3.2,width*.2);
 box(0,canopyY,reach/2,canopyWidth,.14,reach,0x91aab0);
 for (const side of [-1,1]) {
   box(side*canopyWidth*.46,canopyY/2,reach-.14,.13,canopyY,.13,0xa9b3b5);
   box(side*canopyWidth/2,canopyY-.1,reach/2,.12,.18,reach,0x73898f);
 }
 const portal=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.49}),parts.length);
 const transform=new T.Object3D();
 parts.forEach(([x,y,z,w,h,d,color],index)=>{
   transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.updateMatrix();
   portal.setMatrixAt(index,transform.matrix);portal.setColorAt(index,new T.Color(color));
 });
 portal.name="posco-blue-lobby-portal";
 portal.position.set(wall.x,bottom,wall.z);portal.rotation.y=turn;shell.add(portal);
 PRPG.addPoscoForecourt?.(T,shell,wall,turn,width,ground,floor,roads);
}

function addPoscoCurvedRoof(T,mesh,ring,center,height){
 const fit=fitRoofStrip(ring);if(!fit)return;
 // Three's cylinder uses x=sin(theta), z=cos(theta). After rotateZ,
 // theta in [0,PI] gives an upward arch instead of a sideways half-shell.
 const geo=new T.CylinderGeometry(fit.radius,fit.radius,fit.span,40,1,true,0,Math.PI);geo.rotateZ(Math.PI/2);geo.scale(1,.22,1);
 const material=new T.MeshStandardMaterial({color:0x9ba7ad,metalness:.22,roughness:.5,side:T.DoubleSide});
 const roof=new T.Mesh(geo,material);roof.name="posco-curved-roof";roof.position.set(fit.x,height+.02,fit.z);
 roof.rotation.y=fit.alongZ?Math.PI/2:0;mesh.add(roof);
}
function addJigokBrickCourses(T, mesh, ring, height, floors) {
 const courses = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1),
  new T.MeshStandardMaterial({color: 0x835648, roughness: .95}), ring.length * floors);
 const segment = new T.Object3D();
 let count = 0;
 for (let i = 0; i < ring.length; i++) {
  const [x, z] = ring[i], [u, v] = ring[(i + 1) % ring.length];
  const length = Math.hypot(u - x, v - z);
  if (!length) continue;
  segment.rotation.y = -Math.atan2(v - z, u - x);
  segment.scale.set(length, .45, .22);
  for (let floor = 1; floor <= floors; floor++) {
   segment.position.set((x + u) / 2, height * floor / floors - .25, (z + v) / 2);
   segment.updateMatrix();
   courses.setMatrixAt(count++, segment.matrix);
  }
 }
 courses.count = count;
 courses.name = "jigok-brick-courses";
 mesh.add(courses);
}
// OSM provides the stair alignment. Keep both approaches at their DEM grade.
PRPG.stairTreads=function(path,ground){
 const segments=path.slice(1).map((b,i)=>{
  const a=path[i],dx=b[0]-a[0],dz=b[1]-a[1];
  return {a,dx,dz,length:Math.hypot(dx,dz)};
 }).filter(segment=>segment.length>.01);
 const total=segments.reduce((sum,segment)=>sum+segment.length,0);
 if(total<5)return [];
 const treads=[];let distance=0;
 for(const {a,dx,dz,length} of segments){
  const count=Math.round((distance+length)/total*78)-treads.length;
  distance+=length;
  for(let i=0;i<count;i++){
   const at=t=>[a[0]+dx*t,a[1]+dz*t];
   const start=at(i/count),end=at((i+1)/count),[x,z]=at((i+.5)/count);
   const h0=ground(...start),h1=ground(...end);
   const ux=dx/length,uz=dz/length,width=3.4,depth=length/count;
   const corners=[start,end].flatMap(([px,pz])=>[-1,1].map(side=>ground(px+side*uz*width/2,pz-side*ux*width/2)));
   const top=Math.max(h0,h1,...corners)+.04;
   treads.push({x,z,ux,uz,width,depth,top,bottom:Math.min(h0,h1,...corners)-.10});
  }
 }
 return treads;
};
PRPG.stairWalkingHeight=function(treads,ground,x,z){
 const base=ground(x,z);
 let height=base;
 for(const tread of treads){
  const dx=x-tread.x,dz=z-tread.z;
  const across=Math.abs(dx*tread.uz-dz*tread.ux);
  if(across>tread.width/2||Math.abs(dx*tread.ux+dz*tread.uz)>tread.depth*.54)continue;
  height=Math.max(height,tread.top);
 }
 return height;
};
function addDocumented78Stairs(T,scene,D,ground){
 const feature=D.r.find(r=>r.t==="steps"&&r.n==="78계단"&&r.p?.length>=2);
 if(!feature)return [];
 const treads=PRPG.stairTreads(feature.p,ground);
 if(!treads.length)return treads;
 const steps=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
  new T.MeshStandardMaterial({color:0xffffff,roughness:.94}),treads.length);
 steps.name="postech-78-stairs";
 const pose=new T.Object3D();
 treads.forEach(({x,z,ux,uz,width,depth,top,bottom},i)=>{
  pose.position.set(x,(top+bottom)/2,z);pose.rotation.y=Math.atan2(ux,uz);
  pose.scale.set(width,top-bottom,depth*1.08);pose.updateMatrix();steps.setMatrixAt(i,pose.matrix);
  steps.setColorAt(i,new T.Color([0xa9a59d,0xb3aea5,0xa4a198][i%3]));
 });
 scene.add(steps);
 const rails=new T.Group();rails.name="postech-78-stair-rails";
 const steel=new T.MeshStandardMaterial({color:0x858785,metalness:.52,roughness:.35});
 const vertical=new T.Vector3(0,1,0);
 function bar(a,b,radius){
  const delta=b.clone().sub(a);
  const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,delta.length(),8),steel);
  mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(vertical,delta.normalize());rails.add(mesh);
 }
 for(const side of [-1,1]){
  let previous;
  for(const [i,tread] of treads.entries()){
   if(i%6&&i!==treads.length-1)continue;
   const {x,z,ux,uz,width,top}=tread;
   const offset=side*(width/2-.10),px=x+uz*offset,pz=z-ux*offset;
   const post=new T.Vector3(px,top,pz),cap=post.clone().add(new T.Vector3(0,.95,0));
   bar(post,cap,.028);
   if(previous)bar(previous,cap,.035);
   previous=cap;
  }
 }
 scene.add(rails);
 const upper=[feature.p[0],feature.p.at(-1)].sort((a,b)=>ground(...b)-ground(...a))[0];
 const other=upper===feature.p[0]?feature.p[1]:feature.p.at(-2);
 const length=Math.hypot(upper[0]-other[0],upper[1]-other[1]);
 if(length>.01){
  const x=upper[0]+(upper[1]-other[1])*2.9/length,z=upper[1]-(upper[0]-other[0])*2.9/length;
  const map=new T.TextureLoader().load('models/mascot/ponix.png');
  map.colorSpace=T.SRGBColorSpace;
  const ponix=new T.Sprite(new T.SpriteMaterial({map,alphaTest:.25}));
  ponix.name="ponix-easter-egg";ponix.position.set(x,ground(x,z)+.92,z);
  ponix.scale.set(2.08,1.84,1);scene.add(ponix);
 }
 return treads;
}

// POSTECH's February 2026 housing guide (page 11) identifies the public
// building footprints and shows roof colour families. Colours are visual
// approximations, not surveyed material specifications; no image is copied.
const HOUSING_GUIDE="https://www.postech.ac.kr/_res/postech/kor/etc/dormitory%20guide_20260224.pdf";
const RC_GUIDE="https://postech.ac.kr/_res/postech/eng/etc/postech_rc.pdf";
const HOUSING_ROOFS=Object.freeze({
 136242985:"#855449",136242966:"#a36c60",136242986:"#ad7064",136242984:"#98685e",
 136243002:"#9f5e50",136243004:"#ae5746",136243003:"#a36252",136243005:"#a46050",
 136187758:"#8c7770",136187757:"#8c7167",136187756:"#aaa295",136188129:"#96938a",
 136187868:"#c99179",136187755:"#cf9a88",136187761:"#d39b83",136187867:"#bf856b",
 136188127:"#d78e65",136242421:"#da8c68",136187759:"#d67f54",136240952:"#df9067",
 136242801:"#e39b75",136242803:"#cd8663",136242805:"#e09569",
 136242911:"#c4c5ba",136243064:"#c1c9bf",136243065:"#9eada2",
 136243081:"#aab9aa",136243098:"#a9b6b0"
});
PRPG.housingRoofProfile=function(b){
 const colour=HOUSING_ROOFS[Number(b.osm)];
 if(!colour)return null;
 return {colour,source:HOUSING_GUIDE,page:11,observed:"roof colour family",estimated:true};
};
// Exterior-only interpretation of the two photographs on page 2 of the
// university RC introduction. Window placement, exact colours, and unseen
// sides are approximate. Use the existing SNU shell and indexed quad builder.
// DEM-only entrance candidate selection; the actual photograph orientation remains unknown.
PRPG.communityFrontage=function communityFrontage(ring, height, floors, ground, baseY){
 const area=ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-b[0]*a[1]},0);
 if(!Number.isFinite(area)||Math.abs(area)<.01||!Number.isFinite(height)||!(floors>0))return null;
 const edges=ring.map((a,i)=>{
  const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(!(len>.15))return null;
  return {i,len,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,nx:Math.sign(area)*dz/len,nz:-Math.sign(area)*dx/len};
 }).filter(Boolean).sort((a,b)=>b.len-a.len||a.i-b.i);
 if(!edges.length)return null;
 const longest=edges[0];
 if(typeof ground!=="function"||!Number.isFinite(baseY))return {edge:longest.i,baselineEdge:longest.i,orientation:"schematic-longest-edge"};
 function inside(x,z){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j];
   if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
 }
 function measure(e){
  const cx=e.x+e.nx*9,cz=e.z+e.nz*9,eye=ground(cx,cz)+1.7,targetY=baseY+height/floors*.5;
  let clearance=Infinity,ownFootprint=false;
  for(let k=0;k<18;k++){
   const t=k/18,x=cx+(e.x-cx)*t,z=cz+(e.z-cz)*t;
   ownFootprint ||= inside(x,z);
   clearance=Math.min(clearance,eye+(targetY-eye)*t-ground(x,z));
  }
  // Use the same pedestrian sightline as the browser audit. Also record
  // the threshold mismatch separately; this does not certify accessibility.
  const thresholdDelta=ground(e.x+e.nx*.5,e.z+e.nz*.5)-baseY;
  return {...e,clearance,thresholdDelta,ownFootprint};
 }
 const baseline=measure(longest);
 const candidates=edges.filter(e=>e.len>=Math.max(6,longest.len*.4)||e.i===longest.i).map(measure)
   .filter(e=>!e.ownFootprint&&Number.isFinite(e.clearance)&&Number.isFinite(e.thresholdDelta));
 // Keep the reference frontage when it already has a clear sightline and
 // a plausible threshold; otherwise prioritize clear sightlines, then the
 // smallest threshold mismatch, then stable geometric tie breakers.
 let selected=baseline;
 if(baseline.ownFootprint||!Number.isFinite(baseline.clearance)||baseline.clearance<=.2||Math.abs(baseline.thresholdDelta)>.75){
  const eligible=candidates.filter(e=>baseline.ownFootprint||!Number.isFinite(baseline.clearance)||e.clearance>=baseline.clearance-1e-8);
  eligible.sort((a,b)=>Number(b.clearance>.2)-Number(a.clearance>.2)||
   (a.clearance>.2&&b.clearance>.2?Math.abs(a.thresholdDelta)-Math.abs(b.thresholdDelta):b.clearance-a.clearance)||
   b.len-a.len||a.i-b.i);
  if(eligible.length)selected=eligible[0];
 }
 return {edge:selected.i,baselineEdge:baseline.i,orientation:"schematic-dem-frontage",clearance:selected.clearance,baselineClearance:baseline.clearance,thresholdDelta:selected.thresholdDelta,ownFootprint:selected.ownFootprint};
};
// Schematic visible portal sill on sloping ground, not a surveyed entrance
// or an accessibility claim. Preserve the building/terrain elevations and
// reserve at least 2 m of frame height where the estimated storey permits.
PRPG.communityPortalBounds=function(story,thresholdDelta){
 const nominal=story*.03, nominalTop=story*.78;
 if(!Number.isFinite(thresholdDelta)||thresholdDelta+.08<=nominal)
  return {bottom:nominal,top:nominalTop};
 const bottom=Math.min(thresholdDelta+.08,Math.max(nominal,story*.86-2));
 const top=bottom>nominal?Math.min(story*.86,Math.max(nominalTop,bottom+2)):nominalTop;
 return {bottom,top};
};
// POSTECH brochure map_107.jpg and POSTECH Times article 21566 (2021-05): pale stone,
 // burgundy projecting central glazing, broad side windows. The photograph's
 // compass direction and dimensions have not been surveyed.
PRPG.memorialFrontEdge=function(ring){
 let index=-1,length=0;
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>length){index=i;length=d}}
 return index;
};
// Sample the complete schematic door span, not just the centre. The DEM is
// coarse and these offsets are estimates; never change the measured footprint.
PRPG.memorialFrontage=function(ring,ground,baseY){
 const baselineEdge=PRPG.memorialFrontEdge(ring);
 if(baselineEdge<0||typeof ground!=="function"||!Number.isFinite(baseY))return null;
 const area=ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0);
 if(Math.abs(area)<.01)return null;
 const inside=(x,z)=>{
  let hit=false;
  for(let j=0,k=ring.length-1;j<ring.length;k=j++){
   const [ax,az]=ring[j],[bx,bz]=ring[k];
   if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
  }
  return hit;
 };
 function measure(edge){
  const a=ring[edge],b=ring[(edge+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(!Number.isFinite(len)||len<8)return null;
  const ux=dx/len,uz=dz/len,nx=Math.sign(area)*uz,nz=-Math.sign(area)*ux;
  const half=Math.min(len*.44*.25,3.6),samples=[];
  for(let k=0;k<=10;k++)for(const depth of [.5,.8]){
   const lateral=len/2+half*(k/5-1),x=a[0]+ux*lateral+nx*depth,z=a[1]+uz*lateral+nz*depth;
   const delta=ground(x,z)-baseY;
   if(!Number.isFinite(delta))return null;
   samples.push({x,z,lateral,depth,delta});
  }
  return {edge,len,samples,thresholdDelta:Math.max(...samples.map(s=>s.delta)),
   ownFootprint:samples.some(s=>inside(s.x,s.z))};
 }
 const baseline=measure(baselineEdge);
 if(!baseline)return null;
 let selected=baseline;
 // The photographed orientation is unverified. Retain the long frontage
 // unless its sill is substantially buried. Only consider broad facades,
 // not narrow wings, and avoid placing doors inside a concave footprint.
 if(baseline.thresholdDelta>.75||baseline.ownFootprint){
  const alternatives=ring.map((_,i)=>measure(i)).filter(e=>e&&!e.ownFootprint&&e.len>=baseline.len*.75&&
   (baseline.ownFootprint||e.thresholdDelta<=baseline.thresholdDelta-.25));
  alternatives.sort((a,b)=>Math.abs(a.thresholdDelta)-Math.abs(b.thresholdDelta)||b.len-a.len||a.edge-b.edge);
  if(alternatives.length&& (baseline.ownFootprint||Math.abs(alternatives[0].thresholdDelta)<Math.abs(baseline.thresholdDelta)))selected=alternatives[0];
 }
 return {...selected,baselineEdge,baselineThresholdDelta:baseline.thresholdDelta,
  orientation:selected.edge===baselineEdge?"schematic-longest-edge":"schematic-dem-frontage"};
};
PRPG.memorialPortalBottom=function(story,thresholdDelta){
 const nominal=story*.04;
 if(!Number.isFinite(thresholdDelta))return nominal;
 // Reserve the existing head clearance and a two-metre door opening wherever
 // possible. Unresolved slope is reported, not hidden by changing the DEM.
 return Math.max(nominal,Math.min(thresholdDelta+.08,story*.93-2.45));
};
// Schematic landing, not a surveyed entrance or an accessible route.
// Upper campus square paving: https://times.postech.ac.kr/news/articleView.html?idxno=4423
// Reuse RC21's terrain-draped surface renderer without changing OSM/DEM.
PRPG.memorialApronPlan=function(D,ring,frontage,ground,options={}){
 if(!frontage||frontage.ownFootprint||!Number.isInteger(frontage.edge)||!Array.isArray(ring)||ring.length<3||typeof ground!=="function")return null;
 const a=ring[frontage.edge],b=ring[(frontage.edge+1)%ring.length];
 if(!a||!b)return null;
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
 const area=ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0);
 if(!Number.isFinite(len)||len<8||Math.abs(area)<.01)return null;
 const ux=dx/len,uz=dz/len,nx=Math.sign(area)*uz,nz=-Math.sign(area)*ux;
 const cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2,half=options.half??(Math.min(len*.11,3.6)+.20),near=options.near??.50;
 const distances=options.far??[5,4,3,2,1.5];
 if(!Number.isFinite(half)||half<=0||half>=len/2||!Number.isFinite(near)||near<=0||!Array.isArray(distances)||!distances.length||distances.some(f=>!Number.isFinite(f)||f<=near))return null;
 const world=(u,v)=>[cx+ux*u+nx*v,cz+uz*u+nz*v];
 const local=p=>[(p[0]-cx)*ux+(p[1]-cz)*uz,(p[0]-cx)*nx+(p[1]-cz)*nz];
 // Segment/rectangle clipping catches crossing edges even with no vertex inside.
 function intersects(p,q,lo,hi){
  let t0=0,t1=1;
  for(let i=0;i<2;i++){
   const d=q[i]-p[i];
   if(Math.abs(d)<1e-9){if(p[i]<lo[i]||p[i]>hi[i])return false;continue;}
   let u=(lo[i]-p[i])/d,v=(hi[i]-p[i])/d;if(u>v)[u,v]=[v,u];
   t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return false;
  }return true;
 }
 function contains(p,poly){
  let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }return hit;
 }
 const polygons=[ring,...(D.b||[]).filter(b=>Array.isArray(b.p)&&b.p.length>=3).map(b=>b.p),
  ...(D.a||[]).filter(a=>["water","pond","lake"].includes(a.t)&&Array.isArray(a.p)&&a.p.length>=3).map(a=>a.p)].map(p=>p.map(local));
 const roads=(D.r||[]).filter(r=>Array.isArray(r.displayPath||r.p)).map(r=>({points:(r.displayPath||r.p).map(local),margin:PRPG.roadWidth(r.t)/2+.20}));
 for(const far of distances){
  const outline=[world(-half,near),world(half,near),world(half,far),world(-half,far)];
  if(!Array.isArray(D.bounds)||D.bounds.length!==4||outline.some(([x,z])=>x<D.bounds[0]||x>D.bounds[2]||z<D.bounds[1]||z>D.bounds[3]))continue;
  const lo=[-half,near],hi=[half,far];
  if(polygons.some(p=>contains([0,(near+far)/2],p)||p.some((a,i)=>intersects(a,p[(i+1)%p.length],lo,hi))))continue;
  // Conservative inflated rectangle for road margins.
  if(roads.some(r=>r.points.some((p,i)=>i>0&&intersects(r.points[i-1],p,[-half-r.margin,near-r.margin],[half+r.margin,far+r.margin]))))continue;
  const samples=[];for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
   samples.push(ground(...world(-half+2*half*i/4,near+(far-near)*j/4)));
  }
  if(samples.some(y=>!Number.isFinite(y)))continue;
  // Coarse grade screen only, not a certified accessibility calculation.
  let maxGrade=0;for(let i=0;i<5;i++)for(let j=0;j<5;j++){
   const k=i*5+j;
   if(i<4)maxGrade=Math.max(maxGrade,Math.abs(samples[k+5]-samples[k])/(half/2));
   if(j<4)maxGrade=Math.max(maxGrade,Math.abs(samples[k+1]-samples[k])/((far-near)/4));
  }
  if(maxGrade>.25)continue;
  return {outline,edge:frontage.edge,width:half*2,depth:far-near,maxGrade,source:"schematic-dem-landing"};
 }
 return null;
};
function addMemorialApron(T,scene,D,ring,ground,floor,pavers){
 const plan=PRPG.memorialApronPlan(D,ring,PRPG.memorialFrontage(ring,ground,floor),ground);
 if(!plan)return;
 const group=new T.Group();group.name="mueunjae-schematic-apron";group.userData={...plan,sourceUrl:"https://times.postech.ac.kr/news/articleView.html?idxno=4423",surveyed:false};
 const mat=new T.MeshStandardMaterial({color:0xaaa49b,map:pavers,roughness:.96,side:T.DoubleSide});
 PRPG.addLandmarkSurface(T,group,D,ground,plan.outline,"mueunjae-apron-paving",mat,.055);
 if(group.children.length)scene.add(group);
}
// POSTECH official library photographs show blue-green curtain wall grids,
// pale stone wings and the tall columned canopy. Dimensions and unseen faces
// remain schematic. Reuse the existing mapped arc/entry selection in both LODs.
PRPG.libraryTerracePlan=function libraryTerracePlan(ring,center){
 if(!Array.isArray(ring)||ring.length<3||ring.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))||!Array.isArray(center)||center.length!==2||!center.every(Number.isFinite))return null;
 const area=ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-a[1]*b[0]},0);
 if(Math.abs(area)<.01)return null;
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 const clearance=.5;
 function inside(x,z){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [ax,az]=ring[j],[bx,bz]=ring[i];
   if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
  }
  return hit;
 }
 // Reject any polygon boundary touching the padded rectangle, including
 // concave notches whose edges would be missed by testing only corners.
 function touches(a,b,minX,maxX,minZ,maxZ){
  let lo=0,hi=1;
  for(const [start,delta,min,max] of [[a[0],b[0]-a[0],minX,maxX],[a[1],b[1]-a[1],minZ,maxZ]]){
   if(Math.abs(delta)<1e-9){if(start<min||start>max)return false;continue}
   const t0=(min-start)/delta,t1=(max-start)/delta;
   lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
   if(lo>hi)return false;
  }
  return true;
 }
 const candidates=[center];
 const nx=Math.max(1,Math.min(24,Math.ceil((x1-x0)/2))),nz=Math.max(1,Math.min(24,Math.ceil((z1-z0)/2)));
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)candidates.push([x0+(x1-x0)*i/nx,z0+(z1-z0)*j/nz]);
 candidates.sort((a,b)=>Math.hypot(a[0]-center[0],a[1]-center[1])-Math.hypot(b[0]-center[0],b[1]-center[1]));
 for(const scale of [1,.85,.7,.55]){
  const width=18*scale,depth=10*scale;
  for(const [x,z] of candidates){
   const minX=x-width/2-clearance,maxX=x+width/2+clearance,minZ=z-depth/2-clearance,maxZ=z+depth/2+clearance;
   if(minX<x0||maxX>x1||minZ<z0||maxZ>z1||!inside(x,z))continue;
   if(ring.some((a,i)=>touches(a,ring[(i+1)%ring.length],minX,maxX,minZ,maxZ)))continue;
   return {center:[x,z],width,depth,clearance,schematicDimensions:true,source:"https://libguides.postech.ac.kr/tour"};
  }
 }
 return null;
};
PRPG.libraryFacadeEdges=function(ring){
 const nearest=(x,z)=>ring.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(ring[best][0]-x,ring[best][1]-z)?i:best,0);
 const winding=Math.sign(ring.reduce((sum,a,i)=>{
  const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-a[1]*b[0];
 },0));
 const edges=ring.map((a,i)=>{
  const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  return {a,b,dx,dz,length,nx:length?winding*dz/length:0,nz:length?-winding*dx/length:0};
 });
 function arcBetween(first,last){
  const start=nearest(...first),end=nearest(...last);
  const forward=(end-start+edges.length)%edges.length;
  if(forward>edges.length/2)return arcBetween(last,first);
  return Array.from({length:forward},(_,i)=>edges[(start+i)%edges.length]);
 }
 const arcs=[arcBetween([198.9,278.8],[232.5,247.5]),arcBetween([158.2,240.5],[166,267.6])];
 const corner=nearest(232.5,247.5),far=nearest(249.9,230.7);
 const entry=edges[(corner+1)%edges.length===far?corner:far];
 return {edges,arcs,entry};
};
// Independently modeled solid facade overlay; retain the existing shell,
// terrace, curved canopy and columns. The same panels drive Blender and fallback.
PRPG.libraryFacadePlan=function(ring,height){
 if(!Array.isArray(ring)||ring.length<3||ring.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))||!Number.isFinite(height)||height<6)return [];
 const {edges,arcs,entry}=PRPG.libraryFacadeEdges(ring);
 const glazed=new Set(arcs.flat());if(entry.length>=10&&entry.length<=31)glazed.add(entry);
 if(!arcs.every(a=>a.length)||!glazed.size)return [];
 const out=[],story=height/6;
 for(const e of edges){
  const {a,dx,dz,length:len,nx,nz}=e;
  if(len<.15||!Number.isFinite(len)||Math.abs(Math.hypot(nx,nz)-1)>.001)continue;
  const ux=dx/len,uz=dz/len;
  function panel(x1,x2,y1,y2,depth,colour,role){
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role});
  }
  panel(0,len,0,height,.032,"#c9cdca","wall");
  if(glazed.has(e)){
   const low=e===entry?.10:1.4,high=e===entry?height-.65:height-.12;
   if(high<=low)continue;
   const bays=Math.max(1,Math.ceil(len/1.65)),rows=Math.max(2,Math.ceil((high-low)/1.15)),w=len/bays,h=(high-low)/rows;
   for(let k=0;k<bays;k++)for(let j=0;j<rows;j++){
    panel(k*w+.018,(k+1)*w-.018,low+j*h+.018,low+(j+1)*h-.018,.19,(j%3===0?"#749ea6":"#467983"),"glass");
   }
   for(let k=0;k<=bays;k++){const x=k*w;panel(Math.max(0,x-.035),Math.min(len,x+.035),low,high,.235,"#384f54","metal")}
   for(let j=0;j<=rows;j++){const y=low+j*h;panel(0,len,Math.max(low,y-.04),Math.min(high,y+.04),.245,"#384f54","metal")}
  }else{
   const bays=Math.max(1,Math.round(len/4.4)),w=len/bays;
   for(let j=0;j<6;j++){
    const y=j*story;panel(0,len,y+.04,y+.09,.058,"#a9afad","ledge");
    for(let k=0;k<bays;k++){
     const x=(k+.5)*w,half=w*.31;
     panel(x-half,x+half,y+story*.38,y+story*.65,.085,"#384f54","metal");
     panel(x-half+.07,x+half-.07,y+story*.38+.07,y+story*.65-.07,.115,"#467983","glass");
    }
   }
  }
 }
 return out.length<=10000?out:[];
};
// C5 public exterior: dark panel bays, narrow vertical glazing and glazed end.
// Visual references: https://ifdesign.com/en/winner-ranking/project/postech-c5/171771
// https://www.behance.net/gallery/233376263/POSTECH-C5-Wayfinding-System
// Official seven above-ground floors: POSTECH news article 4567.
// Side assignment, glazing dimensions, panel rhythm and hidden elevations are estimates.
// POSTECH brochure map_101.jpg shows a continuous central teal glazed strip on
// the road-facing long elevation. Use the mapped library across the road as
// the orientation proxy, not a claimed survey. Width and frame spacing are estimates.
PRPG.c5DetailVersion="c5-grade-contact-v1";
PRPG.c5FacadePlan=function(ring,height,floors,libraryCenter,ground,baseY){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3||!Number.isInteger(floors)||floors<1||floors>16)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(Math.abs(area)<.01)return [];
 const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
 const longest=Math.max(...lengths),out=[],story=height/floors,sign=Math.sign(area);
 const anchor=Array.isArray(libraryCenter)&&libraryCenter.length===2&&libraryCenter.every(Number.isFinite)?libraryCenter:null;
 const candidates=ring.map((a,i)=>{
  const b=ring[(i+1)%ring.length],len=lengths[i],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  const facing=anchor&&len>0?sign*((b[1]-a[1])*(anchor[0]-x)-(b[0]-a[0])*(anchor[1]-z))/len:0;
  return {i,len,x,z,facing,d:anchor?Math.hypot(x-anchor[0],z-anchor[1]):0};
 }).filter(q=>q.len>=Math.max(10,longest*.75));
 candidates.sort((a,b)=>Number(b.facing>0)-Number(a.facing>0)||(anchor?a.d-b.d:b.len-a.len)||b.len-a.len||a.x-b.x||a.z-b.z);
 const front=candidates[0]?.i;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],len=lengths[i];
  if(len<.15)continue;
  const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  // Directly reuse the gym DEM glazing/trim clipping rule. Game grade only, not surveyed.
  const hasGrade=typeof ground==="function"&&Number.isFinite(baseY);
  function grade(left,right,depth){
   const n=Math.max(1,Math.ceil((right-left)/.25));let highest=-Infinity;
   for(let sample=0;sample<=n;sample++)for(const d of [.005,.05,.085,.115,.145,depth]){
    const x=left+(right-left)*sample/n,g=ground(a[0]+ux*x+nx*d,a[1]+uz*x+nz*d)-baseY;
    highest=Number.isFinite(g)?Math.max(highest,g):Infinity;
   }
   return highest+.25;
  }
  function panel(x1,x2,y1,y2,depth,colour,role){
   if(x2-x1<.025||y2-y1<.025)return;
   if(hasGrade&&(role==="glass"||role==="metal")){
    const bottom=grade(x1,x2,depth);
    // Split an interrupted long horizontal transom/trim only when necessary;
    // a high corner must not remove the entire continuous frontage rail.
    if(bottom>y1&&x2-x1>2&&y2-y1<.5){
     const n=Math.ceil((x2-x1)/1.8);
     for(let k=0;k<n;k++)panel(x1+(x2-x1)*k/n,x1+(x2-x1)*(k+1)/n,y1,y2,depth,colour,role);
     return;
    }
    y1=Math.max(y1,bottom);
   }
   if(y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role});
  }
  panel(0,len,0,height,.032,"#3a3d43","wall");
  if(len<1.5)continue;
  // Shorter sides approximate the photographed glazed end, not a surveyed orientation.
  const glazed=len>=4&&len<longest*.68;
  const bays=Math.max(1,Math.min(42,Math.round(len/(glazed?1.65:3.4)))),w=len/bays;
  const central=i===front&&!glazed&&bays>=5;
  // Choose a centered whole-bay strip so adjacent facade pieces never overlap.
  const halfBays=Math.max(.5,bays*.055);
  const core=Array.from({length:bays},(_,k)=>k).filter(k=>central&&Math.abs(k+.5-bays/2)<=halfBays);
  const start=core.length?core[0]*w:0,end=core.length?(core.at(-1)+1)*w:0;
  for(let j=0;j<floors;j++){
   const y=j*story,Y=Math.min(height,(j+1)*story),full=glazed||j===0;
   const low=y+story*(full?.07:.14),high=Y-story*(full?.07:.12);
   for(let k=0;k<bays;k++){
    const left=k*w,right=(k+1)*w,mid=(left+right)/2,half=w*(full?.46:.28);
    if(core.includes(k)){
     panel(left+.035,right-.035,y+.045,Y-.045,.116,"#3f7476","glass");
     panel(left,left+.055,y,Y,.148,"#344b50","metal");
     panel(mid-.025,mid+.025,y,Y,.148,"#344b50","metal");
     if(k===core.at(-1))panel(right-.055,right,y,Y,.148,"#344b50","metal");
     continue;
    }
    if(!full)panel(left+.025,right-.025,y+.025,Y-.025,.052,k%2?"#4b4b50":"#45474c","wall");
    panel(mid-half,mid+half,low,high,.085,"#252c33","metal");
    panel(mid-half+.055,mid+half-.055,low+.055,high-.055,.116,(k+j)%3?"#365967":"#426b7c","glass");
    panel(mid-.025,mid+.025,low,high,.148,"#252c33","metal");
    if(full){const h=(low+high)/2;panel(mid-half,mid+half,h-.025,h+.025,.148,"#252c33","metal")}
   }
   if(core.length){
    panel(0,start,Math.max(0,Y-.105),Y,.19,"#777d82","ledge");
    panel(end,len,Math.max(0,Y-.105),Y,.19,"#777d82","ledge");
    panel(start,end,Math.max(0,Y-.045),Y,.148,"#344b50","metal");
   }else panel(0,len,Math.max(0,Y-.105),Y,.19,"#777d82","ledge");
  }
 }
 return out.length<=10000?out:[];
};
// Admissions exterior photo: tall reflective glazing, red horizontal trim,
// pale metal cladding. AURUM 58 documents steel panels and aluminium frames.
// Dimensions and longest-edge orientation (matching existing truss) schematic.
// No source photo pixels. Preserve the OSM shell and existing steel truss.
PRPG.gymDetailVersion="gym-grade-contact-v2";
PRPG.gymFacadePlan=function(b,ring,height,ground,baseY){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(Math.abs(area)<.01)return [];
 const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
 const front=lengths.indexOf(Math.max(...lengths)),sign=Math.sign(area),out=[];
 const wall=typeof b.col==="string"&&/^#[0-9a-f]{6}$/i.test(b.col)?b.col:"#c5c9ca";
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=lengths[i];
  if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  // Reuse the Engineering 1/PIAI DEM sampling rule; keep the original
  // facade on flat terrain. Only the glass grid and metal trim are clipped.
  // This is rendered game grade, not a survey of the gym or its entrances.
  const hasGrade=typeof ground==="function"&&Number.isFinite(baseY);
  function grade(left,right,depth){
   const n=Math.max(1,Math.ceil((right-left)/.25));let highest=-Infinity;
   for(let sample=0;sample<=n;sample++)for(const d of [.005,.05,.085,.115,.145,depth]){
    const x=left+(right-left)*sample/n,g=ground(a[0]+ux*x+nx*d,a[1]+uz*x+nz*d)-baseY;
    highest=Number.isFinite(g)?Math.max(highest,g):Infinity;
   }
   return highest+.25;
  }
  function panel(x1,x2,y1,y2,depth,colour,role){
   if(x2-x1<.025||y2-y1<.025)return;
   if(hasGrade&&(role==="glass"||role==="metal")){
    const bottom=grade(x1,x2,depth);
    // Split an interrupted long horizontal transom/trim only when necessary;
    // a high corner must not remove the entire continuous frontage rail.
    if(bottom>y1&&x2-x1>2&&y2-y1<.5){
     const n=Math.ceil((x2-x1)/1.8);
     for(let k=0;k<n;k++)panel(x1+(x2-x1)*k/n,x1+(x2-x1)*(k+1)/n,y1,y2,depth,colour,role);
     return;
    }
    y1=Math.max(y1,bottom);
   }
   if(y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role});
  }
  panel(0,len,0,height,.032,wall,"wall");
  const columns=Math.max(1,Math.min(60,Math.ceil(len/2.2))),rows=Math.max(2,Math.min(24,Math.ceil(height/1.25)));
  const w=len/columns,h=height/rows;
  for(let j=0;j<rows;j++)for(let k=0;k<columns;k++){
   panel(k*w+.017,(k+1)*w-.017,j*h+.017,(j+1)*h-.017,.052,wall,"wall");
  }
  if(i!==front||len<8)continue;
  const left=len*.12,right=len*.88,low=height*.10,high=height*.82;
  const bays=Math.max(2,Math.min(60,Math.ceil((right-left)/1.8)));
  const levels=Math.max(2,Math.min(24,Math.ceil((high-low)/1.15)));
  const bw=(right-left)/bays,rh=(high-low)/levels;
  for(let k=0;k<bays;k++)for(let j=0;j<levels;j++)
   panel(left+k*bw+.035,left+(k+1)*bw-.035,low+j*rh+.035,low+(j+1)*rh-.035,.13,(j+k)%4?"#507786":"#75949e","glass");
  for(let k=0;k<=bays;k++){const x=left+k*bw;panel(x-.025,x+.025,low,high,.17,"#aebdc1","metal")}
  for(let j=0;j<=levels;j++){const y=low+j*rh;panel(left,right,y-.025,y+.025,.17,"#aebdc1","metal")}
  panel(left-.07,right+.07,high,high+height*.018,.20,"#783e46","metal");
  panel(left-.07,right+.07,Math.max(0,low-height*.018),low,.20,"#783e46","metal");
  panel(left-.07,left,low,high,.20,"#783e46","metal");
  panel(right,right+.07,low,high,.20,"#783e46","metal");
  panel(0,len,height-.12,height,.10,"#a5aeb1","ledge");
 }
 return out.length<=10000?out:[];
};
// Shared DEM-relative doorway sill: runtime fallback, Blender export and stairs
// use one estimate, not a surveyed elevation. Never alter OSM or terrain.
PRPG.posplexFrontage=function(ring,height,ground,floor){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3)return null;
 const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
 const edge=lengths.indexOf(Math.max(...lengths)),len=lengths[edge];
 const a=ring[edge],b=ring[(edge+1)%ring.length],area=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1]},0);
 if(len<8||Math.abs(area)<.01)return null;
 const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,nx=Math.sign(area)*uz,nz=-Math.sign(area)*ux,cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2,half=Math.min(len*.13,4.5);
 const nominal=height*.10,cap=Math.max(nominal,height*.65-2.35);
 let portalBottom=nominal;
 if(typeof ground==="function"&&Number.isFinite(floor)){
  const samples=[-half,0,half].flatMap(u=>[.28,1.48,5,6,7,8,9].map(v=>ground(cx+ux*u+nx*v,cz+uz*u+nz*v)-floor));
  if(samples.every(Number.isFinite))portalBottom=Math.min(cap,Math.max(nominal,Math.max(...samples)+.68));
 }
 return {edge,portalBottom,portalTop:Math.min(height*.72,Math.max(height*.30,portalBottom+2.05))};
};
// Official POSPLEX image shows a broad stair, pale steps and side rails.
 // Source: https://www.postech.ac.kr/kor/college-life/popsplex.do
 // Front remains the same schematic longest edge used in the facade/Blender plan.
 // Reuse the existing apron obstruction screen; never change OSM or DEM.
 PRPG.posplexEntryTreads=function(D,ring,height,ground,floor,audit=[]){
  if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||
   !Number.isFinite(height)||height<3||!Number.isFinite(floor)||typeof ground!=="function")return [];
  const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
  const edge=lengths.indexOf(Math.max(...lengths)),len=lengths[edge];
  if(len<8)return [];
  const a=ring[edge],b=ring[(edge+1)%ring.length],ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
  const area=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1]},0);
  if(Math.abs(area)<.01)return [];
  const nx=Math.sign(area)*uz,nz=-Math.sign(area)*ux,cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2;
  const half=Math.min(len*.13,4.5),near=.28;
  const world=(u,v)=>[cx+ux*u+nx*v,cz+uz*u+nz*v];
  // The top landing matches the shared DEM-relative modeled glass doorway.
  const frontage=PRPG.posplexFrontage(ring,height,ground,floor);
  if(!frontage)return [];
  const threshold=floor+frontage.portalBottom;
  for(const far of [9,8,7,6,5]){
   const toe=Math.max(...[-half,0,half].map(u=>ground(...world(u,far))))+.055;
   const rise=threshold-toe,n=Math.max(3,Math.ceil(rise/.17));
   const landing=1.2,depth=(far-near-landing)/n;
   const report={far,half,threshold,toe,rise,depth,reason:"pending"};audit.push(report);
   if(!Number.isFinite(rise)){report.reason="nonfinite-terrain";continue;}
   if(rise<.42||rise>3){report.reason="rise-outside-range";continue;}
   if(depth<.26){report.reason="insufficient-tread-depth";continue;}
   // Include the actual 1.5% mesh overlap in the conservative clearance test.
   const pad=.008*Math.max(landing,depth);
   const safe=PRPG.memorialApronPlan(D,ring,{edge},ground,{half,near:near-pad,far:[far+pad]});
   if(!safe){report.reason="apron-obstruction-or-grade";continue;}
   const treads=[];
   for(let i=0;i<=n;i++){
    const v0=i===0?near:near+landing+(i-1)*depth,v1=i===0?near+landing:near+landing+i*depth;
    const top=threshold-rise*i/n;
    // Sample corners and midpoint; refuse a buried stair rather than alter terrain.
    const ys=[-half,0,half].flatMap(u=>[v0,(v0+v1)/2,v1].map(v=>ground(...world(u,v))));
    if(ys.some(y=>!Number.isFinite(y))||Math.max(...ys)>top-.025){report.reason="tread-buried-or-invalid";report.tread=i;report.top=top;report.groundMax=Math.max(...ys);break;}
    const [x,z]=world(0,(v0+v1)/2);
    treads.push({x,z,ux:nx,uz:nz,width:half*2,depth:v1-v0,top,bottom:Math.min(...ys)-.08});
   }
   if(treads.length===n+1){report.reason="accepted";return treads;}
  }
  return [];
 };
 function addPosplexEntry(T,scene,D,ring,height,ground,floor){
  const treads=PRPG.posplexEntryTreads(D,ring,height,ground,floor);
  if(!treads.length)return treads;
  const steps=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xbab9b2,roughness:.94}),treads.length);
  steps.name="posplex-schematic-entry-stairs";
  steps.userData={source:"https://www.postech.ac.kr/kor/college-life/popsplex.do",schematicDimensions:true,treadCount:treads.length};
  const pose=new T.Object3D();
  treads.forEach(({x,z,ux,uz,width,depth,top,bottom},i)=>{
   pose.position.set(x,(top+bottom)/2,z);pose.rotation.y=Math.atan2(ux,uz);
   pose.scale.set(width,top-bottom,depth*1.015);pose.updateMatrix();steps.setMatrixAt(i,pose.matrix);
  });
  scene.add(steps);
  const rails=new T.Group();rails.name="posplex-schematic-entry-rails";
  const steel=new T.MeshStandardMaterial({color:0x92999b,metalness:.52,roughness:.35}),vertical=new T.Vector3(0,1,0);
  function bar(a,b,radius){
   const delta=b.clone().sub(a),length=delta.length();if(length<.001)return;
   const m=new T.Mesh(new T.CylinderGeometry(radius,radius,length,8),steel);
   m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(vertical,delta.normalize());rails.add(m);
  }
  for(const side of [-1,1]){
   let previous;
   for(const [i,t] of treads.entries()){
    if(i%3&&i!==treads.length-1)continue;
    const offset=side*(t.width/2-.10),post=new T.Vector3(t.x+t.uz*offset,t.top,t.z-t.ux*offset);
    const cap=post.clone().add(new T.Vector3(0,.95,0));
    bar(post,cap,.028);if(previous)bar(previous,cap,.035);previous=cap;
   }
  }
  scene.add(rails);
  return treads;
 }

// Official POSPLEX photograph: turquoise glazing, blue-grey tall entrance frame,
// pale portal and red sign zone. Front edge and dimensions remain schematic.
// Use the same indexed panels for runtime LOD and Blender; do not copy photo pixels.
PRPG.posplexFacadePlan=function(b,ring,height,frontage){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(Math.abs(area)<.01)return [];
 const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
 const front=lengths.indexOf(Math.max(...lengths)),sign=Math.sign(area),out=[];
 const wall=typeof b.col==="string"&&/^#[0-9a-f]{6}$/i.test(b.col)?b.col:"#c5c8c9";
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=lengths[i];
  if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role){
   x1=Math.max(0,x1);x2=Math.min(len,x2);y1=Math.max(0,y1);y2=Math.min(height,y2);
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role});
  }
  panel(0,len,0,height,.032,wall,"wall");
  const frontFace=i===front&&len>=8;
  const cols=Math.max(1,Math.min(48,Math.ceil(len/1.7))),rows=frontFace?6:3;
  const lo=height*.10,hi=height*(frontFace?.79:.84),dx=len/cols,dy=(hi-lo)/rows;
  for(let k=0;k<cols;k++)for(let j=0;j<rows;j++){
   if(frontFace&&j<2&&Math.abs((k+.5)*dx-len/2)<len*.13)continue;
   panel(k*dx+.075,(k+1)*dx-.075,lo+j*dy+.045,lo+(j+1)*dy-.045,.11,(k+j)%5?"#599e98":"#377e82","glass");
  }
  for(let k=1;k<cols;k++)panel(k*dx-.025,k*dx+.025,lo,hi,.15,"#a5b9bd","metal");
  for(let j=0;j<=rows;j++)panel(0,len,lo+j*dy-.025,lo+j*dy+.025,.15,"#a5b9bd","metal");
  panel(0,len,height-.12,height,.09,"#a6adb0","ledge");
  if(!frontFace)continue;
  const left=len*.19,right=len*.81,pw=Math.min(.8,len*.025),doorL=len*.37,doorR=len*.63;
  const portal=frontage??PRPG.posplexFrontage(ring,height),bottom=portal?.portalBottom??height*.10,top=portal?.portalTop??height*.30;
  panel(left,left+pw,height*.10,height,.24,"#536e81","metal");
  panel(right-pw,right,height*.10,height,.24,"#536e81","metal");
  panel(left,right,height*.94,height,.24,"#536e81","metal");
  panel(left,right,height*.79,height*.82,.22,"#536e81","metal");
  const signCols=Math.max(4,Math.min(32,Math.ceil((right-left)/1.4)));
  for(let k=1;k<signCols;k++){const x=left+(right-left)*k/signCols;panel(x-.025,x+.025,height*.82,height*.94,.15,"#a5b9bd","metal")}
  // Red sign backing is a schematic zone, not a reproduction of lettering.
  panel(left+(right-left)*.13,right-(right-left)*.13,height*.855,height*.90,.25,"#a94a54","metal");
  panel(doorL-.35,doorL,0,top+.25,.24,"#d6d2c5","wall");
  panel(doorR,doorR+.35,0,top+.25,.24,"#d6d2c5","wall");
  panel(doorL-.35,doorR+.35,top+.05,top+.25,.26,"#d6d2c5","ledge");
  for(let k=0;k<4;k++){const w=(doorR-doorL)/4;panel(doorL+k*w+.045,doorL+(k+1)*w-.045,bottom,top,.17,"#34595f","glass")}
 }
 return out.length<=10000?out:[];
};
// Engineering Building 1: 2025 POSTECH building register, p.177 (four
// above-ground floors, RC). Brochure depicts the engineering block as a group;
// the individual window rhythm, colours and parapet are schematic, not surveyed.
PRPG.engineering1DetailVersion="engineering1-grade-contact-v2";
PRPG.engineering1FacadePlan=function(b,ring,height,ground,baseY){
 if(Number(b?.osm)!==136189135||!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(!Number.isFinite(area)||Math.abs(area)<.01)return [];
 const floors=Math.max(1,Math.min(16,Math.round(Number(b.fl)||4))),story=height/floors,sign=Math.sign(area),out=[];
 const wall=/^#[0-9a-f]{6}$/i.test(String(b.col||""))?b.col:"#d1c3b9",frame="#71464e",glass="#344b4e",ledge="#b6afa5";
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=Math.hypot(q[0]-a[0],q[1]-a[1]);
  if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role){
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role});
  }
  panel(0,len,0,height,.032,wall,"wall");
  const bays=Math.max(1,Math.min(60,Math.round(len/3.4))),bw=len/bays;
  for(let j=0;j<floors;j++){
   const y=j*story,nominalLo=y+story*.30,hi=y+story*.78;
   panel(0,len,y+.035,Math.min(y+.12,y+story),.085,ledge,"ledge");
   for(let k=0;k<bays;k++){
    const x=k*bw;
    // Keep short return walls solid rather than invent narrow windows.
    if(len<2.2||bw<1.4)continue;
    const l=x+bw*.09,r=x+bw*.91,m=(l+r)/2;
    // Reuse LG Research's grade-aware bay sampling: preserve shell and storey
    // head, only trim or omit buried window assemblies. The game DEM is
    // not evidence of real basement/finished-floor elevations.
    let lo=nominalLo;
    if(typeof ground==="function"&&Number.isFinite(baseY)){
     const left=Math.max(0,l-.04),right=Math.min(len,r+.04);
     const n=Math.max(1,Math.ceil((right-left)/.25));let grade=-Infinity;
     for(let sample=0;sample<=n;sample++)for(const d of [.005,.05,.085,.115,.145,.17]){
      const s=left+(right-left)*sample/n,g=ground(a[0]+ux*s+nx*d,a[1]+uz*s+nz*d)-baseY;
      grade=Number.isFinite(g)?Math.max(grade,g):Infinity;
     }
     lo=Math.max(lo,grade+.25);
    }
    if(hi-lo<.35)continue;
    panel(l,r,lo,hi,.085,frame,"metal");
    panel(l+.075,m-.035,lo+.075,hi-.075,.115,glass,"glass");
    panel(m+.035,r-.075,lo+.075,hi-.075,.115,glass,"glass");
    panel(m-.035,m+.035,lo,hi,.145,frame,"metal");
    panel(l-.04,r+.04,lo-.08,lo,.17,ledge,"ledge");
   }
  }
  panel(0,len,Math.max(0,height-.16),height,.12,ledge,"ledge");
 }
 return out.length<=10000?out:[];
};
// PIAI: four floors already recorded in campus_facts.py. Public 2021/2022
// exterior photographs show pale rectangular cladding, burgundy frames,
// broad grouped windows and narrow intermediate piers. Only the visible
// frontage is evidenced; spacing, depth, colour, all unseen faces and the
// roof are schematic. No entrance orientation is established or asserted.
// Reference pixels are NOT distributed and this is not Mapillary evidence.
// Grade contact follows the Engineering 1/LG Research bay rule, not new survey evidence.
PRPG.piaiDetailVersion="piai-cladding-window-groups-grade-v2";
PRPG.piaiFacadePlan=function(b,ring,height,ground,baseY){
 if(Number(b?.osm)!==136961597||!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3||height>80)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(!Number.isFinite(area)||Math.abs(area)<.01)return [];
 const floors=Math.max(1,Math.min(16,Math.round(Number(b.fl)||4))),story=height/floors,sign=Math.sign(area),out=[];
 const wall="#d9d2c7",joint="#c6bfb5",frame="#794c50",glass="#789aa5",ledge="#c9c5bc";
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=Math.hypot(q[0]-a[0],q[1]-a[1]);
  if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role,part){
   x1=Math.max(0,x1);x2=Math.min(len,x2);y1=Math.max(0,y1);y2=Math.min(height,y2);
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role,part});
  }
  panel(0,len,0,height,.032,wall,"wall","cladding");
  const bays=Math.max(1,Math.min(35,Math.round(len/5.6))),bw=len/bays;
  const tiles=Math.max(1,Math.min(100,Math.round(len/1.25))),tw=len/tiles;
  for(let k=1;k<tiles;k++)panel(k*tw-.018,k*tw+.018,0,height,.052,joint,"wall","vertical-joint");
  for(let j=0;j<floors;j++){
   const y=j*story,nominalLo=y+story*.32,hi=y+story*.77;
   for(const h of [.17,.56,.94])panel(0,len,y+story*h-.018,y+story*h+.018,.052,joint,"wall","horizontal-joint");
   if(len<3.2||bw<2.2)continue;
   for(let k=0;k<bays;k++){
    const l=k*bw+bw*.08,r=(k+1)*bw-bw*.08;
    // Directly reuse the Engineering 1 grade-aware bay sampling envelope.
    // Keep all three panes aligned, trim from the bottom, and leave buried
    // bays as solid cladding. The game DEM does not establish real basements.
    let lo=nominalLo;
    if(typeof ground==="function"&&Number.isFinite(baseY)){
     const left=Math.max(0,l-.04),right=Math.min(len,r+.04);
     const n=Math.max(1,Math.ceil((right-left)/.25));let grade=-Infinity;
     for(let sample=0;sample<=n;sample++)for(const d of [.005,.05,.085,.115,.145,.17]){
      const s=left+(right-left)*sample/n,g=ground(a[0]+ux*s+nx*d,a[1]+uz*s+nz*d)-baseY;
      grade=Number.isFinite(g)?Math.max(grade,g):Infinity;
     }
     lo=Math.max(lo,grade+.25);
    }
    if(hi-lo<.35)continue;
    panel(l,r,lo,hi,.085,frame,"metal","window-frame");
    const innerL=l+.075,innerR=r-.075,step=(innerR-innerL)/3;
    for(let pane=0;pane<3;pane++){
     const x=innerL+pane*step;
     panel(x+.025,x+step-.025,lo+.075,hi-.075,.115,glass,"glass","glazing");
     if(pane)panel(x-.035,x+.035,lo,hi,.145,frame,"metal","mullion");
    }
    panel(l-.04,r+.04,lo-.07,lo,.17,ledge,"ledge","window-sill");
   }
  }
  panel(0,len,height-.13,height,.12,ledge,"ledge","roof-edge");
 }
 return out.length<=10000?out:[];
};
// BOIC: public POSTECH brochure shows blue curtain-wall glazing, pale
// perimeter cladding and a light entrance canopy. Only one oblique view is
// confirmed. Edge selection, bay spacing, colours and unobserved faces are
// schematic; no bridge or surveyed stair/entrance location is asserted.
// Preserve mapped footprint, height and levels; use the existing indexed
// Gwanak geometry and shared Blender PBR exporter for both LODs.
PRPG.boicDetailVersion="boic-curtainwall-fascia-v5";
// Reuse the existing full-width DEM frontage measurement. Keep terrain and
// building elevation unchanged; this is a visual portal, not an access route.
PRPG.boicPortalPlan=function(b,ring,height,ground,baseY){
 const f=PRPG.memorialFrontage(ring,ground,baseY);
 if(!f||f.ownFootprint||!Number.isFinite(f.thresholdDelta))return null;
 const story=height/Math.max(1,Math.min(16,Math.round(Number(b.fl)||4)));
 const nominal=Math.min(2.8,story*.85),limit=Math.min(height-.22,story*1.10-.22);
 const opening=Math.min(2,nominal);
 const bottom=Math.max(0,Math.min(f.thresholdDelta+.08,limit-opening));
 const top=Math.max(nominal,bottom+opening);
 return {...f,portalBottom:bottom,portalTop:top};
};
PRPG.boicFacadePlan=function(b,ring,height,frontage,ground,baseY){
 if(Number(b?.osm)!==136186601||!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3||height>80)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(!Number.isFinite(area)||Math.abs(area)<.01)return [];
 const floors=Math.max(1,Math.min(16,Math.round(Number(b.fl)||4))),story=height/floors,sign=Math.sign(area),out=[];
 const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
 const front=frontage?.edge??lengths.indexOf(Math.max(...lengths));
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=lengths[i];if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  // Keep curtain glazing and metal outside the schematic entry surround.
  // Both the far quad mesh and near Blender solids use this same plan.
  const entry=i===front&&len>=8?{m:len/2,w:Math.min(3,len*.16),h:frontage?.portalTop??Math.min(2.8,story*.85),bottom:frontage?.portalBottom??0}:null;
  function emit(x1,x2,y1,y2,depth,colour,role,part){
   x1=Math.max(0,x1);x2=Math.min(len,x2);y1=Math.max(0,y1);y2=Math.min(height,y2);
   if(x2-x1<.025||y2-y1<.025)return;
   // Reuse the gym grade-contact sampling and conditional span splitting.
   // The portal is intentionally excluded: its threshold has a separate plan.
   if(typeof ground==="function"&&Number.isFinite(baseY)&&["glazing-frame","curtain-pane","mullion","transom"].includes(part)){
    const n=Math.max(1,Math.ceil((x2-x1)/.25));let highest=-Infinity;
    for(let sample=0;sample<=n;sample++)for(const d of [.005,.05,.085,.115,.145,depth]){
     const x=x1+(x2-x1)*sample/n,g=ground(a[0]+ux*x+nx*d,a[1]+uz*x+nz*d)-baseY;
     highest=Number.isFinite(g)?Math.max(highest,g):Infinity;
    }
    const bottom=highest+.25;
    // Preserve unaffected segments of wide backing frames and transoms.
    if(bottom>y1&&x2-x1>2&&(part==="glazing-frame"||part==="transom")){
     const n=Math.ceil((x2-x1)/1.8);
     for(let k=0;k<n;k++)emit(x1+(x2-x1)*k/n,x1+(x2-x1)*(k+1)/n,y1,y2,depth,colour,role,part);
     return;
    }
    y1=Math.max(y1,bottom);
   }
   if(y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role,part});
  }
  function panel(x1,x2,y1,y2,depth,colour,role,part){
   if(!entry||!["glazing-frame","curtain-pane","mullion","transom"].includes(part)){
    emit(x1,x2,y1,y2,depth,colour,role,part);return;
   }
   const left=entry.m-entry.w-.13,right=entry.m+entry.w+.13,top=entry.h+.22;
   if(x2<=left||x1>=right||y1>=top){emit(x1,x2,y1,y2,depth,colour,role,part);return}
   emit(x1,x2,Math.max(y1,top),y2,depth,colour,role,part);
   emit(x1,Math.min(x2,left),y1,Math.min(y2,top),depth,colour,role,part);
   emit(Math.max(x1,right),x2,y1,Math.min(y2,top),depth,colour,role,part);
  }
  panel(0,len,0,height,.032,"#d3d5d6","wall","cladding");
  if(len>=2.8){
   const inset=Math.min(.8,len*.13),left=inset,right=len-inset,bottom=Math.min(.32,story*.12),top=height-Math.min(2,story*.42);
   // Broad pale cap and horizontal cladding joint are visible in the POSTECH brochure; dimensions and wrap on unseen faces are schematic.
   panel(0,len,top,height,.08,"#d3d5d6","wall","roof-fascia");
   const seam=top+(height-top)*.50;
   panel(0,len,seam-.02,seam+.02,.095,"#b1babc","metal","roof-fascia-joint");
   const cols=Math.max(2,Math.min(60,Math.round((right-left)/1.45))),rows=floors*3,dx=(right-left)/cols,dy=(top-bottom)/rows;
   panel(left-.08,right+.08,bottom,top,.08,"#9ca9ab","metal","glazing-frame");
   for(let k=0;k<cols;k++)for(let j=0;j<rows;j++){
    const x=left+k*dx,y=bottom+j*dy;
    panel(x+.032,x+dx-.032,y+.025,y+dy-.025,.115,j%3===2?"#466e7c":(k+j)%5===0?"#6f9ba9":"#598b9f","glass","curtain-pane");
   }
   for(let k=0;k<=cols;k++){const x=left+k*dx;panel(x-.028,x+.028,bottom,top,.15,"#b1babc","metal","mullion")}
   for(let j=0;j<=rows;j++){const y=bottom+j*dy;panel(left,right,y-.025,y+.025,.15,"#b1babc","metal","transom")}
   // A shallow portal representation on an inferred edge, not a physical
   // canopy or access ramp. Keep the projection inside the LOD bounds budget.
   if(entry){
    const {m,w,h,bottom}=entry;
    panel(m-w,m+w,bottom,h,.16,"#324c55","glass","schematic-entry");
    panel(m-w-.13,m-w,bottom,h+.22,.22,"#d3d5d6","wall","entry-jamb");
    panel(m+w,m+w+.13,bottom,h+.22,.22,"#d3d5d6","wall","entry-jamb");
    panel(m-w-.13,m+w+.13,h,h+.22,.29,"#c7c8c4","ledge","entry-header");
    panel(m-.03,m+.03,bottom,h,.21,"#b1babc","metal","entry-mullion");
   }
  }
  panel(0,len,height-.12,height,.12,"#c4c7c8","ledge","roof-edge");
 }
 return out.length<=10000?out:[];
};
// LG Cooperative Electronics Engineering: 1999 Korean Architect, pp. 38–39
// documents four above-ground storeys, flamed granite, coloured double glazing,
// two solid wings and stepped glazed atrium. Archival monochrome photographs
// do not establish current colours, exact bay widths, or entrance orientation.
// Reuse the PIAI indexed-panel emitter, Gwanak shell and Blender PBR exporter.
// Keep the OSM shell, height, footprint and collision; this is a facade overlay.
PRPG.lgResearchDetailVersion="lg-granite-stepped-glazing-v2";
PRPG.lgResearchAtriumEdges=function(ring){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return [];
 const edges=ring.map((a,i)=>{const q=ring[(i+1)%ring.length],dx=q[0]-a[0],dz=q[1]-a[1];return {i,dx,dz,len:Math.hypot(dx,dz)}});
 const axis=edges.reduce((best,e)=>e.len>best.len?e:best);
 if(axis.len<8)return [];
 // Mapped long transverse segments stand in for the two glazed atrium ends.
 // This is a geometric heuristic, not a claim about the photographed direction.
 return edges.filter(e=>e.len>=Math.max(8,axis.len*.30)&&Math.abs(e.dx*axis.dx+e.dz*axis.dz)/(e.len*axis.len)<.30)
  .sort((a,b)=>b.len-a.len||a.i-b.i).slice(0,2).map(e=>e.i);
};
PRPG.lgResearchFacadePlan=function(b,ring,height,ground,baseY){
 if(Number(b?.osm)!==136961695||!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3||height>80)return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(!Number.isFinite(area)||Math.abs(area)<.01)return [];
 const floors=Math.max(1,Math.min(16,Math.round(Number(b.fl)||4))),story=height/floors,sign=Math.sign(area),out=[];
 const atrium=PRPG.lgResearchAtriumEdges(ring);
 const stone="#d8d3c9",joint="#bdb9b0",frame="#4a5356",glass="#456773",ledge="#c5c1b7";
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=Math.hypot(q[0]-a[0],q[1]-a[1]);
  if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role,part){
   x1=Math.max(0,x1);x2=Math.min(len,x2);y1=Math.max(0,y1);y2=Math.min(height,y2);
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role,part,edge:i});
  }
  function glazing(l,r,lo,hi,kind){
   // DEM-only grade contact: retain the storey head and original bay width.
   // The continuous granite wall remains where glazing would be buried.
   // Use the existing terrain sampler, not a new finished-floor estimate.
   if(typeof ground==="function"&&Number.isFinite(baseY)){
    const n=Math.max(1,Math.ceil((r-l)/.25));let grade=-Infinity;
    for(let k=0;k<=n;k++)for(const d of [.05,.115,.18]){
     const x=l+(r-l)*k/n,g=ground(a[0]+ux*x+nx*d,a[1]+uz*x+nz*d)-baseY;
     if(!Number.isFinite(g))return;
     grade=Math.max(grade,g);
    }
    lo=Math.max(lo,grade+.12);
   }
   if(r-l<.45||hi-lo<.35)return;
   panel(l,r,lo,hi,.085,frame,"metal",kind+"-frame");
   const n=Math.max(1,Math.min(24,Math.round((r-l)/1.45))),w=(r-l-.14)/n;
   for(let k=0;k<n;k++){
    const x=l+.07+k*w;
    panel(x+.025,x+w-.025,lo+.07,hi-.07,.115,glass,"glass",kind);
    if(k)panel(x-.025,x+.025,lo,hi,.145,frame,"metal","mullion");
   }
   panel(l,r,lo-.075,lo,.18,ledge,"ledge","sill");
  }
  panel(0,len,0,height,.032,stone,"wall","granite-cladding");
  const tiles=Math.max(1,Math.min(100,Math.round(len/1.45))),tw=len/tiles;
  for(let k=1;k<tiles;k++)panel(k*tw-.018,k*tw+.018,0,height,.052,joint,"wall","stone-joint");
  for(let j=0;j<floors;j++){
   const y=j*story,Y=(j+1)*story;
   panel(0,len,Y-.06,Y,.065,joint,"wall","stone-course");
   if(atrium.includes(i)){
    // Each higher level narrows the central glazing; no roof or interior
    // atrium geometry is claimed. Low glazed entry is an inferred visual panel.
    const ratio=.84-.42*j/Math.max(1,floors-1),width=len*ratio;
    glazing((len-width)/2,(len+width)/2,y+story*(j===0?.06:.12),Y-story*.09,"atrium-glazing");
   }else if(len>=2.4){
    const corner=len>=10?Math.min(2.6,len*.14):0;
    const lo=y+story*.32,hi=y+story*.78;
    if(corner){
     glazing(.10,corner,y+story*.14,Y-story*.15,"corner-glazing");
     glazing(len-corner,len-.10,y+story*.14,Y-story*.15,"corner-glazing");
    }
    const start=corner+.32,end=len-corner-.32,bays=Math.max(1,Math.min(40,Math.round((end-start)/3.1))),bw=(end-start)/bays;
    for(let k=0;k<bays;k++)glazing(start+k*bw+bw*.12,start+(k+1)*bw-bw*.12,lo,hi,"ribbon-window");
   }
  }
  panel(0,len,height-.14,height,.14,ledge,"ledge","roof-edge");
 }
 return out.length<=10000?out:[];
};

// GIFT main research building (OSM 137110020). Independent geometry based on
// the institute's public exterior photo and 2009/2010 Commons views. No photo pixels.
// Confirmed: silver cladding, blue-green glass, horizontal metal louvers,
// central vertical glazed entrance feature. 5 floors: POSTECH Times 4395.
// Proportions, unobserved faces and longest-edge frontage are schematic;
// The tower curve is a bounded approximation; its roof and entrance steps require separate review.
// Curve reference: https://brochure.postech.ac.kr/images/default/his02.jpg and
// https://commons.wikimedia.org/wiki/File:Graduate_Institute_of_Ferrous_Technology_at_POSTECH.jpg
// Pohangnews (2010), CC BY-SA 3.0; reference only, no image pixels. 
// Silver diagonal and upper frame visually confirmed in official GIFT visual01.jpg
// and Commons Graduate Institute of Ferrous Technology at POSTECH.jpg; dimensions schematic.
PRPG.giftDetailVersion="gift-entry-framing-v5";
PRPG.giftFacadePlan=function(b,ring,height,ground,baseY){
 if(Number(b?.osm)!==137110020||!Number.isInteger(b.fl)||b.fl!==5||
    !Number.isFinite(height)||height<3||!Array.isArray(ring)||ring.length<3||
    ring.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(Math.abs(area)<.01)return [];
 const edges=ring.map((a,i)=>{const q=ring[(i+1)%ring.length];return {a,dx:q[0]-a[0],dz:q[1]-a[1],len:Math.hypot(q[0]-a[0],q[1]-a[1])}});
 const frontage=edges.reduce((best,e,i)=>e.len>edges[best].len?i:best,0);
 const out=[],story=height/5,sign=Math.sign(area);
 for(let i=0;i<edges.length;i++){
  const {a,dx,dz,len}=edges[i];if(!Number.isFinite(len)||len<.15)continue;
  const ux=dx/len,uz=dz/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role,part){
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role,part,edge:i});
  }
  const bays=Math.max(1,Math.min(18,Math.round(len/3.5))),bay=len/bays;
  const core=i===frontage&&len>=12?Math.floor(bays/2):-1;
  for(let j=0;j<5;j++){
   const y=j*story,Y=(j+1)*story;
   panel(0,len,y,Y,.04,j<2?"#a5a6a3":"#c4c6c5","wall","silver-cladding");
   if(len<1.7)continue;
   for(let k=0;k<bays;k++){
    const l=k*bay,r=(k+1)*bay,w=r-l;
    if(k===core){
     // Reference photos show a curved, vertically segmented glazed tower.
     // Eight connected chords approximate the curve within the existing
     // facade envelope; radius, width and upper silhouette are not surveyed.
     const facets=8,xAt=t=>l+w*(.07+.86*t),dAt=t=>.12+.14*Math.sin(Math.PI*t);
     function chord(x1,x2,d1,d2,y1,y2,colour,role,part){
      const before=out.length;
      panel(x1,x2,y1,y2,Math.max(d1,d2),colour,role,part);
      if(out.length!==before+1)return;
      const p=out[before],thickness=role==="glass"?.045:.025;
      p.vertices=[-thickness,0].flatMap(offset=>[[x1,y1,d1],[x2,y1,d2],[x2,y2,d2],[x1,y2,d1]].map(([x,h,d])=>[a[0]+ux*x+nx*(d+offset),h,a[1]+uz*x+nz*(d+offset)]));
     }
     for(let f=0;f<facets;f++){
      const t=f/facets,T=(f+1)/facets,left=xAt(t),right=xAt(T),d=dAt(t),D=dAt(T);
      chord(left,right,d,D,y+.04,Y-.04,f%2?"#527e89":"#396b77","glass","central-glazing");
      chord(left,right,d+.035,D+.035,Y-.10,Y-.04,"#b9c1c2","metal","transom");
     }
     for(let f=0;f<=facets;f++){
      const t=f/facets,x=xAt(t);
      panel(x-.025,x+.025,y+.04,Y-.04,dAt(t)+.025,"#b9c1c2","metal","mullion");
     }
     if(j===0){
      // Same DEM sampling convention as LG glazing; this is a visible
      // schematic portal, not a surveyed entrance or walkable opening.
      const left=l+w*.28,right=r-w*.28;
      let bottom=.04;
      if(typeof ground==="function"&&Number.isFinite(baseY)){
       let grade=-Infinity;
       const n=Math.max(1,Math.ceil((right-left)/.25));
       for(let t=0;t<=n;t++)for(const d of [.05,.32,.50]){
        const x=left+(right-left)*t/n;
        const g=ground(a[0]+ux*x+nx*d,a[1]+uz*x+nz*d)-baseY;
        if(!Number.isFinite(g)){grade=NaN;continue;}
        grade=Math.max(grade,g);
       }
       bottom=Math.max(bottom,grade+.12);
      }
      // Keep the original shell and footprint; do not flatten the hillside
      // or guess steps. A grade-aligned panel can cross a storey band.
      if(Number.isFinite(bottom)&&bottom+2.1<=height-.14){
       panel(left,right,bottom,bottom+2.1,.32,"#253e45","glass","schematic-entry");
       // The 2010 Commons facade photo shows a multi-panel dark glazed
       // entrance with visible vertical framing. This is a visual-only
       // approximation: count, dimensions and frontage are not surveyed.
       // https://commons.wikimedia.org/wiki/File:Graduate_Institute_of_Ferrous_Technology_at_POSTECH.jpg
       // Retain DEM threshold and shell; keep metal in front of the glass.
       const top=bottom+2.1,frameWidth=Math.min(.065,(right-left)/12);
       for(let n=0;n<=4;n++){
        const x=left+(right-left)*n/4;
        const A=Math.max(left,x-frameWidth/2),B=Math.min(right,x+frameWidth/2);
        panel(A,B,bottom,top,.36,"#b9c1c2","metal","entry-mullion");
       }
       panel(left,right,top-.065,top,.36,"#b9c1c2","metal","entry-header");
      }
     }
     continue;
    }
    const lo=y+story*.36,hi=Y-story*.14;
    panel(l+w*.12,r-w*.12,lo,hi,.12,"#39717b","glass","ribbon-glazing");
    panel(l+.035,l+.09,y,Y,.15,"#b9c1c2","metal","vertical-frame");
    panel(l+w*.48,l+w*.52,lo,hi,.16,"#b9c1c2","metal","mullion");
    // Independent horizontal louver strips; actual counts/pitches unknown.
    if(j>=2&&i===frontage){
     for(let n=0;n<3;n++){
      const ly=y+story*(.12+n*.065);
      panel(l+w*.10,r-w*.10,ly,ly+.055,.23,"#b9c1c2","metal","horizontal-louver");
     }
    }else panel(l+w*.10,r-w*.10,lo-.075,lo-.025,.18,"#b9c1c2","metal","sill");
   }
   panel(0,len,Y-.075,Y-.025,.20,"#b9c1c2","metal","floor-band");
  }
  // Explicit eight-corner solids use the same Blender export convention
  // as the student-union candidate. The far mesh uses the same front face.
  if(core>=0&&bays>=3){
   const mid=(core+.5)*bay,left=Math.max(.35,mid-1.45*bay),right=Math.min(len-.35,mid+1.45*bay);
   const high=height*.90,low=height*.39,section=Math.min(.46,story*.13);
   function frame(x,y,X,Y,part){
    const span=Math.hypot(X-x,Y-y);if(span<.1)return;
    const u=-(Y-y)*section/(2*span),v=(X-x)*section/(2*span);
    const corners=[[x+u,y+v],[X+u,Y+v],[X-u,Y-v],[x-u,y-v]];
    const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
    if(Math.min(...xs)<0||Math.max(...xs)>len||Math.min(...ys)<0||Math.max(...ys)>height)return;
    const depth=.38,back=.29,before=out.length;
    panel(Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),depth,"#c4c6c5","metal",part);
    if(out.length===before+1)out[before].vertices=[back,depth].flatMap(d=>corners.map(([s,h])=>[a[0]+ux*s+nx*d,h,a[1]+uz*s+nz*d]));
   }
   frame(sign>0?right:left,high,sign>0?left:right,low,"diagonal-frame");
   frame(left,high,right,high,"upper-frame");
  }
  panel(0,len,height-.14,height,.38,"#c4c6c5","ledge","roof-edge");
 }
 return out.length<=10000?out:[];
};

// NINT FAB I: public exterior only. Official overview documents six above-ground
// storeys; POSTECH photos show blue/teal ribbon glazing, pale cladding,
// horizontal silver rails and a narrow-window upper storey.
// https://nano.or.kr/new2025/page/intro/sub0102.php
// https://www.postech.ac.kr/kor/research-industry-academia/research_infrastructure.do
// https://brochure.postech.ac.kr/en/sub/campus.php
// Long-wall placement, bay widths and colours are schematic. Entrance direction,
// curved canopy, roof setback and unseen facades are not surveyed. No photo pixels.
PRPG.nintDetailVersion="nint-fab1-grade-contact-v3";
PRPG.nintFacadePlan=function(b,ring,height,ground,baseY){
 if(Number(b?.osm)!==639992759||!Number.isInteger(b.fl)||b.fl<2||b.fl>16||
    !Number.isFinite(height)||height<3||height>80||!Array.isArray(ring)||ring.length<3||
    !ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return [];
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(!Number.isFinite(area)||Math.abs(area)<.01)return [];
 const lengths=ring.map((a,i)=>Math.hypot(ring[(i+1)%ring.length][0]-a[0],ring[(i+1)%ring.length][1]-a[1]));
 const longest=Math.max(...lengths),sign=Math.sign(area),story=height/b.fl,out=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],len=lengths[i];if(len<.15)continue;
  const ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role,part,floor){
   x1=Math.max(0,x1);x2=Math.min(len,x2);y1=Math.max(0,y1);y2=Math.min(height,y2);
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[...a],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,role,part,edge:i,floor});
  }
  // Reuse LG Research's DEM grade sampling convention. Game grade is
  // not surveyed finished-floor or basement data. Keep the shell intact.
  const hasGrade=typeof ground==="function"&&Number.isFinite(baseY);
  function grade(l,r){
   if(!hasGrade)return -Infinity;
   l=Math.max(0,l);r=Math.min(len,r);
   const n=Math.max(1,Math.ceil((r-l)/.25));let max=-Infinity;
   for(let k=0;k<=n;k++)for(const d of [.05,.075,.115,.15,.19]){
    const x=l+(r-l)*k/n,g=ground(a[0]+ux*x+nx*d,a[1]+uz*x+nz*d)-baseY;
    if(!Number.isFinite(g))return Infinity;
    max=Math.max(max,g);
   }
   return max;
  }
  panel(0,len,0,height,.032,"#d9d9d3","wall","pale-cladding",-1);
  if(len>=2.4){
   const ribbon=len>=Math.max(8,longest*.42),inset=Math.min(.9,len*.16),left=inset,right=len-inset;
   const count=Math.max(1,Math.min(24,Math.round((right-left)/(ribbon?2.3:3.4)))),dx=(right-left)/count;
   for(let j=0;j<b.fl;j++){
    const topStorey=j===b.fl-1,lo=j*story,hi=(j+1)*story;
    const bottom=lo+story*(topStorey?.20:.18),top=hi-story*(topStorey?.17:.23);
    const interrupted=ribbon&&!topStorey&&grade(left,right)+.25>bottom;
    for(let k=0;k<count;k++){
     const x=left+k*dx,m=x+dx/2,half=dx*(ribbon&&!topStorey?.47:.25);
     const sill=Math.max(bottom,grade(m-half-.035,m+half+.035)+.25);
     // Preserve the original head and width; omit wholly buried or tiny panes.
     if(top-sill<.35)continue;
     panel(m-half-.035,m+half+.035,sill-.035,top+.035,.075,"#7f979d","metal","window-frame",j);
     panel(m-half,m+half,sill,top,.115,topStorey?"#31545f":"#397f95","glass",ribbon&&!topStorey?"ribbon-glass":"punched-glass",j);
     if(ribbon&&!topStorey&&dx>1)panel(m-.024,m+.024,sill,top,.15,"#b6c2c3","metal","mullion",j);
     // Keep paired rails across visible bays where grade interrupts a ribbon.
     if(interrupted){
      const l=m-half,r=m+half;
      panel(l,r,top+.025,top+.115,.19,"#b6c2c3","metal","horizontal-rail",j);
      panel(l,r,sill-.115,sill-.025,.19,"#b6c2c3","metal","lower-horizontal-rail",j);
     }
    }
    if(ribbon&&!topStorey&&!interrupted){
     // Paired silver bands visible in official exterior photographs; offsets are schematic.
     panel(left,right,top+.025,top+.115,.19,"#b6c2c3","metal","horizontal-rail",j);
     panel(left,right,bottom-.115,bottom-.025,.19,"#b6c2c3","metal","lower-horizontal-rail",j);
    }
   }
  }
  // Public exterior reference shows an expressed pale roof fascia and projecting cap.
  // Preserve the OSM roof height and footprint; projection and fascia thickness are estimates.
  const fascia=Math.min(.34,story*.12),cap=Math.min(.12,fascia*.5);
  panel(0,len,height-fascia,height-cap,.21,"#c8cbca","ledge","roof-fascia",b.fl-1);
  panel(0,len,height-cap,height,.34,"#c8cbca","ledge","roof-edge",b.fl-1);
 }
 return out.length<=10000?out:[];
};
PRPG.residenceFacadePlan=function(b,ring,height,frontage,libraryCenter,ground,baseY){
 if(Number(b.osm)===639992759)return PRPG.nintFacadePlan(b,ring,height,ground,baseY);
 if(Number(b.osm)===137110020)return PRPG.giftFacadePlan(b,ring,height,ground,baseY);
 if(Number(b.osm)===136961695)return PRPG.lgResearchFacadePlan(b,ring,height,ground,baseY);
 if(Number(b.osm)===136186601)return PRPG.boicFacadePlan(b,ring,height,frontage,ground,baseY);
 if(Number(b.osm)===136961597)return PRPG.piaiFacadePlan(b,ring,height,ground,baseY);
 if(Number(b.osm)===136189135)return PRPG.engineering1FacadePlan(b,ring,height,ground,baseY);
 if(Number(b.osm)===136179047)return PRPG.posplexFacadePlan(b,ring,height,frontage);
 if(Number(b.osm)===136961863)return PRPG.gymFacadePlan(b,ring,height,ground,baseY);
 if(Number(b.osm)===397201294)return PRPG.c5FacadePlan(ring,height,Number(b.fl),libraryCenter,ground,baseY);
 if(Number(b.osm)===136182168)return PRPG.libraryFacadePlan(ring,height);
 const id=Number(b.osm),rc=id===136242911,community=id===136187755,memorial=id===136188889;
 if(!rc&&!community&&!memorial&&id!==136240952)return [];
 if(!Number.isFinite(height)||height<3||!Array.isArray(ring)||ring.length<3)return [];
 const floors=Math.max(1,Math.min(16,Math.round(Number(b.fl)|| (rc?13:4))));
 const story=height/floors,area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 if(Math.abs(area)<.01)return [];
 const sign=Math.sign(area),out=[];
 // Use the same DEM-derived schematic edge in both runtime and offline Blender export.
 const front=community?(frontage??PRPG.communityFrontage(ring,height,floors))?.edge:memorial?(frontage?.edge??PRPG.memorialFrontEdge(ring)):-1;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],z=ring[(i+1)%ring.length],dx=z[0]-a[0],dz=z[1]-a[1],len=Math.hypot(dx,dz);
  if(!Number.isFinite(len)||len<.15)continue;
  const ux=dx/len,uz=dz/len,nx=sign*uz,nz=-sign*ux;
  function panel(x1,x2,y1,y2,depth,colour,role){
   if(x2-x1<.025||y2-y1<.025)return;
   out.push({a:[a[0],a[1]],ux,uz,nx,nz,x1,x2,y1,y2,depth,colour,...(role?{role}:{})});
  }
  if(memorial){
   // Independently model the visible stone courses and glazed entrance.
   // The shared OSM shell and height stay unchanged. Glazed projections are
   // shallow approximations; actual setbacks, tower and stair geometry remain open.
   const stone=["#d4c8ba","#ded2c4","#cfc2b5"],frame="#71464e",glass="#41616b";
   const frontFace=i===front&&len>=8;
   for(let j=0;j<floors;j++){
    const y=j*story,Y=(j+1)*story;
    panel(0,len,y,Y,.032,"#b6a99b");
    const blocks=Math.max(1,Math.ceil(len/2.1)),w=len/blocks;
    for(let course=0;course<3;course++)for(let k=0;k<blocks;k++){
     panel(k*w+.018,(k+1)*w-.018,y+course*story/3+.018,y+(course+1)*story/3-.018,.052,stone[(k+course+j)%3]);
    }
    if(len<1.7)continue;
    const portalWidth=len*(j===0?.44:j===1?.36:j===2?.27:.20);
    const left=(len-portalWidth)/2,right=(len+portalWidth)/2;
    if(frontFace&&j<floors-1){
     const bottom=j===0?PRPG.memorialPortalBottom(story,frontage?.thresholdDelta):y+story*.07,top=Y-story*.07,depth=[.42,.35,.26,.17][Math.min(j,3)];
     panel(left,right,bottom,top,depth-.05,frame,"metal");
     panel(left+.12,right-.12,bottom+.12,top-.12,depth,glass,"glass");
     for(let k=1;k<5;k++){const x=left+(right-left)*k/5;panel(x-.035,x+.035,bottom,top,depth+.035,frame,"metal")}
     panel(left,right,bottom+(top-bottom)*.56,bottom+(top-bottom)*.56+.075,depth+.035,frame,"metal");
     panel(left,right,top-.08,top+.10,depth+.045,frame,"metal");
     // Times photo 21566: dark central doors beneath a substantial burgundy
     // lintel, flanked by the lower glazed wings. Widths and sill are estimates.
     if(j===0){
      const mid=(left+right)/2,half=Math.min((right-left)*.25,3.6);
      const sill=bottom+.04,head=Math.min(top-.35,bottom+2.45);
      panel(mid-half-.13,mid+half+.13,sill,head+.24,.468,frame,"metal");
      const leaf=2*half/3;
      for(let n=0;n<3;n++){
       const a=mid-half+n*leaf,b=a+leaf;
       panel(a+.055,b-.055,sill+.06,head-.035,.484,"#202c30","glass");
       panel(a+.055,b-.055,sill+.06,sill+.17,.493,"#4b5052","metal");
      }
      panel(mid-half-.13,mid+half+.13,head+.02,head+.28,.495,frame,"metal");
     }
    }
    const bays=Math.max(1,Math.round(len/5.2)),bay=len/bays;
    for(let k=0;k<bays;k++){
     const x=(k+.5)*bay,half=bay*(frontFace&&j===floors-1?.17:.38);
     if(frontFace&&j<floors-1&&x+half>left-.25&&x-half<right+.25)continue;
     const bottom=y+story*.29,top=Y-story*.24;
     panel(x-half-.06,x+half+.06,bottom-.06,top+.06,.09,"#4b5052","metal");
     panel(x-half,x+half,bottom,top,.12,glass,"glass");
     for(let n=1;n<3;n++){const q=x-half+2*half*n/3;panel(q-.025,q+.025,bottom,top,.15,"#535c60","metal")}
     panel(x-half,x+half,bottom-.065,bottom-.02,.18,"#c2b7a9","ledge");
    }
   }
   continue;
  }
  if(community){
   // POSTECH Times 2022-03-27: red brick, charcoal entrance surround,
   // horizontal dark-framed glazing. Upper/other faces and dimensions estimated.
   for(let j=0;j<floors;j++){
    const y=j*story,Y=(j+1)*story;
    panel(0,len,y,Y,.032,"#a96550");
    if(len<1.7)continue;
    const bays=Math.max(1,Math.round(len/3.1)),bay=len/bays;
    if(j<2&&i===front){
     const left=len*.12,right=len*.88;
     const portal=j===0?PRPG.communityPortalBounds(story,frontage?.thresholdDelta):null;
     const bottom=portal?portal.bottom:y+story*.24,top=portal?portal.top:Y-story*.22;
     // Opaque base instead of burying the dark glazed surround in the DEM.
     if(portal&&bottom>story*.03+.025)panel(left-.12,right+.12,0,bottom,.065,"#bfc4bc");
     panel(left-.12,right+.12,bottom,top,.075,"#353a3e");
     panel(left,right,bottom+.10,top-.10,.093,"#41616b");
     const n=Math.max(2,Math.round((right-left)/1.7));
     for(let k=1;k<n;k++){const x=left+(right-left)*k/n;panel(x-.035,x+.035,bottom+.10,top-.10,.12,"#353a3e")}
     panel(left-.20,right+.20,top,Math.min(Y,top+story*.13),.38,"#353a3e");
     if(j===0)panel(left-.20,left+.05,bottom,top,.18,"#353a3e");
    }else{
     for(let k=0;k<bays;k++){
      const x=(k+.5)*bay,w=bay*(j<2?.78:.58),bottom=y+story*.28,top=Y-story*.25;
      panel(x-w/2-.07,x+w/2+.07,bottom-.06,top+.06,.075,"#353a3e");
      panel(x-w/2,x+w/2,bottom,top,.093,"#41616b");
      panel(x-.025,x+.025,bottom,top,.12,"#353a3e");
      panel(x-w/2-.09,x+w/2+.09,bottom-.08,bottom-.02,.145,"#bfc4bc");
     }
    }
   }
   continue;
  }
  const bays=Math.max(1,Math.min(30,Math.round(len/(rc?3.15:3.4)))),bay=len/bays;
  // One continuous narrow vertical glazed column on sufficiently long wings.
  const tower=rc&&len>=12?bays-1:(!rc&&len>=12?Math.floor(bays/2):-1);
  for(let j=0;j<floors;j++){
   const y=j*story,Y=(j+1)*story;
   const base=rc?(j<2?"#925346":j===floors-1?"#d3a24f":"#e2dfd2"):"#a2513d";
   panel(0,len,y,Y,.032,base);
   if(rc&&j===floors-1)panel(0,len,Y-story*.23,Y,.055,"#544f4c");
   if(len<1.7)continue;
   for(let k=0;k<bays;k++){
    const left=k*bay,right=(k+1)*bay;
    const wide=k===tower;
    const w=bay*(wide?.88:rc?.56:.72),cx=(left+right)/2;
    const bottom=y+story*(wide?.04:.31),top=Y-story*(wide?.04:.24);
    if(rc&&k===0&&bays>=4)panel(left+.025,right-.025,y,Y,.044,"#d0a04f");
    panel(cx-w/2-.07,cx+w/2+.07,bottom-.065,top+.065,.075,"#b5bdb7");
    panel(cx-w/2,cx+w/2,bottom,top,.093,wide?"#4c777a":"#41616b");
    // Mullions, reflected panes, and sill are actual separate geometry.
    panel(cx-.028,cx+.028,bottom,top,.12,"#c4c9c0");
    if(wide)panel(cx-w/2,cx+w/2,bottom+(top-bottom)*.50,bottom+(top-bottom)*.50+.05,.12,"#c4c9c0");
    panel(cx-w/2-.1,cx+w/2+.1,bottom-.08,bottom-.018,.145,rc?"#bfc4bc":"#dcd6c8");
    if(!rc&&wide)panel(left,right,Y-.17,Y,.065,"#e2dfd4");
   }
  }
 }
 return out.length<=10000?out:[];
};
// Official brochure map_107.jpg: open burgundy radial clock faces in a pale
// square frame. Roof location, scale, unseen faces and hand pose are schematic.
PRPG.memorialClockPlan=function(ring,height){
 if(!Array.isArray(ring)||ring.length<3||!Number.isFinite(height)||height<3||
    ring.some(p=>!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return [];
 const half=1.6,clearance=Math.SQRT2*half+.35;
 const edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return {a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1])}}).filter(e=>e.len>.01);
 const area=edges.reduce((s,e)=>s+e.a[0]*e.b[1]-e.b[0]*e.a[1],0);
 if(Math.abs(area)<.01||!edges.length)return [];
 const edge=edges.reduce((a,b)=>b.len>a.len?b:a);
 const ux=(edge.b[0]-edge.a[0])/edge.len,uz=(edge.b[1]-edge.a[1])/edge.len,nx=-uz,nz=ux;
 function fits(x,z){
  let inside=false;
  for(const {a,b,len} of edges){
   const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(len*len)));
   if(Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<clearance)return false;
   if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 }
 const target=[(edge.a[0]+edge.b[0])/2+Math.sign(area)*nx*(clearance+.6),(edge.a[1]+edge.b[1])/2+Math.sign(area)*nz*(clearance+.6)];
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
 const candidates=[target];for(let i=1;i<12;i++)for(let j=1;j<12;j++)candidates.push([loX+(hiX-loX)*i/12,loZ+(hiZ-loZ)*j/12]);
 const center=candidates.filter(p=>fits(...p)).sort((a,b)=>Math.hypot(a[0]-target[0],a[1]-target[1])-Math.hypot(b[0]-target[0],b[1]-target[1]))[0];
 if(!center)return [];
 const point=(x,y,z)=>[center[0]+ux*x+nx*z,height+y,center[1]+uz*x+nz*z];
 const out=[],stone="#c9bfb0",red="#743746",gold="#b59b64";
 const beam=(a,b,w,colour)=>out.push({a:point(...a),b:point(...b),width:w,colour});
 const bottom=1.15,top=4.35,cy=(bottom+top)/2;
 for(const x of [-half,half])for(const z of [-half,half])beam([x,0,z],[x,top,z],.19,stone);
 for(const y of [bottom,top])for(const s of [-half,half]){
  beam([-half,y,s],[half,y,s],.19,stone);beam([s,y,-half],[s,y,half],.19,stone);
 }
 for(let face=0;face<4;face++){
  const q=(u,y)=>face===0?[u,y,half-.04]:face===1?[half-.04,y,-u]:face===2?[-u,y,-half+.04]:[-half+.04,y,u];
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6,dx=Math.sin(angle),dy=Math.cos(angle);
   const d=(half-.20)/Math.max(Math.abs(dx),Math.abs(dy));
   beam(q(0,cy),q(dx*d,cy+dy*d),.075,red);
  }
  beam(q(0,cy),q(-.56,cy+.55),.11,gold);beam(q(0,cy),q(.85,cy+.42),.085,gold);
 }
 return out;
};
function addMemorialClock(T,detail,beams,cache){
 if(!beams.length)return;
 const group=new T.Group();group.name="mueunjae-open-clock-tower";
 const byColor=new Map();
 for(const b of beams){if(!byColor.has(b.colour))byColor.set(b.colour,[]);byColor.get(b.colour).push(b)}
 const axis=new T.Vector3(0,1,0),obj=new T.Object3D();
 for(const [colour,items] of byColor){
  const key="memorial-clock:"+colour;
  if(!cache.has(key))cache.set(key,new T.MeshStandardMaterial({color:colour,roughness:.7}));
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),cache.get(key),items.length);
  items.forEach((b,i)=>{
   const a=new T.Vector3(...b.a),z=new T.Vector3(...b.b),d=z.clone().sub(a);
   obj.position.copy(a).add(z).multiplyScalar(.5);obj.scale.set(b.width,d.length(),b.width);
   obj.quaternion.setFromUnitVectors(axis,d.normalize());obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
  });mesh.instanceMatrix.needsUpdate=true;group.add(mesh);
 }
 group.userData={schematicDimensions:true,source:"https://postech-brochure.com/img/map_107.jpg",beamCount:beams.length};
 detail.add(group);
}
PRPG.residenceFacadeName=id=>Number(id)===639992759?"nint-fab1-reference-facade":Number(id)===137110020?"gift-reference-facade":Number(id)===136961695?"lg-research-reference-facade":Number(id)===136186601?"boic-reference-facade":Number(id)===136961597?"piai-reference-facade":Number(id)===136189135?"engineering1-reference-facade":Number(id)===942763731?"changeup-reference-facade":Number(id)===136179047?"posplex-reference-facade":Number(id)===136961863?"gym-reference-facade":Number(id)===397201294?"c5-reference-facade":Number(id)===136182168?"library-reference-facade":Number(id)===136242911?"rc21-reference-facade":Number(id)===136240952?"sangnam20-reference-facade":Number(id)===136187755?"community14-reference-facade":Number(id)===136188889?"mueunjae-reference-facade":null;
PRPG.residenceFacadeReference=id=>Number(id)===639992759?{url:"https://www.postech.ac.kr/kor/research-industry-academia/research_infrastructure.do",page:null}:Number(id)===137110020?{url:"https://gift.postech.ac.kr/",page:null}:Number(id)===136961695?{url:"https://masilwide.smilecast.co.kr/Image/backissues/V34-362.compressed.pdf#page=37",page:37}:Number(id)===136186601?{url:"https://brochure.postech.ac.kr/sub/theFirst.php",page:null}:Number(id)===136961597?{url:"https://www.aitimes.com/news/articleView.html?idxno=138045",page:null}:Number(id)===136189135?{url:"https://postech.ac.kr/kor/newscenter/notice.do?articleNo=15699&attachNo=8823&mode=download#page=177",page:177}:Number(id)===942763731?{url:"https://postech-brochure.com/img/map_112.jpg",page:null}:Number(id)===136179047?{url:"https://www.postech.ac.kr/kor/college-life/popsplex.do",page:null}:Number(id)===136961863?{url:"https://adm-iu.postech.ac.kr/user/comm/menu/9a5a815c64cbd043ee4096a973bf82c5/content/index.do",page:null}:Number(id)===397201294?{url:"https://ifdesign.com/en/winner-ranking/project/postech-c5/171771",page:null}:Number(id)===136182168?{url:"https://www.postech.ac.kr/kor/college-life/digital_library.do",page:null}:Number(id)===136187755?{url:"https://times.postech.ac.kr/news/articleView.html?idxno=21977",page:null}:Number(id)===136188889?{url:"https://postech-brochure.com/img/map_107.jpg",page:null}:{url:RC_GUIDE,page:2};
function addResidenceFacade(T,mesh,b,ring,height,cache,ground,floor,libraryCenter){
 const frontage=Number(b.osm)===136187755?PRPG.communityFrontage(ring,height,b.fl,ground,floor):Number(b.osm)===136188889?PRPG.memorialFrontage(ring,ground,floor):Number(b.osm)===136179047?PRPG.posplexFrontage(ring,height,ground,floor):Number(b.osm)===136186601?PRPG.boicPortalPlan(b,ring,height,ground,floor):null;
 const plan=PRPG.residenceFacadePlan(b,ring,height,frontage,libraryCenter,ground,floor);if(!plan.length)return;
 // Keep the original indexed quad mesh, but match the Blender PBR roles for
 // Engineering 1. Four contiguous groups bound the far LOD to four draws;
 // vertex colours retain the exact same sRGB-to-linear Three.js conversion.
 const engineering=[136189135,136961597,136186601,136961695,137110020,639992759].includes(Number(b.osm));
 const specs={wall:[.84,0],glass:[.23,.18],metal:[.38,.42],ledge:[.72,.02]};
 const roles=engineering?Object.keys(specs):["default"];
 const out=BuildingGeometry.acc(true),colors=new Map(),groups=[],materials=[];
 for(const role of roles){
  const start=out.indices.length;
  for(const p of plan){
   if(engineering&&p.role!==role)continue;
   if(!colors.has(p.colour))colors.set(p.colour,new T.Color(p.colour));
   const c=colors.get(p.colour);
   const v=(x,y)=>[p.a[0]+p.ux*x+p.nx*p.depth,y,p.a[1]+p.uz*x+p.nz*p.depth,p.nx,0,p.nz,0,0,c.r,c.g,c.b];
   if(Number(b.osm)===137110020&&p.vertices){
    // A curved glazing chord has a different normal from the flat wall.
    // Use its actual tangent and preserve outward orientation on either winding.
    const face=p.vertices.slice(4),dx=face[1][0]-face[0][0],dz=face[1][2]-face[0][2];
    const length=Math.hypot(dx,dz);
    let nx=p.nx,nz=p.nz;
    if(length>1e-8){
     const sign=dz*nx-dx*nz>=0?1:-1;
     nx=sign*dz/length;nz=-sign*dx/length;
    }
    const q=face.map(([x,y,z])=>[x,y,z,nx,0,nz,0,0,c.r,c.g,c.b]);
    BuildingGeometry.quad(out,...q);
   }else BuildingGeometry.quad(out,v(p.x1,p.y1),v(p.x2,p.y1),v(p.x2,p.y2),v(p.x1,p.y2));
  }
  const count=out.indices.length-start;if(!count)continue;
  const key=engineering?"engineering1-pbr-"+role:"residence-photo-reference-material";
  const [roughness,metalness]=engineering?specs[role]:[.75,0];
  if(!cache.has(key))cache.set(key,new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}));
  groups.push({start,count,materialIndex:materials.length});
  materials.push(cache.get(key));
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(out.p,3));geo.setAttribute("normal",new T.Float32BufferAttribute(out.n,3));
 geo.setAttribute("color",new T.Float32BufferAttribute(out.c,3));geo.setIndex(out.indices);geo.computeBoundingSphere();
 if(engineering)for(const g of groups)geo.addGroup(g.start,g.count,g.materialIndex);
 const detail=new T.Mesh(geo,engineering?materials:materials[0]);detail.name=PRPG.residenceFacadeName(b.osm);
 detail.userData={source:PRPG.residenceFacadeReference(b.osm).url,page:PRPG.residenceFacadeReference(b.osm).page,schematicDimensions:true,panelCount:plan.length};
 if(Number(b.osm)===639992759)detail.userData.planVersion=PRPG.nintDetailVersion;
 if(Number(b.osm)===137110020)detail.userData.planVersion=PRPG.giftDetailVersion;
 if(Number(b.osm)===397201294)detail.userData.planVersion=PRPG.c5DetailVersion;
 if(Number(b.osm)===136961863)detail.userData.planVersion=PRPG.gymDetailVersion;
 if(Number(b.osm)===136189135)detail.userData.planVersion=PRPG.engineering1DetailVersion;
 if(Number(b.osm)===136961597)detail.userData.planVersion=PRPG.piaiDetailVersion;
 if(Number(b.osm)===136961695)detail.userData.planVersion=PRPG.lgResearchDetailVersion;
 if(Number(b.osm)===136186601)detail.userData.planVersion=PRPG.boicDetailVersion;
 if(frontage){
  detail.userData.frontage=frontage.edge;
  const story=height/Math.max(1,Math.min(16,Math.round(Number(b.fl)||4)));
  detail.userData.portalBottom=[136179047,136186601].includes(Number(b.osm))?frontage.portalBottom:Number(b.osm)===136188889?PRPG.memorialPortalBottom(story,frontage.thresholdDelta):PRPG.communityPortalBounds(story,frontage.thresholdDelta).bottom;
 }
 if(Number(b.osm)===136188889){
  const beams=PRPG.memorialClockPlan(ring,height);detail.userData.towerBeams=beams.length;addMemorialClock(T,detail,beams,cache);
 }
 mesh.add(detail);
}

// Optional Blender-authored high-detail facade overlays. OSM shell and collisions
// stay intact; the reference-informed procedural facade is the distant fallback.
// Content-addressed URLs prevent a newly published manifest from selecting a cached older GLB.
PRPG.blenderResidenceAssetURL=function(row){
 if(!Number.isInteger(row?.osm)||row.osm<=0||row.file!==row.osm+".glb"||typeof row.sha256!=="string"||!/^[a-f0-9]{64}$/.test(row.sha256))return null;
 return "models/blender-buildings/"+row.file+"?v="+row.sha256;
};
PRPG.initBlenderResidences=async function(w){
 const T=THREE,manifest=await fetch("models/blender-buildings/manifest.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Blender manifest "+r.status);return r.json()});
 const result=[];w.blenderResidences=result;
 if(manifest?.schema!==1||!Array.isArray(manifest.models)||!manifest.models.length)return result;
 // A missing optional asset must not strand previously loaded residences or
 // disable the other building's near LOD. Keep its procedural facade visible.
 const seen=new Set();let loader;
 // Install the existing LOD updater as soon as the first verified asset arrives.
 // Sequential downloads must not prevent an already-ready nearby facade from appearing.
 const old=w.updateLandmarks;
 const updateBlenderLandmarks=dt=>{old?.(dt);const p=w.avatar.position;
  for(const o of result){
   if(o.graduate){
    // Same footprint distance and hysteresis as the existing veranda sills.
    // The original landmark update owns fallback visibility; suppress sills
    // only while the verified GLB is visible. Never hide the textured shell.
    PRPG.updateGraduateVerandaLOD([o],p,w.options?.quality);
    if(o.near)o.fallback.visible=false;
    continue;
   }
   const d=Math.hypot(p.x-o.c[0],p.z-o.c[1]),limit=w.options?.quality==="low"?60:115;
   o.near=d<(o.near?limit+12:limit);o.detail.visible=o.near;o.fallback.visible=!o.near}
 };

 // Load nearby assets first using trusted OSM centres, not manifest positions.
 // Retain sequential loading and stable tie order to bound peak memory on mobile.
 const pending=manifest.models.slice(),p0=w.avatar?.position;
 if(Number.isFinite(p0?.x)&&Number.isFinite(p0?.z)){
  const distances=new Map(w.D.b.map(b=>[b.osm,Math.hypot(p0.x-b.c[0],p0.z-b.c[1])]));
  const distance=row=>{const d=distances.get(row?.osm);return Number.isFinite(d)?d:Infinity};
  pending.sort((a,b)=>{const da=distance(a),db=distance(b);return da===db?0:da<db?-1:1});
 }
 for(const row of pending){
  const id=row?.osm,assetURL=PRPG.blenderResidenceAssetURL(row);
  // Three individually reviewed schematic candidates; staged and unknown scopes never load.
  const graduate=(id===136243065&&row.scope==="graduate-runtime-pilot")||
   ([136243064,136243081,136243098].includes(id)&&row.scope==="graduate-runtime-extension");
  if(!assetURL||!Number.isInteger(id)||(!graduate&&!PRPG.residenceFacadeName(id))||row.file!==id+".glb"||seen.has(id))continue;
  if(row.status!=="reference-informed-schematic"||!Number.isInteger(row.triangles)||row.triangles<=0||row.triangles>300000||!Number.isInteger(row.bytes)||row.bytes<=20||row.bytes>=12000000)continue;
  const b=w.D.b.find(b=>b.osm===id);
  if(!b||JSON.stringify(b.p)!==JSON.stringify(row.ring)||JSON.stringify(b.c)!==JSON.stringify(row.center)||Math.max(2,Math.min(80,Number(b.h)||8))!==row.height)continue;
  let shell;w.scene.traverse(o=>{if(o.userData?.osmWayId===id)shell=o});
  const fallback=shell?.getObjectByName(graduate?"graduate-apartment-schematic-veranda-sills":PRPG.residenceFacadeName(id));
  if(graduate&&(!PRPG.graduateApartmentReference(b)||!shell?.userData?.graduateApartmentReference?.estimated||
   row.planVersion!=="graduate-veranda-grade-candidate-v4"||row.reference!==PRPG.graduateApartmentReference(b).source||
   !Number.isFinite(row.gradeBaseY)||Math.abs(shell.position.y-row.gradeBaseY)>1e-6||
   row.floors!==PRPG.facadeProfile(b).floors||row.triangles>55000||row.bytes>3500000||
   !Number.isInteger(row.panels)||row.panels<=0||row.panels>6000))continue;
  // A cached GLB can retain the same footprint and height while the floor
  // count or facade plan changes. Do not hide the current procedural facade.
  if(!fallback||(!graduate&&(!Number.isInteger(row.floors)||row.floors!==(id===136182168?6:b.fl)||!Number.isInteger(row.panels)||row.panels<=0||row.panels!==fallback.userData?.panelCount)))continue;
  if((id===397201294||id===136961863||id===942763731||id===136189135||id===136961597||id===136186601||id===136961695||id===137110020||id===639992759)&&(!row.planVersion||row.planVersion!==fallback.userData.planVersion))continue;
  if((id===136187755||id===136188889||id===136179047||id===136186601)&&(row.frontage!==fallback.userData?.frontage||
   !Number.isFinite(row.portalBottom)||Math.abs(row.portalBottom-fallback.userData.portalBottom)>1e-7))continue;
  if(id===136188889&&(!Number.isInteger(row.towerBeams)||row.towerBeams!==fallback.userData.towerBeams))continue;
  seen.add(id);
  try{
   loader ||= new T.GLTFLoader();
   const asset=await loader.loadAsync(assetURL);
   const detail=asset?.scene;
   if(!detail?.isObject3D)throw Error("Invalid GLTF scene");
   // GLTFLoader can resolve an empty scene or a stale/wrong mesh successfully.
   // Only replace the reference facade when the actual mesh budget agrees.
   let triangles=0,meshes=0;
   detail.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,pos=g?.getAttribute("position"),normal=g?.getAttribute("normal");
    const count=g?.index?.count??pos?.count;
    if(!pos||!normal||pos.count!==normal.count||!Number.isInteger(count)||count<=0||count%3!==0)throw Error("Invalid Blender mesh");
    triangles+=count/3;meshes++;
   });
   if(!meshes||triangles!==row.triangles||(graduate&&meshes!==4))throw Error("Blender mesh budget mismatch");
   detail.name="blender-residence-"+id;detail.position.set(b.c[0],0,b.c[1]);detail.visible=false;
   detail.userData={source:row.reference,schematicDimensions:true,triangles:row.triangles};shell.add(detail);
   const entry={id,detail,fallback,c:b.c,near:false};
   if(graduate)Object.assign(entry,{graduate:true,x0:Math.min(...b.p.map(p=>p[0])),x1:Math.max(...b.p.map(p=>p[0])),z0:Math.min(...b.p.map(p=>p[1])),z1:Math.max(...b.p.map(p=>p[1]))});
   result.push(entry);
   if(result.length===1)w.updateLandmarks=updateBlenderLandmarks;
  }catch(e){console.warn("Optional Blender residence unavailable",id);}
 }
 return result;
};

PRPG.buildRealWorld=function(D,canvas){
 if(!PRPG.validRealMap(D))throw Error("실제 지도 데이터 검증 실패");
 const T=THREE,scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,antialias:true}),camera=new T.PerspectiveCamera(55,1,.1,1800),ground=PRPG.heightSampler(D),solids=[],bounds=D.bounds;
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));scene.background=new T.Color(0xb7cad1);scene.fog=new T.Fog(0xb7cad1,400,8500);
 const hemi=new T.HemisphereLight(0xffebd2,0x536b58,2),sun=new T.DirectionalLight(0xffc28a,2);sun.position.set(-50,80,30);scene.add(hemi,sun);
 const [x0,z0,x1,z1]=bounds,n=D.hm.n,terrain=new T.PlaneGeometry(x1-x0,z1-z0,n-1,n-1);terrain.rotateX(-Math.PI/2);terrain.translate((x0+x1)/2,0,(z0+z1)/2);const pos=terrain.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,ground(pos.getX(i),pos.getZ(i)));terrain.computeVertexNormals();PRPG.worldUV(T,terrain,2.51);const grass=new T.MeshStandardMaterial({color:0xe2ead3,map:PRPG.groundTexture(T,'grass')});
 const pond=(D.a||[]).find(a=>a.p?.length>=3 && (a.n||'').replace(/\s/g,'')==='지곡연못');
 if(pond)cutPondFromTerrain(T,grass,pond.p);
 scene.add(new T.Mesh(terrain,grass));
 // The open slope between the engineering walk and Jigok is a mapped lawn.
 const hill=(D.a||[]).find(area=>area.t==='grass'&&area.p?.some(([x,z])=>Math.hypot(x+107.6,z-5.8)<1.5));
 if(hill){
  const lawn=new T.MeshStandardMaterial({color:0xe1ecc5,map:grass.map,roughness:1,side:T.DoubleSide});
  PRPG.addLandmarkSurface(T,scene,D,ground,hill.p,'storm-hill-lawn',lawn,.015);
 }
 // Spawn only on motor-accessible road classes; do not allocate a second, unused road mesh.
 const roadPoints=[];
 for(const road of D.r){if(road.tu||!PRPG.isMotorRoad(road.t))continue;const path=road.displayPath||road.p;if(!Array.isArray(path))continue;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)continue;const steps=Math.ceil(len/4);for(let j=0;j<steps;j++)roadPoints.push([a[0]+dx*(j+.5)/steps,a[1]+dz*(j+.5)/steps]);}}
 const asphaltVertices=[],footwayVertices=[];
 for(const road of D.r){
  if(road.tu||road.t==='waterway'||(road.t==='steps'&&road.n==='78계단')||!road.p?.length)continue;
  const vertices=PRPG.isWalkingRoad(road.t)?footwayVertices:asphaltVertices;
  for(const value of PRPG.drapedRoadRibbon(road.displayPath||road.p,PRPG.roadWidth(road.t),D,ground,PRPG.isWalkingRoad(road.t) ? .10 : .16))vertices.push(value);
 }
 const pavers=PRPG.paverTexture(T);
 const aggregate = new T.TextureLoader().load("content/ground/gwanak-asphalt-normal.jpg");
 aggregate.wrapS = aggregate.wrapT = T.RepeatWrapping;
 for(const [vertices,material] of [
  [asphaltVertices,{color:0xc5c5c5,map:PRPG.groundTexture(T,'gwanak-asphalt'),normalMap:aggregate,normalScale:new T.Vector2(.30,.30)}],
  [footwayVertices,{color:0xd2cbc1,map:pavers}]
 ]){
  if(!vertices.length)continue;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  if(material.map)PRPG.worldUV(T,geometry,2.5);
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({...material,side:T.DoubleSide}));
  mesh.name=material.map===pavers?'campus-footways':'campus-asphalt';
  mesh.userData.triangles=geometry.attributes.position.count/3;
  scene.add(mesh);
 }
 // A weathered paved edge makes the Jigok loop read as a built road.
 const loopEdges=[];
 for(const road of D.r){
  if(road.tu||!PRPG.isMotorRoad(road.t)||!road.p?.every(([x,z])=>Math.hypot(x+49,z+43)<200))continue;
  const path=road.displayPath||road.p;
  loopEdges.push(...PRPG.drapedRoadRibbon(path,PRPG.roadWidth(road.t)+.55,D,ground,.117));
 }
 if(loopEdges.length){
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(loopEdges,3));
  geometry.computeVertexNormals();PRPG.worldUV(T,geometry,2.51);
  const edge=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xa6a09a,map:pavers,roughness:.98,side:T.DoubleSide}));
  edge.name='jigok-road-edges';scene.add(edge);
 }
 const parking=PRPG.parkingLots(D,ground);
 const parkingAsphalt=new T.MeshStandardMaterial({color:0x96928d,map:PRPG.groundTexture(T,'gwanak-asphalt'),roughness:.96,side:T.DoubleSide});
 const parkingPaint=new T.MeshStandardMaterial({color:0xd6d2c7,roughness:.97,side:T.DoubleSide});
 for(const lot of parking){
  PRPG.addLandmarkSurface(T,scene,D,ground,lot.ring,'campus-parking',parkingAsphalt,.095);
  PRPG.addLandmarkSurfaces(T,scene,D,ground,lot.lines,'campus-parking-markings',parkingPaint,.114);
 }
 PRPG.addSportsFields?.(T,scene,D,ground);
 PRPG.addStreetFeatures?.(T,scene,D,ground);
 PRPG.addLanduseSurfaces?.(T,scene,D,ground);
 const facadeCache=new Map(),mats=new Map();function mat(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color}));return mats.get(color);}
 // The official tour documents a sixth-floor roof terrace. Its exact shape
 // and location are unknown; keep the existing schematic model inside the OSM roof.
 function addLibraryTerrace(shell,ring,center,roofHeight){
  const plan=PRPG.libraryTerracePlan(ring,center);if(!plan)return;
  const {width:w,depth:d}=plan;
  const terrace=new T.Group();terrace.name="library-roof-terrace";terrace.position.set(plan.center[0],roofHeight,plan.center[1]);
  terrace.userData=plan;
  function slab(width,height,depth,x,y,z,color){const part=new T.Mesh(new T.BoxGeometry(width,height,depth),mat(color));part.position.set(x,y,z);terrace.add(part);}
  slab(w,.18,d,0,.09,0,0xb9aa95);
  for(const z of [-d/2+.15,d/2-.15]){
   slab(w,1.1,.3,0,.73,z,0xc8c4ba);
   slab(w,.09,.34,0,1.325,z,0xe0ddd5);
  }
  for(const x of [-w/2+.15,w/2-.15]){
   slab(.3,1.1,d-.6,x,.73,0,0xc8c4ba);
   slab(.34,.09,d-.68,x,1.325,0,0xe0ddd5);
  }
  shell.add(terrace);
 }
 // Schematic two-part coping for ordinary flat roof shells. All roof edges
 // share one instanced mesh, independent of building collision geometry.
 const roofEdges=[];
 const landmarkRoofs=new Set([136173360,136182168,135973462,136961863,135973505,136189133,942763731]);
 function recordRoofEdges(b,ring,roofY){
  if(landmarkRoofs.has(Number(b.osm))||b.fl<2)return;
  const roofColor=PRPG.facadeProfile(b).roof;
  for(let i=0;i<ring.length;i++){
   const a=ring[i],end=ring[(i+1)%ring.length],dx=end[0]-a[0],dz=end[1]-a[1];
   const length=Math.hypot(dx,dz);
   if(length<.15)continue;
   roofEdges.push({x:(a[0]+end[0])/2,z:(a[1]+end[1])/2,y:roofY,length,angle:-Math.atan2(dz,dx),roofColor});
  }
 }
 function addRoofEdges(){
  if(!roofEdges.length)return;
  const rims=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat(0xffffff),roofEdges.length*2);
  rims.name="campus-roof-coping";
  const pose=new T.Object3D(),color=new T.Color();
  let index=0;
  function course(edge,offset,height,width,lightness){
   pose.position.set(edge.x,edge.y+offset,edge.z);
   pose.rotation.y=edge.angle;pose.scale.set(edge.length,height,width);pose.updateMatrix();
   rims.setMatrixAt(index,pose.matrix);
   color.set(edge.roofColor).lerp(newWhite,lightness);
   rims.setColorAt(index++,color);
  }
  const newWhite=new T.Color(0xffffff);
  for(const edge of roofEdges){
   course(edge,.13,.30,.22,.05);
   course(edge,.32,.08,.34,.24);
  }
  scene.add(rims);
  roofEdges.length=0;
 }
 const posplexTreads=[],graduateVerandas=[];
 for(const b of D.b){if(!Array.isArray(b.p)||b.p.length<3)continue;const ring=b.p.filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));if(ring.length<3)continue;const height=Math.max(2,Math.min(80,Number(b.h)||8)),ys=ring.map(([x,z])=>ground(x,z)),originalFloor=Math.min(...ys);
  const plinth=PRPG.buildingPlinthPlan(b,ring,ground,height,originalFloor),floor=plinth?.baseY??originalFloor;
  const isJigok = b.osm === 136173360;
  let facade = isJigok ? {...b, mat: b.mat || "brick", col: b.col || "#845b4e"}
    : Number(b.osm)===136182168 ? {...b, fl:6} : b;
  const roof=PRPG.housingRoofProfile(b);
  if(roof&&!/^#[0-9a-f]{6}$/i.test(String(b.rcol||"")))facade={...facade,rcol:roof.colour};
  const mesh = PRPG.makeCampusBuilding(T,facade,ring,height,facadeCache,PRPG.facadeObservations?.[String(b.osm)]);
  if(roof)mesh.userData.housingRoofReference=roof;
  const veranda=mesh.getObjectByName('graduate-apartment-schematic-veranda-sills');
  if(veranda)graduateVerandas.push({detail:veranda,near:false,x0:Math.min(...ring.map(p=>p[0])),x1:Math.max(...ring.map(p=>p[0])),z0:Math.min(...ring.map(p=>p[1])),z1:Math.max(...ring.map(p=>p[1]))});
  addResidenceFacade(T,mesh,b,ring,height,facadeCache,ground,floor,Number(b.osm)===397201294?D.b.find(q=>q.osm===136182168)?.c:null);
  if(Number(b.osm)===136188889)addMemorialApron(T,scene,D,ring,ground,floor,pavers);
  if(Number(b.osm)===136179047)posplexTreads.push(...addPosplexEntry(T,scene,D,ring,height,ground,floor));
  if (Number(b.osm)===136182168 && b.c) {
   addLibraryTerrace(mesh,ring,b.c,height);
   PRPG.addLibraryExterior(T,mesh,ring,height,ground,floor);
  }
  if (Number(b.osm)===135973462 && b.c) {
   addPoscoCurvedRoof(T,mesh,ring,b.c,height);
   addPoscoEntrance(T,mesh,ring,height,ground,floor,D.r);
  }
  if (isJigok) { addJigokCurb(T,scene,D.r,ring,ground); addJigokRoof(T,mesh,ring,height); addJigokBrickCourses(T, mesh, ring, height, PRPG.facadeProfile(facade).floors); addJigokGlazedEntrance(T,mesh,ring); addJigokRoadEntrance(T,mesh,ring,ground,floor); }
  if(plinth){
   // The same Gwanak shell footprint is used for the windowless foundation.
   // Its top cap sits inside the occupied building and no OSM ID is duplicated.
   const foundation=new T.Mesh(BuildingGeometry.shell(ring,floor-plinth.bottom,false),mat(0x88827a));
   // Keep the established mesh name for existing whole-campus audit consumers.
   foundation.name="dorm-estimated-plinth";
   foundation.position.y=plinth.bottom;
   foundation.userData.parentOsmWayId=b.osm;
   scene.add(foundation);
   mesh.userData.plinth=plinth;
  }
  recordRoofEdges(facade,ring,floor+height);
  mesh.position.y=floor;scene.add(mesh);solids.push({x0:Math.min(...ring.map(p=>p[0])),x1:Math.max(...ring.map(p=>p[0])),z0:Math.min(...ring.map(p=>p[1])),z1:Math.max(...ring.map(p=>p[1])),ring});}
 addRoofEdges();
 addRc21Arrival(T,scene,D,ground);
 const treads=addDocumented78Stairs(T,scene,D,ground).concat(posplexTreads);
 const walkingGround=(x,z)=>PRPG.stairWalkingHeight(treads,ground,x,z);
 PRPG.addStudentUnionPlaza(T,scene,D,ground,solids);
 PRPG.addCampusMainGate(T,scene,D,ground,solids);
 PRPG.addGymSouthWalk?.(T,scene,D,ground);
 PRPG.addLibraryParkingDrain?.(T,scene,D,ground);
 PRPG.addAdminArrival?.(T,scene,D,ground);
 const updateAcademicWalk=PRPG.addAcademicWalk(T,scene,D,ground,solids);
 const areaMat=mat(0x528d9b);for(const a of D.a||[]){if(!["water","pond","lake"].includes(a.t)||!a.p||a.p.length<3)continue;const geo=new T.ShapeGeometry(new T.Shape(a.p.map(([x,z])=>new T.Vector2(x,-z))));geo.rotateX(-Math.PI/2);const m=new T.Mesh(geo,areaMat);m.position.y=Math.min(...a.p.map(([x,z])=>ground(x,z)))+.2;if((a.n||"").replace(/\s/g,"")==="지곡연못")styleJigokPond(T,m,a.p,ground);scene.add(m);}
 const clear=(x,z,r=1)=>PRPG.canStand(x,z,r,solids,bounds);
 const spawnCandidates=roadPoints.filter(([x,z])=>clear(x,z,3)&&clear(x-2,z-2,1)&&clear(x,z-2,1)).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));if(!spawnCandidates.length)throw Error("안전한 실제 도로 시작점 없음");
 const spawn=spawnCandidates[0],avatar=new T.Mesh(new T.BoxGeometry(1.2,2.2,1.2),mat(0x96344d));avatar.position.set(spawn[0],ground(...spawn)+1.1,spawn[1]);scene.add(avatar);
 const markerMat=new T.MeshStandardMaterial({color:0xffcf67,emissive:0x704000});
 for(const p of D.poi){if(!p.id||!p.c)continue;const m=new T.Mesh(new T.OctahedronGeometry(1.3),markerMat);m.position.set(p.c[0],walkingGround(...p.c)+3,p.c[1]);scene.add(m);}
 function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}addEventListener("resize",resize);resize();
 const updateLighting=()=>{const d=PRPG.campusLightState(Date.now()).daylight;hemi.intensity=.85+1.15*d;sun.intensity=.32+1.68*d;};updateLighting();
 const w={D,scene,renderer,camera,avatar,solids,bounds,ground,walkingGround,spawn,roadPoints:spawnCandidates,parkingPoints:parking.flatMap(lot=>lot.slots),updateLighting};
 w.updateLandmarks=dt=>{updateAcademicWalk?.(dt);PRPG.updateGraduateVerandaLOD(graduateVerandas,w.avatar.position,w.options?.quality);};
 PRPG.updateGraduateVerandaLOD(graduateVerandas,w.avatar.position,w.options?.quality);
 w.blenderResidencesReady=PRPG.initBlenderResidences(w).catch(e=>{console.warn("Optional Blender facade unavailable",e.message);return []});
 return w;
};