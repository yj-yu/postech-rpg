/* SNU indexed BuildingGeometry.shell adapter. Generic OSM-based facade treatment;
   reviewed photo-derived profiles are opt-in and never inferred from candidate metadata. */
// Official housing inventory: four blocks, each with verandas. The exterior
// photo shows broad enclosed glazing and light horizontal bands, but does
// not identify every block. This is a schematic group-level treatment,
// not an individual photographic match or measured facade.
// https://www.postech.ac.kr/kor/college-life/apartments.do
// Way IDs are the four graduate housing candidates in housingRoofProfile.
const graduateApartmentWays=new Map([[136243064,1],[136243065,2],[136243081,3],[136243098,4]]);
PRPG.graduateApartmentReference=function(b){
 const number=graduateApartmentWays.get(Number(b.osm));if(!number)return null;
 const names=[b.n,b.en].map(v=>String(v||"").toLowerCase().replace(/[^0-9a-z가-힣]/g,"")).filter(Boolean);
 const aliases=new Set([`대학원생아파트${number}동`,`대학원아파트${number}동`,`대학원생아파트${number}`,`대학원아파트${number}`,
  `graduatestudentsapartment${number}`,`graduatestudentapartment${number}`,`graduateapartment${number}`]);
 if(!names.length||!names.every(n=>aliases.has(n)))return null;
 return {source:"https://www.postech.ac.kr/kor/college-life/apartments.do",
  documented:["graduate apartment inventory","veranda"],schematic:["window dimensions","frame spacing","wall colours","unseen elevations"],
  individualPhotoMatched:false,estimated:true};
};
PRPG.facadeProfile=function(b,reviewed){
 const tag=String(b.mat||"").toLowerCase(),kind=b.k;
 const material=/glass/.test(tag)?"glass":/brick/.test(tag)?"brick":/concrete|stone/.test(tag)?"concrete":kind==="dorm"?"brick":"concrete";
 const base={material,wall:material==="brick"?"#a58270":material==="glass"?"#789aa4":"#c4c2ba",roof:"#858b8d",window:"#355565",floors:Math.max(1,Math.min(30,Number(b.fl)||Math.round((Number(b.h)||8)/3.7))),bay:3.4,windowWidth:.67,windowHeight:.58};
 // Schematic street-level treatments keyed to the campus inventory.
 base.frontage = material === "glass" ? "curtain" :
   kind === "lecture" && /아파트|apartment/i.test([b.n,b.en].join(" ")) ? "apartment" :
   kind === "dorm" ? "residential" : kind === "lab" ? "ribbon" :
   kind === "food" ? "shopfront" : "classroom";
 if (base.frontage === "apartment") Object.assign(base,{bay:4.2,windowWidth:.84,windowHeight:.72});
 if (PRPG.graduateApartmentReference(b)) Object.assign(base,{frontage:"graduate-veranda",bay:3.4,windowWidth:.85,windowHeight:.57,wall:"#d6d3cf",window:"#46565e"});
 if (base.frontage === "residential") Object.assign(base,{bay:3.1,windowWidth:.60,windowHeight:.57});
 if (base.frontage === "ribbon") Object.assign(base,{bay:3.8,windowWidth:.94,windowHeight:.48});
 if (base.frontage === "shopfront") Object.assign(base,{bay:4.4,windowWidth:.82,windowHeight:.70});
 if (base.frontage === "curtain") Object.assign(base,{bay:2.7,windowWidth:.96,windowHeight:.87});
 if ([135973505,136188643,136188882,136188883,136188886,136188889,136189133,136189135].includes(Number(b.osm))) {
  Object.assign(base,{frontage:"ribbon",wall:"#d1c3b9",window:"#344b4e",windowWidth:.91,windowHeight:.52});
 }
 if (Number(b.osm)===136961695) {
  // 1999 Korean Architect pp. 38–39: granite and coloured double glazing.
  // Colours, window proportions and roof tint remain schematic; preserve OSM levels.
  Object.assign(base,{material:"concrete",frontage:"ribbon",wall:"#d8d3c9",window:"#456773",roof:"#c5c1b7",
   bay:3.1,windowWidth:.76,windowHeight:.46});
 }
 // AURUM building record 58: coated steel panels, coated aluminium frames,
 // reflective double glazing and steel pipe trusses. No photo-derived colours
 // or measured panel/window spacing; reuse the existing panel atlas treatment.
 if(Number(b.osm)===136961863){
  Object.assign(base,{material:"metal",frontage:"gym-panels",wall:"#b6bfc1",roof:"#8d989d",
   window:"#47636e",bay:4.8,windowWidth:.76,windowHeight:.34});
 }
 // Official POSTECH facility page lists five above-ground floors; window spacing remains schematic.
 if(Number(b.osm)===135973462)base.floors=5;
 const color=x=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x);
 if(color(b.col))base.wall=b.col;if(color(b.rcol))base.roof=b.rcol;
 if(!b.osm||!reviewed||reviewed.review!=="approved"||!Array.isArray(reviewed.sources)||!reviewed.sources.length||!reviewed.sources.every(s=>/^\d+$/.test(String(s.id))&&s.creator&&s.license&&s.url==="https://www.mapillary.com/app/?pKey="+s.id))return base;
 const q=reviewed.profile||{};for(const k of ["wall","roof","window"])if(color(q[k]))base[k]=q[k];for(const [k,a,z] of [["bay",1.4,8],["windowWidth",.15,.95],["windowHeight",.15,.9]])if(Number.isFinite(q[k]))base[k]=Math.max(a,Math.min(z,q[k]));return base;
};
PRPG.makeFacadeMaterial=function(T,profile,cache){
 const key=JSON.stringify([profile.frontage,profile.material,profile.wall,profile.window,profile.bay,profile.windowWidth,profile.windowHeight]);
 if(cache.has(key))return cache.get(key);const cv=document.createElement("canvas");cv.width=cv.height=256;const c=cv.getContext("2d");c.fillStyle=profile.wall;c.fillRect(0,0,256,256);
 if(profile.material==="brick"){c.strokeStyle="#d5c5b377";c.lineWidth=1.5;for(let y=0;y<256;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke();for(let x=(y/16%2)*16;x<256;x+=32){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+16);c.stroke()}}}
 if(profile.frontage==="ribbon"&&profile.wall==="#d1c3b9"){
  c.strokeStyle="#9c908866";c.lineWidth=1;
  for(let y=0;y<256;y+=43){c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke();}
  for(let y=0;y<256;y+=43)c.strokeRect(y%86?86:172,y,1,43);
 }
 if(profile.frontage==="lab-panels"||profile.frontage==="gym-panels"){
  c.strokeStyle="#63758055";c.lineWidth=1;
  for(let y=0;y<256;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke();}
  for(let x=64;x<256;x+=64){c.beginPath();c.moveTo(x,0);c.lineTo(x,256);c.stroke();}
 }
 const W=profile.windowWidth*256,H=profile.windowHeight*256,x=(256-W)/2,y=(256-H)/2;c.fillStyle="#494b4a";c.fillRect(x-4,y-4,W+8,H+8);c.fillStyle=profile.window;c.fillRect(x,y,W,H);const gl=c.createLinearGradient(x,y,x+W,y+H);gl.addColorStop(0,"#e1eef455");gl.addColorStop(.5,"#b0d0e520");gl.addColorStop(1,"#10222e55");c.fillStyle=gl;c.fillRect(x,y,W,H);c.fillStyle="#b9c2c4";c.fillRect(x+W/2-1.5,y,3,H);c.fillRect(x,y+H*.68,W,2);c.fillStyle="#eeeeee55";c.fillRect(0,250,256,6);
 // Paint the reveal and projecting sill into the shared bay texture.
 // Glazed facades have a thin metal cap; masonry has a deeper ledge.
 const sill=profile.material==="glass"?3:7;
 c.fillStyle="rgba(16,27,31,.36)";c.fillRect(x,y,W,5);c.fillRect(x,y,3,H);
 c.fillStyle="rgba(28,32,30,.32)";c.fillRect(x-5,y+H+4,W+10,sill);
 c.fillStyle=profile.material==="brick"?"#b09a87":"#adb4b1";
 c.fillRect(x-6,y+H,W+12,sill);
 c.fillStyle="rgba(249,244,227,.52)";c.fillRect(x-6,y+H,W+12,2);
 // Four neighboring bays share one material. A full atlas repeat covers four
 // world-space bays, preserving the floor UVs and the original opening scale.
 const atlas=document.createElement("canvas");
 atlas.width=1024; atlas.height=256;
 const paint=atlas.getContext("2d");
 for(let bay=0;bay<4;bay++){
   paint.save();
   paint.translate(256*bay,0);
   if(profile.frontage!=="graduate-veranda")paint.drawImage(cv,0,0);
   const glassX=x+4,glassY=y+5,glassWidth=W-8,glassHeight=H-10;
   // Warm blinds at different drops make rooms readable from the walkway.
   if(profile.frontage==="residential" || (profile.frontage==="classroom" && bay===2)){
     const drop=glassHeight*[.27,.09,.46,.17][bay];
     paint.fillStyle="#cfc4ae";
     paint.fillRect(glassX,glassY,glassWidth*.48,drop);
     paint.fillStyle="#8d8173";
     for(let slat=4;slat<drop;slat+=6)paint.fillRect(glassX,glassY+slat,glassWidth*.48,1);
   }
   if(profile.frontage==="apartment"){
     // Recessed balcony glazing, solid spandrel and a slender metal rail.
     paint.fillStyle="#334a55";
     paint.fillRect(x,y,6,H);
     paint.fillStyle="#cad0cc";
     paint.fillRect(x+W*.33,y,3,H);paint.fillRect(x+W*.67,y,3,H);
     paint.fillStyle="#646f70";
     paint.fillRect(x-3,y+H*.72,W+6,4);
     for(let bar=0;bar<9;bar++)paint.fillRect(x+bar*W/8,y+H*.72,2,H*.28);
     paint.fillStyle="#ddd8ca";
     paint.fillRect(x-5,y+H-4,W+10,10);
   }
   if(profile.frontage==="graduate-veranda"){
     // Match the existing v4 Blender plan's opaque frame rectangle. Do not
     // inherit the generic sill shadow/bright border: those pixels extend
     // beyond the grade-clipped GLB wall mask and can show through at its foot.
     // Pixel widths are schematic approximations of the 55mm frame, 50mm
     // mullions, 44mm rail and 65mm sill in the existing model plan.
     paint.fillStyle=profile.wall;paint.fillRect(0,0,256,256);
     const inset=4,px=x+inset,py=y+inset,pw=W-2*inset,ph=H-2*inset;
     paint.fillStyle="#454c51";paint.fillRect(x,y,W,H);
     paint.fillStyle="#526976";paint.fillRect(px,py,pw,ph);
     const verandaLight=paint.createLinearGradient(px,py,px+pw,py+ph);
     verandaLight.addColorStop(0,"#e1eef426");verandaLight.addColorStop(1,"#10222e33");
     paint.fillStyle=verandaLight;paint.fillRect(px,py,pw,ph);
     paint.fillStyle="#454c51";
     for(const f of [.25,.5,.75])paint.fillRect(x+W*f-2,py,4,ph);
     paint.fillRect(px,py+ph*.72-1.5,pw,3);
     // Keep the painted sill inside the same bay rectangle as the near wall
     // mask. Its actual projecting edges remain in the close-range mesh.
     paint.fillStyle="#adb4b1";paint.fillRect(x,y+H,W,4);
   }
   if(profile.frontage==="ribbon" || profile.frontage==="curtain"){
     paint.fillStyle="#546976";
     paint.fillRect(0,y+H+6,256,Math.max(4,(256-y-H)*.45));
     paint.fillStyle="#ccdadb";
     paint.fillRect(x+W*.25,y,2,H);
     paint.fillRect(x+W*.75,y,2,H);
   }
   if(profile.frontage==="lab-panels"||profile.frontage==="gym-panels"){
     paint.fillStyle="#e2e6e6";paint.fillRect(0,0,bay%2===0?9:3,256);
     paint.fillRect(0,0,256,9);paint.fillRect(0,y-4,256,4);paint.fillRect(0,y+H,256,4);
     for(let i=1;i<4;i++)paint.fillRect(x+i*W/4-2,y,4,H);
   }
   if(profile.frontage==="classroom" || profile.frontage==="shopfront"){
     paint.fillStyle="#676760";
     paint.fillRect(0,0,bay===0?5:1,256);
     paint.fillStyle="#e9e5d8";
     paint.fillRect(0,y+H+10,256,3);
   }
   paint.restore();
 }
 const map=new T.CanvasTexture(atlas);map.repeat.x=.25;map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const m=new T.MeshStandardMaterial({map,roughness:profile.material==="metal"?.65:.83,metalness:profile.material==="metal"?.22:0});cache.set(key,m);return m;
};
// Ordinary dormitory window sills: generic architectural detail, NOT a photo or
// measured facade. Existing OSM footprint, collision, floor count and shell UVs
// remain authoritative. Official inventory: https://postech.ac.kr/kor/college-life/dormitory.do
const dormSillWays=new Set([136242985,136242966,136242986,136242984,136243002,136243004,
 136243003,136243005,136187758,136187757,136187756,136188129,136187868,
 136187761,136188127,136187759,136242801,136242803,136242805]);
// Direct reuse: Gwanak facade-opening.js blob 4b5e34f1a45794308fd3b5a18cdf5d1cc5c28908,
// write() front/jamb/ledge + sill branch only. The textured wall stays intact;
// no recessed glazing is claimed. Local +Z points toward the street.
function writeDormSill(emit,left,right,bottom,sillProjection=.10,sillThickness=.065){
    function front(kind, a, b, lo, hi, z) {
      emit(kind, [[a,lo,z], [b,lo,z], [b,hi,z], [a,hi,z]], [0,0,1]);
    }
    function jamb(kind, x, lo, hi, back, fore, sign) {
      const face = [[x,lo,back], [x,hi,back], [x,hi,fore], [x,lo,fore]];
      emit(kind, sign > 0 ? face : face.reverse(), [sign,0,0]);
    }
    function ledge(kind, y, a, b, back, fore, sign) {
      const face = [[a,y,back], [a,y,fore], [b,y,fore], [b,y,back]];
      emit(kind, sign > 0 ? face : face.reverse(), [0,sign,0]);
    }
    if (sillProjection > 0 && sillThickness > 0) {
      const overhang = Math.min(sillProjection, 0.08);
      const a = left - overhang, b = right + overhang, lo = bottom - sillThickness;
      front("sill", a, b, lo, bottom, sillProjection);
      ledge("sill", bottom, a, b, 0, sillProjection, 1);
      ledge("sill", lo, a, b, 0, sillProjection, -1);
      jamb("sill", a, lo, bottom, 0, sillProjection, -1);
      jamb("sill", b, lo, bottom, 0, sillProjection, 1);
    }
}
PRPG.dormSillPlan=function(g,profile,maxFloors=5){
 const wall=g.groups?.[1],pos=g.getAttribute("position"),norm=g.getAttribute("normal"),uv=g.getAttribute("uv");
 if(!wall||!pos||!norm||!uv||!g.index||!Number.isInteger(profile.floors)||profile.floors<1||profile.floors>Math.min(20,maxFloors))return [];
 if(![profile.windowWidth,profile.windowHeight].every(v=>Number.isFinite(v)&&v>0&&v<1))return [];
 const indices=g.index.array,vertices=new Set();
 if(!Number.isInteger(wall.start)||!Number.isInteger(wall.count)||wall.start<0||wall.count<=0||
    wall.count%6!==0||wall.start+wall.count>indices.length||wall.count>3600)return [];
 for(let i=wall.start;i<wall.start+wall.count;i++){
  const v=indices[i];
  if(!Number.isInteger(v)||v<0||v>=pos.count||v>=norm.count||v>=uv.count)return [];
  vertices.add(v);
 }
 if(vertices.size!==wall.count/6*4)return []; // only independent shell quads are supported
 const ordered=[...vertices].sort((a,b)=>a-b),plan=[];
 for(let i=0;i<ordered.length;i+=4){
  const [a,b,c,d]=ordered.slice(i,i+4);
  if(d===undefined)return [];
  const x=pos.getX(a),z=pos.getZ(a),dx=pos.getX(b)-x,dz=pos.getZ(b)-z,len=Math.hypot(dx,dz);
  const bays=uv.getX(b)-uv.getX(a),height=pos.getY(c)-pos.getY(a),story=height/profile.floors;
  if(!Number.isInteger(bays)||bays<1||len/bays<1.2||story<2.1)continue;
  const width=len/bays*profile.windowWidth,nx=norm.getX(a),nz=norm.getZ(a);
  if(![x,z,width,nx,nz,story,profile.windowHeight].every(Number.isFinite)||Math.abs(Math.hypot(nx,nz)-1)>.001||width<.5)continue;
  if(plan.length+bays*profile.floors>600)return []; // avoid unbounded mesh allocations on malformed footprints
  for(let bay=0;bay<bays;bay++)for(let floor=0;floor<profile.floors;floor++){
   const center=(bay+.5)*len/bays;
   plan.push({x:x+dx/len*center,z:z+dz/len*center,tx:dx/len,tz:dz/len,nx,nz,
    y:pos.getY(a)+(floor+(1-profile.windowHeight)/2)*story,width});
  }
 }
 return plan;
};
function addDormSills(T,mesh,profile,cache,graduate=false){
 const plan=PRPG.dormSillPlan(mesh.geometry,profile,graduate?20:5);
 if(!plan.length)return;
 const out=BuildingGeometry.acc();
 for(const p of plan){
  const emit=(kind,face,normal)=>{
   // Adapt the upstream local quad to the existing shell's actual wall normal.
   const n=[normal[0]*p.tx+normal[2]*p.nx,normal[1],normal[0]*p.tz+normal[2]*p.nz];
   const v=face.map(([x,y,z])=>[p.x+p.tx*x+p.nx*z,y,p.z+p.tz*x+p.nz*z,...n,0,0,1]);
   BuildingGeometry.quad(out,...v);
  };
  writeDormSill(emit,-p.width/2,p.width/2,p.y);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(out.p,3));
 geo.setAttribute("normal",new T.Float32BufferAttribute(out.n,3));
 geo.setIndex(out.indices);
 const key="dorm-sill:"+profile.material;
 if(!cache.has(key))cache.set(key,new T.MeshStandardMaterial({color:profile.material==="brick"?0xb09a87:0xadb4b1,roughness:.85}));
 const detail=new T.Mesh(geo,cache.get(key));
 detail.name=graduate?"graduate-apartment-schematic-veranda-sills":"dorm-schematic-window-sills";
 detail.userData.schematic=true;detail.userData.sillCount=plan.length;
 mesh.add(detail);
}

// Match the existing Blender residence distance/quality thresholds. For tall
// blocks use horizontal distance to the mapped footprint envelope rather
// than the centre or roof; the texture remains visible at every distance.
PRPG.updateGraduateVerandaLOD=function(entries,position,quality){
 if(!Number.isFinite(position?.x)||!Number.isFinite(position?.z))return;
 const limit=quality==="low"?60:115;
 for(const entry of entries){
  const {x0,x1,z0,z1,detail}=entry;
  const dx=Math.max(0,x0-position.x,position.x-x1),dz=Math.max(0,z0-position.z,position.z-z1);
  entry.near=Math.hypot(dx,dz)<(entry.near?limit+12:limit);
  detail.visible=entry.near;
 }
};

PRPG.makeCampusBuilding=function(T,b,ring,height,cache,reviewed){
 const profile=PRPG.facadeProfile(b,reviewed),g=BuildingGeometry.shell(ring,height,false);
 const uv=g.getAttribute("uv"),pos=g.getAttribute("position"),wallStart=g.groups[1].start,indices=g.index.array,store=new Set();
 for(let i=wallStart;i<indices.length;i++)store.add(indices[i]);
 // Normalize each original four-vertex wall panel to repeated bays and actual floor count.
 const ordered=[...store].sort((a,b)=>a-b);for(let i=0;i<ordered.length;i+=4){const a=ordered[i],b=ordered[i+1],c=ordered[i+2],d=ordered[i+3];if(d===undefined)break;const len=Math.hypot(pos.getX(b)-pos.getX(a),pos.getZ(b)-pos.getZ(a));const bays=Math.max(1,Math.round(len/profile.bay));uv.setXY(a,0,0);uv.setXY(b,bays,0);uv.setXY(c,bays,profile.floors);uv.setXY(d,0,profile.floors)}
 uv.needsUpdate=true;const rk="roof:"+profile.roof;if(!cache.has(rk))cache.set(rk,new T.MeshStandardMaterial({color:profile.roof,roughness:.96}));const mesh=new T.Mesh(g,[cache.get(rk),PRPG.makeFacadeMaterial(T,profile,cache)]);
 if(dormSillWays.has(Number(b.osm))&&profile.frontage==="residential"&&profile.material!=="glass")addDormSills(T,mesh,profile,cache);
 const graduateReference=PRPG.graduateApartmentReference(b);
 if(graduateReference){
  mesh.userData.graduateApartmentReference=graduateReference;
  // Directly reuse the existing Gwanak facade-opening sill implementation.
  if(profile.material!=="glass")addDormSills(T,mesh,profile,cache,true);
 }
 if(Number(b.osm)===136961863){
  mesh.add(gymTruss(T,ring,height));
  mesh.userData.architectureReference={url:"https://www.aurum.re.kr/Bits/BuildingDoc.aspx?num=58&page=1",
   documented:["coated steel wall panels","aluminium window frames","reflective double glazing","steel pipe truss"],
   schematic:["colours","panel spacing","window placement","truss dimensions"]};
 }
 if (b.c && (b.osm === 135973505 || b.osm === 136189133)) {
   const name = b.osm === 135973505 ? "student-union-clock-tower" : "admin-clock-tower";
   mesh.add(walkwayClockTower(T, b.c, height, name));
   if(b.osm===135973505)mesh.add(studentUnionEntry(T,ring,height));
 }

 // Keep the original mapped landmark; source-informed massing, not a survey.
 if (b.osm === 942763731 && ring.length === 4) {
   g.setDrawRange(0,0);
   mesh.add(changeupLandmark(T, ring, height));
   mesh.userData.architectureReference={
    url:"https://postech-brochure.com/img/map_112.jpg",
    design:"https://www.poscoenc.co.kr/ko/business_areas/project.aspx?brpt=275",
    documented:["floating upper volume","seven above-ground floors (contractor)","continuous green-blue glazing","recessed lower facade with ribbon windows","stepped rooftop masses"],
    schematic:["dimensions","orientation","window spacing","roof block positions","colours"],
    note:"OSM height and floor metadata retained; no photo pixels used"
   };
 }
 // Stable public OSM identity for renderer diagnostics; no save or gameplay state.
 if(Number.isSafeInteger(b.osm)&&b.osm>0)mesh.userData.osmWayId=b.osm;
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
 // Add an inboard chord so the exposed pipework has depth in oblique views.
 // The triangular section is schematic. Derive the roof side from ring winding.
 const area2 = ring.reduce((sum, a, i) => {
   const b = ring[(i + 1) % ring.length];
   return sum + (a[0]-start[0])*(b[1]-start[1]) - (a[1]-start[1])*(b[0]-start[0]);
 }, 0);
 const inboard = Math.sign(area2) * 1.2;
 const frame=new T.InstancedMesh(new T.CylinderGeometry(.16,.16,1,8),
   new T.MeshStandardMaterial({color:0xb6bdc0,roughness:.65}),2*bays+4);
 frame.name="gym-steel-truss";
 const up=new T.Vector3(0,1,0), transform=new T.Object3D();
 function pipe(index,x1,y1,x2,y2,z1=0,z2=0){
   const direction=new T.Vector3(x2-x1,y2-y1,z2-z1);
   transform.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
   transform.scale.set(1,direction.length(),1);
   transform.quaternion.setFromUnitVectors(up,direction.normalize());
   transform.updateMatrix();frame.setMatrixAt(index,transform.matrix);
 }
 pipe(0,-span/2,0,span/2,0);pipe(1,-span/2,depth,span/2,depth);
 for(let i=0;i<bays;i++)pipe(i+2,span*(i/bays-.5),(i%2)*depth,
   span*((i+1)/bays-.5),((i+1)%2)*depth);
 pipe(bays+2,-span/2,0,span/2,0,inboard,inboard);
 for(let i=0;i<=bays;i++){
   const x=span*(i/bays-.5);
   pipe(bays+3+i,x,0,x,(i%2)*depth,inboard,0);
 }
 frame.position.set((start[0]+end[0])/2,height+.15,(start[1]+end[1])/2);
 frame.rotation.y=-Math.atan2(end[1]-start[1],end[0]-start[0]);
 return frame;
}

// POSTECH Times, campus architecture feature (article 4423): granite and glass,
// 2.8 m by 2.7 m. Roof placement, tower height and dial are schematic.
function walkwayClockTower(T, center, roofHeight, name) {
 const tower = new T.Group();
 tower.name = name;
 tower.position.set(center[0], roofHeight, center[1]);
 // Procedural granite finish based on the campus architecture feature cited above.
 const tile = document.createElement("canvas");
 tile.width = tile.height = 128;
 const surface = tile.getContext("2d");
 surface.fillStyle = "#aaa49e";
 surface.fillRect(0, 0, 128, 128);
 let seed = 42;
 function sample() {
   seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
   return seed / 4294967296;
 }
 for (let i = 0; i < 1600; i++) {
   surface.fillStyle = i % 3 ? "#716f6b55" : "#eeeae3aa";
   surface.fillRect(sample()*128, sample()*128, 1 + sample()*2, 1);
 }
 surface.fillStyle = "#77736f";
 surface.fillRect(0, 0, 128, 1);
 surface.fillRect(0, 64, 128, 1);
 surface.fillRect(0, 0, 1, 64);
 surface.fillRect(64, 64, 1, 64);
 const granite = new T.CanvasTexture(tile);
 granite.colorSpace = T.SRGBColorSpace;
 const stone = new T.MeshStandardMaterial({map: granite, roughness: .94});
 const glass = new T.MeshStandardMaterial({color: 0x517889, roughness: .28});
 function block(width, height, depth, y, material) {
   const part = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
   part.position.y = y;
   tower.add(part);
 }
 block(2.8, 5.6, 2.7, 2.8, stone);
 block(2.65, 2.5, 2.55, 6.85, glass);
 block(2.8, .24, 2.7, 8.22, stone);
 const dial = document.createElement("canvas");
 dial.width = dial.height = 128;
 const ctx = dial.getContext("2d");
 ctx.translate(64, 64);
 ctx.fillStyle = "#3a302c";
 ctx.fillRect(-64,-64,128,128);
 ctx.strokeStyle="#b2a289";ctx.lineWidth=4;ctx.strokeRect(-61,-61,122,122);
 ctx.fillStyle = "#d3b580";
 for (let hour = 0; hour < 12; hour++) {
   ctx.fillRect(-2, -54, 4, 9);
   ctx.rotate(Math.PI / 6);
 }
 ctx.strokeStyle = ctx.fillStyle;
 ctx.lineWidth = 5;
 ctx.beginPath(); ctx.moveTo(-22, -15); ctx.lineTo(0, 0); ctx.lineTo(30, -24); ctx.stroke();
 const texture = new T.CanvasTexture(dial);
 texture.colorSpace = T.SRGBColorSpace;
 const face = new T.MeshBasicMaterial({map: texture, transparent: true});
 const plane = new T.PlaneGeometry(2.1, 2.1);
 for (let side = 0; side < 4; side++) {
   const angle = side * Math.PI / 2;
   const clock = new T.Mesh(plane, face);
   clock.rotation.y = angle;
   clock.position.set(Math.sin(angle) * 1.34, 6.85, Math.cos(angle) * 1.29);
   tower.add(clock);
 }
 return tower;
}

// Shared, renderer-independent massing plan derived from the existing landmark.
// POSTECH brochure map_112.jpg shows a continuous green-blue upper band, lower
// punched/ribbon windows and stepped rooftop masses. All dimensions are schematic.
// Keep the original mapped centroid, orientation and OSM height.
PRPG.changeupMassingPlan=function(length,width,height){
 if(![length,width,height].every(v=>Number.isFinite(v)&&v>0)||Math.min(length,width)<4||height<3)return [];
 const out=[];
 function add(group,role,x,y,z,w,h,d,material){
  out.push({group,role,x,y,z,w,h,d,material});
 }
 add("base","recessed-core",0,-.15,0,length*.72,height*.50,width*.64,"concrete");
 for(const side of [-1,1]){
  add("base","lower-wing",side*length*.31,height*.21,0,length*.29,height*.24,width*.81,"stone");
  for(const x of [-.34,.28])add("base","changeup-entrance-pier",length*x,0,side*width*.36,2.4,height*.49,2.5,"stone");
  add("base","lower-entry-glazing",0,.1,side*width*.35,length*.32,height*.48,width*.20,"glass");
  for(const x of [-.31,.31]){
   // Narrow bands on the outer face of the lower wings, not the recessed core.
   add("lower","changeup-lower-ribbon-window",length*x,height*.32,side*(width*.405+.06),length*.18,height*.09,.12,"glass");
  }
 }
 add("base","lower-slab",0,height*.48,0,length,height*.047,width,"stone");
 add("upper","upper-glazing",0,height*.527,0,length*.988,height*.31,width*.982,"glass");
 add("base","upper-slab",0,height*.837,0,length,height*.045,width,"stone");
 // The official brochure photo shows thin roof-terrace edge rails.
 // Spacing and heights are schematic; keep all rails inside the mapped roof.
 const railY=height*.882,railH=Math.min(.9,height*.045),railWidth=.09;
 const inset=Math.min(.55,length*.08,width*.08),rx=length/2-inset,rz=width/2-inset;
 for(const side of [-1,1]){
  add("roof","terrace-top-rail",0,railY+railH-railWidth,side*rz,2*rx,railWidth,railWidth,"metal");
  add("roof","terrace-top-rail",side*rx,railY+railH-railWidth,0,railWidth,railWidth,2*rz,"metal");
  for(let j=0,n=Math.ceil(2*rx/2.4);j<=n;j++)add("roof","terrace-rail-post",-rx+2*rx*j/n,railY,side*rz,railWidth,railH,railWidth,"metal");
  for(let j=1,n=Math.ceil(2*rz/2.4);j<n;j++)add("roof","terrace-rail-post",side*rx,railY,-rz+2*rz*j/n,railWidth,railH,railWidth,"metal");
 }
 for(const [x,span,rise,z] of [[-.32,.20,.065,-.04],[-.05,.32,.118,.02],[.27,.25,.085,.06]]){
  add("roof","roof-mass",length*x,height*.882,width*z,length*span,height*rise,width*.56,"stone");
  for(const side of [-1,1])add("roof","roof-glazing",length*x,height*.896,width*(z+side*.281),length*span*.73,height*rise*.53,.12,"glass");
 }
 return out;
};

// The near Blender solids reuse every far massing part; only the facade
// mullions are new geometry (same approximate 1.72m/3.6m texture rhythm).
// Public brochure shows glazing, not surveyed window spacing. No image pixels.
PRPG.changeupDetailVersion="changeup-massing-pbr-v2";
PRPG.changeupDetailPlan=function(ring,height){
 if(!Array.isArray(ring)||ring.length!==4||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return [];
 const [a,b,c,d]=ring,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),width=Math.hypot(d[0]-a[0],d[1]-a[1]);
 const mass=PRPG.changeupMassingPlan(length,width,height);if(!mass.length)return [];
 const origin=[(a[0]+c[0])/2,(a[1]+c[1])/2],ux=dx/length,uz=dz/length,nx=-uz,nz=ux;
 const out=[],colours={stone:"#d5dada",concrete:"#aab2b7",glass:"#397e81",metal:"#aebcc0"};
 function box(x,y,z,w,h,d,colour,role,part){
  // Explicit back plane permits full solid volumes, not just thin facade skins.
  out.push({a:origin,ux,uz,nx,nz,x1:x-w/2,x2:x+w/2,y1:y,y2:y+h,back:z-d/2,depth:z+d/2,colour,role,part});
 }
 for(const p of mass){
  box(p.x,p.y,p.z,p.w,p.h,p.d,colours[p.material],p.material==="glass"?"glass":p.material==="metal"?"metal":p.role.endsWith("slab")?"ledge":"wall",p.role);
  if(p.material!=="glass")continue;
  const frame="#31545c",bar=.045,projection=.065;
  const cols=Math.max(1,Math.round(p.w/1.72)),ends=Math.max(1,Math.round(p.d/1.72)),rows=Math.max(1,Math.round(p.h/3.6));
  for(const side of [-1,1]){
   const z=p.z+side*p.d/2,x=p.x+side*p.w/2;
   for(let i=1;i<cols;i++)box(p.x-p.w/2+i*p.w/cols,p.y,z,bar,p.h,projection,frame,"metal","mullion");
   for(let i=1;i<ends;i++)box(x,p.y,p.z-p.d/2+i*p.d/ends,projection,p.h,bar,frame,"metal","mullion");
   for(let j=1;j<rows;j++){
    const y=p.y+j*p.h/rows-bar/2;
    box(p.x,y,z,p.w,bar,projection,frame,"metal","transom");
    box(x,y,p.z,projection,bar,p.d,frame,"metal","transom");
   }
  }
 }
 return out.length<=10000?out:[];
};

// Schematic pedestrian viewpoints only. Do not alter DEM or infer actual door direction.
PRPG.facadeGroundAudit=function facadeGroundAudit(ring,height,baseY,ground){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isFinite(height)||height<3||!Number.isFinite(baseY)||typeof ground!=="function")return [];
 const area=ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0);
 if(Math.abs(area)<.01)return [];
 const sides=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(len<.01)return [];
  const nx=Math.sign(area)*dz/len,nz=-Math.sign(area)*dx/len,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,targetY=baseY+Math.min(4,height*.2);
  const edgeSamples=[];
  for(let j=0,n=Math.ceil(len/2);j<=n;j++){
   const t=j/n,px=a[0]+dx*t,pz=a[1]+dz*t,y=ground(px,pz);
   if(!Number.isFinite(y))return [];
   edgeSamples.push({point:[px,pz],groundY:y,aboveBaseM:y-baseY});
  }
  const candidates=[];
  for(const offset of [8,12,18]){
   const cx=x+nx*offset,cz=z+nz*offset,eye=ground(cx,cz)+1.7;
   let clearance=Infinity;
   for(let k=0,n=Math.ceil(offset*2);k<=n;k++){
    const t=k/n,g=ground(cx+(x-cx)*t,cz+(z-cz)*t);
    if(!Number.isFinite(g)||!Number.isFinite(eye))return [];
    clearance=Math.min(clearance,eye+(targetY-eye)*t-g);
   }
   candidates.push({edge:i,offsetM:offset,camera:[cx,eye,cz],target:[x,targetY,z],minGroundClearanceM:clearance,terrainObstructed:clearance<=0});
  }
  sides.push({edge:i,edgeSamples,maxGroundAboveBaseM:Math.max(...edgeSamples.map(p=>p.aboveBaseM)),candidates});
 }
 return sides;
};

// Preserve the original four-edge contract for CHANGeUP.
PRPG.changeupGroundAudit=(ring,height,baseY,ground)=>Array.isArray(ring)&&ring.length===4?PRPG.facadeGroundAudit(ring,height,baseY,ground):[];

function changeupLandmark(T, ring, height) {
 const [a,b,c,d]=ring;
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]),width=Math.hypot(d[0]-a[0],d[1]-a[1]);
 const landmark=new T.Group();landmark.name="changeup-ground";
 landmark.position.set((a[0]+c[0])/2,0,(a[1]+c[1])/2);
 landmark.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
 const stone=new T.MeshStandardMaterial({color:0xd5dada,roughness:.83});
 const concrete=new T.MeshStandardMaterial({color:0xaab2b7,roughness:.81});
 const panes=landmarkGlazing(T,['#73a6a3','#397e81','#24626a','#173f4a'],1);
 function volume(parent,x,y,z,w,h,d,material){
  const geometry=new T.BoxGeometry(w,h,d);
  if(material===panes){
   const {uv,normal}=geometry.attributes;
   for(let i=0;i<uv.count;i++){
    const faceWidth=Math.abs(normal.getX(i))>.5?d:w;
    uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(faceWidth/1.72)),uv.getY(i)*Math.max(1,Math.round(h/3.6)));
   }
  }
  const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y+h/2,z);parent.add(mesh);
  return mesh;
 }
 const facade=new T.Group();facade.name="changeup-reference-facade";
 facade.userData={panelCount:PRPG.changeupDetailPlan(ring,height).length,planVersion:PRPG.changeupDetailVersion,schematicDimensions:true};landmark.add(facade);
 const groups={base:facade};
 for(const [key,name] of [["lower","changeup-lower-ribbon-glazing"],["upper","changeup-wraparound-glazing"],["roof","changeup-stepped-roof"]]){
  const group=new T.Group();group.name=name;facade.add(group);groups[key]=group;
 }
 const materials={stone,concrete,glass:panes,metal:new T.MeshStandardMaterial({color:0xaebcc0,roughness:.38,metalness:.42})};
 const parts=PRPG.changeupMassingPlan(length,width,height);
 // Keep the shared near/far geometry, but batch repeated terrace members:
 // the prior fallback drew each post and rail separately (~145 extra calls).
 for(const part of parts){
  if(part.role==="terrace-top-rail"||part.role==="terrace-rail-post")continue;
  const mesh=volume(groups[part.group],part.x,part.y,part.z,part.w,part.h,part.d,materials[part.material]);
  mesh.name=part.role;
 }
 for(const role of ["terrace-top-rail","terrace-rail-post"]){
  const members=parts.filter(p=>p.role===role);
  if(!members.length)continue;
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),materials.metal,members.length);
  const matrix=new T.Matrix4();
  members.forEach((p,i)=>{
   matrix.makeScale(p.w,p.h,p.d);
   matrix.setPosition(p.x,p.y+p.h/2,p.z);
   mesh.setMatrixAt(i,matrix);
  });
  mesh.instanceMatrix.needsUpdate=true;
  mesh.computeBoundingBox();mesh.computeBoundingSphere();
  mesh.name=role;groups.roof.add(mesh);
 }
 const sign=document.createElement('canvas');sign.width=512;sign.height=64;
 const ctx=sign.getContext('2d');
 ctx.fillStyle='#d9e4e9';ctx.fillRect(0,0,512,64);
 ctx.strokeStyle='#385e77';ctx.lineWidth=6;ctx.strokeRect(3,3,506,58);
 ctx.font='bold 44px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#173b55';ctx.fillText('CHANGeUP GROUND',256,34);
 const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;
 const signMaterial=new T.MeshStandardMaterial({map,roughness:.8});
 for(const side of [-1,1]){
  const panel=new T.Mesh(new T.PlaneGeometry(12,1.5),signMaterial);
  panel.position.set(-side*(length/2-7),height*.869,side*(width/2+.04));
  panel.rotation.y=side===1?0:Math.PI;landmark.add(panel);
 }
 return landmark;
}

// A continuous material around corners keeps the apparent width of the glazing grid.
function landmarkGlazing(T, colors, horizontalBands){
 const pane=document.createElement('canvas');pane.width=96;pane.height=96;
 const ctx=pane.getContext('2d'),gradient=ctx.createLinearGradient(0,0,12,96);
 colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
 ctx.fillStyle='#314e59';ctx.fillRect(0,0,2,96);
 for(let i=0;i<horizontalBands;i++){
  const y=96*i/horizontalBands;
  ctx.fillStyle='#2c454e';ctx.fillRect(0,y,96,3);
  ctx.fillStyle='#c1cfd0';ctx.fillRect(0,y+3,96,1);
 }
 const map=new T.CanvasTexture(pane);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.MeshStandardMaterial({map,roughness:.32,side:T.DoubleSide});
}

// Existing schematic porch: columns contact rendered DEM, not surveyed thresholds.
PRPG.libraryColumnPlan=function libraryColumnPlan(entry,height,ground,floor){
 if(!entry||!Number.isFinite(entry.length)||entry.length<10||entry.length>31||!Number.isFinite(height)||height<1||!Number.isFinite(floor)||typeof ground!=="function")return [];
 if(!Array.isArray(entry.a)||![...entry.a,entry.dx,entry.dz,entry.nx,entry.nz].every(Number.isFinite))return [];
 const top=height-.65;
 return [.08,.29,.50,.71,.92].flatMap(t=>{
  const x=entry.a[0]+entry.dx*t+entry.nx*3.25,z=entry.a[1]+entry.dz*t+entry.nz*3.25;
  const samples=[[x,z],...Array.from({length:8},(_,i)=>[x+.19*Math.cos(i*Math.PI/4),z+.19*Math.sin(i*Math.PI/4)])].map(p=>ground(...p)-floor);
  if(!samples.every(Number.isFinite))return [];
  const bottom=Math.min(...samples)-.02;
  if(top-bottom<.05)return [];
  return [{x,z,bottom,top,terrainMin:Math.min(...samples),terrainMax:Math.max(...samples)}];
 });
};
PRPG.addLibraryExterior=function(T,shell,ring,height,ground,floor){
 const rotunda=new T.Group();rotunda.name='library-curved-curtain-wall';
 const glass=landmarkGlazing(T,['#749ea6','#467983','#295c68','#21444e'],5);
 const stone=new T.MeshStandardMaterial({color:0xd5d8d5,roughness:.82,side:T.DoubleSide});
 const soffit=new T.MeshStandardMaterial({color:0x8c9290,roughness:.76,side:T.DoubleSide});
 const {arcs,entry}=PRPG.libraryFacadeEdges(ring);
 function strip(group,edges,material,profile){
  const vertices=[],uv=[];let offset=0;
  for(const edge of edges){
   const {a,b,nx,nz,length}=edge;
   if(length<.01)continue;
   const point=(p,[projection,y])=>[p[0]+nx*projection,y,p[1]+nz*projection];
   for(let i=1;i<profile.length;i++){
    const low=profile[i-1],high=profile[i];
    vertices.push(...point(a,low),...point(b,low),...point(b,high),
     ...point(a,low),...point(b,high),...point(a,high));
    const u=offset/1.65,v=(offset+length)/1.65,l=low[1]/4,h=high[1]/4;
    uv.push(u,l,v,l,v,h,u,l,v,h,u,h);
   }
   offset+=length;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  group.add(new T.Mesh(geo,material));
 }
 // Trace the two curved glass sections of the OSM footprint, extending the roof
 // beyond the aluminum mullions while leaving the mapped masonry wings intact.
 for(const arc of arcs){
  if(!arc.length)continue;
  strip(rotunda,arc,glass,[[.14,1.4],[.14,height-.12]]);
  strip(rotunda,arc,soffit,[[0,height-.35],[1.65,height+.25],[1.65,height+.56],[0,height+.56]]);
 }
 shell.add(rotunda);
 if(entry.length<10||entry.length>31)return;
 const porch=new T.Group();porch.name='library-columned-entrance';
 strip(porch,[entry],glass,[[.12,.10],[.12,height-.65]]);
 strip(porch,[entry],stone,[[0,height-.67],[3.6,height-.67],[3.6,height-.25],[0,height-.25]]);
 const columns=PRPG.libraryColumnPlan(entry,height,ground,floor);
 porch.userData={schematic:true,source:"https://libguides.postech.ac.kr/tour",columns,bridgeEntranceModeled:false};
 const pole=new T.CylinderGeometry(.15,.19,1,10);
 for(const p of columns){
  const column=new T.Mesh(pole,stone);column.name="library-dem-column";
  column.scale.y=p.top-p.bottom;
  column.position.set(p.x,(p.top+p.bottom)/2,p.z);
  porch.add(column);
 }
 shell.add(porch);
};


// Official POSTECH brochure map_116.jpg: vertical glazed atrium below a
// single sloping glazed roof, burgundy mullions and pale granite base.
// Dimensions, number of bays and placement are schematic; no photo pixels.
PRPG.studentUnionAtriumPlan=function(height){
 if(!Number.isFinite(height)||height<8.5)return null;
 const half=4.05,low=2.8,eave=5.95,top=Math.min(8.35,height-.2),front=2.05,back=.35;
 const left=-half,right=half,bays=8,roofCourses=4,wallCourses=2;
 const point=(x,y,z)=>[x,y,z];
 const faces=[
  [point(left,low,front),point(right,low,front),point(right,eave,front),point(left,eave,front)],
  [point(left,eave,front),point(right,eave,front),point(right,top,back),point(left,top,back)]
 ];
 const bars=[],add=(a,b)=>bars.push({a,b});
 for(let i=0;i<=bays;i++){
  const x=left+(right-left)*i/bays;
  add(point(x,low,front),point(x,eave,front));
  add(point(x,eave,front),point(x,top,back));
 }
 for(let i=0;i<=wallCourses;i++){
  const y=low+(eave-low)*i/wallCourses;
  add(point(left,y,front),point(right,y,front));
 }
 for(let i=1;i<=roofCourses;i++){
  const t=i/roofCourses,y=eave+(top-eave)*t,z=front+(back-front)*t;
  add(point(left,y,z),point(right,y,z));
 }
 // Brochure shows a framed lower entry distinct from the upper curtain wall.
 // Divisions and transom height are approximate; no dimensions are surveyed.
 const entryBars=[],entryHalf=3.35,entryBottom=.21,entryTop=2.51,entryFront=2.38;
 for(let i=0;i<=4;i++){
  const x=-entryHalf+2*entryHalf*i/4;
  entryBars.push({a:point(x,entryBottom,entryFront),b:point(x,entryTop,entryFront)});
 }
 entryBars.push({a:point(-entryHalf,1.95,entryFront),b:point(entryHalf,1.95,entryFront)});
 return {faces,bars,entryBars,schematic:true,reference:"https://postech-brochure.com/img/map_116.jpg"};
};
// Shared schematic frontage transform for runtime and offline Blender.
PRPG.studentUnionPlacement=function(ring){
 if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return null;
 const edge=ring.map((a,i)=>[a,ring[(i+1)%ring.length]]).filter(([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1])>.01).reduce((best,pair)=>{
  const score=([a,b])=>Math.hypot((a[0]+b[0])/2+196,(a[1]+b[1])/2-240);
  return !best||score(pair)<score(best)?pair:best;
 },null);
 if(!edge)return null;
 const [a,b]=edge,angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
 const center=[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const inward=(center[0]+195)*(-Math.sin(angle))+(center[1]-252)*Math.cos(angle);
 return {center,angle,side:inward<0?1:-1};
};

// Official brochure map_116 shows exterior stairs, a pale stone landing,
// rails and a sloping strip on the viewer's right. No surveyed dimensions.
// Stage a portal/arrival candidate against the actual DEM; never move the
// existing shell, alter terrain, or infer real accessibility from this fit.
PRPG.studentUnionArrivalPlan=function(ring,height,baseY,ground){
 const placement=PRPG.studentUnionPlacement(ring),portal=PRPG.studentUnionAtriumPlan(height);
 if(!placement||!portal||!Number.isFinite(baseY)||typeof ground!=="function")return null;
 const {center,angle,side}=placement,c=Math.cos(angle),s=Math.sin(angle);
 // Viewer-right and outward; invariant under reversal of the selected edge.
 const point=(x,z)=>[center[0]+side*(c*x-s*z),center[1]+side*(s*x+c*z)];
 const bottom=Math.min(...portal.entryBars.flatMap(b=>[b.a[1],b.b[1]]));
 const front=Math.max(...portal.entryBars.flatMap(b=>[b.a[2],b.b[2]]));
 const roof=Math.max(...portal.faces.flat().map(p=>p[1]));
 const sampled=(x0,x1,z0,z1)=>{
  const values=[];
  for(let i=0,n=Math.max(1,Math.ceil((x1-x0)*2));i<=n;i++)
   for(let j=0,m=Math.max(1,Math.ceil((z1-z0)*2));j<=m;j++)
    values.push(ground(...point(x0+(x1-x0)*i/n,z0+(z1-z0)*j/m)));
  return values.every(Number.isFinite)?{min:Math.min(...values),max:Math.max(...values)}:null;
 };
 const door=sampled(-3.35,3.35,front,front+.1);
 const landing=sampled(-3.35,3.35,front,front+1.2);
 const approach=sampled(-3.35,1.55,front+7.2,front+7.3);
 if(!door||!landing||!approach)return null;
 const threshold=Math.max(baseY+bottom,landing.max+.14),lift=threshold-(baseY+bottom);
 const rise=threshold-(approach.max+.04),run=6;
 const report={scope:"visual-candidate-only",schematic:true,reference:portal.reference,
  documented:["broad exterior stairs","pale stone landing","metal rails","right-side sloping strip"],
  estimated:["orientation","elevations","widths","stair count","ramp geometry"],
  doorGround:door,landingGround:landing,approachGround:approach,
  currentThreshold:baseY+bottom,buriedM:Math.max(0,door.max-baseY-bottom),
  threshold,lift,rise,front,placement,status:"blocked",reason:null,proposal:null};
 if(lift>3||roof+lift>height-.15){report.reason="roof-or-lift-limit";return report;}
 if(rise<.16||rise>3){report.reason="approach-rise-out-of-range";return report;}
 const count=Math.ceil(rise/.17),depth=run/count;
 if(depth<.25||depth>.95){report.reason="tread-depth-out-of-range";return report;}
 const treads=[];
 for(let i=0;i<count;i++){
  const z0=front+1.2+i*depth,z1=z0+depth,top=threshold-i*rise/count;
  const g=sampled(-3.35,1.55,z0,z1);
  if(!g)return null;
  if(g.max>top-.025){report.reason="terrain-intersects-treads";return report;}
  treads.push({center:point(-.9,(z0+z1)/2),width:4.9,depth,top,bottom:g.min-.08});
 }
 // Straight ramp feasibility is independent of the stair fit. A rejected
 // ramp never becomes an implicit claim that the real route is accessible.
 const rampEnd=sampled(1.65,3.15,front+7.2,front+7.3);
 if(!rampEnd)return null;
 const rampRise=threshold-rampEnd.max-.04,rampSlope=rampRise/run;
 let rampClear=rampRise>=0&&rampSlope<=1/12;
 for(let i=0;i<12;i++){
  const z0=front+1.2+i*.5,z1=z0+.5,g=sampled(1.65,3.15,z0,z1);
  if(!g)return null;
  if(g.max>threshold-(i+1)*rampRise/12-.025)rampClear=false;
 }
 report.status="candidate";
 report.proposal={treads,landing:{center:point(0,front+.6),width:6.7,depth:1.2,top:threshold,bottom:landing.min-.08},
  rampFit:rampClear,rampSlope,ramp:rampClear?{innerLeft:point(1.65,front+1.2),innerRight:point(3.15,front+1.2),outerLeft:point(1.65,front+7.2),outerRight:point(3.15,front+7.2),top:threshold,end:threshold-rampRise}:null};
 return report;
};

// Preview only: mapped entrance/footway support the existing frontage, but
// neither OSM nor the brochure provides a surveyed finished-floor elevation.
PRPG.studentUnionUpperGradePlan=function(ring,height,baseY,ground,node){
 const arrival=PRPG.studentUnionArrivalPlan(ring,height,baseY,ground);
 if(!arrival||!node||node.osm!==1494285192||node.k!=="entrance"||
    !Array.isArray(node.c)||node.c.length!==2||!node.c.every(Number.isFinite))return null;
 const {center,angle,side}=arrival.placement,c=Math.cos(angle),s=Math.sin(angle);
 const dx=node.c[0]-center[0],dz=node.c[1]-center[1];
 const along=dx*c+dz*s,outward=side*(-dx*s+dz*c);
 const area=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1]},0);
 if(Math.abs(area)<.01||side!==-Math.sign(area)||Math.abs(along)>3.35||outward<2.38||outward>8)return null;
 if(arrival.lift<.5||arrival.lift>6)return null;
 const original=PRPG.studentUnionAtriumPlan(height),top=Math.max(...original.faces.flat().map(p=>p[1]));
 // Preserve the full lower entry and its granite base. Fit only the upper
 // glazing into the existing shell roof envelope; no terrain/collision edits.
 const cap=Math.min(top,height-.20-arrival.lift),scale=(cap-2.8)/(top-2.8);
 if(scale<.60||scale>1)return null;
 const point=([x,y,z])=>[x,y<=2.8?y:2.8+(y-2.8)*scale,z];
 const plan={...original,faces:original.faces.map(face=>face.map(point)),
  bars:original.bars.map(({a,b})=>({a:point(a),b:point(b)}))};
 return {scope:"upper-grade-preview-only",schematic:true,reference:original.reference,
  entranceOsm:node.osm,alongM:along,outwardM:outward,lift:arrival.lift,
  threshold:arrival.threshold,topWorld:baseY+arrival.lift+cap,upperScale:scale,
  stairStatus:"unverified-dem-does-not-establish-stairs",plan};
};
// Brochure map_116 shows stone entry stairs, rails and a separate sloping
// strip. This candidate fits only the game DEM to the mapped entrance node;
// real stair count, materials dimensions and accessibility are unverified.
PRPG.studentUnionUpperArrivalPlan=function(ring,height,baseY,ground,node){
 const grade=PRPG.studentUnionUpperGradePlan(ring,height,baseY,ground,node);
 if(!grade)return null;
 const {center,angle,side}=PRPG.studentUnionPlacement(ring),c=Math.cos(angle),s=Math.sin(angle);
 const point=(x,z)=>[center[0]+side*(c*x-s*z),center[1]+side*(s*x+c*z)];
 const front=2.38,end=grade.outwardM,threshold=grade.threshold;
 const report={scope:"upper-arrival-preview-only",schematic:true,reference:grade.reference,
  status:"blocked",reason:null,threshold,end,parts:[],stairCount:0};
 const reject=reason=>({...report,reason,parts:[],stairCount:0});
 if(end-front<1.2)return reject("insufficient-landing-length");
 const sample=(x0,x1,z0,z1)=>{
  let min=Infinity,max=-Infinity;
  const nx=Math.max(1,Math.ceil((x1-x0)*4)),nz=Math.max(1,Math.ceil((z1-z0)*4));
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   const y=ground(...point(x0+(x1-x0)*i/nx,z0+(z1-z0)*j/nz));
   if(!Number.isFinite(y))return null;min=Math.min(min,y);max=Math.max(max,y);
  }return {min,max};
 };
 const edge=sample(-3.35,3.35,end,end+.1);
 if(!edge)return reject("missing-terrain");
 const rise=threshold-edge.max;
 report.edgeGround=edge;report.approachRiseM=rise;report.approachCrossfallM=edge.max-edge.min;
 if(rise<.025||rise>1.2||edge.max-edge.min>.25)return reject("approach-height-out-of-range");
 const steps=Math.max(1,Math.ceil(rise/.17)),riser=rise/steps;
 const landingEnd=steps===1?end:front+1.2;
 const depth=steps===1?0:(end-landingEnd)/(steps-1);
 if(steps>1&&(depth<.30||depth>.95||riser<.10))return reject("tread-dimensions-out-of-range");
 const add=(z0,z1,top)=>{
  const g=sample(-3.35,3.35,z0,z1);
  if(!g||g.max>top-.02||top-g.min>1.2)return false;
  report.parts.push({center:point(0,(z0+z1)/2),width:6.7,depth:z1-z0,top,bottom:g.min-.06});
  return true;
 };
 if(!add(front,landingEnd,threshold))return reject("landing-terrain-conflict");
 for(let i=1;i<steps;i++)if(!add(landingEnd+(i-1)*depth,landingEnd+i*depth,threshold-i*riser))return reject("tread-terrain-conflict");
 report.status="candidate";report.stairCount=steps-1;report.finalStepM=riser;
 return report;
};
// Preview-only instanced stone surfaces, using the existing arrival tread
// rendering convention. No source photo pixels, runtime or collision change.
PRPG.studentUnionUpperArrivalPreview=function(T,report,placement){
 if(!report||report.status!=="candidate"||!report.parts.length)return null;
 const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xc6b9ad,roughness:.94}),report.parts.length);
 const pose=new T.Object3D();
 report.parts.forEach((t,i)=>{
  pose.position.set(t.center[0],(t.top+t.bottom)/2,t.center[1]);
  pose.rotation.y=-placement.angle;pose.scale.set(t.width,t.top-t.bottom,t.depth);
  pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
 });
 mesh.instanceMatrix.needsUpdate=true;mesh.name="student-union-upper-arrival-preview";
 return mesh;
};

// Narrow visual stone connector to a mapped pedestrian way at the entrance.
// Uses the existing upper-grade fit, OSM coordinates and terrain sampler.
// This is not the documented stair geometry or an accessibility assessment.
PRPG.studentUnionPathLandingPlan=function(ring,height,baseY,ground,node,roads){
 const grade=PRPG.studentUnionUpperGradePlan(ring,height,baseY,ground,node);
 if(!grade)return null;
 const {center,angle,side}=PRPG.studentUnionPlacement(ring),c=Math.cos(angle),s=Math.sin(angle);
 const point=(x,z)=>[center[0]+side*(c*x-s*z),center[1]+side*(s*x+c*z)];
 const front=2.38,end=grade.outwardM,mid=side*grade.alongM,half=.8;
 const report={scope:"mapped-path-landing-preview-only",schematic:true,reference:grade.reference,
  status:"blocked",reason:null,entranceOsm:node.osm,roadIds:[],vertices:[],skirtVertices:[],widthM:2*half,lengthM:end-front};
 const reject=reason=>({...report,reason,vertices:[]});
 if(end-front<1.2||Math.abs(mid)+half>3.35)return reject("portal-envelope");
 // Only an OSM surface footway/path/pedestrian way with this actual node
 // coordinate as a vertex qualifies. Nearby but disconnected roads do not.
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const segments=[];
 for(const road of Array.isArray(roads)?roads:[]){
  if(!Number.isInteger(road.osm)||road.tu||! /^(footway|path|pedestrian)$/.test(road.t)||!Array.isArray(road.p))continue;
  for(let i=0;i<road.p.length;i++){
   const a=road.p[i];if(!valid(a)||Math.hypot(a[0]-node.c[0],a[1]-node.c[1])>.05)continue;
   for(const j of [i-1,i+1]){
    const b=road.p[j];if(!valid(b)||Math.hypot(b[0]-a[0],b[1]-a[1])<.05)continue;
    segments.push({a,b,osm:road.osm,width:road.t==="pedestrian"?4:2});
   }
  }
 }
 report.roadIds=[...new Set(segments.map(v=>v.osm))].sort((a,b)=>a-b);
 if(!segments.length)return reject("no-mapped-surface-path");
 const distance=(p,{a,b})=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);
 };
 const nx=Math.ceil(2*half/.20),nz=Math.ceil((end-front)/.20),grid=[];
 let maxFill=0,maxGrade=0;
 for(let j=0;j<=nz;j++){
  const t=j/nz,z=front+(end-front)*t,row=[];
  for(let i=0;i<=nx;i++){
   const x=mid-half+2*half*i/nx,p=point(x,z),g=ground(...p),start=ground(...point(x,front));
   if(!Number.isFinite(g)||!Number.isFinite(start))return reject("missing-terrain");
   if(j===nz&&!segments.some(seg=>distance(p,seg)<=seg.width/2-.05))return reject("path-seam-outside-road");
   // The existing draped walking ribbon uses +.10m; offset an extra cm
   // at the seam to avoid coincident surfaces. The sill stays flat.
   const y=g+.11+(1-t)*(grade.threshold-start-.11);
   if(y-g<.02||y-g>.8)return reject("fill-out-of-range");
   maxFill=Math.max(maxFill,y-g);
   const v=[p[0],y,p[1]];
   for(const q of [row[i-1],grid[j-1]?.[i]]){
    if(q)maxGrade=Math.max(maxGrade,Math.abs(v[1]-q[1])/Math.hypot(v[0]-q[0],v[2]-q[2]));
   }
   row.push(v);
  }grid.push(row);
 }
 if(maxGrade>.35)return reject("visual-grade-limit");
 const vertices=[];
 let minTriangleClearance=Infinity,triangleSamples=0;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
  // Upward-facing stone surfaces in world X/Z, including reversed OSM rings.
  // A centroid-only check misses terrain ridges crossing a triangle edge.
  for(const tri of [[a,c,b],[a,d,c]]){
   const [u,v,w]=tri;
   const n=Math.max(1,Math.ceil(Math.max(...[[u,v],[v,w],[w,u]].map(([p,q])=>Math.hypot(p[0]-q[0],p[2]-q[2])))/.05));
   for(let k=0;k<=n;k++)for(let l=0;l<=n-k;l++){
    const p=u.map((x,i)=>x+(v[i]-x)*k/n+(w[i]-x)*l/n);
    const g=ground(p[0],p[2]);
    if(!Number.isFinite(g)||p[1]-g<.02)return reject("triangle-terrain-conflict");
    minTriangleClearance=Math.min(minTriangleClearance,p[1]-g);triangleSamples++;
   }
   vertices.push(...tri.flat());
  }
 }
 // Close the two exposed longitudinal edges, without altering the
 // mapped road or sill seam. Reuse exact top vertices; the lower edge
 // is buried under the terrain sampled every <= 5 cm. Schematic only.
 const skirtVertices=[];
 for(const i of [0,nx])for(let j=0;j<nz;j++){
  const a=grid[j][i],b=grid[j+1][i];
  const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.05));
  let low=Infinity;
  for(let k=0;k<=n;k++){
   const t=k/n,g=ground(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t);
   if(!Number.isFinite(g))return reject("missing-skirt-terrain");
   low=Math.min(low,g);
   if(a[1]+(b[1]-a[1])*t-g<.02)return reject("skirt-top-terrain-conflict");
  }
  low-=.04;
  const c=[b[0],low,b[2]],d=[a[0],low,a[2]];
  for(const tri of (i===0?[[a,d,c],[a,c,b]]:[[a,c,d],[a,b,c]]))
   skirtVertices.push(...tri.flat());
 }
 return {...report,status:"candidate",maxFillM:maxFill,maxVisualGrade:maxGrade,minTriangleClearanceM:minTriangleClearance,triangleSamples,vertices,skirtVertices};
};
PRPG.studentUnionPathLandingPreview=function(T,report){
 if(!report||report.status!=="candidate"||!report.vertices.length)return null;
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(report.vertices.concat(report.skirtVertices||[]),3));
 geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xc6b9ad,roughness:.94,side:T.DoubleSide}));
 mesh.name="student-union-mapped-path-landing-preview";
 return mesh;
};

PRPG.studentUnionUpperGradePreview=function(T,ring,height,baseY,ground,node){
 const grade=PRPG.studentUnionUpperGradePlan(ring,height,baseY,ground,node);
 if(!grade)return null;
 const group=studentUnionEntry(T,ring,height,grade);
 group.name="student-union-upper-grade-preview";group.userData.grade=grade;
 return group;
};

function studentUnionEntry(T,ring,height,grade=null){
 const entrance=new T.Group();entrance.name='student-union-glazed-portal';
 const placement=PRPG.studentUnionPlacement(ring);if(!placement)return entrance;
 const {center,angle,side}=placement;
 entrance.position.set(center[0],grade?.lift??0,center[1]);
 entrance.rotation.y=-angle;
 const glass=landmarkGlazing(T,['#716c70','#434650','#29343e'],3);
 const trim=new T.MeshStandardMaterial({color:0x785d65,roughness:.76});
 function slab(w,h,d,y,z,material){
  const part=new T.Mesh(new T.BoxGeometry(w,h,d),material);
  part.position.set(0,y,side*z);entrance.add(part);
 }
 const stone=new T.MeshStandardMaterial({color:0xcbb8aa,roughness:.9});
 slab(8.3,2.8,2.2,1.40,1.12,stone);
 slab(6.7,2.3,.14,1.36,2.28,glass);
 const plan=grade?.plan??PRPG.studentUnionAtriumPlan(height);
 if(!plan)return entrance;
 const surface=new T.MeshStandardMaterial({color:0x788990,roughness:.28,metalness:.12,side:T.DoubleSide});
 // The roof appears lighter than the vertical glazing in the brochure.
 // This is a stylized PBR tint, not a measured optical specification.
 const roofGlass=new T.MeshStandardMaterial({color:0xb1bcc0,roughness:.34,metalness:.08,side:T.DoubleSide});
 const vertices=plan.faces.flatMap(face=>face.flatMap(([x,y,z])=>[x,y,side*z]));
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
 geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);geo.computeVertexNormals();
 geo.addGroup(0,6,0);geo.addGroup(6,6,1);
 const atrium=new T.Mesh(geo,[surface,roofGlass]);atrium.name="student-union-sloped-glazing";
 atrium.userData={schematic:true,reference:plan.reference};entrance.add(atrium);
 // Reuse the existing instanced pipe transform pattern, with square mullions.
 const bars=plan.bars.concat(plan.entryBars);
 const mullions=new T.InstancedMesh(new T.BoxGeometry(.075,1,.075),trim,bars.length);
 const transform=new T.Object3D(),up=new T.Vector3(0,1,0);
 for(let i=0;i<bars.length;i++){
  const {a,b}=bars[i],start=new T.Vector3(a[0],a[1],side*a[2]),end=new T.Vector3(b[0],b[1],side*b[2]);
  const direction=end.clone().sub(start);
  transform.position.copy(start).add(end).multiplyScalar(.5);
  transform.scale.set(1,direction.length(),1);transform.quaternion.setFromUnitVectors(up,direction.normalize());
  transform.updateMatrix();mullions.setMatrixAt(i,transform.matrix);
 }
 mullions.name="student-union-atrium-mullions";mullions.instanceMatrix.needsUpdate=true;entrance.add(mullions);
 entrance.userData.architectureReference={url:plan.reference,documented:["vertical glazed atrium","sloping glazed roof","burgundy mullions","pale stone base","framed lower entry"],schematic:["dimensions","bay counts","mapped edge placement"]};
 return entrance;
}
