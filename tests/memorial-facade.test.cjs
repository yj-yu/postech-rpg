const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);
const P=ctx.PRPG,ring=[[0,0],[28,0],[28,18],[0,18]],b={osm:136188889,fl:5};
assert.equal(P.memorialFrontEdge(ring),0);
assert.equal(P.residenceFacadeName(b.osm),"mueunjae-reference-facade");
for(const r of [ring,[...ring].reverse()]){
 const plan=P.residenceFacadePlan(b,r,19.5);
 assert(plan.length>100&&plan.length<10000);
 assert(plan.every(p=>p.x2>p.x1&&p.y2>p.y1&&p.y1>=0&&p.y2<=19.5+.01&&p.depth<=.5));
 assert(plan.some(p=>p.colour==="#71464e"&&p.role==="metal"&&p.depth>.4));
 assert(plan.some(p=>p.role==="glass"&&p.depth>.3));
 assert(plan.some(p=>p.colour==="#d4c8ba"));
 assert.equal(P.residenceFacadePlan({osm:999},r,19.5).length,0);
}
console.log("Memorial facade tests passed");