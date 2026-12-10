const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("real-world.js","utf8"),c);
const P=c.PRPG,ring=[[0,0],[30,0],[30,12],[0,12]];
const a=P.residenceFacadePlan({osm:136242911,fl:13},ring,50.6);
const b=P.residenceFacadePlan({osm:136240952,fl:4},ring,15.8);
assert(a.length>b.length&&b.length>0);
assert(a.some(p=>p.colour==="#d3a24f")&&a.some(p=>p.colour==="#925346"));
assert(b.some(p=>p.colour==="#a2513d"));
for(const list of [a,b])for(const p of list)assert([p.x1,p.x2,p.y1,p.y2,p.depth,p.nx,p.nz].every(Number.isFinite)&&p.y2>p.y1&&p.x2>p.x1);
assert(P.housingRoofProfile({osm:136242911}).colour!==P.housingRoofProfile({osm:136240952}).colour);
assert.equal(P.housingRoofProfile({osm:999}),null);assert.equal(P.residenceFacadePlan({osm:999},ring,10).length,0);
console.log("Residence reference facade and roof plans passed");

 // C5: independent material bands, narrow and broad glazing, OSM footprint retained.
 {
 const shape=[[0,0],[56,0],[56,23],[0,23]],snapshot=JSON.stringify(shape);
 const panels=P.residenceFacadePlan({osm:397201294,fl:7},shape,28);
 assert(panels.length>100&&panels.length<=10000);
 assert.equal(JSON.stringify(shape),snapshot);
 assert.equal(new Set(panels.map(p=>p.role)).size,4);
 assert(new Set(panels.map(p=>p.colour)).size>=5);
 assert(panels.every(p=>p.x1>=0&&p.x2>p.x1&&p.y1>=0&&p.y2<=28&&p.y2>p.y1&&p.depth<=.19));
 assert.equal(panels.filter(p=>p.role==="ledge").length,35);
 assert(panels.some(p=>p.role==="glass"&&p.a[0]===56&&p.a[1]===0));
 assert.equal(P.c5FacadePlan(shape,28,0).length,0);
 assert.equal(P.c5FacadePlan([[0,0],[1,0],[2,0]],28,7).length,0);
 const reverse=P.c5FacadePlan([...shape].reverse(),28,7);
 assert.equal(reverse.length,panels.length);
 const front=P.c5FacadePlan(shape,28,7,[28,-30]);
 const back=P.c5FacadePlan(shape,28,7,[28,70]);
 const core=q=>q.filter(p=>p.colour==="#3f7476");
 assert(core(front).length>=7&&core(front).every(p=>p.a[1]===0&&p.nz===-1));
 assert(core(back).length===core(front).length&&core(back).every(p=>p.a[1]===23&&p.nz===1));
 assert.equal(new Set(core(front).map(p=>Math.floor(p.y1/4))).size,7);
 const left=Math.min(...core(front).map(p=>p.x1)),right=Math.max(...core(front).map(p=>p.x2));
 assert(left>20&&right<36);
 assert(front.filter(p=>p.role==="ledge"&&p.a[1]===0&&p.nz===-1).every(p=>p.x2<=left||p.x1>=right));
 const flipped=P.c5FacadePlan([...shape].reverse(),28,7,[28,-30]);
 assert.equal(flipped.length,front.length);
 assert(core(flipped).every(p=>p.a[1]===0&&p.nz===-1));
 assert.equal(P.c5FacadePlan(shape,28,7,[NaN,0]).length,panels.length);
 assert.equal(P.residenceFacadeName(397201294),"c5-reference-facade");
 console.log("C5 facade: 7 storeys, four material roles, bounds and reversed winding passed",panels.length);
 }

 {
 const shape=[[0,0],[74,0],[74,46],[0,46]],snapshot=JSON.stringify(shape);
 const b={osm:136961863,fl:3},h=18;
 const panels=P.residenceFacadePlan(b,shape,h);
 assert(panels.length>100&&panels.length<=10000);
 assert.equal(JSON.stringify(shape),snapshot);
 assert.equal(new Set(panels.map(p=>p.role)).size,4);
 assert(panels.filter(p=>p.role==="glass").every(p=>p.a[1]===0&&p.nz===-1));
 assert(panels.some(p=>p.role==="glass"&&p.y1<h*.2));
 assert(panels.some(p=>p.role==="glass"&&p.y2>h*.75));
 assert(panels.some(p=>p.colour==="#783e46"&&p.role==="metal"));
 assert(panels.every(p=>[p.x1,p.x2,p.y1,p.y2,p.depth,p.nx,p.nz].every(Number.isFinite)&&p.x1>=0&&p.x2>p.x1&&p.y1>=0&&p.y2<=h&&p.y2>p.y1&&Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-8));
 assert(P.gymFacadePlan({...b,col:"#112233"},shape,h).filter(p=>p.role==="wall").every(p=>p.colour==="#112233"));
 assert.equal(P.gymFacadePlan(b,[[0,0],[1,0],[2,0]],h).length,0);
 assert.equal(P.gymFacadePlan(b,shape,NaN).length,0);
 assert.equal(P.residenceFacadeName(136961863),"gym-reference-facade");
 console.log("Gym facade: glass grid, trim, material roles, OSM color and bounds passed",panels.length);
 }

{
 const shape=[[0,0],[60,0],[60,22],[0,22]],h=15,b={osm:136179047,fl:3};
 const panels=P.residenceFacadePlan(b,shape,h);
 assert(panels.length>100&&panels.length<=10000);
 assert.equal(new Set(panels.map(p=>p.role)).size,4);
 assert(panels.some(p=>p.colour==="#599e98"&&p.role==="glass"));
 assert(panels.some(p=>p.colour==="#a94a54"&&p.y1>h*.8));
 assert(panels.some(p=>p.colour==="#d6d2c5"&&p.role==="ledge"));
 assert(panels.every(p=>[p.x1,p.x2,p.y1,p.y2,p.nx,p.nz,p.depth].every(Number.isFinite)&&p.x1>=0&&p.x2>p.x1&&p.y1>=0&&p.y2<=h&&p.y2>p.y1));
 assert.equal(P.posplexFacadePlan(b,[[0,0],[1,0],[2,0]],h).length,0);
 assert.equal(P.posplexFacadePlan(b,shape,NaN).length,0);
 assert.equal(P.residenceFacadeName(136179047),"posplex-reference-facade");
 console.log("POSPLEX reference facade: material roles, portal, sign zone and bounds",panels.length);
}

 // PIAI: independent cladding / grouped glazing geometry; only exterior
 // characteristics visible in public photos, not a surveyed elevation.
 {
 const shape=[[0,0],[42,0],[42,18],[0,18]],b={osm:136961597,fl:4},h=16,snapshot=JSON.stringify(shape);
 const p=P.residenceFacadePlan(b,shape,h);
 assert(p.length>100&&p.length<=10000);
 assert.equal(JSON.stringify(shape),snapshot);
 assert.equal(P.residenceFacadeName(b.osm),"piai-reference-facade");
 assert.equal(P.piaiDetailVersion,"piai-cladding-window-groups-grade-v2");
 assert.equal(new Set(p.map(x=>x.role)).size,4);
 for(const part of ["cladding","vertical-joint","horizontal-joint","window-frame","glazing","mullion","window-sill","roof-edge"])assert(p.some(x=>x.part===part));
 for(const x of p){assert([x.x1,x.x2,x.y1,x.y2,x.depth,x.nx,x.nz].every(Number.isFinite));assert(x.x1>=0&&x.x2>x.x1&&x.y1>=0&&x.y2>x.y1&&x.y2<=h);assert(Math.abs(Math.hypot(x.nx,x.nz)-1)<1e-8)}
 assert(p.filter(x=>x.part==="glazing"&&x.a[1]===0&&x.nz===-1).length>0);
 assert.equal(P.piaiFacadePlan({osm:999},shape,h).length,0);
 assert.equal(P.piaiFacadePlan(b,[[0,0],[1,0],[2,0]],h).length,0);
 assert.equal(P.piaiFacadePlan(b,shape,NaN).length,0);
 assert.notEqual(JSON.stringify(p),JSON.stringify(P.engineering1FacadePlan({osm:136189135,fl:4},shape,h)));
 console.log("PIAI facade plan passed");
 }

 // Gym grade-contact: exact flat compatibility, sampled glass/metal clearance,
 // retained wall/roof envelope and high-level glazing; no surveyed elevations.
 {
 const shape=[[0,0],[74,0],[74,46],[0,46]],b={osm:136961863,fl:3},h=18;
 const flat=P.gymFacadePlan(b,shape,h),base=100;
 assert.equal(P.gymDetailVersion,"gym-grade-contact-v2");
 assert.equal(JSON.stringify(P.gymFacadePlan(b,shape,h,()=>base,base)),JSON.stringify(flat));
 const ground=(x,z)=>base+Math.max(0,Math.min(6,x*.12));
 const fitted=P.residenceFacadePlan(b,shape,h,null,null,ground,base);
 assert(fitted.length>0&&fitted.length<=10000);
 const select=(a,role)=>a.filter(p=>p.role===role);
 assert.equal(JSON.stringify(select(fitted,"wall")),JSON.stringify(select(flat,"wall")));
 assert(select(fitted,"glass").length<select(flat,"glass").length);
 assert(select(fitted,"glass").some(p=>p.y2>h*.75));
 assert(fitted.some(p=>p.colour==="#783e46"&&p.y1>h*.8));
 for(const p of fitted.filter(p=>p.role==="glass"||p.role==="metal")){
  assert(p.y2>p.y1&&p.y2<=h);
  const n=Math.max(1,Math.ceil((p.x2-p.x1)/.25));
  for(let i=0;i<=n;i++)for(const d of [.005,.05,.085,.115,.145,p.depth]){
   const x=p.x1+(p.x2-p.x1)*i/n;
   assert(p.y1+base+1e-7>=ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d)+.25);
  }
 }
 const invalid=P.gymFacadePlan(b,shape,h,()=>NaN,base);
 assert(!invalid.some(p=>p.role==="glass"||p.role==="metal"));
 assert.equal(JSON.stringify(select(invalid,"wall")),JSON.stringify(select(flat,"wall")));
 console.log("Gym grade-contact flat, slope and invalid sampler checks passed");
 }

// C5: preserve the mapped envelope and seven-storey glazing rhythm, clip only exposed glass/metal to rendered DEM.
{
 const shape=[[0,0],[56,0],[56,23],[0,23]],h=28,b={osm:397201294,fl:7},anchor=[28,-30],base=100;
 const raw=P.c5FacadePlan(shape,h,7,anchor),ground=(x,z)=>base+Math.max(0,x*.12+z*.05);
 assert.equal(P.c5DetailVersion,"c5-grade-contact-v1");
 assert.equal(JSON.stringify(P.c5FacadePlan(shape,h,7,anchor,()=>base-1,base)),JSON.stringify(raw));
 const fitted=P.residenceFacadePlan(b,shape,h,null,anchor,ground,base);
 const keep=q=>q.filter(p=>p.role==="wall"||p.role==="ledge");
 assert.equal(JSON.stringify(keep(fitted)),JSON.stringify(keep(raw)));
 assert(fitted.filter(p=>p.role==="glass").length<raw.filter(p=>p.role==="glass").length);
 assert(fitted.some(p=>p.colour==="#3f7476"&&p.y2>h*.8));
 for(const ring of [shape,[...shape].reverse()])for(const p of P.c5FacadePlan(ring,h,7,anchor,ground,base).filter(p=>p.role==="glass"||p.role==="metal")){
  const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
  for(let k=0;k<=n;k++)for(const d of [.005,.05,.085,.115,.145,p.depth]){
   const x=p.x1+(p.x2-p.x1)*k/n;
   assert(p.y1+base+1e-7>=ground(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d)+.25);
  }
 }
 const invalid=P.c5FacadePlan(shape,h,7,anchor,()=>NaN,base);
 assert.equal(JSON.stringify(invalid),JSON.stringify(keep(raw)));
 console.log("C5 grade-contact slope, winding, shell and invalid sampler passed",raw.length,fitted.length);
}
