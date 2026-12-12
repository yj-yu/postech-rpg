/* Standalone vehicle prototype; adapter for future shared KAIST physics. */
// Restore the PR #56 adapter omitted by the integration merge.
// Gwanak vehicles.js @ 5336c26a20ac3de88cd23e6616a705e88ac74e4f: D.v*=-.23.
// Keep low-speed contacts and glancing scrapes stationary instead of reversing along the road.
PRPG.vehicleBlockedSpeed=function(speed,dx,dz,movedX,movedZ){
 const lx=dx-movedX,lz=dz-movedZ,lost=Math.hypot(lx,lz),requested=Math.hypot(dx,dz);
 if(Math.abs(speed)<2||lost<1e-6||requested<1e-6||lx*dx+lz*dz<.8*lost*requested)return 0;
 speed*=-.23;return speed;
};
// Gwanak vehicles.js @ afac1a65c2c1b2b1b1e6514ec20da2e123324f6f: localPoint, doorPath, nearby.
PRPG.vehicleDoorPath=function(w,x,z,ex,ez,solids){
  if(![x,z,ex,ez].every(Number.isFinite))return false;
  const heightAt=(px,pz)=>w.ground?.(px,pz)??0;
  let height=heightAt(x,z);
  if(!Number.isFinite(height))return false;
  const count=Math.max(1,Math.ceil(Math.hypot(ex-x,ez-z)/.55));
  for(let i=1;i<=count;i++){
    const a=i/count,px=x+(ex-x)*a,pz=z+(ez-z)*a;
    if(!PRPG.canStand(px,pz,.65,solids,w.bounds||104))return false;
    const y=heightAt(px,pz);if(!Number.isFinite(y)||Math.abs(y-height)>1.15)return false;height=y;
  }
  return true;
};
// Direct Gwanak vehicles.js @ ff4b2c8bd2d4ac23a483600d12f4eca7493f193b, lines 127–155.
// POSTECH adapter: per-world lifetime, render hook, existing wall restitution.
PRPG.vehicleBounce=function(w){
// Keep tyre/contact coordinates on the road. Only the rendered body lifts;
// remote interpolation, parking and the local camera can all reuse a ground pose.
const bounces=new Map();
function bumpBody(mesh,yaw,vx,vz){
  const speed=Math.hypot(vx,vz);
  if(!mesh||!Number.isFinite(speed)||!Number.isFinite(yaw)||speed<=5.4)return;
  const old=bounces.get(mesh),fx=Math.sin(yaw),fz=Math.cos(yaw);
  bounces.set(mesh,{height:old?.height||0,vy:Math.max(old?.vy||0,Math.min(8,(speed-5.4)*.45)),
    pitch:-(vx*fx+vz*fz)/speed*.43,roll:(vx*fz-vz*fx)/speed*.55});
}
function stepBounce(dt){
  for(const [mesh,p] of bounces){
    p.height=Math.max(0,p.height+(p.vy-9.5*dt)*dt);p.vy-=19*dt;
    if(!p.height&&p.vy<=0)bounces.delete(mesh);
  }
}
function beginBouncePose(){
  for(const [mesh,p] of bounces){
    const bank=Math.min(1,p.height*1.8);
    p.baseY=mesh.position.y;p.basePitch=mesh.rotation.x;p.baseRoll=mesh.rotation.z;
    mesh.position.y+=p.height;mesh.rotation.x+=p.pitch*bank;mesh.rotation.z+=p.roll*bank;
  }
}
function endBouncePose(){
  for(const [mesh,p] of bounces){
    mesh.position.y=p.baseY;mesh.rotation.x=p.basePitch;mesh.rotation.z=p.baseRoll;
    mesh.updateWorldMatrix(true,false);
  }
}
 const r=w.renderer;
 if(r&&typeof r.render==="function"){
  const orig=r.render.bind(r);
  r.render=function(sc,cam){
   const bumped=cam===w.camera&&bounces.size>0;
   if(bumped)beginBouncePose();
   try{return orig(sc,cam);}finally{if(bumped)endBouncePose();}
  };
 }
 return {bumpBody,stepBounce,clear:()=>bounces.clear(),isAirborne:mesh=>(bounces.get(mesh)?.height||0)>.01,
  heightAboveGround:mesh=>bounces.get(mesh)?.height||0};
};
// Gwanak vehicles.js @ 701a8599294798319ec997f2c26b587b4f870287, 1059–1065:
// pedestrian look-ahead and automatic braking. Adapt +Z yaw to -Z heading,
// people() tuples to campusPedestrianObstacles(), and half-length to the
// conservative POSTECH sweep radius. No contact/injury or network authority.
PRPG.vehiclePedestrianSpeed=function(c,people){
 const {x,z}=c.g.position,fx=Math.sin(c.heading),fz=-Math.cos(c.heading);
 const speed=c.speed,s=c.visual.spec;
 let stopAt=1e9,who=null;const look=2.4+Math.abs(speed)*0.35;
 for(const q of people){
  if(!q||![q.x,q.z,q.radius].every(Number.isFinite)||q.radius<=0)continue;
  const dx=q.x-x,dz=q.z-z;
  const f=(dx*fx+dz*fz)*Math.sign(speed||1),lat=Math.abs(-dx*fz+dz*fx);
  if(f>-.5&&f<look+c.radius&&lat<s.width/2+.9){if(f<stopAt){stopAt=f;who=q;}}
 }
 if(who&&Math.abs(speed)>.01){
  let allow=Math.max(0,(stopAt-c.radius-1.4)*2.4);if(allow<1.2)allow=0;
  if(Math.abs(speed)>allow)return Math.sign(speed)*allow;
 }
 return speed;
};
// Shared driver step extracted from the existing POSTECH/Gwanak-derived engine.
// Authority stays with the caller: only the offline caller supplies parked-car impulses.
PRPG.stepVehicleDriver=function(w,c,dt,{key,stick,obstacles,onBlocked,pedestrians=[]}){
 const p=c.g.position;
 const keyboardThrottle=Number(key.has("KeyW"))-Number(key.has("KeyS"));
 const throttle=Math.max(-1,Math.min(1,keyboardThrottle-(stick?.z||0)));
 const kickboard=(c.car?.model??c.id)==="kickboard";
 const drag=Math.exp(-(key.has("Space")?7:throttle?.25:1.3)*dt);
 const accelerated=c.speed+throttle*(kickboard?32:12)*dt*VehPose.mul(c.g);
 c.speed=kickboard?Math.max(-3,Math.min(42,accelerated*drag)):Math.max(-7,Math.min(24,accelerated))*drag;
 c.speed=PRPG.vehiclePedestrianSpeed(c,pedestrians);
 const keyboardSteer=PRPG.steeringInput(key.has("KeyA"),key.has("KeyD"));
 const stickSteer=(stick?.x||0)*PRPG.steeringInput(false,true);
 const steer=Math.max(-1,Math.min(1,keyboardSteer+stickSteer));
 c.steer=PRPG.smoothSteer(c.steer,steer,dt);c.heading=PRPG.vehicleHeading(c.heading,c.steer,c.speed,dt,c.visual.spec);
 const {dx,dz}=PRPG.vehicleDriverMotion(c,dt);
 const next=PRPG.slideMove(p.x,p.z,dx,dz,c.radius,obstacles.concat(pedestrians),w.bounds||103);
 if(next.blocked){
  // A pedestrian is never a car-impulse target. Stop even if a second body
  // shares the swept path; normal wall/car handling remains unchanged.
  if(pedestrians.length&&PRPG.slideMove(p.x,p.z,dx,dz,c.radius,pedestrians,w.bounds||103).blocked){
   c.speed=0;c.sideV=0;c.spin=0;
  }else if(onBlocked)onBlocked(dx,dz,next);
  else{
   c.speed=PRPG.vehicleBlockedSpeed(c.speed,dx,dz,next.x-p.x,next.z-p.z);
   c.sideV*=-.23;c.spin*=.3;
  }
 }
 p.x=next.x;p.z=next.z;
 VehPose.pose(c.g,p.x,p.z,Math.PI-c.heading,{...VehPose.CAR,wb:c.visual.spec.length*.6,tr:c.visual.spec.width*.85,y0:.2,rk:c.visual.spec.kind==="moto"?0:1});
};
// Staged network driver callback. Remote bodies are collision obstacles, never
// local impulse targets; seat/occupant authority remains in net-rides.
PRPG.driveSharedVehicle=function(w,dt,c,otherSolids=[]){
 if(w.activeVehicle!==c||c.role!=="driver"||w.uiPaused||!Number.isFinite(dt)||dt<=0)return false;
 const p=c.g.position,x=p.x,z=p.z;
 PRPG.stepVehicleDriver(w,c,Math.min(dt,.05),{key:PRPG.keys,stick:PRPG.touchStick,
  obstacles:w.solids.concat(otherSolids)});
 const yaw=Math.PI-c.heading,travel=(p.x-x)*Math.sin(yaw)+(p.z-z)*Math.cos(yaw);
 const angle=c.visual.spec.kind==="moto"?.56:.46;
 FleetModels.poseWheels?.(c.g,travel,-c.steer*angle/(1+Math.abs(c.speed)/22));
 w.avatar.position.copy(p);return true;
};
// Adapt Gwanak vehicles.js enterSharedWorld/dropPark/stopSkids to POSTECH's
// retained offline fleet. Suspension owns both the render and collision lists.
// Do not teleport the walking avatar or reintroduce a body around it on reset.
PRPG.createOfflineFleetGate=function(w,{mounted=()=>false,stopMotion=()=>{}}={}){
 let saved=null;
 return {
  suspended:()=>!!saved,
  suspend(){
   if(saved)return true;
   if(mounted()||w.activeVehicle||w.avatar.visible===false||
      !Array.isArray(w.vehicles)||!Array.isArray(w.trafficVehicles))return false;
   const vehicles=w.vehicles,traffic=w.trafficVehicles,visibility=new Map();
   for(const c of [...vehicles,...traffic]){if(!c.g)return false;visibility.set(c.g,c.g.visible);}
   stopMotion();
   saved={vehicles,traffic,visibility};
   for(const mesh of visibility.keys())mesh.visible=false;
   w.vehicles=[];w.trafficVehicles=[];PRPG.keys?.clear();
   return true;
  },
  resume(){
   if(!saved)return true;
   if(mounted()||w.activeVehicle||w.avatar.visible===false||
      w.vehicles?.length||w.trafficVehicles?.length)return false;
   const p=w.avatar.position;
   const solids=[...w.solids,...PRPG.vehicleObstacles([...saved.vehicles,...saved.traffic])];
   if(!PRPG.canStand(p.x,p.z,.65,solids,w.bounds||104))return false;
   w.vehicles=saved.vehicles;w.trafficVehicles=saved.traffic;
   for(const [mesh,visible] of saved.visibility)mesh.visible=visible;
   saved=null;PRPG.keys?.clear();return true;
  }
 };
};
// Gwanak vehicles.js @ 4112853af38250c55cf95aeb461d596e49b2c530: landing/localPoint.
 // Keep donor door-first order, adapt only to the POSTECH conservative collision envelope.
PRPG.vehicleLanding=function(w,c,cars,door){
 const {x,z}=c.g.position,yaw=Math.PI-c.heading,spec=c.visual.spec,preferred=1;
 function localPoint(x,z,yaw,side,forward){
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  return [x+cs*side+sn*forward,z-sn*side+cs*forward];
}
 // Gwanak vehicles.js @ 701a8599294798319ec997f2c26b587b4f870287: people() + landing().
 // Feed the existing visible/outdoor NPC snapshot into both door-path and destination checks.
 const pedestrians=w.campusPedestrianObstacles?.()||[];
 const own=PRPG.vehicleObstacles([c]),others=w.solids.concat(PRPG.vehicleObstacles(cars,c),pedestrians);
 const solids=w.solids.concat(PRPG.vehicleObstacles(cars),pedestrians);
 const pathClear=q=>PRPG.vehicleDoorPath(w,x,z,q.x,q.z,others);
 const off=spec.width/2+.69,end=spec.length/2+.76;
 // Reuse the Gwanak entry geometry for both shuttle gates before generic safety fallbacks.
 const doors=Array.isArray(door)?door:door?[door]:[];
 const poses=[...doors.filter(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)).map(q=>[q.x+Math.sign(q.x)*.42,q.z]),[preferred*off,.3],[-preferred*off,.3],[off,-.9],[-off,-.9],[0,end],[0,-end]];
 // Donor uses narrower collision circles. Expand side candidates only enough
 // to clear our actual envelope (including the avatar), before radial fallback.
 const sideClear=Math.max(...own.map(o=>o.radius))+.65+.02;
 for(const [side,along] of poses){
  for(const offset of side?[side,Math.sign(side)*Math.max(Math.abs(side),sideClear)]:[side]){
   const [px,pz]=localPoint(x,z,yaw,offset,along),q={x:px,z:pz};
   if(PRPG.canStand(px,pz,.65,solids,w.bounds||104)&&pathClear(q))return q;
  }
 }
 return PRPG.exitSpot(x,z,c.heading,solids,w.bounds||104,c.radius,pathClear);
};
// Reuse the imported Gwanak FleetModels.entry seat-to-door geometry for the
// shuttle (front and rear gates, both on the same side). Gwanak nearby()
// supplies the localPoint transform; retain its symmetric approach for other models.
PRPG.vehicleBoardingPoints=function(c,p,entry){
 const {x,z}=c.g.position,yaw=Math.PI-c.heading,spec=c.visual.spec;
 const sn=Math.sin(yaw),cs=Math.cos(yaw);
 const localPoint=(side,forward)=>[x+cs*side+sn*forward,z-sn*side+cs*forward];
 if(c.id!=="shuttle")return [-1,1].map(side=>localPoint(side*(spec.width/2+.22),.28));
 const side=(p.x-x)*cs-(p.z-z)*sn;
 // A person standing on the closed side cannot board through the body.
 return [0,10].map(i=>entry?.(c.visual.mesh,i))
  .filter(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)&&q.x*side>0)
  .map(q=>localPoint(q.x,q.z));
};
// Gwanak vehicles.js @ 701a8599294798319ec997f2c26b587b4f870287:
// people() (749–759) and moveSkids() (917–951). Match the existing local
// traffic skid sweep: the donor's friction stays in vehicleSkidStep, while
// POSTECH's visible outdoor NPC snapshot joins the conservative collision gate.
PRPG.parkedSkidStep=function(w,c,q,dt,{airborne,cars,pedestrians,active}){
 const p=c.g.position,step=PRPG.vehicleSkidStep(q,dt,airborne);
 const solids=w.solids.concat(PRPG.vehicleObstacles(cars,c),pedestrians);
 if(!active)solids.push({circle:true,x:w.avatar.position.x,z:w.avatar.position.z,radius:.65});
 const next=PRPG.slideMove(p.x,p.z,step.dx,step.dz,c.radius,solids,w.bounds||103);
 // An unchanged axis can be reported blocked while the other axis separates
 // an asymmetric circle envelope. Stop only when travel was actually lost.
 const stopped=Math.hypot(next.x-p.x-step.dx,next.z-p.z-step.dz)>1e-6;
 // Donor yaw is +Z-forward; POSTECH stores heading = PI - yaw.
 if(!stopped)c.heading-=step.dyaw;
 return {next,done:stopped||step.done};
};
// Only animate a clear approach to the actual driver's door. Preserve the
// existing instant boarding for other sides, unsupported rigs and vehicles.
PRPG.vehicleEntryApproach=function(w,c,outside,cars){
 const mesh=c?.visual?.mesh;
 if(!mesh?.localToWorld||!w.student?.getObjectByName?.("etaverse-avatar")||
    c.id==="shuttle"||FleetModels.doorKey?.(mesh,0)==null)return false;
 const entry=FleetModels.entry(mesh,0);
 if(!entry)return false;
 const yaw=Math.PI-c.heading,dx=outside.x-c.g.position.x,dz=outside.z-c.g.position.z;
 if((dx*Math.cos(yaw)-dz*Math.sin(yaw))*entry.x<=0)return false;
 const sill=mesh.localToWorld(entry.clone());
 const people=w.campusPedestrianObstacles?.()||[];
 const others=w.solids.concat(PRPG.vehicleObstacles(cars,c),people);
 const occupied=others.concat(PRPG.vehicleObstacles([c]));
 return Math.hypot(outside.x-sill.x,outside.z-sill.z)<=3.2&&
  PRPG.canStand(outside.x,outside.z,.65,occupied,w.bounds||104)&&
  PRPG.vehicleDoorPath(w,outside.x,outside.z,sill.x,sill.z,others);
};
PRPG.initVehicles=function(w){
 const bounce=PRPG.vehicleBounce(w);
 const T=THREE, cars=[], key=PRPG.keys, hint=document.createElement("div");hint.id="vehicle-status";document.getElementById("status").after(hint);
 function box(group,s,x,y,z,color){const m=new T.Mesh(new T.BoxGeometry(...s),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);group.add(m);}
 const order=PRPG.fleetOrder,spots=[];
 const fallback=[[3,12],[-3,-45],[48,3],[-48,3],[3,45],[-3,72],[3,-72],[22,3],[-22,3],[72,3],[-72,3],[3,90],[-3,-90],[90,3],[-90,3]];
 const road=w.parkingPoints?.length?w.parkingPoints:w.roadPoints||fallback;
 const spacing=w.parkingPoints?.length?5:9;
 for(const id of order){const spec=FleetSpecs[id],r=PRPG.vehicleRadius(spec);
  const pt=road.find(q=>PRPG.canStand(q[0],q[1],r,w.solids,w.bounds||103)&&Math.hypot(q[0]-w.avatar.position.x,q[1]-w.avatar.position.z)>7&&spots.every(s=>Math.hypot(s[0]-q[0],s[1]-q[1])>Math.max(spacing,s[2]+r+.2)));
  if(!pt)continue;const visual=PRPG.fleetVisual(T,id),g=visual.root;spots.push([pt[0],pt[1],r]);g.position.set(pt[0],(w.ground?.(pt[0],pt[1])||0)+.2,pt[1]);w.scene.add(g);cars.push({g,name:spec.name,visual,speed:0,heading:pt[2]||0,steer:0,radius:r,id});
 }
 w.vehicles=cars;
 // Fictional local through-road traffic; strict real-access diagnostics stay
 // separate. No traffic on prototype maps or from parking point heuristics.
 if(w.D?.prototype===false&&PRPG.trafficSimulationReview&&!Array.isArray(w.trafficRoads)){
  const review=PRPG.trafficSimulationReview(w.D);
  w.trafficRoads=PRPG.trafficPlayableEntries(review.entries,w.bounds,FleetSpawn.trafficModels(8),FleetSpecs);
  w.trafficSimulationAudit={assumptions:review.assumptions,rejections:review.rejections};
 }
 const traffic=PRPG.initTrafficFleet?.(w,cars,window.FleetModels,window.VehPose,bounce.isAirborne);w.trafficVehicles=traffic?.cars||[];const allCars=()=>cars.concat(w.trafficVehicles);for(const c of cars){c.visual.mesh.userData.wheelContact&&(c.g.userData.wheelContact=c.visual.mesh.userData.wheelContact);c.visual.mesh.rotation.y=0;VehPose.pose(c.g,c.g.position.x,c.g.position.z,Math.PI-c.heading,{...VehPose.CAR,wb:c.visual.spec.length*.6,tr:c.visual.spec.width*.85,y0:.2});}
 let active=null,boarding=null;w.activeVehicle=null;const old=PRPG.interact;
 function finishExit(car,outside){
  car.visual.update(0,0,0,false);
  w.avatar.position.set(outside.x,(w.ground?.(outside.x,outside.z)??0)+1.1,outside.z);
  w.avatar.visible=true;active=null;w.activeVehicle=null;
 }
 function finishBoarding(cancel=false){
  const {seq,car,outside,leaving,takeover:boardingTakeover}=boarding;boarding=null;seq.dispose();key.clear();
  // Gwanak finishExit/stepTransition: release the local seat only after the
  // reverse donor sequence and a still-clear landing. A new obstruction
  // returns the actor to the same stationary seat instead of teleporting out.
  if(leaving){
   if(!cancel&&PRPG.vehicleEntryApproach(w,car,outside,allCars())&&!bounce.isAirborne(car.g)){
    finishExit(car,outside);return;
   }
   document.getElementById('message').textContent='하차 공간이 막혔습니다. 다시 시도하세요.';
   car.visual.update(0,0,0,true);w.avatar.position.copy(car.g.position);return;
  }
  // If the approach became blocked, restore the player only to a still-safe
  // original position. Otherwise finish the already-claimed stationary seat.
  const solids=w.solids.concat(PRPG.vehicleObstacles(allCars()),w.campusPedestrianObstacles?.()||[]);
  if(cancel&&!boardingTakeover&&PRPG.canStand(outside.x,outside.z,.65,solids,w.bounds||104)){
   car.visual.update(0,0,0,false);w.avatar.position.set(outside.x,(w.ground?.(outside.x,outside.z)??0)+1.1,outside.z);w.avatar.visible=true;active=null;w.activeVehicle=null;return;
  }
  car.visual.update(0,0,0,true);w.avatar.position.copy(car.g.position);
 }
 // Local fleet only. Shared vehicle authority remains disabled; a future
 // server adapter must replace this local impulse path, not duplicate it.
 const skids=new Map();
 const fleetGate=w.offlineFleetGate=PRPG.createOfflineFleetGate(w,{mounted:()=>!!active,stopMotion(){skids.clear();bounce.clear();}});
 function stepSkids(dt){
  if(!skids.size)return;
  // One visible/outdoor NPC snapshot per skid frame, as in fleet-traffic.js.
  const pedestrians=w.campusPedestrianObstacles?.()||[];
  for(const [c,q] of skids){
   if(c===active){skids.delete(c);continue;}
   const {next,done}=PRPG.parkedSkidStep(w,c,q,dt,{airborne:bounce.isAirborne(c.g),cars:allCars(),pedestrians,active});
   VehPose.pose(c.g,next.x,next.z,Math.PI-c.heading,{...VehPose.CAR,wb:c.visual.spec.length*.6,tr:c.visual.spec.width*.85,y0:.2,rk:c.visual.spec.kind==="moto"?0:1});
   c.visual.update(0,0,dt,false);
   if(done)skids.delete(c);
  }
 }
 function nearby(){
  const p=w.avatar.position,foot=w.ground?.(p.x,p.z)??0;let best=null,dist=4.8;
  // Reuse the same Gwanak people() adapter as vehicleLanding: an occupied
  // boarding path must be treated like an occupied exit path.
  const pedestrians=w.campusPedestrianObstacles?.()||[];
  // Gwanak nearby() includes both parked and eligible slow ambient vehicles.
  for(const c of allCars()){const q=c.g.position;
   if(c.traffic&&!traffic?.canClaim(c))continue;
   // Long shuttle gates can be within reach even after a conservative collision-safe exit.
   // The exact gate distance and clear door path remain mandatory below.
   if(skids.has(c)||bounce.isAirborne(c.g)||Math.abs(q.y-foot)>2.2||Math.hypot(q.x-p.x,q.z-p.z)>Math.max(6.5,c.radius+(c.id==="shuttle"?4.8:1.3))||Math.abs(c.speed)>4)continue;
   const solids=w.solids.concat(PRPG.vehicleObstacles(allCars(),c),pedestrians);
   for(const [x,z] of PRPG.vehicleBoardingPoints(c,p,FleetModels.entry)){
    const d=Math.hypot(x-p.x,z-p.z);
    if(d>=dist||!PRPG.vehicleDoorPath(w,p.x,p.z,x,z,solids))continue;
    dist=d;best=c;
   }
  }return best;
 }
 PRPG.interact=()=>{if(boarding)return;if(fleetGate.suspended()){if(!w.activeVehicle)old();return;}if(active){
  // Gwanak vehicles.js @ 701a8599294798319ec997f2c26b587b4f870287, dismount(): D.alt>.4.
  // POSTECH lift is render-only; query the bounce state, not the ground-anchored mesh.
  if(bounce.heightAboveGround(active.g)>.4){document.getElementById('message').textContent='착지한 뒤에 내릴 수 있어요.';return;}
  const q=PRPG.vehicleLanding(w,active,allCars(),(active.id==="shuttle"?[0,10]:[0]).map(i=>FleetModels.entry?.(active.visual.mesh,i)));if(!q){document.getElementById('message').textContent='하차 공간이 없습니다. 차량을 조금 이동하세요.';return;}const car=active;
  const animate=!car.traffic&&Math.abs(car.speed)<.01&&!bounce.isAirborne(car.g)&&PRPG.vehicleEntryApproach(w,car,q,allCars());
  const seq=animate?PRPG.createStagedVehicleEntry(w,car,q,true):null;
  car.speed=0;car.steer=0;car.sideV=0;car.spin=0;
  if(seq){key.clear();car.visual.update(0,0,0,false);boarding={seq,car,outside:q,leaving:true};w.avatar.position.copy(car.g.position);}
  else finishExit(car,q);
  return;}const c=nearby();if(c){
  const outside={x:w.avatar.position.x,z:w.avatar.position.z};
  const animate=!c.traffic&&Math.abs(c.speed)<.01&&PRPG.vehicleEntryApproach(w,c,outside,allCars());
  // Reserve only a nearly stationary local traffic car with a clear donor
  // doorway sequence. Unsupported or obstructed choreography keeps legacy
  // immediate claim behavior; it never creates a temporary NPC in a wall.
  const takeover=c.traffic&&Math.abs(c.speed)<=.5?PRPG.trafficTakeoverPlan(w,c,outside,allCars()):null;
  if(c.traffic&&!traffic?.claim(c))return;
  const seq=takeover?PRPG.createStagedTrafficTakeover(w,c,takeover.drop):
   animate?PRPG.createStagedVehicleEntry(w,c,outside):null;
  active=c;w.activeVehicle=c;c.steer=0;c.sideV=0;c.spin=0;
  if(seq){
   c.speed=0;key.clear();c.visual.update(0,0,0,false);boarding={seq,car:c,outside,takeover};
  }else c.visual.update(0,0,0,true);
  // The reverse entry adapter already anchors the hidden player to the car.
  // Do the same at claim time so the chase camera follows the claimed mesh
  // throughout both donor sequences, not the old roadside position.
  w.avatar.position.copy(c.g.position);w.avatar.visible=false;return;
 }old();};
 document.getElementById("action").onclick=()=>PRPG.interact();
 return dt=>{if(fleetGate.suspended()){hint.textContent="";return !!w.activeVehicle;}const dialogOpen=Boolean(document.querySelector('dialog[open]'));if(!dialogOpen){bounce.stepBounce(dt);stepSkids(dt);traffic?.step(dt);}if(!active){const c=nearby();hint.textContent=c?"E · "+c.name+" 운전":"차량 "+cars.length+"대 · 자유 운전";return false;}
 const c=active,p=c.g.position;
 if(boarding){
  // The existing offline seat gate owns the car during the donor sequence.
  // No throttle, recoil or repeated action can move it until actor cleanup.
  key.clear();
  if(!(boarding.takeover?
    PRPG.trafficTakeoverClear(w,c,boarding.outside,boarding.takeover,allCars()):
    PRPG.vehicleEntryApproach(w,c,boarding.outside,allCars()))||bounce.isAirborne(c.g)){
   finishBoarding(true);return !!active;
  }
  if(!dialogOpen&&!w.uiPaused)boarding.seq.step(dt);
  if(boarding.seq.done)finishBoarding();
  hint.textContent=c.name+(boarding?.leaving?" · 하차 중":" · 탑승 중");return true;
 }
 if(dialogOpen){key.clear();c.speed=0;c.steer=0;c.sideV=0;c.spin=0;}
 const stick=dialogOpen?null:PRPG.touchStick;
 PRPG.stepVehicleDriver(w,c,dt,{key,stick,pedestrians:w.campusPedestrianObstacles?.()||[],obstacles:w.solids.concat(PRPG.vehicleObstacles(allCars(),c)),onBlocked(dx,dz,next){
 const impact=PRPG.vehicleSweepImpact(c,allCars(),w.solids,w.bounds||103,dx,dz,next,skids);
 const before=c.speed;
 if(impact){
  PRPG.vehicleDriverRecoil(c,impact.dvx,impact.dvz,impact.driverSpin);
  const kick={vx:impact.vx,vz:impact.vz,spin:impact.spin};
  if(impact.other.traffic)traffic?.detach(impact.other,kick);else skids.set(impact.other,kick);
  // Donor collide(): render the impulse on both bodies, using the actual
  // change in world velocity before the driver projects it onto its heading.
  bounce.bumpBody(c.g,Math.PI-c.heading,impact.dvx,impact.dvz);
  bounce.bumpBody(impact.other.g,Math.PI-impact.other.heading,impact.otherDvx,impact.otherDvz);
 }else{
  c.speed=PRPG.vehicleBlockedSpeed(before,dx,dz,next.x-p.x,next.z-p.z);c.sideV*=-.23;c.spin*=.3;
  if(before*c.speed<0){const dv=c.speed-before;bounce.bumpBody(c.g,Math.PI-c.heading,Math.sin(c.heading)*dv,-Math.cos(c.heading)*dv);}
 }
 }});if(c.visual.mesh!==c.g)c.visual.mesh.rotation.y=0;c.visual.update(c.speed,c.steer*.35,dt,true);w.avatar.position.copy(p);hint.textContent=c.name+" · "+Math.round(Math.abs(c.speed)*3.6)+" km/h · E 하차";return true;};
};


// Staged, local-only visual sequence. Gwanak vehicle-entry.js @ f5e0367e943ad9b365d55ac5fa49f749eb8b82c9:
// direct stepTransition and smooth timing, with POSTECH ground/heading and
// independent KAIST skinned actor adapter. Live use is limited to the
// offline stationary driver-door boarding and exit gate; other exits remain immediate.
(function(){
const unit=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{n=unit(n);return n*n*(3-2*n);};

 let qa,qp,ax;
 function bend(bone,angle,inst){
  if(!bone||!angle)return;
  const T=THREE;qa??=new T.Quaternion();qp??=new T.Quaternion();ax??=new T.Vector3();
  inst.wrapper.getWorldQuaternion(qa);ax.set(1,0,0).applyQuaternion(qa);
  bone.parent.getWorldQuaternion(qp);ax.applyQuaternion(qp.invert());
  bone.quaternion.premultiply(qa.setFromAxisAngle(ax.normalize(),angle));bone.updateMatrixWorld(true);
 }

 function pose(actor,lean,reach,knee,stride=0){
  // Restore the copied pose before applying the KAIST lateral-axis overlay.
  // Never edit the live rig or accumulate rotations across rendered frames.
  for(const [bone,q] of actor.joints.values())bone.quaternion.copy(q);
  actor.model.rotation.x=lean;
  actor.model.updateMatrixWorld(true);
  for(const side of ["L","R"]){
   const sign=side==="L"?1:-1;
   bend(actor.joints.get("UpperArm"+side)[0],-reach+sign*stride,actor);
   bend(actor.joints.get("UpperLeg"+side)[0],-knee-sign*stride,actor);
   bend(actor.joints.get("LowerLeg"+side)[0],knee,actor);
  }
 }
 function doorMotion(s,index,fraction){FleetModels.door(s.mesh,index,fraction);}
function stepTransition(s,dt){
  s.time+=dt;const t=s.time/.86;
  if(t>=1){s.dispose();return;}
  const f=smooth((t-.18)/.56),blend=s.leaving?1-f:f;
  const inner=s.mesh.localToWorld(s.seat.clone()),sill=s.mesh.localToWorld(s.entry.clone()),m=s.person.model;
  const floor=s.g.standingHeight(s.outside.x,s.outside.z);
  // Step through the actual doorway before crossing the cabin to the seat.
  m.position.set(s.outside.x,floor,s.outside.z).lerp(sill,smooth(blend/.4));
  inner.y-=.6;
  m.position.lerp(inner,smooth((blend-.4)/.6));
  m.rotation.y=s.car.yaw;
  pose(s.person,.25*blend,.83*blend,.95*blend,Math.sin(t*Math.PI)*.22);
  m.visible=blend<.94;
  doorMotion(s,s.index,smooth(t/.24)*(1-smooth((t-.7)/.30)));
}

 PRPG.createStagedVehicleEntry=function(w,c,outside,leaving=false,index=0){
  const mesh=c?.visual?.mesh,source=w.student;
  if(!mesh||!source||!source.getObjectByName("etaverse-avatar")||
     !Number.isFinite(outside?.x)||!Number.isFinite(outside?.z)||
     !Number.isFinite(c.heading)||c.id==="shuttle"||
     FleetModels.doorKey(mesh,index)==null)return null;
  const seat=FleetModels.seat(mesh,index),entry=FleetModels.entry(mesh,index);
  if(!seat||!entry)return null;
  const person=PRPG.copyVehicleActor(source);if(!person)return null;
  person.wrapper=person.model.getObjectByName("etaverse-avatar");
  person.joints=new Map();
  for(const side of ["L","R"])for(const part of ["UpperArm","UpperLeg","LowerLeg"]){
   const name=part+side,bone=person.parts.get(source.getObjectByName(name));
   if(!bone){person.dispose();return null;}
   person.joints.set(name,[bone,bone.quaternion.clone()]);
  }
  const floor=(x,z)=>w.ground?.(x,z)??0;
  const s={g:{standingHeight:floor},car:{yaw:Math.PI-c.heading},mesh,index,person,seat,entry,
   outside:{x:outside.x,z:outside.z},leaving:!!leaving,time:0,done:false,
   model:person.model,step(dt){if(!s.done&&Number.isFinite(dt)&&dt>=0)stepTransition(s,dt);},
   dispose(){if(s.done)return;s.done=true;doorMotion(s,index,0);person.dispose();person.joints.clear();}
  };
  person.model.name="staged-vehicle-entry-actor";
  person.model.rotation.set(0,s.car.yaw,0,"YXZ");
  w.scene.add(person.model);s.step(0);return s;
 };

 // Staged two-actor takeover: direct Gwanak vehicle-entry.js @
 // f5e0367e943ad9b365d55ac5fa49f749eb8b82c9 (local, start geometry, animate).
 // POSTECH owns the fixed drop, floor, KAIST rigs and lifetime. The caller
 // retains the local seat authority; no persistent NPC route is created here.
 const mix=(a,b,t)=>a+(b-a)*t;
function local(car,side,forward){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
  return {x:car.x+c*side+s*forward,z:car.z-s*side+c*forward};
}
 function poseClassic(actor,lean,reach,knee,stride=0){
  const m=actor.model,r=m.userData;
  m.rotation.x=lean;
  r.armL.rotation.x=-reach+stride;r.armR.rotation.x=-reach-stride;
  r.legL.rotation.x=-knee-stride;r.legR.rotation.x=-knee+stride;
  for(const joint of r.knees)joint.rotation.x=knee;
 }
 function animateTakeover(s){
  const {g,car,side,victim,entrant,mesh,seat,beside,contact,back,drop,walk,elapsed:t}=s;
  const reach=smooth((t-.15)/.36),pull=smooth((t-.5)/.52),board=smooth((t-1.02)/.43),close=smooth((t-1.39)/.29);
  const ground=(x,z)=>g.standingHeight(x,z);
  if(mesh&&t<=1.72)doorMotion(s,0,smooth(t/.32)*(1-close));
  const rise=smooth((t-1.08)/.55),stumble=Math.sin(pull*Math.PI*.5)*(1-rise);
  const walking=s.body?0:smooth((t-1.72)/1.85);
  const across=smooth(pull/.52),out=smooth((pull-.52)/.48);
  const vx=mix(mix(mix(seat.x,contact.x,across),drop.x,out),walk.x,walking);
  const vz=mix(mix(mix(seat.z,contact.z,across),drop.z,out),walk.z,walking);
  const vm=victim.model;vm.visible=t>.23;
  vm.position.set(vx,mix(mix(seat.y,contact.y,across),ground(vx,vz),out)+stumble*.25,vz);
  vm.rotation.order="YXZ";vm.rotation.y=car.yaw+(walk.x!==drop.x||walk.z!==drop.z?
    Math.atan2(Math.sin(Math.atan2(walk.x-drop.x,walk.z-drop.z)-car.yaw),Math.cos(Math.atan2(walk.x-drop.x,walk.z-drop.z)-car.yaw))*rise:0);
  vm.rotation.z=-side*1.12*stumble;
  poseClassic(victim,-.13*stumble,.55*(1-rise),.93*(1-pull),walking>0&&walking<1?Math.sin(t*10)*.48:0);
  if(entrant){
    const step=smooth(board/.42),sit=smooth((board-.42)/.58);
    const ex=mix(mix(mix(mix(beside.x,contact.x,reach),back.x,pull),contact.x,step),seat.x,sit);
    const ez=mix(mix(mix(mix(beside.z,contact.z,reach),back.z,pull),contact.z,step),seat.z,sit);
    const m=entrant.model;m.visible=board<.95;m.rotation.order="YXZ";
    m.position.set(ex,mix(mix(ground(ex,ez),contact.y,step),seat.y,sit),ez);const inside=car.yaw-side*Math.PI/2;
    const faceVictim=Math.atan2(vx-ex,vz-ez),turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
    const heading=inside+turn(inside,faceVictim)*smooth((t-.42)/.3);
    m.rotation.y=heading+turn(heading,car.yaw)*board;
    pose(entrant,.35*reach*(1-pull)-.19*pull+.28*board,1.55*reach*(1-.55*pull),.15*reach+.75*board);
  }
  if(t>=1.45)s.seatReady=true; // Caller owns occupancy; staged rendering never claims a seat.
  if(t>=1.68)s.dispose(); // Staged fixed-drop sequence; no persistent NPC route yet.
}
 // Shared donor start() geometry. Ambient cars expose their mesh as c.g
 // until claim() installs the parked visual adapter on the same object.
 function takeoverGeometry(c){
  const mesh=c?.visual?.mesh||c?.g,spec=FleetSpecs[c?.id];
  if(!mesh?.localToWorld||!mesh.getWorldPosition||!spec||c.id==="shuttle"||
     spec.kind==="moto"||!Number.isFinite(c.heading)||
     FleetModels.doorKey?.(mesh,0)==null)return null;
  const inside=FleetModels.seat(mesh,0),opening=FleetModels.entry(mesh,0);
  if(!inside||!opening)return null;
  const origin=mesh.getWorldPosition(mesh.position.clone());
  const car={x:origin.x,z:origin.z,yaw:Math.PI-c.heading,model:c.id};
  const half=spec.width/2,side=Math.sign(opening.x)||1,forward=opening.z??.37;
  const seat=mesh.localToWorld(inside.clone()),contact=mesh.localToWorld(opening.clone());
  const beside=local(car,side*(half+.75),forward+.2);
  const back=local(car,side*(half+1.12),forward+.55);
  return {mesh,car,half,side,forward,seat,contact,beside,back};
 }
 // Reuse POSTECH's existing donor doorPath and conservative landing envelopes.
 // The own car is excluded only for intentional contact with its doorway.
 PRPG.trafficTakeoverClear=function(w,c,outside,plan,cars){
  const {contact,beside,back,drop}=plan;
  const others=w.solids.concat(PRPG.vehicleObstacles(cars,c),w.campusPedestrianObstacles?.()||[]);
  const occupied=others.concat(PRPG.vehicleObstacles([c]));
  const stand=q=>PRPG.canStand(q.x,q.z,.65,occupied,w.bounds||104);
  const path=(a,b)=>PRPG.canStand(a.x,a.z,.65,others,w.bounds||104)&&
   PRPG.vehicleDoorPath(w,a.x,a.z,b.x,b.z,others);
  // Donor animate(): entrant beside -> contact -> back -> contact;
  // victim contact -> drop. Check the whole segments, not just endpoints.
  return stand(outside)&&stand(drop)&&path(outside,beside)&&path(beside,contact)&&
   path(contact,back)&&path(contact,drop);
 };
 PRPG.trafficTakeoverPlan=function(w,c,outside,cars){
  if(!w.student?.getObjectByName?.("etaverse-avatar")||
     typeof PRPG.makeStudent!=="function")return null;
  const g=takeoverGeometry(c);
  if(!g||Math.hypot(outside.x-g.beside.x,outside.z-g.beside.z)>1.05)return null;
  const drop=local(g.car,g.side*(g.half+2.2),g.forward-1.4);
  const plan={...g,drop};
  return PRPG.trafficTakeoverClear(w,c,outside,plan,cars)?plan:null;
 };
 PRPG.createStagedTrafficTakeover=function(w,c,drop){
  const geometry=takeoverGeometry(c),source=w.student;
  if(!geometry||!source?.getObjectByName("etaverse-avatar")||
     !Number.isFinite(drop?.x)||!Number.isFinite(drop?.z)||
     typeof PRPG.makeStudent!=="function")return null;
  const {mesh,car,side,seat,contact,beside,back}=geometry;
  const entrant=PRPG.copyVehicleActor(source);if(!entrant)return null;
  entrant.wrapper=entrant.model.getObjectByName("etaverse-avatar");
  entrant.joints=new Map();
  for(const side of ["L","R"])for(const part of ["UpperArm","UpperLeg","LowerLeg"]){
   const name=part+side,bone=entrant.parts.get(source.getObjectByName(name));
   if(!bone){entrant.dispose();return null;}
   entrant.joints.set(name,[bone,bone.quaternion.clone()]);
  }
  // Ambient drivers are merged silhouettes, not persisted people. Reuse the
  // existing KAIST classic student as Gwanak actor()'s anonymous staff fallback.
  const npc=PRPG.makeStudent("#43647c"),owned=new Set();
  npc.traverse(o=>{if(o.geometry?.type==="CylinderGeometry")owned.add(o.geometry);});
  const victim={model:npc,dispose(){npc.removeFromParent();for(const geo of owned)geo.dispose();owned.clear();}};
  const g={standingHeight:(x,z)=>w.ground?.(x,z)??0};
  seat.y=(seat.y??g.standingHeight(car.x,car.z))-.6;
  contact.y??=g.standingHeight(contact.x,contact.z);
  const s={g,car,mesh,side,seat,beside,contact,back,drop:{x:drop.x,z:drop.z},
   walk:{x:drop.x,z:drop.z},body:true,victim,entrant,elapsed:0,done:false,seatReady:false,
   step(dt){if(s.done||!Number.isFinite(dt)||dt<0)return;s.elapsed+=dt;animateTakeover(s);},
   dispose(){if(s.done)return;s.done=true;doorMotion(s,0,0);victim.dispose();entrant.dispose();entrant.joints.clear();}
  };
  victim.model.name="staged-traffic-victim";entrant.model.name="staged-traffic-entrant";
  w.scene.add(victim.model,entrant.model);s.step(0);return s;
 };

})();
