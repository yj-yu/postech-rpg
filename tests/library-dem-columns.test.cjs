const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("facade-models.js","utf8"),ctx);
const plan=ctx.PRPG.libraryColumnPlan,e={a:[0,0],dx:20,dz:0,length:20,nx:0,nz:1},close=(a,b)=>Math.abs(a-b)<1e-9;
let q=plan(e,20,()=>10,10);assert.equal(q.length,5);assert(q.every(p=>close(p.bottom,-.02)&&close(p.top,19.35)));
q=plan(e,20,()=>6,10);assert.equal(q.length,5);assert(q.every(p=>close(p.bottom,-4.02)));
q=plan(e,20,()=>14,10);assert.equal(q.length,5);assert(q.every(p=>close(p.bottom,3.98)));
q=plan(e,20,(x,z)=>10+x*.1-z*.2,10);assert.equal(q.length,5);assert(q.every(p=>p.terrainMax>p.terrainMin&&close(p.terrainMin-p.bottom,.02)));
assert.equal(plan(e,20,()=>40,10).length,0);assert.equal(plan(e,20,()=>NaN,10).length,0);assert.equal(plan({...e,length:9},20,()=>0,0).length,0);
console.log("Library DEM columns: seven scenarios passed");
