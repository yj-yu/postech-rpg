/* Naver panorama ZfvKWZQp-TK64pU8lXrndg, Nov 2025, heading -111°.
   Building-side approach on Bonbu-gil. Stone joints, paint and cone dimensions
   are schematic; placement follows the northeast arm of the mapped bend. */
PRPG.addAdminArrival = function(T,scene,D,ground) {
 const road=D.r.find(r=>r.osm===135743935);
 if (!road || !D.b.some(b=>b.osm===136189133)) return;
 const path=road.displayPath||road.p;
 const bend=path.findIndex(([x,z])=>Math.hypot(x-6.9,z-421.2)<1);
 const arm=path.findIndex(([x,z])=>Math.hypot(x-28.5,z-402.6)<1);
 if (bend<0 || arm<0 || Math.abs(bend-arm)!==1) return;
 const [x,z]=path[bend], [endX,endZ]=path[arm];
 const length=Math.hypot(endX-x,endZ-z), dx=(endX-x)/length, dz=(endZ-z)/length;
 const half=PRPG.roadWidth(road.t)/2;
 function at(s,offset) { return [x+dx*s+dz*offset,z+dz*s-dx*offset]; }
 const group=new T.Group();
 group.name="admin-arrival-curb";
 const start=1.4, count=13;
 const blocks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xd0c9bd,roughness:.92}),count);
 const model=new T.Object3D(),axis=new T.Vector3(1,0,0);
 for(let i=0;i<count;i++){
   const a=at(start+i,half+.13), b=at(start+i+1,half+.13);
   const y1=ground(...a), y2=ground(...b);
   const vector=new T.Vector3(dx,y2-y1,dz);
   model.scale.set(vector.length()-.018,.25,.29);
   model.position.set((a[0]+b[0])/2,(y1+y2)/2+.20,(a[1]+b[1])/2);
   model.quaternion.setFromUnitVectors(axis,vector.normalize());
   model.updateMatrix();blocks.setMatrixAt(i,model.matrix);
 }
 group.add(blocks);
 const paintPath=[at(start,half-.24),at(start+count,half-.24)];
 const paint=new T.BufferGeometry();
 paint.setAttribute("position",new T.Float32BufferAttribute(PRPG.drapedRoadRibbon(paintPath,.10,D,ground,.177),3));
 group.add(new T.Mesh(paint,new T.MeshBasicMaterial({color:0xd3ae5a,side:T.DoubleSide})));
 const rubber=new T.MeshStandardMaterial({color:0x413c39,roughness:.92});
 const orange=new T.MeshStandardMaterial({color:0xe96e36,roughness:.66});
 const reflector=new T.MeshStandardMaterial({color:0xf1e8d5,roughness:.42});
 const base=new T.BoxGeometry(.42,.045,.42), body=new T.CylinderGeometry(.029,.15,.54,12);
 const band=new T.CylinderGeometry(.071,.09,.08,12);
 for(const s of [start+2.2,start+8.7]){
   const [cx,cz]=at(s,half+.14), y=ground(cx,cz)+.325;
   const foot=new T.Mesh(base,rubber), cone=new T.Mesh(body,orange), stripe=new T.Mesh(band,reflector);
   foot.position.set(cx,y+.0225,cz);cone.position.set(cx,y+.315,cz);stripe.position.set(cx,y+.369,cz);
   group.add(foot,cone,stripe);
 }
 scene.add(group);
};
