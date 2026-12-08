// GIFT reference-informed facade shares the existing indexed-panel/export pipeline.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('real-world.js','utf8'),ctx);
const P=ctx.PRPG,b={osm:137110020,fl:5},ring=[[0,0],[38,0],[38,18],[0,18]],height=19.5;
function check(r){
 const plan=P.giftFacadePlan(b,r,height);
 assert(plan.length>0&&plan.length<=10000);
 assert.equal(P.residenceFacadePlan(b,r,height).length,plan.length);
 for(const p of plan){
  assert(p.x2>p.x1&&p.y2>p.y1&&p.y1>=0&&p.y2<=height&&p.depth>0&&p.depth<=.38);
  assert([p.ux,p.uz,p.nx,p.nz,p.x1,p.x2,p.y1,p.y2,p.depth].every(Number.isFinite));
  assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-9);
  assert(Math.abs(p.nx*p.ux+p.nz*p.uz)<1e-9);
  const [a,z]=p.a,mid=[19,9];
  assert((a-mid[0])*p.nx+(z-mid[1])*p.nz>0,'outward normal');
 }
 for(const part of ['silver-cladding','ribbon-glazing','central-glazing','horizontal-louver','schematic-entry','roof-edge'])assert(plan.some(p=>p.part===part),part);
 assert.equal(new Set(plan.filter(p=>p.part==='central-glazing').map(p=>p.edge)).size,1);
 assert.equal(new Set(plan.map(p=>p.role)).size,4);
 assert.equal(Math.min(...plan.map(p=>p.y1)),0);assert.equal(Math.max(...plan.map(p=>p.y2)),height);
 assert.equal(P.giftFacadePlan({...b,fl:4},r,height).length,0);
 assert.equal(P.giftFacadePlan({...b,osm:1},r,height).length,0);
 assert.equal(P.giftFacadePlan(b,r,NaN).length,0);
 return plan.length;
}
assert.equal(check(ring),check([...ring].reverse()));
assert.equal(P.giftFacadePlan(b,[[0,0],[1,1],[2,2]],height).length,0);
assert.equal(P.residenceFacadeName(b.osm),'gift-reference-facade');
assert.equal(P.giftDetailVersion,'gift-entry-framing-v5');
console.log('GIFT facade plan: role, identity, winding, floor, envelope and source guards passed');

// Regression: the real v1 screenshot showed an entry buried by ~2 m.
const grade=(x,z)=>12+2.02+x*.01;
const entry=P.residenceFacadePlan(b,ring,height,null,null,grade,12).find(p=>p.part==='schematic-entry');
assert(entry&&entry.y1>2.1&&Math.abs(entry.y2-entry.y1-2.1)<1e-9);
for(let i=0;i<=20;i++){const x=entry.x1+(entry.x2-entry.x1)*i/20;for(const d of [.05,.32,.50])assert(entry.y1+12-grade(entry.a[0]+entry.ux*x+entry.nx*d,entry.a[1]+entry.uz*x+entry.nz*d)>=.119);}
assert(!P.giftFacadePlan(b,ring,height,()=>NaN,12).some(p=>p.part==='schematic-entry'));
assert(!P.giftFacadePlan(b,ring,height,()=>100,12).some(p=>p.part==='schematic-entry'));
console.log('GIFT DEM entrance clearance and invalid grade guards passed');

// Silver frame geometry must survive both ring windings and have real depth.
for(const r of [ring,[...ring].reverse()]){
 const frames=P.giftFacadePlan(b,r,height).filter(p=>p.part==='diagonal-frame'||p.part==='upper-frame');
 assert.equal(frames.length,2);
 for(const p of frames){
  assert.equal(p.vertices.length,8);
  assert(p.vertices.every(v=>v.length===3&&v.every(Number.isFinite)));
  for(let k=0;k<4;k++){
   const a=p.vertices[k],b=p.vertices[k+4];
   assert(Math.abs(b[0]-a[0]-.09*p.nx)<1e-9&&Math.abs(b[2]-a[2]-.09*p.nz)<1e-9);
   assert.equal(a[1],b[1]);
  }
 }
 const d=frames.find(p=>p.part==='diagonal-frame');
 assert(Math.abs(d.vertices[1][1]-d.vertices[0][1])>height*.4);
 assert(Math.min(...d.vertices.map(v=>v[1]))>height*.30);
}
console.log('GIFT diagonal and upper frame solid geometry checks passed');

 // Each level has eight joined chords; no rectangular fallback or gaps.
 for(const r of [ring,[...ring].reverse()]){
  const panes=P.giftFacadePlan(b,r,height).filter(p=>p.part==='central-glazing');
  assert.equal(panes.length,40);
  for(let j=0;j<5;j++){
   const row=panes.slice(j*8,(j+1)*8);
   for(const p of row)assert(p.vertices?.length===8&&p.vertices.every(v=>v.every(Number.isFinite)));
   for(let k=0;k<7;k++)for(let a=0;a<3;a++)
    assert(Math.abs(row[k].vertices[5][a]-row[k+1].vertices[4][a])<1e-9,'adjacent glass seam');
   const depth=(p,v)=>(v[0]-p.a[0])*p.nx+(v[2]-p.a[1])*p.nz;
   const depths=[depth(row[0],row[0].vertices[4]),...row.map(p=>depth(p,p.vertices[5]))];
   assert(Math.abs(depths[0]-.12)<1e-9&&Math.abs(depths[4]-.26)<1e-9&&Math.abs(depths[8]-.12)<1e-9);
   assert(depths.slice(1,5).every((d,i)=>d>depths[i]));
   assert(depths.slice(5).every((d,i)=>d<depths[i+4]));
  }
 }
 console.log('GIFT curved glazing: continuous eight-chord panes on all five storeys');

 // The glazed portal is divided by five vertical members and a top header.
 // These visual-only parts follow the existing DEM-aligned portal, without
 // changing the building envelope, terrain or collision.
 for(const r of [ring,[...ring].reverse()]){
  const plan=P.giftFacadePlan(b,r,height,grade,12);
  const portal=plan.find(p=>p.part==='schematic-entry');
  const mullions=plan.filter(p=>p.part==='entry-mullion');
  const headers=plan.filter(p=>p.part==='entry-header');
  assert(portal);assert.equal(mullions.length,5);assert.equal(headers.length,1);
  for(const p of [...mullions,...headers]){
   assert.equal(p.edge,portal.edge);assert.equal(p.role,'metal');
   assert(p.depth>portal.depth&&p.depth<=.38);
   assert(p.x1>=portal.x1&&p.x2<=portal.x2&&p.y1>=portal.y1&&p.y2<=portal.y2);
  }
  for(let k=1;k<mullions.length;k++)assert(mullions[k].x1>mullions[k-1].x2);
  assert.equal(headers[0].y2,portal.y2);
 }
 for(const g of [()=>NaN,()=>100])
  assert(!P.giftFacadePlan(b,ring,height,g,12).some(p=>p.part==='entry-mullion'||p.part==='entry-header'));
 console.log('GIFT DEM-aligned entry frame and no-orphan guards passed');
