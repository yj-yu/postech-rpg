/* Sports fields from OpenStreetMap leisure=pitch / leisure=track polygons.
   Footprints, sport and surface tags come from OSM (ODbL). Line layouts use
   standard regulation dimensions fitted inside each mapped footprint; the
   exact markings, colours and goal positions on campus are schematic. */
(function(){
 const NEAR=700; // metres from the map origin: campus courts only
 const COLORS={turf:0x4f8a46,sand:0xc6ab7f,track:0xa4533f,tennis:0x4d7f6a,court:0x7d8a90,plain:0x6f9655};
 function centroid(p){return p.reduce(([x,z],q)=>[x+q[0]/p.length,z+q[1]/p.length],[0,0])}
 // Minimum-area rectangle over the polygon's own edge directions.
 PRPG.fieldFrame=function(p){
  const c=centroid(p);let best=null;
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<1e-6)continue;
   const ux=dx/l,uz=dz/l,us=p.map(([x,z])=>(x-c[0])*ux+(z-c[1])*uz),vs=p.map(([x,z])=>-(x-c[0])*uz+(z-c[1])*ux);
   const u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs),area=(u1-u0)*(v1-v0);
   if(!best||area<best.area)best={area,ux,uz,u0,u1,v0,v1};
  }
  if(!best)return null;
  let {ux,uz,u0,u1,v0,v1}=best;
  if(v1-v0>u1-u0){[ux,uz]=[-uz,ux];[u0,u1,v0,v1]=[v0,v1,-u1,-u0];}
  const cu=(u0+u1)/2,cv=(v0+v1)/2,cx=c[0]+ux*cu-uz*cv,cz=c[1]+uz*cu+ux*cv;
  return {c:[cx,cz],ux,uz,L:u1-u0,W:v1-v0,world:(u,v)=>[cx+ux*u-uz*v,cz+uz*u+ux*v]};
 };
 function surfaceColor(a){
  const s=a.surface||'',sp=a.sport||'';
  if(a.t==='track')return COLORS.track;
  if(/sand|dirt|gravel|clay/.test(s))return COLORS.sand;
  if(/turf|grass/.test(s))return COLORS.turf;
  if(sp==='tennis')return COLORS.tennis;
  if(/basketball|squash|volleyball/.test(sp)||/asphalt|concrete|acrylic/.test(s))return COLORS.court;
  if(/soccer|futsal/.test(sp))return COLORS.turf;
  return COLORS.plain;
 }
 // Inward polygon offset for lane lines on a closed oval ring.
 function inset(p,d){
  let area=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];area+=a[0]*b[1]-b[0]*a[1];}
  const s=area>0?1:-1;
  return p.map((q,i)=>{
   const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length];
   const n=[[q[1]-a[1],a[0]-q[0]],[b[1]-q[1],q[0]-b[0]]].map(([x,z])=>{const l=Math.hypot(x,z)||1;return [x/l,z/l]});
   let nx=n[0][0]+n[1][0],nz=n[0][1]+n[1][1];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;
   const cos=Math.max(.5,nx*n[0][0]+nz*n[0][1]);
   return [q[0]-s*nx*d/cos,q[1]-s*nz*d/cos];
  });
 }
 PRPG.sportsFieldPlan=function(D){
  const surfaces=new Map(),lines=[],props=[],fields=[];
  const add=(color,ring)=>{if(!surfaces.has(color))surfaces.set(color,[]);surfaces.get(color).push(ring)};
  const areas=(D.a||[]).filter(a=>(a.t==='pitch'||a.t==='track')&&a.p?.length>=3&&Math.hypot(...centroid(a.p))<NEAR);
  // Tracks first so a pitch inside the track is drawn above it.
  areas.sort((a,b)=>(a.t==='track'?0:1)-(b.t==='track'?0:1));
  for(const a of areas){
   const f=PRPG.fieldFrame(a.p);if(!f||f.L<6||f.W<4)continue;
   const color=surfaceColor(a);add(color,a.p);fields.push({osm:a.osm,t:a.t,sport:a.sport||null,L:f.L,W:f.W});
   const W=f.world,w=.1;
   const seg=(u0,v0,u1,v1,width=w)=>{const du=u1-u0,dv=v1-v0,l=Math.hypot(du,dv)||1,pu=-dv/l*width/2,pv=du/l*width/2;lines.push([W(u0+pu,v0+pv),W(u1+pu,v1+pv),W(u1-pu,v1-pv),W(u0-pu,v0-pv)])};
   const box=(u0,v0,u1,v1)=>{seg(u0,v0,u1,v0);seg(u1,v0,u1,v1);seg(u1,v1,u0,v1);seg(u0,v1,u0,v0)};
   const arc=(cu,cv,r,t0,t1,n=24)=>{for(let i=0;i<n;i++){const a0=t0+(t1-t0)*i/n,a1=t0+(t1-t0)*(i+1)/n;seg(cu+Math.cos(a0)*r,cv+Math.sin(a0)*r,cu+Math.cos(a1)*r,cv+Math.sin(a1)*r)}};
   const prop=(u,v,h,su,sv,y0,tint)=>{const [x,z]=W(u,v);props.push({x,z,y0,h,su,sv,rot:Math.atan2(f.uz,f.ux),color:tint})};
   const goal=(end,width,height)=>{const u=end*(hl+.3);prop(u,-width/2,height,.12,.12,0,0xf4f4f0);prop(u,width/2,height,.12,.12,0,0xf4f4f0);prop(u,0,.12,.12,width+.12,height,0xf4f4f0);};
   const hl=f.L/2-1.5,hw=f.W/2-1.5;
   if(a.t==='track'){
    const lanes=Math.max(1,Math.min(8,Math.floor(4.8/1.22)));
    for(let i=0;i<=lanes;i++){const r=inset(a.p,.35+i*1.22);for(let j=0;j<r.length;j++){const p=r[j],q=r[(j+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*.05,nz=dx/l*.05;lines.push([[p[0]+nx,p[1]+nz],[q[0]+nx,q[1]+nz],[q[0]-nx,q[1]-nz],[p[0]-nx,p[1]-nz]])}}
    continue;
   }
   const sport=a.sport||'';
   if(sport==='soccer'||sport==='futsal'||(!sport&&f.L>=60)){
    const small=sport==='futsal'||f.L<70;
    box(-hl,-hw,hl,hw);seg(0,-hw,0,hw);arc(0,0,Math.min(small?3:9.15,hw*.4),0,Math.PI*2,32);
    const pd=Math.min(small?6:16.5,hl*.3),pw=Math.min(small?hw*1.2:20.15,hw*.8),gd=Math.min(small?0:5.5,pd*.4),gw=Math.min(9.16,pw*.5);
    for(const e of [-1,1]){
     if(small)arc(e*hl,0,pd,e>0?Math.PI/2:-Math.PI/2,e>0?Math.PI*1.5:Math.PI/2,16);
     else{box(Math.min(e*hl,e*(hl-pd)),-pw,Math.max(e*hl,e*(hl-pd)),pw);if(gd)box(Math.min(e*hl,e*(hl-gd)),-gw,Math.max(e*hl,e*(hl-gd)),gw);}
     goal(e,small?3:Math.min(7.32,hw*.4),small?2:2.44);
    }
   }else if(sport==='tennis'){
    const courts=Math.max(1,Math.floor((f.W+1)/18.3)),pitch=f.W/courts,s=Math.min(1,(f.L-6)/23.77,(pitch-3)/10.97);
    const cl=23.77/2*s,cw=10.97/2*s,sw=8.23/2*s,sl=6.4*s;
    for(let k=0;k<courts;k++){
     const cv=-f.W/2+pitch*(k+.5);const o=(u0,v0,u1,v1)=>seg(u0,cv+v0,u1,cv+v1);
     o(-cl,-cw,cl,-cw);o(-cl,cw,cl,cw);o(-cl,-cw,-cl,cw);o(cl,-cw,cl,cw);o(-cl,-sw,cl,-sw);o(-cl,sw,cl,sw);
     o(-sl,-sw,-sl,sw);o(sl,-sw,sl,sw);o(-sl,0,sl,0);
     // Net 0.914 m at centre on posts 0.914 m outside the doubles line.
     prop(0,cv-cw-.9,1.07,.08,.08,0,0x2f3332);prop(0,cv+cw+.9,1.07,.08,.08,0,0x2f3332);prop(0,cv,.86,.03,2*cw+1.8,.06,0x1f2422);
    }
   }else if(sport==='basketball'){
    const s=Math.min(1,(f.L-2)/28,(f.W-2)/15),cl=14*s,cw=7.5*s;
    box(-cl,-cw,cl,cw);seg(0,-cw,0,cw);arc(0,0,1.8*s,0,Math.PI*2,24);
    for(const e of [-1,1]){
     const kd=5.8*s,kw=2.45*s;box(Math.min(e*cl,e*(cl-kd)),-kw,Math.max(e*cl,e*(cl-kd)),kw);
     arc(e*(cl-1.575*s),0,6.75*s,e>0?Math.PI*.6:-Math.PI*.4,e>0?Math.PI*1.4:Math.PI*.4,20);
     prop(e*(cl+.6),0,3.05,.18,.18,0,0x3c4246);prop(e*(cl-1.2*s),0,1.05,.05,1.8,2.9,0xf4f4f0);
    }
   }else box(-hl,-hw,hl,hw);
  }
  return {surfaces,lines,props,fields};
 };
 PRPG.addSportsFields=function(T,scene,D,ground){
  const plan=PRPG.sportsFieldPlan(D);if(!plan.fields.length)return plan;
  let k=0;
  for(const [color,rings] of plan.surfaces){
   PRPG.addLandmarkSurfaces(T,scene,D,ground,rings,'sports-surface-'+(k++),new T.MeshStandardMaterial({color,roughness:.95,side:T.DoubleSide}),color===COLORS.track ? .085 : .1);
  }
  if(plan.lines.length)PRPG.addLandmarkSurfaces(T,scene,D,ground,plan.lines,'sports-field-markings',new T.MeshStandardMaterial({color:0xf1f0ea,roughness:.9,side:T.DoubleSide}),.125);
  if(plan.props.length){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.6}),plan.props.length),o=new T.Object3D(),c=new T.Color();
   plan.props.forEach((p,i)=>{o.position.set(p.x,ground(p.x,p.z)+p.y0+p.h/2,p.z);o.rotation.set(0,-p.rot,0);o.scale.set(p.su,p.h,p.sv);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.set(p.color))});
   mesh.name='sports-field-equipment';mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);
  }
  scene.userData.sportsFields=plan.fields;
  return plan;
 };
})();
