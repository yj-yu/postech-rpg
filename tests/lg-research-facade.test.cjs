const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('real-world.js','utf8'),ctx);
const P=ctx.PRPG;
// Public campus footprint from OSM in Pages run 47660326127 (23b2e30).
// OSM attribution: https://www.openstreetmap.org/copyright
const ring=[[-276.9,404.8],[-269.4,414.9],[-266.4,412.2],[-246.6,433.6],[-249.5,436.7],[-241.9,446.3],[-225.3,433.1],[-222.1,438],[-213.7,430.7],[-217.2,426.6],[-199.4,412.3],[-207.2,402.2],[-210,404.6],[-212.3,401.4],[-217.7,405.3],[-231.5,389.2],[-226.7,385.4],[-229.2,382.3],[-226.2,379.9],[-234.5,370]];
const b={osm:136961695,fl:4},h=16.4;
const plan=P.lgResearchFacadePlan(b,ring,h),assertions=[];
function check(p,label){assert(p,label);assertions.push(label)}
check(JSON.stringify([...P.lgResearchAtriumEdges(ring)].sort((a,b)=>a-b))==='[2,14]','two transverse mapped edges');
check(plan.length>100&&plan.length<2000,'bounded plan');
check(JSON.stringify(plan)===JSON.stringify(P.residenceFacadePlan(b,ring,h)),'shared runtime/export dispatch');
check(plan.every(p=>p.x1>=0&&p.x2>p.x1&&p.y1>=0&&p.y2>p.y1&&p.y2<=h&&p.depth<=.3&&[p.ux,p.uz,p.nx,p.nz].every(Number.isFinite)),'finite clipped solids');
check(['wall','glass','metal','ledge'].every(r=>plan.some(p=>p.role===r)),'four PBR roles');
check(['granite-cladding','atrium-glazing','corner-glazing','ribbon-window','roof-edge'].every(r=>plan.some(p=>p.part===r)),'distinct architectural features');
for(const edge of P.lgResearchAtriumEdges(ring)){
 const frames=plan.filter(p=>p.edge===edge&&p.part==='atrium-glazing-frame');
 check(frames.length===4&&frames.every((p,i)=>!i||p.x2-p.x1<frames[i-1].x2-frames[i-1].x1),'glazed ends narrow upward');
}
check(P.lgResearchFacadePlan({osm:1},ring,h).length===0,'unrelated buildings unchanged');
check(P.lgResearchFacadePlan(b,[[0,0],[1,1],[2,2]],h).length===0,'degenerate ring rejected');
const reverse=P.lgResearchFacadePlan(b,[...ring].reverse(),h);
check(reverse.length===plan.length,'winding independent panel count');
check(P.residenceFacadeReference(b.osm).url.includes('V34-362.compressed.pdf'),'archival source linked');
check(P.residenceFacadeName(b.osm)==='lg-research-reference-facade','stable facade identity');
// The DEM adjustment is per glazing group and never moves the shell or roof.
const flat=()=>10;
check(JSON.stringify(P.lgResearchFacadePlan(b,ring,h,flat,10))===JSON.stringify(plan),'level ground retains original layout');
const grade=(x,z)=>10+Math.max(0,(x+280)*.07);
const graded=P.lgResearchFacadePlan(b,ring,h,grade,10);
const glazingPart=p=>p.role==='glass'||p.role==='metal'||p.part==='sill';
check(graded.length<plan.length&&graded.some(p=>p.role==='glass'),'steep grade omits buried glazing, retains upper windows');
check(JSON.stringify(graded.filter(p=>!glazingPart(p)))===JSON.stringify(plan.filter(p=>!glazingPart(p))),'granite courses and roof untouched');
check(JSON.stringify(graded)===JSON.stringify(P.residenceFacadePlan(b,ring,h,null,null,grade,10)),'DEM plan shared by runtime and export');
let clear=true;
for(const p of graded.filter(glazingPart)){
 const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
 for(let k=0;k<=n;k++)for(const d of [Math.max(.008,p.depth-.11),p.depth]){
  const x=p.x1+(p.x2-p.x1)*k/n;
  if(10+p.y1<grade(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d))clear=false;
 }
}
check(clear,'all surviving glass, frames and sills above sampled grade');
check(P.lgResearchFacadePlan(b,ring,h,()=>NaN,10).every(p=>!glazingPart(p)),'nonfinite grade cannot certify a window');
console.log('LG research facade: '+assertions.length+' assertions, '+plan.length+' panels');
