/* SNU indexed BuildingGeometry.shell adapter. Generic OSM-based facade treatment;
   reviewed photo-derived profiles are opt-in and never inferred from candidate metadata. */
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
 if (base.frontage === "residential") Object.assign(base,{bay:3.1,windowWidth:.60,windowHeight:.57});
 if (base.frontage === "ribbon") Object.assign(base,{bay:3.8,windowWidth:.94,windowHeight:.48});
 if (base.frontage === "shopfront") Object.assign(base,{bay:4.4,windowWidth:.82,windowHeight:.70});
 if (base.frontage === "curtain") Object.assign(base,{bay:2.7,windowWidth:.96,windowHeight:.87});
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
   paint.drawImage(cv,0,0);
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
   if(profile.frontage==="ribbon" || profile.frontage==="curtain"){
     paint.fillStyle="#546976";
     paint.fillRect(0,y+H+6,256,Math.max(4,(256-y-H)*.45));
     paint.fillStyle="#ccdadb";
     paint.fillRect(x+W*.25,y,2,H);
     paint.fillRect(x+W*.75,y,2,H);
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
 if (b.c && (b.osm === 135973505 || b.osm === 136189133)) {
   const name = b.osm === 135973505 ? "student-union-clock-tower" : "admin-clock-tower";
   mesh.add(walkwayClockTower(T, b.c, height, name));
 }

 // POSTECH university blog, article 42786. Setbacks and heights are approximate.
 if (b.osm === 942763731 && ring.length === 4) {
   mesh.add(changeupLandmark(T, ring, height));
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
 ctx.fillStyle = "#eee9d9";
 ctx.beginPath(); ctx.arc(0, 0, 62, 0, 2 * Math.PI); ctx.fill();
 ctx.fillStyle = "#343e42";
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

function changeupLandmark(T, ring, height) {
 const [a, b, c] = ring;
 const length = Math.hypot(b[0]-a[0], b[1]-a[1]);
 const width = Math.hypot(c[0]-b[0], c[1]-b[1]);
 const upper = new T.Group();
 upper.name = "changeup-stepped-roof";
 upper.position.set((a[0]+c[0])/2, height, (a[1]+c[1])/2);
 upper.rotation.y = -Math.atan2(b[1]-a[1], b[0]-a[0]);
 // One original repeating pane texture for both clerestories.
 const pane = document.createElement("canvas");
 pane.width = 64;
 pane.height = 128;
 const ctx = pane.getContext("2d");
 const reflection = ctx.createLinearGradient(0, 0, 12, 128);
 reflection.addColorStop(0, "#b8cfd6");
 reflection.addColorStop(.52, "#799eae");
 reflection.addColorStop(1, "#486e80");
 ctx.fillStyle = reflection;
 ctx.fillRect(0, 0, 64, 128);
 ctx.fillStyle = "#49636e";
 ctx.fillRect(0, 0, 2, 128);
 ctx.fillRect(0, 100, 64, 2);
 const paneMap = new T.CanvasTexture(pane);
 paneMap.wrapS = T.RepeatWrapping;
 paneMap.colorSpace = T.SRGBColorSpace;
 const glazing = new T.MeshStandardMaterial({map:paneMap, roughness:.36});
 const fascia = new T.MeshStandardMaterial({color:0xe3e4df, roughness:.8});
 for (const [offset, span, depth, rise] of [[-.23,.32,.50,3.9],[.16,.40,.60,4.7]]) {
   const wall = new T.Mesh(new T.BoxGeometry(length*span, rise, width*depth), glazing);
   const uv = wall.geometry.attributes.uv;
   const normals = wall.geometry.attributes.normal;
   for (let i = 0; i < uv.count; i++) {
     const faceWidth = Math.abs(normals.getX(i)) > .5 ? width*depth : length*span;
     uv.setX(i, uv.getX(i)*Math.max(1, Math.round(faceWidth/1.65)));
   }
   wall.position.set(length*offset, rise/2, 0);
   const cap = new T.Mesh(new T.BoxGeometry(length*span, 1.2, width*depth), fascia);
   cap.position.set(length*offset, rise+.6, 0);
   upper.add(wall, cap);
 }
 // The architect's site plan and exterior photographs show the entry support
 // beneath the floating volume. Its section and longitudinal offset are approximate.
 // https://c3globe.com/posco-changeup-ground-by-unsangdong-architects/
 const landmark = new T.Group();
 landmark.name = "changeup-ground";
 landmark.add(upper);
 const centerX = (a[0]+c[0])/2, centerZ = (a[1]+c[1])/2;
 let entryEdge, best = -Infinity;
 for (let i=0; i<4; i++) {
   const start = ring[i], end = ring[(i+1)%4];
   const dx = (start[0]+end[0])/2-centerX, dz = (start[1]+end[1])/2-centerZ;
   const score = (dx-dz)/Math.max(.001,Math.hypot(dx,dz));
   if (score > best) { best=score; entryEdge=[start,end]; }
 }
 const [nw,se] = entryEdge.sort((p,q)=>p[0]-q[0]);
 const dx=se[0]-nw[0], dz=se[1]-nw[1], angle=Math.atan2(dz,dx);
 const rise=height*.38;
 const pier=new T.Mesh(new T.BoxGeometry(1.7,rise,1.3),
   new T.MeshStandardMaterial({color:0xb9bdbe,roughness:.84}));
 pier.name="changeup-entrance-pier";
 pier.rotation.y=-angle;
 pier.position.set(nw[0]+.59*dx+.5*Math.sin(angle),rise/2,nw[1]+.59*dz-.5*Math.cos(angle));
 landmark.add(pier);
 return landmark;
}
