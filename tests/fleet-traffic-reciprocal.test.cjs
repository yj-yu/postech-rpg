const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const context={PRPG:{}};vm.createContext(context);
for(const path of ["collision.js","fleet-traffic.js"])vm.runInContext(fs.readFileSync(path,"utf8"),context);
const P=context.PRPG;
// Reproduce the same-direction reciprocal stall seen on OSM way 135763040.
// Straight synthetic route, real model dimensions, donor collision envelopes.
// The historic replay did not log yaw, so this is not an exact map replay.
const road={},curve=P.trafficRoute([[0,0],[1000,0]]),bounds=[-10,-20,1010,20];
function body(length,width,s,v,dir){
 const radius=Math.hypot(length/2,width/2)+.1;
 const q={x:s,z:dir*2.2,yaw:dir*Math.PI/2,road,curve,t:{s,dir,lane:2.2,v}};
 return {radius,g:{position:{x:q.x,z:q.z}},heading:Math.PI-q.yaw,visual:{spec:{length,width}},traffic:q};
}
const extent=c=>Math.max(c.radius,...P.vehicleObstacles([c]).map(o=>Math.hypot(o.x-c.g.position.x,o.z-c.g.position.z)+o.radius));
function fixture(dir){
 const f=body(5.035,1.88,500,11,dir),l=body(4.815,1.90,500,9,dir);
 const gap=(f.radius+extent(l)+l.radius+extent(f))/2+.55;
 l.traffic.x=l.traffic.t.s=l.g.position.x=500+dir*gap;
 return [f,l];
}
function step(c,cars,guard){
 const q=c.traffic,o=guard?P.trafficPeerObstacles(cars,c):P.vehicleObstacles(cars,c);
 const result=P.trafficCruiseStep(q,curve,.05,c.radius,o,bounds);
 c.g.position.x=q.x;c.g.position.z=q.z;c.heading=Math.PI-q.yaw;
 return result;
}
for(const dir of [-1,1]){
 const old=fixture(dir);
 assert.equal(step(old[0],old,false).state,"driving");
 assert.equal(step(old[1],old,false).state,"blocked","original asymmetric start gate");
 const cars=fixture(dir),before=JSON.stringify(cars.map(c=>[c.g.position,c.traffic.t]));
 const base=P.vehicleObstacles(cars,cars[0]),extra=P.trafficPeerObstacles(cars,cars[0]);
 assert.equal(extra.length,base.length+1);
 assert.equal(JSON.stringify(extra.slice(0,base.length)),JSON.stringify(base),"donor obstacles retained");
 assert.equal(JSON.stringify(cars.map(c=>[c.g.position,c.traffic.t])),before,"pure obstacle construction");
 assert.equal(step(cars[0],cars,true).state,"blocked","follower waits for reciprocal clearance");
 assert.equal(step(cars[1],cars,true).state,"driving","leader can move away");
 const initial=cars[1].traffic.x;
 for(let i=0;i<100;i++){
  step(cars[0],cars,true);step(cars[1],cars,true);
  for(const c of cars)assert(P.canStand(c.g.position.x,c.g.position.z,c.radius,P.vehicleObstacles(cars,c),bounds),"both original donor checks remain clear");
 }
 assert((cars[1].traffic.x-initial)*dir>40,"leader keeps moving");
 const unchanged=(edit)=>{
  const q=fixture(dir);edit(q[1].traffic);
  assert.equal(JSON.stringify(P.trafficPeerObstacles(q,q[0])),JSON.stringify(P.vehicleObstacles(q,q[0])));
 };
 unchanged(q=>q.t.dir=-dir);unchanged(q=>q.t.lane=3.4);unchanged(q=>q.road={});
 unchanged(q=>q.t.skidding=true);unchanged(q=>q.turn={});unchanged(q=>q.rejoin={});unchanged(q=>q.t.taken=true);
}
console.log("Traffic reciprocal same-lane clearance: both directions, original stall, safe following and non-cruise exclusions passed");
