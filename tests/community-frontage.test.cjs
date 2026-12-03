// Pure regression for the shared runtime/Blender frontage plan.
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);
const P=ctx.PRPG,ring=[[0,0],[20,0],[20,10],[0,10]],flat=()=>0,slope=(x,z)=>z<0?4:0;
assert.equal(P.communityFrontage(ring,12,4,flat,0).edge,0);
const front=P.communityFrontage(ring,12,4,slope,0);
assert.equal(front.edge,2);assert(front.clearance>0);assert(front.baselineClearance<0);
assert.equal(P.communityFrontage(ring,12,4).edge,0);
assert(P.communityFrontage([...ring].reverse(),12,4,slope,0).clearance>0);
assert.equal(P.communityFrontage([[0,0],[1,1],[2,2]],12,4,flat,0),null);
const b={osm:136187755,fl:4},panels=P.residenceFacadePlan(b,ring,12,front);
assert(panels.length>0);
const canopy=panels.filter(p=>p.depth===.38);
assert.equal(canopy.length,2);
assert(canopy.every(p=>p.a[0]===20&&p.a[1]===10));
assert(P.residenceFacadePlan(b,ring,12).filter(p=>p.depth===.38).every(p=>p.a[0]===0&&p.a[1]===0));
console.log("community frontage regressions passed");
