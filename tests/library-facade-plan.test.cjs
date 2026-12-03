const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P={};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../real-world.js'),'utf8'),{PRPG:P});
// Synthetic polygon using the existing landmark anchor points, not real map evidence.
const ring=[[158.2,240.5],[166,267.6],[180,280],[198.9,278.8],[216,270],[232.5,247.5],[249.9,230.7],[200,220]];
const plan=P.libraryFacadePlan(ring,24);
assert(plan.length>0&&plan.length<10000);
assert.equal(P.residenceFacadeName(136182168),'library-reference-facade');
assert.equal(P.residenceFacadePlan({osm:136182168},ring,24).length,plan.length);
assert(new Set(plan.map(p=>p.colour)).size>=4);
assert(plan.some(p=>p.role==='glass'&&p.depth===.19));
assert(plan.some(p=>p.role==='metal'&&p.depth===.245));
assert(plan.some(p=>p.role==='wall'&&p.y1===0&&p.y2===24));
for(const p of plan){
 assert([p.x1,p.x2,p.y1,p.y2,p.depth,p.ux,p.uz,p.nx,p.nz].every(Number.isFinite));
 assert(p.x2>p.x1&&p.y2>p.y1&&p.y1>=0&&p.y2<=24);
 assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-6);
}
assert.equal(P.libraryFacadePlan(ring,NaN).length,0);
assert.equal(P.libraryFacadePlan([[0,0],[0,0],[0,0]],24).length,0);
assert(P.libraryFacadePlan(ring.slice().reverse(),24).length>0);
console.log('library facade shared plan: '+plan.length+' synthetic panels checked');
