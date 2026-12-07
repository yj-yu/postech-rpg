// Staged portal only: existing student union shell and clock remain in game.
// Reuse the actual runtime atrium plan and frontage transform, no photo pixels.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("facade-models.js","utf8"),ctx);
const P=ctx.PRPG;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);assert(n>1e-8);return mul(a,1/n)};
function candidate(b,grade=null){
 const height=Math.max(2,Math.min(80,Number(b.h)||8));
 const plan=grade?.plan??P.studentUnionAtriumPlan(height),placement=P.studentUnionPlacement(b.p);
 assert(plan&&placement,"Student union plan/placement unavailable");
 assert(Array.isArray(b.c)&&b.c.length===2&&b.c.every(Number.isFinite));
 const {center,angle,side}=placement,c=Math.cos(angle),s=Math.sin(angle),panels=[];
 function world([x,y,z]){z*=side;return [center[0]+c*x-s*z,y+(grade?.lift??0),center[1]+s*x+c*z]}
 function solid(vertices,colour,role,part){
  assert(vertices.length===8&&vertices.flat().every(Number.isFinite));
  panels.push({vertices:vertices.map(world),colour,role,part});
 }
 function slab(w,h,d,y,z,colour,role,part){
  const corners=[[-w/2,y-h/2],[w/2,y-h/2],[w/2,y+h/2],[-w/2,y+h/2]];
  solid([z-d/2,z+d/2].flatMap(k=>corners.map(([x,y])=>[x,y,k])),colour,role,part);
 }
 // Material-only staged revision: the brochure map_116 shows lighter lower door
 // glass and dark door frames distinct from the burgundy upper atrium. Exact
 // tint and optical properties are schematic; no source photo pixels.
 slab(8.3,2.8,2.2,1.40,1.12,"#cbb8aa","wall","stone-base");
 slab(6.7,2.3,.14,1.36,2.28,"#716c70","glass","entry-glass");
 for(const [i,face] of plan.faces.entries()){
  const n=mul(unit(cross(sub(face[1],face[0]),sub(face[2],face[0]))),.025);
  solid([-1,1].flatMap(k=>face.map(v=>add(v,mul(n,k)))),i?"#b1bcc0":"#788990","glass",i?"roof-glass":"wall-glass");
 }
 for(const [i,bar] of [...plan.bars,...plan.entryBars].entries()){
  const axis=unit(sub(bar.b,bar.a)),ref=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0];
  const u=mul(unit(cross(axis,ref)),.0375),v=mul(unit(cross(axis,u)),.0375);
  solid([bar.a,bar.b].flatMap(p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([j,k])=>add(p,add(mul(u,j),mul(v,k))))),i<plan.bars.length?"#785d65":"#3e4546","metal",i<plan.bars.length?"atrium-mullion":"entry-mullion");
 }
 assert.equal(panels.length,35);
 const result={id:b.osm,name:b.n,center:b.c,ring:b.p,height,floors:b.fl,panels,planVersion:grade?"student-union-upper-portal-candidate-v1":"student-union-portal-candidate-v1",reference:plan.reference,page:null,scope:"portal-only-not-runtime",materialRevision:"student-union-pbr-v2"};
 if(grade){
  assert(grade.scope==="upper-grade-preview-only"&&grade.entranceOsm===1494285192);
  assert(grade.lift>=.5&&grade.lift<=6&&grade.upperScale>=.60&&grade.upperScale<=1);
  assert(Math.max(...panels.flatMap(p=>p.vertices.map(v=>v[1])))<=height-.15,"Upper portal exceeds existing roof");
  result.grade={entranceOsm:grade.entranceOsm,lift:grade.lift,upperScale:grade.upperScale,threshold:grade.threshold,baseY:grade.threshold-grade.lift-.21,stairStatus:grade.stairStatus};
 }
 return result;
}
function selfTest(){
 const b={osm:135973505,n:"fixture",h:12,fl:4,c:[-196,246],p:[[-206,240],[-186,240],[-186,252],[-206,252]]};
 const a=candidate(b),rev=candidate({...b,p:[...b.p].reverse()});
 const bounds=p=>[0,1,2].flatMap(i=>{const vals=p.panels.flatMap(x=>x.vertices.map(v=>v[i]));return [Math.min(...vals),Math.max(...vals)]});
 assert.equal(a.panels.filter(p=>p.part.endsWith("mullion")).length,31);
 assert.equal(new Set(a.panels.map(p=>p.colour)).size,6);
 assert.equal(a.materialRevision,"student-union-pbr-v2");
 assert.equal(a.panels.find(p=>p.part==="entry-glass").colour,"#716c70");
 assert(a.panels.filter(p=>p.part==="entry-mullion").every(p=>p.colour==="#3e4546"));
 assert(a.panels.filter(p=>p.part==="atrium-mullion").every(p=>p.colour==="#785d65"));
 assert(bounds(a).every((v,i)=>Math.abs(v-bounds(rev)[i])<1e-8));
 assert(a.panels.every(p=>new Set(p.vertices.map(v=>v.join(","))).size===8));
 assert.throws(()=>candidate({...b,h:6}));
 assert.throws(()=>candidate({...b,p:[]}));
 const lift=1.5,original=P.studentUnionAtriumPlan(b.h),scale=.85;
 const shrink=([x,y,z])=>[x,y<=2.8?y:2.8+(y-2.8)*scale,z];
 const grade={scope:"upper-grade-preview-only",entranceOsm:1494285192,lift,upperScale:scale,threshold:31.71,stairStatus:"unverified-dem-does-not-establish-stairs",plan:{...original,faces:original.faces.map(f=>f.map(shrink)),bars:original.bars.map(({a,b})=>({a:shrink(a),b:shrink(b)}))}};
 const upper=candidate(b,grade);
 assert.equal(upper.planVersion,"student-union-upper-portal-candidate-v1");
 for(const part of ["stone-base","entry-glass","entry-mullion"]){
  const original=a.panels.filter(p=>p.part===part),raised=upper.panels.filter(p=>p.part===part);
  assert.equal(original.length,raised.length);
  original.forEach((p,i)=>p.vertices.forEach((v,j)=>assert(v.every((x,k)=>Math.abs(raised[i].vertices[j][k]-x-(k===1?lift:0))<1e-8))));
 }
 assert.throws(()=>candidate(b,{...grade,lift:6,plan:original}),/roof/);
 console.log("Student union baseline and upper portal plan fixtures passed");
}
if(process.argv[2]==="--self-test")selfTest();
else{
 const D=JSON.parse(fs.readFileSync(process.argv[2]||"campus-real.json","utf8"));
 const b=D.b.find(b=>b.osm===135973505);assert(b,"Mapped student union missing");
 let grade=null;
 if(process.argv[4]==="--upper-grade"){
  // Use precisely the runtime DEM sampler and shell base, not a second height model.
  vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);
  const ground=P.heightSampler(D),height=Math.max(2,Math.min(80,Number(b.h)||8));
  const base=Math.min(...b.p.map(p=>ground(...p)));
  const floor=P.buildingPlinthPlan(b,b.p,ground,height,base)?.baseY??base;
  grade=P.studentUnionUpperGradePlan(b.p,height,floor,ground,D.fx?.find(n=>n.osm===1494285192));
  assert(grade,"Mapped upper portal no longer fits; do not substitute a guessed candidate");
 }
 fs.writeFileSync(process.argv[3]||"smoke-output/student-union-plan.json",JSON.stringify([candidate(b,grade)]));
}
