const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("fleet-traffic.js","utf8"),c);
const P=c.PRPG;
function near(a,b){assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);}
const line=P.trafficRoute([[0,0],[0,0],[100,0]]);
near(line.len,100);near(line.at(20).x,20);near(line.at(4).x,4);near(line.at(-8).x,0);near(line.at(110).x,100);
const bend=P.trafficRoute([[0,0],[10,0],[10,20]]);
near(bend.len,30);near(bend.at(15).z,5);near(bend.at(5).x,5);
assert.equal(P.trafficRoute([[0,0],[0,0]]),null);
assert.equal(P.trafficRoute([[0,0],[NaN,2]]),null);
assert.equal(P.trafficRoute(null),null);
const routes=P.trafficRoutes([{t:"residential",p:[[0,0],[100,0]]},{t:"residential",p:[[1000,0],[1020,0]]},{t:"footway",p:[[0,0],[0,20]]},{t:"residential",tu:true,p:[[0,0],[0,20]]},{t:"residential",p:[[0,0],[10,0]],displayPath:[[0,0],[14,0]]}],t=>t==="residential");
assert.equal(routes.length,3);near(routes[0].len,100);near(routes[1].at(0).x,1000);near(routes[2].len,14);
for(const dir of [-1,1]){
 for(let s=0;s<=100;s+=5){
  for(let shift=-15;shift<=15;shift+=5){
   const x=Math.max(0,Math.min(100,s+shift)),q={t:{s,dir,lane:2.2},x,z:dir*2.2,startX:s,startZ:dir*2.2};
   const p=P.trafficMergePoint(q,line);
   assert(q.t.s>=0&&q.t.s<=100);near(p.x,q.t.s);near(p.z,dir*2.2);near(Math.sin(p.yaw),dir);near(Math.cos(p.yaw),0);
   assert(Math.abs(q.t.s-Math.max(0,Math.min(100,x+dir*6)))<=1.5);
  }
 }
}
const bad={t:{s:20,dir:0,lane:2.2},x:20,z:0,startX:20,startZ:0};
assert.equal(P.trafficMergePoint(bad,line),null);assert.equal(bad.t.s,20);assert.equal(P.trafficMergePoint(null,line),null);
console.log("Traffic route/rejoin contract passed (294 collision offsets)");

vm.runInContext(fs.readFileSync("collision.js","utf8"),c);
function body(dir){return {x:50,z:dir*6,yaw:dir*Math.PI/2,startX:50,startZ:dir*2.2,t:{s:50,dir,lane:2.2,skidding:true}};}
const bounds=[-10,-20,110,20];
for(const dir of [-1,1]){
 for(const dt of [1/120,1/60,.1,.5]){
  const q=body(dir);let result;
  for(let i=0;i<1500;i++){
   const x=q.x,z=q.z,yaw=q.yaw;
   result=P.trafficRejoinStep(q,line,dt,1,[],bounds);
   assert(Math.hypot(q.x-x,q.z-z)<=4*Math.min(dt,.1)+1e-7);
   assert(Math.abs(q.yaw-yaw)<=2.4*Math.min(dt,.1)+1e-7);
   if(result.state==="joined")break;
   assert.equal(result.state,"returning");assert.equal(q.t.s,50);assert.equal(q.t.skidding,true);
  }
  assert.equal(result.state,"joined");assert.equal(q.t.skidding,false);near(q.z,dir*2.2);near(q.x,q.t.s);
  assert.equal(q.rejoin,undefined);near(Math.sin(q.yaw),dir);
 }
 const q=body(dir),wall={x0:48,x1:65,z0:dir>0?3:-4,z1:dir>0?4:-3};
 let result;
 for(let i=0;i<500;i++){
  result=P.trafficRejoinStep(q,line,.1,1,[wall],bounds);
  assert(P.canStand(q.x,q.z,1,[wall],bounds));assert.equal(q.t.s,50);
  assert.equal(q.t.skidding,true);
 }
 assert.equal(result.state,"blocked");
 const before=[q.x,q.z,q.yaw];
 assert.equal(P.trafficRejoinStep(q,line,.1,1,[wall],bounds).state,"blocked");
 assert.deepEqual([q.x,q.z,q.yaw],before);
 for(let i=0;i<500;i++){result=P.trafficRejoinStep(q,line,.1,1,[],bounds);if(result.state==="joined")break;}
 assert.equal(result.state,"joined");near(q.z,dir*2.2);
}
const q=body(1);
assert.equal(P.trafficRejoinStep(q,line,NaN,1,[],bounds).state,"invalid");
assert.equal(P.trafficRejoinStep(q,line,.1,-1,[],bounds).state,"invalid");
assert.equal(q.rejoin,undefined);
console.log("Traffic rejoin motion: both directions, four frame intervals, blocked/retry and invalid inputs passed");

function cruising(dir,s=50,curve=line){
 const p=curve.at(s),fx=p.dx*dir,fz=p.dz*dir,yaw=Math.atan2(fx,fz);
 return {x:p.x-fz*2.2,z:p.z+fx*2.2,yaw,t:{s,dir,lane:2.2,v:10}};
}
for(const dir of [-1,1]){
 for(const dt of [1/120,1/60,.1,.5]){
  for(const nearPlayer of [false,true])for(const slope of [.8,1,1.2]){
   const q=cruising(dir),travel=10*(nearPlayer?.70:1)*Math.min(dt,.1)*slope;
   const result=P.trafficCruiseStep(q,line,dt,1,[],bounds,{nearPlayer,slope});
   assert.equal(result.state,"driving");near(result.distance,travel);near(q.t.s,50+dir*travel);
   near(q.x,q.t.s);near(q.z,dir*2.2);
  }
 }
 const q=cruising(dir,dir===1?99.6:.4),end=dir===1?100:0;
 assert.equal(P.trafficCruiseStep(q,line,.1,1,[],bounds).state,"endpoint");
 near(q.x,end);near(q.t.s,end);near(q.z,dir*2.2);
 const stopped=[q.x,q.z,q.yaw,q.t.s,q.t.dir];
 for(let i=0;i<20;i++)assert.equal(P.trafficCruiseStep(q,line,.1,1,[],bounds).state,"endpoint");
 assert.deepEqual([q.x,q.z,q.yaw,q.t.s,q.t.dir],stopped);
 const blocked=cruising(dir),wall={circle:true,x:50+dir*2,z:dir*2.2,radius:.5};
 const before=[blocked.x,blocked.z,blocked.yaw,blocked.t.s];
 for(let i=0;i<10;i++)assert.equal(P.trafficCruiseStep(blocked,line,.1,1,[wall],bounds).state,"blocked");
 assert.deepEqual([blocked.x,blocked.z,blocked.yaw,blocked.t.s],before);
 assert.equal(P.trafficCruiseStep(blocked,line,.1,1,[],bounds).state,"driving");
 near(blocked.t.s,50+dir);
}
const bendBounds=[-20,-20,120,120];
const turn=P.trafficRoute([[0,0],[20,0],[20,30],[40,30]]);
for(const dir of [-1,1]){
 const q=cruising(dir,dir===1?18:52,turn);
 let result,steps=0;
 for(;steps<500;steps++){
  const x=q.x,z=q.z,s=q.t.s,yaw=q.yaw;
  result=P.trafficCruiseStep(q,turn,.05,1,[],bendBounds);
  assert(result.distance<=.5+1e-7);
  assert(Math.hypot(q.x-x,q.z-z)<=.5+1e-7);
  assert(Math.abs(q.yaw-yaw)<=Math.PI*.3+1e-7);
  assert((q.t.s-s)*dir>=0);
  assert(P.canStand(q.x,q.z,1,[],bendBounds));
  if(result.state==="endpoint")break;
  assert.equal(result.state,"driving");
 }
 assert.equal(result.state,"endpoint");assert(steps<500);
 near(q.t.s,dir===1?turn.len:0);
}
const paused=cruising(1),before=[paused.x,paused.z,paused.yaw,paused.t.s];
assert.equal(P.trafficCruiseStep(paused,line,0,1,[],bounds).state,"paused");
assert.equal(P.trafficCruiseStep(paused,line,.1,1,[],bounds,{running:false}).state,"paused");
assert.equal(P.trafficCruiseStep(paused,line,.1,1,[],bounds,{slope:0}).state,"paused");
assert.deepEqual([paused.x,paused.z,paused.yaw,paused.t.s],before);
assert.equal(P.trafficCruiseStep(paused,line,NaN,1,[],bounds).state,"invalid");
assert.equal(P.trafficCruiseStep(paused,line,.1,1,[],bounds,{slope:Infinity}).state,"invalid");
paused.t.taken=true;
assert.equal(P.trafficCruiseStep(paused,line,.1,1,[],bounds).state,"detached");
paused.t.taken=false;paused.t.skidding=true;paused.cruiseTarget={s:60};
assert.equal(P.trafficCruiseStep(paused,line,.1,1,[],bounds).state,"detached");
assert.equal(paused.cruiseTarget,undefined);
assert.deepEqual([paused.x,paused.z,paused.yaw,paused.t.s],before);
const rejoining=body(1);rejoining.cruiseTarget={s:90};
assert.equal(P.trafficRejoinStep(rejoining,line,.1,1,[],bounds).state,"returning");
assert.equal(rejoining.cruiseTarget,undefined);
console.log("Traffic cruise: donor speeds, endpoint hold, swept blocking/retry, bends and detachment passed");

{
P.isMotorRoad=t=>t==="residential";
vm.runInContext(fs.readFileSync("fleet-specs.js","utf8"),c);
const specs=c.FleetSpecs;
const road={t:"residential",p:[[0,0],[150,0]]},entries=[{road,dir:1,width:8},{road,dir:-1,width:8}];
const worldBounds=[-20,-20,170,20],player={x:0,z:0};
for(const list of [[],[{road,dir:1,width:4}],[{road:{...road,tu:true},dir:1,width:8}],[{road:{...road,t:"footway"},dir:1,width:8}]])
 assert.equal(P.trafficSpawnPlan(list,["avante"],specs,[],worldBounds,player).length,0);
const seeds=P.trafficSpawnPlan(entries,Array(20).fill("avante"),specs,[],worldBounds,player,20);
assert.equal(seeds.length,6);
for(let i=0;i<seeds.length;i++){
 const q=seeds[i];near(q.z,q.t.dir*2.2);assert.equal(q.t.dir,i%2?1:-1);
 assert(Math.hypot(q.x-player.x,q.z-player.z)>=12+q.radius);
 for(const other of seeds.slice(0,i))assert(Math.hypot(q.x-other.x,q.z-other.z)>=q.radius+other.radius+2);
}
assert.equal(P.trafficSpawnPlan(entries,["avante"],specs,[{x0:0,x1:150,z0:-5,z1:5}],worldBounds,player).length,0);
const created=[],occupants=[],wheels=[];
const models={create(id){return {id,position:{x:0,y:0,z:0},rotation:{y:0},userData:{}};},
 occupant(g,i,on){occupants.push([g,i,on]);},poseWheels(g,d){wheels.push(d);}};
const pose={CAR:{},mul:()=>1,pose(g,x,z,yaw){g.position.x=x;g.position.z=z;g.rotation.y=yaw;}};
const w={D:{prototype:false},trafficRoads:entries,bounds:worldBounds,solids:[],avatar:{position:player},scene:{add:g=>created.push(g)}};
const parked=[];
assert.equal(P.initTrafficFleet({...w,trafficRoads:undefined},parked,models,pose).cars.length,0);
assert.equal(created.length,0);
const fleet=P.initTrafficFleet(w,parked,models,pose);
assert.equal(fleet.cars.length,6);assert.equal(created.length,6);assert.equal(occupants.length,6);assert.equal(parked.length,0);assert.equal(w.vehicles,undefined);
const target=fleet.cars[0],x0=target.g.position.x;
fleet.step(.05);assert.notEqual(target.g.position.x,x0);near(target.heading,Math.PI-target.g.rotation.y);assert(wheels.some(d=>d>0));
near(target.traffic.vx,(target.g.position.x-x0)/.05);near(target.traffic.vz,0);
const q=target.traffic;
 // Live fleet adapter: an outdoor pedestrian in the lane is a swept obstacle.
 // Keep the pedestrian just outside the car's current circular envelope.
 const ped={circle:true,x:q.x+q.t.dir*(target.radius+.4+.01),z:q.z,radius:.4};
 w.campusPedestrianObstacles=()=>[ped];
 const held=[q.x,q.z,q.t.s];
 for(let i=0;i<5;i++)fleet.step(.05);
 assert.deepEqual([q.x,q.z,q.t.s],held,'traffic must yield before overlapping the pedestrian');
 assert.equal(target.speed,0);
 w.campusPedestrianObstacles=()=>[];
 fleet.step(.05);
 assert.notEqual(q.x,held[0],'traffic must resume when the pedestrian clears');
 assert.ok(target.speed>0);
assert.equal(fleet.detach(target,{vx:0,vz:-3,spin:.2}),true);assert.equal(q.t.skidding,true);
for(let i=0;i<500&&q.t.skidding;i++)fleet.step(.05);
assert.equal(q.t.skidding,false);near(q.z,q.t.dir*q.t.lane);
assert.equal(fleet.detach({}, {vx:0,vz:0,spin:0}),false);assert.equal(fleet.detach(target,{vx:NaN,vz:0,spin:0}),false);
console.log("Reviewed route spawn, catalogue, fleet adapter, wheel travel and skid/rejoin passed");
}

/* Donor collide() adds impulse to the target's incoming velocity. */
{
 const spec={length:4,width:2,mass:1.5};
 const car=(x,speed,traffic)=>({g:{position:{x,z:0}},radius:2.4,heading:Math.PI/2,speed,visual:{spec},traffic});
 const driver=car(0,12),bounds=[-50,-50,50,50];
 const other=car(7,4,{vx:4,vz:0,t:{}});
 const sweep=(target,solids=[])=>{
  const next=P.slideMove(0,0,5,0,driver.radius,solids.concat(P.vehicleObstacles([target])),bounds);
  return P.vehicleSweepImpact(driver,[driver,target],solids,bounds,5,0,next,new Map());
 };
 const hit=sweep(other);
 assert(hit);near(hit.vx,4+1.37*8/2);near(hit.otherDvx,1.37*8/2);
 near(hit.dvx,-1.37*8/2);near(hit.vz,0);near(hit.otherDvz,0);
 near((12+hit.dvx)+hit.vx,16);
 const parked=car(7,0),p=sweep(parked);
 assert(p);near(p.vx,1.37*12/2);near(p.otherDvx,p.vx);
 other.traffic.vx=-4;const opposing=sweep(other);assert(opposing);near(opposing.vx,-4+1.37*16/2);
 other.traffic.vx=12;assert.equal(sweep(other),null,"equal velocities");
 other.traffic.vx=13;assert.equal(sweep(other),null,"separating");
 other.traffic.vx=4;other.traffic.t.skidding=true;assert.equal(sweep(other),null,"already skidding");
 other.traffic.t.skidding=false;other.traffic.t.taken=true;assert.equal(sweep(other),null,"taken");
 other.traffic.t.taken=false;other.traffic.vx=NaN;assert.equal(sweep(other),null,"invalid velocity");
 other.traffic.vx=4;assert.equal(sweep(other,[{x0:3,x1:4,z0:-5,z1:5}]),null,"wall");
 assert.equal(sweep(car(7,4)),null,"unowned moving target");
 console.log("Relative NPC impulse, parked compatibility, nonclosing and ambiguous contacts passed");
}


{
 P.isMotorRoad=t=>t==="residential"||t==="primary";
 P.roadWidth=t=>t==="primary"?8:4;
 const tags={ambiguous:false,access:"yes",oneway:"no",width:"8 m",lanes:"2"};
 const road=(traffic_tags=tags,extra={})=>({t:"primary",p:[[0,0],[150,0]],traffic_tags,...extra});
 const entries=(...r)=>P.trafficRoadEntries({prototype:false,r});
 const both=entries(road());
 assert.equal(both.length,2);assert.equal(both[0].dir,1);assert.equal(both[1].dir,-1);near(both[0].width,8);
 for(const [oneway,dir] of [["yes",1],["-1",-1]]){
  const list=entries(road({...tags,oneway,lanes:"1"},{t:"residential"}));
  assert.equal(list.length,1);assert.equal(list[0].dir,dir);near(list[0].lane,0);near(list[0].width,4);
  const seeds=P.trafficSpawnPlan(list,["avante"],c.FleetSpecs,[],[-20,-20,170,20],{x:0,z:0});
  assert.equal(seeds.length,1);near(seeds[0].z,0);assert.equal(seeds[0].t.dir,dir);
 }
 for(const patch of [{ambiguous:true},{ambiguous:undefined},{access:undefined},{access:"private"},
 {motorcar:"no"},{motor_vehicle:"destination"},{width:undefined},{width:"8;10"},{width:"8 ft"},
 {width:"31"},{width:"0"},{oneway:undefined},{oneway:"reversible"},{lanes:"3"},
 {junction:"roundabout"},{service:"parking_aisle"},{area:"yes"},{bridge:"yes"},{tunnel:"yes"}])
  assert.equal(entries(road({...tags,...patch})).length,0,JSON.stringify(patch));
 for(const extra of [{tu:1},{t:"footway"},{displayPath:[[150,0],[0,0]]},{p:[[0,0],[0,0]]},{traffic_tags:undefined}])
  assert.equal(entries(road(tags,extra)).length,0);
 assert.equal(entries(road({...tags,oneway:"yes",lanes:undefined})).length,0);
 assert.equal(entries(road({...tags,oneway:"-1",lanes:"2"})).length,0);
 assert.equal(P.trafficRoadEntries({prototype:true,r:[road()]}).length,0);
 assert.equal(P.trafficRoadEntries({r:[road()]}).length,0);
 assert.equal(entries(road({...tags,width:"10"}))[0].width,8);
 assert.equal(entries(road({...tags,width:"3"}))[0].width,3);
 console.log("OSM traffic metadata: explicit access, width, direction, one-way center and exclusion gates passed");
}

{
 const P=c.PRPG,tags={ambiguous:false,access:"yes",oneway:"no",width:"8",lanes:"2"};
 P.isMotorRoad=t=>t==="primary";P.roadWidth=()=>8;
 const road=(patch={},extra={})=>({t:"primary",p:[[0,0],[150,0]],traffic_tags:{...tags,...patch},...extra});
 const cases=[
  [road({}, {t:"footway"}),"not-motor-road"],[road({}, {tu:1}),"modified-path-or-tunnel"],
  [road({ambiguous:true}),"missing-or-ambiguous-tags"],[road({service:"parking_aisle"}),"special-road"],
  [road({access:undefined}),"missing-access"],[road({access:"private"}),"restricted-access"],
  [road({width:undefined}),"missing-width"],[road({width:"8 ft"}),"invalid-width"],[road({width:"31"}),"invalid-width"],
  [road({oneway:undefined}),"missing-direction"],[road({oneway:"reversible"}),"invalid-direction"],
  [road({lanes:"3"}),"lane-mismatch"],[road({}, {p:[[0,0],[0,0]]}),"invalid-polyline"]
 ];
 const D={prototype:false,r:[road(),...cases.map(x=>x[0])]};
 const review=P.trafficRoadReview(D),expected={};
 for(const [,reason] of cases)expected[reason]=(expected[reason]||0)+1;
 assert.equal(JSON.stringify(review.rejections),JSON.stringify(expected));
 assert.equal(review.entries.length,2);
 assert.equal(new Set(review.entries.map(e=>e.road)).size+Object.values(review.rejections).reduce((a,b)=>a+b,0),D.r.length);
 assert.equal(JSON.stringify(P.trafficRoadEntries(D)),JSON.stringify(review.entries));
 assert.equal(P.trafficRoadReview({prototype:true,r:D.r}).entries.length,0);
 console.log("Traffic review rejection accounting and fail-closed behavior passed");
}

{
 const P=c.PRPG;
 P.isMotorRoad=t=>["primary","secondary","tertiary","residential","service"].includes(t);
 P.roadWidth=t=>["primary","secondary","tertiary"].includes(t)?8:4;
 const make=(t="primary",traffic_tags={ambiguous:false},extra={})=>({t,p:[[0,0],[150,0]],traffic_tags,...extra});
 const inferred=make(),strict=make("residential",{ambiguous:false,access:"yes",width:"4",oneway:"yes",lanes:"1"});
 const rejects=[make("residential"),make("service"),make("primary",{ambiguous:true}),
  make("primary",{ambiguous:false,access:"private"}),make("primary",{ambiguous:false,motorcar:"no"}),
  make("primary",{ambiguous:false,oneway:"reversible"}),make("primary",{ambiguous:false,oneway:"yes"}),
  make("primary",{ambiguous:false,lanes:"1"}),make("primary",{ambiguous:false,width:"bad"}),
  make("primary",{ambiguous:false,bridge:"yes"}),make("primary",{ambiguous:false},{tu:1}),
  make("primary",{ambiguous:false},{displayPath:[[1,0],[150,0]]})];
 const D={prototype:false,r:[inferred,strict,...rejects]},snapshot=JSON.stringify(D);
 const audit=P.trafficSimulationReview(D);
 assert.equal(audit.entries.length,3);
 assert.equal(audit.entries[0].road,inferred);assert.equal(audit.entries[1].road,inferred);
 assert.equal(audit.entries[0].dir,1);assert.equal(audit.entries[1].dir,-1);near(audit.entries[0].width,8);
 assert.equal(audit.entries[2].road,strict);
 assert.equal(JSON.stringify(audit.assumptions),JSON.stringify({"simulated-access":1,"rendered-width":1,"simulated-two-way":1}));
 assert.equal(Object.values(audit.rejections).reduce((a,b)=>a+b,0),rejects.length);
 assert.equal(P.trafficRoadEntries(D).length,1);assert.equal(JSON.stringify(D),snapshot);
 const measured=make("secondary",{ambiguous:false,access:"yes",width:"6",oneway:"no",lanes:"2"});
 const reviewed=P.trafficSimulationReview({prototype:false,r:[measured]});
 near(reviewed.entries[0].width,6);assert.equal(Object.keys(reviewed.assumptions).length,0);
 assert.equal(P.trafficSimulationReview({prototype:true,r:[inferred]}).entries.length,0);
 console.log("Simulation-only through-road policy: assumptions, restrictions, strict invariance and provenance passed");
}

/* Donor moveSkids uses the same bounce-state friction for moving and parked cars. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[150,0]]};
 const entries=[{road,dir:1,width:8}];
 for(const airborne of [false,true]){
  const checked=[];
  const models={create:id=>({position:{x:0,y:0,z:0},rotation:{y:0},userData:{}}),occupant(){}};
  const pose={CAR:{},mul:()=>1,pose(g,x,z,yaw){Object.assign(g.position,{x,z});g.rotation.y=yaw;}};
  const w={D:{prototype:false},trafficRoads:entries,bounds:[-20,-20,170,20],solids:[],avatar:{position:{x:0,z:0}},scene:{add(){}}};
  const fleet=P.initTrafficFleet(w,[],models,pose,mesh=>{checked.push(mesh);return airborne;});
  const car=fleet.cars[0],q=car.traffic,x=q.x,z=q.z,yaw=q.yaw;
  // Isolate the lead body to exercise the actual fleet step without queue interactions.
  fleet.cars.splice(1);
  assert(fleet.detach(car,{vx:0,vz:8,spin:.5}));
  fleet.step(.05);
  const slow=1-(airborne?.22:5.5)*.05/8,travel=(1+slow)*.05*.5;
  assert.equal(checked.length,1);assert.equal(checked[0],car.g);
  near(q.x,x);near(q.z,z+8*travel);near(q.yaw,yaw+.5*travel);
  near(q.kick.vz,8*slow);
  // A true lost-motion collision still terminates the kick.
  w.solids=[{x0:x-10,x1:x+10,z0:q.z+car.radius+.001,z1:q.z+car.radius+2}];
  fleet.step(.05);
  assert.equal(q.kick,undefined);assert.equal(q.t.skidding,true);
  assert(P.canStand(q.x,q.z,car.radius,w.solids,w.bounds));
 }
 console.log("NPC airborne/ground donor friction and blocked skid passed");
}

/* OSM split-way continuation: donor arc progression without teleport. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[100,0]]};
 const next={t:"primary",p:[[200,0],[100,0]]};
 const spec={width:1.8,length:4.5},bounds=[-20,-20,220,30];
 for(const dir of [1,-1]){
  const from=dir===1?road:next,to=dir===1?next:road;
  const q=cruising(1,100,P.trafficRoute(from.p));
  q.road=from;q.curve=P.trafficRoute(from.p);q.id="avante";
  q.turnCheckedRoad=from;q.exitRetry=1.5;
  const pos=[q.x,q.z,q.yaw],entry={road:to,dir:-1,width:8};
  for(const bad of [{...entry,dir:1},{...entry,width:4},
   {...entry,road:{t:"primary",p:[[200,0],[100.01,0]]}},
   {...entry,road:{t:"primary",p:[[100,30],[100,0]]}},
   {...entry,road:{t:"primary",tu:true,p:to.p}},{...entry,road:from}])
   assert.equal(P.trafficContinue(q,[bad],spec,1,[],bounds),false);
  assert.equal(P.trafficContinue(q,[entry],spec,1,[{circle:true,x:q.x+dir*3,z:q.z,radius:.6}],bounds),false);
  assert.equal(q.road,from);assert.deepEqual([q.x,q.z,q.yaw],pos);
  assert.equal(q.turnCheckedRoad,from);near(q.exitRetry,1.5);
  assert(P.trafficContinue(q,[entry],spec,1,[],bounds));
  assert.equal(q.road,to);assert.equal(q.t.dir,-1);near(q.t.s,100);
  assert.equal(q.turnCheckedRoad,undefined);assert.equal(q.exitRetry,undefined);
  assert.deepEqual([q.x,q.z,q.yaw],pos);
  const step=P.trafficCruiseStep(q,q.curve,.1,1,[],bounds);
  assert.equal(step.state,"driving");near(step.distance,1);near(q.x,100+dir);
 }
 console.log("Connected OSM ways: both travel directions, reversed way order, blocked and disconnected continuation passed");
}

/* Donor distributed arc seeds, constrained to POSTECH's reviewed lane grid. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[300,0]]},bounds=[-20,-20,320,20];
 const specs=c.FleetSpecs,models=Array(6).fill("avante"),player={x:-15,z:0};
 for(const dir of [-1,1]){
  const entries=[{road,dir,width:8}];
  const seeds=P.trafficSpawnPlan(entries,models,specs,[],bounds,player);
  assert.equal(seeds.length,6);
  assert(seeds[0].t.s>240=== (dir===-1));
  assert((seeds[5].t.s-seeds[0].t.s)*dir>180);
  for(const q of seeds)assert(P.canStand(q.x,q.z,q.radius,[],bounds));
  const blocked={circle:true,x:seeds[0].x,z:seeds[0].z,radius:8};
  const fallback=P.trafficSpawnPlan(entries,models,specs,[blocked],bounds,player);
  assert.equal(fallback.length,6);
  assert(fallback.every(q=>P.canStand(q.x,q.z,q.radius,[blocked],bounds)));
 }
 console.log("Distributed directed traffic spawn and blocked preferred-slot fallback passed");
}

/* Optional candidate audit must not change any seed, obstacle or route policy. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[150,0]]};
 const entries=[{road:{...road,p:[[0,0],[20,0]]},dir:1,width:8},
  {road,dir:1,width:4},{road,dir:1,width:8}];
 const models=Array(6).fill("avante"),specs=c.FleetSpecs,bounds=[-20,-20,170,20],player={x:75,z:2.2};
 const solids=[{x0:0,x1:35,z0:-5,z1:5}],audit={};
 const snapshot=JSON.stringify({entries,solids,player});
 const normal=P.trafficSpawnPlan(entries,models,specs,solids,bounds,player);
 const audited=P.trafficSpawnPlan(entries,models,specs,solids,bounds,player,6,audit);
 assert.equal(JSON.stringify(normal),JSON.stringify(audited));
 assert.equal(JSON.stringify({entries,solids,player}),snapshot);
 assert.equal(audit.routes.length,3);assert.equal(audit.routes[0].reason,"short-route");
 assert(audit.routes[1].widthRejected>0);assert(audit.routes[2].playerRejected>0);
 assert(audit.routes[2].spawnBlocked>0);assert(audit.placed>0);
 assert.equal(audit.placed,audited.length);
 for(const a of audit.routes)assert.equal(a.candidates,a.playerRejected+a.spawnBlocked+a.bendRejected+a.sweepBlocked+a.placed);
 console.log("Spawn audit: exact candidate accounting and unchanged seeds passed");
}

/* Attribution is diagnostic only and may report overlapping causes. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[150,0]]};
 const entries=[{road,dir:1,width:8}],models=Array(6).fill("avante");
 const player={x:-100,z:-100},specs=c.FleetSpecs,bounds=[20,-20,130,20];
 const poly={x0:30,x1:44,z0:-5,z1:6,ring:[[30,-5],[44,-5],[44,6],[30,6]]};
 const other={x0:36,x1:58,z0:-5,z1:6};
 const parked={circle:true,x:65,z:2.2,radius:6};
 const solids=[poly,other,parked],audit={staticSolidCount:2};
 const original=P.trafficSpawnPlan(entries,models,specs,solids,bounds,player);
 const inspected=P.trafficSpawnPlan(entries,models,specs,solids,bounds,player,6,audit);
 assert.equal(JSON.stringify(original),JSON.stringify(inspected));
 const counts=audit.routes[0].spawnBlockReasons;
 assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),audit.routes[0].spawnBlocked);
 for(const name of ["bounds","map-polygon","map-other","parked","seeded"]){
  assert(Object.keys(counts).some(k=>k.split("+").includes(name)),name+" missing: "+JSON.stringify(counts));
 }
 assert(Object.keys(counts).some(k=>k.includes("map-polygon+map-other")));
 assert.equal(counts.unclassified,undefined);
 const invalid={staticSolidCount:4};
 P.trafficSpawnPlan(entries,models,specs,solids,bounds,player,6,invalid);
 assert.equal(invalid.routes[0].spawnBlockReasons,undefined);
 console.log("Spawn blockers: bounds, polygon, other map, parked and seeded attribution passed",JSON.stringify(counts));
}


/* Clip the donor route inputs to POSTECH's playable rectangle, not the map itself. */
{
 P.isMotorRoad=t=>t==="primary";
 const specs=c.FleetSpecs,models=["avante","cybertruck","pcx"],bounds=[0,0,120,100];
 const road={t:"primary",p:[[-300,50],[300,50]],traffic_tags:{ambiguous:false}};
 const entries=[{road,dir:1,width:8},{road,dir:-1,width:8}];
 const snapshot=JSON.stringify(entries),clipped=P.trafficPlayableEntries(entries,bounds,models,specs);
 assert.equal(clipped.length,2);assert.equal(clipped[0].road,clipped[1].road);
 assert.equal(clipped[0].sourceRoad,road);assert.equal(JSON.stringify(entries),snapshot);
 const p=clipped[0].road.p;assert(p[0][0]>5&&p[1][0]<115);
 near(p[0][1],50);near(p[1][1],50);
 const audit={staticSolidCount:0};
 const seeds=P.trafficSpawnPlan(clipped,Array(8).fill("avante"),specs,[],bounds,{x:60,z:90},6,audit);
 assert.equal(seeds.length,6);assert(audit.routes.every(a=>!a.spawnBlockReasons.bounds));
 for(const q of seeds)assert(P.canStand(q.x,q.z,q.radius,[],bounds));
 const inside={t:"primary",p:[[20,20],[90,20]]},e={road:inside,dir:1,width:8};
 assert.equal(P.trafficPlayableEntries([e],bounds,models,specs)[0],e);
 const split={t:"primary",p:[[20,20],[140,20],[140,80],[20,80]]};
 const f=P.trafficPlayableEntries([{road:split,dir:1,width:8}],bounds,models,specs);
 assert.equal(f.length,2);assert(f[0].road.p.every(p=>p[1]===20));assert(f[1].road.p.every(p=>p[1]===80));
 assert(f.every(e=>e.sourceRoad===split));
 const tangent={t:"primary",p:[[-40,-40],[-20,-20]]};
 assert.equal(P.trafficPlayableEntries([{road:tangent,dir:1,width:8}],bounds,models,specs).length,0);
 assert.equal(P.trafficPlayableEntries(entries,[0,0,1,1],models,specs).length,0);
 assert.equal(P.trafficPlayableEntries(entries,[0,0,NaN,100],models,specs).length,0);
 assert.equal(P.trafficPlayableEntries(entries,bounds,[],specs).length,0);
 // Directed lane positions and vehicle envelope stay in bounds along every clipped segment.
 for(const q of clipped)for(const id of models){
  const s=specs[id],lane=id==="pcx"?3.4:2.2,r=Math.hypot(s.length/2,s.width/2)+.1;
  if(lane+s.width/2+.2>q.width/2)continue;
  const curve=P.trafficRoute(q.road.p);
  for(let d=0;d<=curve.len;d+=.25){
   const a=curve.at(d);assert(P.canStand(a.x-a.dz*q.dir*lane,a.z+a.dx*q.dir*lane,r,[],bounds));
  }
 }
 console.log("Playable clipping: original identity, split fragments, bidirectional safe envelopes and six seeds passed");
}

/* Exact OSM bend positions must not depend on previous lane queries.
 * The donor's forward cursor chooses the incoming segment at a vertex. */
{
 const points=[[0,0],[10,0],[10,20],[30,20]],curve=P.trafficRoute(points);
 for(const [s,expected] of [[10,{x:10,z:0,dx:1,dz:0}],[30,{x:10,z:20,dx:0,dz:1}]]){
  for(const prior of [0,s-.01,s,s+.01,curve.len]){
   curve.at(prior);
   const p=curve.at(s);
   for(const k of Object.keys(expected))near(p[k],expected[k]);
   for(const dir of [-1,1]){
    const lane=cruising(dir,s,curve);
    curve.at(curve.len);
    const repeat=cruising(dir,s,curve);
    near(lane.x,repeat.x);near(lane.z,repeat.z);near(lane.yaw,repeat.yaw);
   }
  }
 }
 console.log("Exact OSM vertices: query-order-independent position and directed lane tangent passed");
}


/* Distribute donor seeds across independent, eligible POSTECH road fragments. */
{
 P.isMotorRoad=t=>t==="primary";
 const roads=[0,40,80].map(z=>({t:"primary",p:[[0,z],[300,z]]}));
 const entries=roads.flatMap(road=>[1,-1].map(dir=>({road,dir,width:8})));
 const bounds=[-20,-20,320,100],player={x:-15,z:-15},models=Array(6).fill("avante");
 const snapshot=JSON.stringify(entries),audit={};
 const plan=solids=>P.trafficSpawnPlan(entries,models,c.FleetSpecs,solids,bounds,player,6,audit);
 const seeds=plan([]);
 assert.equal(seeds.length,6);
 assert.deepEqual(roads.map(road=>seeds.filter(q=>q.road===road).length),[2,2,2]);
 for(let i=0;i<seeds.length;i++)assert.equal(seeds[i].t.dir,i%2?1:-1);
 assert.equal(JSON.stringify(seeds),JSON.stringify(P.trafficSpawnPlan(entries,models,c.FleetSpecs,[],bounds,player)));
 const wall={x0:-1,x1:301,z0:34,z1:46};
 const fallback=plan([wall]);
 assert.equal(fallback.length,6);
 assert.deepEqual(roads.map(road=>fallback.filter(q=>q.road===road).length),[3,0,3]);
 for(const q of fallback)assert(P.canStand(q.x,q.z,q.radius,[wall],bounds));
 assert.equal(JSON.stringify(entries),snapshot);
 console.log("Multi-road distribution: balanced eligible fragments, blocked-road fallback, donor directions and audit invariance passed");
}

/* OSM short split ways: donor continuous arc, no gap or teleport. */
{
 P.isMotorRoad=t=>t==="primary";
 const road=(a,b)=>({t:"primary",p:[[a,0],[b,0]]});
 const a=road(0,100),b=road(100,103.5),d=road(103.5,105.75),e=road(105.75,150);
 const spec={width:1.8,length:4.5},bounds=[-20,-20,180,20];
 const entries=[a,b,d,e].flatMap(road=>[1,-1].map(dir=>({road,dir,width:8})));
 for(const dir of [1,-1]){
  const seq=dir===1?[a,b,d,e]:[e,d,b,a];
  const curve=P.trafficRoute(seq[0].p),q=cruising(dir,dir===1?curve.len:0,curve);
  q.road=seq[0];q.curve=curve;q.id="avante";
  for(const next of seq.slice(1)){
   const before=[q.x,q.z,q.yaw],end=dir===1?next.p[1][0]:next.p[0][0];
   const block={circle:true,x:end,z:dir*2.2,radius:.1};
   if(P.trafficRoute(next.p).len<6){
    assert.equal(P.trafficContinue(q,entries,spec,.4,[block],bounds),false);
    assert.equal(q.road,seq[seq.indexOf(next)-1]);assert.deepEqual([q.x,q.z,q.yaw],before);
   }
   assert(P.trafficContinue(q,entries,spec,.4,[],bounds));
   assert.equal(q.road,next);assert.deepEqual([q.x,q.z,q.yaw],before);
   let result;
   for(let i=0;i<200;i++){
    const x=q.x,z=q.z;
    result=P.trafficCruiseStep(q,q.curve,.1,.4,[],bounds);
    assert(Math.hypot(q.x-x,q.z-z)<=1+1e-7);
    if(result.state==="endpoint")break;
   }
   assert.equal(result.state,"endpoint");near(q.x,end);near(q.z,dir*2.2);
  }
 }
 const short=road(100,103.5),long=road(100,160);
 for(const order of [[short,long],[long,short]]){
  const curve=P.trafficRoute(a.p),q=cruising(1,curve.len,curve);
  q.road=a;q.curve=curve;q.id="avante";
  assert(P.trafficContinue(q,order.map(road=>({road,dir:1,width:8})),spec,.4,[],bounds));
  assert.equal(q.road,long);
 }
 console.log("Short split-way continuation: fractional endpoints, obstacle rejection, both directions, longer tie passed");
}

/* Clipped short ways must remain available for continuation, never for seeds. */
{
 P.isMotorRoad=t=>t==="primary";
 const specs=c.FleetSpecs,models=["avante"],spec=specs.avante,bounds=[0,0,120,100];
 const full={t:"primary",p:[[-20,50],[100,50]]};
 const edge=P.trafficPlayableEntries([{road:full,dir:1,width:8}],bounds,models,specs)[0].road.p[0][0];
 const join=edge+3.5,short={t:"primary",p:[[-20,50],[join,50]]};
 const long={t:"primary",p:[[join,50],[100,50]]};
 const tiny={t:"primary",p:[[-20,70],[edge+.5,70]]};
 const inputs=[short,long,tiny].flatMap(road=>[1,-1].map(dir=>({road,dir,width:8})));
 const snapshot=JSON.stringify(inputs),entries=P.trafficPlayableEntries(inputs,bounds,models,specs);
 const split=entries.filter(e=>e.sourceRoad===short);
 assert.equal(split.length,2);assert.equal(split[0].road,split[1].road);
 near(P.trafficRoute(split[0].road.p).len,3.5);
 assert(!entries.some(e=>e.sourceRoad===tiny));
 assert.equal(P.trafficSpawnPlan(split,models,specs,[],bounds,{x:100,z:90}).length,0);
 const radius=Math.hypot(spec.length/2,spec.width/2)+.1;
 for(const dir of [1,-1]){
  const from=dir===1?split[0].road:long,to=dir===1?long:split[0].road;
  const curve=P.trafficRoute(from.p),q=cruising(dir,dir===1?curve.len:0,curve);
  q.road=from;q.curve=curve;q.id="avante";
  const pos=[q.x,q.z,q.yaw];
  assert(P.trafficContinue(q,entries,spec,radius,[],bounds));
  assert.equal(q.road,to);assert.deepEqual([q.x,q.z,q.yaw],pos);
  let result;
  for(let i=0;i<200;i++){
   const x=q.x,z=q.z;
   result=P.trafficCruiseStep(q,q.curve,.1,radius,[],bounds);
   assert(Math.hypot(q.x-x,q.z-z)<=1+1e-7);
   assert(P.canStand(q.x,q.z,radius,[],bounds));
   if(result.state==="endpoint")break;
  }
  assert.equal(result.state,"endpoint");near(q.x,dir===1?100:edge);
 }
 assert.equal(JSON.stringify(inputs),snapshot);
 console.log("Short clipped fragments: preserved connectivity, no short seeds, sub-metre rejection and safe bidirectional cruise passed");
}

/* Class-level eligibility audit counts ways, not directional entries.
 * This diagnostic never changes the strict or fictional simulation policies. */
{
 P.isMotorRoad=t=>["primary","secondary","residential","service"].includes(t);
 P.roadWidth=t=>t==="residential"?4:8;
 const road=(t,tags)=>({t,p:[[0,0],[100,0]],traffic_tags:tags});
 const D={prototype:false,r:[
  road("primary",{ambiguous:false}),
  road("primary",{ambiguous:false,access:"private"}),
  road("secondary",{ambiguous:true}),
  road("residential",{ambiguous:false,access:"yes",width:"4",oneway:"yes",lanes:"1"}),
  road("residential",{ambiguous:false}),road("footway",{ambiguous:false}),null
 ]},before=JSON.stringify(D),review=P.trafficSimulationReview(D);
 const {byType}=review,sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
 assert.equal(byType.primary.roads,2);assert.equal(byType.primary.simulatedRoads,1);
 assert.equal(byType.primary.directions,2);assert.equal(byType.primary.rejections["restricted-access"],1);
 assert.equal(byType.secondary.rejections["missing-or-ambiguous-tags"],1);
 assert.equal(byType.residential.strictRoads,1);assert.equal(byType.residential.directions,1);
 assert.equal(byType.residential.rejections["outside-through-road-scope"],1);
 assert.equal(byType.footway.rejections["outside-through-road-scope"],1);
 assert.equal(byType["(missing)"].roads,1);
 assert.equal(Object.values(byType).reduce((n,x)=>n+x.roads,0),D.r.length);
 assert.equal(Object.values(byType).reduce((n,x)=>n+x.directions,0),review.entries.length);
 for(const x of Object.values(byType))assert.equal(x.roads,x.strictRoads+x.simulatedRoads+sum(x.rejections));
 for(const [k,v] of Object.entries(review.rejections))assert.equal(Object.values(byType).reduce((n,x)=>n+(x.rejections[k]||0),0),v);
 for(const [k,v] of Object.entries(review.assumptions))assert.equal(Object.values(byType).reduce((n,x)=>n+(x.assumptions[k]||0),0),v);
 assert.equal(JSON.stringify(D),before);
 assert.equal(Object.keys(P.trafficSimulationReview({prototype:true,r:D.r}).byType).length,0);
 console.log("Traffic eligibility by road type: strict/simulated/rejected way and direction accounting passed");
}

/* Donor lane subset on simplified multi-lane through ribbons. */
{
 P.isMotorRoad=t=>["primary","secondary","tertiary","service"].includes(t);
 P.roadWidth=()=>8;
 const tags={ambiguous:false,access:"yes",width:"8",oneway:"no"};
 const road=(patch={},t="primary")=>({t,p:[[0,0],[150,0]],traffic_tags:{...tags,...patch}});
 for(const lanes of ["4","6","8"]){
  const r=road({lanes}),D={prototype:false,r:[r]},snapshot=JSON.stringify(D);
  const review=P.trafficSimulationReview(D);
  assert.equal(P.trafficRoadEntries(D).length,0);
  assert.equal(review.entries.length,2);
  assert.equal(review.assumptions["simulated-lane-subset"],1);
  assert(review.entries.every(e=>e.road===r&&e.lane===undefined));
  assert.equal(JSON.stringify(D),snapshot);
  const plan=P.trafficSpawnPlan(review.entries,["avante","tucson"],c.FleetSpecs,[],[-20,-20,170,20],{x:0,z:0});
  assert.equal(plan.length,2);
  for(const q of plan)near(q.z,q.t.dir*2.2);
 }
 for(const [oneway,dir] of [["yes",1],["-1",-1]])for(const lanes of ["2","3","4","8"]){
  const r=road({oneway,lanes}),D={prototype:false,r:[r]},review=P.trafficSimulationReview(D);
  assert.equal(P.trafficRoadEntries(D).length,0);
  assert.equal(review.entries.length,1);
  assert.equal(review.entries[0].dir,dir);
  assert.equal(review.entries[0].lane,undefined);
  const plan=P.trafficSpawnPlan(review.entries,["avante"],c.FleetSpecs,[],[-20,-20,170,20],{x:0,z:0});
  assert.equal(plan.length,1);near(plan[0].z,dir*2.2);
 }
 for(const patch of [{lanes:"1"},{lanes:"3"},{lanes:"5"},{lanes:"4;2"},{lanes:"9"},
  {lanes:"4",access:"private"},{lanes:"4",ambiguous:true},{lanes:"4",bridge:"yes"},
  {lanes:"4",oneway:"reversible"},{oneway:"yes",lanes:undefined}]){
  assert.equal(P.trafficSimulationReview({prototype:false,r:[road(patch)]}).entries.length,0);
 }
 assert.equal(P.trafficSimulationReview({prototype:false,r:[road({lanes:"4"},"service")]}).entries.length,0);
 const narrow=P.trafficSimulationReview({prototype:false,r:[road({lanes:"4",width:"4"})]}).entries;
 assert.equal(P.trafficPlayableEntries(narrow,[-20,-20,170,20],["avante"],c.FleetSpecs).length,0);
 const inferred=P.trafficSimulationReview({prototype:false,r:[road({lanes:"4",oneway:undefined})]});
 assert.equal(inferred.entries.length,2);assert.equal(inferred.assumptions["simulated-two-way"],1);
 console.log("Multi-lane simulation subset, direction, provenance, strict and width gates passed");
}

/* Shared straight OSM endpoints with different donor lane offsets. */
{
 P.isMotorRoad=t=>t==="primary";
 const spec={width:1.8,length:4.5},bounds=[-30,-30,230,30],radius=.4;
 const west={t:"primary",p:[[0,0],[100,0]]},east={t:"primary",p:[[100,0],[200,0]]};
 for(const dir of [1,-1])for(const fromLane of [0,2.2,3.4]){
  const toLane=fromLane===0?2.2:0,id=fromLane===3.4?"pcx":"avante";
  const from=dir===1?west:east,to=dir===1?east:west;
  const curve=P.trafficRoute(from.p),s=dir===1?curve.len:0;
  const q={id,road:from,curve,x:100,z:dir*fromLane,yaw:dir*Math.PI/2,t:{s,dir,lane:fromLane,v:10}};
  const entry={road:to,dir,width:12,...(toLane===0?{lane:0}:{})};
  const before=JSON.stringify(q.t);
  const obstacle={circle:true,x:100+3*dir,z:dir*(fromLane+toLane)/2,radius:.5};
  assert.equal(P.trafficContinue(q,[entry],spec,radius,[obstacle],bounds),false);
  assert.equal(JSON.stringify(q.t),before);assert.equal(q.road,from);
  for(const bad of [
   {...entry,dir:-dir},{...entry,width:3},
   {...entry,road:{t:"primary",p:dir===1?[[100,0],[105,0]]:[[95,0],[100,0]]}},
   {...entry,road:{t:"primary",p:dir===1?[[100,0],[102,0],[103,2],[200,2]]:[[0,2],[97,2],[98,0],[100,0]]}}
  ])assert.equal(P.trafficContinue(q,[bad],spec,radius,[],bounds),false);
  const pos=[q.x,q.z,q.yaw];
  assert(P.trafficContinue(q,[entry],spec,radius,[],bounds));
  assert.deepEqual([q.x,q.z,q.yaw],pos);assert.equal(q.road,to);
  assert.equal(q.t.lane,toLane);assert(q.cruiseTarget);
  const nearBlock={circle:true,x:100+dir*.7,z:dir*(fromLane+(toLane-fromLane)*.7/6),radius:.25};
  assert.equal(P.trafficCruiseStep(q,q.curve,.1,radius,[nearBlock],bounds).state,"blocked");
  assert.deepEqual([q.x,q.z,q.yaw],pos);
  for(let i=0;i<30&&q.cruiseTarget;i++){
   const x=q.x,z=q.z;
   assert.equal(P.trafficCruiseStep(q,q.curve,.1,radius,[],bounds).state,"driving");
   assert(Math.hypot(q.x-x,q.z-z)<=1+1e-7);
   assert((q.x-x)*dir>=0);
   assert(P.canStand(q.x,q.z,radius,[],bounds));
  }
  assert.equal(q.cruiseTarget,undefined);near(q.x,100+6*dir);near(q.z,dir*toLane);
  near(q.t.s,dir===1?6:94);
  assert.equal(P.trafficCruiseStep(q,q.curve,.1,radius,[],bounds).state,"driving");
  near(q.x,100+7*dir);near(q.z,dir*toLane);
 }
 console.log("Center/offset lane transitions: both directions, swept diagonal, dynamic blockers, no teleport and width/bend rejection passed");
}

/* Junction diagnostics are opt-in; instrumented and normal selection agree. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[100,0]]};
 const straight={t:"primary",p:[[100,0],[200,0]]};
 const wrong={t:"primary",p:[[100,0],[100,100]]};
 const disconnected={t:"primary",p:[[101,0],[200,0]]};
 const curve=P.trafficRoute(road.p),spec={width:1.8,length:4.5};
 const bounds=[-20,-20,220,120],radius=.4;
 const make=()=>({id:"avante",road,curve,x:100,z:2.2,yaw:Math.PI/2,t:{s:100,dir:1,lane:2.2,v:10}});
 const e=(road,extra={})=>({road,dir:1,width:10,...extra});
 const entries=[e(road),e(disconnected),e(wrong),e(straight,{width:3}),e(straight)];
 const q=make(),plain=make(),audit={};
 assert(P.trafficContinue(q,entries,spec,radius,[],bounds,audit));
 assert(P.trafficContinue(plain,entries,spec,radius,[],bounds));
 assert.equal(JSON.stringify(q),JSON.stringify(plain));
 assert.equal(JSON.stringify(audit),JSON.stringify({"ineligible-entry":1,"disconnected-endpoint":1,"heading-mismatch":1,"narrow-lane":1,"safe-continuation":1}));
 const blocked=make(),report={};
 assert.equal(P.trafficContinue(blocked,[e(straight)],spec,radius,[{circle:true,x:103,z:2.2,radius:.5}],bounds,report),false);
 assert.equal(report["blocked-continuation"],1);assert.equal(blocked.road,road);
 const transition=make(),report2={};
 assert(P.trafficContinue(transition,[e(straight,{lane:0})],spec,radius,[],bounds,report2));
 assert.equal(report2["safe-transition"],1);
 console.log("Optional junction audit preserves route decisions and attributes rejected candidates");
}

/* Shared shallow OSM bend: rotate the same donor offset without a jump. */
{
 P.isMotorRoad=t=>t==="primary";
 const bounds=[-200,-200,200,200];
 for(const id of ["avante","pcx"])for(const dir of [1,-1])for(const sign of [-1,1]){
  const spec=c.FleetSpecs[id],radius=Math.hypot(spec.length/2,spec.width/2)+.1;
  const lane=id==="pcx"?3.4:2.2,angle=sign*8*Math.PI/180,nx=Math.cos(angle),nz=Math.sin(angle);
  const from={t:"primary",p:[[-60,0],[0,0]]},to={t:"primary",p:[[0,0],[60*nx,60*nz]]};
  if(dir===-1){from.p.reverse();to.p.reverse();}
  const curve=P.trafficRoute(from.p),s=dir===1?curve.len:0;
  const make=()=>({id,road:from,curve,x:0,z:lane,yaw:Math.PI/2,t:{s,dir,lane,v:10}});
  const e={road:to,dir,width:12},target={x:6*nx-nz*lane,z:6*nz+nx*lane};
  const q=make(),pos=[q.x,q.z,q.yaw],report={};
  assert(P.trafficContinue(q,[e],spec,radius,[],bounds,report),"shallow same-lane bend must continue");
  assert.equal(q.road,to);assert.deepEqual([q.x,q.z,q.yaw],pos);
  assert.equal(report["safe-transition"],1);assert(q.cruiseTarget);
  const blocker={circle:true,x:target.x,z:target.z,radius:.1};
  const blocked=make(),audit={};
  assert.equal(P.trafficContinue(blocked,[e],spec,radius,[blocker],bounds,audit),false);
  assert.equal(blocked.road,from);assert.equal(audit["blocked-transition"],1);
  const orient=p=>dir===1?p:p.reverse();
  for(const bad of [
   {...e,road:{t:"primary",p:orient([[0,0],[3*nx,3*nz]])}},
   {...e,lane:0},{...e,width:3},
   {...e,road:{t:"primary",p:orient([[0,0],[3*nx,3*nz],[30,15]])}},
   {...e,road:{t:"primary",p:orient([[0,0],[30,30]])}}
  ])assert.equal(P.trafficContinue(make(),[bad],spec,radius,[],bounds),false);
  const k=(radius+.5)/Math.hypot(target.x,target.z-lane);
  const movingBlock={circle:true,x:target.x*k,z:lane+(target.z-lane)*k,radius:.1};
  assert.equal(P.trafficCruiseStep(q,q.curve,.1,radius,[movingBlock],bounds).state,"blocked");
  assert.deepEqual([q.x,q.z,q.yaw],pos);
  for(let i=0;i<30&&q.cruiseTarget;i++){
   const x=q.x,z=q.z;
   assert.equal(P.trafficCruiseStep(q,q.curve,.1,radius,[],bounds).state,"driving");
   assert(Math.hypot(q.x-x,q.z-z)<=1+1e-7);
   assert((q.x-x)*nx+(q.z-z)*nz>=-1e-8);
   assert(P.canStand(q.x,q.z,radius,[],bounds));
  }
  assert.equal(q.cruiseTarget,undefined);near(q.x,target.x);near(q.z,target.z);
  near(q.t.s,dir===1?6:q.curve.len-6);
  assert.equal(P.trafficCruiseStep(q,q.curve,.1,radius,[],bounds).state,"driving");
 }
 console.log("Shallow same-lane seam: Avante/PCX, both way orientations and bend signs, swept blockers and bounded travel passed");
}

/* Prefer a collision-checked continuation to a dead end; retain donor
 * direction, safe seed spacing and fallback when no connected seed fits. */
{
 P.isMotorRoad=t=>t==="primary";
 const bounds=[-20,-20,140,70],player={x:-15,z:-15},specs=c.FleetSpecs;
 for(const dir of [1,-1])for(const id of ["avante","pcx"]){
  const dead={t:"primary",p:[[0,0],[100,0]]};
  const road={t:"primary",p:dir===1?[[0,40],[100,40]]:[[100,40],[0,40]]};
  const next={t:"primary",p:dir===1?[[100,40],[120,40]]:[[120,40],[100,40]]};
  const entries=[{road:dead,dir:-1,width:12},{road,dir,width:12},{road:next,dir,width:12}];
  const before=JSON.stringify(entries),models=[id],lane=id==="pcx"?3.4:2.2;
  const plan=solids=>P.trafficSpawnPlan(entries,models,specs,solids,bounds,player);
  const preferred=plan([]);
  assert.equal(preferred.length,1);assert.equal(preferred[0].road,road);
  assert.equal(preferred[0].t.dir,dir);
  const seamBlock={circle:true,x:106,z:40+lane,radius:.5};
  assert.equal(plan([seamBlock])[0].road,dead);
  const spawnBlock={x0:-1,x1:95,z0:34,z1:46};
  assert.equal(plan([spawnBlock])[0].road,dead);
  const disconnected=entries.slice(0,2);
  assert.equal(P.trafficSpawnPlan(disconnected,models,specs,[],bounds,player)[0].road,dead);
  assert.equal(JSON.stringify(entries),before);
 }
 console.log("Connected spawn preference: both orientations, model offsets, short connector, blocked seam and safe fallback passed");
}

/* A one-seam route can still strand traffic. Use the existing continuation
 * decision twice, without weakening geometry or changing donor motion. */
{
 P.isMotorRoad=t=>t==="primary";
 const bounds=[-30,-30,180,100],player={x:-20,z:-20},specs=c.FleetSpecs;
 for(const dir of [1,-1])for(const id of ["avante","pcx"]){
  const road=(a,b,z)=>({t:"primary",p:dir===1?[[a,z],[b,z]]:[[b,z],[a,z]]});
  const short=road(0,100,0),dead=road(100,120,0);
  const long=road(0,100,40),middle=road(100,120,40),tail=road(120,140,40);
  const entries=[short,dead,long,middle,tail].map(road=>({road,dir,width:12}));
  const before=JSON.stringify(entries),lane=id==="pcx"?3.4:2.2;
  const plan=solids=>P.trafficSpawnPlan(entries,[id],specs,solids,bounds,player);
  assert.equal(plan([])[0].road,long);
  const blocker={circle:true,x:126,z:40+lane,radius:.5};
  assert.equal(plan([blocker])[0].road,short);
  assert.equal(JSON.stringify(entries),before);
 }
 console.log("Two-seam spawn preference: both way orientations, car/PCX, blocked second seam and single-seam fallback passed");
}

/* Donor reversal destination review must not move or turn the body. */
{
 P.isMotorRoad=t=>t==="primary";
 const spec=c.FleetSpecs.avante,radius=Math.hypot(spec.length/2,spec.width/2)+.1;
 const bounds=[-30,-30,130,50];
 for(const dir of [1,-1]){
  const road={osm:1,t:"primary",p:[[0,0],[100,0]],traffic_tags:{oneway:"no"}};
  const curve=P.trafficRoute(road.p),s=dir===1?curve.len:0,x=dir===1?100:0;
  const q={id:"avante",road,curve,x,z:2.2*dir,yaw:dir*Math.PI/2,t:{dir,s,lane:2.2,v:10}};
  const turn={osm:2,t:"primary",p:[[x,0],[x,30]]};
  const remote={osm:3,t:"primary",p:[[x+2,0],[x+2,30]]};
  const entries=[{road,dir,width:10},{road,dir:-dir,width:10},
   {road:turn,dir:1,width:10},{road:remote,dir:1,width:10}];
  const before=JSON.stringify([q,entries]);
  const review=P.trafficEndpointReview(q,entries,spec,radius,[],bounds);
  assert.equal(review.candidates.length,2);
  const reverse=review.candidates.find(e=>e.sameRoad);
  near(reverse.headingDegrees,180);near(reverse.laneGap,4.4);
  assert(reverse.widthFits&&reverse.targetClear&&reverse.straightSweepClear);
  near(review.candidates.find(e=>!e.sameRoad).headingDegrees,90);
  const obstacle={circle:true,x,z:0,radius:.2};
  const blocked=P.trafficEndpointReview(q,entries,spec,.4,[obstacle],bounds).candidates.find(e=>e.sameRoad);
  assert(blocked.targetClear);assert.equal(blocked.straightSweepClear,false);
  assert.equal(P.trafficEndpointReview(q,[entries[0]],spec,radius,[],bounds).candidates.length,0);
  const source={...road,p:[[-50,0],[150,0]]};
  const clipped=P.trafficEndpointReview(q,entries.map(e=>e.road===road?{...e,sourceRoad:source}:e),spec,radius,[],bounds);
  assert(clipped.clipped&&clipped.candidates.find(e=>e.sameRoad).clipped);
  assert.equal(JSON.stringify([q,entries]),before);
 }
 assert.equal(P.trafficEndpointReview(null,[],spec,radius,[],bounds),null);
 console.log("Endpoint review: both orientations, 4.4m donor jump, perpendicular candidate, swept blocker and clipped provenance passed");
}

/* Gwanak steering-limited, swept arc candidate; review only, no route swap. */
vm.runInContext(fs.readFileSync("fleet-adapter.js","utf8"),c);
{
 P.isMotorRoad=t=>t==="primary";
 const spec=c.FleetSpecs.avante,radius=Math.hypot(spec.length/2,spec.width/2)+.1,bounds=[-100,-100,100,100];
 for(const dir of [1,-1])for(const sign of [1,-1])for(const degrees of [87.47,90]){
  const angle=sign*degrees*Math.PI/180;
  const from={t:"primary",p:[[-60,0],[0,0]]},to={t:"primary",p:[[0,0],[60*Math.cos(angle),60*Math.sin(angle)]]};
  if(dir===-1){from.p.reverse();to.p.reverse();}
  const curve=P.trafficRoute(from.p),q={id:"avante",road:from,curve,x:0,z:2.2,yaw:Math.PI/2,t:{s:dir===1?curve.len:0,dir,lane:2.2,v:10}};
  const entry={road:to,dir,width:18},entries=[{road:from,dir,width:18},entry];
  const before=JSON.stringify([q,entries]);
  const plan=P.trafficTurnPlan(q,entry,18,spec,radius,[],bounds);
  assert(plan,"wide turn rejected");
  const first=plan.points[0],last=plan.points.at(-1),a=curve.at(plan.startS),b=P.trafficRoute(to.p).at(plan.endS);
  assert(Math.hypot(first[0]-(a.x-a.dz*dir*2.2),first[1]-(a.z+a.dx*dir*2.2))<1e-6);
  assert(Math.hypot(last[0]-(b.x-b.dz*dir*2.2),last[1]-(b.z+b.dx*dir*2.2))<1e-6);
  assert(plan.radius>=4/Math.abs(P.vehicleHeading(0,1,4,1,spec)));
  for(let i=1;i<plan.points.length;i++){
   assert(Math.hypot(plan.points[i][0]-plan.points[i-1][0],plan.points[i][1]-plan.points[i-1][1])<=.2+1e-7);
   assert(P.canStand(...plan.points[i],radius,[],bounds));
  }
  const diagnostic=P.trafficEndpointReview(q,entries,spec,radius,[],bounds);
  assert(diagnostic.candidates[0].turnPlan);
  assert.equal(diagnostic.candidates[0].turnPlan.radius,plan.radius);
  assert.equal(P.trafficTurnPlan(q,entry,18,spec,radius,[{x0:-100,x1:100,z0:-100,z1:100}],bounds),null);
  assert.equal(P.trafficTurnPlan(q,{...entry,width:3},18,spec,radius,[],bounds),null);
  assert.equal(P.trafficTurnPlan(q,{...entry,road:{t:"primary",p:[[1,1],[60,60]]}},18,spec,radius,[],bounds),null);
  assert.equal(P.trafficTurnPlan(q,entry,18,spec,radius,[],[-1,-1,1,1]),null);
  assert.equal(P.trafficTurnPlan(q,{road:from,dir:-dir,width:18},18,spec,radius,[],bounds),null);
  assert.equal(JSON.stringify([q,entries]),before);
 }
 console.log("Turn fillet review: 87.47/90 degrees, both turn signs and orientations, donor steering radius, collision/bounds/width/connectivity and no mutation passed");
}

/* Attribute a clear fillet's dynamic obstruction to individual local bodies,
 * using the same donor collision circles as runtime. No route or pose mutation. */
{
 P.isMotorRoad=t=>t==="primary";
 const spec=c.FleetSpecs.avante,radius=Math.hypot(spec.length/2,spec.width/2)+.1,bounds=[-100,-100,100,100];
 for(const dir of [1,-1])for(const sign of [1,-1]){
  const from={t:"primary",p:[[-60,0],[0,0]]},to={t:"primary",p:[[0,0],[0,60*sign]]};
  if(dir===-1){from.p.reverse();to.p.reverse();}
  const curve=P.trafficRoute(from.p),q={id:"avante",road:from,curve,x:0,z:2.2,yaw:Math.PI/2,t:{s:dir===1?curve.len:0,dir,lane:2.2,v:10}};
  const plan=P.trafficTurnPlan(q,{road:to,dir,width:18},18,spec,radius,[],bounds);
  assert(plan);
  const car=(p,heading=0)=>({g:{position:{x:p[0],z:p[1]}},heading,radius,visual:{spec}});
  const own=car(plan.points[0]),parked=car(plan.points[Math.floor(plan.points.length/2)]),far=car([-80,-80]);
  const tail=car(plan.points.at(-1),Math.PI/2),cars=[own,parked,far,tail];
  const before=JSON.stringify([q,plan.points,cars]);
  const hits=P.trafficTurnBlockers(plan,cars,own,radius,bounds);
  assert(hits);assert.equal(JSON.stringify(hits.map(h=>h.index)),"[1,3]");
  assert(hits.every(h=>Number.isInteger(h.sample)&&h.sample>=0&&h.sample<plan.points.length));
  assert.equal(JSON.stringify(P.trafficTurnBlockers(plan,[own,far],own,radius,bounds)),"[]");
  assert.equal(P.trafficTurnBlockers(plan,[{g:{position:{x:NaN,z:0}},radius}],null,radius,bounds),null);
  assert.equal(P.trafficTurnBlockers(plan,[],null,radius,[-1,-1,1,1]),null);
  assert.equal(JSON.stringify([q,plan.points,cars]),before);
 }
 console.log("Turn blocker review: both directions and signs, donor envelopes, self-exclusion, multiple blockers, invalid inputs and no mutation passed");
}

/* Live turn adapter: approach, yield, resume, and swap only after exit. */
{
 P.isMotorRoad=t=>t==="primary";
 const spec=c.FleetSpecs.avante,radius=Math.hypot(spec.length/2,spec.width/2)+.1,bounds=[-100,-100,100,100];
 for(const dir of [1,-1])for(const sign of [1,-1]){
  const from={t:"primary",p:[[-60,0],[0,0]]},to={t:"primary",p:[[0,0],[0,60*sign]]};
  if(dir===-1){from.p.reverse();to.p.reverse();}
  const curve=P.trafficRoute(from.p),s=dir===1?40:20;
  const q={id:"avante",road:from,curve,x:-20,z:2.2,yaw:Math.PI/2,t:{s,dir,lane:2.2,v:10}};
  const entries=[{road:from,dir,width:18},{road:to,dir,width:18}];
  const straight={t:"primary",p:dir===1?[[0,0],[60,0]]:[[60,0],[0,0]]};
  assert.equal(P.trafficSelectTurn(q,[...entries,{road:straight,dir,width:18}],spec,radius,[],bounds),null);
  q.turn=P.trafficSelectTurn(q,entries,spec,radius,[],bounds);assert(q.turn);
  const plan=q.turn.plan;
  for(let i=0;i<300&&Math.abs(q.t.s-plan.startS)>1e-7;i++){
   const x=q.x,z=q.z;
   const result=P.trafficTurnStep(q,.05,radius,[],bounds);
   assert.equal(result.state,"driving");assert(Math.hypot(q.x-x,q.z-z)<=.5+1e-7);
   assert.equal(q.road,from);
  }
  near(q.t.s,plan.startS);
  const b=plan.points[Math.floor(plan.points.length*.75)],block={circle:true,x:b[0],z:b[1],radius:.1};
  const before=[q.x,q.z,q.yaw];
  assert.equal(P.trafficTurnStep(q,.05,radius,[block],bounds).state,"yielding");
  assert.deepEqual([q.x,q.z,q.yaw],before);
  // A new obstacle can enter after the car has already committed to the arc.
  assert.equal(P.trafficTurnStep(q,.05,radius,[],bounds).state,"turning");
  const mid=[q.x,q.z,q.yaw,q.turn.progress,q.t.s],future=plan.curve.at(Math.min(plan.curve.len,q.turn.progress+radius+.15));
  const moving={circle:true,x:future.x,z:future.z,radius:.1};
  assert.equal(P.trafficTurnStep(q,.1,radius,[moving],bounds).state,"blocked");
  assert.deepEqual([q.x,q.z,q.yaw,q.turn.progress,q.t.s],mid);
  for(let i=0;i<300&&q.turn;i++){
   const x=q.x,z=q.z,yaw=q.yaw;
   const result=P.trafficTurnStep(q,.05,radius,[],bounds);
   assert(["turning","turned"].includes(result.state),result.state);
   assert(Math.hypot(q.x-x,q.z-z)<=.2+1e-7);
   assert(Math.abs(q.yaw-yaw)<=.1);
   assert(P.canStand(q.x,q.z,radius,[],bounds));
  }
  assert.equal(q.turn,undefined);assert.equal(q.road,to);near(q.t.s,plan.endS);
  near(q.x,plan.points.at(-1)[0]);near(q.z,plan.points.at(-1)[1]);
 }
 console.log("Turn approach/yield/resume: both signs and orientations, bounded motion, static straight preference and route swap passed");
}

/* NPC wheels use actual displacement and +Z yaw; do not steer while yielding. */
{
 for(const id of ["avante","pcx"]){
  const spec=c.FleetSpecs[id],limit=spec.kind==="moto"?.56:.46;
  for(const sign of [-1,1]){
   near(P.trafficWheelSteer(spec,{front:1,rear:-1},.2,sign*.02),sign*Math.atan(.2));
   near(P.trafficWheelSteer(spec,{front:1,rear:-1},.2,sign*2),sign*limit);
   assert.equal(P.trafficWheelSteer(spec,null,0,sign*.02),0);
   assert.equal(P.trafficWheelSteer(spec,null,.2,sign*0),0);
   assert(P.trafficWheelSteer(spec,null,.2,sign*.02)*sign>0);
  }
 }
 console.log("NPC wheel steering: both signs, measured wheelbase, fallback, clamp and stationary reset passed");
}

/* Artificial map exits: reuse the donor seed gates, never replace a nearby
 * or forward-facing car, real junction, or detached record. */
{
 P.isMotorRoad=t=>t==="primary";
 const spec=c.FleetSpecs.avante,radius=Math.hypot(spec.length/2,spec.width/2)+.1;
 const bounds=[-400,-40,400,120],player={x:350,z:90},camera={x:350,z:90,dx:1,dz:0};
 for(const dir of [1,-1]){
  const p=dir===1?[[-200,0],[0,0]]:[[0,0],[-200,0]];
  const original={t:"primary",p:dir===1?[[-200,0],[80,0]]:[[80,0],[-200,0]]};
  const road={t:"primary",p},curve=P.trafficRoute(p);
  const q={id:"avante",road,curve,x:0,z:2.2,yaw:Math.PI/2,radius,t:{s:dir===1?curve.len:0,dir,lane:2.2,v:11}};
  const other={t:"primary",p:[[-260,50],[-100,50]]};
  const entries=[{road,sourceRoad:original,dir,width:12},{road:other,dir:-1,width:12}];
  const before=JSON.stringify([q,entries]);
  const replace=(es=entries,solids=[],p=player,cam=camera)=>P.trafficBoundaryReplacement(q,es,c.FleetSpecs,solids,bounds,p,cam);
  const seed=replace();assert(seed);assert.equal(seed.road,other);assert.equal(seed.id,q.id);assert.equal(seed.t.v,11);
  assert(P.canStand(seed.x,seed.z,seed.radius,[],bounds));
  assert.equal(JSON.stringify([q,entries]),before);
  assert.equal(replace(entries,[],{x:0,z:0}),null);
  assert.equal(replace(entries,[],player,{...camera,dx:-1}),null);
  assert.equal(replace(entries,[],player,{...camera,dx:.1,dz:0}),null);
  assert.equal(replace(entries,[{x0:-300,x1:-80,z0:30,z1:70}]),null);
  assert.equal(replace([{road,dir,width:12},entries[1]]),null);
  assert.equal(replace([{...entries[0],sourceRoad:road},entries[1]]),null);
  assert.equal(replace([...entries,{road:{t:"primary",p:[[0,0],[80,0]]},dir:1,width:12}]),null);
  assert.equal(P.trafficBoundaryReplacement({...q,t:{...q.t,skidding:true}},entries,c.FleetSpecs,[],bounds,player,camera),null);
  const visible={t:"primary",p:[[360,-20],[360,100]]};
  assert.equal(replace([entries[0],{road:visible,dir:1,width:12}]),null);
  // A normal seed is allowed in view; recycling must keep looking for a
  // hidden safe candidate, preserving the original spawn order otherwise.
  const visibleEntry={road:visible,dir:-1,width:12};
  const mixed=[entries[0],visibleEntry,entries[1]];
  const occupied=[{circle:true,x:q.x,z:q.z,radius:q.radius+2}];
  const ordinary=P.trafficSpawnPlan(mixed.slice(1),[q.id],c.FleetSpecs,occupied,bounds,player,1)[0];
  assert(ordinary);assert.equal(ordinary.road,visible);
  const hiddenSeed=replace(mixed);assert(hiddenSeed);assert.equal(hiddenSeed.road,other);
  assert.equal(hiddenSeed.t.v,q.t.v);
  assert.equal(replace(mixed,[{x0:-300,x1:-80,z0:30,z1:70}]),null);
 }
 console.log("Artificial boundary replacement: clipped ends, both orientations, safe seed, real junction and visibility guards passed");
}

/* Actual NPC fleet integration: KAIST-style wheel steering on normal OSM
 * bends, both way orders and both turn signs. */
{
 P.isMotorRoad=t=>t==="primary";
 for(const dir of [1,-1])for(const sign of [1,-1]){
  const pts=[[0,0],[100,0],[200,sign*30]];
  if(dir===-1)pts.reverse();
  const road={t:"primary",p:pts},bounds=[-30,-100,250,100],wheels=[];
  const models={create:()=>({position:{x:0,y:0,z:0},rotation:{y:0},userData:{wheelContact:{front:1,rear:-1}}}),
   occupant(){},poseWheels(g,d,steer){wheels.push({d,steer});}};
  const pose={CAR:{},mul:()=>1,pose(g,x,z,yaw){Object.assign(g.position,{x,z});g.rotation.y=yaw;}};
  const w={D:{prototype:false},trafficRoads:[{road,dir,width:12,lane:0}],bounds,solids:[],
   avatar:{position:{x:-20,z:-80}},scene:{add(){}}};
  const fleet=P.initTrafficFleet(w,[],models,pose),car=fleet.cars[0];assert(car);
  fleet.cars.splice(1);
  const q=car.traffic,curve=q.curve;
  function reset(s){
   q.t.s=dir===1?s:curve.len-s;
   const p=curve.at(q.t.s);q.x=p.x;q.z=p.z;q.yaw=Math.atan2(p.dx*dir,p.dz*dir);
   q.t.yaw=q.yaw;q.t.v=10;delete q.cruiseTarget;
   pose.pose(car.g,q.x,q.z,q.yaw);
  }
  reset(90);const observations=[];// Copy VM-realm records into the host realm before strict structural assertions.
  const observe=(c,event)=>{assert.equal(c,car);observations.push({...event});};
  fleet.step(.1,observe);near(wheels.at(-1).steer,0);near(wheels.at(-1).d,1);
  assert.deepEqual(observations.at(-1),{state:"driving",distance:1,routeChanged:false});
  reset(99.7);
  const before={x:q.x,z:q.z,yaw:q.yaw},expected={...q,t:{...q.t}};
  assert.equal(P.trafficCruiseStep(expected,curve,.1,car.radius,[],bounds).state,"driving");
  fleet.step(.1);
  const wheel=wheels.at(-1);
  near(q.x,expected.x);near(q.z,expected.z);near(q.yaw,expected.yaw);
  near(wheel.d,Math.hypot(q.x-before.x,q.z-before.z));
  assert(wheel.steer*sign<0,"normal bend must steer in the actual yaw direction");
  near(wheel.steer,P.trafficWheelSteer(car.visual.spec,car.g.userData.wheelContact,wheel.d,q.yaw-before.yaw));
  w.solids=[{x0:-30,x1:250,z0:-100,z1:100}];
  fleet.step(.1,observe);near(wheels.at(-1).d,0);near(wheels.at(-1).steer,0);
  assert.deepEqual(observations.at(-1),{state:"blocked",distance:0,routeChanged:false});
 }
 console.log("NPC fleet normal bends: both turn signs and way orders, exact pose, straight and blocked wheels passed");
}


/* Gwanak claim/leave adapter: one existing traffic body becomes a retained
 * local driver body, with no second ambient movement or collision obstacle. */
{
 P.isMotorRoad=t=>t==="primary";
 const road={t:"primary",p:[[0,0],[200,0]]},bounds=[-30,-50,250,50];
 const parked=[],wheels=[],seats=[];
 const models={create:()=>({position:{x:0,y:0,z:0},rotation:{y:0},userData:{wheelContact:{front:1,rear:-1}},visible:true}),
  occupant(g,i,on){seats.push({g,i,on});},poseWheels(g,d,steer){wheels.push({g,d,steer});}};
 c.FleetModels=models;
 const pose={CAR:{},mul:()=>1,pose(g,x,z,yaw){Object.assign(g.position,{x,z});g.rotation.y=yaw;}};
 const w={D:{prototype:false},trafficRoads:[{road,dir:1,width:12,lane:0}],bounds,solids:[],
  avatar:{position:{x:-20,z:-40}},scene:{add(){}}};
 let airborne=false;
 const fleet=P.initTrafficFleet(w,parked,models,pose,()=>airborne),car=fleet.cars[0];
 assert(car);fleet.cars.splice(1);
 const q=car.traffic,g=car.g,start={...g.position},yaw=g.rotation.y;
 car.speed=4.01;assert.equal(fleet.claim(car),false);
 car.speed=2;q.t.skidding=true;assert.equal(fleet.claim(car),false);q.t.skidding=false;
 airborne=true;assert.equal(fleet.claim(car),false);airborne=false;
 const id=car.id;car.id="cybercab";assert.equal(fleet.claim(car),false);car.id=id;
 assert.equal(fleet.cars.length,1);assert.equal(parked.length,0);assert.equal(!!q.t.taken,false);
 assert.equal(seats.at(-1).on,true,'rejected claims must preserve the NPC driver');
 assert.equal(fleet.canClaim(car),true);assert.equal(fleet.claim(car),true);
 assert.equal(seats.at(-1).g,g);assert.equal(seats.at(-1).i,0);
 assert.equal(seats.at(-1).on,false,'claimed mesh must clear the old NPC occupant');
 const cleared=seats.length;car.visual.update(0,0,0,false);
 assert.equal(seats.length,cleared,'empty adapter and retained mesh agree');
 assert.equal(q.t.taken,true);assert.equal(fleet.cars.length,0);assert.equal(parked.length,1);
 assert.equal(parked[0],car);assert.equal(car.g,g);assert.equal(car.visual.root,g);assert.equal(car.visual.mesh,g);
 assert.equal(car.traffic,undefined);assert.equal(car.speed,0);
 assert.equal(car.name,car.visual.spec.name);assert.equal(fleet.claim(car),false);
 assert.equal(fleet.detach(car,{vx:1,vz:0,spin:0}),false);
 const arc=q.t.s;fleet.step(.1);near(q.t.s,arc);near(g.position.x,start.x);near(g.position.z,start.z);near(g.rotation.y,yaw);
 car.visual.update(0,0,0,true);assert.equal(seats.at(-1).on,true);
 g.position.x+=Math.sin(yaw);g.position.z+=Math.cos(yaw);
 car.visual.update(2,0,.1,true);near(wheels.at(-1).d,1);
 car.visual.update(0,0,0,false);assert.equal(seats.at(-1).on,false);
 assert.equal(P.vehicleObstacles(parked).length,P.vehicleObstacles([car]).length);
 console.log("Slow traffic claim: speed, skid, airborne and taxi guards; same mesh, one owner, wheels, seat and no route motion passed");
}

/* Direct Gwanak pedestrian brake: test actual offline driver helper, both
 * headings and reverse, an off-path actor, release, and no car impulse. */
{
 vm.runInContext(fs.readFileSync("vehicles.js","utf8"),c);
 c.VehPose={CAR:{},mul:()=>1,pose(){}};
 const spec={length:4,width:2,kind:"car"};
 const bounds=[-50,-50,50,50],w={bounds};
 for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const sign of [-1,1]){
  const car={id:"avante",g:{position:{x:0,z:0}},heading,speed:sign*5,steer:0,sideV:0,spin:0,radius:2.4,visual:{spec}};
  const fx=Math.sin(heading)*sign,fz=-Math.cos(heading)*sign;
  const ped=(forward,side=0)=>({circle:true,x:fx*forward-fz*side,z:fz*forward+fx*side,radius:.4});
  near(P.vehiclePedestrianSpeed(car,[ped(5)]),sign*2.88);
  near(P.vehiclePedestrianSpeed(car,[ped(3.5)]),0);
  near(P.vehiclePedestrianSpeed(car,[ped(5,3),ped(-5)]),sign*5);
  const key=new Set([sign===1?"KeyW":"KeyS"]);
  let calls=0;const opts={key,stick:null,obstacles:[],onBlocked(){calls++;}};
  for(let i=0;i<10;i++)P.stepVehicleDriver(w,car,.05,{...opts,pedestrians:[ped(3.5)]});
  near(car.speed,0);near(car.g.position.x,0);near(car.g.position.z,0);assert.equal(calls,0);
  P.stepVehicleDriver(w,car,.05,opts);
  assert(car.speed*sign>0);assert((car.g.position.x*fx+car.g.position.z*fz)>0);
  // Sideways recoil is outside the donor look-ahead, but swept contact
  // still stops without invoking a parked-car impulse.
  Object.assign(car.g.position,{x:0,z:0});car.speed=0;car.sideV=10;
  const sidePed={circle:true,x:-Math.cos(heading)*2.81,z:-Math.sin(heading)*2.81,radius:.4};
  P.stepVehicleDriver(w,car,.05,{...opts,key:new Set(),pedestrians:[sidePed]});
  assert.equal(car.sideV,0);assert.equal(calls,0);
  assert(P.canStand(car.g.position.x,car.g.position.z,car.radius,[sidePed],bounds));
 }
 console.log("Driver pedestrian brake: four headings, forward/reverse, clearance, resume and side-sweep passed");
}

/* A side-of-view boundary recycle must be conservative for any terrain height.
 * Both old and new positions must be outside the padded diagonal cone. */
{
 P.isMotorRoad=t=>t==="primary";
 const spec=c.FleetSpecs.avante,radius=Math.hypot(spec.length/2,spec.width/2)+.1;
 const bounds=[-400,-40,400,120],player={x:350,z:90};
 for(const dir of [1,-1]){
  const p=dir===1?[[-200,0],[0,0]]:[[0,0],[-200,0]];
  const original={t:"primary",p:dir===1?[[-200,0],[80,0]]:[[80,0],[-200,0]]};
  const road={t:"primary",p},curve=P.trafficRoute(p);
  const q={id:"avante",road,curve,x:0,z:2.2,yaw:Math.PI/2,radius,t:{s:dir===1?curve.len:0,dir,lane:2.2,v:11}};
  const other={t:"primary",p:[[-260,50],[-100,50]]};
  const entries=[{road,sourceRoad:original,dir,width:12},{road:other,dir:-1,width:12}];
  const view={x:350,z:90,dx:0,dz:1,fov:55,aspect:1.6};
  const replace=(cam=view,es=entries,solids=[],p=player)=>P.trafficBoundaryReplacement(q,es,c.FleetSpecs,solids,bounds,p,cam);
  const before=JSON.stringify([q,entries]);
  const seed=replace();assert(seed);assert.equal(seed.road,other);assert.equal(seed.t.v,11);
  assert(P.canStand(seed.x,seed.z,seed.radius,[],bounds));
  assert.equal(JSON.stringify([q,entries]),before);
  assert.equal(replace({x:350,z:90,dx:0,dz:1}),null,"legacy side view remains ineligible");
  assert.equal(replace({...view,dx:-1,dz:0}),null,"visible exit");
  assert.equal(replace({...view,fov:180}),null);
  assert.equal(replace({...view,aspect:0}),null);
  assert.equal(replace({...view,dx:0,dz:.8,fov:100,aspect:3}),null,"cone reaches vertical");
  assert.equal(replace(view,entries,[],{x:0,z:0}),null,"near player");
  assert.equal(replace(view,entries,[{x0:-300,x1:-80,z0:30,z1:70}]),null,"blocked seed");
 }
 console.log("Perspective side boundary replacement: both orientations, collision/near/invalid/visible guards passed");
}


// Inspect stalled cruise targets without changing traffic state or collision.
{
 const bounds=[-20,-20,100,20],q={x:20,z:0,cruiseTarget:{x:24,z:0,s:24,dir:1}};
 const snapshot=JSON.stringify(q),groups=[
  {key:"map",solids:[{x0:22,x1:22.5,z0:-1,z1:1}]},
  {key:"traffic:0",solids:[{circle:true,x:24,z:0,radius:.5}]},
  {key:"parked:0",solids:[{circle:true,x:24,z:8,radius:.5}]}
 ];
 const report=P.trafficCruiseBlockers(q,.5,groups,bounds);
 assert.equal(report.bounds,false);assert.equal(report.combined,true);
 assert.equal(JSON.stringify(report.blockers),JSON.stringify(["map","traffic:0"]));
 assert.equal(JSON.stringify(q),snapshot);
 assert.equal(P.trafficCruiseBlockers(q,.5,[],bounds).combined,false);
 assert.equal(P.trafficCruiseBlockers({...q,cruiseTarget:{x:101,z:0}},.5,groups,bounds).bounds,true);
 assert.equal(P.trafficCruiseBlockers({x:20,z:0},.5,groups,bounds),null);
 assert.equal(P.trafficCruiseBlockers(q,NaN,groups,bounds),null);
 assert.equal(P.trafficCruiseBlockers(q,.5,[{key:"bad"}],bounds),null);
 console.log("Cruise blocker attribution: map, traffic, clear, bounds, invalid and no route mutation passed");
}
