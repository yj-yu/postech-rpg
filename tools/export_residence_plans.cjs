// Reuse the existing reference-informed RC/Sangnam facade plan verbatim.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);vm.runInContext(fs.readFileSync("facade-models.js","utf8"),ctx);
const D=JSON.parse(fs.readFileSync(process.argv[2]||"campus-real.json","utf8")),out=[];
for(const id of [136242911,136240952,136187755,136188889,136182168,397201294,136961863,136179047,942763731,136189135,136961597,136186601,136961695,137110020,639992759]){
 const b=D.b.find(b=>b.osm===id);assert(b&&b.p.length>=3,"Missing mapped residence "+id);
 const height=Math.max(2,Math.min(80,Number(b.h)||8)),ground=ctx.PRPG.heightSampler(D);
 const base=Math.min(...b.p.map(p=>ground(...p)));
 const floor=ctx.PRPG.buildingPlinthPlan(b,b.p,ground,height,base)?.baseY??base;
 const frontage=id===136187755?ctx.PRPG.communityFrontage(b.p,height,b.fl,ground,floor):id===136188889?ctx.PRPG.memorialFrontage(b.p,ground,floor):id===136179047?ctx.PRPG.posplexFrontage(b.p,height,ground,floor):id===136186601?ctx.PRPG.boicPortalPlan(b,b.p,height,ground,floor):null;
 const panels=id===942763731?ctx.PRPG.changeupDetailPlan(b.p,height):ctx.PRPG.residenceFacadePlan(b,b.p,height,frontage,id===397201294?D.b.find(q=>q.osm===136182168)?.c:null,ground,floor);
 assert(panels.length>0&&panels.length<=10000);
 out.push({id,name:b.n,center:b.c,ring:b.p,height,floors:id===136182168?6:b.fl,frontage:frontage?.edge??null,portalBottom:frontage?([136179047,136186601].includes(id)?frontage.portalBottom:id===136188889?ctx.PRPG.memorialPortalBottom(height/Math.max(1,Math.min(16,Math.round(Number(b.fl)||4))),frontage.thresholdDelta):ctx.PRPG.communityPortalBounds(height/Math.max(1,Math.min(16,Math.round(Number(b.fl)||4))),frontage.thresholdDelta).bottom):null,panels,planVersion:id===397201294?ctx.PRPG.c5DetailVersion:id===136961863?ctx.PRPG.gymDetailVersion:id===639992759?ctx.PRPG.nintDetailVersion:id===137110020?ctx.PRPG.giftDetailVersion:id===942763731?ctx.PRPG.changeupDetailVersion:id===136189135?ctx.PRPG.engineering1DetailVersion:id===136961597?ctx.PRPG.piaiDetailVersion:id===136186601?ctx.PRPG.boicDetailVersion:id===136961695?ctx.PRPG.lgResearchDetailVersion:null,tower:id===136188889?ctx.PRPG.memorialClockPlan(b.p,height):[],reference:ctx.PRPG.residenceFacadeReference(id).url,page:ctx.PRPG.residenceFacadeReference(id).page});
}
const output=process.argv[3]||"smoke-output/residence-plans.json";
fs.writeFileSync(output,JSON.stringify(out));
// Same generated map and runtime floor calculation as the facade export.
const {audit}=require("./audit_building_grade.cjs");
const path=require("node:path");
fs.writeFileSync(path.join(path.dirname(output),"building-grade-audit.json"),JSON.stringify(out.map(p=>audit(D,p.id,ctx.PRPG)),null,2));
