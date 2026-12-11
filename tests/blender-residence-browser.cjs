// Real exported assets, not a synthetic mesh test. Run after site assembly.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const IDS=[136242911,136240952,136187755,136188889,136182168,397201294,136961863,136179047,942763731,136189135,136961597,136186601,136961695,137110020,639992759],root='_site/models/blender-buildings',output='smoke-output';
function validateManifest(m){
 assert.equal(m.schema,1);
 assert.match(m.generator,/^Blender \d/);
 assert.deepEqual(m.models.map(r=>r.osm).sort((a,b)=>a-b),[...IDS].sort((a,b)=>a-b));
 for(const r of m.models){
  assert.equal(r.file,r.osm+'.glb');
  assert.match(r.sha256,/^[a-f0-9]{64}$/);
  assert(Number.isFinite(r.height)&&r.height>=3&&r.height<=80);
  assert(Number.isInteger(r.floors)&&r.floors>0);
  assert(Number.isInteger(r.panels)&&r.panels>0&&r.panels<=10000);
  assert(Number.isInteger(r.triangles)&&r.triangles>0&&r.triangles<=300000);
  assert(Number.isInteger(r.bytes)&&r.bytes>20&&r.bytes<12000000);
  assert(Array.isArray(r.center)&&r.center.length===2&&r.center.every(Number.isFinite));
  assert(Array.isArray(r.ring)&&r.ring.length>=3&&r.ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)));
  assert.equal(r.status,'reference-informed-schematic');
  if(r.osm===942763731)assert.equal(r.planVersion,'changeup-massing-pbr-v2');
  if(r.osm===397201294)assert.equal(r.planVersion,'c5-grade-contact-v1');
  if(r.osm===136961863)assert.equal(r.planVersion,'gym-grade-contact-v2');
  if(r.osm===136189135)assert.equal(r.planVersion,'engineering1-grade-contact-v2');
  if(r.osm===136961597)assert.equal(r.planVersion,'piai-cladding-window-groups-grade-v2');
  if(r.osm===639992759)assert.equal(r.planVersion,'nint-fab1-grade-contact-v3');
  if(r.osm===137110020){assert.equal(r.planVersion,'gift-entry-framing-v5');assert.equal(r.floors,5);}
  if(r.osm===136961695)assert.equal(r.planVersion,'lg-granite-stepped-glazing-v2');
  if(r.osm===136186601){assert.equal(r.planVersion,'boic-curtainwall-fascia-v5');assert.equal(r.floors,4);}
  assert.equal(r.towerBeams,r.osm===136188889?68:0,'clock beam manifest mismatch');
  if(r.osm===136187755||r.osm===136188889||r.osm===136179047||r.osm===136186601){
   assert(Number.isInteger(r.frontage)&&r.frontage>=0&&r.frontage<r.ring.length);
   assert(Number.isFinite(r.portalBottom)&&r.portalBottom>=0);
  }
 }
}
function validateGLB(buf,row){
 assert.equal(buf.length,row.bytes,'GLB size mismatch');
 assert.equal(crypto.createHash('sha256').update(buf).digest('hex'),row.sha256,'GLB content hash mismatch');
 assert.equal(buf.toString('ascii',0,4),'glTF');
 assert.equal(buf.readUInt32LE(4),2);
 assert.equal(buf.readUInt32LE(8),buf.length);
 const n=buf.readUInt32LE(12);
 assert(n>0&&n%4===0&&20+n+8<=buf.length);
 assert.equal(buf.toString('ascii',16,20),'JSON');
 const g=JSON.parse(buf.toString('utf8',20,20+n));
 assert.equal(buf.readUInt32LE(20+n)+28+n,buf.length);
 assert.equal(buf.readUInt32LE(24+n),0x004e4942,'missing BIN chunk');
 assert.equal(g.asset.version,'2.0');
 assert(g.materials.length>=4);
 let tris=0,primitives=0;
 for(const mesh of g.meshes)for(const p of mesh.primitives){
  assert.equal(p.mode??4,4);
  const indices=g.accessors[p.indices],pos=g.accessors[p.attributes.POSITION],normal=g.accessors[p.attributes.NORMAL];
  assert(indices&&indices.type==='SCALAR'&&[5121,5123,5125].includes(indices.componentType)&&indices.count>0&&indices.count%3===0);
  assert(pos&&pos.type==='VEC3'&&pos.componentType===5126&&pos.count>0);
  assert(normal&&normal.type==='VEC3'&&normal.count===pos.count);
  assert(Array.isArray(pos.min)&&Array.isArray(pos.max)&&pos.min.length===3&&pos.max.length===3&&pos.min.every((v,i)=>Number.isFinite(v)&&Number.isFinite(pos.max[i])&&v<=pos.max[i]));
  const mat=g.materials[p.material]?.pbrMetallicRoughness;
  assert(mat&&Array.isArray(mat.baseColorFactor)&&mat.baseColorFactor.length===4&&mat.baseColorFactor.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  for(const v of [mat.metallicFactor??1,mat.roughnessFactor??1])assert(Number.isFinite(v)&&v>=0&&v<=1);
  tris+=indices.count/3;primitives++;
 }
 assert.equal(tris,row.triangles,'GLB triangle count mismatch');
 if(row.osm===136242911){
  // Main dc5415b actual Blender export: 110880 triangles / 6636944 bytes.
  // Independently check the exported metal groups against the unchanged
  // RC21 indexed panel plan, not merely the manifest's total count.
  const plan=JSON.parse(fs.readFileSync(path.join(output,'residence-plans.json'),'utf8')).find(p=>p.id===row.osm);
  assert(plan&&plan.panels.length===row.panels);
  const expected=new Map();
  for(const p of plan.panels){
   const role=p.role||(['#4c777a','#41616b'].includes(p.colour)?'glass':p.depth>=.135?'ledge':p.depth>=.07?'metal':'wall');
   if(role==='metal'){
    const name='metal-'+p.colour.slice(1);
    expected.set(name,(expected.get(name)||0)+12);
   }
  }
  assert(expected.size>=2,'RC21 missing window frame groups');
  const actual=new Map();
  for(const n of g.nodes||[])if(n.name?.startsWith('metal-')){
   assert(Number.isInteger(n.mesh)&&g.meshes[n.mesh]);
   assert(!actual.has(n.name),'RC21 duplicate metal mesh');
   actual.set(n.name,g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0));
  }
  assert.deepEqual([...actual].sort(),[...expected].sort(),'RC21 metal panels must retain closed 12-triangle solids without micro-bevels');
  assert(tris>=row.panels*12,'RC21 lost solid facade panels');
  assert(tris<100000,'RC21 repeated-frame triangle budget exceeded');
  assert(buf.length<6300000,'RC21 repeated-frame GLB byte budget exceeded');
 }
 if(row.osm===639992759){
  assert(tris>=row.panels*12,'NINT lost closed solid panels');
  assert(tris<=row.panels*12+64*row.ring.length,'NINT repeated-frame triangle budget exceeded');
  assert(g.materials.length<=8&&g.meshes.length<=8,'NINT material batching regressed');
 }
 if(row.osm===136186601){
  // All facade panels remain closed 12-triangle boxes. Only roof/entry
  // ledges may add chamfer faces; budget scales with actual OSM edge count.
  assert(tris>=row.panels*12,'BOIC lost solid facade panels');
  assert(tris<=row.panels*12+64*(row.ring.length+1),'BOIC repeated-frame triangle budget exceeded');
  assert(g.meshes.length<=9&&g.materials.length<=9,'BOIC material batching regressed');
 }
 if(row.osm===136961695){
  // Baseline main 813f014: 47,272 triangles, 2,721,296 bytes; keep
  // all surviving closed panel solids and all five PBR material groups.
  assert(tris>=row.panels*12,'LG Research lost solid facade panels');
  assert(tris<=40000,'LG Research repeated-frame triangle budget exceeded');
  assert(buf.length<=2400000,'LG Research GLB byte budget exceeded');
  assert.equal(g.meshes.length,5,'LG Research material batching regressed');
  assert.equal(g.materials.length,5,'LG Research PBR groups regressed');
 }
 // Do not treat the raised clock as part of the original building envelope.
 // Confirm three actual mesh groups and all 68 independently exported solids.
 const clockNodes=(g.nodes||[]).filter(n=>n.name?.startsWith('clock-tower-'));
 const clockTriangles=clockNodes.reduce((sum,n)=>{
  const mesh=g.meshes[n.mesh];assert(mesh,'missing clock mesh');
  return sum+mesh.primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0);
 },0);
 const expected=row.osm===136188889?{'clock-tower-c9bfb0':144,'clock-tower-743746':576,'clock-tower-b59b64':96}:{};
 assert.deepEqual(clockNodes.map(n=>n.name).sort(),Object.keys(expected).sort());
 for(const n of clockNodes)assert.equal(g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),expected[n.name]);
 assert.equal(clockTriangles,row.towerBeams*12);
 return {osm:row.osm,bytes:buf.length,triangles:tris,meshes:g.meshes.length,primitives,materials:g.materials.length,clockTriangles};
}
// Compare the unpublished student-union portal with its existing procedural reference.
// Candidate stays outside _site: only the test browser receives its GLB bytes.
async function auditStudentUnion(page,name){
 const dir=path.join(output,'student-union-candidate');
 const plan=JSON.parse(fs.readFileSync(path.join(output,'student-union-plan.json'),'utf8'))[0];
 const row=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')).models[0];
 assert.equal(row.osm,135973505);assert.equal(plan.id,row.osm);
 assert.equal(row.planVersion,'student-union-portal-candidate-v1');
 assert.equal(plan.scope,'portal-only-not-runtime');
 const glb=fs.readFileSync(path.join(dir,row.file));
 const exported=validateGLB(glb,row);
 assert.equal(exported.materials,6);
 const upperDir=path.join(output,'student-union-upper-candidate');
 const upperPlan=JSON.parse(fs.readFileSync(path.join(output,'student-union-upper-plan.json'),'utf8'))[0];
 const upperRow=JSON.parse(fs.readFileSync(path.join(upperDir,'manifest.json'),'utf8')).models[0];
 assert.equal(upperRow.osm,row.osm);assert.equal(upperRow.planVersion,'student-union-upper-portal-candidate-v1');
 assert.equal(upperPlan.planVersion,upperRow.planVersion);assert.equal(upperPlan.scope,plan.scope);
 assert.deepEqual(upperRow.ring,row.ring);assert.deepEqual(upperRow.center,row.center);
 const upperGLB=fs.readFileSync(path.join(upperDir,upperRow.file));
 assert.equal(validateGLB(upperGLB,upperRow).materials,6);
 const report=await page.evaluate(async ({row,plan,base64,upperRow,upperPlan,upperBase64})=>{
  const w=__g.world,T=THREE,b=w.D.b.find(b=>b.osm===row.osm);
  let shell;w.scene.traverse(o=>{if(o.userData?.osmWayId===row.osm)shell=o});
  const fallback=shell?.getObjectByName('student-union-glazed-portal');
  if(!b||!fallback||!fallback.visible||JSON.stringify(b.p)!==JSON.stringify(row.ring)||JSON.stringify(b.c)!==JSON.stringify(row.center)||JSON.stringify(plan.ring)!==JSON.stringify(row.ring)||JSON.stringify(plan.center)!==JSON.stringify(row.center))throw Error('Student union runtime identity mismatch');
  const height=Math.max(2,Math.min(80,Number(b.h)||8));
  if(height!==row.height||plan.height!==height||b.fl!==row.floors)throw Error('Student union height mismatch');
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const asset=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(bytes.buffer,'',resolve,reject));
  const detail=asset.scene,oldVisible=fallback.visible;
  const placement=PRPG.studentUnionPlacement(b.p);
  const sides=PRPG.facadeGroundAudit(b.p,height,shell.position.y,w.ground);
  const arrival=PRPG.studentUnionArrivalPlan(b.p,height,shell.position.y,w.ground);
  if(!arrival||!Number.isFinite(arrival.buriedM))throw Error('Student union arrival contact audit unavailable');
  const side=sides.find(s=>Math.hypot(s.candidates[0].target[0]-placement.center[0],s.candidates[0].target[2]-placement.center[1])<1e-6);
  if(!side||sides.length!==b.p.length||side.candidates.length!==3)throw Error('Missing student union terrain samples');
  let triangles=0,meshes=0;
  detail.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');
   if(!p||!n||p.count!==n.count||!p.array.every(Number.isFinite)||!n.array.every(Number.isFinite)||!o.material?.isMeshStandardMaterial)throw Error('Invalid student union mesh');
   triangles+=(g.index?.count??p.count)/3;meshes++;
  });
  if(!meshes||triangles!==row.triangles)throw Error('Student union triangle count mismatch');
  const camera=w.camera.clone(),shots=[],samples=[],sideViews=[];
  let pathSeams=null,upperAudit=null,upperDetail=null;
  detail.position.set(row.center[0],0,row.center[1]);
  detail.visible=false;shell.add(detail);
  try{
   w.scene.updateMatrixWorld(true);
   const near=new T.Box3().setFromObject(detail,true),far=new T.Box3().setFromObject(fallback);
   const bounds=box=>({min:box.min.toArray(),max:box.max.toArray()});
   // Compare actual exported vertex bounds to the original candidate plan in world coordinates.
   const points=plan.panels.flatMap(p=>p.vertices).map(([x,y,z])=>shell.localToWorld(new T.Vector3(x,y,z)));
   const planned=new T.Box3().setFromPoints(points);
   for(const axis of ['x','y','z'])if(Math.abs(near.min[axis]-planned.min[axis])>.12||Math.abs(near.max[axis]-planned.max[axis])>.12)throw Error('Student union candidate world alignment '+axis);
   for(const view of side.candidates){
    camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
    for(const mode of ['reference','candidate']){
     fallback.visible=mode==='reference';detail.visible=mode==='candidate';
     if(fallback.visible===detail.visible)throw Error('Student union double render');
     w.renderer.render(w.scene,camera);
     const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
     if(!png.startsWith('data:image/png;base64,'))throw Error('No student union pedestrian screenshot');
     shots.push({offset:view.offsetM,mode,png:png.slice(22)});
     samples.push({offset:view.offsetM,mode,calls:info.calls,triangles:info.triangles});
    }
   }
   // Staged preview only: instanced tread boxes reuse the POSPLEX/78-stair
   // rendering convention. The approach is not added to walking collision.
   if(arrival.status==='candidate'){
    const preview=new T.Group(),p=arrival.proposal,pose=new T.Object3D();
    const stone=new T.MeshStandardMaterial({color:0xc6b9ad,roughness:.94});
    const parts=[p.landing,...p.treads],steps=new T.InstancedMesh(new T.BoxGeometry(1,1,1),stone,parts.length);
    parts.forEach((t,i)=>{
     pose.position.set(t.center[0],(t.top+t.bottom)/2,t.center[1]);
     pose.rotation.y=-placement.angle;pose.scale.set(t.width,t.top-t.bottom,t.depth);pose.updateMatrix();steps.setMatrixAt(i,pose.matrix);
    });
    preview.add(steps);
    let rampGeo,rampMat;
    if(p.ramp){
     const ramp=p.ramp,xyz=(a,y)=>[a[0],y,a[1]];
     const a=xyz(ramp.innerLeft,ramp.top),b=xyz(ramp.innerRight,ramp.top),c=xyz(ramp.outerRight,ramp.end),d=xyz(ramp.outerLeft,ramp.end);
     rampGeo=new T.BufferGeometry();
     rampGeo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));rampGeo.computeVertexNormals();
     rampMat=new T.MeshStandardMaterial({color:0xd1c9bd,roughness:.94,side:T.DoubleSide});
     preview.add(new T.Mesh(rampGeo,rampMat));
    }
    w.scene.add(preview);detail.position.y=arrival.lift;fallback.visible=false;detail.visible=true;
    try{
     for(const view of side.candidates){
      camera.position.set(...view.camera);camera.lookAt(view.target[0],view.target[1]+arrival.lift,view.target[2]);
      w.renderer.render(w.scene,camera);const png=w.renderer.domElement.toDataURL('image/png');
      shots.push({offset:view.offsetM,mode:'arrival-candidate',png:png.slice(22)});
     }
    }finally{w.scene.remove(preview);detail.position.y=0;steps.geometry.dispose();stone.dispose();rampGeo?.dispose();rampMat?.dispose();}
   }
   // Test-only comparison, based on the mapped entrance node. Never activate in the game.
   const node=w.D.fx?.find(n=>n.osm===1494285192);
   const grade=PRPG.studentUnionUpperGradePlan(b.p,height,shell.position.y,w.ground,node);
   const upper=PRPG.studentUnionUpperGradePreview(T,b.p,height,shell.position.y,w.ground,node);
   const upperArrival=PRPG.studentUnionUpperArrivalPlan(b.p,height,shell.position.y,w.ground,node);
   const upperArrivalMesh=PRPG.studentUnionUpperArrivalPreview(T,upperArrival,placement);
   const pathLanding=PRPG.studentUnionPathLandingPlan(b.p,height,shell.position.y,w.ground,node,w.D.r);
   const pathLandingMesh=PRPG.studentUnionPathLandingPreview(T,pathLanding);
   if(Boolean(pathLandingMesh)!==(pathLanding?.status==='candidate'))throw Error('Mapped path landing preview identity mismatch');
   if(pathLandingMesh&&pathLandingMesh.geometry.getAttribute('position').count!==(pathLanding.vertices.length+pathLanding.skirtVertices.length)/3)throw Error('Mapped path skirt mesh mismatch');
   if(Boolean(upperArrivalMesh)!==(upperArrival?.status==='candidate'))throw Error('Upper arrival preview identity mismatch');
   if(Boolean(grade)!==Boolean(upper))throw Error('Upper grade preview identity mismatch');
   if(!upper||!grade)throw Error('Upper portal artifact has no corresponding runtime preview');
   if(upper){
    for(const k of ['lift','threshold','upperScale'])if(Math.abs(upperPlan.grade[k]-grade[k])>1e-6)throw Error('Upper plan DEM mismatch '+k);
    if(Math.abs(upperPlan.grade.baseY-shell.position.y)>1e-6)throw Error('Upper plan shell base mismatch');
    const bytes=Uint8Array.from(atob(upperBase64),c=>c.charCodeAt(0));
    const raisedAsset=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(bytes.buffer,'',resolve,reject));
    upperDetail=raisedAsset.scene;
    upperDetail.position.set(upperRow.center[0],0,upperRow.center[1]);upperDetail.visible=false;shell.add(upperDetail);
    let upperTriangles=0,upperMeshes=0;
    upperDetail.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');
     if(!p||!n||p.count!==n.count||!p.array.every(Number.isFinite)||!n.array.every(Number.isFinite)||!o.material?.isMeshStandardMaterial)throw Error('Invalid upper portal mesh');
     upperTriangles+=(g.index?.count??p.count)/3;upperMeshes++;
    });
    if(!upperMeshes||upperTriangles!==upperRow.triangles)throw Error('Upper portal triangle count mismatch');
    w.scene.updateMatrixWorld(true);
    const raisedBounds=new T.Box3().setFromObject(upperDetail,true);
    const expectedBounds=new T.Box3().setFromPoints(upperPlan.panels.flatMap(p=>p.vertices).map(([x,y,z])=>shell.localToWorld(new T.Vector3(x,y,z))));
    const error=Math.max(...['x','y','z'].flatMap(k=>[Math.abs(raisedBounds.min[k]-expectedBounds.min[k]),Math.abs(raisedBounds.max[k]-expectedBounds.max[k])]));
    if(error>.12||raisedBounds.max.y>shell.position.y+height-.1)throw Error('Upper portal world bounds mismatch');
    upperAudit={triangles:upperTriangles,meshes:upperMeshes,worldBounds:bounds(raisedBounds),maxBoundsErrorM:error};
    shell.add(upper);detail.visible=false;fallback.visible=false;
    if(upperArrivalMesh){upperArrivalMesh.visible=false;w.scene.add(upperArrivalMesh);}
    if(pathLandingMesh){pathLandingMesh.visible=false;w.scene.add(pathLandingMesh);}
    try{
     w.scene.updateMatrixWorld(true);
     const box=new T.Box3().setFromObject(upper,true);
     if(box.max.y>shell.position.y+height-.1||grade.threshold<arrival.doorGround.max)throw Error('Upper grade envelope or threshold failed');
     for(const view of side.candidates){
      camera.position.set(...view.camera);camera.lookAt(placement.center[0],grade.threshold+1.6,placement.center[1]);camera.updateMatrixWorld(true);
      for(const mode of ['upper-grade-reference','upper-grade-candidate','upper-blender-candidate',...(upperArrivalMesh?['upper-arrival-candidate']:[]),...(pathLandingMesh?['mapped-path-landing-candidate']:[])]){
       fallback.visible=mode==='upper-grade-reference';upperDetail.visible=mode==='upper-blender-candidate';upper.visible=!fallback.visible&&!upperDetail.visible;
       if(Number(fallback.visible)+Number(upper.visible)+Number(upperDetail.visible)!==1)throw Error('Upper portal double render');
       if(upperArrivalMesh)upperArrivalMesh.visible=mode==='upper-arrival-candidate';
       if(pathLandingMesh)pathLandingMesh.visible=mode==='mapped-path-landing-candidate';
       w.renderer.render(w.scene,camera);const png=w.renderer.domElement.toDataURL('image/png');
       shots.push({offset:view.offsetM,mode,png:png.slice(22)});
      }
     }
     // Dedicated oblique side views, with a constant camera and upper portal
     // in both frames. Only the stone connector is toggled.
     if(pathLandingMesh){
      const {center:edgeCenter,angle,side:edgeSide}=placement,c=Math.cos(angle),s=Math.sin(angle);
      const front=2.38,end=grade.outwardM,eps=1e-5;
      const seam={sill:new Set(),road:new Set(),sillError:0,roadError:0};
      for(let i=0;i<pathLanding.vertices.length;i+=3){
       const [x,y,z]=pathLanding.vertices.slice(i,i+3),out=edgeSide*(-s*(x-edgeCenter[0])+c*(z-edgeCenter[1]));
       if(Math.abs(out-front)<eps){seam.sill.add(x.toFixed(6)+','+z.toFixed(6));seam.sillError=Math.max(seam.sillError,Math.abs(y-grade.threshold));}
       if(Math.abs(out-end)<eps){const g=w.ground(x,z);if(!Number.isFinite(g))throw Error('Mapped path missing seam terrain');seam.road.add(x.toFixed(6)+','+z.toFixed(6));seam.roadError=Math.max(seam.roadError,Math.abs(y-g-.11));}
      }
      const expected=Math.ceil(pathLanding.widthM/.20)+1;
      pathSeams={sillVertices:seam.sill.size,roadVertices:seam.road.size,expected,sillErrorM:seam.sillError,roadErrorM:seam.roadError};
      if(seam.sill.size!==expected||seam.road.size!==expected||seam.sillError>eps||seam.roadError>eps)throw Error('Mapped path connector seam mismatch');
      const center=new T.Box3().setFromObject(pathLandingMesh,true).getCenter(new T.Vector3());
      fallback.visible=false;upper.visible=true;upperDetail.visible=false;if(upperArrivalMesh)upperArrivalMesh.visible=false;
      for(const sign of [-1,1]){
       const x=center.x+sign*c*4.5-edgeSide*s*1.2,z=center.z+sign*s*4.5+edgeSide*c*1.2,g=w.ground(x,z);
       if(!Number.isFinite(g))throw Error('Mapped path side camera terrain unavailable');
       camera.position.set(x,g+1.7,z);camera.lookAt(center);camera.updateMatrixWorld(true);
       let clearance=Infinity;
       for(let i=0;i<20;i++){
        const t=i/20,p=camera.position.clone().lerp(center,t),ground=w.ground(p.x,p.z);
        if(!Number.isFinite(ground))throw Error('Mapped path side ray terrain unavailable');
        clearance=Math.min(clearance,p.y-ground);
       }
       const offset=sign<0?'side-left':'side-right';
       sideViews.push({offset,camera:camera.position.toArray(),target:center.toArray(),minTerrainClearanceM:clearance});
       for(const visible of [false,true]){
        pathLandingMesh.visible=visible;w.renderer.render(w.scene,camera);
        const png=w.renderer.domElement.toDataURL('image/png');
        shots.push({offset,mode:visible?'mapped-path-side-candidate':'mapped-path-side-reference',png:png.slice(22)});
       }
      }
     }
    }finally{
     shell.remove(upper);
     if(pathLandingMesh){w.scene.remove(pathLandingMesh);pathLandingMesh.geometry.dispose();pathLandingMesh.material.dispose();}
     if(upperArrivalMesh){w.scene.remove(upperArrivalMesh);upperArrivalMesh.geometry.dispose();upperArrivalMesh.material.dispose();}
     upper.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material])){m?.map?.dispose();m?.dispose();}});
    }
   }
   return {scope:'portal-only-not-runtime',schematic:true,terrainOnly:true,eyeHeightM:1.7,edge:side.edge,sides,arrival,upperGrade:grade,upperArrival,pathLanding,near:bounds(near),reference:bounds(far),planned:bounds(planned),triangles,meshes,samples,sideViews,pathSeams,upperAudit,shots};
  }finally{
   fallback.visible=oldVisible;shell.remove(detail);
   if(upperDetail){shell.remove(upperDetail);upperDetail.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]))m?.dispose();});}
   w.renderer.render(w.scene,w.camera);
  }
 },{row,plan,base64:glb.toString('base64'),upperRow,upperPlan,upperBase64:upperGLB.toString('base64')});
 assert.equal(report.shots.length,(report.arrival.status==='candidate'?9:6)+(report.upperGrade?9:0)+(report.upperArrival?.status==='candidate'?3:0)+(report.pathLanding?.status==='candidate'?7:0));
 if(report.pathLanding?.status==='candidate'){
  assert.equal(report.sideViews.length,2);assert.equal(report.pathSeams.sillVertices,report.pathSeams.expected);assert.equal(report.pathSeams.roadVertices,report.pathSeams.expected);
  assert(report.pathSeams.sillErrorM<=1e-5&&report.pathSeams.roadErrorM<=1e-5);
  assert(report.sideViews.every(v=>v.camera.every(Number.isFinite)&&v.target.every(Number.isFinite)&&Number.isFinite(v.minTerrainClearanceM)));
 }else{assert.equal(report.sideViews.length,0);assert.equal(report.pathSeams,null);}
 if(report.upperArrival){assert.equal(report.upperArrival.scope,'upper-arrival-preview-only');assert.equal(Boolean(report.upperArrival.parts.length),report.upperArrival.status==='candidate');}
 if(report.pathLanding){assert.equal(report.pathLanding.scope,'mapped-path-landing-preview-only');assert.equal(Boolean(report.pathLanding.vertices.length),report.pathLanding.status==='candidate');if(report.pathLanding.status==='candidate'){assert(report.pathLanding.roadIds.length>0);assert(report.pathLanding.vertices.every(Number.isFinite));assert(report.pathLanding.skirtVertices.length>0&&report.pathLanding.skirtVertices.length%18===0&&report.pathLanding.skirtVertices.every(Number.isFinite));assert(report.pathLanding.maxVisualGrade<=.35);}}
 if(report.upperGrade){assert.equal(report.upperGrade.scope,'upper-grade-preview-only');assert.equal(report.upperGrade.entranceOsm,1494285192);assert(report.upperGrade.upperScale>=.60&&report.upperGrade.upperScale<=1);}
 assert(report.upperAudit&&report.upperAudit.triangles===upperRow.triangles&&report.upperAudit.maxBoundsErrorM<=.12);
 assert.equal(report.arrival.scope,'visual-candidate-only');
 assert.equal(Boolean(report.arrival.proposal),report.arrival.status==='candidate');
 assert.equal(report.triangles,row.triangles);
 assert.equal(report.eyeHeightM,1.7);
 for(const side of report.sides){assert.equal(side.candidates.length,3);assert(side.candidates.every(v=>Number.isFinite(v.minGroundClearanceM)&&v.terrainObstructed===(v.minGroundClearanceM<=0)))}
 for(const shot of report.shots){
  const bytes=Buffer.from(shot.png,'base64');
  assert(bytes.length>1000&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
  fs.writeFileSync(path.join(output,'student-union-'+name+'-'+shot.offset+'-'+shot.mode+'.png'),bytes);
 }
 delete report.shots;
 fs.writeFileSync(path.join(output,'student-union-pedestrian-'+name+'.json'),JSON.stringify(report,null,2));
 console.log('Student union staged portal pedestrian audit '+name+' (visual review required, not activation)');
}
// Actual-map audit of the schematic graduate veranda fallback. No new GLB
// or photo match is implied. Reuse the existing cloned-camera WebGL audit
// and fixed-camera draw comparison; run on both desktop and mobile.
async function auditGraduateApartments(page,name){
 const report=await page.evaluate(()=>{
  const w=__g.world,T=THREE,results=[],shots=[];
  const ids=[136243064,136243065,136243081,136243098];
  try{
   for(const id of ids){
    const b=w.D.b.find(x=>x.osm===id),matches=[];
    w.scene.traverse(o=>{if(o.isMesh&&o.userData?.osmWayId===id)matches.push(o)});
    if(!b||matches.length!==1)throw Error('Graduate apartment identity mismatch '+id);
    const shell=matches[0],detail=shell.getObjectByName('graduate-apartment-schematic-veranda-sills');
    const ref=shell.userData.graduateApartmentReference;
    if(!ref?.estimated||ref.individualPhotoMatched!==false||!detail?.isMesh||detail.userData.schematic!==true)throw Error('Missing schematic veranda fallback '+id);
    const profile=PRPG.facadeProfile(b,PRPG.facadeObservations?.[String(id)]);
    const expected=PRPG.dormSillPlan(shell.geometry,profile,20).length;
    const g=detail.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),ix=g.index;
    if(profile.frontage!=='graduate-veranda'||!Number.isInteger(expected)||expected<1||expected>600||
       detail.userData.sillCount!==expected||!p||!n||!ix||p.count!==expected*20||n.count!==p.count||
       ix.count!==expected*30||!p.array.every(Number.isFinite)||!n.array.every(Number.isFinite))
      throw Error('Graduate veranda geometry/budget mismatch '+id);
    for(let i=0;i<ix.count;i++)if(ix.getX(i)<0||ix.getX(i)>=p.count)throw Error('Invalid veranda index '+id);
    const box=new T.Box3().setFromObject(shell),sphere=box.getBoundingSphere(new T.Sphere());
    if(!Number.isFinite(sphere.radius)||sphere.radius<=0)throw Error('Invalid graduate apartment bounds '+id);
    const camera=w.camera.clone(),half=T.MathUtils.degToRad(camera.fov/2);
    const horizontal=Math.atan(Math.tan(half)*camera.aspect);
    const fit=sphere.radius/Math.sin(Math.min(half,horizontal));
    const samples=[],was=detail.visible;
    try{
     for(const [view,scale] of [['framed',1.15],['distant',1.85]]){
      camera.position.copy(sphere.center).add(new T.Vector3(1,.38,1).normalize().multiplyScalar(fit*scale));
      camera.lookAt(sphere.center);camera.updateMatrixWorld(true);
      // Fixed camera A/B, no device-FPS claim or synthetic LOD toggle.
      const draw=visible=>{
       detail.visible=visible;w.renderer.render(w.scene,camera);
       const {calls,triangles}=w.renderer.info.render;
       if(!Number.isFinite(calls)||!Number.isFinite(triangles))throw Error('Invalid veranda draw stats '+id);
       return {calls,triangles};
      };
      const off=draw(false),on=draw(true);
      if(on.calls-off.calls!==1||on.triangles-off.triangles!==ix.count/3)
       throw Error('Graduate veranda fixed-camera draw mismatch '+id+' '+view);
      const png=w.renderer.domElement.toDataURL('image/png');
      if(!png.startsWith('data:image/png;base64,'))throw Error('Missing graduate apartment render '+id);
      shots.push({id,view,png:png.slice(22)});
      samples.push({view,distanceM:camera.position.distanceTo(sphere.center),off,on,addedCalls:on.calls-off.calls,addedTriangles:on.triangles-off.triangles});
     }
    }finally{detail.visible=was;}
    // Exercise the actual per-frame landmark hook, not a manually toggled
    // visibility flag. Keep the full shell and textured veranda at distance.
    const saved=w.avatar.position.clone(),options=w.options;
    const x1=Math.max(...b.p.map(p=>p[0])),z=(Math.min(...b.p.map(p=>p[1]))+Math.max(...b.p.map(p=>p[1])))/2;
    const lod=[];
    try{
     for(const [quality,limit] of [['low',60],['high',115]]){
      w.options={...options,quality};
      for(const [offset,visible] of [[limit+20,false],[limit-1,true],[limit+11,true],[limit+12,false],[limit+1,false]]){
       w.avatar.position.set(x1+offset,saved.y,z);w.updateLandmarks(0);
       if(detail.visible!==visible||!shell.visible)throw Error('Graduate veranda runtime LOD mismatch '+id+' '+quality+' '+offset);
       lod.push({quality,offset,visible:detail.visible});
      }
     }
    }finally{w.avatar.position.copy(saved);w.options=options;w.updateLandmarks(0);}
    results.push({id,floors:profile.floors,estimated:true,individualPhotoMatched:false,sills:expected,triangles:ix.count/3,bufferBytes:p.array.byteLength+n.array.byteLength+ix.array.byteLength,samples,lod});
   }
  }finally{w.renderer.render(w.scene,w.camera);}
  return {results,shots};
 });
 assert.equal(report.results.length,4);
 assert.equal(report.shots.length,8);
 for(const shot of report.shots){
  const bytes=Buffer.from(shot.png,'base64');
  assert(bytes.length>1000&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
  fs.writeFileSync(path.join(output,'graduate-'+name+'-'+shot.id+'-'+shot.view+'.png'),bytes);
 }
 fs.writeFileSync(path.join(output,'graduate-veranda-'+name+'.json'),JSON.stringify(report.results,null,2));
 console.log('Graduate veranda actual-map render audit '+name+' '+JSON.stringify(report.results));
}
async function auditGraduateCandidates(page,name){
 const dir=path.join(output,'graduate-candidate');
 const plans=JSON.parse(fs.readFileSync(path.join(output,'graduate-candidate-plans.json'),'utf8'));
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 const ids=[136243064,136243065,136243081,136243098],results=[];
 assert.equal(manifest.schema,1);assert.match(manifest.generator,/^Blender \d/);
 assert.deepEqual(manifest.models.map(r=>r.osm).sort((a,b)=>a-b),ids);
 assert.deepEqual(plans.map(p=>p.id).sort((a,b)=>a-b),ids);
 for(const row of manifest.models){
  const plan=plans.find(p=>p.id===row.osm);
  assert.equal(row.file,row.osm+'.glb');
  assert.equal(plan.scope,'graduate-candidate-not-runtime');
  assert.equal(plan.individualPhotoMatched,false);assert.equal(plan.estimated,true);
  assert.equal(plan.planVersion,'graduate-veranda-grade-candidate-v4');
  assert.equal(plan.grade.source,'game-dem-not-survey');
  assert(Number.isFinite(plan.grade.baseY)&&Number.isInteger(plan.grade.raisedBays)&&Number.isInteger(plan.grade.omittedBays));
  assert.equal(row.status,'reference-informed-schematic');
  assert.equal(row.scope,plan.scope);assert.equal(row.gradeBaseY,plan.grade.baseY);
  assert.equal(row.planVersion,plan.planVersion);assert.equal(row.height,plan.height);
  assert.equal(row.floors,plan.floors);assert.equal(row.panels,plan.panels.length);
  assert.deepEqual(row.ring,plan.ring);assert.deepEqual(row.center,plan.center);
  const raw=fs.readFileSync(path.join(dir,row.file)),exported=validateGLB(raw,row);
  assert.equal(exported.materials,4);assert.equal(exported.meshes,4);
  assert(row.triangles<=55000&&row.bytes<=3500000,'Staged graduate budget exceeded');
  assert.equal(fs.readFileSync(path.join(dir,row.osm+'.blend')).toString('ascii',0,7),'BLENDER');
  const gltf=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
  assert(!gltf.images?.length&&!gltf.textures?.length,'Unexpected source imagery');
  const glass=gltf.materials.find(m=>m.name==='glass #526976')?.pbrMetallicRoughness;
  assert(glass&&Math.abs(glass.roughnessFactor-.65)<1e-5&&Math.abs(glass.metallicFactor-.02)<1e-5,'Graduate glass PBR');
  assert.equal(plan.panels.filter(p=>p.role==='metal'&&p.depth===.135).length,
    3*plan.panels.filter(p=>p.role==='glass').length,'Graduate atlas mullions');
  const panes=plan.panels.filter(p=>p.role==='glass'),rails=plan.panels.filter(p=>p.role==='metal'&&p.depth===.145);
  assert.equal(rails.length,panes.length,'Graduate horizontal glazing rails');
  for(let i=0;i<panes.length;i++){
   const g=panes[i],r=rails[i];
   assert.deepEqual(r.a,g.a);assert.equal(r.x1,g.x1);assert.equal(r.x2,g.x2);
   assert(r.y1>g.y1&&r.y2<g.y2&&r.back>=g.depth);
  }
  assert(!gltf.nodes.some(n=>['matrix','translation','rotation','scale'].some(k=>k in n)));
  const report=await page.evaluate(async ({row,plan,base64})=>{
   const w=__g.world,T=THREE,b=w.D.b.find(b=>b.osm===row.osm),matches=[];
   w.scene.traverse(o=>{if(o.isMesh&&o.userData?.osmWayId===row.osm)matches.push(o)});
   if(!b||matches.length!==1||JSON.stringify(b.p)!==JSON.stringify(row.ring)||JSON.stringify(b.c)!==JSON.stringify(row.center))throw Error('Graduate candidate map identity mismatch');
   const shell=matches[0],fallback=shell.getObjectByName('graduate-apartment-schematic-veranda-sills');
   if(!fallback||!shell.userData.graduateApartmentReference?.estimated)throw Error('Missing original graduate fallback');
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
   const asset=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(bytes.buffer,'',resolve,reject));
   const detail=asset.scene,was=fallback.visible;
   let triangles=0,meshes=0;
   detail.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');
    if(!p||!n||p.count!==n.count||!p.array.every(Number.isFinite)||!n.array.every(Number.isFinite)||!o.material?.isMeshStandardMaterial)throw Error('Invalid graduate candidate mesh');
    triangles+=(g.index?.count??p.count)/3;meshes++;
   });
   if(meshes!==4||triangles!==row.triangles)throw Error('Graduate candidate mesh count mismatch');
   detail.position.set(row.center[0],0,row.center[1]);detail.visible=false;shell.add(detail);
   const shots=[],samples=[];
   try{
    w.scene.updateMatrixWorld(true);
    const actual=new T.Box3().setFromObject(detail,true),planned=new T.Box3();
    for(const p of plan.panels)for(const x of [p.x1,p.x2])for(const y of [p.y1,p.y2])for(const d of [p.back,p.depth]){
     planned.expandByPoint(shell.localToWorld(new T.Vector3(p.a[0]+p.ux*x+p.nx*d,y,p.a[1]+p.uz*x+p.nz*d)));
    }
    const error=Math.max(...['x','y','z'].flatMap(k=>[Math.abs(actual.min[k]-planned.min[k]),Math.abs(actual.max[k]-planned.max[k])]));
    if(!Number.isFinite(error)||error>.03)throw Error('Graduate candidate alignment '+error);
    const sides=PRPG.facadeGroundAudit(row.ring,row.height,shell.position.y,w.ground);
    if(sides.length!==row.ring.length||sides.some(s=>s.candidates.length!==3))throw Error('Graduate terrain audit incomplete');
    const length=i=>Math.hypot(row.ring[(i+1)%row.ring.length][0]-row.ring[i][0],row.ring[(i+1)%row.ring.length][1]-row.ring[i][1]);
    const selected=sides.slice().sort((a,b)=>length(b.edge)-length(a.edge)||a.edge-b.edge).slice(0,2);
    const camera=w.camera.clone();
    for(const s of selected){
     const view=s.candidates.slice().sort((a,b)=>Number(a.terrainObstructed)-Number(b.terrainObstructed)||Math.abs(a.offsetM-12)-Math.abs(b.offsetM-12))[0];
     camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
     for(const mode of ['reference','candidate']){
      fallback.visible=mode==='reference';detail.visible=mode==='candidate';
      w.renderer.render(w.scene,camera);
      const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
      if(!png.startsWith('data:image/png;base64,'))throw Error('Missing graduate candidate screenshot');
      shots.push({edge:s.edge,mode,png:png.slice(22)});
      samples.push({edge:s.edge,mode,view,calls:info.calls,triangles:info.triangles});
     }
    }
    // DEM-only all-storey contact diagnostics; do not infer surveyed entrances.
    if(Math.abs(plan.grade.baseY-shell.position.y)>1e-6)throw Error('Graduate candidate DEM base mismatch');
    const contacts=plan.panels.filter(p=>p.role==='glass'||p.role==='metal'||p.role==='ledge').map(p=>{
     let min=Infinity;
     const count=Math.max(1,Math.ceil((p.x2-p.x1)/.15));
     for(let i=0;i<=count;i++)for(const d of [p.back,p.depth]){
      const x=p.x1+(p.x2-p.x1)*i/count;
      const y=w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d);
      if(!Number.isFinite(y))throw Error('Invalid graduate ground sample');
      min=Math.min(min,shell.position.y+p.y1-y);
     }
     return min;
    });
    if(!contacts.length||contacts.some(v=>v<.1))throw Error('Graduate candidate detail intersects DEM');
    return {shots,samples,sides,eyeHeightM:1.7,maxBoundsErrorM:error,contacts,buriedPanes:contacts.filter(v=>v<0).length,worstClearanceM:Math.min(...contacts)};
   }finally{
    shell.remove(detail);fallback.visible=was;
    detail.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
    w.renderer.render(w.scene,w.camera);
   }
  },{row,plan,base64:raw.toString('base64')});
  assert.equal(report.shots.length,4);assert.equal(report.samples.length,4);
  for(const s of report.shots){
   const bytes=Buffer.from(s.png,'base64');
   assert(bytes.length>1000&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
   fs.writeFileSync(path.join(output,'graduate-candidate-'+name+'-'+row.osm+'-edge-'+s.edge+'-'+s.mode+'.png'),bytes);
  }
  delete report.shots;results.push({osm:row.osm,exported,...report});
 }
 fs.writeFileSync(path.join(output,'graduate-candidate-pedestrian-'+name+'.json'),JSON.stringify({status:'staged-visual-review-required',results},null,2));
 console.log('Graduate staged GLB pedestrian audit '+name+'; visual review required');
}

// Exercise the original runtime loader with the actual CI GLB, not manual
// visibility toggles. The test intercepts only its manifest/asset requests;
// the published site remains unchanged until a separate promotion.
async function auditGraduateRuntimePilot(page,name){
 const dir=path.join(output,'graduate-candidate'),id=136243065;
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 const row=manifest.models.find(r=>r.osm===id);
 assert(row&&row.scope==='graduate-candidate-not-runtime'&&Number.isFinite(row.gradeBaseY));
 const raw=fs.readFileSync(path.join(dir,row.file));validateGLB(raw,row);
 assert(!fs.existsSync(path.join(root,row.file)),'Pilot must not be published yet');
 const manifestRoute='**/models/blender-buildings/manifest.json',assetRoute='**/models/blender-buildings/'+row.file+'*';
 let mode='staged',requests=0;
 await page.evaluate(async()=>{await __g.world.blenderResidencesReady;});
 await page.route(manifestRoute,route=>route.fulfill({contentType:'application/json',body:JSON.stringify({schema:1,models:[{...row,scope:mode==='staged'?row.scope:'graduate-runtime-pilot',gradeBaseY:row.gradeBaseY+(mode==='stale'?1:0)}]})}));
 await page.route(assetRoute,route=>{requests++;return mode==='missing'?route.fulfill({status:404,body:''}):route.fulfill({contentType:'model/gltf-binary',body:raw})});
 try{
  const report=await runPilotPhase(page,id,'staged');
  assert.equal(report.loaded,0);assert.equal(requests,0);
  const outcomes=[report];
  // Each phase uses the same real loader and restores the world in finally.
  for(const phase of ['stale','missing','success']){
   mode=phase;
   // Reuse the exact page evaluation body above via a local browser function
   // defined by the test below rather than introducing production test hooks.
   const result=await runPilotPhase(page,id,phase);
   outcomes.push(result);
  }
  assert.equal(requests,2,'Only eligible pilot assets may be requested');
  fs.writeFileSync(path.join(output,'graduate-runtime-pilot-'+name+'.json'),JSON.stringify({status:'test-only-not-published',outcomes},null,2));
 }finally{await page.unroute(manifestRoute);await page.unroute(assetRoute)}
}

async function runPilotPhase(page,id,phase){
 return page.evaluate(async ({id,phase})=>{
   const w=__g.world;
   let building;w.scene.traverse(o=>{if(o.isMesh&&o.userData?.osmWayId===id)building=o});
   if(!building)throw Error('Pilot building missing');
   const fallback=building.getObjectByName('graduate-apartment-schematic-veranda-sills');
   const original={update:w.updateLandmarks,assets:w.blenderResidences,position:w.avatar.position.clone(),options:w.options};
   let entries=[];
   try{
    const b=w.D.b.find(b=>b.osm===id),x1=Math.max(...b.p.map(p=>p[0])),z=b.c[1];
    w.options={...original.options,quality:'low'};
    w.avatar.position.x=x1+30;w.avatar.position.z=z;original.update(0);
    if(!fallback.visible||!building.visible)throw Error('Missing baseline veranda');
    entries=await PRPG.initBlenderResidences(w);
    if(phase!=='success'){
     if(entries.length||!fallback.visible||!building.visible)throw Error('Rejected pilot altered fallback');
     return {phase,loaded:0};
    }
    if(entries.length!==1||!entries[0].graduate)throw Error('Pilot runtime load failed');
    const e=entries[0],samples=[];
    for(const quality of ['low','medium','high']){
     w.options={...original.options,quality};const limit=quality==='low'?60:115;
     for(const [d,near] of [[limit+20,false],[limit-1,true],[limit+5,true],[limit+13,false],[limit+5,false]]){
      w.avatar.position.x=x1+d;w.updateLandmarks(0);
      if(e.detail.visible!==near||e.near!==near||!building.visible||(near&&fallback.visible))throw Error('Graduate runtime LOD mismatch '+quality+' '+d);
      samples.push({quality,d,near});
     }
    }
    // Fixed pedestrian camera; synchronized software-render timings are
    // diagnostic only, not hardware/mobile FPS claims.
    const camera=w.camera.clone(),sides=PRPG.facadeGroundAudit(b.p,Math.max(2,Math.min(80,Number(b.h)||8)),building.position.y,w.ground);
    const view=sides.flatMap(s=>s.candidates).find(v=>!v.terrainObstructed)||sides[0].candidates[0];
    camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
    const frames=[];
    for(const near of [false,true]){
     w.avatar.position.x=x1+(near?15:150);w.updateLandmarks(0);
     if(e.detail.visible!==near)throw Error('Pilot render LOD mismatch');
     for(let i=0;i<3;i++){const t=performance.now();w.renderer.render(w.scene,camera);w.renderer.getContext().finish();frames.push({near,ms:performance.now()-t,triangles:w.renderer.info.render.triangles,calls:w.renderer.info.render.calls});}
    }
    return {phase,loaded:1,samples,frames};
   }finally{
    for(const e of entries){e.detail.removeFromParent();e.detail.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
    w.updateLandmarks=original.update;w.blenderResidences=original.assets;w.options=original.options;
    w.avatar.position.copy(original.position);original.update(0);w.renderer.render(w.scene,w.camera);
   }
  },{id,phase});
}

async function run(){
 fs.mkdirSync(output,{recursive:true});
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const outcome=process.env.POSTECH_BLENDER_OUTCOME;
 if(outcome==='failure'){
  assert.equal(manifest.models.length,0,'failed export must not publish partial models');
  fs.writeFileSync(path.join(output,'blender-render-status.json'),JSON.stringify({status:'export-failed-fallback-only'},null,2));
  console.log('Blender export failed; actual model render audit NOT performed');return;
 }
 // Empty manifest is not evidence of a successful Blender export.
 validateManifest(manifest);
 const exported=manifest.models.map(row=>{
  const source=path.join(output,'blender-source',row.osm+'.blend');
  assert(fs.statSync(source).size>12,'missing Blender authoring file');
  return validateGLB(fs.readFileSync(path.join(root,row.file)),row);
 });
 const {chromium}=require('playwright');
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 for(const [name,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
  const page=await browser.newPage(options);
  try{
   await page.goto('http://localhost:8765/postech-rpg/?title=1&server=off',{waitUntil:'load'});
   await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
   await auditStudentUnion(page,name);
   await auditGraduateApartments(page,name);
    await auditGraduateCandidates(page,name);
    await auditGraduateRuntimePilot(page,name);
   const report=await page.evaluate(async rows=>{
    const w=__g.world,T=THREE,assets=await w.blenderResidencesReady,start=w.avatar.position.clone(),oldOptions=w.options;
    const results=[],shots=[];
    if(assets.length!==rows.length)throw Error('Not all exported GLBs loaded');
    function setDistance(o,d){w.avatar.position.x=o.c[0]+d;w.avatar.position.z=o.c[1];w.updateLandmarks(0)}
    function requireState(o,near){if(o.detail.visible!==near||o.fallback.visible===near)throw Error('LOD visibility mismatch '+o.id)}
    try{
     for(const row of rows){
      const o=assets.find(a=>a.id===row.osm);
      if(!o)throw Error('Missing loaded residence '+row.osm);
      let triangles=0,meshes=0;
      o.detail.traverse(x=>{
       if(!x.isMesh)return;
       const g=x.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');
       if(!p||!n||p.count!==n.count||!p.array.every(Number.isFinite)||!n.array.every(Number.isFinite))throw Error('Invalid loaded mesh '+row.osm);
       if(!x.material?.isMeshStandardMaterial)throw Error('Missing PBR material '+row.osm);
       triangles+=(g.index?.count??p.count)/3;meshes++;
      });
      if(!meshes||triangles!==row.triangles)throw Error('Loaded geometry does not match export '+row.osm);
      w.options={...oldOptions,quality:'low'};
      for(const [d,near] of [[80,false],[59,true],[65,true],[73,false],[65,false]]){setDistance(o,d);requireState(o,near)}
      w.options={...oldOptions,quality:'high'};
      for(const [d,near] of [[140,false],[114,true],[120,true],[128,false],[120,false]]){setDistance(o,d);requireState(o,near)}
      setDistance(o,0);requireState(o,true);
      o.detail.updateWorldMatrix(true,true);
      const box=new T.Box3().setFromObject(o.detail),sphere=box.getBoundingSphere(new T.Sphere());
      const y=o.detail.parent.position.y,body=new T.Box3(),clock=new T.Box3();
      let clockTriangles=0,clockMeshes=0;
      o.detail.traverse(x=>{
       if(!x.isMesh)return;
       if(x.name.startsWith('clock-tower-')){
        clock.expandByObject(x);clockMeshes++;
        clockTriangles+=(x.geometry.index?.count??x.geometry.getAttribute('position').count)/3;
       }else body.expandByObject(x);
      });
      if(!Number.isFinite(sphere.radius)||sphere.radius<=0||body.isEmpty()||Math.abs(body.min.y-y)>.3||Math.abs(body.max.y-y-row.height)>.3)throw Error('GLB body height/origin mismatch '+row.osm);
      let clockAudit=null;
      if(row.osm===136188889){
       const plan=PRPG.memorialClockPlan(row.ring,row.height),far=o.fallback.getObjectByName('mueunjae-open-clock-tower');
       if(plan.length!==68||row.towerBeams!==68||clockMeshes!==3||clockTriangles!==68*12||clock.isEmpty()||far?.userData.beamCount!==68)throw Error('Missing actual or fallback clock geometry');
       const farBox=new T.Box3().setFromObject(far);
       if(Math.abs(clock.min.y-y-row.height)>.15||Math.abs(clock.max.y-y-row.height-4.35)>.15||Math.abs(box.max.y-clock.max.y)>1e-6)throw Error('Clock roof contact/height mismatch');
       if(!body.containsPoint(new T.Vector3(clock.min.x,body.max.y,clock.min.z))||!body.containsPoint(new T.Vector3(clock.max.x,body.max.y,clock.max.z)))throw Error('Clock outside body envelope');
       for(const axis of ['x','y','z'])if(Math.abs(clock.min[axis]-farBox.min[axis])>.2||Math.abs(clock.max[axis]-farBox.max[axis])>.2)throw Error('Clock near/far bounds mismatch '+axis);
       clockAudit={beams:plan.length,meshes:clockMeshes,triangles:clockTriangles,roofRiseM:clock.max.y-y-row.height,nearBounds:{min:clock.min.toArray(),max:clock.max.toArray()},farBounds:{min:farBox.min.toArray(),max:farBox.max.toArray()}};
      }else if(clockMeshes||Math.abs(box.max.y-y-row.height)>.3)throw Error('Unexpected roof extension '+row.osm);
      for(const [axis,i] of [['x',0],['z',1]]){
       const lo=Math.min(...row.ring.map(p=>p[i])),hi=Math.max(...row.ring.map(p=>p[i]));
       if(Math.abs(box.min[axis]-lo)>.5||Math.abs(box.max[axis]-hi)>.5)throw Error('GLB footprint alignment mismatch '+row.osm);
      }
      if(row.osm===397201294){
       const mapped=w.D.b.find(b=>b.osm===row.osm),library=w.D.b.find(b=>b.osm===136182168);
       const plan=PRPG.residenceFacadePlan(mapped,row.ring,row.height,null,library?.c,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!plan.some(p=>p.colour==='#3f7476'&&p.role==='glass'))throw Error('C5 plan/export mismatch');
       let samples=0;
       for(const p of plan.filter(q=>q.role==='glass'||q.role==='metal')){
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
        for(let k=0;k<=n;k++)for(const d of [Math.max(.008,p.depth-.045),p.depth]){
         const x=p.x1+(p.x2-p.x1)*k/n;
         const gap=y+p.y1-w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d);
         if(!Number.isFinite(gap)||gap<.1)throw Error('C5 glazing or trim buried in game DEM');
         samples++;
        }
       }
       if(!samples)throw Error('Missing C5 DEM contact samples');
      }
      if(row.osm===136186601){
       const mapped=w.D.b.find(b=>b.osm===row.osm),frontage=PRPG.boicPortalPlan(mapped,row.ring,row.height,w.ground,y);
        if(!frontage||frontage.edge!==row.frontage||frontage.edge!==o.fallback.userData.frontage||Math.abs(frontage.portalBottom-row.portalBottom)>1e-7||Math.abs(frontage.portalBottom-o.fallback.userData.portalBottom)>1e-7)throw Error('BOIC DEM portal mismatch');
        const plan=PRPG.boicFacadePlan(mapped,row.ring,row.height,frontage,w.ground,y);
        const entry=plan.find(p=>p.part==='schematic-entry');
        if(!entry||Math.abs(entry.y1-frontage.portalBottom)>1e-7||Math.abs(entry.y2-frontage.portalTop)>1e-7)throw Error('BOIC portal plan mismatch');
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!['curtain-pane','mullion','transom','roof-edge'].every(part=>plan.some(p=>p.part===part)))throw Error('BOIC plan/export mismatch');
       if(o.fallback.geometry.groups.length!==4||!Array.isArray(o.fallback.material)||o.fallback.material.length!==4)throw Error('BOIC far PBR material groups');
       // Check the rendered DEM, independently of the planner's 25 cm grid.
       // Portal and cladding have separate schematic plans and are excluded.
       let samples=0;
       for(const p of plan.filter(q=>['glazing-frame','curtain-pane','mullion','transom'].includes(q.part))){
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
        for(let k=0;k<=n;k++)for(const d of [Math.max(.008,p.depth-.045),p.depth]){
         const x=p.x1+(p.x2-p.x1)*k/n;
         const gap=y+p.y1-w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d);
         if(!Number.isFinite(gap)||gap<.1)throw Error('BOIC glazing or trim buried in game DEM');
         samples++;
        }
       }
       if(!samples)throw Error('Missing BOIC DEM contact samples');
      }
      if(row.osm===639992759){
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.nintFacadePlan(mapped,row.ring,row.height,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!['pale-cladding','ribbon-glass','punched-glass','horizontal-rail','lower-horizontal-rail','mullion','roof-fascia','roof-edge'].every(part=>plan.some(p=>p.part===part)))throw Error('NINT FAB I plan/export mismatch');
        if(plan.filter(p=>p.part==='roof-fascia').length!==plan.filter(p=>p.part==='roof-edge').length||plan.filter(p=>p.part==='lower-horizontal-rail').length!==plan.filter(p=>p.part==='horizontal-rail').length)throw Error('NINT fascia/rail pairing mismatch');
       if(o.fallback.geometry.groups.length!==4||!Array.isArray(o.fallback.material)||o.fallback.material.length!==4)throw Error('NINT far PBR material groups');
      }
      if(row.osm===137110020){
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.giftFacadePlan(mapped,row.ring,row.height,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||
          !['silver-cladding','central-glazing','horizontal-louver','roof-edge','schematic-entry','entry-mullion','entry-header'].every(part=>plan.some(p=>p.part===part)))throw Error('GIFT plan/export mismatch');
       if(o.fallback.geometry.groups.length!==4||!Array.isArray(o.fallback.material)||o.fallback.material.length!==4)throw Error('GIFT far PBR material groups');
       // Check actual rendered vertices, not just the manifest panel count.
       // A bounding rectangle can have the same count as the diagonal face.
       const frames=plan.filter(p=>p.part==='diagonal-frame'||p.part==='upper-frame');
       if(frames.length!==2||new Set(frames.map(p=>p.part)).size!==2)throw Error('GIFT explicit frame plan missing');
       o.detail.updateWorldMatrix(true,true);o.fallback.updateWorldMatrix(true,false);
       const nearPoints=[],farPoints=[],point=new T.Vector3();
       o.detail.traverse(m=>{
        if(!m.isMesh||m.material?.name!=='metal #c4c6c5')return;
        const a=m.geometry.getAttribute('position');
        for(let i=0;i<a.count;i++)nearPoints.push(point.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).clone());
       });
       const geo=o.fallback.geometry,metal=geo.groups.find(g=>g.materialIndex===2);
       if(!metal||!geo.index||!nearPoints.length)throw Error('GIFT frame material missing');
       for(let i=metal.start;i<metal.start+metal.count;i++)farPoints.push(point.fromBufferAttribute(geo.getAttribute('position'),geo.index.getX(i)).applyMatrix4(o.fallback.matrixWorld).clone());
       for(const p of frames){
        if(p.vertices?.length!==8)throw Error('GIFT explicit solid incomplete '+p.part);
        for(const [i,[x,h,z]] of p.vertices.entries()){
         const expected=new T.Vector3(x,y+h,z);
         if(!nearPoints.some(v=>v.distanceToSquared(expected)<1e-6))throw Error('GIFT near frame vertex missing '+p.part+' '+i);
         if(i>=4&&!farPoints.some(v=>v.distanceToSquared(expected)<1e-6))throw Error('GIFT far frame vertex missing '+p.part+' '+i);
        }
       }
      }
      if(row.osm===136961695){
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.lgResearchFacadePlan(mapped,row.ring,row.height,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!['granite-cladding','atrium-glazing','corner-glazing','ribbon-window','roof-edge'].every(part=>plan.some(p=>p.part===part)))throw Error('LG research plan/export mismatch');
       // Verify actual DEM contact with denser independent sampling than the plan.
       for(const p of plan.filter(p=>p.role==='glass'||p.role==='metal'||p.part==='sill')){
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
        for(let k=0;k<=n;k++)for(const d of [Math.max(.008,p.depth-.11),p.depth]){
         const x=p.x1+(p.x2-p.x1)*k/n;
         if(y+p.y1<w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d))throw Error('LG research buried glazing '+p.edge+' '+p.part);
        }
       }
       if(o.fallback.geometry.groups.length!==4||!Array.isArray(o.fallback.material)||o.fallback.material.length!==4)throw Error('LG research far PBR material groups');
      }
      if(row.osm===136961597){
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.piaiFacadePlan(mapped,row.ring,row.height,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!plan.some(p=>p.part==='vertical-joint')||!plan.some(p=>p.part==='mullion'))throw Error('PIAI plan/export mismatch');
       for(const p of plan.filter(q=>['glazing','window-frame','mullion','window-sill'].includes(q.part))){
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
        for(let k=0;k<=n;k++)for(const d of [Math.max(.005,p.depth-.11),p.depth]){
         const x=p.x1+(p.x2-p.x1)*k/n;
         const h=w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d);
         if(!Number.isFinite(h)||y+p.y1<h)throw Error('PIAI buried window assembly '+p.part);
        }
       }
       if(o.fallback.geometry.groups.length!==4||!Array.isArray(o.fallback.material)||o.fallback.material.length!==4)throw Error('PIAI far PBR material groups');
      }
      if(row.osm===136189135){
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.engineering1FacadePlan(mapped,row.ring,row.height,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||row.floors!==4||!['wall','glass','metal','ledge'].every(role=>plan.some(p=>p.role===role)))throw Error('Engineering 1 plan/export mismatch');
       for(const p of plan.filter(q=>q.role==='glass'||q.role==='metal'||(q.role==='ledge'&&q.depth===.17))){
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
        for(let k=0;k<=n;k++)for(const d of [Math.max(.005,p.depth-.11),p.depth]){
         const x=p.x1+(p.x2-p.x1)*k/n;
         if(y+p.y1<w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d))throw Error('Engineering 1 buried window assembly');
        }
       }
       const roles=['wall','glass','metal','ledge'],far=o.fallback,groups=far.geometry.groups;
       const nearMaterials=[];
       o.detail.traverse(x=>{if(x.isMesh)nearMaterials.push(x.material)});
       if(!Array.isArray(far.material)||far.material.length!==4||groups.length!==4)throw Error('Engineering 1 far PBR grouping');
       let offset=0;
       roles.forEach((role,i)=>{
        const m=far.material[i],near=nearMaterials.find(n=>Math.abs(n.roughness-m.roughness)<=1e-6&&Math.abs(n.metalness-m.metalness)<=1e-6),g=groups[i];
        if(!near||!m.vertexColors||Math.abs(m.roughness-near.roughness)>1e-6||Math.abs(m.metalness-near.metalness)>1e-6||g.start!==offset||g.materialIndex!==i||g.count!==plan.filter(p=>p.role===role).length*6)throw Error('Engineering 1 PBR mismatch '+role);
        offset+=g.count;
       });
       if(offset!==far.geometry.index.count)throw Error('Engineering 1 far PBR group coverage');
      }
      if(row.osm===942763731){
       const plan=PRPG.changeupDetailPlan(row.ring,row.height);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!plan.some(p=>p.part==='mullion')||!plan.some(p=>p.part==='transom')||!plan.some(p=>p.part==='terrace-top-rail'&&p.role==='metal'))throw Error('CHANGeUP plan/export mismatch');
       for(const role of ['terrace-top-rail','terrace-rail-post']){
        const mesh=o.fallback.getObjectByName(role), members=plan.filter(p=>p.part===role);
        if(!mesh?.isInstancedMesh||mesh.count!==members.length||!mesh.boundingBox||!mesh.boundingSphere)throw Error('CHANGeUP terrace batch mismatch '+role);
        const actual=new T.Matrix4(), pos=new T.Vector3(), size=new T.Vector3(), q=new T.Quaternion();
        for(let i=0;i<members.length;i++){
         const p=members[i];mesh.getMatrixAt(i,actual);actual.decompose(pos,q,size);
         const expected=[(p.x1+p.x2)/2,(p.y1+p.y2)/2,(p.back+p.depth)/2,p.x2-p.x1,p.y2-p.y1,p.depth-p.back];
         if([...pos.toArray(),...size.toArray()].some((v,j)=>Math.abs(v-expected[j])>1e-4))throw Error('CHANGeUP terrace instance transform '+role);
        }
       }
       o.fallback.updateWorldMatrix(true,true);
       const farBox=new T.Box3().setFromObject(o.fallback);
       for(const axis of ['x','y','z'])if(Math.abs(box.min[axis]-farBox.min[axis])>.15||Math.abs(box.max[axis]-farBox.max[axis])>.15)throw Error('CHANGeUP near/far massing mismatch '+axis);
      }
      const camera=w.camera.clone(),half=T.MathUtils.degToRad(camera.fov/2),horizontal=Math.atan(Math.tan(half)*camera.aspect);
      const distance=sphere.radius/Math.sin(Math.min(half,horizontal))*1.12;
      // Freeze the avatar and the other residence for pixel comparisons.
      // LOD was exercised above; now change only this facade's visibility.
      w.avatar.position.copy(start);w.updateLandmarks(0);
      const samples=[];let different=false;
      // Replace one generic GIFT angle, not the pedestrian or opposite view.
      // Fit the explicit frame vertices rather than the whole building sphere.
      // This is an elevated model audit, not a surveyed street viewpoint.
      const giftFrame=row.osm===137110020?PRPG.giftFacadePlan(w.D.b.find(b=>b.osm===row.osm),row.ring,row.height,w.ground,y).filter(p=>p.part==='diagonal-frame'||p.part==='upper-frame'):null;
      const angles=giftFrame?[[0,'frame-front'],[5*Math.PI/4,'nw']]:[[Math.PI/4,'se'],[5*Math.PI/4,'nw']];
      if(row.osm===136188889){
       const ring=row.ring,i=row.frontage,a=ring[i],b=ring[(i+1)%ring.length];
       const area=ring.reduce((s,p,k)=>{const q=ring[(k+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0);
       angles.push([Math.atan2(-Math.sign(area)*(b[0]-a[0]),Math.sign(area)*(b[1]-a[1])),'schematic-front']);
      }
      for(const [angle,side] of angles){
       let frameAudit=null;
       if(side==='frame-front'){
        if(giftFrame.length!==2||giftFrame.some(p=>p.vertices?.length!==8||p.edge!==giftFrame[0].edge))throw Error('GIFT frame camera plan invalid');
        const points=giftFrame.flatMap(p=>p.vertices.slice(4).map(([x,h,z])=>new T.Vector3(x,y+h,z)));
        const focus=new T.Box3().setFromPoints(points).getBoundingSphere(new T.Sphere());
        const normal=new T.Vector3(giftFrame[0].nx,0,giftFrame[0].nz).normalize();
        camera.position.copy(focus.center).addScaledVector(normal,focus.radius/Math.sin(Math.min(half,horizontal))*1.18);
        camera.lookAt(focus.center);camera.updateMatrixWorld(true);
        const projected=points.map(p=>p.clone().project(camera));
        const maxNdc=Math.max(...projected.flatMap(p=>[Math.abs(p.x),Math.abs(p.y)]));
        if(!Number.isFinite(maxNdc)||maxNdc>.96||projected.some(p=>!Number.isFinite(p.z)||Math.abs(p.z)>1))throw Error('GIFT frame camera crops geometry');
        // Record mapped-shell occlusion instead of hiding neighboring geometry.
        // This diagnostic does not test every tree/prop or imply photo alignment.
        const shells=[];
        w.scene.updateMatrixWorld(true);
        w.scene.traverse(m=>{if(m.isMesh&&Number.isSafeInteger(m.userData.osmWayId)&&m.userData.osmWayId!==row.osm)shells.push(m)});
        const blockerWays=new Set();let blockedCorners=0;
        for(const p of points){
         const rayVector=p.clone().sub(camera.position),rayDistance=rayVector.length();
         const hits=new T.Raycaster(camera.position,rayVector.normalize(),0,Math.max(0,rayDistance-.05)).intersectObjects(shells,false);
         if(hits.length)blockedCorners++;
         for(const hit of hits)blockerWays.add(hit.object.userData.osmWayId);
        }
        frameAudit={schematic:true,elevated:true,cornerCount:points.length,maxNdc,blockedCorners,blockerWays:[...blockerWays],camera:camera.position.toArray(),target:focus.center.toArray()};
       }else{
        camera.position.copy(sphere.center).add(new T.Vector3(Math.cos(angle),.40,Math.sin(angle)).normalize().multiplyScalar(distance));
        camera.lookAt(sphere.center);camera.updateMatrixWorld(true);
       }
       const pair=[];
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No WebGL screenshot');
        pair.push(png);
        shots.push({osm:row.osm,side,lod,png:png.slice(22)});
        samples.push({side,lod,calls:info.calls,triangles:info.triangles,...(frameAudit?{frameAudit}:{})});
       }
       different ||= pair[0]!==pair[1];
      }
      if(!different)throw Error('Identical near/far WebGL frames '+row.osm);
      if(clockAudit){
       const focus=clock.getBoundingSphere(new T.Sphere());
       camera.position.copy(focus.center).add(new T.Vector3(1,.55,1).normalize().multiplyScalar(focus.radius/Math.sin(Math.min(half,horizontal))*1.5));
       camera.lookAt(focus.center);camera.updateMatrixWorld(true);
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No clock roof screenshot');
        shots.push({osm:row.osm,side:'clock-roof',lod,png:png.slice(22)});
        samples.push({side:'clock-roof',lod,calls:info.calls,triangles:info.triangles});
       }
      }
      // The community centre's photographed entrance orientation is not established.
      // Match the DEM-selected schematic frontage, not a claimed surveyed entrance.
      let groundView=null;
      if(row.osm===136187755){
       const ring=row.ring,area=ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1]},0);
       const a=ring[row.frontage],b=ring[(row.frontage+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];
       const edge={i:row.frontage,a,b,dx,dz,len:Math.hypot(dx,dz)};
       const plan=PRPG.communityFrontage(ring,row.height,row.floors,PRPG.heightSampler(w.D),y);
       if(plan?.edge!==row.frontage||o.fallback.userData.frontage!==row.frontage)throw Error('Frontage mismatch across runtime/export');
       if(!plan.ownFootprint&&Number.isFinite(plan.baselineClearance)&&plan.clearance<plan.baselineClearance-1e-7)throw Error('DEM frontage clearance regression');
       if(!edge||edge.len<1||!Number.isFinite(area)||Math.abs(area)<.01)throw Error('Invalid community frontage');
       const nx=Math.sign(area)*edge.dz/edge.len,nz=-Math.sign(area)*edge.dx/edge.len;
       const x=(edge.a[0]+edge.b[0])/2,z=(edge.a[1]+edge.b[1])/2;
       const cx=x+nx*9,cz=z+nz*9,eye=w.ground(cx,cz)+1.7;
       const targetY=y+row.height/row.floors*.50;
       if(![cx,cz,eye,targetY].every(Number.isFinite))throw Error('Invalid pedestrian camera');
       // Record terrain obstruction instead of concealing it with a floating camera.
       let minGroundClearance=Infinity;
       for(let k=0;k<18;k++){
        const t=k/18,px=cx+(x-cx)*t,pz=cz+(z-cz)*t;
        minGroundClearance=Math.min(minGroundClearance,eye+(targetY-eye)*t-w.ground(px,pz));
       }
       if(!Number.isFinite(minGroundClearance))throw Error('Invalid pedestrian sightline terrain');
       camera.position.set(cx,eye,cz);camera.lookAt(x,targetY,z);camera.updateMatrixWorld(true);
       const portal=PRPG.communityPortalBounds(row.height/row.floors,plan.thresholdDelta);
       if(Math.abs(portal.bottom-row.portalBottom)>1e-7||Math.abs(portal.bottom-o.fallback.userData.portalBottom)>1e-7)throw Error('Portal sill mismatch across runtime/export');
       const portalClearance=portal.bottom-plan.thresholdDelta,nominalClearance=row.height/row.floors*.03-plan.thresholdDelta;
       if(!Number.isFinite(portalClearance)||portalClearance<nominalClearance-1e-7)throw Error('Portal sill clearance regression');
       groundView={portalBottomM:portal.bottom,portalFrameHeightM:portal.top-portal.bottom,portalClearanceM:portalClearance,nominalPortalClearanceM:nominalClearance,edge:edge.i,orientation:plan.orientation,baselineEdge:plan.baselineEdge,baselineClearanceM:plan.baselineClearance,thresholdDeltaM:plan.thresholdDelta,eyeHeightM:1.7,offsetM:9,camera:[cx,eye,cz],target:[x,targetY,z],minGroundClearanceM:minGroundClearance,terrainObstructed:minGroundClearance<=0};
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No pedestrian WebGL screenshot');
        shots.push({osm:row.osm,side:'ground-front',lod,png:png.slice(22)});
        samples.push({side:'ground-front',lod,calls:info.calls,triangles:info.triangles});
       }
      }

      // Memorial photo direction is unknown. Audit the current schematic front
      // without moving buildings, changing terrain, or hiding occluders.
      if(row.osm===136188889){
       const ring=row.ring,i=row.frontage,a=ring[i],b=ring[(i+1)%ring.length];
       const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
       const area=ring.reduce((s,p,k)=>{const q=ring[(k+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0);
       if(!(len>0)||Math.abs(area)<.01)throw Error('Invalid memorial frontage');
       const nx=Math.sign(area)*dz/len,nz=-Math.sign(area)*dx/len;
       const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
       const target=new T.Vector3(x+nx*.50,y+1.8,z+nz*.50);
       const shells=[];
       w.scene.updateMatrixWorld(true);
       w.scene.traverse(m=>{if(m.isMesh&&Number.isSafeInteger(m.userData.osmWayId)&&m.userData.osmWayId!==row.osm)shells.push(m)});
       const inside=(x,z,r)=>{
        let hit=false;
        for(let j=0,k=r.length-1;j<r.length;k=j++){
         const [ax,az]=r[j],[bx,bz]=r[k];
         if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
        }
        return hit;
       };
       const candidates=[];
       for(const offset of [3,6,9,12])for(const lateral of [0,-.18,.18]){
        const cx=x+nx*offset+dx*lateral,cz=z+nz*offset+dz*lateral;
        const eye=w.ground(cx,cz)+1.7,origin=new T.Vector3(cx,eye,cz);
        const vector=target.clone().sub(origin),distance=vector.length();
        const ray=new T.Raycaster(origin,vector.normalize(),0,Math.max(0,distance-.05));
        const hits=ray.intersectObjects(shells,false);
        const insideWays=w.D.b.filter(b=>Array.isArray(b.p)&&b.p.length>=3&&inside(cx,cz,b.p)).map(b=>b.osm);
        let clearance=Infinity;
        const steps=Math.max(1,Math.ceil(distance*2));
        for(let k=0;k<=steps;k++){
         const p=origin.clone().lerp(target,k/steps);
         clearance=Math.min(clearance,p.y-w.ground(p.x,p.z));
        }
        if(![cx,cz,eye,clearance,distance].every(Number.isFinite))throw Error('Invalid memorial ground view');
        candidates.push({offsetM:offset,lateral,camera:origin.toArray(),minGroundClearanceM:clearance,
         insideWays,blockerWays:[...new Set(hits.map(h=>h.object.userData.osmWayId))],
         clear:insideWays.length===0&&hits.length===0&&clearance>0});
       }
       // Prefer a clear centred view near the entrance, but report obstruction
       // even when no candidate is clear. This is a diagnostic, not an A-grade gate.
       const ranked=candidates.slice().sort((a,b)=>Number(b.clear)-Number(a.clear)||
        (a.insideWays.length+a.blockerWays.length)-(b.insideWays.length+b.blockerWays.length)||
        Number(b.minGroundClearanceM>0)-Number(a.minGroundClearanceM>0)||
        Math.abs(a.lateral)-Math.abs(b.lateral)||Math.abs(a.offsetM-9)-Math.abs(b.offsetM-9));
       const chosen=ranked[0];
       const frontage=PRPG.memorialFrontage(ring,w.ground,y);
       if(!frontage||frontage.samples.length!==22)throw Error('Missing full-width memorial threshold');
        if(frontage.edge!==row.frontage||frontage.edge!==o.fallback.userData.frontage)throw Error('Memorial frontage mismatch across runtime/export');
        if(frontage.thresholdDelta>frontage.baselineThresholdDelta+1e-7)throw Error('Memorial frontage threshold regression');
       const nominal=row.height/row.floors*.04,bottom=PRPG.memorialPortalBottom(row.height/row.floors,frontage.thresholdDelta);
       if(Math.abs(row.portalBottom-bottom)>1e-7||Math.abs(o.fallback.userData.portalBottom-bottom)>1e-7)throw Error('Memorial portal mismatch across runtime/export');
       const thresholdSamples=frontage.samples.map(s=>({...s,clearanceM:bottom-s.delta,nominalClearanceM:nominal-s.delta}));
       const worst=Math.min(...thresholdSamples.map(s=>s.clearanceM)),before=Math.min(...thresholdSamples.map(s=>s.nominalClearanceM));
       if(!Number.isFinite(worst)||worst<before-1e-7)throw Error('Memorial threshold clearance regression');
       groundView={orientation:frontage.orientation,edge:i,baselineEdge:frontage.baselineEdge,baselineThresholdDeltaM:frontage.baselineThresholdDelta,selectedThresholdDeltaM:frontage.thresholdDelta,eyeHeightM:1.7,target:target.toArray(),chosen,candidates,
        portalBottomM:bottom,thresholdSamples,worstThresholdClearanceM:worst,nominalWorstThresholdClearanceM:before,remainingObstructionM:Math.max(0,-worst)};
       const apron=PRPG.memorialApronPlan(w.D,ring,frontage,w.ground);
       const apronMesh=w.scene.getObjectByName("mueunjae-schematic-apron");
       if(Boolean(apron)!==Boolean(apronMesh))throw Error("Memorial apron plan/render mismatch");
       if(apronMesh&&(!apronMesh.children.length||apronMesh.userData.surveyed!==false||apronMesh.userData.edge!==i))throw Error("Invalid memorial apron render/provenance");
       groundView.apron=apron;
       camera.position.fromArray(chosen.camera);camera.lookAt(target);camera.updateMatrixWorld(true);
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No memorial pedestrian screenshot');
        shots.push({osm:row.osm,side:'ground-front',lod,png:png.slice(22)});
        samples.push({side:'ground-front',lod,calls:info.calls,triangles:info.triangles});
       }
      }
      if(row.osm===136182168){
       const porch=w.scene.getObjectByName("library-columned-entrance"),entry=PRPG.libraryFacadeEdges(row.ring).entry;
       const plan=PRPG.libraryColumnPlan(entry,row.height,w.ground,y);
       const columns=porch?.children.filter(c=>c.name==="library-dem-column")||[];
       if(!porch||!plan.length||columns.length!==plan.length||porch.userData.schematic!==true)throw Error("Missing library DEM columns");
       w.scene.updateMatrixWorld(true);
       const contacts=columns.map((col,i)=>{
        const bounds=new T.Box3().setFromObject(col),p=plan[i];
        if(Math.abs(bounds.min.y-y-p.bottom)>.005||Math.abs(bounds.max.y-y-p.top)>.005)throw Error("Library column ground/canopy mismatch");
        return {x:p.x,z:p.z,baseY:bounds.min.y,topY:bounds.max.y,minimumGroundY:y+p.terrainMin,maximumGroundY:y+p.terrainMax};
       });
       const x=(entry.a[0]+entry.b[0])/2,z=(entry.a[1]+entry.b[1])/2,cx=x+entry.nx*10,cz=z+entry.nz*10;
       const eye=w.ground(cx,cz)+1.7,targetY=y+Math.min(row.height*.5,4);
       let clearance=Infinity;
       for(let k=0;k<=20;k++){const t=k/20;clearance=Math.min(clearance,eye+(targetY-eye)*t-w.ground(cx+(x-cx)*t,cz+(z-cz)*t))}
       if(!Number.isFinite(clearance))throw Error("Invalid library pedestrian sightline");
       groundView={schematic:true,bridgeEntranceModeled:false,contacts,eyeHeightM:1.7,camera:[cx,eye,cz],target:[x,targetY,z],minGroundClearanceM:clearance,terrainObstructed:clearance<=0};
       camera.position.set(cx,eye,cz);camera.lookAt(x,targetY,z);camera.updateMatrixWorld(true);
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No library pedestrian WebGL screenshot');
        shots.push({osm:row.osm,side:'ground-front',lod,png:png.slice(22)});
        samples.push({side:'ground-front',lod,calls:info.calls,triangles:info.triangles});
       }
      }
      if(row.osm===136961863){
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.gymFacadePlan(mapped,row.ring,row.height,w.ground,y);
       if(plan.length!==row.panels||row.planVersion!==o.fallback.userData.planVersion||!plan.some(p=>p.role==='glass'))throw Error('Gym plan/export mismatch');
       let gradeSamples=0,minPanelClearance=Infinity;
       for(const p of plan.filter(q=>q.role==='glass'||q.role==='metal')){
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
        for(let k=0;k<=n;k++)for(const d of [Math.max(.008,p.depth-.045),p.depth]){
         const x=p.x1+(p.x2-p.x1)*k/n;
         const gap=y+p.y1-w.ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d);
         if(!Number.isFinite(gap)||gap<.1)throw Error('Gym glazing or trim buried in game DEM');
         minPanelClearance=Math.min(minPanelClearance,gap);gradeSamples++;
        }
       }
       // The facade and roof truss share the longest-edge orientation.
       // This is a schematic frontage, not a measured entrance.
       const ring=row.ring,edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return {a,b,dx:b[0]-a[0],dz:b[1]-a[1],len:Math.hypot(b[0]-a[0],b[1]-a[1])}});
       const edge=edges.reduce((best,e)=>e.len>best.len?e:best);
       const area=ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1]},0);
       if(!(edge.len>0)||Math.abs(area)<.01)throw Error('Invalid gym frontage');
       const truss=o.detail.parent.getObjectByName('gym-steel-truss');
       if(!truss?.isInstancedMesh||truss.count<8||!truss.visible)throw Error('Missing retained gym truss');
       const x=(edge.a[0]+edge.b[0])/2,z=(edge.a[1]+edge.b[1])/2;
       const trussCenter=truss.getWorldPosition(new T.Vector3());
       if(Math.hypot(trussCenter.x-x,trussCenter.z-z)>.05||Math.abs(trussCenter.y-y-row.height-.15)>.05)throw Error('Gym truss/frontage alignment mismatch');
       const nx=Math.sign(area)*edge.dz/edge.len,nz=-Math.sign(area)*edge.dx/edge.len;
       const cx=x+nx*12,cz=z+nz*12,eye=w.ground(cx,cz)+1.7,targetY=y+row.height*.42;
       let clearance=Infinity;
       for(let k=0;k<=20;k++){const t=k/20;clearance=Math.min(clearance,eye+(targetY-eye)*t-w.ground(cx+(x-cx)*t,cz+(z-cz)*t))}
       if(![cx,cz,eye,targetY,clearance].every(Number.isFinite))throw Error('Invalid gym pedestrian view');
       groundView={schematic:true,eyeHeightM:1.7,camera:[cx,eye,cz],target:[x,targetY,z],trussInstances:truss.count,trussCenter:trussCenter.toArray(),minGroundClearanceM:clearance,terrainObstructed:clearance<=0,gradeSamples,minPanelClearanceM:minPanelClearance};
       camera.position.set(cx,eye,cz);camera.lookAt(x,targetY,z);camera.updateMatrixWorld(true);
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        if(!truss.visible)throw Error('Gym truss hidden by LOD');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No gym pedestrian screenshot');
        shots.push({osm:row.osm,side:'ground-front',lod,png:png.slice(22)});
        samples.push({side:'ground-front',lod,calls:info.calls,triangles:info.triangles});
       }
      }
      if(row.osm===136179047){
       const ring=row.ring,edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return {a,b,dx:b[0]-a[0],dz:b[1]-a[1],len:Math.hypot(b[0]-a[0],b[1]-a[1])}});
       const edge=edges.reduce((best,e)=>e.len>best.len?e:best);
       const area=ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1]},0);
       if(!(edge.len>0)||Math.abs(area)<.01)throw Error('Invalid POSPLEX frontage');
       const x=(edge.a[0]+edge.b[0])/2,z=(edge.a[1]+edge.b[1])/2;
       const nx=Math.sign(area)*edge.dz/edge.len,nz=-Math.sign(area)*edge.dx/edge.len;
       const candidates=[];
       const frontage=PRPG.posplexFrontage(ring,row.height,w.ground,y);
       if(!frontage||frontage.edge!==row.frontage||frontage.edge!==o.fallback.userData.frontage||Math.abs(frontage.portalBottom-row.portalBottom)>1e-7||Math.abs(frontage.portalBottom-o.fallback.userData.portalBottom)>1e-7)throw Error('POSPLEX DEM sill mismatch across runtime/export');
       const plan=PRPG.posplexEntryTreads(w.D,ring,row.height,w.ground,y,candidates);
       const stairs=w.scene.getObjectByName('posplex-schematic-entry-stairs'),rails=w.scene.getObjectByName('posplex-schematic-entry-rails');
       const contacts=plan.map(t=>({top:t.top,walking:w.walkingGround(t.x,t.z),ground:w.ground(t.x,t.z)}));
       const verified=plan.length>0&&Math.abs(plan[0].top-y-row.portalBottom)<1e-7&&stairs?.isInstancedMesh===true&&stairs.count===plan.length&&rails?.children.length>0&&contacts.every(c=>Math.abs(c.top-c.walking)<1e-6&&c.top>c.ground);
       const cx=x+nx*12,cz=z+nz*12,eye=w.ground(cx,cz)+1.7,targetY=y+row.height*.24;
       let clearance=Infinity;
       for(let k=0;k<=20;k++){const t=k/20;clearance=Math.min(clearance,eye+(targetY-eye)*t-w.ground(cx+(x-cx)*t,cz+(z-cz)*t))}
       groundView={schematic:true,eyeHeightM:1.7,camera:[cx,eye,cz],target:[x,targetY,z],treadCount:plan.length,candidates,contacts,verified,minGroundClearanceM:clearance,terrainObstructed:clearance<=0};
       camera.position.set(cx,eye,cz);camera.lookAt(x,targetY,z);camera.updateMatrixWorld(true);
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No POSPLEX pedestrian screenshot');
        shots.push({osm:row.osm,side:'ground-front',lod,png:png.slice(22)});
        samples.push({side:'ground-front',lod,calls:info.calls,triangles:info.triangles});
       }
      }
      if(row.osm===942763731){
       const sides=PRPG.changeupGroundAudit(row.ring,row.height,y,w.ground);
       if(sides.length!==4||!sides.every(s=>s.candidates.length===3))throw Error('Invalid CHANGeUP ground audit');
       // Keep the original edge-0 screenshot and expose all other edges, even
       // when blocked. These are schematic views, not surveyed entrances.
       const baseline=sides[0].candidates[1];
       groundView={schematic:true,eyeHeightM:1.7,camera:baseline.camera,target:baseline.target,minGroundClearanceM:baseline.minGroundClearanceM,terrainObstructed:baseline.terrainObstructed,sides};
       for(const s of sides){
        const view=s.candidates[1],side=s.edge===0?'ground-front':'ground-edge-'+s.edge;
        camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
        for(const lod of ['near','far']){
         o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
         w.renderer.render(w.scene,camera);
         const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
         if(!png.startsWith('data:image/png;base64,'))throw Error('No CHANGeUP pedestrian screenshot');
         shots.push({osm:row.osm,side,lod,png:png.slice(22)});
         samples.push({side,lod,calls:info.calls,triangles:info.triangles});
        }
       }
      }
      if(row.osm===136189135){
       const mapped=w.D.b.find(b=>b.osm===row.osm),base=Math.min(...row.ring.map(p=>w.ground(...p)));
       const expected=PRPG.buildingPlinthPlan(mapped,row.ring,w.ground,row.height,base);
       const actual=o.detail.parent.userData.plinth??null;
       if(JSON.stringify(expected)!==JSON.stringify(actual)||Math.abs(y-(expected?.baseY??base))>1e-6)throw Error('Engineering 1 estimated foundation placement');
       const baseline=PRPG.facadeGroundAudit(row.ring,row.height,base,w.ground);
       const sides=PRPG.facadeGroundAudit(row.ring,row.height,y,w.ground);
       if(sides.length!==row.ring.length||!sides.every(s=>s.candidates.length===3)||baseline.length!==sides.length)throw Error('Invalid Engineering 1 ground audit');
       // Select the two longest facade edges for screenshots; record all edges.
       // These are terrain-only diagnostics, not surveyed entrances or clear walking routes.
       const length=i=>Math.hypot(row.ring[(i+1)%row.ring.length][0]-row.ring[i][0],row.ring[(i+1)%row.ring.length][1]-row.ring[i][1]);
       const selected=sides.slice().sort((a,b)=>length(b.edge)-length(a.edge)||a.edge-b.edge).slice(0,2);
       groundView={schematic:true,terrainOnly:true,eyeHeightM:1.7,estimatedPlinth:actual,baselineBlocked:baseline.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length,currentBlocked:sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length,sides,screenshotEdges:selected.map(s=>s.edge)};
       for(const s of selected){
        const view=s.candidates[1],side='ground-edge-'+s.edge;
        camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
        for(const lod of ['near','far']){
         o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
         w.renderer.render(w.scene,camera);
         const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
         if(!png.startsWith('data:image/png;base64,'))throw Error('No Engineering 1 pedestrian screenshot');
         shots.push({osm:row.osm,side,lod,png:png.slice(22)});
         samples.push({side,lod,calls:info.calls,triangles:info.triangles});
        }
       }
      }
      if(row.osm===136186601){
       // Reuse the existing terrain-only facade audit. No entrance location
       // or surveyed threshold is inferred from these schematic views.
       const sides=PRPG.facadeGroundAudit(row.ring,row.height,y,w.ground);
       if(sides.length!==row.ring.length||!sides.every(s=>s.candidates.length===3))throw Error('Invalid BOIC ground audit');
       const length=i=>Math.hypot(row.ring[(i+1)%row.ring.length][0]-row.ring[i][0],row.ring[(i+1)%row.ring.length][1]-row.ring[i][1]);
       const selected=sides.slice().sort((a,b)=>length(b.edge)-length(a.edge)||a.edge-b.edge).slice(0,2);
       const portal=PRPG.boicPortalPlan(w.D.b.find(b=>b.osm===row.osm),row.ring,row.height,w.ground,y);
       groundView={schematic:true,terrainOnly:true,eyeHeightM:1.7,currentBlocked:sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length,sides,screenshotEdges:selected.map(s=>s.edge),portal:{edge:portal.edge,bottom:portal.portalBottom,top:portal.portalTop,thresholdDelta:portal.thresholdDelta,remainingObstructionM:Math.max(0,portal.thresholdDelta-portal.portalBottom),samples:portal.samples}};
       for(const s of selected){
        const view=s.candidates[1],side='ground-edge-'+s.edge;
        camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
        for(const lod of ['near','far']){
         o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
         w.renderer.render(w.scene,camera);
         const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
         if(!png.startsWith('data:image/png;base64,'))throw Error('No BOIC pedestrian screenshot');
         shots.push({osm:row.osm,side,lod,png:png.slice(22)});
         samples.push({side,lod,calls:info.calls,triangles:info.triangles});
        }
       }
      }
      if(row.osm===137110020){
       // The generic diagonal cameras can be blocked by nearby high-rises.
       // Reuse the memorial sightline approach at the actual schematic GIFT
       // entry bay, leaving all surrounding geometry visible.
       const mapped=w.D.b.find(b=>b.osm===row.osm),plan=PRPG.giftFacadePlan(mapped,row.ring,row.height,w.ground,y);
       const entry=plan.find(p=>p.part==='schematic-entry');
       if(!entry)throw Error('Missing GIFT schematic entry');
       const center=(entry.x1+entry.x2)/2;
       const x=entry.a[0]+entry.ux*center,z=entry.a[1]+entry.uz*center;
       const target=new T.Vector3(x+entry.nx*.5,y+row.height*.30,z+entry.nz*.5);
       const shells=[];
       w.scene.updateMatrixWorld(true);
       w.scene.traverse(m=>{if(m.isMesh&&Number.isSafeInteger(m.userData.osmWayId)&&m.userData.osmWayId!==row.osm)shells.push(m)});
       const inside=(x,z,r)=>{
        let hit=false;
        for(let j=0,k=r.length-1;j<r.length;k=j++){
         const [ax,az]=r[j],[bx,bz]=r[k];
         if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
        }
        return hit;
       };
       const candidates=[];
       for(const offset of [3,6,9,12,18])for(const lateral of [0,-2,2]){
        const cx=x+entry.nx*offset+entry.ux*lateral,cz=z+entry.nz*offset+entry.uz*lateral;
        const eye=w.ground(cx,cz)+1.7,origin=new T.Vector3(cx,eye,cz);
        const vector=target.clone().sub(origin),distance=vector.length();
        const ray=new T.Raycaster(origin,vector.normalize(),0,Math.max(0,distance-.05));
        const hits=ray.intersectObjects(shells,false);
        const insideWays=w.D.b.filter(b=>Array.isArray(b.p)&&b.p.length>=3&&inside(cx,cz,b.p)).map(b=>b.osm);
        let clearance=Infinity;
        const steps=Math.max(1,Math.ceil(distance*2));
        for(let k=0;k<=steps;k++){
         const p=origin.clone().lerp(target,k/steps);
         clearance=Math.min(clearance,p.y-w.ground(p.x,p.z));
        }
        if(![cx,cz,eye,clearance,distance].every(Number.isFinite))throw Error('Invalid GIFT ground view');
        candidates.push({offsetM:offset,lateral,camera:origin.toArray(),minGroundClearanceM:clearance,
         insideWays,blockerWays:[...new Set(hits.map(h=>h.object.userData.osmWayId))],
         clear:insideWays.length===0&&hits.length===0&&clearance>0});
       }
       const chosen=candidates.slice().sort((a,b)=>Number(b.clear)-Number(a.clear)||
        (a.insideWays.length+a.blockerWays.length)-(b.insideWays.length+b.blockerWays.length)||
        Number(b.minGroundClearanceM>0)-Number(a.minGroundClearanceM>0)||
        Math.abs(a.lateral)-Math.abs(b.lateral)||Math.abs(a.offsetM-9)-Math.abs(b.offsetM-9))[0];
       const entryGround=w.ground(x+entry.nx*.5,z+entry.nz*.5);
       if(!Number.isFinite(entryGround))throw Error('Invalid GIFT entry ground');
       groundView={schematic:true,eyeHeightM:1.7,edge:entry.edge,target:target.toArray(),chosen,candidates,
        entrySillClearanceM:y+entry.y1-entryGround};
       camera.position.fromArray(chosen.camera);camera.lookAt(target);camera.updateMatrixWorld(true);
       for(const lod of ['near','far']){
        o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
        w.renderer.render(w.scene,camera);
        const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
        if(!png.startsWith('data:image/png;base64,'))throw Error('No GIFT pedestrian screenshot');
        shots.push({osm:row.osm,side:'ground-front',lod,png:png.slice(22)});
        samples.push({side:'ground-front',lod,calls:info.calls,triangles:info.triangles});
       }
      }
      if(row.osm===639992759){
       // Reuse the shared DEM audit, not a guessed entrance or a new map.
       // The two longest edges are repeatable viewpoints; neighboring buildings,
       // trees and props remain visible. No claim of a surveyed walking route.
       const sides=PRPG.facadeGroundAudit(row.ring,row.height,y,w.ground);
       if(sides.length!==row.ring.length||!sides.every(s=>s.candidates.length===3))throw Error('Invalid NINT ground audit');
       const length=i=>Math.hypot(row.ring[(i+1)%row.ring.length][0]-row.ring[i][0],row.ring[(i+1)%row.ring.length][1]-row.ring[i][1]);
       const selected=sides.slice().sort((a,b)=>length(b.edge)-length(a.edge)||a.edge-b.edge).slice(0,2);
       const mapped=w.D.b.find(b=>b.osm===row.osm);
       const baseline=PRPG.nintFacadePlan(mapped,row.ring,row.height);
       const plan=PRPG.nintFacadePlan(mapped,row.ring,row.height,w.ground,y);
       // Keep the original audit to expose the unresolved DEM discrepancy.
       const auditGlazing=panels=>panels.map(p=>{
        const n=Math.max(1,Math.ceil((p.x2-p.x1)/.25));let worst=Infinity;
        for(let k=0;k<=n;k++){
         const x=p.x1+(p.x2-p.x1)*k/n;
         const ground=w.ground(p.a[0]+p.ux*x+p.nx*p.depth,p.a[1]+p.uz*x+p.nz*p.depth);
         if(!Number.isFinite(ground))throw Error('Invalid NINT glazing DEM sample');
         worst=Math.min(worst,y+p.y1-ground);
        }
        return {edge:p.edge,floor:p.floor,minSillClearanceM:worst};
       });
       const glazing=auditGlazing(baseline.filter(p=>p.role==='glass'&&p.floor===0));
       const adaptedGlazing=auditGlazing(plan.filter(p=>p.role==='glass'));
       if(!adaptedGlazing.length||adaptedGlazing.some(p=>p.minSillClearanceM<.1))throw Error('NINT adapted glazing intersects grade');
       if(!glazing.length||!glazing.every(p=>Number.isFinite(p.minSillClearanceM)))throw Error('Missing NINT ground-floor glazing audit');
       const buriedGlazing=glazing.filter(p=>p.minSillClearanceM<0).length;
       groundView={schematic:true,terrainOnly:true,eyeHeightM:1.7,sides,
        currentBlocked:sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length,
        glazing,buriedGlazing,worstSillClearanceM:Math.min(...glazing.map(p=>p.minSillClearanceM)),
        adaptedGlazing,removedPanes:baseline.filter(p=>p.role==='glass').length-adaptedGlazing.length,
        adaptedWorstSillClearanceM:Math.min(...adaptedGlazing.map(p=>p.minSillClearanceM)),
        screenshotEdges:selected.map(s=>s.edge)};
       for(const s of selected){
        const view=s.candidates.slice().sort((a,b)=>Number(a.terrainObstructed)-Number(b.terrainObstructed)||
         Math.abs(a.offsetM-12)-Math.abs(b.offsetM-12))[0];
        const side='ground-edge-'+s.edge;
        camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
        for(const lod of ['near','far']){
         o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
         w.renderer.render(w.scene,camera);
         const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
         if(!png.startsWith('data:image/png;base64,'))throw Error('No NINT pedestrian screenshot');
         shots.push({osm:row.osm,side,lod,png:png.slice(22)});
         samples.push({side,lod,calls:info.calls,triangles:info.triangles,viewOffsetM:view.offsetM,terrainObstructed:view.terrainObstructed});
        }
       }
      }
      if(row.osm===136961597){
       // Reuse the existing terrain-only facade audit. No entrance location
       // or surveyed threshold is inferred from these schematic views.
       const sides=PRPG.facadeGroundAudit(row.ring,row.height,y,w.ground);
       if(sides.length!==row.ring.length||!sides.every(s=>s.candidates.length===3))throw Error('Invalid PIAI ground audit');
       const length=i=>Math.hypot(row.ring[(i+1)%row.ring.length][0]-row.ring[i][0],row.ring[(i+1)%row.ring.length][1]-row.ring[i][1]);
       const selected=sides.slice().sort((a,b)=>length(b.edge)-length(a.edge)||a.edge-b.edge).slice(0,2);
       groundView={schematic:true,terrainOnly:true,eyeHeightM:1.7,currentBlocked:sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length,sides,screenshotEdges:selected.map(s=>s.edge)};
       for(const s of selected){
        const view=s.candidates[1],side='ground-edge-'+s.edge;
        camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
        for(const lod of ['near','far']){
         o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');
         w.renderer.render(w.scene,camera);
         const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');
         if(!png.startsWith('data:image/png;base64,'))throw Error('No PIAI pedestrian screenshot');
         shots.push({osm:row.osm,side,lod,png:png.slice(22)});
         samples.push({side,lod,calls:info.calls,triangles:info.triangles});
        }
       }
      }
      if(row.osm===136961695){
       const sides=PRPG.facadeGroundAudit(row.ring,row.height,y,w.ground),edges=PRPG.lgResearchAtriumEdges(row.ring);
       if(sides.length!==row.ring.length||edges.length!==2)throw Error('Invalid LG research ground audit');
       groundView={schematic:true,terrainOnly:true,eyeHeightM:1.7,sides,screenshotEdges:edges};
       for(const edge of edges){
        const view=sides.find(s=>s.edge===edge)?.candidates[1];if(!view)throw Error('Missing LG research camera');
        const side='ground-edge-'+edge;camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
        for(const lod of ['near','far']){
         o.detail.visible=lod==='near';o.fallback.visible=lod==='far';requireState(o,lod==='near');w.renderer.render(w.scene,camera);
         const info=w.renderer.info.render,png=w.renderer.domElement.toDataURL('image/png');if(!png.startsWith('data:image/png;base64,'))throw Error('No LG research pedestrian screenshot');
         shots.push({osm:row.osm,side,lod,png:png.slice(22)});samples.push({side,lod,calls:info.calls,triangles:info.triangles});
        }
       }
      }
      results.push({osm:row.osm,meshes,triangles,bounds:{min:box.min.toArray(),max:box.max.toArray()},samples,groundView,clockAudit});
      w.updateLandmarks(0);
     }
    }finally{w.options=oldOptions;w.avatar.position.copy(start);w.updateLandmarks(0);w.renderer.render(w.scene,w.camera)}
    return {results,shots};
   },manifest.models);
   for(const shot of report.shots){
    const bytes=Buffer.from(shot.png,'base64');
    assert(bytes.length>1000&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
    fs.writeFileSync(path.join(output,'blender-'+name+'-'+shot.osm+'-'+shot.side+'-'+shot.lod+'.png'),bytes);
   }
   assert.equal(report.shots.length,IDS.length*4+44);
   const gift=report.results.find(r=>r.osm===137110020)?.groundView;
   assert.equal(gift?.schematic,true);
   assert.equal(gift.candidates.length,15);
   assert.equal(gift.chosen.clear,gift.candidates.some(c=>c.clear));
   assert(Number.isFinite(gift.entrySillClearanceM)&&gift.entrySillClearanceM>=.119,"GIFT schematic entrance must clear DEM");
   assert.deepEqual(report.shots.filter(s=>s.osm===137110020&&s.side==='ground-front').map(s=>s.lod).sort(),['far','near']);
   const frameSamples=report.results.find(r=>r.osm===137110020)?.samples.filter(v=>v.side==='frame-front')??[];
   assert.deepEqual(frameSamples.map(v=>v.lod).sort(),['far','near']);
   assert.deepEqual(report.shots.filter(s=>s.osm===137110020&&s.side==='frame-front').map(s=>s.lod).sort(),['far','near']);
   for(const {frameAudit:f} of frameSamples){
    assert(f?.schematic&&f.elevated&&f.cornerCount===8&&Number.isFinite(f.maxNdc)&&f.maxNdc<=.96);
    assert(Number.isInteger(f.blockedCorners)&&f.blockedCorners>=0&&f.blockedCorners<=f.cornerCount);
   }
   const lg=report.results.find(r=>r.osm===136961695)?.groundView;
   assert.equal(lg?.terrainOnly,true);assert.equal(lg.sides.length,manifest.models.find(r=>r.osm===136961695).ring.length);assert.equal(new Set(lg.screenshotEdges).size,2);
   for(const edge of lg.screenshotEdges)assert.deepEqual(report.shots.filter(s=>s.osm===136961695&&s.side==='ground-edge-'+edge).map(s=>s.lod).sort(),['far','near']);
   const boic=report.results.find(r=>r.osm===136186601)?.groundView;
   assert.equal(boic?.terrainOnly,true);
   assert.equal(boic.eyeHeightM,1.7);
   assert.equal(boic.sides.length,manifest.models.find(r=>r.osm===136186601).ring.length);
   assert.equal(new Set(boic.screenshotEdges).size,2);
   for(const side of boic.sides){
    assert.equal(side.candidates.length,3);
    assert(side.candidates.every(c=>Number.isFinite(c.minGroundClearanceM)&&c.camera.every(Number.isFinite)&&c.target.every(Number.isFinite)&&c.terrainObstructed===(c.minGroundClearanceM<=0)));
   }
   assert.equal(boic.currentBlocked,boic.sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length);
   for(const edge of boic.screenshotEdges)assert.deepEqual(report.shots.filter(s=>s.osm===136186601&&s.side==='ground-edge-'+edge).map(s=>s.lod).sort(),['far','near']);
   const nint=report.results.find(r=>r.osm===639992759)?.groundView;
   assert.equal(nint?.terrainOnly,true);
   assert.equal(nint.eyeHeightM,1.7);
   assert.equal(nint.sides.length,manifest.models.find(r=>r.osm===639992759).ring.length);
   assert.equal(new Set(nint.screenshotEdges).size,2);
   for(const side of nint.sides){
    assert.equal(side.candidates.length,3);
    assert(side.candidates.every(c=>Number.isFinite(c.minGroundClearanceM)&&c.camera.every(Number.isFinite)&&c.target.every(Number.isFinite)&&c.terrainObstructed===(c.minGroundClearanceM<=0)));
   }
   assert.equal(nint.currentBlocked,nint.sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length);
   assert(nint.glazing.length>0&&nint.glazing.every(p=>Number.isFinite(p.minSillClearanceM)));
   assert.equal(nint.buriedGlazing,nint.glazing.filter(p=>p.minSillClearanceM<0).length);
   assert.equal(nint.worstSillClearanceM,Math.min(...nint.glazing.map(p=>p.minSillClearanceM)));
   assert(nint.adaptedGlazing.length>0&&nint.adaptedGlazing.every(p=>p.minSillClearanceM>=.1));
   assert(nint.removedPanes>=0);
   assert.equal(nint.adaptedWorstSillClearanceM,Math.min(...nint.adaptedGlazing.map(p=>p.minSillClearanceM)));
   for(const edge of nint.screenshotEdges)assert.deepEqual(report.shots.filter(s=>s.osm===639992759&&s.side==='ground-edge-'+edge).map(s=>s.lod).sort(),['far','near']);
   const piai=report.results.find(r=>r.osm===136961597)?.groundView;
   assert.equal(piai?.terrainOnly,true);
   assert.equal(piai.eyeHeightM,1.7);
   assert.equal(piai.sides.length,manifest.models.find(r=>r.osm===136961597).ring.length);
   assert.equal(new Set(piai.screenshotEdges).size,2);
   for(const side of piai.sides){
    assert.equal(side.candidates.length,3);
    assert(side.candidates.every(c=>Number.isFinite(c.minGroundClearanceM)&&c.camera.every(Number.isFinite)&&c.target.every(Number.isFinite)&&c.terrainObstructed===(c.minGroundClearanceM<=0)));
   }
   assert.equal(piai.currentBlocked,piai.sides.flatMap(s=>s.candidates).filter(c=>c.terrainObstructed).length);
   for(const edge of piai.screenshotEdges)assert.deepEqual(report.shots.filter(s=>s.osm===136961597&&s.side==='ground-edge-'+edge).map(s=>s.lod).sort(),['far','near']);
   const engineering=report.results.find(r=>r.osm===136189135)?.groundView;
   assert.equal(engineering?.terrainOnly,true);
   assert.equal(engineering.sides.length,manifest.models.find(r=>r.osm===136189135).ring.length);
   assert.equal(new Set(engineering.screenshotEdges).size,2);
   for(const side of engineering.sides){
    assert.equal(side.candidates.length,3);
    assert(side.candidates.every(c=>Number.isFinite(c.minGroundClearanceM)&&c.terrainObstructed===(c.minGroundClearanceM<=0)));
   }
   for(const edge of engineering.screenshotEdges)assert.equal(report.shots.filter(s=>s.osm===136189135&&s.side==='ground-edge-'+edge).length,2);
   assert.equal(report.shots.filter(s=>s.osm===942763731&&s.side==='ground-front').length,2);
   const changeup=report.results.find(r=>r.osm===942763731)?.groundView;
   assert.equal(changeup?.sides.length,4,'Missing CHANGeUP four-side report');
   for(const side of changeup.sides) {
    assert.equal(side.candidates.length,3);
    assert(side.edgeSamples.length>=2);
    const name=side.edge===0?'ground-front':'ground-edge-'+side.edge;
    assert.equal(report.shots.filter(s=>s.osm===942763731&&s.side===name).length,2);
   }
   assert.equal(report.shots.filter(s=>s.osm===136179047&&s.side==='ground-front').length,2);
   assert.equal(report.shots.filter(s=>s.osm===136961863&&s.side==='ground-front').length,2);
   assert(report.results.find(r=>r.osm===136961863)?.groundView?.trussInstances>=8,'Missing gym pedestrian/truss report');
   assert.equal(report.shots.filter(s=>s.osm===136182168&&s.side==='ground-front').length,2);
   assert(report.results.find(r=>r.osm===136182168)?.groundView?.contacts.length,'Missing library column contacts');
   assert.equal(report.shots.filter(s=>s.osm===136188889&&s.side==='clock-roof').length,2);
   assert.equal(report.results.find(r=>r.osm===136188889)?.clockAudit?.triangles,816);
   assert.equal(report.shots.filter(s=>s.osm===136188889&&s.side==='ground-front').length,2);
   const memorial=report.results.find(r=>r.osm===136188889)?.groundView;
   assert.equal(memorial?.candidates.length,12);
   assert.equal(memorial.thresholdSamples.length,22);
   assert(memorial.worstThresholdClearanceM>=memorial.nominalWorstThresholdClearanceM-1e-7);
   assert.equal(memorial.chosen.clear,memorial.candidates.some(c=>c.clear));
   assert.equal(report.shots.filter(s=>s.osm===136187755&&s.side==='ground-front').length,2);
   assert(report.results.find(r=>r.osm===136187755)?.groundView,'Missing pedestrian view report');
   fs.writeFileSync(path.join(output,'blender-render-'+name+'.json'),JSON.stringify({exported,results:report.results},null,2));
   console.log('Blender render audit '+name+' '+JSON.stringify(report.results));
   assert.equal(report.results.find(r=>r.osm===136179047)?.groundView?.verified,true,'POSPLEX DEM stair guard rejected the actual map, or mesh/walking contact mismatched; review saved screenshots and report');
  }finally{await page.close()}
 }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(output,'blender-render-status.json'),JSON.stringify({status:'render-audit-passed',exported},null,2));
}
module.exports={validateManifest,validateGLB};
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
