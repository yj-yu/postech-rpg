const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('collision.js','utf8'),ctx);const P=ctx.PRPG,check=v=>assert.ok(v);
const wall=[{x0:2,x1:4,z0:-2,z1:2}];
let q=P.slideMove(0,0,10,0,.65,wall);check(q.blocked&&q.x<=1.35&&q.x>1);
q=P.slideMove(0,0,3,3,.65,wall);check(q.blocked&&q.z>2.9);
q=P.slideMove(0,0,0,10,.65,wall);check(!q.blocked&&q.z===10);
q=P.slideMove(102,0,10,0,2.3,[],103);check(q.x===103&&q.blocked);
q=P.slideMove(-8,0,20,0,2.3,wall,103);check(q.x<=-.3&&q.blocked);
check(!P.canStand(3,0,.65,wall));check(P.canStand(0,0,.65,wall));check(!P.canStand(NaN,0,.65,wall));
const exit=P.exitSpot(0,0,0,wall);check(exit&&P.canStand(exit.x,exit.z,.65,wall)&&exit.x<0);
check(P.exitSpot(0,0,0,[{x0:-8,x1:8,z0:-8,z1:8}])===null);
for(let i=0;i<360;i++){const a=i*Math.PI/180;const s=P.slideMove(-8,0,20*Math.cos(a),20*Math.sin(a),.65,wall);check(P.canStand(s.x,s.z,.65,wall));}
console.log('collision and exit checks passed');

const car=(x,z,radius)=>({g:{position:{x,z}},radius});const self=car(0,0,2),parked=car(8,0,2.5),obs=P.vehicleObstacles([self,parked],self);check(obs.length===1);q=P.slideMove(0,0,20,0,2,obs,103);check(q.blocked&&q.x<=3.5&&q.x>3);const bus=car(0,0,6);const exitBus=P.exitSpot(0,0,0,P.vehicleObstacles([bus]),103,bus.radius);check(exitBus&&Math.hypot(exitBus.x,exitBus.z)>=6.65);check(P.canStand(exitBus.x,exitBus.z,.65,P.vehicleObstacles([bus])));console.log('fleet contact and large vehicle exit checks passed');

// Load the complete production vehicle module: the driving loop must never call
// an undefined restitution adapter after merging engine branches.
vm.runInContext(fs.readFileSync('vehicles.js','utf8'),ctx);
check(typeof P.vehicleBlockedSpeed==='function');
for(const speed of [-24,-7,-2,2,7,24]){
 const dz=-Math.sign(speed);
 check(Math.abs(P.vehicleBlockedSpeed(speed,0,dz,0,0)+speed*.23)<1e-9);
}
check(P.vehicleBlockedSpeed(1,0,-1,0,0)===0);
check(P.vehicleBlockedSpeed(-1,0,1,0,0)===0);
check(P.vehicleBlockedSpeed(10,1,-10,0,-10)===0);
check(P.vehicleBlockedSpeed(10,0,-1,0,-1)===0);
check(P.vehicleBlockedSpeed(10,0,0,0,0)===0);
// Use the actual swept wall collision output, rather than only synthetic lost distances.
const hit=P.slideMove(0,0,5,0,.65,wall);
check(hit.blocked&&Math.abs(P.vehicleBlockedSpeed(10,5,0,hit.x,hit.z)+2.3)<1e-9);
console.log('vehicle restitution integration checks passed');

// Render-only Gwanak bounce must not change collision/camera coordinates.
const body={position:{x:2,y:1,z:3},rotation:{x:.1,y:Math.PI,z:.2},updateWorldMatrix(){}};
const snapshot=()=>[body.position.x,body.position.y,body.position.z,body.rotation.x,body.rotation.z];
const basePose=snapshot(),camera={},otherCamera={};let failRender=false;
const world={camera,renderer:{render(){if(failRender)throw Error('render failure');return snapshot()}}};
const bounce=P.vehicleBounce(world);
bounce.bumpBody(body,Math.PI,0,5.4);bounce.stepBounce(.02);
assert.deepEqual(world.renderer.render(null,camera),basePose);
bounce.bumpBody(body,Math.PI,0,12);bounce.stepBounce(.02);
const lifted=world.renderer.render(null,camera);check(lifted[1]>1&&lifted[3]>.1);
assert.deepEqual(snapshot(),basePose);assert.deepEqual(world.renderer.render(null,otherCamera),basePose);
failRender=true;assert.throws(()=>world.renderer.render(null,camera),/render failure/);failRender=false;
assert.deepEqual(snapshot(),basePose);
for(let i=0;i<100;i++)bounce.stepBounce(.02);
assert.deepEqual(world.renderer.render(null,camera),basePose);
bounce.bumpBody(body,Math.PI,0,-12);bounce.stepBounce(.02);
const reverseLift=world.renderer.render(null,camera);check(reverseLift[1]>1&&reverseLift[3]<.1);
assert.deepEqual(snapshot(),basePose);
console.log('Gwanak render-only bounce checks passed');

 // Door-first Gwanak landing on the real conservative POSTECH envelope.
const landingCar={g:{position:{x:0,z:0}},heading:Math.PI,radius:Math.hypot(4.71/2,1.825/2)+.1,visual:{spec:{length:4.71,width:1.825}}};
const landingDoor={x:1.1525,z:.6},landingWorld={ground:()=>0,bounds:104,solids:[{x0:2.8,x1:4,z0:-8,z1:8}]};
const landingObs=landingWorld.solids.concat(P.vehicleObstacles([landingCar]));
const doorExit=P.vehicleLanding(landingWorld,landingCar,[landingCar],landingDoor);
check(doorExit&&doorExit.x>0&&doorExit.x<2.2&&Math.abs(doorExit.z-.6)<1e-8);
check(P.canStand(doorExit.x,doorExit.z,.65,landingObs));
landingWorld.solids=[{x0:1.8,x1:4,z0:-8,z1:8}];
const alternateExit=P.vehicleLanding(landingWorld,landingCar,[landingCar],landingDoor);
check(alternateExit&&alternateExit.x<0);
landingWorld.solids=[{x0:-9,x1:9,z0:-9,z1:9}];
check(P.vehicleLanding(landingWorld,landingCar,[landingCar],landingDoor)===null);
console.log('Gwanak door-first landing, blocked door fallback and safe collision passed');

 // Reuse the imported shuttle's actual left-side front and rear gate positions.
const boardingBus={id:"shuttle",g:{position:{x:10,z:20}},heading:Math.PI,visual:{mesh:{},spec:{width:2.5,length:10}}};
const queried=[],entry=(mesh,index)=>{check(mesh===boardingBus.visual.mesh);queried.push(index);return {x:-1.47,z:index===0?3.5:-1.5}};
let doors=P.vehicleBoardingPoints(boardingBus,{x:7,z:20},entry);
assert.deepEqual(Array.from(queried),[0,10]);
check(doors.length===2&&Math.abs(doors[0][0]-8.53)<1e-8&&doors[0][1]===23.5&&doors[1][1]===18.5);
check(P.vehicleBoardingPoints(boardingBus,{x:13,z:20},entry).length===0);
boardingBus.heading=Math.PI/2;
doors=P.vehicleBoardingPoints(boardingBus,{x:10,z:23},entry);
check(doors.length===2&&Math.abs(doors[0][0]-13.5)<1e-8&&Math.abs(doors[0][1]-21.47)<1e-8);
check(P.vehicleBoardingPoints(boardingBus,{x:10,z:17},entry).length===0);
check(P.vehicleBoardingPoints(boardingBus,{x:10,z:23},()=>null).length===0);
boardingBus.id="avante";
check(P.vehicleBoardingPoints(boardingBus,{x:10,z:17},()=>{throw Error("ordinary car should retain donor approach")}).length===2);
console.log('Gwanak shuttle model door approach checks passed');

 // Both imported shuttle gates precede the generic side/bumpers when exiting.
const shuttleWindow={};vm.runInNewContext(fs.readFileSync('fleet-shuttle.js','utf8'),{window:shuttleWindow});
const gates=shuttleWindow.FleetShuttle.gates.map(([a,b])=>({x:-1.47,z:(a+b)/2}));
const shuttleExitCar={id:"shuttle",g:{position:{x:0,z:0}},heading:Math.PI,radius:Math.hypot(5,1.25)+.1,visual:{spec:{length:10,width:2.5}}};
const shuttleExitWorld={ground:()=>0,bounds:104,solids:[]};
const firstGate=P.vehicleLanding(shuttleExitWorld,shuttleExitCar,[shuttleExitCar],gates);
check(firstGate&&firstGate.x<0&&Math.abs(firstGate.z-gates[0].z)<1e-8);
shuttleExitWorld.solids=[{x0:-5,x1:-.8,z0:2,z1:6}];
const rearGate=P.vehicleLanding(shuttleExitWorld,shuttleExitCar,[shuttleExitCar],gates);
check(rearGate&&rearGate.x<0&&Math.abs(rearGate.z-gates[1].z)<1e-8);
check(P.canStand(rearGate.x,rearGate.z,.65,shuttleExitWorld.solids.concat(P.vehicleObstacles([shuttleExitCar]))));
console.log('Shuttle front gate, blocked front and rear gate fallback passed');

 // NPCs at the landing point or along the door path must redirect the exit.
 // A fully occupied ring leaves the player seated until a path clears.
{
 const w={ground:()=>0,bounds:104,solids:[]},c=landingCar,door=landingDoor;
 let people=[],reads=0;
 w.campusPedestrianObstacles=()=>{reads++;return people;};
 const land=()=>P.vehicleLanding(w,c,[c],door);
 const first=land();check(first&&first.x>0);check(reads===1);
 const pedestrian=(x,z)=>({circle:true,x,z,radius:.4});
 people=[pedestrian(first.x,first.z)];
 const alternate=land();
 check(alternate&&alternate.x<0&&P.canStand(alternate.x,alternate.z,.65,people));
 check(reads===2);
 people=[pedestrian(first.x*.5,first.z*.5)];
 check(P.canStand(first.x,first.z,.65,people));
 const clearPath=land();
 check(clearPath&&clearPath.x<0&&P.vehicleDoorPath(w,0,0,clearPath.x,clearPath.z,people));
 people=Array.from({length:16},(_,i)=>pedestrian(Math.cos(i*Math.PI/8)*1.5,Math.sin(i*Math.PI/8)*1.5));
 check(land()===null);
 people=[];
 const restored=land();
 check(restored&&restored.x===first.x&&restored.z===first.z);
 check(reads===5&&w.solids.length===0);
 console.log('Pedestrian-safe vehicle exit: destination, path, occupied ring, release and single snapshot passed');
}

 // Parked vehicles use the same NPC-aware collision sweep as local traffic.
{
 const w={bounds:104,solids:[],avatar:{position:{x:50,z:50}}};
 const pedestrian=(x,z)=>({circle:true,x,z,radius:.4});
 const run=(vx,vz,people=[],active=true,others=[],airborne=false)=>{
  const c=car(0,0,1);c.heading=.3;
  const q={vx,vz,spin:.5};
  const r=P.parkedSkidStep(w,c,q,.5,{airborne,cars:[c,...others],pedestrians:people,active});
  return {c,q,...r};
 };
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const people=[pedestrian(dx*4,dz*4)];
  const hit=run(dx*12,dz*12,people);
  check(hit.done&&P.canStand(hit.next.x,hit.next.z,1,people));
  check(Math.hypot(hit.next.x,hit.next.z)>2&&Math.hypot(hit.next.x,hit.next.z)<=2.6);
  check(hit.c.heading===.3);
  const clear=run(dx*12,dz*12);
  check(!clear.done&&Math.abs(Math.hypot(clear.next.x,clear.next.z)-5.3125)<1e-8);
  check(clear.c.heading<.3);
  check(people.length===1&&people[0].x===dx*4&&people[0].z===dz*4);
 }
 const airborne=run(12,0,[pedestrian(4,0)],true,[],true);
 check(airborne.done&&airborne.next.x<=2.6);
 w.avatar.position={x:4,z:0};
 check(run(12,0,[],false).done);
 check(!run(12,0,[],true).done);
 check(run(12,0,[],true,[car(4,0,1)]).done);
 w.solids=[{x0:4,x1:6,z0:-3,z1:3}];
 check(run(12,0).done);
 check(w.solids.length===1);
 console.log('Parked skid pedestrian sweep: four directions, airborne, avatar, vehicle and wall passed');
}
