const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const url='http://localhost:8765/postech-rpg/';
async function touchMove(page,start,session){
 const point=async(key,id)=>{const b=await page.locator('[data-key="'+key+'"]').boundingBox();assert(b,'missing touch button');const p={x:b.x+b.width/2,y:b.y+b.height/2,id};const hit=await page.evaluate(({x,y})=>{const el=document.elementFromPoint(x,y);return {key:el?.closest('[data-key]')?.dataset.key||null,hit:el?.id||el?.tagName,dialog:document.querySelector('dialog[open]')?.id||null,scale:visualViewport?.scale}},p);assert.equal(hit.key,key,'movement control obscured: '+JSON.stringify(hit));return p};
 const up=await point('KeyW',1),left=await point('KeyA',2);
 try{
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[up,left]});
 await page.waitForFunction(()=>PRPG.keys.has('KeyW')&&PRPG.keys.has('KeyA'));
 await page.waitForFunction(s=>__g.world.avatar.position.x<s.x-.1&&__g.world.avatar.position.z<s.z-.1,start);
 }finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 await page.waitForFunction(()=>!PRPG.keys.has('KeyW')&&!PRPG.keys.has('KeyA'));
}

async function auditRoadGraphics(page,name){
 // Rebuild only CPU road arrays from the real deployed OSM/DEM. Do not alter scene or save.
 const result=await page.evaluate(async()=>{
  const w=__g.world,D=w.D,counts={asphalt:0,footways:0};
  const started=performance.now();
  for(const road of D.r){
   if(road.tu||road.t==='waterway'||(road.t==='steps'&&road.n==='78계단')||!road.p?.length)continue;
   const walking=PRPG.isWalkingRoad(road.t);
   const vertices=PRPG.drapedRoadRibbon(road.displayPath||road.p,PRPG.roadWidth(road.t),D,w.ground,walking?.10:.16);
   if(vertices.length%9||vertices.some(v=>!Number.isFinite(v)))throw Error('Invalid draped road triangle');
   counts[walking?'footways':'asphalt']+=vertices.length/9;
  }
  const rebuildMs=performance.now()-started;
  for(const kind of Object.keys(counts)){
   const mesh=w.scene.getObjectByName('campus-'+kind);
   if(!mesh||!mesh.isMesh||counts[kind]<=0||mesh.geometry.attributes.position.count!==counts[kind]*3||mesh.userData.triangles!==counts[kind])throw Error('Road triangle count mismatch: '+kind);
  }
  // Frame pacing is advisory only: software Chromium is not a physical phone.
  // Limit the sample window even on slow CI runners, never gate on FPS.
  const firstFrame=w.renderer.info.render.frame,begin=performance.now();
  const frameSample=await new Promise(resolve=>{
   let raf=0,done=false,last=null,intervals=[];
   const finish=()=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(raf);resolve({intervals,elapsedMs:performance.now()-begin,renderedFrames:w.renderer.info.render.frame-firstFrame});};
   const timer=setTimeout(finish,5000);
   const tick=t=>{if(last!==null)intervals.push(t-last);last=t;if(intervals.length>=12)finish();else raf=requestAnimationFrame(tick);};
   raf=requestAnimationFrame(tick);
  });
  return {roads:D.r.length,triangles:counts,rebuildMs,frameSample,quality:w.options?.quality||null};
 });
 fs.writeFileSync('smoke-output/roads-'+name+'.json',JSON.stringify(result,null,2)+'\n');
 console.log('Road graphics audit '+name+' '+JSON.stringify(result));
}

async function captureBuildingAudits(page){
 // Inspect the deployed scene using a cloned camera, never move the avatar or change its save.
 const {shots,audits,sillDrawAudit}=await page.evaluate(()=>{
  const w=__g.world,T=THREE;
  function compareSillDraws(w,camera){
   const meshes=[];
   w.scene.traverse(o=>{if(o.isMesh&&o.name==="dorm-schematic-window-sills")meshes.push(o);});
   if(meshes.length!==19)throw Error("Unexpected sill mesh inventory in draw audit");
   const saved=meshes.map(o=>o.visible),gl=w.renderer.getContext(),samples=[];
   // Advisory timing: same camera and scene, interleaved order, synchronously flush GPU work.
   // Actual GPU hardware FPS cannot be inferred from SwiftShader.
   const sample=visible=>{
    meshes.forEach((o,i)=>{o.visible=visible&&saved[i];});
    gl.finish();
    const start=performance.now();
    w.renderer.render(w.scene,camera);
    gl.finish();
    const {calls,triangles}=w.renderer.info.render;
    const elapsedMs=performance.now()-start;
    if(![calls,triangles,elapsedMs].every(Number.isFinite))throw Error("Invalid sill draw metrics");
    samples.push({visible,calls,triangles,elapsedMs});
   };
   try{
    for(const visible of [true,false,false,true])sample(visible);
   }finally{
    meshes.forEach((o,i)=>{o.visible=saved[i];});
   }
   const on=samples.filter(x=>x.visible),off=samples.filter(x=>!x.visible);
   const mean=(a,k)=>a.reduce((s,x)=>s+x[k],0)/a.length;
   const addedCalls=mean(on,"calls")-mean(off,"calls"),addedTriangles=mean(on,"triangles")-mean(off,"triangles");
   if(addedCalls<=0||addedTriangles<=0)throw Error("Sill detail not visible in fixed-camera audit");
   return {meshCount:meshes.length,addedCalls,addedTriangles,samples};
  }
  let sillDrawAudit=null;
  const targets=[[135973462,'posco',5],[397201294,'c5',7],[136188889,'mueunjae',5],[136242911,'rc',13]];
  // These 19 identities are audited independently by test_osm_artifact.py.
  // Read the generated floor count so future explicit OSM height/levels win.
  const dormIds=[136242985,136242966,136242986,136242984,136243002,136243004,
   136243003,136243005,136187758,136187757,136187756,136188129,136187868,
   136187761,136188127,136187759,136242801,136242803,136242805];
  const dormCloseups=new Set([136242985,136187759,136242805,136188127,136242966]);
  for(const id of dormIds){
   const matches=w.D.b.filter(b=>b.osm===id);
   if(matches.length!==1)throw Error('Expected one dorm map record for OSM '+id);
   const b=matches[0];
   if(!Number.isInteger(b.fl)||b.fl<1||b.fl>30)throw Error('Invalid dorm floor count '+id);
   targets.push([id,'dorm-'+id,b.fl,dormCloseups.has(id)]);
  }
  // Report DEM occlusion without claiming that the low-resolution DEM is a survey.
  function footprintGroundAudit(ring,ground,baseY,wallHeight,floors){
   if(!Array.isArray(ring)||ring.length<3||!Number.isFinite(baseY)||!(wallHeight>0)||!(floors>0))throw Error("Invalid footprint audit input");
   const floorHeight=wallHeight/floors;
   let min=Infinity,max=-Infinity,samples=0,atLeastOneFloor=0;
   for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(!Number.isFinite(len))throw Error("Invalid footprint edge");
    if(!len)continue;
    const n=Math.max(1,Math.ceil(len/2));
    for(let j=0;j<n;j++){
     const t=j/n,y=ground(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
     if(!Number.isFinite(y))throw Error("Invalid terrain sample");
     min=Math.min(min,y);max=Math.max(max,y);samples++;
     if(y-baseY>=floorHeight)atLeastOneFloor++;
    }
   }
   if(!samples)throw Error("Empty footprint audit");
   return {samples,baseY,wallHeight,floorHeight,minGroundY:min,maxGroundY:max,groundReliefM:max-min,
    maxBuriedM:Math.max(0,max-baseY),maxBelowGroundFloorEquivalent:Math.max(0,max-baseY)/floorHeight,
    maxBaseAboveGroundM:Math.max(0,baseY-min),sampleFractionAtLeastOneFloorBuried:atLeastOneFloor/samples};
  }
  const output=[],audits=[];
  for(const [id,label,floors,closeup=true] of targets){
   const matches=[];w.scene.traverse(o=>{if(o.isMesh&&o.userData.osmWayId===id)matches.push(o)});
   if(matches.length!==1)throw Error('Expected exactly one building mesh for OSM '+id+', got '+matches.length);
   const mesh=matches[0],g=mesh.geometry,uv=g.getAttribute('uv'),wall=g.groups[1];
   if(!wall||!uv||!g.index)throw Error('No indexed facade for OSM '+id);
   let maxV=-Infinity;
   if(!Number.isInteger(wall.start)||!Number.isInteger(wall.count)||wall.start<0||
      wall.count<=0||wall.count%3!==0||wall.start+wall.count>g.index.count)throw Error('Invalid wall index range '+id);
   for(let i=wall.start;i<wall.start+wall.count;i++){
    const index=g.index.getX(i);
    if(!Number.isInteger(index)||index<0||index>=uv.count)throw Error('Invalid facade index '+id);
    const u=uv.getX(index),v=uv.getY(index);
    if(!Number.isFinite(u)||!Number.isFinite(v))throw Error('Invalid facade UV '+id);
    maxV=Math.max(maxV,v);
   }
   if(!Number.isFinite(maxV)||Math.abs(maxV-floors)>1e-5)throw Error(label+' facade floor bands: '+maxV+' expected '+floors);
   const record=w.D.b.find(b=>b.osm===id),pos=g.getAttribute('position');
   if(!record||!pos)throw Error('Missing building footprint or wall positions '+id);
   let minY=Infinity,maxY=-Infinity;
   for(let i=wall.start;i<wall.start+wall.count;i++){
    const y=pos.getY(g.index.getX(i));if(!Number.isFinite(y))throw Error('Invalid wall position '+id);
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   }
   const terrain=footprintGroundAudit(record.p,w.ground,mesh.position.y+minY,maxY-minY,floors);
   const plinth=mesh.userData.plinth??null;
   if(plinth){
    const foundations=[];w.scene.traverse(o=>{if(o.isMesh&&o.name==="dorm-estimated-plinth"&&o.userData.parentOsmWayId===id)foundations.push(o)});
    if(foundations.length!==1||plinth.lift>terrain.floorHeight*.5+1e-5||
       Math.abs(plinth.baseY-terrain.baseY)>1e-5||plinth.bottom>terrain.minGroundY||
       Math.abs(foundations[0].position.y-plinth.bottom)>1e-5)throw Error("Invalid estimated plinth "+id);
   }
   const sillMesh=mesh.children.find(o=>o.name==="dorm-schematic-window-sills");
   const profile=PRPG.facadeProfile(record,PRPG.facadeObservations?.[String(id)]);
   const expectedSills=dormIds.includes(id)&&profile.frontage==="residential"&&profile.material!=="glass"?PRPG.dormSillPlan(g,profile).length:0;
   // This fixed mapped inventory must actually generate detail; a shared planner regression must not pass with zero meshes.
   if(dormIds.includes(id)&&(!Number.isInteger(expectedSills)||expectedSills<1||expectedSills>600))throw Error("Missing or excessive mapped dorm window sills "+id);
   let sillTriangles=0,sillBufferBytes=0;
   if(expectedSills){
    if(!sillMesh?.isMesh||sillMesh.userData.schematic!==true||sillMesh.userData.sillCount!==expectedSills||
       sillMesh.geometry.index.count!==expectedSills*30)throw Error("Invalid schematic window sill geometry "+id);
    const p=sillMesh.geometry.attributes.position,n=sillMesh.geometry.attributes.normal,ix=sillMesh.geometry.index;
    if(!p||!n||p.count!==expectedSills*20||n.count!==p.count)throw Error("Invalid sill vertex budget "+id);
    for(let i=0;i<p.count;i++){
     if(![p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].every(Number.isFinite)||Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)>1e-4)throw Error("Invalid sill vertex or normal "+id);
    }
    for(let i=0;i<ix.count;i++){const v=ix.getX(i);if(!Number.isInteger(v)||v<0||v>=p.count)throw Error("Invalid sill index "+id);}
    // Check actual Float32 triangle winding after the local-to-world facade transform.
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3();
    for(let i=0;i<ix.count;i+=3){
     const va=ix.getX(i),vb=ix.getX(i+1),vc=ix.getX(i+2);
     a.fromBufferAttribute(p,va);b.fromBufferAttribute(p,vb).sub(a);c.fromBufferAttribute(p,vc).sub(a);
     normal.fromBufferAttribute(n,va);
     if(b.cross(c).dot(normal)<=1e-8)throw Error("Degenerate or inverted sill face "+id);
    }
    sillTriangles=ix.count/3;
    sillBufferBytes=p.array.byteLength+n.array.byteLength+ix.array.byteLength;
   }else if(sillMesh)throw Error("Unexpected schematic sills "+id);
   audits.push({osm:id,label,expectedFloors:floors,facadeBands:maxV,schematicSills:expectedSills,sillTriangles,sillBufferBytes,heightSource:record?.hs??null,
    floorSource:record?.floor_source??null,closeup,terrain,plinth});
   if(!closeup)continue;
   const box=new T.Box3().setFromObject(mesh),sphere=box.getBoundingSphere(new T.Sphere());
   if(!Number.isFinite(sphere.radius)||sphere.radius<=0)throw Error('Invalid facade bounds '+label);
   const camera=w.camera.clone();
   const half=T.MathUtils.degToRad(camera.fov/2),horizontal=Math.atan(Math.tan(half)*camera.aspect);
   const distance=sphere.radius/Math.sin(Math.min(half,horizontal))*1.15;
   for(const [angle,suffix] of [[Math.PI/4,'se'],[5*Math.PI/4,'nw']]){
    const offset=new T.Vector3(Math.cos(angle),.55,Math.sin(angle)).normalize().multiplyScalar(distance);
    camera.position.copy(sphere.center).add(offset);camera.lookAt(sphere.center);camera.updateMatrixWorld(true);
    w.renderer.render(w.scene,camera);
    // Encode synchronously after WebGL draws; the live camera and avatar are unchanged.
    const png=w.renderer.domElement.toDataURL('image/png');
    if(!png.startsWith('data:image/png;base64,'))throw Error('Cannot encode building '+label);
    output.push({name:label+'-'+suffix,png:png.slice('data:image/png;base64,'.length),osm:id,floors:maxV});
    if(id===136187759&&suffix==='se')sillDrawAudit=compareSillDraws(w,camera);
   }
  }
  w.renderer.render(w.scene,w.camera);
  if(!sillDrawAudit)throw Error('Missing fixed-camera sill draw audit');
  return {shots:output,audits,sillDrawAudit};
 });
 fs.writeFileSync('smoke-output/building-mesh-audit.json',JSON.stringify(audits,null,2)+'\n');
 fs.writeFileSync('smoke-output/dorm-sill-draw-audit.json',JSON.stringify(sillDrawAudit,null,2)+'\n');
 console.log('Dorm sill draw audit '+JSON.stringify(sillDrawAudit));
 for(const {name,png,osm,floors} of shots){
  const bytes=Buffer.from(png,'base64');
  assert(bytes.length>1000,'Empty WebGL building screenshot: '+name);
  fs.writeFileSync('smoke-output/building-'+name+'.png',bytes);
  console.log('Building audit '+name+' OSM '+osm+' facade bands '+floors);
 }
}
(async()=>{
 fs.mkdirSync('smoke-output',{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 for(const [name,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
 const page=await browser.newPage(options),errors=[],responses=new Map();page.setDefaultTimeout(30000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
 page.on('response',r=>{responses.set(r.url(),r.status());if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 try{
 await page.goto(url+'?title=1&server=off',{waitUntil:'load'});
 await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
 const scripts=await page.locator('script[src]').evaluateAll(nodes=>nodes.map(n=>n.src));const styles=await page.locator('link[rel=stylesheet]').evaluateAll(nodes=>nodes.map(n=>n.href));
 for(const asset of [url+'?title=1&server=off',url+'vendor/three.min.js',url+'campus.json',...scripts,...styles]){
 assert(asset.startsWith(url),'outside project path: '+asset);assert.equal(responses.get(asset),200,'missing runtime asset '+asset);
 }
 // Audit every OSM building, not just landmarks. Target grade is a goal, not certification.
 const allBuildings=await page.evaluate(()=>{
  const w=__g.world,meshes=new Map();
  w.scene.traverse(o=>{if(o.isMesh&&Number.isSafeInteger(o.userData?.osmWayId)){const id=o.userData.osmWayId;if(!meshes.has(id))meshes.set(id,[]);meshes.get(id).push(o)}});
  return w.D.b.map(b=>{const m=meshes.get(b.osm)||[],o=m[0],details=[];
   o?.traverse(x=>{if(x!==o&&x.name)details.push(x.name)});
   const roof=o?.userData?.housingRoofReference;
   return {osm:b.osm,name:b.n||b.en||b.d||null,target:"A",meshCount:m.length,footprintVertices:b.p?.length||0,
    height:b.h,heightSource:b.hs,floors:b.fl,roofReference:roof||null,details,
    referenceStatus:roof||details.some(n=>n.includes("reference-facade"))?"reference-informed-partial":"requires-individual-review"};
  });
 });
 fs.writeFileSync("smoke-output/building-inventory-"+name+".json",JSON.stringify(allBuildings,null,2)+"\n");
 assert(allBuildings.every(b=>!b.osm||b.meshCount===1),"missing or duplicate OSM building mesh");
 assert.equal(allBuildings.filter(b=>b.roofReference).length,28,"housing roof identity audit");
 assert(await page.evaluate(()=>{const s=__g.world.scene;return !!(s.getObjectByName("rc21-reference-facade")&&s.getObjectByName("sangnam20-reference-facade"))}),"RC and Sangnam reference facade missing");
 const blender=await page.evaluate(async()=>{
  const w=__g.world,assets=await w.blenderResidencesReady,manifest=await fetch("models/blender-buildings/manifest.json").then(r=>r.json());
  const start=w.avatar.position.clone(),checks=[];
  try{for(const o of assets){
   w.avatar.position.x=o.c[0];w.avatar.position.z=o.c[1];w.updateLandmarks(0);
   const near=o.detail.visible&&!o.fallback.visible;
   w.avatar.position.x=o.c[0]+500;w.updateLandmarks(0);
   checks.push({id:o.id,near,far:!o.detail.visible&&o.fallback.visible,triangles:o.detail.userData.triangles});
  }}finally{w.avatar.position.copy(start);w.updateLandmarks(0)}
  return {generator:manifest.generator,expected:manifest.models.length,checks};
 });
 fs.writeFileSync("smoke-output/blender-residences-"+name+".json",JSON.stringify(blender,null,2));
 assert.equal(blender.checks.length,blender.expected,"Blender manifest assets failed to load");
 assert(blender.checks.every(c=>c.near&&c.far&&c.triangles>0),"Blender facade LOD switch failed");
 assert(await page.evaluate(()=>PRPG.validRealMap(__g.world.D)),"deployment must use real map");
 assert(await page.evaluate(()=>{const s=__g.world.scene;return Boolean(s.getObjectByName("gym-steel-truss")&&s.getObjectByName("library-roof-terrace")&&s.getObjectByName("jigok-brick-courses")&&s.getObjectByName("jigok-glazed-entrance")&&s.getObjectByName("posco-curved-roof")&&s.getObjectByName("student-union-clock-tower")&&s.getObjectByName("admin-clock-tower")&&s.getObjectByName("postech-78-stairs")?.count===78)}),"POSTECH building detail models must render");
 const landmarks=await page.evaluate(()=>{
  const {scene,D,ground,walkingGround}=__g.world;
  const names=['library-curved-curtain-wall','library-columned-entrance','changeup-wraparound-glazing',
   'jigok-pond-water','storm-hill-lawn','postech-main-gate','postech-78-stair-rails',
   'ponix-easter-egg','science-inquiry-sculpture','future-korean-scientist','nobel-cat'];
  const stair=D.r.find(r=>r.n==='78계단'&&r.t==='steps');
  return {
   missing:names.filter(name=>!scene.getObjectByName(name)),
   treads:PRPG.stairTreads(stair.p,ground).every(({x,z,top})=>Math.abs(walkingGround(x,z)-top)<.001),
   visits:['stairs','rc','jigok'].every(id=>D.poi.some(p=>p.id===id))
  };
 });
 assert.deepEqual(landmarks.missing,[],'Campus landmark models must render');
 assert(landmarks.treads,'The player surface must follow the visible 78 stairs');
 assert(landmarks.visits,'Stairs, RC and Jigok need real visit points');
 const parking=await page.evaluate(()=>{
  const {vehicles,parkingPoints,scene}=__g.world;
  return {count:vehicles.length,parked:vehicles.every(({g,heading})=>
   parkingPoints.some(([x,z,yaw])=>g.position.x===x&&g.position.z===z&&heading===yaw)),
   paved:Boolean(scene.getObjectByName('campus-footways')?.material.map)};
 });
 assert.deepEqual(parking,{count:16,parked:true,paved:true},'Fleet should start in mapped parking bays');
 if(name==='desktop'){
  // CI-only: use the exact assembled world and collision geometry, not guessed
  // positions or a client-provided production catalog. No runtime loader.
  await page.addScriptTag({content:fs.readFileSync('shared-vehicle-origin.js','utf8')});
  const audit=await page.evaluate(()=>{
   const w=__g.world,plan=PRPG.sharedParkingPlan(w);
   const reversed=PRPG.sharedParkingPlan({...w,parkingPoints:[...w.parkingPoints].reverse()});
   return {plan,slots:w.parkingPoints.length,deterministic:JSON.stringify(plan)===JSON.stringify(reversed),
    mapped:plan.every(p=>w.parkingPoints.some(([x,z,h])=>{const o=PRPG.sharedParkedOrigin(x,z,Math.PI-h);return o?.id===p.id&&o.yaw===p.yaw})),
    clear:plan.every(p=>PRPG.canStand(p.x,p.z,p.radius,w.solids,w.bounds)&&plan.every(q=>p===q||Math.hypot(p.x-q.x,p.z-q.z)>Math.max(9,p.radius+q.radius+1)))};
  });
  assert(audit.plan.length>0&&audit.plan.length<=15&&audit.deterministic&&audit.mapped&&audit.clear,'Mapped shared parking plan invalid');
  const {SharedVehicles}=await import('../server/vehicles.js');
  const server=new SharedVehicles({},audit.plan);
  for(const p of audit.plan){assert(server.validOrigin(p,8));assert(!server.validOrigin({...p,x:p.x+.1},8));}
  const map=await page.request.get(url+'campus.json');assert(map.ok());
  const bytes=await map.body();assert(bytes.equals(fs.readFileSync('_site/campus.json')),'Served map differs from assembled map');
  const manifest={schema:1,mapSha256:createHash('sha256').update(bytes).digest('hex'),build:process.env.GITHUB_SHA||null,parkedOrigins:audit.plan};
  fs.writeFileSync('smoke-output/shared-parking-manifest.json',JSON.stringify(manifest,null,2)+'\n');
  console.log('Mapped shared parking candidate manifest: '+audit.plan.length+' / '+audit.slots+' slots; staged only');
 }

 assert(await page.evaluate(()=>[135973462,136182168,136961863,136173360].every(id=>__g.world.D.b.some(b=>b.osm===id))),"target OSM building footprints must exist");
 assert(await page.evaluate(()=>Boolean(__g.world.student?.userData?.hips?.length===2&&__g.world.avatar.isGroup&&__g.world.student.parent===__g.world.avatar)),'KAIST student rig not installed');
 // Use the same visible dock category buttons as players, not hidden controls or JS click.
 const activate=async selector=>{
  const b=typeof selector==='string'?page.locator(selector):selector;
  const press=async locator=>{if(name==='mobile')await locator.tap();else await locator.click()};
  const cat=await b.evaluate(el=>el.closest('.dk-grid')?.dataset.cat||null);
  if(cat&&!(await b.isVisible()))await press(page.locator('#hx-cat-'+cat));
  await press(b);
  if(cat)await page.locator('#dk-panel').waitFor({state:'hidden'});
 };
 assert(await page.locator('#gm-title').isVisible(),'real title screen absent');
 await activate('#gm-title [data-a="play"]');await page.waitForFunction(()=>!document.getElementById('gm-title')&&!__g.world.uiPaused);
 await page.locator('#hx-cat-together').waitFor({state:'visible'});
 for(const id of ['hud','pn-mini','qn-tracker','hx-bar']) assert(await page.locator('#'+id).isVisible(),id+' hidden');
 const layout=await page.evaluate(()=>{const rect=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom}};return {hud:rect('hud'),mini:rect('pn-mini'),goal:rect('qn-tracker'),bar:rect('hx-bar'),width:innerWidth,height:innerHeight}});
 assert(layout.hud.x+layout.hud.w/2<layout.width/2&&layout.hud.y<layout.height/4,'HUD not top-left');
 assert(layout.mini.x+layout.mini.w/2>layout.width/2&&layout.mini.y<layout.height/4,'minimap not top-right');
 if(name==='desktop')assert(layout.goal.x+layout.goal.w/2>layout.width/2,'desktop goals not on right');else assert(layout.goal.x+layout.goal.w/2<layout.width/2&&layout.goal.h<50,'mobile goals should collapse into a compact left chip');
 if(name==='mobile')assert(await page.locator('#qn-tracker .pn-chipl').textContent().then(t=>t.includes('목표')),'mobile goal chip must remain visible');
 assert(layout.bar.b>layout.height*.8,'dock not at bottom');

 // The donor's compact status panel and live clock must occupy the actual HUD,
 // not merely exist as hidden DOM elements.
 assert(await page.locator('#hx-clk').isVisible(),'minimap clock hidden');
 const clockFit=await page.evaluate(()=>{
  const c=document.getElementById('hx-clk').getBoundingClientRect(),m=document.getElementById('pn-mini').getBoundingClientRect();
  return c.width>0&&c.height>0&&c.left>=m.left-1&&c.right<=m.right+1&&c.top>=m.top-1&&c.bottom<=m.bottom+1;
 });
 assert(clockFit,'clock outside minimap');
 if(name==='desktop')assert(layout.hud.w<=320,'desktop status HUD no longer compact');
 // Native Gwanak panel controls must not compete with POSTECH's chat-sheet fold.
 assert.equal(await page.locator('#qn-tracker .pn-minb').count(),1,'one goal minimize control');
 assert.equal(await page.locator('#postech-target-fold').count(),0,'duplicate goal fold control');
 assert.equal(await page.locator('#net-box .pn-minb').count(),0,'duplicate chat minimize control');
 assert.equal(await page.locator('#hx-chat-fold').count(),1,'chat sheet fold control missing');
 if(name==='desktop'){
  const lines=await page.evaluate(()=>{const count=selector=>{const r=document.createRange();r.selectNodeContents(document.querySelector(selector));return r.getClientRects().length};return {title:count('#hx-hudhead h1'),xp:count('#stat>.row>span:first-child')}});
  assert.deepEqual(lines,{title:1,xp:1},'HUD title/XP label must not wrap');
  await activate('#qn-tracker .pn-minb');
  assert(!(await page.locator('#postech-target-list').isVisible()),'goal minimize failed');
  await activate('#qn-tracker .pn-minb');
  assert(await page.locator('#postech-target-list').isVisible(),'goal restore failed');
  await activate('#qn-tracker .pn-xb');
  await page.locator('#qn-tracker').waitFor({state:'hidden'});
  await activate('#hx-cat-settings');
  await activate('#dk-panel-open-tracker');
  await page.locator('#dk-panel').waitFor({state:'hidden'});
  assert(await page.locator('#postech-target-list').isVisible(),'closed goal panel not restored from settings dock');
 }
 // Original Gwanak panel lock, accessible via the visible settings dock on both devices.
 const initiallyLocked=await page.evaluate(()=>Panels.locked);
 await activate('#hx-cat-settings');
 const lock=page.locator('#dk-layout-lock');
 assert.equal(await lock.getAttribute('aria-pressed'),String(initiallyLocked));
 await activate('#dk-layout-lock');
 await page.locator('#dk-panel').waitFor({state:'hidden'});
 await page.waitForFunction(v=>Panels.locked===v&&document.body.classList.contains('pn-lock')===v&&JSON.parse(localStorage.getItem('postech.panels.v1')||'{}').lock===v,!initiallyLocked);
 await activate('#hx-cat-settings');
 assert.equal(await lock.getAttribute('aria-pressed'),String(!initiallyLocked));
 assert((await lock.textContent()).includes(initiallyLocked?'배치 잠그기':'배치 잠금 풀기'),'panel lock label did not reflect state');
 await activate('#dk-layout-lock');
 await page.locator('#dk-panel').waitFor({state:'hidden'});
 await page.waitForFunction(v=>Panels.locked===v&&document.body.classList.contains('pn-lock')===v&&JSON.parse(localStorage.getItem('postech.panels.v1')||'{}').lock===v,initiallyLocked);
 assert(await page.locator('#hx-clk').textContent()!=='--:--','clock not updated');
 if(name==='desktop')assert(!(await page.locator('#ph-chatbtn').isVisible()),'mobile chat shortcut on desktop');
 // Original Gwanak immersive mode, entered through the visible category dock and exited by its real button.
 await activate('#hx-cat-settings');
 await activate('#dk-immersive');
 assert(await page.evaluate(()=>document.body.classList.contains('hx-imm')),'immersive mode not enabled');
 for(const id of ['hud','pn-mini','qn-tracker','hx-bar','net-box']) assert(!(await page.locator('#'+id).isVisible()),id+' visible in immersive mode');
 assert(await page.locator('#view').isVisible(),'game canvas hidden in immersive mode');
 assert(await page.locator('#postech-credits').isVisible(),'map attribution hidden in immersive mode');
 if(name==='mobile'){
  assert(await page.locator('#touch').isVisible(),'joystick hidden in immersive mode');
  assert(await page.locator('#action').isVisible(),'action hidden in immersive mode');
 }else assert(await page.locator('#hx-vh').isVisible(),'desktop action hidden in immersive mode');
 assert.equal(await page.locator('#hx-immx').getAttribute('aria-pressed'),'true');
 await page.screenshot({path:'smoke-output/'+name+'-immersive.png'});
 await activate('#hx-immx');
 assert(!(await page.locator('#hx-immx').isVisible()),'immersive exit remains visible');
 for(const id of ['hud','pn-mini','qn-tracker','hx-bar']) assert(await page.locator('#'+id).isVisible(),id+' not restored after immersive mode');
 // Gwanak mini clock actions use the same local clock as the original HUD.
 const miniSpeed=page.locator('#hx-msp');
 assert(await miniSpeed.isVisible(),'mini clock speed row missing');
 await activate('#hx-msp [data-s="spUp"]');
 await page.waitForFunction(()=>__g.world.clock.speed===2&&document.querySelector('#hx-msp [data-s="spv"]').textContent==='×2');
 await activate('#hx-msp [data-s="spDn"]');
 await page.waitForFunction(()=>__g.world.clock.speed===1);
 await activate('#hx-msp [data-s="spDn"]');
 await page.waitForFunction(()=>__g.world.clock.speed===0.5&&document.querySelector('#hx-msp [data-s="spv"]').textContent==='×½');
 await activate('#hx-msp [data-s="spv"]');
 await page.waitForFunction(()=>__g.world.clock.speed===1&&document.querySelector('#hx-msp [data-s="spv"]').textContent==='×1');
 const speedFit=await miniSpeed.evaluate(el=>{const p=el.getBoundingClientRect();return [...el.querySelectorAll('button')].every(b=>{const q=b.getBoundingClientRect();return q.width>0&&q.left>=p.left-1&&q.right<=p.right+1;});});
 assert(speedFit,'mini clock buttons overflow their row');
 // Gwanak renderMore pause/resume: the settings dock works even when the HUD is folded.
 await activate('#hx-msp [data-s="spUp"]');
 await page.waitForFunction(()=>__g.world.clock.speed===2);
 await activate('#hx-cat-settings');
 const pauseClock=page.locator('#dk-clock-pause');
 assert(await pauseClock.isEnabled(),'solo clock pause unavailable');
 assert.equal(await pauseClock.getAttribute('aria-pressed'),'false');
 assert((await pauseClock.textContent()).includes('정지'));
 assert(await page.locator('#dk-clock-note').isVisible(),'dock clock note missing');
 assert.equal(await page.locator('#dk-clock-note').textContent(),await page.locator('#spNote').textContent());
 assert((await page.locator('#dk-clock-note').textContent()).includes('5초'),'×2 clock note did not reflect speed');
 await activate('#dk-clock-pause');
 await page.locator('#dk-panel').waitFor({state:'hidden'});
 await page.waitForFunction(()=>__g.world.clock.speed===0);
 const stopped=await page.evaluate(async()=>{const clock=__g.world.clock,a=clock.epoch();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return a===clock.epoch();});
 assert(stopped,'paused clock continued advancing');
 await activate('#hx-cat-settings');
 assert.equal(await pauseClock.getAttribute('aria-pressed'),'true');
 assert((await pauseClock.textContent()).includes('재생'));
 assert.equal(await page.locator('#dk-clock-note').textContent(),'일시정지 중.');
 await activate('#dk-clock-pause');
 await page.locator('#dk-panel').waitFor({state:'hidden'});
 await page.waitForFunction(()=>__g.world.clock.speed===2);
 await activate('#hx-msp [data-s="spv"]');
 await page.waitForFunction(()=>__g.world.clock.speed===1);

 // Verify the original Gwanak help sheet with real dock actions; key descriptions are not fake buttons.
 await page.screenshot({path:'smoke-output/'+name+'-hud-start.png'});
 await activate('#hx-help');
 const help=page.locator('#hx-help-ov');
 assert(await help.isVisible(),'help sheet not visible');
 assert.equal(await help.locator('.hx-keys dt').count(),16,'help key descriptions missing');
 assert.equal(await help.locator('button').count(),1,'non-actionable help rows must not be buttons');
 await page.screenshot({path:'smoke-output/'+name+'-help.png'});
 if(name==='desktop'){
  await page.keyboard.press('Escape');assert.equal(await help.count(),0,'Escape did not close help');
  assert.equal(await page.locator('#gm-menu').count(),0,'Escape opened underlying menu');
  await page.keyboard.press('F1');assert(await help.isVisible(),'F1 failed to open help');
  await page.keyboard.press('Escape');assert.equal(await help.count(),0);
  await page.keyboard.press('Shift+Slash');assert(await help.isVisible(),'question mark failed to open help');
 }
 await activate(help.getByRole('button',{name:'닫기',exact:true}));assert.equal(await help.count(),0,'close button failed');

 await activate('#hx-settings');assert(await page.locator('#game-options').evaluate(d=>d.open));
 // Direct donor settingsHook must use the same persisted Panels instance as the dock.
 const layoutLock=page.locator('#game-options [data-a="lock"]');
 const layoutWasLocked=await page.evaluate(()=>Panels.locked);
 assert.equal(await layoutLock.isChecked(),layoutWasLocked);
 await layoutLock.setChecked(!layoutWasLocked);
 await page.waitForFunction(v=>Panels.locked===v&&JSON.parse(localStorage.getItem('postech.panels.v1')).lock===v,!layoutWasLocked);
 await layoutLock.setChecked(layoutWasLocked);
 await page.waitForFunction(v=>Panels.locked===v,layoutWasLocked);
 // Close the native settings before activating the donor edit bar, then return via its real Done control.
 await activate('#game-options [data-a="edit"]');
 await page.locator('#game-options').waitFor({state:'hidden'});
 await page.locator('#pn-editbar').waitFor({state:'visible'});
 assert(await page.evaluate(()=>Panels.editing));
 // Keep one CDP session for raw touch input until page.close(). Detaching a temporary
 // session in CI was followed by coarse=false/maxTouchPoints=0, despite hasTouch.
 const touchSession=name==='mobile'?await page.context().newCDPSession(page):null;
 const ensureTouchDevice=async()=>{
  await touchSession.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await page.waitForFunction(()=>matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0,null,{polling:100,timeout:10000});
 };
 // Exercise both the default phone chip and its expanded panel; desktop starts expanded.
 for(const expandedPhone of (touchSession?[false,true]:[false])){
  if(expandedPhone){
   await activate('#pn-editbar [data-a="done"]');
   await page.locator('#pn-editbar').waitFor({state:'hidden'});
   await activate('#hud .pn-minb');
   await page.waitForFunction(()=>!document.getElementById('hud').classList.contains('pn-min'));
   await activate('#hx-settings');
   await activate('#game-options [data-a="edit"]');
   await page.locator('#game-options').waitFor({state:'hidden'});
   await page.locator('#pn-editbar').waitFor({state:'visible'});
  }
  const device=name==='mobile'?'phone':'desk';
  assert.equal(await page.evaluate(()=>Panels.device()),device);
  const hud=page.locator('#hud');
  const before=await hud.boundingBox();
  assert(before&&before.width>0&&before.height>0,'HUD missing in layout editor');
  if(touchSession){
   await ensureTouchDevice();
   assert.equal(await hud.evaluate(el=>getComputedStyle(el).touchAction),'none','touch editing surface must own the gesture');
  }
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const start=await hud.evaluate(el=>{
   const r=el.getBoundingClientRect();
   for(const fy of [.5,.25,.75,.1,.9])for(const fx of [.25,.5,.75,.05,.95]){
    const x=r.left+r.width*fx,y=r.top+r.height*fy;
    if(document.elementFromPoint(x,y)===el)return {x,y};
   }
   return null;
  });
  assert(start,'HUD drag surface obstructed');
  const waitDragging=()=>page.waitForFunction(()=>document.getElementById('hud').classList.contains('pn-dragging'));
  if(touchSession){
   // Genuine Chromium touch input; edit mode uses the donor's immediate pointer drag.
   const id=1,p={x:Math.round(start.x),y:Math.round(start.y)};
   await page.waitForFunction(({x,y})=>document.elementFromPoint(x,y)?.id==='hud',p);
   try{
    await touchSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id}]});
    await touchSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+25,y:p.y+38,id}]});
    await waitDragging();
    await touchSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+50,y:p.y+76,id}]});
   }finally{await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  }else{
   await page.mouse.move(start.x,start.y);
   await page.mouse.down();
   try{
    await page.mouse.move(start.x+96,start.y+72,{steps:8});
    await waitDragging();
   }finally{await page.mouse.up();}
  }
  await page.waitForFunction(device=>{
   const el=document.getElementById('hud'),s=JSON.parse(localStorage.getItem('postech.panels.v1')||'{}')[device]?.hud;
   return el.classList.contains('pn-moved')&&!el.classList.contains('pn-dragging')&&!document.body.classList.contains('pn-drag-any')&&Number.isFinite(s?.fx)&&Number.isFinite(s?.fy);
  },device);
  const moved=await hud.evaluate((el,device)=>{
   const r=el.getBoundingClientRect(),s=JSON.parse(localStorage.getItem('postech.panels.v1'))[device].hud;
   return {x:r.left,y:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,fx:s.fx,fy:s.fy,vw:document.documentElement.clientWidth,vh:document.documentElement.clientHeight};
  },device);
  assert(await page.evaluate(device=>{const other=JSON.parse(localStorage.getItem('postech.panels.v1'))[device==='phone'?'desk':'phone']?.hud;return other?.fx==null&&other?.fy==null;},device),'HUD position leaked into other device layout');
  if(touchSession)assert(Math.abs(moved.width-before.width)<=2&&Math.abs(moved.height-before.height)<=2,'mobile HUD changed size on drag '+JSON.stringify({before,moved}));
  assert(Math.hypot(moved.x-before.x,moved.y-before.y)>40,'HUD did not move '+JSON.stringify(moved));
  assert(moved.x>=-1&&moved.y>=-1&&moved.right<=moved.vw+1&&moved.bottom<=moved.vh+1,'HUD moved outside viewport '+JSON.stringify(moved));
  assert(Math.abs(moved.x-moved.fx*(moved.vw-moved.width))<=2&&Math.abs(moved.y-moved.fy*(moved.vh-moved.height))<=2,'saved normalized HUD position differs from rendered position '+JSON.stringify(moved));
  await page.screenshot({path:'smoke-output/'+name+(expandedPhone?'-expanded':'')+'-hud-moved.png'});
  // The last real drag on each device must survive a new document, not just the
  // donor's in-memory state. Do not seed or rewrite the persisted coordinates.
  if(!touchSession||expandedPhone){
   const saved=await page.evaluate(device=>{
    const data=JSON.parse(localStorage.getItem('postech.panels.v1'));
    return {hud:data[device].hud,lock:data.lock,folded:document.getElementById('hud').classList.contains('pn-min')};
   },device);
   await activate('#pn-editbar [data-a="done"]');
   await page.locator('#pn-editbar').waitFor({state:'hidden'});
   await page.reload({waitUntil:'load'});
   await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
   if(touchSession)await ensureTouchDevice();
   await page.locator('#gm-title').waitFor({state:'visible'});
   await activate('#gm-title [data-a="play"]');
   await page.waitForFunction(()=>!document.getElementById('gm-title')&&!__g.world.uiPaused);
   await hud.waitFor({state:'visible'});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const restored=await hud.evaluate((el,device)=>{
    const data=JSON.parse(localStorage.getItem('postech.panels.v1'));
    const r=el.getBoundingClientRect();
    return {device:Panels.device(),editing:Panels.editing,locked:Panels.locked,moved:el.classList.contains('pn-moved'),
     folded:el.classList.contains('pn-min'),hud:data[device]?.hud,lock:data.lock,
     x:r.left,y:r.top,w:r.width,h:r.height,right:r.right,bottom:r.bottom,
     vw:document.documentElement.clientWidth,vh:document.documentElement.clientHeight};
   },device);
   assert.equal(restored.device,device,'device layout changed after reload');
   assert(!restored.editing&&restored.moved,'saved HUD position not applied in normal gameplay after reload');
   assert.deepEqual(restored.hud,saved.hud,'reload changed saved HUD state');
   assert.equal(restored.lock,saved.lock,'reload changed saved lock state');
   assert.equal(restored.locked,saved.lock,'reload did not restore donor lock state');
   assert.equal(restored.folded,saved.folded,'reload did not restore folded state');
   assert(restored.w>0&&restored.h>0&&restored.x>=-1&&restored.y>=-1&&restored.right<=restored.vw+1&&restored.bottom<=restored.vh+1,'restored HUD outside viewport '+JSON.stringify(restored));
   assert(Math.abs(restored.x-saved.hud.fx*(restored.vw-restored.w))<=2&&Math.abs(restored.y-saved.hud.fy*(restored.vh-restored.h))<=2,'reload restored wrong normalized HUD position '+JSON.stringify(restored));
   await page.screenshot({path:'smoke-output/'+name+'-hud-reloaded.png'});
   console.log(name+' actual document reload restored HUD position, folded and lock state');
   // Re-enter via the original UI so the existing reset and later tests run unchanged.
   await activate('#hx-settings');
   await activate('#game-options [data-a="edit"]');
   await page.locator('#game-options').waitFor({state:'hidden'});
   await page.locator('#pn-editbar').waitFor({state:'visible'});
  }
  await activate('#pn-editbar [data-a="reset"]');
  await page.waitForFunction(device=>{
   const el=document.getElementById('hud'),s=JSON.parse(localStorage.getItem('postech.panels.v1')||'{}')[device]?.hud;
   return !el.classList.contains('pn-moved')&&s?.fx==null&&s?.fy==null;
  },device);
  const reset=await hud.boundingBox();
  assert(reset&&Math.abs(reset.x-before.x)<=2&&Math.abs(reset.y-before.y)<=2,'HUD reset did not restore CSS default position');
  if(touchSession)assert(await hud.evaluate(el=>el.classList.contains('pn-min')),'phone reset must restore the default folded HUD');
 }
 await activate('#pn-editbar [data-a="done"]');
 await page.locator('#pn-editbar').waitFor({state:'hidden'});
 assert(!(await page.evaluate(()=>Panels.editing)));
 if(touchSession)assert.equal(await page.locator('#hud').evaluate(el=>getComputedStyle(el).touchAction),'pan-y','normal HUD scrolling must be restored');
 await activate('#hx-settings');
 if(layoutWasLocked)await layoutLock.check();
 // Direct Gwanak calm setting controls the existing imported sheet animation rules.
 const calmMotion=page.locator('#game-options [data-uo="calm"]');
 assert(!(await calmMotion.isChecked()),"fresh calm setting should be off");
 await calmMotion.check();
 assert(await page.evaluate(()=>document.body.classList.contains("ui-calm")));
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("postech.options.v1")).calm),true);
 // Direct donor settings shortcut must open the existing help sheet, not a second overlay.
 await activate('#game-options [data-uoa="keys"]');
 await page.locator('#game-options').waitFor({state:'hidden'});
 assert(await help.isVisible(),'settings shortcut did not open existing help');
 assert.equal(await help.locator('.ui-sheet').evaluate(el=>getComputedStyle(el).animationName),'none','calm setting failed to suppress donor sheet animation');
 assert.equal(await help.locator('.hx-keys dt').count(),16);
 assert.equal(await page.locator('#gm-menu').count(),0,'settings shortcut opened menu');
 await activate(help.getByRole('button',{name:'닫기',exact:true}));
 assert.equal(await help.count(),0);
 await activate('#hx-settings');assert(await page.locator('#game-options').evaluate(d=>d.open));
 assert(await calmMotion.isChecked(),"calm setting lost on reopening options");
 await calmMotion.uncheck();
 assert(!(await page.evaluate(()=>document.body.classList.contains("ui-calm"))));
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("postech.options.v1")).calm),false);
 // Original SNU section navigation, wired to existing native POSTECH options.
 const optionNav=page.locator('#game-options .uo-nav');
 assert.equal(await optionNav.getByRole('button').count(),3);
 await activate(optionNav.getByRole('button',{name:/환경/}));
 await page.waitForFunction(()=>{const d=document.getElementById('game-options'),h=document.getElementById('season-mode').closest('section').querySelector('h3'),r=h.getBoundingClientRect(),b=d.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom&&(d.scrollHeight<=d.clientHeight+1||d.scrollTop>0);});
 await activate(optionNav.getByRole('button',{name:/카메라/}));
 await page.waitForFunction(()=>{const d=document.getElementById('game-options'),h=document.getElementById('camera-distance').closest('section').querySelector('h3'),r=h.getBoundingClientRect(),b=d.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom;});
 await activate(optionNav.getByRole('button',{name:/화면/}));
 await page.waitForFunction(()=>{const d=document.getElementById('game-options'),h=document.getElementById('graphics-quality').closest('section').querySelector('h3'),r=h.getBoundingClientRect(),b=d.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom;});
 console.log(name+': original SNU settings section navigation passed');
 await page.locator('#graphics-quality').selectOption('low');assert.equal(await page.evaluate(()=>__g.world.options.quality),'low');
 await page.locator('#building-labels').uncheck();assert.equal(await page.evaluate(()=>__g.world.options.labels),false);
 assert(await page.locator('[data-uor="lbNear"]').isDisabled(),'hidden labels must disable distance slider');
 await page.locator('#building-labels').check();
 const labelRange=page.locator('[data-uor="lbNear"]');assert(await labelRange.isEnabled());
 await labelRange.fill('30');assert.equal(await page.evaluate(()=>__g.world.options.lbNear),30);
 assert.equal(await labelRange.locator('..').locator('output').textContent(),'30m');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.options.v1')).lbNear),30);
 await labelRange.fill('220');
 // Donor camera controls: use the real settings and the actual pointer path, then restore defaults.
 const sensitivity=page.locator('#camera-sensitivity'),invX=page.locator('#camera-invert-x'),invY=page.locator('#camera-invert-y');
 await sensitivity.press('End');await invX.check();assert.deepEqual(await page.evaluate(()=>__g.world.camK()),[-2,2]);await invY.check();
 assert.equal(await page.locator('#camera-sensitivity-value').textContent(),'200%');
 assert.deepEqual(await page.evaluate(()=>__g.world.camK()),[-2,-2]);
 assert.deepEqual(await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('postech.options.v1'));return [s.camSens,s.camInvX,s.camInvY]}),[2,true,true]);
 await activate('#game-options form button');
 // The failed full-game runs delivered move/up to the canvas but no pointerdown.
 // Wait for the native dialog's top layer and compositor hit-test to settle before starting a new gesture.
 await page.locator('#game-options').waitFor({state:'hidden'});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 // The floating joystick owns left canvas touches (x < 46%); use the right camera region.
 // A capture-phase pointerdown log alone cannot prove the camera handler received the event.
 // Exercise a real swipe and require its initial contact to reach the canvas before moving.
 const dx=name==='mobile'?40:10,dy=name==='mobile'?30:10;
 const canvasPoint=await page.evaluate(({dx,dy})=>{for(const y of [.40,.45,.5,.55,.6])for(const x of [.55,.6,.65,.7]){const p={x:Math.round(innerWidth*x),y:Math.round(innerHeight*y)};if([0,.5,1].every(k=>document.elementFromPoint(p.x+dx*k,p.y+dy*k)?.id==='view'))return p;}return null;},{dx,dy});
 assert(canvasPoint,'camera drag canvas obstructed');
 const orbit=()=>page.evaluate(()=>[__g.world.view.yaw,__g.world.view.pitch]);
 // Reuse the same raw touch session created for HUD editing above.
 if(touchSession)await ensureTouchDevice();
 let touchId=10;
 const drag=async(a,b)=>{
  await page.evaluate(()=>{const events=[],controller=new AbortController();for(const type of ['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture'])document.addEventListener(type,e=>events.push({type:e.type,x:e.clientX,y:e.clientY,pointerType:e.pointerType,pointerId:e.pointerId,target:e.target.id||e.target.tagName}),{capture:true,signal:controller.signal});window.__cameraSmoke={events,controller};});
  const waitCanvasEvent=(type,p)=>page.waitForFunction(({type,p})=>window.__cameraSmoke.events.some(e=>e.type===type&&e.target==='view'&&Math.abs(e.x-p.x)<1&&Math.abs(e.y-p.y)<1),{type,p},{timeout:15000});
  try{
   await page.waitForFunction(p=>!document.querySelector('dialog[open]')&&document.elementFromPoint(p.x,p.y)?.id==='view',a);
   if(name==='desktop'){await page.mouse.move(a.x,a.y);await page.mouse.down();try{await waitCanvasEvent('pointerdown',a);await page.mouse.move(b.x,b.y);}finally{await page.mouse.up();}}
   else{
    const c=touchSession,id=++touchId;
    try{
     await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id}]});
     await waitCanvasEvent('pointerdown',a);
     await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:(a.x+b.x)/2,y:(a.y+b.y)/2,id}]});
     await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...b,id}]});
     await waitCanvasEvent('pointermove',b);
     assert.deepEqual(await page.evaluate(()=>[PRPG.touchStick.x,PRPG.touchStick.z]),[0,0],'camera swipe was consumed by floating walk stick');
    }finally{await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    await page.waitForFunction(()=>matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0,null,{polling:100,timeout:10000});
   }
  }finally{const events=await page.evaluate(()=>{const {events,controller}=window.__cameraSmoke;controller.abort();delete window.__cameraSmoke;return events;});console.log(name+' camera drag '+JSON.stringify(events));}
 };
 const beforeOrbit=await orbit(),endOrbit={x:canvasPoint.x+dx,y:canvasPoint.y+dy};
 await drag(canvasPoint,endOrbit);
 const changedOrbit=await orbit();
 assert(Math.abs(changedOrbit[0]-beforeOrbit[0]-dx*.01)<.001,'inverted yaw drag '+JSON.stringify({beforeOrbit,changedOrbit,dx}));
 assert(Math.abs(changedOrbit[1]-Math.max(.05,Math.min(1.35,beforeOrbit[1]-dy*.008)))<.001,'inverted pitch drag '+JSON.stringify({beforeOrbit,changedOrbit,dy}));
 await drag(endOrbit,canvasPoint);
 await activate('#hx-settings');await invX.uncheck();await invY.uncheck();await sensitivity.press('Home');for(let i=0;i<7;i++)await sensitivity.press('ArrowRight');
 assert.deepEqual(await page.evaluate(()=>__g.world.camK()),[1,1]);await activate('#game-options form button');
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 if(name==='mobile')assert(await page.locator('#touch').isVisible(),'movement pad lost after camera settings');
 // Direct Gwanak visibility setting must recover the panel even when its own gear is hidden.
 await activate('#hx-settings');
 const minimapToggle=page.locator('#minimap-visible');
 assert(await minimapToggle.isChecked(),'fresh minimap visibility setting is off');
 await minimapToggle.uncheck();
 await activate('#game-options form button');
 await page.locator('#pn-mini').waitFor({state:'hidden'});
 // Gwanak renderMore speed proxies must still work when the minimap is closed.
 for(const [id,speed,label] of [['spUp',2,'×1'],['spDn',1,'×2'],['spDn',0.5,'×1'],['spv',1,'×½']]){
  await activate('#hx-cat-settings');
  assert((await page.locator('#dk-clock-spv').textContent()).includes(label),'dock speed label stale');
  assert(await page.locator('#dk-clock-'+id).isEnabled(),'solo dock speed unavailable');
  await activate('#dk-clock-'+id);
  await page.locator('#dk-panel').waitFor({state:'hidden'});
  await page.waitForFunction(v=>__g.world.clock.speed===v,speed);
  assert(await page.locator('#pn-mini').isHidden(),'speed action reopened closed minimap');
 }
 await activate('#hx-cat-settings');await activate('#dk-postech-settings');
 assert(!(await minimapToggle.isChecked()),'closed minimap state was not reflected in settings');
 await activate('#game-options form button');
 await activate('#hx-cat-settings');
 await activate('#dk-panel-open-mini');
 await page.locator('#dk-panel').waitFor({state:'hidden'});
 await page.locator('#pn-mini').waitFor({state:'visible'});
 assert(await page.locator('#hx-clk').isVisible(),'restored minimap clock hidden');
 await activate('#hx-settings');
 assert(await minimapToggle.isChecked(),'dock panel recovery must update minimap setting');
 // Original Gwanak display defaults must restore only real POSTECH display controls.
 await labelRange.fill('30');await page.locator('#building-labels').uncheck();await minimapToggle.uncheck();
 const beforeDefaults=await page.evaluate(()=>{const {labels,lbNear,...rest}=__g.world.options;return rest;});
 await activate('#game-options [data-uoa="dispdef"]');
 assert(await page.locator('#game-options').evaluate(d=>d.open),'display defaults closed settings');
 assert(await page.locator('#building-labels').isChecked());assert(await labelRange.isEnabled());
 assert.equal(await labelRange.inputValue(),'220');assert.equal(await labelRange.locator('..').locator('output').textContent(),'220m');
 assert(await minimapToggle.isChecked());
 assert.deepEqual(await page.evaluate(()=>{const {labels,lbNear,...rest}=__g.world.options;return rest;}),beforeDefaults);
 assert.deepEqual(await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('postech.options.v1'));return [s.labels,s.lbNear];}),[true,220]);
 // Reset reopens a closed minimap using the donor API, without changing game options.
 await minimapToggle.uncheck();
 assert(!(await minimapToggle.isChecked()));
 await activate('#game-options [data-a="reset"]');
 assert(await minimapToggle.isChecked());
 assert.deepEqual(await page.evaluate(()=>{const {labels,lbNear,...rest}=__g.world.options;return rest;}),beforeDefaults);
 await activate('#game-options form button');
 await page.locator('#pn-mini').waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 // Keep both chat orientations in the existing real touch rotation. Later smoke
 // exercises raw CDP input and expensive WebGL audits; do not add a second rotation there.
 const chatBounds=()=>page.locator('#net-box').evaluate(el=>{
   const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
   return {left:r.left,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight,classes:el.className,inline:el.style.cssText,
    coarse:matchMedia('(pointer:coarse)').matches,touch:navigator.maxTouchPoints,narrow:matchMedia('(max-width:760px)').matches,device:window.Panels?.device(),
    position:cs.position,cssLeft:cs.left,cssRight:cs.right,cssBottom:cs.bottom,cssWidth:cs.width};
 });
 // Preserve the donor range selector and lobby touch-target dimensions on the real form.
 const assertChatTouchTargets=async()=>{
  const targets=await page.evaluate(()=>{
   const scope=document.getElementById('mp-scope'),join=document.getElementById('hx-chat-join');
   return {scopeHeight:scope.getBoundingClientRect().height,joinHeight:join.getBoundingClientRect().height,form:scope.form?.id,scopeCount:document.querySelectorAll('#mp-scope').length};
  });
  assert(targets.scopeHeight>=40&&targets.joinHeight>=46,'Gwanak phone chat touch targets '+JSON.stringify(targets));
  assert.equal(targets.form,'mp-chat-form','scope must remain on the real chat form');
  assert.equal(targets.scopeCount,1,'duplicate chat scope');
 };
 const assertPortraitChat=async()=>{
  const sheet=await chatBounds();
  assert(Math.abs(sheet.left)<3&&Math.abs(sheet.right-sheet.w)<3&&Math.abs(sheet.bottom-sheet.h)<3,'portrait chat must be a bottom sheet '+JSON.stringify(sheet));
  await assertChatTouchTargets();
 };
 // Emulate only the visualViewport inset on the real touch game: headless Chromium
 // does not show a native phone keyboard. The original form must move and restore.
 const assertChatKeyboardInset=async()=>{
  const samples=await page.evaluate(()=>{
   const v=window.visualViewport, box=document.getElementById('net-box'), input=document.getElementById('mp-chat');
   if(!v)throw new Error('visualViewport unavailable');
   const descriptors=['height','offsetTop'].map(k=>[k,Object.getOwnPropertyDescriptor(v,k)]);
   const read=()=>({inset:document.documentElement.style.getPropertyValue('--ui-kb'),bottom:box.getBoundingClientRect().bottom,inputBottom:input.getBoundingClientRect().bottom,height:innerHeight});
   try{
    Object.defineProperty(v,'height',{configurable:true,get:()=>innerHeight-140});
    Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>0});
    v.dispatchEvent(new Event('resize'));const raised=read();
    Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>20});
    v.dispatchEvent(new Event('scroll'));const scrolled=read();
    Object.defineProperty(v,'height',{configurable:true,get:()=>innerHeight});
    Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>0});
    v.dispatchEvent(new Event('resize'));return {raised,scrolled,restored:read()};
   }finally{
    for(const [k,d] of descriptors){if(d)Object.defineProperty(v,k,d);else delete v[k];}
    v.dispatchEvent(new Event('resize'));
   }
  });
  for(const [state,inset] of [['raised',140],['scrolled',120],['restored',0]]){
   const s=samples[state];assert.equal(s.inset,inset+'px','keyboard inset '+state);
   assert(Math.abs(s.bottom-(s.height-inset))<3,'chat sheet keyboard position '+JSON.stringify(samples));
   assert(s.inputBottom<=s.bottom+1,'chat input below visible sheet '+JSON.stringify(samples));
  }
 };
 const openChat=async()=>{await activate('#hx-cat-together');await activate('#dk-chat');assert(await page.locator('#net-box').isVisible());};
 const rotateTouch=async(width,height)=>{
  await page.setViewportSize({width,height});
  await ensureTouchDevice();
  try{
   // Poll by timer rather than the renderer's frame cadence on software WebGL.
   await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height&&matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0&&matchMedia(width>height?'(orientation:landscape)':'(orientation:portrait)').matches,{width,height},{polling:100,timeout:30000});
  }catch(err){
   const state=await page.evaluate(()=>({w:innerWidth,h:innerHeight,coarse:matchMedia('(pointer:coarse)').matches,touch:navigator.maxTouchPoints,orientation:screen.orientation?.type,visualViewport:{w:visualViewport?.width,h:visualViewport?.height}}));
   throw new Error('Touch viewport rotation did not settle '+JSON.stringify({expected:{width,height},actual:state}),{cause:err});
  }
 };
 // Rotate the actual touch game, not an isolated HTML mock. Gwanak phone layout
 // must reserve both thumb zones and keep the original game menu usable.
 if(name==='mobile'){
  const shortcut=page.locator('#ph-chatbtn');
  assert(await page.evaluate(()=>document.body.classList.contains('postech-touch')),'donor touch capability latch missing');
  assert(await shortcut.isVisible(),'Gwanak mobile chat shortcut missing');
  assert.equal(await shortcut.getAttribute('aria-controls'),'net-box');
  assert.equal(await shortcut.getAttribute('aria-expanded'),'false','closed mobile chat disclosure state');
  const chatAbovePad=()=>page.evaluate(()=>{const b=document.getElementById('ph-chatbtn'),r=b.getBoundingClientRect(),p=document.getElementById('touch').getBoundingClientRect();return r.width>=40&&r.bottom<=p.top&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
  // Require the same geometry and hit-test after the camera/settings transition.
  // Software WebGL can leave layout/compositor updates between input and the first probe.
  const chatShortcutProbe=()=>page.evaluate(()=>{
   const b=document.getElementById('ph-chatbtn'),p=document.getElementById('touch'),r=b.getBoundingClientRect(),pad=p.getBoundingClientRect();
   const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return {button:r.toJSON(),pad:pad.toJSON(),hit:hit?.id||hit?.tagName,hitStack:document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).slice(0,6).map(e=>e.id||e.tagName),pointerEvents:getComputedStyle(b).pointerEvents,padTransform:getComputedStyle(p).transform,padDisplay:getComputedStyle(p).display,padVisibility:getComputedStyle(p).visibility,coarse:matchMedia('(pointer:coarse)').matches,touchPoints:navigator.maxTouchPoints,touchMode:document.body.classList.contains('postech-touch'),active:document.activeElement?.id,scroll:[scrollX,scrollY],viewport:{width:innerWidth,height:innerHeight,visualWidth:visualViewport?.width,visualHeight:visualViewport?.height,offsetTop:visualViewport?.offsetTop},ok:r.width>=40&&r.bottom<=pad.top&&b.contains(hit)};
  });
  const firstProbe=await chatShortcutProbe();
  console.log('mobile chat shortcut before open '+JSON.stringify(firstProbe));
  if(!firstProbe.ok){
   await page.screenshot({path:'smoke-output/mobile-chat-shortcut-before-open.png'});
   // Keep the original assertion; allow only a bounded compositor/layout settle, not a forced click.
   await page.waitForFunction(()=>{const b=document.getElementById('ph-chatbtn'),p=document.getElementById('touch'),r=b.getBoundingClientRect();return r.width>=40&&r.bottom<=p.getBoundingClientRect().top&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},null,{polling:100,timeout:5000}).catch(()=>{});
  }
  assert(await chatAbovePad(),'chat shortcut overlaps joystick or is blocked '+JSON.stringify(await chatShortcutProbe()));
  // Exercise the donor's measured joystick offset with an enlarged actual DOM pad.
  // This is a geometry fixture, not a new game setting or a physical phone test.
  const chatPad=page.locator('#touch');
  const oldHeight=await chatPad.evaluate(el=>({value:el.style.getPropertyValue('height'),priority:el.style.getPropertyPriority('height'),top:el.getBoundingClientRect().top}));
  try{
   await chatPad.evaluate(el=>el.style.setProperty('height',Math.ceil(el.getBoundingClientRect().height+72)+'px','important'));
   await page.waitForFunction(top=>{const p=document.getElementById('touch').getBoundingClientRect(),b=document.getElementById('ph-chatbtn').getBoundingClientRect();return p.top<top-40&&b.bottom<=p.top-11;},oldHeight.top,{polling:100,timeout:10000});
  }finally{
   await chatPad.evaluate((el,old)=>{if(old.value)el.style.setProperty('height',old.value,old.priority);else el.style.removeProperty('height');},oldHeight);
  }
  await page.waitForFunction(top=>{const p=document.getElementById('touch').getBoundingClientRect(),b=document.getElementById('ph-chatbtn'),r=b.getBoundingClientRect();return Math.abs(p.top-top)<2&&r.bottom<=p.top-11&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},oldHeight.top,{polling:100,timeout:10000});
  // Original donor long press: real CDP touch, not a synthetic click. A separate
  // short tap immediately afterwards must open the same existing chat sheet.
  const holdSession=await page.context().newCDPSession(page);
  try{
   const rect=await shortcut.boundingBox();assert(rect,'missing hold target');
   const point={x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1};
   await holdSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
   const tip=page.locator('#ph-tip');
   await tip.waitFor({state:'visible',timeout:5000});
   assert.equal(await tip.textContent(),'채팅 열기');
   assert.equal(await shortcut.getAttribute('aria-expanded'),'false','hold opened chat');
   await holdSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   // CDP touchEnd completes native event dispatch before the assertion.
   assert.equal(await shortcut.getAttribute('aria-expanded'),'false','hold release opened chat');
   assert(await shortcut.isVisible(),'hold release hid the chat shortcut');
  }finally{await holdSession.detach();}
  await activate('#ph-chatbtn');
  assert(!(await shortcut.isVisible()),'shortcut should hide while sheet is open');
  assert.equal(await shortcut.getAttribute('aria-expanded'),'true','open mobile chat disclosure state');
  assert.equal(await page.locator('#hx-chat-fold').getAttribute('aria-expanded'),'true','open chat fold control state');
  assert.equal(await page.locator('#hx-chat-fold').getAttribute('aria-controls'),'postech-chat-body');
  assert.equal(await page.locator('#hx-chat-fold').textContent(),'✕','donor phone close glyph');
  assert.equal(await page.locator('#hx-chat-fold').getAttribute('aria-label'),'채팅 닫기','donor phone close name');
  await assertPortraitChat();
  await assertChatKeyboardInset();
  await assertPortraitChat();
  await page.screenshot({path:'smoke-output/mobile-chat-sheet.png'});
  await rotateTouch(844,390);
  const sheet=await chatBounds();
  assert(sheet.left>sheet.w*.35&&sheet.right<=sheet.w&&sheet.w-sheet.right<=20&&Math.abs(sheet.bottom-sheet.h)<3,'landscape chat must be a right sheet '+JSON.stringify(sheet));
  await assertChatKeyboardInset();
  await assertChatTouchTargets();
  await page.screenshot({path:'smoke-output/mobile-landscape-chat-sheet.png'});
  await activate('#hx-chat-fold');
  assert(!(await page.locator('#mp-chat-form').isVisible()),'landscape chat did not fold');
  assert.equal(await shortcut.getAttribute('aria-expanded'),'false','fold after rotation updates disclosure state');
  assert.equal(await page.locator('#hx-chat-fold').getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('#hx-chat-fold').textContent(),'+','closed disclosure glyph');
  assert.equal(await page.locator('#hx-chat-fold').getAttribute('aria-label'),'채팅 열기');
  assert(await chatAbovePad(),'landscape chat shortcut overlaps joystick or is blocked');
  const zones=await page.evaluate(()=>{
   const rect=id=>document.getElementById(id).getBoundingClientRect();
   const pad=rect('touch'),act=rect('action'),bar=rect('hx-bar');
   const hit=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
   const keys=[...document.querySelectorAll('#touch [data-key]')].map(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
   return {pad:pad.width>0,action:act.width>0,clear:pad.right<=bar.left&&bar.right<=act.left,
    inside:pad.bottom<=innerHeight&&act.bottom<=innerHeight&&bar.bottom<=innerHeight,
    keys:keys.every(Boolean),actHit:hit('action'),menuHit:hit('hx-menu')};
  });
  assert.deepEqual(zones,{pad:true,action:true,clear:true,inside:true,keys:true,actHit:true,menuHit:true},'Landscape thumb zones and real dock controls');
  await page.screenshot({path:'smoke-output/mobile-landscape.png'});
  await activate('#hx-menu');await page.locator('#gm-menu').waitFor({state:'visible'});
  await activate('#gm-x');await page.locator('#gm-menu').waitFor({state:'detached'});
  await activate('#ph-chatbtn');
  await rotateTouch(390,844);
  await assertPortraitChat();
  const chatInput=page.locator('#mp-chat');
  await chatInput.focus();
  await chatInput.fill('');
  await page.keyboard.press('Shift+Slash');
  assert.equal(await chatInput.inputValue(),'?', 'help shortcut intercepted chat punctuation');
  await page.keyboard.press('F1');
  assert.equal(await help.count(),0,'help stole chat input focus');
  assert(await chatInput.evaluate(el=>document.activeElement===el),'chat lost focus');
  await chatInput.fill('');
  await chatInput.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',isComposing:true,bubbles:true,cancelable:true})));
  assert(await chatInput.isVisible(),'IME Escape closed the chat');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#mp-chat-form').isVisible()),'mobile Escape did not fold chat');
  assert.equal(await shortcut.getAttribute('aria-expanded'),'false','Escape updates disclosure state');
  assert(!(await chatInput.evaluate(el=>document.activeElement===el)),'folded chat retained input focus');
  assert.equal(await page.locator('#gm-menu').count(),0,'chat Escape opened game menu');
  await openChat();await chatInput.focus();
  await activate('#hx-chat-fold');
  assert(!(await page.locator('#mp-chat-form').isVisible()),'portrait chat did not fold after rotation');
  assert.equal(await shortcut.getAttribute('aria-expanded'),'false','fold after reopening through dock updates disclosure state');
  assert(!(await chatInput.evaluate(el=>document.activeElement===el)),'chat fold retained input focus');
  assert(await page.locator('#touch').isVisible(),'touch controls hidden after rotation');
  console.log('mobile: real chat sheet portrait, landscape and portrait recovery passed');
 }
 await auditRoadGraphics(page,name);
 await require('./fleet-traffic-browser.cjs')(page,name);
 const oldMode=await page.evaluate(()=>__g.world.view.mode);
 async function changeView(expected){if(name==='desktop')await page.keyboard.press('v');else{await activate('#hx-cat-play');await activate('#dk-view');}
 assert.equal(await page.evaluate(()=>__g.world.view.mode),expected,'camera preset failed');
 assert.equal(await page.locator('dialog[open]').count(),0,'camera action opened an unrelated native dialog');}
 for(let step=1;step<=3;step++)await changeView((oldMode+step)%3);
 const initial=await page.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
 const frame=await page.evaluate(()=>__g.world.renderer.info.render.frame);
 await page.waitForFunction(n=>__g.world.renderer.info.render.frame>n,frame);
 if(name==='desktop'){
   await page.keyboard.down('w');
   try{
     await page.waitForFunction(()=>PRPG.keys.has('KeyW'));
     await page.waitForFunction(z=>__g.world.avatar.position.z<z-.1,initial.z);
   }finally{await page.keyboard.up('w')}
   await page.waitForFunction(()=>!PRPG.keys.has('KeyW'));
 }else await touchMove(page,initial,touchSession);
 // Direct Gwanak IME/editor guard for global UI shortcuts, not an OS-level IME test.
 if(name==='desktop'){
  const checkClosed=async()=>{
   assert.equal(await page.locator('#gm-menu').count(),0,'typing opened game menu');
   assert(!(await page.locator('#ui-map').isVisible()),'typing opened map');
   assert(!(await page.locator('#game-options').evaluate(d=>d.open)),'typing opened settings');
  };
  await page.evaluate(()=>{
   for(const [key,code] of [['c','KeyC'],['q','KeyQ'],['m','KeyM'],['o','KeyO'],['Tab','Tab']])
    document.body.dispatchEvent(new KeyboardEvent('keydown',{key,code,bubbles:true,cancelable:true,isComposing:true}));
  });
  await checkClosed();
  // Panel editing uses the same original IME guard; F2/Esc must not toggle it during composition.
  const panelEdit=()=>page.evaluate(()=>document.body.classList.contains('pn-edit'));
  assert.equal(await panelEdit(),false);
  const panelKey=(key,extra)=>page.evaluate(({key,extra})=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,code:key,bubbles:true,cancelable:true,...extra})),{key,extra});
  await panelKey('F2',{isComposing:true});assert.equal(await panelEdit(),false,'IME F2 opened panel editing');
  await page.keyboard.press('F2');assert.equal(await panelEdit(),true);
  await panelKey('F2',{repeat:true});assert.equal(await panelEdit(),true,'repeat F2 toggled panel editing');
  await panelKey('Escape',{isComposing:true});assert.equal(await panelEdit(),true,'IME Escape exited panel editing');
  await page.keyboard.press('Escape');assert.equal(await panelEdit(),false);
  await checkClosed();
  await page.evaluate(()=>{
   const ed=document.createElement('div');ed.id='smoke-ui-editor';ed.contentEditable='plaintext-only';
   ed.style.cssText='position:fixed;left:40%;top:40%;z-index:99999;background:white;color:black';
   ed.innerHTML='<span id="smoke-ui-editor-child" tabindex="0">edit</span>';
   document.body.append(ed);ed.querySelector('span').focus();
  });
  try{
   assert(await page.evaluate(()=>document.activeElement.id==='smoke-ui-editor-child'&&document.activeElement.isContentEditable),'nested native editable fixture not focused');
   for(const key of ['c','q','m','o','F2'])await page.keyboard.press(key);
   assert.equal(await panelEdit(),false,'editable F2 opened panel editing');
   await checkClosed();
  }finally{await page.evaluate(()=>document.getElementById('smoke-ui-editor')?.remove());}
  await page.keyboard.press('o');await page.locator('#game-options[open]').waitFor({state:'visible'});
  await activate('#game-options form[method=dialog] button');await page.locator('#game-options[open]').waitFor({state:'hidden'});
  // Open the actual KAIST-derived building card through its existing renderer.
  // This is a UI lifecycle check, not a simulated visit or walking test.
  const card=page.locator('#card');
  await page.evaluate(()=>{
   const b=__g.world.namedBuildings.find(x=>x.b.n||x.b.d);
   if(!b)throw Error('building card fixture missing');
   PRPG.openBuildingCard(b,null);
  });
  assert(await card.isVisible(),'building card did not open');
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true,isComposing:true})));
  assert(await card.isVisible(),'IME Escape dismissed building card');
  await checkClosed();
  await page.keyboard.press('Escape');
  assert(!(await card.isVisible()),'ordinary Escape did not close building card');
  await checkClosed();
  await page.keyboard.press('Escape');
  await page.locator('#gm-menu').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await checkClosed();
  // The actual category dock owns only a non-IME Escape, even in capture phase.
  await activate('#hx-cat-settings');
  const dock=page.locator('#dk-panel');
  assert(await dock.isVisible(),'settings dock did not open');
  await panelKey('Escape',{isComposing:true});
  assert(await dock.isVisible(),'IME Escape closed category dock');
  await panelKey('Escape',{repeat:true});
  assert(await dock.isVisible(),'held Escape closed category dock');
  await page.evaluate(()=>{
   const input=document.createElement('input');input.id='smoke-dock-input';
   document.getElementById('dk-panel').append(input);input.focus();
  });
  try{
   await page.keyboard.press('Escape');
   assert(await dock.isVisible(),'editable Escape closed category dock');
   await checkClosed();
  }finally{await page.evaluate(()=>document.getElementById('smoke-dock-input')?.remove());}
  await page.locator('#hx-cat-settings').focus();
  await page.keyboard.press('Escape');
  assert(!(await dock.isVisible()),'ordinary Escape did not close category dock');
  await checkClosed();
  console.log('desktop: UI shortcuts preserve IME and nested editor input; settings and building-card Escape recover');
 }
 // Gwanak quests shortcut toggles the same book; switching from another tab opens quests.
 if(name==="desktop"){
  await page.keyboard.press("c");await page.locator("#gm-menu").waitFor({state:"visible"});
  assert.equal(await page.evaluate(()=>GameMenu.tab),"char");
  await page.keyboard.press("q");await page.waitForFunction(()=>GameMenu.isOpen&&GameMenu.tab==="quests");
  assert.equal(await page.locator("#gmt-quests").getAttribute("aria-selected"),"true");
  await page.keyboard.press("q");await page.locator("#gm-menu").waitFor({state:"detached"});
  assert.equal(await page.evaluate(()=>GameMenu.isOpen),false);
  await page.keyboard.press("q");await page.waitForFunction(()=>GameMenu.isOpen&&GameMenu.tab==="quests");
  await page.keyboard.press("q");await page.locator("#gm-menu").waitFor({state:"detached"});
 }
 // Exercise the real menu -> native quest dialog handoff more than once on
 // touch devices. Never replace a lost tap with an injected DOM click.
 for(let cycle=0;cycle<(name==='mobile'?2:1);cycle++){
  await activate('#hx-quest');assert(await page.locator('#gm-menu').isVisible());
  assert(await page.evaluate(()=>GameMenu.isOpen&&GameMenu.tab==='quests'),'quest dock did not open actual quest tab');
  assert(await page.locator('#gmt-quests').evaluate(el=>document.activeElement===el),'quest tab focus not established');
  await activate(page.locator('#gm-body').getByRole('button',{name:'탐험 수첩',exact:true}));
  try{await page.locator('#quest-book[open]').waitFor({state:'visible'});}
  catch(err){
   const state=await page.evaluate(()=>({menu:!!document.getElementById('gm-menu'),questOpen:document.getElementById('quest-book')?.open,active:document.activeElement?.id,paused:__g.world.uiPaused,viewport:[innerWidth,innerHeight]}));
   throw new Error('Quest book handoff failed '+JSON.stringify({cycle,state}),{cause:err});
  }
  assert(await page.locator('#gm-menu').count()===0,'quest book should replace menu');
  await activate('#quest-book form button');assert(!(await page.locator('#quest-book').evaluate(d=>d.open)));
 }
 await activate('#hx-life');await activate('#letter-open');assert(await page.locator('#player-letter').evaluate(d=>d.open));
 await activate('#player-letter form button');assert(!(await page.locator('#player-letter').evaluate(d=>d.open)));
 // Spectator guidance: real native dialog input; only RNG is deterministic.
 {
  const spectator=page.locator('#spectator-practice');
  const entry=page.locator('#spectator-open');
  const start=()=>activate(spectator.getByRole('button',{name:'안내 시작',exact:true}));
  const close=()=>activate(spectator.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
  await page.evaluate(()=>{PRPG.__spectatorTestFactory=PRPG.createSpectatorGame;PRPG.createSpectatorGame=()=>PRPG.__spectatorTestFactory(()=>.8);});
  try{
   await activate(entry);await spectator.waitFor({state:'visible'});await start();
   assert.equal(await spectator.locator('[aria-label="가상 관중석"] button').count(),30);
   await close();await spectator.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.spectator.best.v1')),null,'aborted spectator run saved a score');
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.spectator.clean.v1')),null,'aborted run granted clean achievement');
   // The assignment must use the existing lifecycle-safe activity handoff.
   await activate(page.locator('#side').getByRole('button',{name:'포스텍 생활 사전',exact:true}));
   const assignmentBook=page.locator('#campus-lexicon');
   await assignmentBook.waitFor({state:'visible'});
   await activate(assignmentBook.getByRole('button',{name:'포카전 응원석 취재 의뢰',exact:true}));
   assert.match(await assignmentBook.textContent(),/예약석 실수 없는 완료 도장 0\/1/);
   await activate(assignmentBook.getByRole('button',{name:'관중 안내 연습 열기',exact:true}));
   await spectator.waitFor({state:'visible'});
   assert.equal(await assignmentBook.evaluate(d=>d.open),false,'lexicon remained open over spectator');
   await start();
   if(name==='desktop'){
    // Observe the rendered seat labels and send real mouse input, without
    // Playwright's two-frame actionability wait on a short-lived target.
    // No game clock, score, seat state, or save is injected.
    const deadline=Date.now()+28000;
    let score=0,clicks=0;
    while(Date.now()<deadline&&score<8){
     const snapshot=await spectator.evaluate(d=>{
      const status=d.querySelector('section > p')?.textContent||'';
      const score=Number(status.match(/안내 (\d+)명/)?.[1]||0);
      for(const b of d.querySelectorAll('[aria-label="가상 관중석"] button')){
       if(!/^\d+ 빈자리$/.test(b.textContent))continue;
       const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
       if(document.elementFromPoint(x,y)===b)return {score,point:{x,y}};
      }
      return {score,point:null};
     });
     score=snapshot.score;
     if(score>=8)break;
     if(snapshot.point){await page.mouse.click(snapshot.point.x,snapshot.point.y);clicks++;}
     else await page.waitForTimeout(50);
    }
    await spectator.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible',timeout:65000});
    const best=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.spectator.best.v1')));
    assert(Number.isInteger(best)&&best>=8,'real spectator seat input did not achieve clean threshold: '+JSON.stringify({best,clicks}));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.spectator.clean.v1'))),true,'completed clean round did not persist');
    assert.match(await spectator.locator('section > p').textContent(),/배려하는 응원단 도장/);
    await activate(spectator.getByRole('button',{name:'다시 도전',exact:true}));
    assert.match(await spectator.locator('section > p').textContent(),/안내 0명/);
    await close();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.spectator.best.v1'))),best);
   }else await close();
   await spectator.waitFor({state:'hidden'});
   console.log(name+': spectator dialog, abort/reopen'+(name==='desktop'?', real seat input, timer, score and replay':' via touch')+' passed');
  }finally{await page.evaluate(()=>{PRPG.createSpectatorGame=PRPG.__spectatorTestFactory;delete PRPG.__spectatorTestFactory;});}
 }
 // Hoop practice: real click/tap, completed rounds only, no clock/RNG/save injection.
 {
  const hoop=page.locator('#hoop-practice'),entry=page.locator('#hoop-open');
  const close=()=>activate(hoop.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
  const start=()=>activate(hoop.getByRole('button',{name:'연습 시작',exact:true}));
  const shot=()=>activate(hoop.getByRole('button',{name:'슛!',exact:true}));
  const read=()=>page.evaluate(()=>localStorage.getItem('postech.hoop.best.v1'));
  const before=await read();
  if(!await entry.isVisible())await activate('#hx-life');
  await activate(entry);await hoop.waitFor({state:'visible'});await start();await shot();
  await close();await hoop.waitFor({state:'hidden'});assert.equal(await read(),before,'aborted hoop round saved');
  if(!await entry.isVisible())await activate('#hx-life');
  await activate(entry);await start();
  for(let i=1;i<=5;i++){
   assert.match(await hoop.locator('section > p').first().textContent(),new RegExp(i+'/5'));
   await shot();
   assert.match(await hoop.locator('section > p').first().textContent(),new RegExp('성공 [0-5]/'+i));
   if(i<5)await activate(hoop.getByRole('button',{name:'다음 슛',exact:true}));
  }
  const score=Number((await hoop.locator('section > p').first().textContent()).match(/성공 ([0-5])\/5/)[1]);
  assert.equal(JSON.parse(await read()),Math.max(Number(JSON.parse(before||'0')),score),'completed hoop best not saved');
  await close();await hoop.waitFor({state:'hidden'});
  if(!await entry.isVisible())await activate('#hx-life');
  await activate(entry);assert.match(await hoop.locator('section > p').first().textContent(),new RegExp('최고 '+JSON.parse(await read())+'/5'));
  await close();await hoop.waitFor({state:'hidden'});
  console.log(name+': actual hoop practice shot, abort, full round and reopen passed');
 }
 // Campus-life browser regression: use the actual generated map and real UI.
 // Test positions are moved directly (not a walking/navigation test), no saves are seeded.
 const originalPosition=await page.evaluate(()=>__g.world.avatar.position.toArray());
 const lex=page.locator('#campus-lexicon'),recruit=page.locator('#club-recruit');
 const lexButton=page.locator('#side').getByRole('button',{name:'포스텍 생활 사전',exact:true});
 const openMission=async name=>{await activate(lexButton);await lex.waitFor({state:'visible'});await activate(lex.getByRole('button',{name,exact:true}));};
 try{
  await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='student');if(!q)throw Error('student POI missing');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
  await openMission('동아리 취재 의뢰');
  assert((await lex.textContent()).includes('G-POS, POSCAT, CHEERO 3/3'),'student POI did not discover club words');
  assert((await lex.textContent()).includes('동아리 홍보왕 NPC와 대화 0/1'),'fresh NPC save unexpectedly populated');
  // Fresh student-union discovery for sports clubs, without seeded scores.
  await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
  await activate(lex.getByRole('button',{name:'체육 동아리 교류 취재',exact:true}));
  assert((await lex.textContent()).includes('TACHYONS, POBBA, PASSING 3/3'));
  assert((await lex.textContent()).includes('계주 48초 이내 기록 0/1'));
  // POBBA discovery leads to the real optional hoop activity, without seeding any save.
  const hoopBefore=await page.evaluate(()=>localStorage.getItem('postech.hoop.best.v1'));
  await activate(lex.getByRole('button',{name:'농구 교류 추가 취재',exact:true}));
  assert((await lex.textContent()).includes('POBBA 생활 사전 1/1'));
  assert((await lex.textContent()).includes('농구 슛 최고 '+JSON.parse(hoopBefore||'0')+'/5'));
  await activate(lex.getByRole('button',{name:'체육 동아리 취재로',exact:true}));
  await activate(lex.getByRole('button',{name:'농구 교류 추가 취재',exact:true}));
  await activate(lex.getByRole('button',{name:'농구 슛 연습 열기',exact:true}));
  const linkedHoop=page.locator('#hoop-practice');await linkedHoop.waitFor({state:'visible'});
  assert.equal(await lex.evaluate(d=>d.open),false,'lexicon must close before hoop');
  await activate(linkedHoop.getByRole('button',{name:'연습 시작',exact:true}));
  await activate(linkedHoop.getByRole('button',{name:'슛!',exact:true}));
  await activate(linkedHoop.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
  await linkedHoop.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>localStorage.getItem('postech.hoop.best.v1')),hoopBefore,'linked aborted hoop changed saved score');
  await openMission('체육 동아리 교류 취재');
  await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
  await activate(lex.getByRole('button',{name:'동아리 취재 의뢰',exact:true}));
  // The released OSM map may lack both sports and gym; the Student Union
  // must still unlock all event words for a new player without seeded saves.
  if(await page.evaluate(()=>!__g.world.D.poi.some(p=>['sports','gym'].includes(p.id)))){
   await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
   await activate(lex.getByRole('button',{name:'포카전 취재 의뢰',exact:true}));
   assert((await lex.textContent()).includes('포카전, 포준위, CHEERO 3/3'),'real map event lore cannot be completed');
   await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
   await activate(lex.getByRole('button',{name:'동아리 취재 의뢰',exact:true}));
  }
  // Both desktop and touch: link the two existing Science War cards without seeding records.
  await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
  const exchange=lex.getByRole('button',{name:'포카전 교류 취재 순례',exact:true});
  await activate(exchange);assert((await lex.textContent()).includes('과학과 체육 취재 배지 0/1'));
  await activate(lex.getByRole('button',{name:'응원석 취재 열기',exact:true}));
  assert(await lex.getByRole('button',{name:'관중 안내 연습 열기',exact:true}).isVisible());
  await activate(lex.getByRole('button',{name:'사전으로',exact:true}));await activate(exchange);
  await activate(lex.getByRole('button',{name:'과학과 체육 취재 열기',exact:true}));
  assert(await lex.getByRole('button',{name:'과학퀴즈 연습 열기',exact:true}).isVisible());
  await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
  await activate(lex.getByRole('button',{name:'동아리 취재 의뢰',exact:true}));
  await activate(lex.getByRole('button',{name:'리크루팅 연습 열기',exact:true}));
  await recruit.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false,'lexicon modal still open');
  if(name==='desktop'){
   // Deterministic flyer selection only; the real game's input, timer and save run.
   await page.evaluate(()=>{const factory=PRPG.createRecruitGame;PRPG.createRecruitGame=()=>factory(()=>.3);});
   const recruitControls=await recruit.evaluateHandle(d=>[...d.querySelectorAll('section button')]);
   await activate(recruit.getByRole('button',{name:'연습 시작',exact:true}));
   const accept=recruit.getByRole('button',{name:'받기 (←)',exact:true});
   await accept.waitFor({state:'visible'});
   await recruit.evaluate((d,controls)=>controls.push(...d.querySelectorAll('section button')),recruitControls);
   for(let i=0;i<6;i++){
    // Wait for a real accepted input; repeat if an input was rate-limited.
    const expected=(i+1)*15;
    for(let attempt=0;attempt<8;attempt++){
     await activate(accept);
     if(await recruit.locator('section p').nth(1).textContent().then(t=>t.includes(' · '+expected+'점')))break;
     await page.waitForTimeout(500);
    }
    assert((await recruit.locator('section p').nth(1).textContent()).includes(' · '+expected+'점'),'recruit score did not advance');
    await page.waitForTimeout(600);
   }
   await recruit.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible',timeout:120000});
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.club.recruit.best.v1'))),90,'real mini-game result was not persisted');
   try{
    const checked=await recruit.evaluate((d,controls)=>{
     const section=d.querySelector('section');
     const button=name=>[...section.querySelectorAll('button')].find(b=>b.textContent===name);
     const retry=button('다시 도전'),menu=button('처음으로');
     if(!retry||!menu||controls.length!==3)throw Error('Missing recruit ownership controls');
     retry.click();
     const take=button('받기 (←)'),pass=button('괜찮아요 (→)');
     if(!take||!pass||!section.querySelectorAll('p')[1]?.textContent.endsWith(' · 0점'))throw Error('Recruit replay did not reset score');
     for(const stale of [...controls,retry,menu]){
      if(stale.isConnected)throw Error('Expected detached recruit control');
      const before=section.textContent;
      stale.click();
      if(!d.open||!take.isConnected||!pass.isConnected||section.textContent!==before)throw Error('Detached recruit control changed replay');
     }
     // The live controls still work after all five old controls were rejected.
     take.click();
     if(!section.querySelectorAll('p')[1]?.textContent.endsWith(' · 15점'))throw Error('Live recruit control did not score');
     return controls.length+2;
    },recruitControls);
    assert.equal(checked,5);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.club.recruit.best.v1'))),90,'replay changed completed best');
   }finally{await recruitControls.dispose();}
  }
  await activate(recruit.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
  await recruit.waitFor({state:'hidden'});
  // Use visible observation cards and normal desktop clicks/mobile taps.
  // No timer, RNG, engine state or localStorage injection.
  const starKey='postech.lexicon.hobby.star.best.v1';
  const playStar=async()=>{
   const snapshot=()=>page.evaluate(key=>[localStorage.getItem(key),localStorage.getItem('postech.umbrella.best.v1')],starKey);
   const before=await snapshot();assert.equal(before[0],null,'fresh observation already has a score');
   const start=async()=>{
    await activate(lex.getByRole('button',{name:'별사랑 관측 카드',exact:true}));
    await activate(lex.getByRole('button',{name:'관측 연습 시작',exact:true}));
   };
   const sample=lex.locator('section p').filter({hasText:/^기억할 관측 카드: /});
   const cards=lex.getByRole('group',{name:'가상 관측 카드 선택'}).getByRole('button');
   await start();
   await sample.waitFor({state:'visible'});
   await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
   assert.deepEqual(await snapshot(),before,'aborted observation changed a record');
   await start();
   for(let i=0;i<4;i++){
    await sample.waitFor({state:'visible',timeout:12000});
    const label=(await sample.textContent()).replace('기억할 관측 카드: ','');
    await cards.first().waitFor({state:'visible',timeout:12000});
    assert.equal(await cards.count(),8+i*3);
    const correct=lex.getByRole('button',{name:label,exact:true});
    assert.equal(await correct.count(),1,'observation target not unique');
    if(name==='mobile'&&i===0){
     const wrong=cards.filter({hasNotText:label}).first();
     await activate(wrong);
     assert((await lex.textContent()).includes('2초 차감'),'wrong observation did not show feedback');
    }
    await activate(correct);
   }
   await lex.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible',timeout:20000});
   const after=await snapshot(),score=JSON.parse(after[0]);
   assert(Number.isInteger(score)&&score>=220&&score<=400,'invalid earned observation score '+score);
   assert.equal(after[1],before[1],'observation changed the original umbrella save');
   assert((await lex.textContent()).includes('관측 완료 · '+score+'/400점'));
   await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
   assert((await lex.textContent()).includes('별사랑 관측 카드 최고 '+score+'/400점'));
   console.log(name+': four real observation rounds, abort, independent earned save and card reopen passed');
  };
  // Exercise the real DOM controls for all 12 fictional storyboard rows.
  const storyboardKey='postech.lexicon.hobby.storyboard.best.v1';
  const playStoryboard=async()=>{
   const snapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[storyboardKey,starKey,'postech.lexicon.hobby.match.best.v1']);
   const before=await snapshot();assert.equal(before[0],null,'fresh storyboard already has a score');
   const start=async()=>{
    await activate(lex.getByRole('button',{name:'MANIA 콘티 편집',exact:true}));
    await activate(lex.getByRole('button',{name:'40초 콘티 편집 시작',exact:true}));
   };
   const instruction=lex.locator('section p').filter({hasText:/^편집 지시: /});
   const choices=lex.getByRole('group',{name:'가상 콘티 연출 선택'});
   const pick=async()=>{
    const label=(await instruction.textContent()).replace('편집 지시: ','');
    const choice=choices.getByRole('button',{name:label==='보류'?'건너뛰기':label,exact:true});
    assert.equal(await choice.count(),1);await activate(choice);
   };
   await start();await pick();
   await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
   assert.deepEqual(await snapshot(),before,'aborted storyboard changed a record');
   await start();
   for(let row=0;row<12;row++){
    assert.match(await lex.getByRole('status').textContent(),new RegExp(' · '+(row+1)+'/12컷$'));
    assert.equal(await choices.getByRole('button').count(),6);
    await pick();
   }
   await lex.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible'});
   const after=await snapshot();assert.equal(JSON.parse(after[0]),12,'completed storyboard did not save all correct rows');
   assert.deepEqual(after.slice(1),before.slice(1),'storyboard altered other hobby games');
   assert((await lex.textContent()).includes('편집 완료 · 12/12컷'));
   await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
   assert((await lex.textContent()).includes('MANIA 콘티 편집 최고 12/12컷 · 콘티 완성 도장'));
   console.log(name+': storyboard real controls, abort, 12 correct rows and independent best score passed');
   // Navigate the new derived tour with real controls and earned records only.
   await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
   const tour=lex.getByRole('button',{name:/^해맞이 취미 체험 순례(?: ✓)?$/});
   assert.equal(await tour.count(),1);await activate(tour);
   const tourText=await lex.textContent();
   assert(tourText.includes('취향 지도 배지 1/1'));
   assert(tourText.includes('MANIA 콘티 12/12컷'));
   const matchScore=JSON.parse(after[2]||'0'),starScore=JSON.parse(after[1]||'0');
   assert(tourText.includes('BGM 조각 '+matchScore+'/5개 · 별사랑 관측 '+starScore+'/380점'));
   if(matchScore<5||starScore<380)assert(tourText.includes('진행 중'));
   await activate(lex.getByRole('button',{name:'봄 축제 취재 열기',exact:true}));
   assert(await lex.getByRole('button',{name:'간식 부스 연습 열기',exact:true}).isVisible());
   await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
   await activate(tour);
   await activate(lex.getByRole('button',{name:'취향 지도 열기',exact:true}));
   assert((await lex.textContent()).includes('MANIA 콘티 편집 최고 12/12컷'));
   assert.deepEqual(await snapshot(),after,'derived tour navigation changed existing activity records');
   console.log(name+': festival hobby tour linked earned records and both existing panels');
  };
  if(name==='mobile'){
   // Real phone-sized touch flow, using the existing Student Union discoveries.
   // Position assist only: no seeded records, injected clicks, RNG or clock override.
   const key='postech.lexicon.hobby.match.best.v1';
   const best=()=>page.evaluate(k=>localStorage.getItem(k),key);
   await openMission('취미분과 취재');
   assert((await lex.textContent()).includes('BGM, MANIA, 별사랑 3/3'));
   assert(await lex.getByRole('button',{name:'보드게임 조각 맞추기',exact:true}).isDisabled());
   assert(await lex.getByRole('button',{name:'별사랑 관측 카드',exact:true}).isDisabled());
   assert(await lex.getByRole('button',{name:'MANIA 콘티 편집',exact:true}).isDisabled());
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await page.evaluate(()=>{const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='club');const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);if(!npc)throw Error('club NPC did not spawn on generated map');w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);});
   const talk=page.locator('#side').getByRole('button',{name:'동아리 홍보왕와 대화',exact:true});
   await talk.waitFor({state:'visible'});await activate(talk);
   await openMission('취미분과 취재');
   assert((await lex.textContent()).includes('동아리 홍보왕과 대화 1/1'));
   await activate(lex.getByRole('button',{name:'취향 퀴즈 시작',exact:true}));
   for(let i=0;i<3;i++){
    const question=await lex.locator('section p').first().textContent();
    const answer=question.includes('보드게임')?'BGM':question.includes('만화')?'MANIA':question.includes('천체')?'별사랑':null;
    assert(answer,'Unknown mobile hobby fact: '+question);
    await activate(lex.getByRole('button',{name:answer,exact:true}));
    await activate(lex.getByRole('button',{name:i===2?'결과 보기':'다음 문제',exact:true}));
   }
   await activate(lex.getByRole('button',{name:'의뢰로',exact:true}));
   assert((await lex.textContent()).includes('취향 지도 배지'));
   const start=async()=>{
    await activate(lex.getByRole('button',{name:'보드게임 조각 맞추기',exact:true}));
    await activate(lex.getByRole('button',{name:'40초 도전 시작',exact:true}));
    assert.equal(await lex.getByRole('group',{name:'가상 보드게임 조각'}).getByRole('button').count(),20);
   };
   const target=async()=> (await lex.locator('section p').nth(1).textContent()).replace('찾을 조각: ','');
   const pick=async()=>{
    const label=await target(),b=lex.getByRole('button',{name:label,exact:true});
    assert.equal(await b.count(),1);await activate(b);
    assert.match(await lex.getByRole('status').textContent(),/ · 1개 · /);
   };
   assert.equal(await best(),null,'fresh mobile match already has a score');
   await start();await pick();
   await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
   assert.equal(await best(),null,'aborted mobile match saved a partial score');
   await start();const started=Date.now();
   const label=await target(),wrong=lex.getByRole('group',{name:'가상 보드게임 조각'}).getByRole('button').filter({hasNotText:label}).first();
   await activate(wrong);
   assert.match(await lex.getByRole('status').textContent(),/실수 1회/);
   await pick();
   await lex.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible',timeout:150000});
   assert(Date.now()-started>=38000,'mobile match ended before the real 40-second clock');
   assert.equal(JSON.parse(await best()),1,'completed touch match did not save its earned score');
   await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
   assert((await lex.textContent()).includes('조각 맞추기 최고 1개'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await openMission('취미분과 취재 ✓');
   assert((await lex.textContent()).includes('조각 맞추기 최고 1개'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('mobile: actual touch hobby quiz, wrong and correct pieces, abort, full timer, saved score and reopen passed');
   await openMission('취미분과 취재 ✓');await playStar();await playStoryboard();
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
  }
  if(name==='desktop'){
   // Find the actual spawned fictional NPC via the existing cast jacket identity.
   await page.evaluate(()=>{const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='club');const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);if(!npc)throw Error('club NPC did not spawn on generated map');w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);});
   const talk=page.locator('#side').getByRole('button',{name:'동아리 홍보왕와 대화',exact:true});
   await talk.waitFor({state:'visible'});await activate(talk);
   assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.npc.talk.v1')||'[]').includes('club')),'real NPC dialogue did not persist');
   await openMission('동아리 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('동아리 취재 완료 · 캠퍼스 취재 배지'),'actual records did not complete assignment');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: real map club discovery, actual NPC dialogue, minigame save and assignment completion passed');
   // Exhibition shares the discovered student-union words and actual club talk.
   // It must remain incomplete until the native photo game earns its score.
   await openMission('전시분과 추억 액자');
   assert((await lex.textContent()).includes('학생회관 생활 사전: 연합전시, 게르브와, 빛노을, 참글 4/4'));
   assert((await lex.textContent()).includes('동아리 홍보왕과 대화 1/1'));
   assert((await lex.textContent()).includes('단체 사진 연습 최고 0/240점'));
   assert(!(await lex.textContent()).includes('✓ 전시 준비 완료'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   // Festival assignment: actual mapped discovery and existing snack game UI.
   await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='jigok');if(!q)throw Error('Missing Jigok festival hint');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
   await openMission('해맞이한마당 부스 취재 의뢰');
   assert((await lex.textContent()).includes('해맞이한마당, 축준위, BLUE PEANUTS 3/3'));
   assert((await lex.textContent()).includes('간식 부스 최고 0/250점'));
   const snack=page.locator('#festival-snack');
   await page.evaluate(()=>{PRPG.__smokeSnackRound=PRPG.festivalSnackRound;PRPG.festivalSnackRound=()=>Array.from({length:4},()=>({n:'친구',like:'단것',cant:'초코'}));});
   try{
    await activate(lex.getByRole('button',{name:'간식 부스 연습 열기',exact:true}));
    await snack.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
    await activate(snack.getByRole('button',{name:'부스 준비 시작',exact:true}));
    // Hold native detached controls across render and round transitions.
    // Retain the existing fixed round fixture; never seed the saved score.
    const ownership=await snack.evaluate(d=>{
     const section=d.querySelector('section');
     const button=name=>[...section.querySelectorAll('button')].find(b=>b.textContent===name);
     const stable=(stale,label)=>{
      const before=section.textContent,heading=section.querySelector('h3');
      if(!stale||stale.isConnected)throw Error('Expected detached snack '+label);
      stale.click();
      if(!d.open||!heading?.isConnected||section.textContent!==before)throw Error('Stale snack '+label+' changed active card');
     };
     let previousNext=null,checks=0;
     for(let i=0;i<3;i++){
      if(previousNext){stable(previousNext,'next');checks++;}
      const choice=section.querySelectorAll('button[aria-pressed]')[2];
      if(!choice)throw Error('Missing snack choice');
      const oldCalculate=button('계산하기');
      choice.click();
      stable(choice,'choice');stable(oldCalculate,'calculate');checks+=2;
      if(!section.querySelector('[role=status]')?.textContent.includes('4/4명 만족'))throw Error('Snack selection failed');
      const calculate=button('계산하기');
      calculate.click();
      stable(calculate,'submitted calculate');checks++;
      previousNext=button(i===2?'최종 결과':'다음 장보기');
      if(!previousNext)throw Error('Missing snack next action');
      previousNext.click();
     }
     stable(previousNext,'final');checks++;
     if(!section.textContent.includes('축제 부스 도장 획득!'))throw Error('Missing snack completion badge');
     const retry=button('다시 도전'),menu=button('부스 메뉴');
     if(!retry||!menu)throw Error('Missing snack result actions');
     retry.click();
     if(!section.querySelector('h3')?.textContent.includes('장보기 1/3 · 누적 0점'))throw Error('Snack retry did not reset round');
     stable(retry,'retry');stable(menu,'menu');checks+=2;
     return checks;
    });
    assert.equal(ownership,14);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.festival.snack.best.v1'))),345);
   }finally{await page.evaluate(()=>{PRPG.festivalSnackRound=PRPG.__smokeSnackRound;delete PRPG.__smokeSnackRound;});}
   await activate(snack.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await snack.waitFor({state:'hidden'});
   await openMission('해맞이한마당 부스 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('봄 축제 취재 완료 · 축제 취재 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: festival field discovery, original snack UI, detached controls, persisted score and badge passed');
   // Team assignment: both real mapped hints, original relay clock and scoring.
   // Direct test position moves and a timed DOM click are test-only inputs;
   // do not seed saves, alter speed/clock, or invoke relayPass directly.
   for(const id of ['sports','gym']){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing team discovery hint '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);},id);
    await openMission('친구들과 단합대회 취재 의뢰');
    if(id==='sports')await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   }
   assert((await lex.textContent()).includes('생활 사전: 대운동장, 대학체육관 2/2'));
   assert((await lex.textContent()).includes('계주 최고 기록 없음'));
   const relay=page.locator('#relay-practice');
   await activate(lex.getByRole('button',{name:'계주 연습 열기',exact:true}));
   await relay.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   // Retain native controls from each rendered phase; replay must invalidate all of them.
   const relayControls=await relay.evaluateHandle(d=>[...d.querySelectorAll('section button')]);
   const retainRelayControl=()=>relay.evaluate((d,controls)=>{const b=d.querySelector('section button');if(!b)throw Error('Missing relay control');controls.push(b);},relayControls);
   await activate(relay.getByRole('button',{name:'계주 시작',exact:true}));
   for(let leg=0;leg<4;leg++){
    await retainRelayControl();
    await activate(relay.getByRole('button',{name:'주자 출발',exact:true}));
    await retainRelayControl();
    // Observe the rendered runner and click in the same frame, eliminating
    // remote-driver latency without changing the native game timer or rules.
    const pos=await relay.evaluate(d=>new Promise((resolve,reject)=>{
     const runner=d.querySelector('section div[aria-hidden="true"] span');
     const pass=[...d.querySelectorAll('section button')].find(b=>b.textContent==='바통 넘기기');
     if(!runner||!pass){reject(Error('Missing relay controls'));return;}
     const deadline=performance.now()+45000;
     function watch(){
      if(!d.open||!runner.isConnected||!pass.isConnected||performance.now()>deadline){reject(Error('Relay timing expired'));return;}
      const p=parseFloat(runner.style.left);
      if(p>=75.5){if(p>80.5){reject(Error('Missed perfect zone '+p));return;}pass.click();resolve(p);return;}
      requestAnimationFrame(watch);
     }
     watch();
    }));
    assert(pos>=75.5&&pos<=80.5);
    assert((await relay.locator('section').textContent()).includes('완벽한 바통!'));
    await retainRelayControl();
    await activate(relay.getByRole('button',{name:leg===3?'최종 결과':'다음 주자',exact:true}));
   }
   assert((await relay.textContent()).includes('계주 완주 · 47.20초'));
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.relay.best.v1'))),47.2);
   try{
    const checks=await relay.evaluate((d,controls)=>{
     const section=d.querySelector('section');
     const button=name=>[...section.querySelectorAll('button')].find(b=>b.textContent===name);
     const retry=button('다시 도전'),menu=button('연습 메뉴');
     if(!retry||!menu||controls.length!==13)throw Error('Missing relay ownership controls');
     retry.click();
     const launch=button('주자 출발');
     if(!launch||!section.textContent.includes('1번 주자 / 4')||!section.textContent.includes('친구가 출발을 기다립니다.'))throw Error('Relay replay did not reset');
     for(const control of [...controls,retry,menu]){
      if(control.isConnected)throw Error('Expected detached relay control');
      const before=section.textContent;
      control.click();
      if(!d.open||!launch.isConnected||section.textContent!==before)throw Error('Detached relay control changed replay');
     }
     return controls.length+2;
    },relayControls);
    assert.equal(checks,15);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.relay.best.v1'))),47.2);
   }finally{await relayControls.dispose();}
   await activate(relay.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await relay.waitFor({state:'hidden'});
   await openMission('친구들과 단합대회 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('단합대회 취재 완료 · 팀워크 취재 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: team field discovery, actual relay timer, detached controls, 47.20s save and assignment completion passed');

   // Tug practice uses actual native dialog/buttons and Gwanak-derived core.
   // Advance only its RAF callbacks within one synchronous browser task to
   // avoid software WebGL frame-rate dependence; do not seed a saved win.
   await openMission('친구들과 단합대회 취재 의뢰 ✓');
   const tug=page.locator('#tug-practice');
   const tugKey='postech.tug.best.v1';
   const tugBefore=await page.evaluate(key=>localStorage.getItem(key),tugKey);
   assert.equal(tugBefore,null,'tug victory must be unearned');
   await activate(lex.getByRole('button',{name:'줄다리기 연습 열기',exact:true}));
   await tug.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   const tugResult=await tug.evaluate(d=>{
    const section=d.querySelector('section');
    const button=name=>[...d.querySelectorAll('button')].find(b=>b.textContent===name);
    const key='postech.tug.best.v1';
    const raf=window.requestAnimationFrame,caf=window.cancelAnimationFrame;
    let now=performance.now(),id=0,steps=0,pulls=0;
    const pending=new Map();
    window.requestAnimationFrame=cb=>{pending.set(++id,cb);return id;};
    window.cancelAnimationFrame=n=>{pending.delete(n);};
    const advance=()=>{
     const callbacks=[...pending.values()];pending.clear();now+=50;
     for(const cb of callbacks)cb(now);
    };
    try{
     const start=button('줄다리기 시작');if(!start)throw Error('Missing tug start');
     start.click();
     let lastPos=-1,dir=1,used=false,oldPull=button('영차!');
     while(button('영차!')&&steps++<4000){
      advance();
      const pull=button('영차!'),cursor=section.querySelector('span');
      if(!pull||!cursor)break;
      const pos=parseFloat(cursor.style.left),next=Math.sign(pos-lastPos);
      if(next&&next!==dir){dir=next;used=false;}
      if(!used&&Math.abs(pos-50)<=4){pull.click();pulls++;used=true;}
      lastPos=pos;
     }
     if(!section.textContent.includes('승리! 줄다리기 도장')||localStorage.getItem(key)!=='1')throw Error('Tug victory not earned');
     const retry=button('다시 도전'),menu=button('연습 메뉴');
     if(!retry||!menu)throw Error('Missing tug result actions');
     retry.click();
     const active=button('영차!'),before=section.textContent;
     if(!active)throw Error('Tug replay did not reset');
     for(const stale of [start,oldPull,retry,menu]){
      if(stale.isConnected)throw Error('Expected detached tug action');
      stale.click();
      if(!active.isConnected||section.textContent!==before)throw Error('Detached tug action changed replay');
     }
     button('캠퍼스로 돌아가기').click();
     if(d.open||pending.size)throw Error('Tug close left active animation');
     if(localStorage.getItem(key)!=='1')throw Error('Tug replay erased earned record');
     return {steps,pulls};
    }finally{
     if(d.open)button('캠퍼스로 돌아가기').click();
     window.requestAnimationFrame=raf;window.cancelAnimationFrame=caf;
    }
   });
   assert(tugResult.pulls>0&&tugResult.steps<4000);
   await tug.waitFor({state:'hidden'});
   await openMission('친구들과 단합대회 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('줄다리기 승리 도장 ✓'));
   assert((await lex.textContent()).includes('단합대회 취재 완료 · 팀워크 취재 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: tug native handoff, controlled RAF victory, replay ownership, saved optional stamp passed');

   // All records above were earned through the actual game and NPC UI.
   await openMission('체육 동아리 교류 취재 ✓');
   assert((await lex.textContent()).includes('✓ 체육 동아리 교류 완료 · 스포츠 교류 배지'));
   const sportsKeys=['postech.lexicon.v1','postech.npc.talk.v1','postech.club.recruit.best.v1','postech.relay.best.v1'];
   const sportsSaved=await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),sportsKeys);
   await activate(lex.getByRole('button',{name:'계주 연습 열기',exact:true}));
   await relay.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   await activate(relay.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await relay.waitFor({state:'hidden'});
   await openMission('체육 동아리 교류 취재 ✓');
   assert((await lex.textContent()).includes('✓ 체육 동아리 교류 완료 · 스포츠 교류 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   assert.deepEqual(await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),sportsKeys),sportsSaved);
   console.log('desktop: sports club discovery, earned badge, native relay handoff and unchanged saves passed');
   // Old-ball story uses the actual previously earned club discovery/contact and
   // new native rumor/activity actions. Position is assisted, never saved rewards.
   {
    const title='타키온스의 낡은 야구공';
    const keys=['postech.lexicon.v1','postech.npc.talk.v1','postech.memes.v1','postech.activities.v1'];
    const snapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
    const has=(raw,id)=>JSON.parse(raw||'[]').includes(id);
    const before=await snapshot();
    assert(JSON.parse(before[0]).w.includes('sport-tachyons')&&has(before[1],'club'),'baseball story requires genuinely earned club discovery/contact');
    assert(!has(before[2],'tachyons-old-ball'),'new clue must be unearned');
    await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='sports');if(!q)throw Error('Missing mapped sports POI');const far=w.D.poi.find(p=>Math.hypot(p.c[0]-q.c[0],p.c[1]-q.c[1])>80);if(!far)throw Error('Missing distant sports fixture');w.avatar.position.set(far.c[0],w.ground(...far.c)+1.1,far.c[1]);});
    await openMission(title);
    const clue=lex.getByRole('button',{name:'낡은 야구공 단서 듣기',exact:true});
    const cheer=lex.getByRole('button',{name:'단합대회 응원 박수',exact:true});
    assert((await lex.textContent()).includes('첫 장면: TACHYONS 생활 사전 1/1'));
    assert((await lex.textContent()).includes('세 번째 장면: 동아리 홍보왕과 대화 1/1'));
    await activate(clue);
    assert.equal((await snapshot())[2],before[2],'distant clue wrote a save');
    if(!has(before[3],'sports')){
     await activate(cheer);
     assert.equal((await snapshot())[3],before[3],'distant cheer wrote a save');
    }
    await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='sports');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
    await activate(clue);
    assert(await clue.isDisabled(),'collected clue must disable action');
    if(!has(before[3],'sports'))await cheer.evaluate(button=>{for(let i=0;i<5;i++)button.click();});
    assert((await lex.textContent()).includes('✓ 야구공 이야기 완료 · 추억의 야구공 배지'));
    assert(await cheer.isDisabled(),'completed cheer must disable action');
    const earned=await snapshot();
    assert(has(earned[2],'tachyons-old-ball')&&has(earned[3],'sports'));
    for(let i=1;i<4;i++)assert(JSON.parse(before[i]||'[]').every(id=>has(earned[i],id)),'baseball story removed earlier records');
    await activate(lex.getByRole('button',{name:'닫기',exact:true}));
    await openMission(title+' ✓');
    assert((await lex.textContent()).includes('창작 결말:'));
    assert.deepEqual(await snapshot(),earned,'reopening completed baseball story mutated saves');
    await activate(lex.getByRole('button',{name:'닫기',exact:true}));
    console.log('desktop: baseball story mapped clue, genuine club records, cheer activity and saved badge passed');
   }
   // Anniversary assignment: real mapped discoveries and original group-photo UI.
   // Use a fixed initial blink pattern only; native timer and score/save remain real.
   for(const id of ['stairs','pond','nobel']){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing anniversary hint '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);},id);
    await openMission('개교 40주년 추억 취재 의뢰');
    if(id!=='nobel')await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   }
   assert((await lex.textContent()).includes('생활 사전: 78계단, 지곡연못, 노벨동산 3/3'));
   assert((await lex.textContent()).includes('단체 사진 최고 0/300점'));
   // Start the shared photo practice from the exhibition card instead of
   // bypassing its registered action; both assignments should earn the badge.
   await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
   await activate(lex.getByRole('button',{name:'전시분과 추억 액자',exact:true}));
   assert((await lex.textContent()).includes('단체 사진 연습 최고 0/240점'));
   const photo=page.locator('#group-photo');
   await page.evaluate(()=>{const factory=PRPG.createPhotoGame;PRPG.__smokePhotoFactory=factory;PRPG.createPhotoGame=()=>factory(()=>.1);});
   try{
    await activate(lex.getByRole('button',{name:'단체 사진 연습 열기',exact:true}));
    await photo.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
    await activate(photo.getByRole('button',{name:'사진 준비',exact:true}));
    const oldPhotoControls=await photo.evaluateHandle(d=>({
     faces:[...d.querySelectorAll('section [role="group"] button')],
     shutter:[...d.querySelectorAll('section button')].find(b=>b.textContent==='찰칵!')
    }));
    for(let shot=0;shot<3;shot++){
     // Wait for the actual flash cooldown, then wake and shoot via DOM buttons
     // in one frame so remote-driver latency cannot invalidate the blink timing.
     const opened=await photo.evaluate(d=>new Promise((resolve,reject)=>{
      const deadline=performance.now()+20000;
      function watch(){
       const shutter=[...d.querySelectorAll('section button')].find(b=>b.textContent==='찰칵!');
       const faces=[...d.querySelectorAll('section [role="group"] button')];
       if(!d.open||!shutter||faces.length!==12||performance.now()>deadline){reject(Error('Photo controls or cooldown unavailable'));return;}
       if(shutter.disabled){requestAnimationFrame(watch);return;}
       for(const face of faces)if(face.textContent.includes('눈 감음'))face.click();
       const n=faces.filter(face=>face.textContent.includes('눈 뜸')).length;
       if(n!==12){reject(Error('Photo wake count '+n));return;}
       shutter.click();resolve(n);
      }
      watch();
     }));
     assert.equal(opened,12);
     if(shot<2)assert((await photo.locator('section p').first().textContent()).includes((shot+1)+'/3장 · '+((shot+1)*100)+'점'));
    }
    assert((await photo.textContent()).includes('300/300점 · 최고 300점 · 추억 사진 도장'));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.group.photo.best.v1'))),300);
    // Keep native controls from the completed game and result screen.
    // Replay must not let those detached handlers mutate the new game.
    try{
     const checks=await photo.evaluate((d,old)=>{
      const section=d.querySelector('section');
      const button=name=>[...section.querySelectorAll('button')].find(b=>b.textContent===name);
      const retry=button('다시 도전'),menu=button('처음으로');
      if(!retry||!menu||old.faces.length!==12||!old.shutter)throw Error('Missing photo ownership controls');
      retry.click();
      const clock=section.querySelector('p');
      if(!clock?.textContent.includes('0/3장 · 0점'))throw Error('Photo replay did not reset score');
      const currentShutter=button('찰칵!');
      if(!currentShutter)throw Error('Missing new shutter');
      const stale=[...old.faces,old.shutter,retry,menu];
      for(const control of stale){
       if(control.isConnected)throw Error('Expected detached photo control');
       const before=section.textContent;
       control.click();
       if(!d.open||!clock.isConnected||!currentShutter.isConnected||section.textContent!==before)
        throw Error('Detached photo control changed new session');
      }
      return stale.length;
     },oldPhotoControls);
     assert.equal(checks,15);
     assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.group.photo.best.v1'))),300);
    }finally{await oldPhotoControls.dispose();}
   }finally{await page.evaluate(()=>{PRPG.createPhotoGame=PRPG.__smokePhotoFactory;delete PRPG.__smokePhotoFactory;});}
   await activate(photo.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await photo.waitFor({state:'hidden'});
   await openMission('개교 40주년 추억 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('40주년 추억 취재 완료 · 캠퍼스 추억 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: anniversary field discovery, actual photo UI, detached controls, 300-point save and assignment completion passed');
   const exhibitKeys=['postech.lexicon.v1','postech.npc.talk.v1','postech.group.photo.best.v1'];
   const exhibitSnapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),exhibitKeys);
   const exhibitEarned=await exhibitSnapshot();
   assert(['atlas','exhibit-art','exhibit-photo','exhibit-letter'].every(id=>JSON.parse(exhibitEarned[0]).w.includes(id)));
   assert(JSON.parse(exhibitEarned[1]).includes('club'));
   assert.equal(JSON.parse(exhibitEarned[2]),300);
   await openMission('전시분과 추억 액자 ✓');
   assert((await lex.textContent()).includes('✓ 전시 준비 완료 · 추억 액자 배지'));
   assert((await lex.textContent()).includes('단체 사진 연습 최고 300/240점'));
   assert.equal(await lex.getByRole('link',{name:'학교 공식 동아리 안내'}).getAttribute('href'),'https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do');
   assert.deepEqual(await exhibitSnapshot(),exhibitEarned,'exhibition badge mutated existing saves');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: exhibition discovery, real club contact, registered photo action and preserved badge passed');
   // Rainy library: existing discovery IDs, native umbrella UI and saved score.
   for(const id of ['stairs','library']){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing rainy library hint '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);},id);
    await openMission('비 오는 날 도서관 취재 의뢰');
    if(id==='stairs')await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   }
   assert((await lex.textContent()).includes('생활 사전: 폭풍의 언덕, 138계단, 박태준학술정보관 3/3'));
   assert((await lex.textContent()).includes('우산 찾기 최고 0/220점'));
   const umbrella=page.locator('#umbrella-practice');
   await activate(lex.getByRole('button',{name:'우산 찾기 연습 열기',exact:true}));
   await umbrella.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   // Read the actual visible sample and match its button in the selection
   // grid. Observe all four rounds in the page to avoid driver latency.
   // No RNG override, internal game calls, clock changes or storage seeding.
   const matches=await umbrella.evaluate(d=>new Promise((resolve,reject)=>{
    const start=[...d.querySelectorAll('section button')].find(b=>b.textContent==='연습 시작');
    if(!start){reject(Error('Missing umbrella start'));return;}
    let round='',sample='',answered=0,staleChoice=null,staleChecks=0;
    const deadline=performance.now()+90000;
    function watch(){
     if(!d.open||performance.now()>deadline){reject(Error('Umbrella timed out at '+round+' / '+answered));return;}
     const h=d.querySelector('section h3')?.textContent||'';
     if(h.startsWith('라운드 ')&&h!==round){round=h;sample='';}
     const shown=[...d.querySelectorAll('section p')].find(p=>p.textContent.startsWith('기억할 우산: '));
     if(shown)sample=shown.textContent.slice('기억할 우산: '.length);
     const grid=d.querySelector('section [role="group"][aria-label="우산 선택"]');
     if(grid){
      const b=[...grid.querySelectorAll('button')].find(b=>b.textContent===sample);
      if(!b){reject(Error('No matching visible umbrella in '+round));return;}
      if(staleChoice){
       const section=d.querySelector('section'),before=section.textContent;
       if(staleChoice.isConnected){reject(Error('Previous umbrella choice still connected'));return;}
       staleChoice.click();
       if(section.textContent!==before||!b.isConnected){reject(Error('Detached umbrella choice changed '+round));return;}
       staleChecks++;
      }
      staleChoice=[...grid.querySelectorAll('button')].find(x=>x!==b);
      if(!staleChoice){reject(Error('Missing wrong umbrella choice'));return;}
      b.click();answered++;sample='';
     }
     if([...d.querySelectorAll('section button')].some(b=>b.textContent==='다시 도전')){resolve({answered,staleChecks});return;}
     requestAnimationFrame(watch);
    }
    start.click();watch();
   }));
   assert.deepEqual(matches,{answered:4,staleChecks:3});
   const umbrellaScore=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.umbrella.best.v1')));
   assert(Number.isInteger(umbrellaScore)&&umbrellaScore>=220&&umbrellaScore<=400,'umbrella score not saved: '+umbrellaScore);
   assert((await umbrella.textContent()).includes('최고 '+umbrellaScore+'점'));
   // Exercise detached result buttons on the native dialog, without changing the clock or save.
   const retryOwnership=await umbrella.evaluate(d=>{
    const section=d.querySelector('section'),buttons=[...section.querySelectorAll('button')];
    const retry=buttons.find(b=>b.textContent==='다시 도전'),back=buttons.find(b=>b.textContent==='처음으로');
    if(!retry||!back)throw Error('Missing umbrella result actions');
    retry.click();
    const heading=section.querySelector('h3'),sample=[...section.querySelectorAll('p')].find(p=>p.textContent.startsWith('기억할 우산: '));
    if(!heading||heading.textContent!=='라운드 1/4'||!sample||retry.isConnected||back.isConnected)throw Error('Umbrella retry did not replace result card');
    const before=section.textContent;
    back.click();retry.click();
    return d.open&&heading.isConnected&&sample.isConnected&&section.textContent===before;
   });
   assert(retryOwnership,'stale umbrella result action replaced the new round');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.umbrella.best.v1'))),umbrellaScore,'retry changed the saved record');
   await activate(umbrella.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await umbrella.waitFor({state:'hidden'});
   await openMission('비 오는 날 도서관 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('비 오는 날 취재 완료 · 우산 탐정 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: rainy library discovery, actual umbrella UI, stale round/result buttons, '+umbrellaScore+'-point save and assignment completion passed');
   // Complete the Science War field assignment through real native dialogs.
   // Move to a mapped sports hint if present; the student fallback is already
   // discovered above. Do not seed or directly write any localStorage record.
   await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>['sports','gym'].includes(p.id));if(q)w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
   await openMission('포카전 취재 의뢰');
   assert((await lex.textContent()).includes('포카전, 포준위, CHEERO 3/3'),'event words not discovered');
   assert((await lex.textContent()).includes('과학퀴즈 최고 0/5'),'fresh quiz record unexpectedly populated');
   assert((await lex.textContent()).includes('승부차기 최고 0/5'),'fresh penalty record unexpectedly populated');
   const quiz=page.locator('#science-war'),penalty=page.locator('#penalty-practice');
   await activate(lex.getByRole('button',{name:'과학퀴즈 연습 열기',exact:true}));
   await quiz.waitFor({state:'visible'});
   assert.equal(await lex.evaluate(d=>d.open),false);
   await activate(quiz.getByRole('button',{name:'연습 시작',exact:true}));
   for(let i=0;i<5;i++){
    const answer=await quiz.locator('section p').first().evaluate(el=>{
     const q=PRPG.SCIENCE_WAR_QUESTIONS.find(q=>q[1]===el.textContent);
     if(!q)throw Error('Rendered question missing from original bank');
     return q[2][q[3]];
    });
    await activate(quiz.getByRole('button',{name:answer,exact:true}));
    assert((await quiz.locator('section').textContent()).includes('정답!'));
    await activate(quiz.getByRole('button',{name:i===4?'결과 보기':'다음 문제',exact:true}));
   }
   assert((await quiz.textContent()).includes('연습전 결과 5/5'));
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.sciencewar.best.v1'))),5);
   await activate(quiz.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await quiz.waitFor({state:'hidden'});
   await openMission('포카전 취재 의뢰');
   assert((await lex.textContent()).includes('과학퀴즈 최고 5/5'));
   assert((await lex.textContent()).includes('승부차기 최고 0/5'));
   // Exercise the actual supporter at the mapped sports POI before any penalty record.
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   const supporter='포카전 응원단원';
   const openSupporterBook=async()=>{await activate(lexButton);await lex.waitFor({state:'visible'});await activate(lex.getByRole('button',{name:/^캠퍼스 친구 수첩(?: ✓)?$/}));};
   await openSupporterBook();
   assert.equal(await lex.getByRole('button',{name:supporter+' 이야기 · 1/3',exact:true}).count(),0);
   await page.evaluate(()=>{const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='runner');if(!w.D.poi.some(p=>p.id===c[2]))throw Error('Supporter POI missing');const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);if(!npc)throw Error('Supporter NPC missing');w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);});
   const beforeSupporter=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.npc.talk.v1')||'[]'));
   assert(!beforeSupporter.includes('runner'),'supporter contact must be fresh');
   await activate(lex.getByRole('button',{name:'근처 친구와 대화',exact:true}));
   assert.equal(await lex.evaluate(d=>d.open),true,'supporter conversation closed the friend book');
   assert((await lex.getByRole('status').textContent()).includes(supporter+' : '));
   const afterSupporter=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.npc.talk.v1')||'[]'));
   assert.deepEqual(new Set(afterSupporter),new Set([...beforeSupporter,'runner']),'supporter conversation must add exactly one genuine contact');
   await activate(lex.getByRole('button',{name:supporter+' 이야기 · 1/3',exact:true}));
   assert((await lex.textContent()).includes('이야기 1/3 · 연습 0/5점'));
   await activate(lex.getByRole('button',{name:'승부차기 연습 열기',exact:true}));
   await penalty.waitFor({state:'visible'});
   assert.equal(await lex.evaluate(d=>d.open),false);
   // Fix only the random shot roll; earn three goals through the original game.
   await page.evaluate(()=>{PRPG.__smokePenaltyShot=PRPG.penaltyShot;let shot=0;PRPG.penaltyShot=(keeper,lane)=>PRPG.__smokePenaltyShot(keeper,lane,(shot++<3)?0.5:0.99);});
   try{
    await activate(penalty.getByRole('button',{name:'연습 시작',exact:true}));
    for(let i=0;i<5;i++){
     const choices=penalty.getByRole('group',{name:'슛 방향'}).getByRole('button');
     const rates=(await choices.allTextContents()).map(label=>Number(label.match(/(\d+)%$/)?.[1]));
     await activate(choices.nth(rates.indexOf(Math.max(...rates))));
     await activate(penalty.getByRole('button',{name:i===4?'결과 보기':'다음 슛',exact:true}));
    }
    assert((await penalty.textContent()).includes('연습 결과 3/5'));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.penalty.best.v1'))),3);
   }finally{await page.evaluate(()=>{PRPG.penaltyShot=PRPG.__smokePenaltyShot;delete PRPG.__smokePenaltyShot;});}
   await activate(penalty.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));await penalty.waitFor({state:'hidden'});
   await openSupporterBook();
   await activate(lex.getByRole('button',{name:supporter+' 이야기 · 2/3',exact:true}));
   const partial=await lex.textContent();assert(partial.includes('2. 창작 대화')&&!partial.includes('3. 창작 대화'));
   await activate(lex.getByRole('button',{name:'승부차기 연습 열기',exact:true}));await penalty.waitFor({state:'visible'});
   // Earn all five goals in a second round; preserve actual scoring and saves.
   await page.evaluate(()=>{PRPG.__smokePenaltyShot=PRPG.penaltyShot;PRPG.penaltyShot=(keeper,lane)=>PRPG.__smokePenaltyShot(keeper,lane,0.5);});
   try{
    await activate(penalty.getByRole('button',{name:'연습 시작',exact:true}));
    for(let i=0;i<5;i++){
     const choices=penalty.getByRole('group',{name:'슛 방향'}).getByRole('button');
     const labels=await choices.allTextContents();
     const rates=labels.map(label=>Number(label.match(/(\d+)%$/)?.[1]));
     assert.equal(rates.length,3);assert(Math.max(...rates)>=85);
     await activate(choices.nth(rates.indexOf(Math.max(...rates))));
     assert((await penalty.locator('section').textContent()).includes('골!'));
     await activate(penalty.getByRole('button',{name:i===4?'결과 보기':'다음 슛',exact:true}));
    }
    assert((await penalty.textContent()).includes('연습 결과 5/5'));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.penalty.best.v1'))),5);
   }finally{await page.evaluate(()=>{PRPG.penaltyShot=PRPG.__smokePenaltyShot;delete PRPG.__smokePenaltyShot;});}
   await activate(penalty.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await penalty.waitFor({state:'hidden'});
   await openMission('포카전 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('포카전 취재 완료 · 과학과 체육 취재 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: actual Science War quiz, penalty practice, persisted scores and field assignment passed');
   // Research field assignment: actual generated POIs, real UI, no seeded saves.
   // The research POI is Jigok Research Building, a lore hint, not PAL's exact site.
   for(const id of ['research','library']){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing research discovery hint '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);},id);
    await openMission('연구 생활 취재 의뢰');
    if(id==='research')await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   }
   assert((await lex.textContent()).includes('포항가속기연구소, 박태준학술정보관 2/2'));
   assert((await lex.textContent()).includes('8쪽 맞추기 최고 0/200점'));
   assert((await lex.textContent()).includes('리뷰어 답장 최고 0/10점'));
   const page8=page.locator('#page8-practice'),reviewer=page.locator('#reviewer-practice');
   // Fix the page8 puzzle generator and observe its state for selecting legal
   // options. Never mutate state, call scoring directly, or write localStorage.
   await page.evaluate(()=>{
    const old=PRPG.makePage8Game;
    PRPG.__smokePage8Factory=old;
    PRPG.makePage8Game=(_rng,...args)=>(PRPG.__smokePage8=old(()=>.5,...args));
    const review=PRPG.createReviewerGame;
    PRPG.__smokeReviewerFactory=review;
    PRPG.createReviewerGame=()=>(PRPG.__smokeReviewer=review(()=>.5));
   });
   try{
    await activate(lex.getByRole('button',{name:'8쪽 맞추기 연습 열기',exact:true}));
    await page8.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
    await activate(page8.getByRole('button',{name:'투고 준비 시작',exact:true}));
    for(let i=0;i<3;i++){
     const indices=await page.evaluate(()=>{
      const st=PRPG.__smokePage8.state;let best=-1,chosen=[];
      for(let mask=0;mask<(1<<st.opts.length);mask++){
       const opts=st.opts.filter((_,j)=>mask&(1<<j));
       if(opts.some(o=>o.cheat))continue;
       const p=opts.reduce((p,o)=>p-o.p,st.start);
       if(p>8.0001)continue;
       const s=Math.max(0,Math.round(100-opts.reduce((n,o)=>n+o.cost,0)*1.5-(8-p)*40));
       if(s>best){best=s;chosen=st.opts.map((_,j)=>j).filter(j=>mask&(1<<j));}
      }
      if(best<0)throw Error('No legal page8 solution');return chosen;
     });
     const choices=page8.getByRole('group',{name:'편집할 항목'}).getByRole('button');
     for(const index of indices)await activate(choices.nth(index));
     assert((await page8.getByRole('status').textContent()).includes('분량 충족'));
     await activate(page8.getByRole('button',{name:'제출!',exact:true}));
     await activate(page8.getByRole('button',{name:i===2?'최종 결과':'다음 논문',exact:true}));
    }
    const paperScore=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.page8.best.v1')));
    assert.equal(paperScore,207);assert((await page8.textContent()).includes('편집 도장 획득!'));
    await activate(page8.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
    await page8.waitFor({state:'hidden'});
    await openMission('연구 생활 취재 의뢰');
    assert((await lex.textContent()).includes('8쪽 맞추기 최고 207/200점'));
    await activate(lex.getByRole('button',{name:'리뷰어 답장 연습 열기',exact:true}));
    await reviewer.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
    await activate(reviewer.getByRole('button',{name:'답장 시작',exact:true}));
    for(let i=0;i<6;i++){
     await page.waitForFunction(k=>{const s=PRPG.__smokeReviewer?.state;return s&&!s.over&&s.k===k&&s.msgT<=0;},i,{timeout:30000});
     const index=await page.evaluate(()=>PRPG.__smokeReviewer.state.opts.findIndex(o=>o[1]===2));
     assert(index>=0);
     await activate(reviewer.getByRole('group',{name:'심사평에 대한 답변'}).getByRole('button').nth(index));
    }
    await reviewer.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible',timeout:30000});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.reviewer.best.v1'))),12);
    assert((await reviewer.textContent()).includes('연구 성과 도장 획득!'));
    await activate(reviewer.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
    await reviewer.waitFor({state:'hidden'});
    await openMission('연구 생활 취재 의뢰 ✓');
    assert((await lex.textContent()).includes('연구 생활 취재 완료 · 연구 소통 배지'));
    await activate(lex.getByRole('button',{name:'닫기',exact:true}));
    console.log('desktop: research field discovery, real page8 and reviewer UI, persisted scores and assignment passed');
   }finally{await page.evaluate(()=>{
    PRPG.makePage8Game=PRPG.__smokePage8Factory;PRPG.createReviewerGame=PRPG.__smokeReviewerFactory;
    delete PRPG.__smokePage8Factory;delete PRPG.__smokeReviewerFactory;delete PRPG.__smokePage8;delete PRPG.__smokeReviewer;
   });}
   // Research foundations: actual existing quizzes, no injected save or scoring calls.
   await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='library');if(!q)throw Error('Missing library research hint');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
   await openMission('연구 기본기 취재 의뢰');
   assert((await lex.textContent()).includes('연구 기본기 퀴즈 만점 0/4'));
   await activate(lex.getByRole('button',{name:'연구실 미니게임 열기',exact:true}));
   const basicQuiz=page.locator('#research-games');
   await basicQuiz.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   const basicContent=basicQuiz.locator('#research-content');
   // A wrong answer reveals the actual correct choice; closing a partial quiz
   // must not create a record. Detached buttons model queued stale events.
   const beforePartial=await page.evaluate(()=>localStorage.getItem('postech.research.v1'));
   await activate(basicContent.getByRole('button',{name:/^재현성 수호자 · 최고 /}));
   const oldAnswer=await basicContent.getByRole('button').nth(1).elementHandle();
   await activate(basicContent.getByRole('button').nth(1));
   assert((await basicContent.getByRole('status').textContent()).includes('아쉽! 정답: 실패한 결과도 기록한다'));
   const oldFeedback=await basicContent.getByRole('button',{name:'다음 문제',exact:true}).elementHandle();
   await activate(basicQuiz.getByRole('button',{name:'닫기',exact:true}));
   await basicQuiz.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.research.v1')),beforePartial);
   await openMission('연구 기본기 취재 의뢰');
   await activate(lex.getByRole('button',{name:'연구실 미니게임 열기',exact:true}));
   await basicQuiz.waitFor({state:'visible'});
   await activate(basicContent.getByRole('button',{name:/^재현성 수호자 · 최고 /}));
   const currentQuestion=await basicContent.textContent();
   await oldAnswer.evaluate(b=>b.click());
   await oldFeedback.evaluate(b=>b.click());
   assert.equal(await basicContent.textContent(),currentQuestion,'research quiz stale feedback changed a fresh attempt');
   await oldAnswer.dispose();await oldFeedback.dispose();
   await activate(basicContent.getByRole('button').nth(1));
   await activate(basicContent.getByRole('button',{name:'다음 문제',exact:true}));
   await activate(basicContent.getByRole('button').nth(1));
   await activate(basicContent.getByRole('button',{name:'다음 문제',exact:true}));
   await activate(basicContent.getByRole('button').nth(2));
   await activate(basicContent.getByRole('button',{name:'결과 보기',exact:true}));
   assert((await basicContent.textContent()).includes('결과 2/3'));
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.v1')).ethics),2);
   const oldRetry=await basicContent.getByRole('button',{name:'다시 도전',exact:true}).elementHandle();
   await activate(basicContent.getByRole('button',{name:'다시 도전',exact:true}));
   assert((await basicContent.getByRole('heading').textContent()).includes('1/3'));
   const retryQuestion=await basicContent.textContent();
   await oldRetry.evaluate(b=>b.click());
   assert.equal(await basicContent.textContent(),retryQuestion);
   await oldRetry.dispose();
   await activate(basicQuiz.getByRole('button',{name:'닫기',exact:true}));
   await basicQuiz.waitFor({state:'hidden'});
   await openMission('연구 기본기 취재 의뢰');
   await activate(lex.getByRole('button',{name:'연구실 미니게임 열기',exact:true}));
   await basicQuiz.waitFor({state:'visible'});
   assert((await basicContent.textContent()).includes('재현성 수호자 · 최고 2/3'));
   for(const title of ['재현성 수호자','논문 8쪽의 기적','GPU 예약 전쟁','리뷰어 2의 답장']){
    await activate(basicContent.getByRole('button',{name:new RegExp('^'+title+' · 최고 ')}));
    for(const index of [0,1,2]){
     await activate(basicContent.getByRole('button').nth(index));
     assert((await basicContent.getByRole('status').textContent()).startsWith('정답!'));
     const next=basicContent.getByRole('button',{name:index===2?'결과 보기':'다음 문제',exact:true});
     await activate(next);
    }
    assert((await basicContent.textContent()).includes('연구 성과 도장 획득'));
    await activate(basicContent.getByRole('button',{name:'다른 연구',exact:true}));
   }
   assert((await basicContent.textContent()).includes('연구 성과 도장 4/4'));
   const basicsSaved=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.v1')));
   assert.deepEqual(basicsSaved,{ethics:3,paper:3,gpu:3,review:3});
   // A poorer run must not overwrite the best. Close final feedback without
   // pressing result: the existing immediate-save contract still applies.
   await activate(basicContent.getByRole('button',{name:/^재현성 수호자 · 최고 /}));
   for(const index of [1,0,0]){
    await activate(basicContent.getByRole('button').nth(index));
    assert((await basicContent.getByRole('status').textContent()).startsWith('아쉽!'));
    if(await basicContent.getByRole('button',{name:'다음 문제',exact:true}).count())
     await activate(basicContent.getByRole('button',{name:'다음 문제',exact:true}));
   }
   assert(await basicContent.getByRole('button',{name:'결과 보기',exact:true}).isVisible());
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.v1'))),basicsSaved);
   await activate(basicQuiz.getByRole('button',{name:'닫기',exact:true}));
   await basicQuiz.waitFor({state:'hidden'});
   await openMission('연구 기본기 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('연구 기본기 취재 완료 · 연구 기본기 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: research basics real quiz UI, four perfect records and badge passed');
   // Computing field assignment: both discoveries were earned during earlier
   // student/research visits. Use actual visible queue loads and no RNG override.
   await openMission('연구 컴퓨팅 취재 의뢰');
   assert((await lex.textContent()).includes('생활 사전: POSCAT, 포항가속기연구소 2/2'));
   assert((await lex.textContent()).includes('GPU 줄서기 최고 0/40점'));
   // Academic showcase uses the same real GPU activity, with three independently
   // discovered club facts and the earlier actual club NPC conversation.
   await activate(lex.getByRole('button',{name:'사전으로',exact:true}));
   await activate(lex.getByRole('button',{name:'학술 동아리 아이디어 발표회',exact:true}));
   assert((await lex.textContent()).includes('POWER-ON, PoApper, MSSA 3/3'));
   assert((await lex.textContent()).includes('가상 동아리 홍보왕과 대화 1/1'));
   assert((await lex.textContent()).includes('GPU 줄서기 최고 0/40점'));
   const gpu=page.locator('#gpu-queue-practice');
   await activate(lex.getByRole('button',{name:'GPU 줄서기 연습 열기',exact:true}));
   await gpu.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   await activate(gpu.getByRole('button',{name:'배정 시작',exact:true}));
   await gpu.evaluate(d=>new Promise((resolve,reject)=>{
    const deadline=performance.now()+240000;
    function watch(){
     if(!d.open||performance.now()>deadline){reject(Error('GPU queue timed out: '+d.querySelector('section')?.textContent?.slice(0,300)));return;}
     if(d.querySelector('section h3')?.textContent.startsWith('배정 결과 ')){resolve();return;}
     const queues=[...d.querySelectorAll('section button')].map(b=>{
      const m=b.textContent.match(/^GPU [1-4] · ([0-9.]+)\/12/);
      return m&&!b.textContent.includes('용량 초과')?{b,load:Number(m[1])}:null;
     }).filter(x=>x&&x.load<=6).sort((a,b)=>a.load-b.load);
     if(queues.length)queues[0].b.click();
     requestAnimationFrame(watch);
    }
    watch();
   }));
   const gpuScore=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.gpu.queue.best.v1')));
   assert(Number.isInteger(gpuScore)&&gpuScore>=40&&gpuScore<=288,'GPU score not saved: '+gpuScore);
   assert((await gpu.textContent()).includes('최고 '+gpuScore+'점'));
   await activate(gpu.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await gpu.waitFor({state:'hidden'});
   await openMission('연구 컴퓨팅 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('연구 컴퓨팅 취재 완료 · GPU 스케줄링 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: actual GPU queue UI, '+gpuScore+'-point save and computing field assignment passed');
   await openMission('학술 동아리 아이디어 발표회 ✓');
   assert((await lex.textContent()).includes('✓ 발표 준비 완료 · 학술 교류 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: academic club discovery, NPC record, actual GPU score and badge passed');
   // The earlier Student Union and Jigok/Nobel visits earned these facts.
   await openMission('캠퍼스 방송 취재 의뢰');
   assert((await lex.textContent()).includes('생활 사전: PBS, BLUE PEANUTS, 백일홍 3/3'));
   await activate(lex.getByRole('button',{name:'방송 사실 확인 시작',exact:true}));
   for(let i=0;i<3;i++){
    const question=await lex.locator('section p').first().textContent();
    const answer=question.includes('방송을 담당')?'PBS':question.includes('재즈')?'BLUE PEANUTS':question.includes('교화')?'백일홍':null;
    assert(answer,'Unknown newsroom fact: '+question);
    await activate(lex.getByRole('button',{name:answer,exact:true}));
    await activate(lex.getByRole('button',{name:i===2?'결과 보기':'다음 문제',exact:true}));
   }
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.lexicon.broadcast.best.v1'))),3);
   await activate(lex.getByRole('button',{name:'의뢰로',exact:true}));
   assert((await lex.textContent()).includes('방송 취재 완료 · 캠퍼스 방송 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await openMission('캠퍼스 방송 취재 의뢰 ✓');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   // Hobby fair: use genuine Student Union discoveries and earlier NPC dialogue.
   await openMission('취미분과 취재');
   assert((await lex.textContent()).includes('BGM, MANIA, 별사랑 3/3'));
   assert((await lex.textContent()).includes('동아리 홍보왕과 대화 1/1'));
   await activate(lex.getByRole('button',{name:'취향 퀴즈 시작',exact:true}));
   for(let i=0;i<3;i++){
    const question=await lex.locator('section p').first().textContent();
    const answer=question.includes('보드게임')?'BGM':question.includes('만화')?'MANIA':question.includes('천체')?'별사랑':null;
    assert(answer,'Unknown hobby fact: '+question);
    await activate(lex.getByRole('button',{name:answer,exact:true}));
    await activate(lex.getByRole('button',{name:i===2?'결과 보기':'다음 문제',exact:true}));
   }
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.lexicon.hobby.best.v1'))),3);
   await activate(lex.getByRole('button',{name:'의뢰로',exact:true}));
   assert((await lex.textContent()).includes('취미분과 취재 완료 · 취향 지도 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await openMission('취미분과 취재 ✓');
   // Actual matching UI: use the visible target and a real button, shorten only
   // the clock after the first earned match to keep the Pages suite bounded.
   await page.evaluate(()=>{
    const original=PRPG.createHobbyMatchGame;
    PRPG.__smokeHobbyMatchFactory=original;
    PRPG.createHobbyMatchGame=()=>{
     const game=original(),step=game.step;
     game.step=dt=>step.call(game,game.state.n>=1?40:dt);
     return game;
    };
   });
   try{
    await activate(lex.getByRole('button',{name:'보드게임 조각 맞추기',exact:true}));
    await activate(lex.getByRole('button',{name:'40초 도전 시작',exact:true}));
    const pieces=lex.getByRole('group',{name:'가상 보드게임 조각'}).getByRole('button');
    assert.equal(await pieces.count(),20);
    const target=(await lex.locator('section p').nth(1).textContent()).replace('찾을 조각: ','');
    assert.equal(await lex.getByRole('button',{name:target,exact:true}).count(),1);
    await activate(lex.getByRole('button',{name:target,exact:true}));
    await lex.getByRole('button',{name:'다시 도전',exact:true}).waitFor({state:'visible',timeout:20000});
    assert((await lex.textContent()).includes('맞춘 조각 1개 · 최고 1개'));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.lexicon.hobby.match.best.v1'))),1);
    await activate(lex.getByRole('button',{name:'취향 지도로',exact:true}));
    assert((await lex.textContent()).includes('조각 맞추기 최고 1개'));
   }finally{await page.evaluate(()=>{PRPG.createHobbyMatchGame=PRPG.__smokeHobbyMatchFactory;delete PRPG.__smokeHobbyMatchFactory;});}
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: hobby fair real discovery, NPC dialogue, quiz, matching UI and earned record passed');
   await openMission('취미분과 취재 ✓');await playStar();await playStoryboard();
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   // Orientation tour: reuse the real discoveries earned in the earlier missions.
   await openMission('새내기 미션투어 취재 의뢰');
   assert((await lex.textContent()).includes('새준위, 78계단, 박태준학술정보관 3/3'));
   assert((await lex.textContent()).includes('계단 마스터 선배 또는 도서관 탐험가와 대화 0/1'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   const guide=await page.evaluate(()=>{
    const w=__g.world;
    for(const id of ['reader','senior']){
     const c=PRPG.CAMPUS_CAST.find(c=>c[0]===id);
     const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);
     if(npc){w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);return {id,name:c[1]};}
    }
    throw Error('Neither fictional orientation NPC spawned on generated map');
   });
   const guideTalk=page.locator('#side').getByRole('button',{name:guide.name+'와 대화',exact:true});
   await guideTalk.waitFor({state:'visible'});await activate(guideTalk);
   assert(await page.evaluate(id=>JSON.parse(localStorage.getItem('postech.npc.talk.v1')||'[]').includes(id),guide.id));
   await openMission('새내기 미션투어 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('미션투어 취재 완료 · 새내기 길잡이 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: orientation tour real NPC dialogue and existing discovery badge passed');
   // RC community: use the mapped public gameplay POI and real rumor button.
   await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='rc');if(!q)throw Error('RC POI missing');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
   await openMission('RC 공동생활 취재 의뢰');
   assert((await lex.textContent()).includes('RC(생활관 21동), 소셜키친 2/2'));
   await activate(lex.getByRole('button',{name:'RC 세탁 이야기 듣기',exact:true}));
   assert.equal(await lex.evaluate(d=>d.open),true,'RC rumor unexpectedly closed the lexicon');
   assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.memes.v1')||'[]').includes('rc-laundry')));
   assert((await lex.textContent()).includes('RC 세탁 실험 · 룸메이트:'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await openMission('RC 공동생활 취재 의뢰 ✓');
   assert((await lex.textContent()).includes('RC 공동생활 취재 완료 · 공동생활 취재 배지'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   // Read the RC rumor in the actual collection notebook, then collect another
   // using the real location-based callback without leaving the dialog.
   await openMission('캠퍼스 소문 수첩');
   assert((await lex.textContent()).includes('RC 세탁 실험'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='stairs');if(!q)throw Error('stairs POI missing');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
   await openMission('캠퍼스 소문 수첩');
   await activate(lex.getByRole('button',{name:'근처 소문 듣기',exact:true}));
   assert.equal(await lex.evaluate(d=>d.open),true);
   assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.memes.v1')||'[]').some(id=>['m1','m2','storm-wind'].includes(id))));
   assert((await lex.textContent()).includes('(창작 대사)'));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: rumor dex reads actual RC collection and hears a nearby rumor');
   // The friend dex must read genuine earlier NPC interactions, not grant or rewrite them.
   const oldTalks=await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1'));
   const friendButton=async()=>{await activate(lexButton);await lex.waitFor({state:'visible'});await activate(lex.getByRole('button',{name:/^캠퍼스 친구 수첩(?: ✓)?$/}));};
   await friendButton();
   assert((await lex.textContent()).includes(guide.name),'friend dex lost the actual orientation contact');
   assert((await lex.textContent()).includes('동아리 홍보왕'),'friend dex lost the actual club contact');
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1')),oldTalks,'friend dex must not rewrite dialogue save');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   // The earlier supporter story already earned a third contact (with club and
   // orientation). Revisit the supporter rather than prematurely earning a fourth
   // and skipping the fair's 4/5-to-5/5 transition. Never seed dialogue storage.
   assert.equal(new Set(JSON.parse(oldTalks)).size,3,'expected three genuine contacts before the fair');
   assert(JSON.parse(oldTalks).includes('runner'),'supporter contact missing');
   const third=await page.evaluate(()=>{
    const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='runner');
    const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);
    if(!npc)throw Error('Previously met supporter NPC missing');
    w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);return {id:c[0],name:c[1]};
   });
   // Use the friend-book action itself, not the original sidebar action.
   await friendButton();
   const contact=lex.getByRole('button',{name:'근처 친구와 대화',exact:true});
   await activate(contact);
   assert.equal(await lex.evaluate(d=>d.open),true,'direct conversation closed the friend book');
   const firstReply=await lex.getByRole('status').textContent();
   assert(firstReply.includes(third.name+' : '),'friend book did not display actual NPC dialogue');
   const threeTalks=await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1'));
   assert(JSON.parse(threeTalks).includes(third.id),'genuine supporter dialogue missing');
   assert.equal(threeTalks,oldTalks,'revisiting supporter must not add a fourth contact');
   // The same open card must retain the earned badge after the repeat contact.
   assert((await lex.textContent()).includes('✓ 캠퍼스 인연 배지'),'three genuine contacts did not unlock badge');
   assert((await lex.textContent()).includes('배지 진행: 서로 다른 친구 3/3 · 동아리 홍보왕 1/1'));
   assert((await lex.locator('ul').first().textContent()).includes(third.name),'third contact absent from met list');
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1')),threeTalks);
   // Repeat through the refreshed card; new dialogue must not add another contact.
   await activate(contact);
   const nextReply=await lex.getByRole('status').textContent();
   assert(nextReply.includes(third.name+' : '));assert.notEqual(nextReply,firstReply,'repeat did not advance the NPC dialogue');
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1')),threeTalks,'repeat dialogue duplicated a contact');
   // Move to a mapped location safely away from all fictional NPC meshes; no save seeding.
   await page.evaluate(()=>{
    const w=__g.world,colors=new Set(PRPG.CAMPUS_CAST.map(c=>c[3]));
    const npcs=w.scene.children.filter(o=>o.userData?.hips&&colors.has(o.userData.body?.material?.color?.getHex()));
    const p=w.D.poi.find(q=>npcs.every(n=>Math.hypot(n.position.x-q.c[0],n.position.z-q.c[1])>15));
    if(!p)throw Error('No distant mapped POI for friend contact guard');
    w.avatar.position.set(p.c[0],w.ground(...p.c)+1.1,p.c[1]);
   });
   await activate(contact);
   assert((await lex.getByRole('status').textContent()).includes('학생 NPC 가까이에서 도보로 대화하세요.'));
   assert.equal(await lex.evaluate(d=>d.open),true);
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1')),threeTalks,'distant conversation mutated contact save');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await friendButton();
   assert((await lex.textContent()).includes('✓ 캠퍼스 인연 배지'),'reopened friend book lost badge');
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.npc.talk.v1')),threeTalks);
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: friend dex direct dialogue, instant badge, repeat, distance guard and reopened save passed');
   // Club fair: call the existing registered discovery action at each mapped POI.
   // Positions are test-assisted; no visit/talk/score save is seeded.
   for(const id of ['student','jigok']){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing fair POI '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);PRPG.interact();if(!PRPG.getVisited().has(id))throw Error('Discovery action missed '+id);},id);
   }
   const fairSnapshot=()=>page.evaluate(()=>['postech.visits.v1','postech.npc.talk.v1','postech.club.recruit.best.v1'].map(k=>localStorage.getItem(k)));
   const beforeFair=await fairSnapshot();
   await openMission('동아리 박람회 순례');
   assert((await lex.textContent()).includes('진행 중 · 4/5 단계'),'fair should require a fourth contact');
   assert.deepEqual(await fairSnapshot(),beforeFair,'viewing fair mutated existing saves');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   const fourth=await page.evaluate(()=>{
    const w=__g.world,seen=new Set(JSON.parse(localStorage.getItem('postech.npc.talk.v1')||'[]'));
    for(const c of PRPG.CAMPUS_CAST){
     if(c[0]==='researcher'||seen.has(c[0]))continue;
     const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);
     if(npc){w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);return {id:c[0],name:c[1]};}
    }
    throw Error('No fourth unvisited fictional NPC spawned');
   });
   const fourthTalk=page.locator('#side').getByRole('button',{name:fourth.name+'와 대화',exact:true});
   await fourthTalk.waitFor({state:'visible'});await activate(fourthTalk);
   const afterFair=await fairSnapshot();
   assert(JSON.parse(afterFair[1]).includes(fourth.id),'fourth genuine dialogue missing');
   assert.equal(new Set(JSON.parse(afterFair[1])).size,new Set(JSON.parse(beforeFair[1])).size+1);
   await openMission('동아리 박람회 순례 ✓');
   assert((await lex.textContent()).includes('박람회 순례 완료 · 박람회 순례자 배지'));
   assert.equal(await lex.locator('ol li').count(),5);
   assert((await lex.locator('ol li').allTextContents()).every(t=>t.startsWith('✓ ')));
   assert.deepEqual(await fairSnapshot(),afterFair,'fair badge mutated existing saves');
   await activate(lex.getByRole('button',{name:'리크루팅 연습 열기',exact:true}));
   await recruit.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false,'fair modal still open');
   await activate(recruit.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await recruit.waitFor({state:'hidden'});
   assert.deepEqual(await fairSnapshot(),afterFair,'opening recruitment mutated existing saves');
   console.log('desktop: club fair real discovery action, four dialogues, persisted recruitment score, badge and modal handoff passed');

   // Run the research contact after the fair's three-to-four-friend transition.
   // Trend-line game: solve the actual displayed synthetic dataset, not a seeded score.
   const fitDialog=page.locator('#fit-practice');
   // Actual fictional NPC proximity and life-panel handoff.
    await page.evaluate(()=>{const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='researcher');if(!c)throw Error('Missing researcher cast');const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);if(!npc)throw Error('researcher NPC did not spawn');w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);});
    await openMission('실험 데이터 취재 의뢰');
    assert((await lex.textContent()).includes('생활 사전: 포항가속기연구소, 박태준학술정보관 2/2'));
    assert((await lex.textContent()).includes('추세선 긋기 최고 0/300점'));
    assert((await lex.textContent()).includes('가상 연구원과 대화 0/1'));
    await activate(lex.getByRole('button',{name:'근처 친구와 대화',exact:true}));
    assert((await lex.textContent()).includes('가상 연구원과 대화 1/1'));
    await activate(lex.getByRole('button',{name:'추세선 긋기 연습 열기',exact:true}));
    await fitDialog.waitFor({state:'visible'});assert.equal(await lex.evaluate(d=>d.open),false);
   const fitStart=fitDialog.getByRole('button',{name:'분석 시작',exact:true});
   await activate(fitStart);
   const fitRanges=fitDialog.locator('input[type=range]');
   assert.equal(await fitRanges.count(),2);
   const firstValue=Number(await fitRanges.first().inputValue());
   await fitRanges.first().press('ArrowRight');
   assert.equal(Number(await fitRanges.first().inputValue()),firstValue+1,'native range keyboard input blocked');
   let fitTotal=0;
   for(let i=0;i<4;i++){
    assert((await fitDialog.locator('section h3').textContent()).includes('데이터 '+(i+1)+'/4'));
    if(i===3)assert((await fitDialog.textContent()).includes('빼지 말고'));
    await activate(fitDialog.locator('summary'));
    const dataText=await fitDialog.locator('details p').textContent();
    const pts=[...dataText.matchAll(/\((\d+), (\d+)\)/g)].map(m=>[Number(m[1]),Number(m[2])]);
    assert(pts.length>=12);
    const mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    const xx=pts.reduce((s,p)=>s+(p[0]-mx)**2,0);
    const m=xx?pts.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/xx:0;
    const b=my-m*mx;
    const values=[b,b+m*300].map(v=>Math.max(0,Math.min(300,Math.round(v))));
    for(let j=0;j<2;j++)await fitRanges.nth(j).fill(String(values[j]));
    await activate(fitDialog.getByRole('button',{name:'추세선 채점',exact:true}));
    const feedback=await fitDialog.getByRole('status').textContent();
    const score=Number(feedback.match(/^(\d+)점/)?.[1]);
    assert(Number.isInteger(score)&&score>=0&&score<=100,feedback);
    fitTotal+=score;
    assert(await fitRanges.first().isDisabled());
    await activate(fitDialog.getByRole('button',{name:i===3?'최종 결과':'다음 데이터',exact:true}));
   }
   assert(fitTotal>0&&fitTotal<=400);
   assert((await fitDialog.textContent()).includes('분석 결과 '+fitTotal+'/400점'));
   const fitSaved=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.fit.best.v1')));
   assert.equal(fitSaved,fitTotal);
   await activate(fitDialog.getByRole('button',{name:'다시 도전',exact:true}));
   assert((await fitDialog.locator('section h3').textContent()).includes('데이터 1/4 · 누적 0점'));
   await activate(fitDialog.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));
   await fitDialog.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.research.fit.best.v1'))),fitSaved);
   await openMission(fitSaved>=300?'실험 데이터 취재 의뢰 ✓':'실험 데이터 취재 의뢰');
    assert((await lex.textContent()).includes('추세선 긋기 최고 '+fitSaved+'/300점'));
    assert.equal((await lex.textContent()).includes('실험 데이터 취재 완료 · 데이터 분석 배지'),fitSaved>=300);
    await activate(lex.getByRole('button',{name:'닫기',exact:true}));
    console.log('desktop: trend-line native range keyboard, four data rounds, score and replay persistence passed');
    // Institute tour reuses the actual discoveries, researcher conversation and
    // both scores obtained by the preceding browser play loops (no seeded saves).
    await openMission(fitSaved>=300?'융합 연구기관 탐방 ✓':'융합 연구기관 탐방');
    assert((await lex.textContent()).includes('나노융합기술원, 인공지능연구원 2/2'));
    assert((await lex.textContent()).includes('가상 연구원과 대화 1/1'));
    assert((await lex.textContent()).includes('추세선 긋기 최고 '+fitSaved+'/300점'));
    assert((await lex.textContent()).includes('GPU 줄서기 최고 '+gpuScore+'/40점'));
    assert.equal((await lex.textContent()).includes('융합 연구 탐방 완료 · 융합 연구 배지'),fitSaved>=300);
    const instituteWords=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.lexicon.v1')).w);
    assert(['institute-nint','institute-piai'].every(id=>instituteWords.includes(id)));
    await activate(lex.getByRole('button',{name:'닫기',exact:true}));
    console.log('desktop: institute tour earned discoveries, NPC and both actual scores reflected in badge');

   // Science War venue walk: generated map, registered discovery action and real quest UI.
   // Only avatar position is assisted; no save keys or reward state are seeded.
   const venueIDs=['sports','gym','library'];
   for(const id of venueIDs){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing Science War venue '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);PRPG.interact();if(!PRPG.getVisited().has(id))throw Error('Science War discovery missed '+id);},id);
   }
   const venueSave=await page.evaluate(()=>localStorage.getItem('postech.visits.v1'));
   assert(venueIDs.every(id=>JSON.parse(venueSave).includes(id)),'venue discoveries not persisted');
   await activate('#hx-quest');
   await activate(page.locator('#gm-body').getByRole('button',{name:'탐험 수첩',exact:true}));
   const venueBook=page.locator('#quest-book[open]');
   await venueBook.waitFor({state:'visible'});
   const venueRow=venueBook.locator('section').filter({has:page.getByRole('heading',{name:'✓ 포카전 응원길 (3/3)',exact:true})});
   await venueRow.waitFor({state:'visible'});
   assert((await venueRow.textContent()).includes('완료 보너스 30 XP'));
   assert.equal(await venueRow.locator('li').count(),3);
   assert((await venueRow.locator('li').allTextContents()).every(t=>t.startsWith('✓ ')));
   assert.equal(await venueRow.getByRole('link',{name:'2026 포카전 공식 일정'}).getAttribute('href'),'https://pokawar.postech.ac.kr/pokawar/index.do');
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.visits.v1')),venueSave,'quest viewing mutated visit save');
   await activate('#quest-book form button');
   const earnedXP=await page.evaluate(()=>{const visits=PRPG.getVisited();return visits.size*10+PRPG.worldQuestProgress(__g.world,visits).filter(q=>q.complete).reduce((n,q)=>n+q.reward,0);});
   await page.waitForFunction(x=>document.getElementById('status').textContent.includes('XP '+x+' ·'),earnedXP);
   await page.evaluate(()=>PRPG.interact());
   assert.equal(await page.evaluate(()=>localStorage.getItem('postech.visits.v1')),venueSave,'repeat discovery changed visit save');
   assert((await page.locator('#status').textContent()).includes('XP '+earnedXP+' ·'),'repeat discovery changed XP');
   console.log('desktop: Science War mapped venues, persisted visits, real quest book, XP and source link passed');

   // Pohang travel: real mapped discovery and actual senior conversation; no seeded saves.
   for(const id of ['student','admin']){
    await page.evaluate(id=>{const w=__g.world,q=w.D.poi.find(p=>p.id===id);if(!q)throw Error('Missing travel POI '+id);w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);PRPG.interact();if(!PRPG.getVisited().has(id))throw Error('Travel discovery missed '+id);},id);
   }
   const travelKeys=['postech.visits.v1','postech.npc.talk.v1','postech.lexicon.v1'];
   const travelSnapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),travelKeys);
   const seniorAlready=await page.evaluate(()=>JSON.parse(localStorage.getItem('postech.npc.talk.v1')||'[]').includes('senior'));
   await openMission(seniorAlready?'포항 귀향 길잡이 ✓':'포항 귀향 길잡이');
   assert((await lex.textContent()).includes('포항시청 간이승강장 3/3'));
   assert((await lex.textContent()).includes('캠퍼스 장소 발견 2/2'));
   assert((await lex.textContent()).includes('계단 마스터 선배와 대화 '+(seniorAlready?'1/1':'0/1')));
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   if(!seniorAlready){
    const senior=await page.evaluate(()=>{
     const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='senior');
     const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);
     if(!npc)throw Error('Travel senior NPC not spawned');
     w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);return c[1];
    });
    const talk=page.locator('#side').getByRole('button',{name:senior+'와 대화',exact:true});
    await talk.waitFor({state:'visible'});await activate(talk);
   }
   const travelBefore=await travelSnapshot();
   assert(JSON.parse(travelBefore[1]).includes('senior'));
   assert(['pohang-station','pohang-intercity','pohang-cityhall-stop'].every(id=>JSON.parse(travelBefore[2]).w.includes(id)));
   await openMission('포항 귀향 길잡이 ✓');
   assert((await lex.textContent()).includes('귀향 취재 완료 · 포항 길잡이 배지'));
   assert.equal(await lex.getByRole('link',{name:'학교 공식 오시는 길'}).getAttribute('href'),'https://www.postech.ac.kr/kor/university-introduction/direction.do');
   assert.deepEqual(await travelSnapshot(),travelBefore,'travel badge mutated existing saves');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: Pohang travel discovery, senior dialogue, badge and preserved records passed');

   // Postcard: mapped pond, actual walker dialogue, rumor and timed activity.
   // Only position is assisted; never seed or mutate reward/storage directly.
   const postcardTitle='지곡연못에서 보내는 엽서';
   const postcardKeys=['postech.lexicon.v1','postech.npc.talk.v1','postech.memes.v1','postech.activities.v1'];
   const postcardSnapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),postcardKeys);
   const hasRecord=(raw,id)=>JSON.parse(raw||'[]').includes(id);
   const postcardInitial=await postcardSnapshot();
   assert(!hasRecord(postcardInitial[2],'m5')&&!hasRecord(postcardInitial[3],'pond'),'postcard smoke requires an unearned rumor and activity');
   await openMission(postcardTitle);
   const walk=lex.getByRole('button',{name:'연못 산책 기록 남기기',exact:true});
   assert(await page.evaluate(()=>{const w=__g.world,p=w.D.poi.find(q=>q.id==='pond');return p&&Math.hypot(w.avatar.position.x-p.c[0],w.avatar.position.z-p.c[1])>=17;}),'far-away postcard fixture is within pond activity radius');
   await activate(walk);
   assert((await lex.getByRole('status').textContent()).includes('도보로 참여'));
   assert.equal((await postcardSnapshot())[3],postcardInitial[3],'remote activity wrote a save');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   if(!hasRecord(postcardInitial[1],'walker')){
    const walkerName=await page.evaluate(()=>{
     const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]==='walker');
     const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);
     if(!npc)throw Error('Postcard walker NPC not spawned');
     w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);return c[1];
    });
    const talk=page.locator('#side').getByRole('button',{name:walkerName+'와 대화',exact:true});
    await talk.waitFor({state:'visible'});await activate(talk);
   }
   await page.evaluate(()=>{const w=__g.world,q=w.D.poi.find(p=>p.id==='pond');if(!q)throw Error('Missing pond POI');w.avatar.position.set(q.c[0],w.ground(...q.c)+1.1,q.c[1]);});
   await openMission(postcardTitle);
   assert((await lex.textContent()).includes('지곡연못 생활 사전 1/1'));
   assert((await lex.textContent()).includes('지곡 산책 친구와 대화 1/1'));
   await activate(lex.getByRole('button',{name:'포항 바람 이야기 듣기',exact:true}));
   assert((await lex.textContent()).includes('포항 바람 소문 1/1'));
   assert(hasRecord((await postcardSnapshot())[2],'m5'),'actual rumor action was not persisted');
   // Dispatch the real button handler five times within the seven-second
   // game window. One browser task avoids CI render/transport latency.
   await walk.evaluate(button=>{for(let i=0;i<5;i++)button.click();});
   assert((await lex.textContent()).includes('✓ 엽서 완성 · 지곡 산책 친구 배지'));
   assert(await walk.isDisabled(),'completed activity button must be disabled');
   const postcardEarned=await postcardSnapshot();
   assert(JSON.parse(postcardEarned[0]).w.includes('pond'));
   assert(hasRecord(postcardEarned[1],'walker')&&hasRecord(postcardEarned[2],'m5')&&hasRecord(postcardEarned[3],'pond'));
   for(let i=1;i<4;i++)assert(JSON.parse(postcardInitial[i]||'[]').every(id=>hasRecord(postcardEarned[i],id)),'postcard removed earlier records');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   await openMission(postcardTitle+' ✓');
   assert((await lex.textContent()).includes('✓ 엽서 완성 · 지곡 산책 친구 배지'));
   assert.deepEqual(await postcardSnapshot(),postcardEarned,'reopening completed postcard mutated saves');
   await activate(lex.getByRole('button',{name:'닫기',exact:true}));
   console.log('desktop: postcard real NPC dialogue, remote rejection, rumor, timed DOM activity and preserved saved badge passed');
   // Relationship stories: reuse the six scores earned through actual earlier
   // minigame buttons. Only NPC position is assisted; never seed contact or score.
   {
    const keys=['postech.npc.talk.v1','postech.club.recruit.best.v1','postech.umbrella.best.v1','postech.research.reviewer.best.v1','postech.penalty.best.v1','postech.group.photo.best.v1','postech.sciencewar.best.v1'];
    const snapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
    const stories=[
     ['club','동아리 홍보왕','전단 뒤의 낙서','리크루팅 연습 열기','#club-recruit',90],
     ['reader','도서관 탐험가','우산 옆 책갈피','우산 찾기 연습 열기','#umbrella-practice',220],
     ['researcher','재현성 수호자','마지막 답장','리뷰어 답장 연습 열기','#reviewer-practice',10],
     ['runner','포카전 응원단원','경기 뒤의 박수','승부차기 연습 열기','#penalty-practice',5],
     ['walker','지곡 산책 친구','연못에 남긴 세 장','단체 사진 연습 열기','#group-photo',300],
     ['senior','계단 마스터 선배','계단 끝의 다섯 문제','과학퀴즈 연습 열기','#science-war',5]
    ];
    for(let i=0;i<stories.length;i++){
     const [id,npcName,title,action,selector,goal]=stories[i],before=await snapshot();
     const score=JSON.parse(before[i+1]);assert(Number.isInteger(score)&&score>=goal,'Missing earned story score '+id);
     const storyButton=lex.getByRole('button',{name:npcName+' 이야기 · 3/3',exact:true});
     await friendButton();
     if(!JSON.parse(before[0]||'[]').includes(id)){
      assert.equal(await storyButton.count(),0,'unmet friend story exposed by score alone');
      await page.evaluate(id=>{const w=__g.world,c=PRPG.CAMPUS_CAST.find(c=>c[0]===id);const npc=w.scene.children.find(o=>o.userData?.hips&&o.userData.body?.material?.color?.getHex()===c[3]);if(!npc)throw Error('Story NPC missing: '+id);w.avatar.position.set(npc.position.x,w.ground(npc.position.x,npc.position.z)+1.1,npc.position.z);},id);
      await activate(lex.getByRole('button',{name:'근처 친구와 대화',exact:true}));
      assert((await lex.getByRole('status').textContent()).includes(npcName+' : '));
     }
     const earned=await snapshot();
     assert(JSON.parse(earned[0]).includes(id));assert.deepEqual(earned.slice(1),before.slice(1));
     assert(JSON.parse(before[0]||'[]').every(contact=>JSON.parse(earned[0]).includes(contact)));
     await activate(storyButton);
     assert.equal(await lex.locator('h3').textContent(),title);
     const storyText=await lex.textContent();
     assert(storyText.includes('이야기 3/3 · 연습 '+score+'/'+goal+'점'));
     assert(storyText.includes('2. 창작 대화')&&storyText.includes('3. 창작 대화'));
     assert((await lex.getByRole('link',{name:'학교 공식 자료',exact:true}).getAttribute('href')).startsWith('https://www.postech.ac.kr/'));
     const wiki=new URL(await lex.getByRole('link',{name:'공개 위키 참고 (비공식)',exact:true}).getAttribute('href'));
     assert(wiki.protocol==='https:'&&['m.namu.moe','d.namu.moe'].includes(wiki.hostname));
     await activate(lex.getByRole('button',{name:'친구 수첩으로',exact:true}));
     await activate(storyButton);
     await activate(lex.getByRole('button',{name:action,exact:true}));
     const game=page.locator(selector);await game.waitFor({state:'visible'});
     assert.equal(await lex.evaluate(d=>d.open),false,'story modal did not hand off to original activity');
     await activate(game.getByRole('button',{name:'캠퍼스로 돌아가기',exact:true}));await game.waitFor({state:'hidden'});
     await friendButton();await activate(storyButton);
     assert((await lex.textContent()).includes('3. 창작 대화'));
     assert.deepEqual(await snapshot(),earned,'viewing or reopening story changed earned records');
     await activate(lex.getByRole('button',{name:'닫기',exact:true}));
    }
    console.log('desktop: six friend stories, genuine contacts and earned scores, original game handoffs and preserved records passed');
   }




   console.log('desktop: RC discovery, fictional rumor and community badge passed');
   console.log('desktop: newsroom actual quiz, persisted score and assignment passed');
  }
 }finally{await page.evaluate(pos=>__g.world.avatar.position.fromArray(pos),originalPosition);}
 await activate('#hx-life');assert(await page.locator('#side').isHidden(),'life panel should close after the letter check');
 for(let n=0;n<(name==='mobile'?3:1);n++){
    await activate('#hx-menu');await page.locator('#gm-menu').waitFor({state:'visible'});
    const hit=await page.locator('#gm-x').evaluate(el=>{const r=el.getBoundingClientRect();return {hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),touchAction:getComputedStyle(el).touchAction,minWidth:parseFloat(getComputedStyle(el).minWidth),minHeight:parseFloat(getComputedStyle(el).minHeight)};});
    assert(hit.hit,'menu close button obscured');
    if(name==='mobile')assert(hit.minWidth>=48&&hit.minHeight>=48,'donor phone menu close target must be at least 48px');
    assert.equal(hit.touchAction,'none','close button must own its touch gesture');
    if(name==='desktop'){await page.locator('#gm-x').focus();await page.keyboard.press('Enter');}
    else await activate('#gm-x');
    await page.locator('#gm-menu').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>__g.world.uiPaused),false,'menu close did not resume gameplay');
  }
  await activate('#hx-map');assert(await page.locator('#ui-map').isVisible());
  const mapSearch=page.locator('#ui-search');
  await mapSearch.fill('지곡');
  const mapResult=page.locator('#ui-results button').first();
  await mapResult.waitFor({state:'visible'});
  const selectedName=await mapResult.textContent();
  if(name==='mobile'){
   // Real map and search, simulated keyboard inset only (no OS keyboard).
   await page.locator('#ui-map .ui-sheet').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
   const samples=await page.evaluate(()=>{
    const v=window.visualViewport;
    const descriptors=['height','offsetTop'].map(k=>[k,Object.getOwnPropertyDescriptor(v,k)]);
    const sheet=document.querySelector('#ui-map>.ui-sheet'),input=document.getElementById('ui-search');
    const sample=()=>{
     const r=sheet.getBoundingClientRect(),b=document.querySelector('#ui-results button'),p=b.getBoundingClientRect();
     return {top:r.top,bottom:r.bottom,height:r.height,font:parseFloat(getComputedStyle(input).fontSize),
      resultHit:b.contains(document.elementFromPoint(p.x+p.width/2,p.y+p.height/2)),resultBottom:p.bottom};
    };
    const before=sample();
    try{
     Object.defineProperty(v,'height',{configurable:true,get:()=>innerHeight-140});
     Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>0});
     v.dispatchEvent(new Event('resize'));
     const inset=sample();
     return {before,inset,height:innerHeight};
    }finally{
     for(const [k,desc] of descriptors){if(desc)Object.defineProperty(v,k,desc);else delete v[k];}
     v.dispatchEvent(new Event('resize'));
    }
   });
   assert(samples.before.font>=16,'phone map search input should be 16px');
   assert(Math.abs(samples.before.bottom-samples.inset.bottom-140)<=3,'map sheet should lift above keyboard '+JSON.stringify(samples));
   assert(samples.inset.top>=0&&samples.inset.height>0&&samples.inset.bottom<=samples.height-140&&samples.inset.resultHit&&samples.inset.resultBottom<=samples.inset.bottom,'map search result must remain reachable '+JSON.stringify(samples));
   const restored=await page.locator('#ui-map>.ui-sheet').evaluate(el=>el.getBoundingClientRect().bottom);
   assert(Math.abs(restored-samples.before.bottom)<=3,'map sheet did not restore after keyboard');
   // Gwanak ui-phone.js: focus recovery runs after the keyboard settles.
   // Instrument only the real search input, retaining native scrollIntoView.
   const focusRecovery=await mapSearch.evaluate(async input=>{
    const original=input.scrollIntoView,own=Object.getOwnPropertyDescriptor(input,'scrollIntoView');
    const close=document.getElementById('ui-mapX');let calls=0;
    input.scrollIntoView=function(options){if(options?.block==='nearest')calls++;return original.call(this,options);};
    const wait=()=>new Promise(resolve=>setTimeout(resolve,550));
    try{
     close.focus();input.focus();await wait();
     const focused=calls,stillFocused=document.activeElement===input;
     close.focus();input.focus();close.focus();await wait();
     return {focused,stillFocused,afterBlur:calls};
    }finally{if(own)Object.defineProperty(input,'scrollIntoView',own);else delete input.scrollIntoView;}
   });
   assert(focusRecovery.stillFocused&&focusRecovery.focused>=1,'phone map search focus recovery missing '+JSON.stringify(focusRecovery));
   assert.equal(focusRecovery.afterBlur,focusRecovery.focused,'delayed map search recovery must not scroll after focus moves');
  }
  await activate(mapResult);
  assert.equal(await page.locator('#ui-pick h3').textContent(),selectedName,'map search must select a real mapped place');
  await activate('#ui-mapX');assert(await page.locator('#ui-map').isHidden(),'map close did not restore world');
 await activate('#hx-cat-together');await activate('#dk-chat');
 assert(await page.locator('#net-box').isVisible(),'explicit chat open failed');
 assert(await page.locator('#mp-chat-send').isDisabled(),'solo chat must not send');
 assert.equal(await page.locator('#mp-chat-form').count(),1,'chat sheet must use the original form');
 assert.equal(await page.locator('#mp-chat').getAttribute('enterkeyhint'),'send','native keyboard send hint');
 if(name==='mobile')await assertPortraitChat();
 else {
  // Explicit offline chat is the existing working lobby entry, not a fake
  // connected chat. Capture all five donor HUD regions together.
  const hudZones=await page.evaluate(()=>{
   const rect=id=>{const r=document.getElementById(id).getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height}};
   const hit=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return r.width>0&&r.height>0&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
   return {hud:rect('hud'),mini:rect('pn-mini'),goal:rect('qn-tracker'),chat:rect('net-box'),dock:rect('hx-bar'),width:innerWidth,height:innerHeight,chatJoin:hit('hx-chat-join'),chatFold:hit('hx-chat-fold'),dockHit:hit('hx-cat-together')};
  });
  const {hud,mini,goal,chat,dock,width,height}=hudZones;
  const inside=r=>r.w>0&&r.h>0&&r.left>=-1&&r.top>=-1&&r.right<=width+1&&r.bottom<=height+1;
  const separate=(a,b)=>a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1;
  assert([hud,mini,goal,chat,dock].every(inside),'five HUD zones must fit the viewport '+JSON.stringify(hudZones));
  assert(chat.left<width*.1&&chat.right<width/2&&chat.bottom>height/2,'desktop chat must be bottom-left '+JSON.stringify(hudZones));
  assert(chat.bottom<=dock.top+1&&separate(hud,chat)&&separate(mini,goal),'default HUD zones overlap '+JSON.stringify(hudZones));
  assert(hudZones.chatJoin&&hudZones.chatFold&&hudZones.dockHit,'visible chat or dock controls obstructed '+JSON.stringify(hudZones));
  await page.screenshot({path:'smoke-output/desktop-five-zone-hud.png'});
  console.log('desktop: five-zone HUD geometry and chat/dock hit targets passed');
 }

 await activate('#hx-chat-fold');assert(!(await page.locator('#mp-chat-form').isVisible()),'chat fold failed');
 if(name==='mobile'){
  const state=await page.evaluate(()=>{const b=document.getElementById('ph-chatbtn'),r=b.getBoundingClientRect();return {display:getComputedStyle(b).display,viewport:[innerWidth,innerHeight],coarse:matchMedia('(pointer:coarse)').matches,phone:matchMedia('(max-width:760px),(max-height:500px) and (pointer:coarse)').matches,bodyClass:document.body.className,siblingOpen:!!document.querySelector('#net-box.chat-requested:not(.chat-fold):not(.pn-closed) ~ #ph-chatbtn'),cardOpen:!document.getElementById('card').hidden,chatClass:document.getElementById('net-box').className,blockers:[...document.querySelectorAll('dialog[open],#gm-menu,#hx-help-ov,#hx-more-ov')].map(e=>e.id),hit:r.width>0&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});
  assert(state.display!=='none'&&state.hit,'folded chat shortcut must remain usable beside non-modal panels '+JSON.stringify(state));
 }
 await activate(name==='mobile'?'#ph-chatbtn':'#hx-chat-fold');assert(await page.locator('#mp-chat-form').isVisible(),'chat unfold failed');
 await activate('#hx-chat-join');assert(await page.locator('#multiplayer').evaluate(d=>d.open));
 if(name==='mobile'){
  // Gwanak lobby bottom sheet: emulate viewport inset, never enter or log credentials.
  const lobbySamples=await page.evaluate(()=>{
   const d=document.getElementById('multiplayer'),v=window.visualViewport;
   const descriptors=['height','offsetTop'].map(k=>[k,Object.getOwnPropertyDescriptor(v,k)]);
   const sample=()=>({bottom:d.getBoundingClientRect().bottom,width:d.getBoundingClientRect().width,height:innerHeight,viewportWidth:innerWidth,font:parseFloat(getComputedStyle(document.getElementById('mp-pin')).fontSize)});
   const before=sample();
   try{
    Object.defineProperty(v,'height',{configurable:true,get:()=>innerHeight-140});
    Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>0});
    v.dispatchEvent(new Event('resize'));
    const inset=sample();
    return {before,inset};
   }finally{
    for(const [k,desc] of descriptors){if(desc)Object.defineProperty(v,k,desc);else delete v[k];}
    v.dispatchEvent(new Event('resize'));
   }
  });
  assert(Math.abs(lobbySamples.before.bottom-lobbySamples.before.height)<=2,'phone lobby should align with bottom '+JSON.stringify(lobbySamples));
  assert(Math.abs(lobbySamples.inset.bottom-(lobbySamples.inset.height-140))<=2,'phone lobby should stay above keyboard '+JSON.stringify(lobbySamples));
  assert(Math.abs(lobbySamples.before.width-lobbySamples.before.viewportWidth)<=2&&lobbySamples.before.font>=16,'phone lobby width or input font '+JSON.stringify(lobbySamples));
  const restored=await page.locator('#multiplayer').evaluate(d=>Math.abs(d.getBoundingClientRect().bottom-innerHeight)<=2);
  assert(restored,'phone lobby did not restore after keyboard inset');
 }
 await activate('#multiplayer form[method=dialog] button');
 assert(!(await page.locator('#multiplayer').evaluate(d=>d.open)),'native multiplayer dialog failed to close');
 await page.screenshot({path:'smoke-output/'+name+'.png'});assert.deepEqual(errors,[]);
 if(name==='desktop'){
  await captureBuildingAudits(page);
  // Exercise a genuine document reload after the normal smoke and screenshots.
  // All contacts and scores came from the earlier real UI actions, never save seeding.
  const keys=['postech.npc.talk.v1','postech.club.recruit.best.v1','postech.umbrella.best.v1','postech.research.reviewer.best.v1','postech.penalty.best.v1','postech.group.photo.best.v1','postech.sciencewar.best.v1'];
  const snapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
  const earned=await snapshot();
  const hobbyKeys=['postech.lexicon.v1','postech.lexicon.hobby.best.v1','postech.npc.talk.v1','postech.lexicon.hobby.match.best.v1','postech.lexicon.hobby.star.best.v1','postech.lexicon.hobby.storyboard.best.v1'];
  const hobbySnapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),hobbyKeys);
  const hobbyEarned=await hobbySnapshot();
  assert.equal(JSON.parse(hobbyEarned[1]),3,'reload fixture lacks earned hobby quiz');
  assert(['hobby-bgm','hobby-mania','starlovers'].every(id=>JSON.parse(hobbyEarned[0]).w.includes(id)),'reload fixture lacks genuine hobby discoveries');
  const stories=[
   ['club','동아리 홍보왕','전단 뒤의 낙서',90],
   ['reader','도서관 탐험가','우산 옆 책갈피',220],
   ['researcher','재현성 수호자','마지막 답장',10],
   ['runner','포카전 응원단원','경기 뒤의 박수',5],
   ['walker','지곡 산책 친구','연못에 남긴 세 장',300],
   ['senior','계단 마스터 선배','계단 끝의 다섯 문제',5]
  ];
  const contacts=JSON.parse(earned[0]||'[]');
  for(let i=0;i<stories.length;i++){
   assert(contacts.includes(stories[i][0]),'reload fixture lacks genuine contact');
   assert(Number.isInteger(JSON.parse(earned[i+1]))&&JSON.parse(earned[i+1])>=stories[i][3],'reload fixture lacks genuine score');
  }
  const hoopEarned=await page.evaluate(()=>localStorage.getItem('postech.hoop.best.v1'));
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
  await page.locator('#gm-title').waitFor({state:'visible'});
  await activate('#gm-title [data-a="play"]');
  await page.waitForFunction(()=>!document.getElementById('gm-title')&&!__g.world.uiPaused);
  assert.deepEqual(await snapshot(),earned,'document reload changed the earned story records');
  assert.notEqual(hoopEarned,null,'hoop fixture lacks completed round');
  assert.equal(await page.evaluate(()=>localStorage.getItem('postech.hoop.best.v1')),hoopEarned,'document reload changed hoop best');
  const entry=page.locator('#side').getByRole('button',{name:'포스텍 생활 사전',exact:true});
  if(!await entry.isVisible())await activate('#hx-life');
  await activate(entry);await lex.waitFor({state:'visible'});
  await activate(lex.getByRole('button',{name:'캠퍼스 친구 수첩 ✓',exact:true}));
  assert((await lex.textContent()).includes('✓ 캠퍼스 인연 배지'),'friend badge lost after document reload');
  for(let i=0;i<stories.length;i++){
   const [,npc,title,goal]=stories[i],score=JSON.parse(earned[i+1]);
   await activate(lex.getByRole('button',{name:npc+' 이야기 · 3/3',exact:true}));
   assert.equal(await lex.locator('h3').textContent(),title);
   const body=await lex.textContent();
   assert(body.includes('이야기 3/3 · 연습 '+score+'/'+goal+'점')&&body.includes('3. 창작 대화'),'story completion lost after reload');
   await activate(lex.getByRole('button',{name:'친구 수첩으로',exact:true}));
  }
  await activate(lex.getByRole('button',{name:'닫기',exact:true}));
  assert.deepEqual(await snapshot(),earned,'restored story UI changed earned records');
  assert.deepEqual(errors,[]);
  console.log('desktop: full document reload restored six earned friend stories and friendship badge without modifying saves');
  assert.deepEqual(await hobbySnapshot(),hobbyEarned,'document reload changed earned hobby records');
  await activate(entry);await lex.waitFor({state:'visible'});
  await activate(lex.getByRole('button',{name:'취미분과 취재 ✓',exact:true}));
  assert((await lex.textContent()).includes('✓ 취미분과 취재 완료 · 취향 지도 배지'),'hobby badge lost after document reload');
  assert((await lex.textContent()).includes('취향 퀴즈 최고 3/3'),'hobby score lost after document reload');
  assert((await lex.textContent()).includes('조각 맞추기 최고 1개'),'hobby matching score lost after document reload');
  assert((await lex.textContent()).includes('별사랑 관측 카드 최고 '+JSON.parse(hobbyEarned[4])+'/400점'),'observation score lost after document reload');
  assert.equal(JSON.parse(hobbyEarned[5]),12,'reload fixture lacks completed storyboard');
  assert((await lex.textContent()).includes('MANIA 콘티 편집 최고 12/12컷 · 콘티 완성 도장'),'storyboard score lost after document reload');
  await activate(lex.getByRole('button',{name:'닫기',exact:true}));
  assert.deepEqual(await hobbySnapshot(),hobbyEarned,'restored hobby UI changed earned records');
  assert.deepEqual(errors,[]);
  console.log('desktop: full document reload restored earned hobby badge, facts and score without modifying saves');
 }
 console.log(name+' project-subpath assets, real title, layout, real input and dialogs passed');
 }catch(e){
   const diagnostic=await page.evaluate(()=>{const w=window.__g?.world,p=w?.avatar?.position;return {frame:w?.renderer?.info?.render?.frame,position:p?{x:p.x,z:p.z}:null,yaw:w?.view?.yaw,paused:w?.uiPaused,keys:[...(window.PRPG?.keys||[])],activeElement:document.activeElement?.id||document.activeElement?.tagName,openDialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),bodyClass:document.body.className,visibleTitle:!!document.getElementById('gm-title')}}).catch(()=>null);
   console.error(name+' smoke diagnostics',JSON.stringify({diagnostic,errors}));
   await page.screenshot({path:'smoke-output/'+name+'-failure.png',timeout:10000}).catch(()=>{});
   throw e;
 }finally{await page.close();}
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
