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
 const doors=plan.filter(p=>p.colour==="#202c30"&&p.role==="glass");
 assert.equal(doors.length,3);
 const front=P.memorialFrontEdge(r);
 assert(doors.every(p=>p.a[0]===r[front][0]&&p.a[1]===r[front][1]&&p.y2<4&&p.depth===.484));
 assert(plan.some(p=>p.role==="metal"&&p.colour==="#71464e"&&p.depth===.495));
 assert(doors.every((p,i)=>i===0||p.x1>doors[i-1].x2));
 assert.equal(P.residenceFacadePlan({osm:999},r,19.5).length,0);
}
for(const r of [ring,[...ring].reverse()]){
 const f=P.memorialFrontage(r,(x,z)=>.35+x*.025,0);
 assert.equal(f.samples.length,22);
 assert.equal(f.thresholdDelta,Math.max(...f.samples.map(s=>s.delta)));
 assert(f.thresholdDelta>f.samples[10].delta||f.thresholdDelta>f.samples[11].delta);
 const bottom=P.memorialPortalBottom(3.9,f.thresholdDelta);
 assert(bottom>3.9*.04&&bottom<=3.9*.93-2.45+1e-9);
 const plan=P.residenceFacadePlan(b,r,19.5,f);
 const doors=plan.filter(p=>p.colour==="#202c30"&&p.role==="glass");
 assert.equal(doors.length,3);
 assert(doors.every(p=>Math.abs(p.y1-(bottom+.10))<1e-9&&p.y2>p.y1+1.8));
}
assert.equal(P.memorialPortalBottom(3.9,100),3.9*.93-2.45);
assert.equal(P.memorialPortalBottom(3.9,-3),3.9*.04);
assert.equal(P.memorialFrontage(ring,()=>NaN,0),null);
// The opposite broad face has a grade-level approach; choose it only
// for a material improvement, never for the short side or missing data.
for(const r of [ring,[...ring].reverse()]){
 const ground=(x,z)=>z<0?2.1:z>18?.12:1.9;
 const f=P.memorialFrontage(r,ground,0);
 // Reversing a rectangle changes which equal-length edge is the baseline.
 assert.equal(f.thresholdDelta,.12);
 assert.equal(f.samples.length,22);
 assert.equal(f.ownFootprint,false);
 const doors=P.residenceFacadePlan(b,r,19.5,f).filter(p=>p.colour==="#202c30"&&p.role==="glass");
 assert.equal(doors.length,3);
 assert(doors.every(p=>p.a[0]===r[f.edge][0]&&p.a[1]===r[f.edge][1]));
 assert(f.thresholdDelta<=f.baselineThresholdDelta);
}
const alternate=P.memorialFrontage(ring,(x,z)=>z<0?2.1:z>18?.12:1.9,0);
assert.equal(alternate.edge,2);
assert.equal(alternate.baselineEdge,0);
assert.equal(alternate.orientation,"schematic-dem-frontage");
const modest=P.memorialFrontage(ring,(x,z)=>z<0?.7:.1,0);
assert.equal(modest.edge,0);
const shortOnly=P.memorialFrontage(ring,(x,z)=>x<0||x>28?0:2,0);
assert.equal(shortOnly.edge,0);
console.log("Memorial facade and full-width DEM threshold tests passed");