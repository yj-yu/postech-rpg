// Staged portal only: existing student union shell and clock remain in game.
// Reuse the actual runtime atrium plan and frontage transform, no photo pixels.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("facade-models.js","utf8"),ctx);
const P=ctx.PRPG;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);assert(n>1e-8);return mul(a,1/n)};
function candidate(b){
 const height=Math.max(2,Math.min(80,Number(b.h)||8));
 const plan=P.studentUnionAtriumPlan(height),placement=P.studentUnionPlacement(b.p);
 assert(plan&&placement,"Student union plan/placement unavailable");
 assert(Array.isArray(b.c)&&b.c.length===2&&b.c.every(Number.isFinite));
 const {center,angle,side}=placement,c=Math.cos(angle),s=Math.sin(angle),panels=[];
 function world([x,y,z]){z*=side;return [center[0]+c*x-s*z,y,center[1]+s*x+c*z]}
 function solid(vertices,colour,role,part){
  assert(vertices.length===8&&vertices.flat().every(Number.isFinite));
  panels.push({vertices:vertices.map(world),colour,role,part});
 }
 function slab(w,h,d,y,z,colour,role,part){
  const corners=[[-w/2,y-h/2],[w/2,y-h/2],[w/2,y+h/2],[-w/2,y+h/2]];
  solid([z-d/2,z+d/2].flatMap(k=>corners.map(([x,y])=>[x,y,k])),colour,role,part);
 }
 // Flat glass tint is an approximation of the procedural texture.
 slab(8.3,2.8,2.2,1.40,1.12,"#cbb8aa","wall","stone-base");
 slab(6.7,2.3,.14,1.36,2.28,"#434650","glass","entry-glass");
 for(const [i,face] of plan.faces.entries()){
  const n=mul(unit(cross(sub(face[1],face[0]),sub(face[2],face[0]))),.025);
  solid([-1,1].flatMap(k=>face.map(v=>add(v,mul(n,k)))),i?"#b1bcc0":"#788990","glass",i?"roof-glass":"wall-glass");
 }
 for(const [i,bar] of [...plan.bars,...plan.entryBars].entries()){
  const axis=unit(sub(bar.b,bar.a)),ref=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0];
  const u=mul(unit(cross(axis,ref)),.0375),v=mul(unit(cross(axis,u)),.0375);
  solid([bar.a,bar.b].flatMap(p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([j,k])=>add(p,add(mul(u,j),mul(v,k))))),"#785d65","metal",i<plan.bars.length?"atrium-mullion":"entry-mullion");
 }
 assert.equal(panels.length,35);
 return {id:b.osm,name:b.n,center:b.c,ring:b.p,height,floors:b.fl,panels,planVersion:"student-union-portal-candidate-v1",reference:plan.reference,page:null,scope:"portal-only-not-runtime"};
}
function selfTest(){
 const b={osm:135973505,n:"fixture",h:12,fl:4,c:[-196,246],p:[[-206,240],[-186,240],[-186,252],[-206,252]]};
 const a=candidate(b),rev=candidate({...b,p:[...b.p].reverse()});
 const bounds=p=>[0,1,2].flatMap(i=>{const vals=p.panels.flatMap(x=>x.vertices.map(v=>v[i]));return [Math.min(...vals),Math.max(...vals)]});
 assert.equal(a.panels.filter(p=>p.part.endsWith("mullion")).length,31);
 assert.equal(new Set(a.panels.map(p=>p.colour)).size,5);
 assert(bounds(a).every((v,i)=>Math.abs(v-bounds(rev)[i])<1e-8));
 assert(a.panels.every(p=>new Set(p.vertices.map(v=>v.join(","))).size===8));
 assert.throws(()=>candidate({...b,h:6}));
 assert.throws(()=>candidate({...b,p:[]}));
 console.log("Student union portal plan fixture passed");
}
if(process.argv[2]==="--self-test")selfTest();
else{
 const D=JSON.parse(fs.readFileSync(process.argv[2]||"campus-real.json","utf8"));
 const b=D.b.find(b=>b.osm===135973505);assert(b,"Mapped student union missing");
 fs.writeFileSync(process.argv[3]||"smoke-output/student-union-plan.json",JSON.stringify([candidate(b)]));
}
