const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('real-world.js','utf8'),ctx);
const P=ctx.PRPG,b={osm:639992759,fl:6},ring=[[0,0],[52,0],[52,18],[0,18]],height=23.2;
function check(r){
 const plan=P.nintFacadePlan(b,r,height);
 assert(plan.length>0&&plan.length<=10000);
 assert.equal(P.residenceFacadePlan(b,r,height).length,plan.length);
 for(const part of ['pale-cladding','ribbon-glass','punched-glass','horizontal-rail','mullion','roof-edge'])assert(plan.some(p=>p.part===part),part);
 assert.equal(new Set(plan.map(p=>p.role)).size,4);
 for(const p of plan){
  const len=Math.hypot(r[(p.edge+1)%r.length][0]-r[p.edge][0],r[(p.edge+1)%r.length][1]-r[p.edge][1]);
  assert(p.x1>=0&&p.x2<=len&&p.x2>p.x1&&p.y1>=0&&p.y2<=height&&p.y2>p.y1&&p.depth>0&&p.depth<=.19);
  assert([p.ux,p.uz,p.nx,p.nz,p.x1,p.x2,p.y1,p.y2,p.depth].every(Number.isFinite));
  assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-9);
  assert((p.a[0]-26)*p.nx+(p.a[1]-9)*p.nz>0,'outward normal');
 }
 assert.deepEqual([...new Set(plan.filter(p=>p.part==='ribbon-glass').map(p=>p.floor))].sort(),[0,1,2,3,4]);
 assert(plan.some(p=>p.part==='punched-glass'&&p.floor===5));
 return plan.length;
}
assert.equal(check(ring),check([...ring].reverse()));
assert.equal(P.nintFacadePlan({...b,osm:1},ring,height).length,0);
assert.equal(P.nintFacadePlan({...b,fl:0},ring,height).length,0);
assert.equal(P.nintFacadePlan(b,ring,NaN).length,0);
assert.equal(P.nintFacadePlan(b,[[0,0],[1,1],[2,2]],height).length,0);
assert.equal(P.residenceFacadeName(b.osm),'nint-fab1-reference-facade');
assert.equal(P.nintDetailVersion,'nint-fab1-ribbon-v1');
console.log('NINT FAB I six-storey schematic glazing, identity, winding, roles and bounds passed');
