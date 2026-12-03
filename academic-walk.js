// Fit local surfaces to the same DEM triangles used by streets and terrain.
PRPG.addLandmarkSurface=function(T,scene,D,ground,ring,name,material,offset){
 return PRPG.addLandmarkSurfaces(T,scene,D,ground,[ring],name,material,offset);
};
PRPG.addLandmarkSurfaces=function(T,scene,D,ground,rings,name,material,offset){
 if(!rings.length)return;
 const triangles=rings.flatMap(ring=>{
  const outline=ring.map(([x,z])=>new T.Vector2(x,-z));
  return T.ShapeUtils.triangulateShape(outline,[]).flatMap(face=>face.flatMap(i=>[outline[i].x,0,-outline[i].y]));
 });
 const vertices=PRPG.drapeRoadTriangles(triangles,D,ground,offset);
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 PRPG.worldUV(T,geo,2.51);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,material);mesh.name=name;scene.add(mesh);
};

/* Campus sculpture and Nobel, modeled from the supplied campus photographs. */
function makeNobel(T) {
 const cat=new T.Group();cat.name='nobel-cat';
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#877660';ctx.fillRect(0,0,256,128);
 for(let i=0;i<5600;i++){
  const x=i*137.508%256,y=i*19.713%128;
  ctx.fillStyle=['#51443a88','#b7a58a95','#d6bd8c75','#3d352969'][i%4];
  ctx.fillRect(x,y,1,1+i%4);
 }
 ctx.strokeStyle='#3e352b';ctx.lineWidth=7;
 for(let y=8;y<128;y+=16){
  ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(75,y+16,170,y-16,256,y);ctx.stroke();
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const tabby=new T.MeshStandardMaterial({map,roughness:1});
 const white=new T.MeshStandardMaterial({color:0xe6ded0,roughness:1});
 const pink=new T.MeshStandardMaterial({color:0x976f6a,roughness:.86});
 const iris=new T.MeshStandardMaterial({color:0xb8a450,roughness:.33});
 const pupil=new T.MeshStandardMaterial({color:0x160e0c,roughness:.31});
 const sphere=new T.SphereGeometry(1,16,12);
 function oval(parent,mat,x,y,z,w,h,d) {
  const mesh=new T.Mesh(sphere,mat);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
 }
 oval(cat,tabby,0,.32,0,.117,.142,.269);
 oval(cat,tabby,0,.35,.17,.105,.137,.121);
 oval(cat,white,0,.31,.237,.076,.101,.058);
 const head=new T.Group();head.position.set(0,.465,.237);cat.add(head);
 oval(head,tabby,0,0,0,.098,.083,.094);
 oval(head,white,0,-.048,.052,.065,.037,.053);
 oval(head,pink,0,-.026,.106,.017,.010,.008);
 for(const side of [-1,1]){
  const x=side*.061;
  const ear=new T.Mesh(new T.ConeGeometry(.046,.114,9),tabby);
  ear.position.set(x,.081,-.011);ear.rotation.z=-side*.29;head.add(ear);
  const inner=new T.Mesh(new T.ConeGeometry(.026,.070,7),pink);
  inner.position.set(x+side*.005,.084,.019);inner.rotation.z=-side*.29;head.add(inner);
  oval(head,iris,side*.052,.013,.079,.022,.014,.011);
  oval(head,pupil,side*.052,.013,.089,.006,.011,.003);
  oval(head,white,side*.026,-.038,.092,.031,.020,.022);
  const whiskers=[];
  for(let i=0;i<3;i++)whiskers.push(side*.041,-.039-i*.006,.108,side*(.126+i*.005),-.026-i*.020,.11);
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(whiskers,3));
  head.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xd8d0bc,transparent:true,opacity:.7})));
 }
 const legs=[];
 for(const z of [-.177,.162])for(const side of [-1,1]){
  const leg=new T.Group();leg.position.set(side*.072,.258,z);cat.add(leg);legs.push(leg);
  oval(leg,tabby,0,-.094,0,.046,.113,.047);
  oval(leg,white,0,-.218,.014,.039,.034,.054);
 }
 const tail=new T.Group();tail.position.set(0,.345,-.22);cat.add(tail);
 const line=new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.01,.08,-.14),
  new T.Vector3(.02,.20,-.23),new T.Vector3(.01,.32,-.237),new T.Vector3(-.03,.38,-.205)]);
 tail.add(new T.Mesh(new T.TubeGeometry(line,18,.024,8,false),tabby));
 return {cat,head,legs,tail};
}

PRPG.addAcademicWalk=function(T,scene,D,ground,solids) {
 const way=D.r.find(r=>r.osm===475012665);
 if(!way?.p?.length)return;
 // The university map locates the pedestal between Engineering 2 and 3.
 const [start,end]=[way.p[0],way.p.at(-1)];
 const length=Math.hypot(end[0]-start[0],end[1]-start[1]);
 if(length<10||length>50)return;
 const ux=(end[0]-start[0])/length,uz=(end[1]-start[1])/length;
 const point=(along,side)=>[start[0]+along*ux+side*uz,start[1]+along*uz-side*ux];
 const [lon,lat]=D.origin;
 const center=[(129.3216719-lon)*111320*Math.cos(lat*Math.PI/180),(lat-36.0121875)*110574];
 if(!PRPG.canStand(...center,.88,solids,D.bounds))return;
 const monument=new T.Group();monument.name='future-korean-scientist';
 monument.position.set(center[0],ground(...center)+.02,center[1]);monument.rotation.y=Math.atan2(ux,uz);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#858685';ctx.fillRect(0,0,128,128);
 let seed=79;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<13200;i++){
  ctx.fillStyle=['#4e514e','#b5b6af','#dad8cf','#696c69'][i%4];
  ctx.fillRect(random()*128,random()*128,1+i%2,1);
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const granite=new T.MeshStandardMaterial({map:texture,roughness:.97});
 function block(w,h,d,y){
  const part=new T.Mesh(new T.BoxGeometry(w,h,d),granite);part.position.y=y;monument.add(part);
 }
 block(.91,.13,.83,.065);block(.96,1.45,.88,.835);block(.82,.09,.74,1.605);
 const plate=document.createElement('canvas');plate.width=320;plate.height=128;
 const label=plate.getContext('2d');label.fillStyle='#37403d';label.fillRect(0,0,320,128);
 label.strokeStyle='#979c95';label.lineWidth=5;label.strokeRect(4,4,312,120);
 label.fillStyle='#e8e7dc';label.textAlign='center';label.font='bold 33px sans-serif';
 label.fillText('미래의 한국 과학자',160,54);label.fillText('(   ?   )',160,104);
 const map=new T.CanvasTexture(plate);map.colorSpace=T.SRGBColorSpace;
 const plaque=new T.Mesh(new T.PlaneGeometry(.75,.30),new T.MeshStandardMaterial({map}));
 plaque.rotation.y=Math.PI;plaque.position.set(0,1.275,-.442);monument.add(plaque);
 scene.add(monument);
 const [x,z]=center;
 solids.push({x0:x-.50,x1:x+.50,z0:z-.50,z1:z+.50});

 // The marked pedestal and its paved approach meet the engineering walk.
 const [px,pz]=center;
 const pad=[[-1.65,-1.62],[1.65,-1.62],[1.65,1.62],[-1.65,1.62]].map(([dx,dz])=>[px+dx,pz+dz]);
 PRPG.addLandmarkSurface(T,scene,D,ground,pad,'future-scientist-paving',
  new T.MeshStandardMaterial({color:0xd3c3ad,side:T.DoubleSide,roughness:.95}),.018);
 const approach=point(length*.77,0);
 const corridor=PRPG.drapedRoadRibbon([center,[px-1.25,pz+3.5],approach],2.35,D,ground,.045);
 const paving=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(corridor,3));
 paving.computeVertexNormals();
 scene.add(new T.Mesh(paving,new T.MeshStandardMaterial({color:0xc9c4ba,side:T.DoubleSide,roughness:.93})));
 const route=[[px-.9,pz+.98],[px-2,pz+3.3],point(length*.70,0),
  point(length*.56,-.25),approach,[px-.8,pz+3.7],[px+1.1,pz+1.32]]
  .filter(p=>PRPG.canStand(...p,.25,solids,D.bounds));
 if(route.length<2)return;
 const {cat,head,legs,tail}=makeNobel(T);
 const [cx,cz]=route[0];cat.position.set(cx,ground(cx,cz)+.19,cz);scene.add(cat);
 let target=1,phase=0,pause=0;
 return dt=>{
  const pos=cat.position,[x,z]=route[target],dx=x-pos.x,dz=z-pos.z,distance=Math.hypot(dx,dz);
  pause=Math.max(0,pause-dt);
  if(!pause&&distance<.09){target=(target+1)%route.length;pause=.65+(target%3)*.5;}
  if(!pause&&distance>=.09){
   const rotation=Math.atan2(dx,dz),turn=rotation-cat.rotation.y;
   cat.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*8);
   const step=Math.min(distance,.9*dt),nx=pos.x+dx/distance*step,nz=pos.z+dz/distance*step;
   if(PRPG.canStand(nx,nz,.25,solids,D.bounds)){
    phase+=dt*9;pos.set(nx,ground(nx,nz)+.19,nz);
   }else{target=(target+1)%route.length;pause=.3;}
  }
  legs.forEach((leg,i)=>{leg.rotation.x=pause?0:Math.sin(phase)*((i===0||i===3)?1:-1)*.38;});
  tail.rotation.y=.27*Math.sin(phase*.31);
  head.rotation.y=pause?.23*Math.sin(pause*2):0;
 };
};

// Naver JXNf91vPDp1ne382siEc6g (128 degrees): paired stone beds and clipped
// hedges beside the NW doors. Bed dimensions are estimates; the walkway endpoints are mapped.
function addStudentForecourt(T,scene,D,ground,building){
 const path=D.r.find(r=>r.osm===723355327)?.p;
 if(!path||path.length!==2)return;
 const connected=p=>building.p?.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.5);
 const entrance=path.find(connected),street=path.find(p=>!connected(p));
 if(!entrance||!street)return;
 const dx=street[0]-entrance[0],dz=street[1]-entrance[1],length=Math.hypot(dx,dz);
 if(length<10)return;
 const ux=dx/length,uz=dz/length;
 const forecourt=new T.Group();forecourt.name="student-union-forecourt";
 const levels=[[0,.48,0xa59286],[.48,.56,0xbca99d],[.56,1.04,0x43503b]];
 const vertices=[],colors=[];
 function point(side,along,rise){
  const x=entrance[0]+along*ux+side*uz,z=entrance[1]+along*uz-side*ux;
  return [x,ground(x,z)+rise,z];
 }
 function quad(a,b,c,d,color){
  for(const p of [a,b,c,a,c,d]){vertices.push(...p);colors.push(color.r,color.g,color.b);}
 }
 for(const side of [-1,1]){
  for(const [bottom,top,tint] of levels){
   const inset=bottom>.5?.13:bottom===0?.045:0;
   const lo=side*3.9-.94+inset,hi=side*3.9+.94-inset;
   const start=length*.22+inset,end=length*.75-inset;
   const corners=[[lo,start],[hi,start],[hi,end],[lo,end]];
   const color=new T.Color(tint);
   const base=corners.map(([s,a])=>point(s,a,bottom));
   const rim=corners.map(([s,a])=>point(s,a,top));
   quad(rim[0],rim[1],rim[2],rim[3],color);
   for(let i=0;i<4;i++)quad(base[i],base[(i+1)%4],rim[(i+1)%4],rim[i],color);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
 forecourt.add(new T.Mesh(geometry,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.94})));
 scene.add(forecourt);
}

PRPG.addStudentUnionPlaza=function(T,scene,D,ground,solids){
 const building=D.b.find(b=>b.osm===135973505);
 if(!building)return;
 addStudentForecourt(T,scene,D,ground,building);
 const center=[-195,252],radius=5;
 if(!PRPG.canStand(...center,radius,solids,D.bounds))return;
 const circle=r=>Array.from({length:48},(_,i)=>{
  const angle=i/48*Math.PI*2;
  return [center[0]+r*Math.cos(angle),center[1]+r*Math.sin(angle)];
 });
 const stone=new T.MeshStandardMaterial({color:0xc9c1b4,roughness:.93,side:T.DoubleSide});
 const pale=new T.MeshStandardMaterial({color:0xe1ddd4,roughness:.92,side:T.DoubleSide});
 PRPG.addLandmarkSurface(T,scene,D,ground,circle(radius),'academic-plaza-paving',stone,.22);
 PRPG.addLandmarkSurface(T,scene,D,ground,circle(4.6),'academic-plaza-inset',pale,.23);
 const sculpture=new T.Group();sculpture.name='science-inquiry-sculpture';
 sculpture.position.set(center[0],ground(...center)+.24,center[1]);
 const granite=new T.MeshStandardMaterial({color:0x86776c,roughness:1});
 const plinth=new T.Mesh(new T.CylinderGeometry(.46,.58,.59,10),granite);
 plinth.position.y=.295;sculpture.add(plinth);
 const globe=new T.Group();globe.position.y=1.58;globe.rotation.set(.27,.40,-.22);sculpture.add(globe);
 const bronze=new T.MeshStandardMaterial({color:0x554741,metalness:.58,roughness:.61,side:T.DoubleSide});
 const patina=new T.MeshStandardMaterial({color:0x3e635b,metalness:.47,roughness:.72});
 const bowl=new T.Mesh(new T.SphereGeometry(.99,36,18,0,Math.PI*2,Math.PI*.52,Math.PI*.48),bronze);
 globe.add(bowl);
 const ribs=new T.TorusGeometry(.984,.05,8,46);
 for(const [x,z] of [[0,0],[.55,.80],[.62,-.86]]){
  const frame=new T.Mesh(ribs,patina);frame.rotation.set(x,0,z);globe.add(frame);
 }
 const vane=new T.Mesh(new T.BoxGeometry(.36,1.43,.12),bronze);
 vane.rotation.z=-.40;vane.position.set(.15,.03,-.095);globe.add(vane);
 scene.add(sculpture);
 solids.push({x0:center[0]-.61,x1:center[0]+.61,z0:center[1]-.61,z1:center[1]+.61});
};

PRPG.addCampusMainGate=function(T,scene,D,ground,solids){
 // The main entrance aligns with the mapped Cheongam-ro barrier at the
 // transition from the public arterial into campus.
 const road=D.r.find(r=>r.osm===135513598);
 if(!road?.p?.length)return;
 const [lon,lat]=D.origin;
 const anchor=[(129.3267770-lon)*111320*Math.cos(lat*Math.PI/180),(lat-36.0072579)*110574];
 const index=road.p.reduce((best,p,i)=>Math.hypot(p[0]-anchor[0],p[1]-anchor[1])<Math.hypot(road.p[best][0]-anchor[0],road.p[best][1]-anchor[1])?i:best,0);
 const [x,z]=road.p[index],next=road.p[index===0?1:index-1];
 if(!next||Math.hypot(x-anchor[0],z-anchor[1])>4)return;
 const length=Math.hypot(next[0]-x,next[1]-z);
 if(length<.01)return;
 const ux=(next[0]-x)/length,uz=(next[1]-z)/length;
 const point=(side,along)=>[x+side*uz+along*ux,z-side*ux+along*uz];
 const gate=new T.Group();gate.name='postech-main-gate';
 gate.position.set(x,ground(x,z),z);gate.rotation.y=Math.atan2(ux,uz);
 const stone=new T.MeshStandardMaterial({color:0xd6c7b3,roughness:.88});
 const trim=new T.MeshStandardMaterial({color:0xeee1d0,roughness:.88});
 const tint=new T.MeshStandardMaterial({color:0x283c3c,roughness:.36});
 const base=new T.MeshStandardMaterial({color:0x463d34,roughness:.9});
 function box(w,h,d,s,y,a,mat){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(s,y+h/2,a);gate.add(m);
 }
 function sign(s,y,a,width,height,lines){
  const board=document.createElement('canvas');board.width=128;board.height=512;
  const ctx=board.getContext('2d');ctx.textAlign='center';ctx.fillStyle='#253239';
  ctx.font='bold 19px sans-serif';ctx.fillText(lines[0],64,28);
  ctx.font='bold 37px sans-serif';lines[1].split('').forEach((c,i)=>ctx.fillText(c,64,86+i*45));
  const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,alphaTest:.35,transparent:true}));
  panel.position.set(s,y,a);panel.rotation.y=Math.PI;gate.add(panel);
 }
 for(const side of [-1,1]){
  const p=side*8.6,[px,pz]=point(p,0),y=ground(px,pz)-gate.position.y;
  const h=side>0?8.8:9.7;
  box(2.4,h,2.65,p,y,0,stone);
  box(2.50,.23,2.75,p,y+h-.12,0,trim);
  for(let i=1;i<8;i++)box(2.41,.025,2.66,p,y+h*i/8,0,trim);
  sign(p,y+h*.54,-1.331,2.17,h*.76,side>0?['RIST','포항산업과학연구원']:['POSTECH','포항공과대학교']);
  const portal=p-side*1.65;
  box(3.65,.43,2.35,portal,y+3.08,0,trim);
  box(.42,3.08,.52,p-side*3.28,y,-.88,stone);
  box(.42,3.08,.52,p-side*3.28,y,.88,stone);
  if(side<0){
   box(1.85,.66,2.03,portal,y,.20,base);
   box(1.82,1.79,2.03,portal,y+.66,.20,tint);
  }
  solids.push({x0:px-1.6,x1:px+1.6,z0:pz-1.6,z1:pz+1.6});
 }
 scene.add(gate);
 const tarmac=new T.MeshStandardMaterial({color:0x9b9b92,map:PRPG.groundTexture(T,'asphalt'),roughness:.96,side:T.DoubleSide});
 const amber=new T.MeshStandardMaterial({color:0xe7b95e,roughness:.93,side:T.DoubleSide});
 const white=new T.MeshStandardMaterial({color:0xeeeadd,roughness:.93,side:T.DoubleSide});
 const patch=(s0,s1,a0,a1)=>[point(s0,a0),point(s1,a0),point(s1,a1),point(s0,a1)];
 const roadPatch=[point(-2.5,-19),point(2.5,-19),point(4.85,-7),point(4.85,7),
  point(2.5,19),point(-2.5,19),point(-4.85,7),point(-4.85,-7)];
 PRPG.addLandmarkSurface(T,scene,D,ground,roadPatch,'main-gate-asphalt',tarmac,.18);
 PRPG.addLandmarkSurface(T,scene,D,ground,patch(-4.6,4.6,-.8,.8),'main-gate-speed-table',amber,.20);
 for(let i=-4;i<=4;i++){
  const s=i*.98;
  const stripe=[point(s-.10,-.8),point(s+.30,-.8),point(s+.74,.8),point(s+.34,.8)];
  PRPG.addLandmarkSurface(T,scene,D,ground,stripe,'main-gate-road-marking',white,.21);
 }
};
