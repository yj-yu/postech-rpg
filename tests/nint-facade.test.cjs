const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('real-world.js','utf8'),ctx);
const P=ctx.PRPG,b={osm:639992759,fl:6},ring=[[0,0],[52,0],[52,18],[0,18]],height=23.2;
function check(r){
 const plan=P.nintFacadePlan(b,r,height);
 assert(plan.length>0&&plan.length<=10000);
 assert.equal(P.residenceFacadePlan(b,r,height).length,plan.length);
 for(const part of ['pale-cladding','ribbon-glass','punched-glass','horizontal-rail','lower-horizontal-rail','mullion','roof-fascia','roof-edge'])assert(plan.some(p=>p.part===part),part);
 assert.equal(new Set(plan.map(p=>p.role)).size,4);
 for(const p of plan){
  const len=Math.hypot(r[(p.edge+1)%r.length][0]-r[p.edge][0],r[(p.edge+1)%r.length][1]-r[p.edge][1]);
  assert(p.x1>=0&&p.x2<=len&&p.x2>p.x1&&p.y1>=0&&p.y2<=height&&p.y2>p.y1&&p.depth>0&&p.depth<=.34);
  assert([p.ux,p.uz,p.nx,p.nz,p.x1,p.x2,p.y1,p.y2,p.depth].every(Number.isFinite));
  assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-9);
  assert((p.a[0]-26)*p.nx+(p.a[1]-9)*p.nz>0,'outward normal');
 }
 assert.deepEqual([...new Set(plan.filter(p=>p.part==='ribbon-glass').map(p=>p.floor))].sort(),[0,1,2,3,4]);
 assert(plan.some(p=>p.part==='punched-glass'&&p.floor===5));
 for(let edge=0;edge<r.length;edge++){
  const cap=plan.find(p=>p.edge===edge&&p.part==='roof-edge'),fascia=plan.find(p=>p.edge===edge&&p.part==='roof-fascia');
  assert(cap&&fascia&&cap.y2===height&&cap.y1===fascia.y2&&cap.depth>fascia.depth);
 }
 for(const upper of plan.filter(p=>p.part==='horizontal-rail')){
  const lower=plan.find(p=>p.part==='lower-horizontal-rail'&&p.edge===upper.edge&&p.floor===upper.floor);
  const glass=plan.find(p=>p.part==='ribbon-glass'&&p.edge===upper.edge&&p.floor===upper.floor);
  assert(lower&&glass&&lower.y2<glass.y1&&glass.y2<upper.y1&&lower.depth===upper.depth);
  assert.equal(lower.x1,upper.x1);assert.equal(lower.x2,upper.x2);
 }
 assert.equal(plan.filter(p=>p.part==='horizontal-rail').length,plan.filter(p=>p.part==='lower-horizontal-rail').length);
 return plan.length;
}
assert.equal(check(ring),check([...ring].reverse()));
assert.equal(P.nintFacadePlan({...b,osm:1},ring,height).length,0);
assert.equal(P.nintFacadePlan({...b,fl:0},ring,height).length,0);
assert.equal(P.nintFacadePlan(b,ring,NaN).length,0);
assert.equal(P.nintFacadePlan(b,[[0,0],[1,1],[2,2]],height).length,0);
assert.equal(P.residenceFacadeName(b.osm),'nint-fab1-reference-facade');
assert.equal(P.nintDetailVersion,'nint-fab1-grade-contact-v3');
console.log('NINT FAB I six-storey schematic glazing, identity, winding, roles and bounds passed');

const baseline=P.nintFacadePlan(b,ring,height);
assert.equal(JSON.stringify(P.nintFacadePlan(b,ring,height,()=>0,0)),JSON.stringify(baseline));
for(const shape of [ring,[...ring].reverse()])for(const grade of [(x,z)=>x*.37,(x,z)=>z*.85,(x,z)=>9+Math.sin(x*.1)*4,()=>height+2]){
 const plan=P.nintFacadePlan(b,shape,height,grade,0);
 assert.equal(JSON.stringify(plan),JSON.stringify(P.residenceFacadePlan(b,shape,height,null,null,grade,0)));
 const old=P.nintFacadePlan(b,shape,height);
 assert.equal(JSON.stringify(plan.filter(p=>p.role==='wall'||p.role==='ledge')),JSON.stringify(old.filter(p=>p.role==='wall'||p.role==='ledge')));
 for(const p of plan.filter(p=>p.role==='glass'||p.role==='metal')){
  const n=Math.ceil((p.x2-p.x1)/.25);
  for(let k=0;k<=n;k++){
   const x=p.x1+(p.x2-p.x1)*k/n;
   const g=grade(p.a[0]+p.ux*x+p.nx*p.depth,p.a[1]+p.uz*x+p.nz*p.depth);
   assert(p.y1>=g+.10-1e-8,'decorative glazing/trim intersects terrain');
  }
 }
 for(const p of plan.filter(p=>p.part==='horizontal-rail'))assert(plan.some(q=>q.part==='lower-horizontal-rail'&&q.edge===p.edge&&q.floor===p.floor&&q.x1===p.x1&&q.x2===p.x2));
 assert(plan.filter(p=>p.role==='glass').length<=old.filter(p=>p.role==='glass').length);
}
assert(P.nintFacadePlan(b,ring,height,()=>height+2,0).every(p=>p.role==='wall'||p.role==='ledge'));
assert(P.nintFacadePlan(b,ring,height,()=>NaN,0).every(p=>p.role==='wall'||p.role==='ledge'));
console.log('NINT grade-contact: flat parity, slope, reversed winding, buried and invalid DEM passed');
