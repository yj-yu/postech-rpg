const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);
const P=ctx.PRPG,b={osm:136187755,fl:4},ring=[[0,0],[20,0],[20,12],[0,12]];
for(const r of [ring,ring.slice().reverse()]){
 const plan=P.residenceFacadePlan(b,r,15.8);
 assert(plan.length>100&&plan.length<10000);
 assert(plan.some(p=>p.colour==="#a96550"));
 assert(plan.some(p=>p.colour==="#353a3e"&&p.depth===.38));
 assert(plan.some(p=>p.colour==="#41616b"));
 assert.equal(plan.filter(p=>p.depth===.38).length,2);
 for(const p of plan){assert(p.x2>p.x1&&p.y2>p.y1&&p.y1>=0&&p.y2<=15.8+1e-8);assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-8);}
}
assert.equal(P.residenceFacadeName(b.osm),"community14-reference-facade");
assert.match(P.residenceFacadeReference(b.osm).url,/21977/);
assert.equal(P.residenceFacadePlan({osm:999},ring,15.8).length,0);
console.log("Community 14 schematic facade: brick, glazing, canopy, winding and evidence guard passed");
