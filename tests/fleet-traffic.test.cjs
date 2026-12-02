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
