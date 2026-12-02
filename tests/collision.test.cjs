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
