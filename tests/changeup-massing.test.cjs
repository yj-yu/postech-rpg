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
