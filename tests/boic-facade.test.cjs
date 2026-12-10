const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("real-world.js","utf8"),c);
const P=c.PRPG,b={osm:136186601,fl:4},ring=[[0,0],[40,0],[40,18],[0,18]],height=16;
const snapshot=JSON.stringify(ring),panels=P.residenceFacadePlan(b,ring,height);
assert.equal(JSON.stringify(ring),snapshot);
assert(panels.length>100&&panels.length<=10000);
assert.equal(new Set(panels.map(p=>p.role)).size,4);
for(const part of ["curtain-pane","mullion","transom","cladding","roof-edge","entry-header"])assert(panels.some(p=>p.part===part));
for(const p of panels)assert([p.x1,p.x2,p.y1,p.y2,p.depth,p.nx,p.nz].every(Number.isFinite)&&p.x1>=0&&p.x2>p.x1&&p.y1>=0&&p.y2>p.y1&&p.y2<=height&&p.depth<=.29&&Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-9);
assert.equal(P.boicFacadePlan(b,[...ring].reverse(),height).length,panels.length);
assert.equal(P.boicFacadePlan({...b,osm:1},ring,height).length,0);
assert.equal(P.boicFacadePlan(b,[[0,0],[1,0],[2,0]],height).length,0);
assert.equal(P.boicFacadePlan(b,ring,NaN).length,0);
assert.equal(P.residenceFacadeName(b.osm),"boic-reference-facade");
assert.equal(P.residenceFacadeReference(b.osm).url,"https://brochure.postech.ac.kr/sub/theFirst.php");
// The schematic entrance must not have curtain panes/frames running through it.
const entry=panels.find(p=>p.part==="schematic-entry"),header=panels.find(p=>p.part==="entry-header");
assert(entry&&header);
const sameEdge=p=>p.a[0]===entry.a[0]&&p.a[1]===entry.a[1]&&p.ux===entry.ux&&p.uz===entry.uz;
const curtain=panels.filter(p=>sameEdge(p)&&["curtain-pane","glazing-frame","mullion","transom"].includes(p.part));
assert(curtain.length>0);
for(const p of curtain)assert(!(p.x1<header.x2-1e-9&&p.x2>header.x1+1e-9&&p.y1<header.y2-1e-9&&p.y2>1e-9),"Curtain overlaps schematic entry");
assert(curtain.some(p=>p.y1>=header.y2-1e-9),"Missing glazing above entry");
assert.equal(P.boicDetailVersion,"boic-curtainwall-fascia-v5");
const grade=P.boicPortalPlan(b,ring,height,()=>1.8,0);
assert(grade&&grade.samples.length===22);
assert(Math.abs(grade.portalBottom-1.88)<1e-9);
assert(grade.portalTop-grade.portalBottom>=2-1e-9);
const raised=P.residenceFacadePlan(b,ring,height,grade);
const raisedEntry=raised.find(p=>p.part==="schematic-entry");
assert.equal(raisedEntry.y1,grade.portalBottom);
assert.equal(raisedEntry.y2,grade.portalTop);
const raisedHeader=raised.find(p=>p.part==="entry-header");
for(const p of raised.filter(p=>p.a[0]===raisedEntry.a[0]&&p.a[1]===raisedEntry.a[1]&&p.ux===raisedEntry.ux&&p.uz===raisedEntry.uz&&["curtain-pane","glazing-frame","mullion","transom"].includes(p.part))){
 assert(!(p.x1<raisedHeader.x2-1e-9&&p.x2>raisedHeader.x1+1e-9&&p.y1<raisedHeader.y2-1e-9&&p.y2>raisedEntry.y1+1e-9));
}
const steep=P.boicPortalPlan(b,ring,height,()=>10,0);
assert(steep.portalTop-steep.portalBottom>=2-1e-9);
assert(steep.portalBottom<steep.thresholdDelta,"Unresolved grade must not be treated as cleared");
assert.equal(P.boicPortalPlan(b,ring,height,()=>NaN,0),null);
console.log("BOIC facade bounds, winding, roles, identity and provenance passed",panels.length);

 // The same plan serves the runtime and Blender export. Flat grade is unchanged.
 const isCurtain=p=>["glazing-frame","curtain-pane","mullion","transom"].includes(p.part);
 assert.equal(JSON.stringify(P.residenceFacadePlan(b,ring,height,null,null,()=>0,0)),JSON.stringify(panels));
 for(const polygon of [ring,[...ring].reverse()]){
  const ground=(x,z)=>.6+.11*x+.025*z;
  const original=P.residenceFacadePlan(b,polygon,height);
  const graded=P.residenceFacadePlan(b,polygon,height,null,null,ground,0);
  assert(graded.some(isCurtain));
  assert.equal(JSON.stringify(graded.filter(p=>!isCurtain(p))),JSON.stringify(original.filter(p=>!isCurtain(p))));
  for(const p of graded.filter(isCurtain)){
   const n=Math.max(1,Math.ceil((p.x2-p.x1)/.25));
   for(let k=0;k<=n;k++)for(const d of [.005,.05,.085,.115,.145,p.depth]){
    const s=p.x1+(p.x2-p.x1)*k/n;
    assert(p.y1+1e-8>=ground(p.a[0]+p.ux*s+p.nx*d,p.a[1]+p.uz*s+p.nz*d)+.25,"Buried curtain component");
   }
  }
  assert(graded.some(p=>p.part==="transom"&&p.x2-p.x1<2),"Missing split transom");
 }
 assert(!P.residenceFacadePlan(b,ring,height,null,null,()=>NaN,0).some(isCurtain));
 assert(!P.residenceFacadePlan(b,ring,height,null,null,()=>100,0).some(isCurtain));

// The wide upper cladding band is a schematic interpretation of the official
// exterior photo. No measured thickness or unseen-face geometry is asserted.
for(const polygon of [ring,[...ring].reverse()]){
 const parts=P.boicFacadePlan(b,polygon,height),caps=parts.filter(p=>p.part==="roof-fascia"),joints=parts.filter(p=>p.part==="roof-fascia-joint");
 assert.equal(caps.length,4);assert.equal(joints.length,caps.length);
 for(const cap of caps){
  const same=p=>p.a[0]===cap.a[0]&&p.a[1]===cap.a[1]&&p.ux===cap.ux&&p.uz===cap.uz;
  assert.equal(cap.y2,height);assert(Math.abs(cap.y1-(height-Math.min(2,height/b.fl*.42)))<1e-9);
  assert(joints.some(p=>same(p)&&p.y1>cap.y1&&p.y2<cap.y2&&p.depth>cap.depth));
  for(const p of parts.filter(p=>same(p)&&isCurtain(p)))assert(p.y2<=cap.y1+.026,"Curtain penetrates roof fascia");
 }
 assert(new Set(parts.map(p=>p.role+" "+p.colour)).size<=9,"BOIC material budget");
}
