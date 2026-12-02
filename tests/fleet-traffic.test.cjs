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
