const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('collision.js','utf8'),ctx);
const P=ctx.PRPG;
function car(x,z,heading,length=4.71,width=1.825){return {g:{position:{x,z}},heading,radius:Math.hypot(length/2,width/2)+.1,visual:{spec:{length,width}}};}
const sedan=car(0,0,0),shapes=P.vehicleObstacles([sedan]);
assert.equal(shapes.length,3);
assert.equal(P.vehicleObstacles([sedan],sedan).length,0);
assert.equal(P.canStand(2.1,0,.65,shapes),true); // walkway beside the parked car
assert.equal(P.canStand(0,2.2,.65,shapes),false); // bumper
let q=P.slideMove(0,8,0,-20,.65,shapes,103);assert.ok(q.blocked&&q.z>2.35);
q=P.slideMove(2.1,8,0,-16,.65,shapes,103);assert.ok(!q.blocked&&Math.abs(q.z+8)<1e-9);
const rotated=car(0,0,Math.PI/2);assert.equal(P.canStand(0,2.1,.65,P.vehicleObstacles([rotated])),true);assert.equal(P.canStand(2.2,0,.65,P.vehicleObstacles([rotated])),false);
for(const [len,wid] of [[4.71,1.825],[3.595,1.595],[5.68,2.2],[5.13,1.75],[1.935,.74],[10,2.5]])for(let k=0;k<36;k++){
 const a=k*Math.PI/18,c=car(12,-8,a,len,wid),obs=P.vehicleObstacles([c]);
 for(let i=0;i<=20;i++)for(let j=0;j<=10;j++){
  const f=len*(i/20-.5),s=wid*(j/10-.5),x=12+Math.sin(a)*f+Math.cos(a)*s,z=-8-Math.cos(a)*f+Math.sin(a)*s;
  assert.equal(P.canStand(x,z,.01,obs),false,`body gap ${len}/${wid}/${a}/${i}/${j}`);
 }
}
const bus=car(0,0,0,10,2.5);assert.equal(P.vehicleObstacles([bus]).length,1);
const old={g:{position:{x:1,z:2}},radius:2};assert.equal(P.vehicleObstacles([old])[0].radius,2);
const exit=P.exitSpot(0,0,0,P.vehicleObstacles([sedan]),103,sedan.radius);assert.ok(exit&&P.canStand(exit.x,exit.z,.65,shapes));
console.log('Gwanak fleet contact shape checks passed (49,896 body samples)');
