// Reuse the existing reference-informed RC/Sangnam facade plan verbatim.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);
const D=JSON.parse(fs.readFileSync(process.argv[2]||"campus-real.json","utf8")),out=[];
for(const id of [136242911,136240952,136187755]){
 const b=D.b.find(b=>b.osm===id);assert(b&&b.p.length>=3,"Missing mapped residence "+id);
 const height=Math.max(2,Math.min(80,Number(b.h)||8)),panels=ctx.PRPG.residenceFacadePlan(b,b.p,height);
 assert(panels.length>0&&panels.length<=10000);
 out.push({id,name:b.n,center:b.c,ring:b.p,height,floors:b.fl,panels,reference:ctx.PRPG.residenceFacadeReference(id).url,page:ctx.PRPG.residenceFacadeReference(id).page});
}
fs.writeFileSync(process.argv[3]||"smoke-output/residence-plans.json",JSON.stringify(out));
