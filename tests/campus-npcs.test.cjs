const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{},performance:{now:()=>0}};
vm.createContext(ctx);
for(const f of ['collision.js','campus-npcs.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const P=ctx.PRPG;
const world=(r=[],solids=[],ground=()=>0)=>({D:{r,poi:[]},bounds:[-50,-50,50,50],ground,solids,vehicles:[]});
const road=(p,t='footway',extra={})=>({p,t,...extra});
let w=world([road([[0,0],[10,0],[20,0]]),road([[10,0],[10,10]]),road([[30,0],[40,0]]),road([[0,0],[0,20]],'residential'),road([[20,0],[20,10]],'footway',{tu:true})]);
let graph=P.npcPathGraph(w,[[0,0]]);
const id=p=>graph.points.findIndex(q=>q[0]===p[0]&&q[1]===p[1]);
assert.ok(id([0,0])>=0&&id([20,0])>=0&&id([10,10])>=0);
assert.ok(id([0,20])<0&&id([20,10])<0);
assert.equal(graph.router.route(id([0,0]),id([30,0])),null);
const path=graph.router.route(id([0,0]),id([10,10])).map(i=>graph.points[i]);
assert.ok(path.some(p=>p[0]===10&&p[1]===0));
let route=P.npcPatrol(graph,[0,0],w,[]);
assert.ok(route.length>1);
const make=route=>({route,x:route[0][0],z:route[0][1],way:1,dir:1,yaw:0});
let n=make([[0,0],[1,0],[1,1]]);
let sum=0;for(let i=0;i<30;i++){const moved=P.advanceCampusNpc(n,.05,w,[]);assert.ok(moved<=.067500001);sum+=moved;}
assert.ok(sum>1.9&&n.dir===-1);
n=make([[0,0],[5,0]]);
assert.ok(P.advanceCampusNpc(n,.1,w,[])>0&&Math.abs(n.yaw-Math.PI/2)<1e-8);
const blocked=[{circle:true,x:1,z:0,radius:.5}];n=make([[0,0],[5,0]]);
for(let i=0;i<30;i++)P.advanceCampusNpc(n,.05,w,blocked);
assert.ok(n.x<=.100001&&n.x>=0);
const x=n.x;assert.ok(P.advanceCampusNpc(n,.1,w,[])>0&&n.x>x);
w=world([road([[0,0],[10,0]])],[{x0:4,x1:6,z0:-1,z1:1}]);
assert.equal(P.npcSegmentClear([0,0],[10,0],w),false);
graph=P.npcPathGraph(w,[[0,0]]);assert.equal(graph.points.length,0);
assert.equal(P.npcSegmentClear([0,0],[10,0],world([],[],x=>x>4?3:0)),false);
const stationary=P.npcPatrol(graph,[0,0],w,[]);assert.equal(stationary.length,1);
n=make(stationary);assert.equal(P.advanceCampusNpc(n,.1,w,[]),0);
w=world();w.D.prototype=true;graph=P.npcPathGraph(w,[[0,0]]);route=P.npcPatrol(graph,[0,0],w,[]);
assert.equal(route.length,25);
assert.ok(route.every((p,i)=>!i||P.npcSegmentClear(route[i-1],p,w)));
assert.equal(P.advanceCampusNpc(make(route),NaN,w,[]),0);
console.log('NPC upstream routing, safe patrol and moving-vehicle avoidance passed');

/* Exercise the installed NPC update, not just advanceCampusNpc with prebuilt
 * obstacles: ambient traffic joins the same Gwanak three-circle envelopes. */
{
 const meshes=[],gaits=[];
 ctx.document={createElement:()=>({setAttribute(){}}),querySelector:()=>({append(){}})};
 ctx.localStorage={getItem:()=>null};
 P.makeStudent=()=>({position:{set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{},visible:true});
 P.humanGait=(_g,_phase,_run,_air,amount)=>gaits.push(amount);
 const local=()=>{const w=world([road([[0,0],[20,0]])]);w.D.poi=[{id:'stairs',c:[-9,-7]}];
  w.avatar={visible:true,position:{x:-40,z:-40}};w.scene={add:g=>meshes.push(g)};w.trafficVehicles=[];return w;};
 const car={g:{position:{x:0,z:0}},radius:.5};
 const seeded=local();seeded.trafficVehicles.push(car);
 P.initCampusNPCs(seeded);
 assert.ok(meshes.length===1);
 assert.ok(P.canStand(meshes[0].position.x,meshes[0].position.z,.4,P.vehicleObstacles([car]),seeded.bounds),'initial NPC must not spawn inside traffic');
 const live=local(),update=P.initCampusNPCs(live),g=meshes.at(-1),start=g.position.x;
 assert.ok(Math.abs(start)<1e-8);
 const snapshot=live.campusPedestrianObstacles();
 assert.equal(snapshot.length,1);assert.equal(snapshot[0].x,start);assert.equal(snapshot[0].z,g.position.z);assert.equal(snapshot[0].radius,.4);
 g.visible=false;assert.equal(live.campusPedestrianObstacles().length,0);g.visible=true;
 car.g.position.x=start+1;live.trafficVehicles.push(car);
 for(let i=0;i<30;i++)update(.05);
 assert.ok(g.position.x<=start+.100001,'ambient traffic must stop pedestrian');
 assert.ok(gaits.at(-1)<1e-4,'stopped gait fades toward idle');
 // Claim transfers the same obstacle from traffic to parked; no gap in avoidance.
 live.trafficVehicles.length=0;live.vehicles.push(car);
 const stopped=g.position.x;update(.05);assert.equal(g.position.x,stopped);
 car.g.position.z=10;update(.1);
 assert.ok(g.position.x>stopped);assert.ok(gaits.at(-1)>0&&gaits.at(-1)<1,'resuming gait eases in');
 assert.equal(live.vehicles[0],car);assert.equal(live.trafficVehicles.length,0);
 console.log('NPC installed update: safe traffic spawn, approach, claim transfer, and resume passed');
}

/* Direct Gwanak near-walker smoothing, exercised through installed NPC tick.
 * The visual Y can ease, but X/Z, route and obstacle snapshots stay exact. */
{
 const meshes=[],gaits=[];
 ctx.document={createElement:()=>({setAttribute(){}}),querySelector:()=>({append(){}})};
 ctx.localStorage={getItem:()=>null};
 P.makeStudent=()=>({position:{set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{},visible:true});
 P.humanGait=(_g,phase,_run,_air,amount)=>gaits.push({phase,amount});
 let offset=0;
 const w=world([road([[0,0],[20,0]])],[],x=>x*.5+offset);
 w.D.poi=[{id:'stairs',c:[-9,-7]}];
 w.avatar={visible:true,position:{x:-40,z:-40}};w.scene={add:g=>meshes.push(g)};
 const update=P.initCampusNPCs(w),g=meshes[0];
 assert.ok(g);
 const old={...g.position};
 update(.02);
 const target=w.ground(g.position.x,g.position.z)+.1;
 assert.ok(g.position.x>old.x&&g.position.y>old.y&&g.position.y<target,'small slope changes must ease');
 assert.ok(Math.abs(g.position.y-(old.y+(target-old.y)*.48))<1e-9);
 assert.ok(Math.abs(gaits.at(-1).amount-.16)<1e-9);
 const snapshot=w.campusPedestrianObstacles()[0];
 assert.equal(snapshot.x,g.position.x);assert.equal(snapshot.z,g.position.z);
 offset=2;update(.02);
 assert.equal(g.position.y,w.ground(g.position.x,g.position.z)+.1,'large height change snaps instead of floating');
 const before={...g.position},phase=gaits.at(-1).phase;
 offset=NaN;update(.02);
 assert.equal(g.position.x,before.x);assert.equal(g.position.y,before.y);
 assert.equal(gaits.at(-1).phase,phase);assert.ok(gaits.at(-1).amount<.3);
 console.log('NPC visual height/gait easing, exact collision snapshot and invalid terrain passed');
}

/* Use a real moving campus actor and its installed collision provider, not
 * a handcrafted pedestrian circle. Exercise the Gwanak-derived parked skid
 * adapter on both ground and airborne friction. No WebGL is implied here. */
{
 vm.runInContext(fs.readFileSync('vehicles.js','utf8'),ctx);
 for(const airborne of [false,true]){
  const meshes=[];
  ctx.document={createElement:()=>({setAttribute(){}}),querySelector:()=>({append(){}})};
  ctx.localStorage={getItem:()=>null};
  P.makeStudent=()=>({position:{set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{},visible:true});
  P.humanGait=()=>{};
  const w=world([road([[0,0],[20,0]])]);
  w.D.poi=[{id:'stairs',c:[-9,-7]}];
  w.avatar={visible:true,position:{x:-40,z:-40}};
  w.scene={add:g=>meshes.push(g)};
  const update=P.initCampusNPCs(w),g=meshes[0];
  assert.ok(g,'expected a routed campus NPC');
  const initial=g.position.x;
  for(let i=0;i<10;i++)update(.1);
  assert.ok(g.position.x>initial+1,'NPC must actually walk before the skid');
  const car={g:{position:{x:g.position.x,z:-5}},heading:Math.PI,radius:2.4};
  w.vehicles.push(car);
  const q={vx:0,vz:12,spin:.25};
  const startX=g.position.x,startZ=car.g.position.z;
  let stopped=false;
  for(let i=0;i<20;i++){
   update(.05);
   const people=w.campusPedestrianObstacles();
   assert.equal(people.length,1);
   assert.equal(people[0].x,g.position.x);
   assert.equal(people[0].z,g.position.z);
   // Counterfactual unobstructed motion establishes why the skid ends.
   const free=P.vehicleSkidStep({...q},.05,airborne);
   const result=P.parkedSkidStep(w,car,q,.05,{airborne,cars:w.vehicles,pedestrians:people,active:null});
   Object.assign(car.g.position,{x:result.next.x,z:result.next.z});
   assert.ok(P.canStand(car.g.position.x,car.g.position.z,car.radius,people,w.bounds),'skid overlaps moving actor');
   if(result.done){
    assert.ok(!free.done,'must stop at actor, not merely run out of momentum');
    assert.ok(free.dz>0,'unobstructed car would still move');
    stopped=true;break;
   }
  }
  assert.ok(stopped,'moving campus actor must stop the parked skid');
  assert.ok(car.g.position.z>startZ,'skid should travel before contact');
  assert.ok(g.position.x>startX,'actor must still move during approach');
 }
 console.log('Moving campus NPC provider stops grounded and airborne parked skids without overlap');
}

// Conversation stops locomotion, retains the same patrol segment and yields
// to a vehicle or a player walking away. The visual turn takes the short arc.
{
 const meshes=[],phases=[];
 P.makeStudent=()=>({position:{set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{},visible:true});
 P.humanGait=(_g,phase)=>phases.push(phase);
 const w=world([road([[0,0],[20,0]])]);
 w.D.poi=[{id:'stairs',c:[-9,-7]}];
 w.avatar={visible:true,position:{x:0,z:2}};w.scene={add:g=>meshes.push(g)};
 const update=P.initCampusNPCs(w),g=meshes[0],p=w.avatar.position;
 update(.1);
 assert.ok(Math.abs(phases[0]-g.position.x*2*Math.PI/1.22)<1e-9);
 p.x=g.position.x;assert.ok(P.talkCampusFriend(w).ok);
 update(.05);assert.ok(g.rotation.y>0&&g.rotation.y<Math.PI/2);
 for(let i=0;i<25;i++)update(.05);
 assert.equal(g.position.x,p.x);assert.equal(phases.at(-1),phases[0]);assert.ok(Math.abs(g.rotation.y)<.001);
 for(let i=0;i<40;i++)update(.05);
 assert.ok(g.position.x>p.x&&g.position.z===0,'resumes same route');
 assert.ok(P.talkCampusFriend(w).ok);p.x=g.position.x;w.activeVehicle={};update(.1);
 assert.ok(g.position.x>p.x,'vehicle cancels hold');
 w.activeVehicle=null;assert.ok(P.talkCampusFriend(w).ok);
 const x=g.position.x;p.z=20;update(.1);assert.ok(g.position.x>x,'leaving cancels hold');
 console.log('NPC conversation hold, smooth turn and route resumption passed');
}
