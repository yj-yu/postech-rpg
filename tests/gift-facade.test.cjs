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
assert.equal(P.giftDetailVersion,'gift-silver-louver-schematic-v1');
console.log('GIFT facade plan: role, identity, winding, floor, envelope and source guards passed');
