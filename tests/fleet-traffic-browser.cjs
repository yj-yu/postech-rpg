// Exercise cloned PCX traffic records on the real generated OSM/DEM browser map.
// No live vehicles, camera, map, inputs or saves are mutated.
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function auditTrafficTransitions(page,name){
 const result=await page.evaluate(()=>{
  const P=PRPG,w=__g.world,spec=FleetSpecs.pcx;
  const radius=Math.hypot(spec.length/2,spec.width/2)+.1,entries=w.trafficRoads;
  const check=(ok,msg)=>{if(!ok)throw Error('OSM PCX transition: '+msg);};
  check(w.D.prototype===false&&Array.isArray(entries)&&entries.length>0,'missing real route entries');
  const reports=[];
  for(const entry of entries){
   const curve=P.trafficRoute(entry.road.p),dir=entry.dir,lane=entry.lane===0?0:3.4;
   if(!curve||lane+spec.width/2+.2>entry.width/2)continue;
   const s=dir===1?curve.len:0,p=curve.at(s),fx=p.dx*dir,fz=p.dz*dir;
   const make=()=>({id:'pcx',road:entry.road,curve,x:p.x-fz*lane,z:p.z+fx*lane,yaw:Math.atan2(fx,fz),t:{s,dir,lane,v:7}});
   const q=make(),origin=[q.x,q.z,q.yaw];
   if(!P.trafficContinue(q,entries,spec,radius,w.solids,w.bounds)||!q.cruiseTarget)continue;
   const target={...q.cruiseTarget};
   check(q.road!==entry.road&&q.x===origin[0]&&q.z===origin[1]&&q.yaw===origin[2],'continuation moved body');
   const initialS=q.t.s,dist=Math.hypot(target.x-q.x,target.z-q.z);
   check(dist>radius+.2,'invalid transition distance');
   // Inject only a local synthetic obstacle into the cloned collision array.
   // Place it at the target so it cannot overlap the starting envelope.
   const obstacle={circle:true,x:target.x,z:target.z,radius:.1};
   const solids=w.solids.concat(obstacle);
   let blocked=false,steps=0,travel=0;
   const step=obstacles=>{
    const x=q.x,z=q.z,yaw=q.yaw,arc=q.t.s;
    const res=P.trafficCruiseStep(q,q.curve,.1,radius,obstacles,w.bounds);
    const moved=Math.hypot(q.x-x,q.z-z);
    check(moved<=.7+1e-7&&Math.abs(res.distance-moved)<1e-7,'unbounded movement');
    check(P.canStand(q.x,q.z,radius,obstacles,w.bounds),'collision envelope penetrated');
    if(res.state==='blocked')check(moved===0&&q.yaw===yaw&&q.t.s===arc,'blocked step changed state');
    else check(res.state==='driving'||res.state==='endpoint','unexpected step '+res.state);
    if(q.cruiseTarget)check(q.t.s===initialS,'arc committed before arrival');
    steps++;travel+=moved;return res.state;
   };
   for(let i=0;i<40;i++){
    if(step(solids)==='blocked'){blocked=true;break;}
   }
   check(blocked&&q.cruiseTarget,'failed to stop before obstacle');
   for(let i=0;i<40&&q.cruiseTarget;i++)check(step(w.solids)!=='blocked','failed to resume on clear path');
   check(!q.cruiseTarget&&Math.hypot(q.x-target.x,q.z-target.z)<1e-7&&q.t.s===target.s,'transition did not finish');
   check(Math.abs(travel-dist)<1e-6,'transition distance mismatch');
   reports.push({from:entry.sourceRoad?.osm??entry.road.osm??null,to:q.road.osm??null,dir,steps,travel,blocked});
  }
  // A changed OSM snapshot may change the count, but never silently pass a
  // map on which the transition regression was not exercised at all.
  check(reports.length>0,'no eligible transitions exercised');
  return {directions:entries.length,transitions:reports};
 });
 assert(result.transitions.length>0);
 fs.writeFileSync('smoke-output/traffic-transition-'+name+'.json',JSON.stringify(result,null,2)+'\n');
 console.log('Actual OSM cloned PCX transition audit '+name+' '+JSON.stringify(result));
 // Observe the real update loop without teleporting, advancing or rerouting NPCs.
 // Zero natural transitions is a measured result, not a passing crossing claim.
 const natural=await page.evaluate(observeNaturalTraffic);
 fs.writeFileSync('smoke-output/traffic-natural-'+name+'.json',JSON.stringify(natural,null,2)+'\n');
 console.log('Actual OSM natural traffic audit '+name+' '+JSON.stringify(natural));
 // One bounded 60s fixed-step route audit, independent of CI rendering speed.
 if(name==='desktop'){
  const boundary=await page.evaluate(auditBoundaryReplacement);
  fs.writeFileSync('smoke-output/traffic-boundary-fixture-desktop.json',JSON.stringify(boundary,null,2)+'\n');
  console.log('Actual OSM forced boundary fixture '+JSON.stringify(boundary));
  const fixed=await page.evaluate(observeFixedStepTraffic);
  fs.writeFileSync('smoke-output/traffic-fixed-step-desktop.json',JSON.stringify(fixed,null,2)+'\n');
  console.log('Actual OSM fixed-step traffic audit '+JSON.stringify(fixed));
  const extended=await page.evaluate(observeFixedStepTraffic,180);
  fs.writeFileSync('smoke-output/traffic-extended-desktop.json',JSON.stringify(extended,null,2)+'\n');
  console.log('Actual OSM extended traffic audit '+JSON.stringify(extended));
  const terrain=await page.evaluate(observeFixedStepTraffic,{seconds:60,terrain:true});
  fs.writeFileSync('smoke-output/traffic-terrain-desktop.json',JSON.stringify(terrain,null,2)+'\n');
  console.log('Actual OSM terrain traffic audit '+JSON.stringify(terrain));
  // Compare the same 180s horizon with the donor's slope/pose calculation.
  // Keep the flat and 60s baselines; stalls are observations, not pass claims.
  const terrainExtended=await page.evaluate(observeFixedStepTraffic,{seconds:180,terrain:true});
  assert.equal(terrainExtended.steps,extended.steps);
  assert.deepEqual(terrainExtended.cars.map(c=>[c.id,c.initialRoad]),extended.cars.map(c=>[c.id,c.initialRoad]));
  fs.writeFileSync('smoke-output/traffic-terrain-extended-desktop.json',JSON.stringify(terrainExtended,null,2)+'\n');
  console.log('Actual OSM terrain extended traffic audit '+JSON.stringify(terrainExtended));
  // Same initial conditions, but pass a detached snapshot of the actual rendered camera.
  // A zero replacement count is a measured outcome, not proof the branch executed.
  const cameraExtended=await page.evaluate(observeFixedStepTraffic,{seconds:180,terrain:true,camera:true});
  assert.equal(cameraExtended.steps,terrainExtended.steps);
  assert.deepEqual(cameraExtended.cars.map(c=>[c.id,c.initialRoad]),terrainExtended.cars.map(c=>[c.id,c.initialRoad]));
  fs.writeFileSync('smoke-output/traffic-camera-extended-desktop.json',JSON.stringify(cameraExtended,null,2)+'\n');
  console.log('Actual OSM camera extended traffic audit '+JSON.stringify(cameraExtended));
  // Reverse only the detached view after the historical queue has formed.
  // The production fleet must decide whether to recycle; no forced road/pose.
  const turned=await page.evaluate(observeFixedStepTraffic,{seconds:180,terrain:true,camera:true,turnAt:120});
  assert.equal(turned.steps,cameraExtended.steps);
  assert.deepEqual(turned.cars.map(c=>[c.id,c.initialRoad]),cameraExtended.cars.map(c=>[c.id,c.initialRoad]));
  assert.equal(turned.cameraTurn?.atSeconds,120);
  fs.writeFileSync('smoke-output/traffic-camera-turn-desktop.json',JSON.stringify({turned,
   baseline:cameraExtended.cars.map(c=>({id:c.id,maxConsecutiveStallSteps:c.maxConsecutiveStallSteps,distance:c.distance,replacements:c.replacements}))},null,2)+'\n');
  console.log('Actual OSM camera turn traffic audit '+JSON.stringify(turned));

 }
};

function auditBoundaryReplacement(){
 const P=PRPG,w=__g.world,id="modely",spec=FleetSpecs[id],radius=Math.hypot(spec.length/2,spec.width/2)+.1;
 const check=(ok,msg)=>{if(!ok)throw Error("OSM boundary fixture: "+msg);};
 check(!w.D.prototype&&w.camera&&w.trafficVehicles.length,"missing actual map/camera/fleet");
 const live=()=>JSON.stringify(w.trafficVehicles.map(c=>[c.id,c.traffic.x,c.traffic.z,c.traffic.t.s]));
 const before=live(),parked=w.vehicles.map(c=>({heading:c.heading,radius:c.radius,visual:{spec:c.visual.spec},g:{position:{x:c.g.position.x,z:c.g.position.z}}}));
 const baseSolids=w.solids.concat(P.vehicleObstacles(parked)),entries=w.trafficRoads;
 const [xmin,zmin,xmax,zmax]=w.bounds;
 let fixture=null;
 // This is a forced endpoint on the actual map, not a natural live drive.
 // Clone the game's projection; search a bounded set of valid observer positions.
 for(const e of entries){
  if(String(e.sourceRoad?.osm??e.road.osm)!=="1008019442"||e.dir!==1||!e.sourceRoad)continue;
  const curve=P.trafficRoute(e.road.p),s=curve.len,p=curve.at(s),lane=e.lane===0?0:2.2;
  const q={id,road:e.road,curve,radius,x:p.x-p.dz*lane,z:p.z+p.dx*lane,yaw:Math.atan2(p.dx,p.dz),t:{s,dir:1,lane,v:10}};
  if(!P.canStand(q.x,q.z,radius,baseSolids,w.bounds)||P.trafficContinue({...q,t:{...q.t}},entries,spec,radius,baseSolids,w.bounds))continue;
  for(const fx of [.12,.3,.5,.7,.88]){
   for(const fz of [.12,.3,.5,.7,.88]){
    const player={x:xmin+(xmax-xmin)*fx,z:zmin+(zmax-zmin)*fz};
    const norm=Math.hypot(player.x-q.x,player.z-q.z);
    if(norm<120||!P.canStand(player.x,player.z,.65,baseSolids,w.bounds))continue;
    const dx=(player.x-q.x)/norm,dz=(player.z-q.z)/norm;
    const camera=w.camera.clone();
    camera.position.set(player.x-8*dx,w.camera.position.y,player.z-8*dz);
    camera.lookAt(player.x+10*dx,camera.position.y-2,player.z+10*dz);
    camera.updateMatrixWorld(true);
    const v=camera.getWorldDirection(new THREE.Vector3());
    const view={x:camera.position.x,z:camera.position.z,dx:v.x,dz:v.z};
    const solids=baseSolids.concat({circle:true,x:player.x,z:player.z,radius:.65});
    const seed=P.trafficBoundaryReplacement(q,entries,FleetSpecs,solids,w.bounds,player,view);
    if(!seed)continue;
    fixture={q,player,camera,view,solids,seed};break;
   }
   if(fixture)break;
  }
  if(fixture)break;
 }
 check(fixture,"no eligible hidden exit/seed found for real road 1008019442");
 const {q,player,camera,view,solids,seed}=fixture;
 check(!P.trafficBoundaryReplacement(q,entries,FleetSpecs,solids,w.bounds,player,{...view,dx:-view.dx,dz:-view.dz}),"visible-facing exit was recycled");
 check(!P.trafficBoundaryReplacement(q,entries,FleetSpecs,solids,w.bounds,{x:q.x,z:q.z},view),"near-player exit was recycled");
 const isolated={D:w.D,trafficRoads:entries,solids:w.solids,bounds:w.bounds,avatar:{position:player},activeVehicle:false,camera,scene:{add(){}}};
 const fleet=P.initTrafficFleet(isolated,parked,FleetModels,VehPose);
 const g=FleetModels.create(id,undefined,true),c={id,g,radius,heading:Math.PI-q.yaw,speed:0,visual:{spec},traffic:q};
 VehPose.pose(g,q.x,q.z,q.yaw,{...VehPose.CAR,wb:spec.length*.6,tr:spec.width*.85,y0:.2,rk:1});
 fleet.cars.splice(0,fleet.cars.length,c);
 const fromY=g.position.y;
 const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const hidden=(x,y,z)=>!frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(x,y,z),radius+2));
 check(hidden(q.x,fromY,q.z),"departure inside cloned frustum");
 fleet.step(.05);
 const next=c.traffic;
 check(next!==q&&next.id===id&&next.t.v===q.t.v,"production loop did not recycle with preserved identity and speed");
 check(Math.hypot(next.x-seed.x,next.z-seed.z)<1e-7,"loop destination differs from candidate");
 check(c.speed===0&&next.vx===0&&next.vz===0,"recycle injected motion");
 check(hidden(next.x,g.position.y,next.z)&&P.canStand(next.x,next.z,radius,solids,w.bounds),"destination visible or occupied");
 const destination=[next.x,next.z];let travel=0;
 for(let i=0;i<20;i++){
  const x=c.traffic.x,z=c.traffic.z;
  if(g.userData.vp)g.userData.vp.t=performance.now()-50;
  fleet.step(.05);
  const d=Math.hypot(c.traffic.x-x,c.traffic.z-z);
  check(c.traffic===next&&d<=next.t.v*.05*1.12+1e-7,"unexpected replacement or step budget");
  check(P.canStand(c.traffic.x,c.traffic.z,radius,solids,w.bounds),"post-recycle collision");
  travel+=d;
 }
 check(travel>0,"no driving after recycle");
 check(live()===before,"live NPC state changed");
 return {from:q.road.osm,to:next.road.osm,departure:[q.x,q.z],destination,player,view,travel,forced:true};
}

// Serialized by Playwright; browser globals are intentionally resolved in the page.
function observeNaturalTraffic(){
 const P=PRPG,w=__g.world,cars=w.trafficVehicles.slice(),start=performance.now();
 if(w.uiPaused||document.querySelector('dialog[open]')||!cars.length)throw Error('natural traffic audit requires active play and live NPCs');
 const originalCruise=P.trafficCruiseStep,originalContinue=P.trafficContinue;
 const remaining=q=>Math.max(0,q.t.dir===1?q.curve.len-q.t.s:q.t.s);
 const routeId=q=>q.road?.osm??null;
 const rows=cars.map((c,index)=>{
  const q=c.traffic,s=q.t.dir===1?q.curve.len:0,p=q.curve.at(s);
  const fx=p.dx*q.t.dir,fz=p.dz*q.t.dir;
  // Static endpoint probe uses a separate record, not the live position.
  const clone={id:q.id,road:q.road,curve:q.curve,x:p.x-fz*q.t.lane,z:p.z+fx*q.t.lane,
   yaw:Math.atan2(fx,fz),t:{...q.t,s}};
  const reasons={},eligible=originalContinue(clone,w.trafficRoads,c.visual.spec,c.radius,w.solids,w.bounds,reasons);
  return {index,id:c.id,initialRoad:routeId(q),initialRemaining:remaining(q),
   staticEndpoint:{eligible,to:eligible?routeId(clone):null,reasons},
   simulatedSeconds:0,steps:0,distance:0,states:{},endpointAttempts:0,endpointReasons:{},
   roadChanges:0,completedTransitions:0,seamlessChanges:0,unconfirmedTransitions:0};
 });
 // Recycling replaces the route record, not the rendered vehicle. Track by car.
 const tracked=new Map(cars.map((c,i)=>[c,{row:rows[i],pending:null,record:c.traffic}]));
 function syncRecords(){
  for(const [c,e] of tracked){
   if(e.record===c.traffic)continue;
   e.row.replacements=(e.row.replacements||0)+1;
   if(e.pending)e.row.unconfirmedTransitions++;
   e.pending=null;e.record=c.traffic;
  }
 }
 function entryFor(q){syncRecords();return tracked.get(cars.find(c=>c.traffic===q));}
 let failure=null,lastFrame=w.renderer.info.render.frame,frames=0,raf=0,timer=0,done=false;
 // Wrap only for this browser test. Forward every original argument and return
 // value; never advance the simulation or modify an NPC's state ourselves.
 function cruise(q,curve,dt,radius,solids,bounds,options){
  const entry=entryFor(q),x=q.x,z=q.z;
  const result=originalCruise.apply(this,arguments);
  if(entry){
   const {row,pending}=entry,moved=Math.hypot(q.x-x,q.z-z);
   row.steps++;row.simulatedSeconds+=Math.min(dt,.1);row.distance+=moved;
   row.states[result.state]=(row.states[result.state]||0)+1;
   const budget=q.t.v*Math.min(dt,.1)*(options?.nearPlayer?.70:1)*(options?.slope??1);
   if(!Number.isFinite(moved)||!Number.isFinite(budget)||moved>budget+1e-7||
      Math.abs(result.distance-moved)>1e-7)failure=Error('live traffic step displacement exceeded actual cruise budget');
   if(pending&&q.cruiseTarget!==pending){
    if(q.t.s===pending.s&&Math.hypot(q.x-pending.x,q.z-pending.z)<1e-7)row.completedTransitions++;
    else row.unconfirmedTransitions++;
    entry.pending=null;
   }
  }
  return result;
 }
 function continueRoute(q,entries,spec,radius,solids,bounds,audit){
  const entry=entryFor(q);
  if(!entry)return originalContinue.apply(this,arguments);
  const {row}=entry,road=q.road,x=q.x,z=q.z,yaw=q.yaw,reasons=audit??{};
  const accepted=originalContinue.call(this,q,entries,spec,radius,solids,bounds,reasons);
  row.endpointAttempts++;
  for(const [key,count] of Object.entries(reasons))row.endpointReasons[key]=(row.endpointReasons[key]||0)+count;
  if(q.x!==x||q.z!==z||q.yaw!==yaw)failure=Error('live NPC continuation moved body');
  if(accepted){
   if(q.road===road)failure=Error('live NPC accepted continuation without road change');
   row.roadChanges++;
   if(entry.pending)row.unconfirmedTransitions++;
   entry.pending=q.cruiseTarget??null;
   if(!entry.pending)row.seamlessChanges++;
  }
  return accepted;
 }
 return new Promise((resolve,reject)=>{
  function finish(error){
   if(done)return;done=true;
   cancelAnimationFrame(raf);clearTimeout(timer);
   P.trafficCruiseStep=originalCruise;P.trafficContinue=originalContinue;
   if(error||failure){reject(error||failure);return;}
   if(frames<2||rows.some(row=>!row.steps)){reject(Error('natural traffic audit observed insufficient live cruise steps'));return;}
   syncRecords();
   resolve({frames,elapsedMs:Math.round(performance.now()-start),targetSimulatedSeconds:4,
    reachedTarget:rows.every(row=>row.simulatedSeconds>=4),
    cars:rows.map((row,i)=>({...row,finalRoad:routeId(cars[i].traffic),
     finalRemaining:remaining(cars[i].traffic),transitionPending:!!tracked.get(cars[i]).pending}))});
  }
  function sample(){
   try{
    if(failure)throw failure;
    if(w.uiPaused||document.querySelector('dialog[open]')||w.trafficVehicles.length!==cars.length||cars.some((c,i)=>w.trafficVehicles[i]!==c))throw Error('live traffic audit interrupted');
    const frame=w.renderer.info.render.frame;
    frames+=Math.max(0,frame-lastFrame);lastFrame=frame;
    if(rows.every(row=>row.simulatedSeconds>=4)||performance.now()-start>=12000)finish();
    else raf=requestAnimationFrame(sample);
   }catch(error){finish(error);}
  }
  P.trafficCruiseStep=cruise;P.trafficContinue=continueRoute;
  timer=setTimeout(()=>finish(),12500);
  raf=requestAnimationFrame(sample);
 });
}

// Serialized into Chromium; uses the production fleet update loop off-scene.
function observeFixedStepTraffic(config=60){
 const seconds=typeof config==='number'?config:config.seconds,terrain=config?.terrain===true;
 const P=PRPG,w=__g.world,dt=.05,steps=Math.round(seconds/dt);
 const check=(ok,msg)=>{if(!ok)throw Error('OSM fixed-step fleet: '+msg);};
 check(w.D.prototype===false&&w.trafficRoads.length&&w.trafficVehicles.length,'requires real live fleet');
 // Snapshot current map, parked positions and pedestrian. Re-seed with the
 // actual production constructor; never re-route or advance a live NPC.
 const live=()=>JSON.stringify(w.trafficVehicles.map(c=>[c.id,c.traffic.road?.osm,c.traffic.x,c.traffic.z,c.traffic.yaw,c.traffic.t.s]));
 const before=live();
 const camera=config?.camera===true?w.camera.clone():null;
 if(camera)camera.updateMatrixWorld(true);
 const frustum=camera?new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)):null;
 const cameraDirection=camera?camera.getWorldDirection(new THREE.Vector3()):null;
 const hidden=(x,y,z,r)=>!frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(x,y,z),r+2));
 const parked=w.vehicles.map(c=>({heading:c.heading,radius:c.radius,visual:{spec:c.visual.spec},
  g:{position:{x:c.g.position.x,z:c.g.position.z}}}));
 const isolated={D:w.D,trafficRoads:w.trafficRoads,solids:w.solids,bounds:w.bounds,
  avatar:{position:{x:w.avatar.position.x,z:w.avatar.position.z}},activeVehicle:!!w.activeVehicle,
  scene:{add(){}}};
 if(camera)isolated.camera=camera;
 // Preserve the original flat baseline. In terrain mode use the real Gwanak
 // pose port, actual DEM and model wheel contacts on off-scene clones only.
 // Backdate each clone's pose timestamp by one simulation step; the donor
 // still samples performance.now(), so smoothing has minor wall-clock jitter.
 const models={create:terrain?(...args)=>FleetModels.create(...args):()=>({position:{x:0,z:0}})};
 const pose=terrain?{...VehPose,pose(g,x,z,yaw,spec){
  if(g.userData.vp)g.userData.vp.t=performance.now()-dt*1000;
  const result=VehPose.pose(g,x,z,yaw,spec);
  check(result&&[result.pitch,result.roll,result.slope,g.position.y].every(Number.isFinite),'nonfinite terrain pose');
 }}:{CAR:{},mul:()=>1,pose(g,x,z){Object.assign(g.position,{x,z});}};
 const fleet=P.initTrafficFleet(isolated,parked,models,pose);
 check(fleet.cars.length>0,'production spawn returned no cars');
 const roadId=q=>q.road?.osm??null;
 const rows=fleet.cars.map(c=>({id:c.id,initialRoad:roadId(c.traffic),distance:0,
  roadChanges:0,completedTransitions:0,seamlessChanges:0,replacements:0,turnStarts:0,completedTurns:0,turnStallSteps:0,turnDistance:0,endpointStallSteps:0,
  interiorStallSteps:0,maxConsecutiveStallSteps:0,
  minSlopeMultiplier:Infinity,maxSlopeMultiplier:-Infinity,uphillSteps:0,downhillSteps:0}));
 const pending=rows.map(()=>null),stalls=rows.map(()=>0);
 const stallEvents=[],replacementEvents=[];
 const turnStep=Number.isFinite(config?.turnAt)?Math.round(config.turnAt/dt):null;
 check(turnStep===null||(camera&&terrain&&turnStep>0&&turnStep<steps),'invalid camera turn configuration');
 let cameraTurn=null;
 const resumed=[];
 const start=performance.now();
 for(let i=0;i<steps;i++){
  if(i===turnStep){
   const old=camera.getWorldDirection(new THREE.Vector3());
   const origin=camera.position.clone();
   camera.lookAt(origin.clone().add(new THREE.Vector3(-old.x,old.y,-old.z)));
   camera.updateMatrixWorld(true);
   const next=camera.getWorldDirection(new THREE.Vector3());
   check(camera.position.distanceTo(origin)<1e-7&&Math.abs(old.y-next.y)<1e-7&&
    Math.abs(old.x+next.x)<1e-7&&Math.abs(old.z+next.z)<1e-7,'camera turn changed position or pitch');
   frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   cameraTurn={atSeconds:i*dt,from:old.toArray(),to:next.toArray(),
    queue:fleet.cars.map((c,j)=>({id:c.id,road:roadId(c.traffic),stallSeconds:stalls[j]*dt,
     position:[c.traffic.x,c.traffic.z]}))};
  }
  const prior=fleet.cars.map(c=>({record:c.traffic,x:c.traffic.x,y:c.g.position.y,z:c.traffic.z,road:c.traffic.road,turn:c.traffic.turn,mul:pose.mul(c.g)}));
  fleet.step(dt);
  fleet.cars.forEach((c,j)=>{
   const q=c.traffic,row=rows[j],a=prior[j],d=Math.hypot(q.x-a.x,q.z-a.z);
   check([q.x,q.z,q.yaw,q.t.s,q.vx,q.vz,c.speed,d].every(Number.isFinite),'nonfinite '+c.id);
   check(q.t.s>=0&&q.t.s<=q.curve.len,'invalid arc '+c.id);
   check(Number.isFinite(a.mul)&&a.mul>=.72&&a.mul<=1.12,'slope multiplier '+c.id);
   if(q!==a.record){
    check(camera&&terrain,'unexpected record replacement without camera/terrain '+c.id);
    check(q.id===a.record.id&&q.t.v===a.record.t.v,'replacement changed vehicle or cruise speed '+c.id);
    check(!pending[j]&&!a.turn&&!q.turn&&!q.cruiseTarget,'replacement interrupted a transition '+c.id);
    check(q.vx===0&&q.vz===0&&c.speed===0,'replacement injected velocity '+c.id);
    check(c.g.position.x===q.x&&c.g.position.z===q.z,'replacement pose mismatch '+c.id);
    check(hidden(a.record.x,a.y,a.record.z,c.radius)&&hidden(q.x,c.g.position.y,q.z,c.radius),'replacement visible in camera frustum '+c.id);
    const p=isolated.avatar.position;
    check(Math.hypot(a.record.x-p.x,a.record.z-p.z)>100+c.radius&&Math.hypot(q.x-p.x,q.z-p.z)>100+c.radius,'replacement too close to player '+c.id);
    const occupied=isolated.solids.concat(P.vehicleObstacles(parked.concat(fleet.cars),c));
    check(P.canStand(q.x,q.z,c.radius,occupied,isolated.bounds),'replacement overlaps map or other vehicle '+c.id);
    row.replacements++;stalls[j]=0;
    replacementEvents.push({id:c.id,atSeconds:(i+1)*dt,from:roadId(a.record),to:roadId(q),fromPosition:[a.record.x,a.record.z],toPosition:[q.x,q.z],displacement:d});
    return; // A hidden respawn is not travelled distance or a road seam.
   }
   const nearPlayer=!isolated.activeVehicle&&Math.hypot(a.x-isolated.avatar.position.x,a.z-isolated.avatar.position.z)<7;
   check(d<=q.t.v*dt*a.mul*(nearPlayer?.70:1)+1e-7&&Math.abs(c.speed*dt-d)<1e-7,'step budget '+c.id);
   row.minSlopeMultiplier=Math.min(row.minSlopeMultiplier,a.mul);
   row.maxSlopeMultiplier=Math.max(row.maxSlopeMultiplier,a.mul);
   if(a.mul<.999)row.uphillSteps++;
   if(a.mul>1.001)row.downhillSteps++;
   check(Math.hypot(q.vx*dt-(q.x-a.x),q.vz*dt-(q.z-a.z))<1e-7,'velocity mismatch '+c.id);
   check(c.g.position.x===q.x&&c.g.position.z===q.z,'pose mismatch '+c.id);
   if(d>1e-7)check(P.canStand(q.x,q.z,c.radius,isolated.solids,isolated.bounds),'map penetration '+c.id);
   row.distance+=d;
   if(cameraTurn&&cameraTurn.queue[j].stallSeconds>=5&&d>1e-7&&!resumed.some(e=>e.id===c.id))
    resumed.push({id:c.id,atSeconds:(i+1)*dt,road:roadId(q),distance:d});
   if(!a.turn&&q.turn)row.turnStarts++;
   if(a.turn&&(a.turn.progress>0||q.road!==a.road))row.turnDistance+=d;
   if(a.turn&&q.road!==a.road){
    check(!q.turn&&q.road===a.turn.entry.road&&q.t.s===a.turn.plan.endS,'unfinished curve turn '+c.id);
    check(Math.hypot(q.x-a.turn.plan.points.at(-1)[0],q.z-a.turn.plan.points.at(-1)[1])<1e-7,'curve turn exit mismatch '+c.id);
    row.completedTurns++;
   }
   if(pending[j]&&q.cruiseTarget!==pending[j]){
    check(q.t.s===pending[j].s&&Math.hypot(q.x-pending[j].x,q.z-pending[j].z)<1e-7,'unfinished transition '+c.id);
    row.completedTransitions++;pending[j]=null;
   }
   if(q.road!==a.road){
    row.roadChanges++;
    check(!pending[j],'overlapping transition '+c.id);
    pending[j]=q.cruiseTarget??null;
    if(!pending[j]&&!a.turn)row.seamlessChanges++;
   }
   if(d<=1e-7&&q.road===a.road){
    stalls[j]++;
    if(q.turn)row.turnStallSteps++;
    if(q.t.s===(q.t.dir===1?q.curve.len:0)&&!q.cruiseTarget)row.endpointStallSteps++;
    else row.interiorStallSteps++;
    row.maxConsecutiveStallSteps=Math.max(row.maxConsecutiveStallSteps,stalls[j]);
    // Attribute a sustained stop once, after five simulated seconds. Probe
    // cloned endpoint records only; separate static topology from fleet occupancy.
    if(stalls[j]===Math.round(5/dt)){
     const endpoint=q.t.s===(q.t.dir===1?q.curve.len:0)&&!q.cruiseTarget;
     const event={id:c.id,road:roadId(q),atSeconds:(i+1)*dt,arc:q.t.s,dir:q.t.dir,endpoint,
      turn:q.turn?{to:q.turn.entry.road.osm??null,progress:q.turn.progress,length:q.turn.plan.curve.len}:null};
     if(endpoint){
      const probe=solids=>{
       const clone={...q,t:{...q.t}},reasons={};
       const eligible=P.trafficContinue(clone,isolated.trafficRoads,c.visual.spec,c.radius,solids,isolated.bounds,reasons);
       return {eligible,to:eligible?roadId(clone):null,reasons};
      };
      event.static=probe(isolated.solids);
      const occupied=isolated.solids.concat(P.vehicleObstacles(parked.concat(fleet.cars),c));
      if(!isolated.activeVehicle)occupied.push({circle:true,x:isolated.avatar.position.x,z:isolated.avatar.position.z,radius:.65});
      event.occupied=probe(occupied);
      event.endpointReview={
       static:P.trafficEndpointReview(q,isolated.trafficRoads,c.visual.spec,c.radius,isolated.solids,isolated.bounds),
       occupied:P.trafficEndpointReview(q,isolated.trafficRoads,c.visual.spec,c.radius,occupied,isolated.bounds)
      };
     }
     stallEvents.push(event);
    }
   }else stalls[j]=0;
  });
 }
 check(rows.some(row=>row.distance>0),'no movement at all');
 if(terrain)check(rows.some(row=>row.uphillSteps+row.downhillSteps>0),'real terrain never affected traffic speed');
 check(live()===before,'live NPC state changed');
 return {simulatedSeconds:dt*steps,dt,steps,elapsedMs:Math.round(performance.now()-start),
  slopeMultiplier:terrain?'VehPose.mul':1,poseClock:terrain?'off-scene fixed-step approximation':null, camera:camera?{position:camera.position.toArray(),direction:cameraDirection.toArray(),fov:camera.fov,aspect:camera.aspect}:null,parkedCount:parked.length,stallEvents,replacementEvents,cameraTurn,resumed,cars:rows.map((row,j)=>({...row,
   finalRoad:roadId(fleet.cars[j].traffic),turnPending:!!fleet.cars[j].traffic.turn,transitionPending:!!pending[j]}))};
}
