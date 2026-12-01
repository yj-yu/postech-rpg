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
