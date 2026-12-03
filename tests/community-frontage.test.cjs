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
// A 0.63 m terrain mismatch must not bury the visible glazing; keep
// the roof, OSM footprint, other floors and other buildings unchanged.
const raised=P.communityPortalBounds(3.2,.63);
assert(Math.abs(raised.bottom-.71)<1e-8);
assert(raised.top-raised.bottom>=2-1e-8);
assert.equal(P.communityPortalBounds(3.2,0).bottom,3.2*.03);
assert.equal(P.communityPortalBounds(3.2,NaN).bottom,3.2*.03);
assert(P.communityPortalBounds(3.2,20).bottom<=3.2*.86-2+1e-8);
const raisedPanels=P.residenceFacadePlan(b,ring,12.8,{...front,thresholdDelta:.63});
const originalPanels=P.residenceFacadePlan(b,ring,12.8,{...front,thresholdDelta:0});
assert.equal(raisedPanels.length,originalPanels.length+1);
assert(raisedPanels.some(p=>p.depth===.065&&p.colour==="#bfc4bc"&&Math.abs(p.y2-raised.bottom)<1e-8));
assert(raisedPanels.some(p=>p.depth===.093&&p.a[0]===20&&p.a[1]===10&&Math.abs(p.y1-raised.bottom-.1)<1e-8));
assert.deepEqual(raisedPanels.filter(p=>p.y1>=3.2),originalPanels.filter(p=>p.y1>=3.2));
console.log("community frontage and portal sill regressions passed");
