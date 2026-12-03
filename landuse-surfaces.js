/* Lawns, parks, paved squares and playgrounds from OpenStreetMap landuse
   polygons (ODbL). Outlines come from OSM; colours and the playground frames
   are generic stand-ins, not surveyed equipment. */
(function(){
 const NEAR=900;
 const KINDS={grass:{color:0x7fa05f,offset:.05},park:{color:0x86a866,offset:.045},square:{color:0xb9b2a4,offset:.07},playground:{color:0xb8674f,offset:.08}};
 const centroid=p=>p.reduce(([x,z],q)=>[x+q[0]/p.length,z+q[1]/p.length],[0,0]);
 const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2};
 PRPG.landuseSurfacePlan=function(D){
  const rings={},props=[],placed=[];
  for(const a of D.a||[]){
   const kind=KINDS[a.t];if(!kind||!(a.p?.length>=3))continue;
   const c=centroid(a.p);if(Math.hypot(...c)>NEAR)continue;
   // The engineering-hill lawn already has its own textured surface.
   if(a.t==='grass'&&a.p.some(([x,z])=>Math.hypot(x+107.6,z-5.8)<1.5))continue;
   (rings[a.t]||(rings[a.t]=[])).push(a.p);placed.push({osm:a.osm,t:a.t,n:a.n||null});
   if(a.t==='playground'&&area(a.p)>=40&&PRPG.fieldFrame){
    const f=PRPG.fieldFrame(a.p);if(!f)continue;
    const rot=Math.atan2(f.uz,f.ux),W=f.world,prop=(u,v,h,su,sv,y0,color)=>{const [x,z]=W(u,v);props.push({x,z,y0,h,su,sv,rot,color})};
    // Swing frame along the long axis, slide deck at one end if there is room.
    const s=Math.min(1.6,f.L/2-1);
    for(const e of [-1,1]){prop(e*s,-.7,2.2,.1,.1,0,0x3d6fa8);prop(e*s,.7,2.2,.1,.1,0,0x3d6fa8);}
    prop(0,0,.1,2*s+.1,.1,2.2,0x3d6fa8);
    for(const e of [-.6,.6]){prop(e,0,.04,.45,.18,.5,0x2b2b2b);}
    if(f.L>=9){const u=f.L/2-2.2;prop(u,0,1.4,1.3,1.3,0,0xd9a23a);prop(u-1.8,0,.08,2.4,.6,.75,0xc9473a);}
   }
  }
  return {rings,props,placed};
 };
 PRPG.addLanduseSurfaces=function(T,scene,D,ground){
  const plan=PRPG.landuseSurfacePlan(D);
  for(const [t,list] of Object.entries(plan.rings))
   PRPG.addLandmarkSurfaces(T,scene,D,ground,list,'osm-landuse-'+t,new T.MeshStandardMaterial({color:KINDS[t].color,roughness:.95,side:T.DoubleSide}),KINDS[t].offset);
  if(plan.props.length){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.6}),plan.props.length),o=new T.Object3D(),c=new T.Color();
   plan.props.forEach((p,i)=>{o.position.set(p.x,ground(p.x,p.z)+p.y0+p.h/2,p.z);o.rotation.set(0,-p.rot,0);o.scale.set(p.su,p.h,p.sv);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.set(p.color))});
   mesh.name='osm-playground-equipment';mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);
  }
  scene.userData.landuseSurfaces=plan.placed.length;
  return plan;
 };
})();
