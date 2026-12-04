// Public reference-informed CHANGeUP GROUND massing, not survey geometry.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const ctx={PRPG:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync("facade-models.js","utf8"),ctx);
const plan=ctx.PRPG.changeupMassingPlan;
for(const [l,w,h] of [[65,45,24],[80,32,19],[30,70,36]]){
 const p=plan(l,w,h);
 assert(p.length>20);
 assert(p.every(q=>[q.x,q.y,q.z,q.w,q.h,q.d].every(Number.isFinite)&&q.w>0&&q.h>0&&q.d>0));
 assert(p.every(q=>q.y+q.h<=h+1e-8),"roof must stay within mapped height");
 assert(p.every(q=>Math.abs(q.x)+q.w/2<=l/2+1e-8&&Math.abs(q.z)+q.d/2<=w/2+1e-8),"keep mass within rectangular OSM envelope");
 assert.equal(p.filter(q=>q.role==="changeup-entrance-pier").length,4);
 const windows=p.filter(q=>q.role==="changeup-lower-ribbon-window");
 assert.equal(windows.length,4);
 assert(windows.every(q=>q.material==="glass"&&Math.abs(q.z)>w*.405&&q.y+q.h<h*.48));
 const upper=p.find(q=>q.role==="upper-glazing");
 assert(upper&&upper.material==="glass"&&upper.w>=l*.98&&upper.d>=w*.98);
 assert.equal(p.filter(q=>q.role==="roof-mass").length,3);
 assert(p.filter(q=>q.role==="roof-glazing").every(q=>q.material==="glass"));
}
assert.equal(plan(NaN,20,12).length,0);
assert.equal(plan(0,20,12).length,0);
assert.equal(plan(20,20,0).length,0);
console.log("CHANGeUP GROUND massing: 33 assertions passed");

const detail=ctx.PRPG.changeupDetailPlan;
assert.equal(ctx.PRPG.changeupDetailVersion,"changeup-massing-pbr-v2");
for(const angle of [0,.63,-1.1]){
 const l=65,w=45,h=24,c=Math.cos(angle),s=Math.sin(angle);
 const ring=[[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]].map(([x,z])=>[120+x*c-z*s,-75+x*s+z*c]);
 const p=detail(ring,h),mass=plan(l,w,h);
 assert(p.length>mass.length&&p.length<=10000);
 assert.equal(p.filter(x=>x.part!=="mullion"&&x.part!=="transom").length,mass.length);
 assert(p.some(x=>x.part==="mullion")&&p.some(x=>x.part==="transom"));
 assert(p.every(x=>[x.back,x.depth,x.x1,x.x2,x.y1,x.y2,x.ux,x.uz,x.nx,x.nz].every(Number.isFinite)&&x.back<x.depth&&x.x1<x.x2&&x.y1<x.y2));
 assert(p.every(x=>Math.abs(x.a[0]-120)<1e-8&&Math.abs(x.a[1]+75)<1e-8&&Math.abs(x.ux-c)<1e-8&&Math.abs(x.uz-s)<1e-8&&Math.abs(x.nx+s)<1e-8&&Math.abs(x.nz-c)<1e-8));
 assert(p.every(x=>x.x1>=-l/2-.05&&x.x2<=l/2+.05&&x.back>=-w/2-.05&&x.depth<=w/2+.05&&x.y1>=-.15-1e-8&&x.y2<=h+1e-8));
 assert(new Set(p.map(x=>x.colour)).size>=4);
}
assert.equal(detail([[0,0],[0,0],[1,1],[0,1]],12).length,0);
assert.equal(detail([[0,0],[8,0],[8,9]],12).length,0);
console.log("CHANGeUP shared solid and mullion plan: 24 assertions passed");

// Ground visibility is distinct from Blender asset validation.
const audit=ctx.PRPG.changeupGroundAudit, ring=[[0,0],[20,0],[20,16],[0,16]];
const flat=audit(ring,24,0,()=>0), slope=audit(ring,24,0,(x,z)=>z<0?6:Math.max(0,6-z));
assert.equal(flat.length,4);
assert(flat.every(s=>s.candidates.length===3));
assert(flat.every(s=>s.candidates.every(c=>!c.terrainObstructed)));
assert.equal(flat[0].candidates[1].camera[2],-12);
assert.equal(flat[2].candidates[1].camera[2],28);
assert(slope[0].candidates.every(c=>c.terrainObstructed));
assert.equal(slope[0].maxGroundAboveBaseM,6);
assert(audit([...ring].reverse(),24,0,()=>0).every(s=>s.candidates.every(c=>!c.terrainObstructed)));
assert.equal(audit(ring,24,0,()=>NaN).length,0);
assert.equal(audit([[0,0],[0,0],[0,0],[0,0]],24,0,()=>0).length,0);
console.log("CHANGeUP ground audit: 10 assertions passed");

for(const [l,w,h] of [[65,45,24],[30,70,36],[4,4,3]]){
 const p=plan(l,w,h),rails=p.filter(q=>q.role==="terrace-top-rail"),posts=p.filter(q=>q.role==="terrace-rail-post");
 assert.equal(rails.length,4);
 assert(posts.length>=4);
 assert([...rails,...posts].every(q=>q.material==="metal"&&q.y>=h*.882&&q.y+q.h<=h&&Math.abs(q.x)+q.w/2<=l/2&&Math.abs(q.z)+q.d/2<=w/2));
 const detailRails=detail([[0,0],[l,0],[l,w],[0,w]],h).filter(q=>q.part==="terrace-top-rail"||q.part==="terrace-rail-post");
 assert.equal(detailRails.length,rails.length+posts.length);
 assert(detailRails.every(q=>q.role==="metal"&&q.colour==="#aebcc0"));
}
console.log("CHANGeUP roof terrace rails: 15 assertions passed");
