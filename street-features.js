/* Street furniture from OpenStreetMap nodes (ODbL): marked crossings,
   traffic signals, bus stops (bench/shelter tags), lift gates, gates and
   bollards. Positions and tags come from OSM; the objects themselves are
   generic low-poly stand-ins oriented to the nearest mapped road. */
(function(){
 const NEAR=900;
 // Buildings whose entrances already have dedicated models elsewhere.
 const CUSTOM_ENTRY=new Set([135973505,136173360,136242911,136182168,136240952]);
 const C={pole:0x5d6266,dark:0x25292b,sign:0x2f6db3,bench:0x8a6a4c,roof:0x9aa3a8,red:0xc83a32,white:0xf1f0ea,stone:0xa7a39b};
 PRPG.nearestRoad=function(D,x,z,motorOnly){
  let best=null;
  for(const r of D.r||[]){
   if(r.tu||r.t==='waterway'||(motorOnly&&!PRPG.isMotorRoad(r.t)))continue;
   const p=r.displayPath||r.p||[];
   for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;if(l2<1e-6)continue;
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),qx=a[0]+dx*t,qz=a[1]+dz*t,d=Math.hypot(x-qx,z-qz);
    if(!best||d<best.d){const l=Math.sqrt(l2);best={d,ux:dx/l,uz:dz/l,q:[qx,qz],w:PRPG.roadWidth(r.t),road:r};}
   }
  }
  return best;
 };
 PRPG.streetFeaturePlan=function(D){
  const stripes=[],props=[],placed=[];
  const prop=(x,z,ux,uz,h,su,sv,y0,color)=>props.push({x,z,y0,h,su,sv,rot:Math.atan2(uz,ux),color});
  for(const f of D.fx||[]){
   const [x,z]=f.c;if(!(Math.hypot(x,z)<NEAR))continue;
   if(f.k==='crossing'){
    if(f.crossing==='unmarked'||f.crossing==='no'||f.crossing_markings==='no')continue;
    const r=PRPG.nearestRoad(D,x,z,true);if(!r||r.d>3)continue;
    const vx=-r.uz,vz=r.ux,[cx,cz]=r.q,half=r.w/2-.3;
    const n=Math.floor(2*half+.5),start=-(n-.5)/2;
    for(let i=0;i<n;i++){
     const v0=start+i,v1=v0+.5,P=(u,vv)=>[cx+r.ux*u+vx*vv,cz+r.uz*u+vz*vv];
     stripes.push([P(-1.5,v0),P(1.5,v0),P(1.5,v1),P(-1.5,v1)]);
    }
    placed.push(f.osm);continue;
   }
   if(f.k==='entrance'){
    // Door on the nearest mapped building wall, facing away from the footprint centre.
    let best=null;
    for(const b of D.b||[]){const p=b.p||[];if(p.length<3||Math.hypot(b.c[0]-x,b.c[1]-z)>120)continue;
     for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],l2=dx*dx+dz*dz;if(l2<1)continue;
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
      if(!best||d<best.d){const l=Math.sqrt(l2);best={d,ux:dx/l,uz:dz/l,q:[a[0]+dx*t,a[1]+dz*t],c:b.c,osm:b.osm};}}}
    if(!best||best.d>1.5||CUSTOM_ENTRY.has(best.osm))continue;
    let nx=-best.uz,nz=best.ux;if((best.q[0]-best.c[0])*nx+(best.q[1]-best.c[1])*nz<0){nx=-nx;nz=-nz;}
    const main=f.entrance==='main',wide=main?2.6:1.7,[qx,qz]=best.q;
    prop(qx+nx*.06,qz+nz*.06,best.ux,best.uz,2.35,wide,.1,0,C.dark);
    prop(qx+nx*.11,qz+nz*.11,best.ux,best.uz,2.2,.06,.04,.05,C.pole);
    prop(qx+nx*.75,qz+nz*.75,best.ux,best.uz,.12,wide+.9,1.4,2.6,C.roof);
    placed.push(f.osm);continue;
   }
   const r=PRPG.nearestRoad(D,x,z,f.k!=='gate'&&f.k!=='bollard');
   if(!r||r.d>(f.k==='bus_stop'?25:6))continue;
   const vx=-r.uz,vz=r.ux;
   // Side of the road the node sits on (signals on the carriageway go to the right edge).
   const side=r.d>.5?Math.sign((x-r.q[0])*vx+(z-r.q[1])*vz)||1:1;
   const edge=(extra)=>[r.q[0]+vx*side*(r.w/2+extra),r.q[1]+vz*side*(r.w/2+extra)];
   if(f.k==='traffic_signals'){
    const [px,pz]=edge(.8);prop(px,pz,r.ux,r.uz,3.4,.14,.14,0,C.pole);
    const [hx,hz]=edge(-.4);prop(hx,hz,r.ux,r.uz,.14,.14,1.4,3.25,C.pole);
    const [sx,sz]=edge(-1.1);prop(sx,sz,r.ux,r.uz,.36,.3,1.05,2.9,C.dark);
   }else if(f.k==='bus_stop'){
    const [px,pz]=edge(1.2);prop(px,pz,r.ux,r.uz,2.7,.08,.08,0,C.pole);prop(px,pz,r.ux,r.uz,.55,.05,.48,2.05,C.sign);
    const [bx,bz]=edge(2.4);
    if(f.bench==='yes'||f.shelter==='yes'){
     prop(bx,bz,r.ux,r.uz,.07,1.7,.42,.42,C.bench);
     const [kx,kz]=edge(2.65);prop(kx,kz,r.ux,r.uz,.42,1.7,.06,.5,C.bench);
     for(const s of [-.75,.75])prop(bx+r.ux*s,bz+r.uz*s,r.ux,r.uz,.42,.06,.38,0,C.pole);
    }
    if(f.shelter==='yes'){
     const [rx,rz]=edge(2.3);prop(rx,rz,r.ux,r.uz,.1,3.6,1.7,2.45,C.roof);
     const [wx,wz]=edge(3.1);prop(wx,wz,r.ux,r.uz,2.0,3.4,.05,.35,C.roof);
     for(const s of [-1.7,1.7])prop(wx+r.ux*s,wz+r.uz*s,r.ux,r.uz,2.45,.09,.09,0,C.pole);
    }
   }else if(f.k==='lift_gate'){
    const [px,pz]=edge(.4);prop(px,pz,r.ux,r.uz,1.05,.32,.32,0,C.white);
    const len=r.w+.2,n=5;
    // Drawn raised (open) so traffic in the game is not visually blocked.
    for(let i=0;i<n;i++)prop(px,pz,r.ux,r.uz,len/n,.1,.1,1.05+i*len/n,i%2?C.white:C.red);
   }else if(f.k==='gate'){
    for(const s of [-1,1]){const ex=r.q[0]+vx*s*(r.w/2+.35),ez=r.q[1]+vz*s*(r.w/2+.35);prop(ex,ez,r.ux,r.uz,1.5,.5,.5,0,C.stone);}
   }else if(f.k==='bollard'){
    prop(x,z,r.ux,r.uz,.9,.18,.18,0,C.dark);
   }else continue;
   placed.push(f.osm);
  }
  return {stripes,props,placed};
 };
 PRPG.addStreetFeatures=function(T,scene,D,ground){
  const plan=PRPG.streetFeaturePlan(D);
  if(plan.stripes.length)PRPG.addLandmarkSurfaces(T,scene,D,ground,plan.stripes,'osm-crosswalk-stripes',new T.MeshStandardMaterial({color:C.white,roughness:.85,side:T.DoubleSide}),.175);
  if(plan.props.length){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.7}),plan.props.length),o=new T.Object3D(),c=new T.Color();
   plan.props.forEach((p,i)=>{o.position.set(p.x,ground(p.x,p.z)+p.y0+p.h/2,p.z);o.rotation.set(0,-p.rot,0);o.scale.set(p.su,p.h,p.sv);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.set(p.color))});
   mesh.name='osm-street-furniture';mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);
  }
  scene.userData.streetFeatures=plan.placed.length;
  return plan;
 };
})();
