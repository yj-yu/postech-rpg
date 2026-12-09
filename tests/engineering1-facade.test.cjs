const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('real-world.js','utf8'),ctx);
const b={osm:136189135,fl:4,h:15.8,p:[[-4.1,337.4],[-49.5,375.3],[-55.4,380.1],[-51.5,384.9],[-61.1,392.3],[-57.6,396.3],[-51.7,402.9],[-5.8,364.6],[8.9,352.3]]};
const plan=ctx.PRPG.engineering1FacadePlan(b,b.p,b.h);
assert.equal(plan.length,1254);
assert.equal(plan.filter(p=>p.role==='glass').length,480);
assert.equal(new Set(plan.map(p=>p.role)).size,4);
assert.equal(ctx.PRPG.engineering1FacadePlan({...b,osm:1},b.p,b.h).length,0);
assert.equal(ctx.PRPG.engineering1FacadePlan(b,[[0,0],[1,0],[2,0]],b.h).length,0);
assert.equal(ctx.PRPG.engineering1FacadePlan(b,b.p.slice().reverse(),b.h).length,plan.length);
assert(plan.every(q=>q.y1>=0&&q.y2<=b.h&&q.x1>=0&&q.x2>q.x1&&q.depth>0&&Math.abs(Math.hypot(q.nx,q.nz)-1)<1e-6));
assert.equal(JSON.stringify(ctx.PRPG.residenceFacadePlan(b,b.p,b.h)),JSON.stringify(plan));
assert.equal(ctx.PRPG.residenceFacadeName(b.osm),'engineering1-reference-facade');
console.log('Engineering 1 OSM fixture facade checks passed');

// Reuse CHANGeUP's terrain-only pedestrian diagnostic for the actual nine-edge fixture.
vm.runInContext(fs.readFileSync('facade-models.js','utf8'),ctx);
const audit=ctx.PRPG.facadeGroundAudit(b.p,b.h,0,()=>0);
assert.equal(audit.length,b.p.length);
assert(audit.every(s=>s.candidates.length===3&&s.candidates.every(c=>c.camera[1]===1.7&&!c.terrainObstructed)));
assert.equal(ctx.PRPG.facadeGroundAudit(b.p.slice().reverse(),b.h,0,()=>0).length,b.p.length);
assert.equal(ctx.PRPG.facadeGroundAudit(b.p,b.h,0,()=>NaN).length,0);
assert.equal(ctx.PRPG.changeupGroundAudit(b.p,b.h,0,()=>0).length,0);
const square=[[0,0],[10,0],[10,10],[0,10]];
const ridge=ctx.PRPG.facadeGroundAudit(square,16,0,(x,z)=>z< -2&&z> -7?10:0);
assert(ridge[0].candidates.every(c=>c.terrainObstructed));
assert(ridge[2].candidates.every(c=>!c.terrainObstructed));
assert.equal(JSON.stringify(ctx.PRPG.changeupGroundAudit(square,16,0,()=>0)),JSON.stringify(ctx.PRPG.facadeGroundAudit(square,16,0,()=>0)));
console.log('Engineering 1 terrain audit fixture checks passed');


 // The far model keeps exactly the same panel count and geometry budget,
 // with one contiguous group per Blender PBR material role.
 {
  class Geometry {
   constructor(){this.groups=[];this.attributes={};}
   setAttribute(k,v){this.attributes[k]=v;}
   setIndex(v){this.index={array:v,count:v.length};}
   addGroup(start,count,materialIndex){this.groups.push({start,count,materialIndex});}
   computeBoundingSphere(){}
  }
  class Material {constructor(opts){Object.assign(this,opts);}}
  class Mesh {constructor(geometry,material){this.geometry=geometry;this.material=material;}}
  class Attr {constructor(array,size){this.array=array;this.itemSize=size;}}
  class Color {constructor(){this.r=.2;this.g=.3;this.b=.4;}}
  const T={BufferGeometry:Geometry,MeshStandardMaterial:Material,Mesh,Float32BufferAttribute:Attr,Color};
  ctx.window={THREE:T};
  vm.runInContext(fs.readFileSync('building-geometry.js','utf8'),ctx);
  ctx.BuildingGeometry=ctx.window.BuildingGeometry;
  const cache=new Map(),parent={add(o){this.child=o;}};
  ctx.addResidenceFacade(T,parent,b,b.p,b.h,cache,()=>0,0,null);
  const detail=parent.child,roles=['wall','glass','metal','ledge'];
  assert.equal(detail.geometry.index.count,plan.length*6);
  assert.equal(detail.geometry.attributes.position.array.length,plan.length*12);
  assert.equal(detail.geometry.groups.length,4);
  assert.equal(detail.material.length,4);
  const expected=[[.84,0],[.23,.18],[.38,.42],[.72,.02]];
  let offset=0;
  for(let i=0;i<4;i++){
   const group=detail.geometry.groups[i],mat=detail.material[i];
   assert.equal(group.start,offset);
   assert.equal(group.count,plan.filter(p=>p.role===roles[i]).length*6);
   assert.equal(group.materialIndex,i);
   assert.equal(mat.roughness,expected[i][0]);
   assert.equal(mat.metalness,expected[i][1]);
   assert.equal(mat.vertexColors,true);
   offset+=group.count;
  }
  assert.equal(offset,detail.geometry.index.count);
  assert.equal(cache.size,4);
  ctx.addResidenceFacade(T,parent,b,b.p,b.h,cache,()=>0,0,null);
  assert(parent.child.material.every((m,i)=>m===detail.material[i]));
  console.log('Engineering 1 far PBR groups and cache checks passed');
 }


// The same conservative dorm foundation calculation is reused for Engineering 1.
// The floor count is documented; the finished-floor elevation is not surveyed.
{
 const building={...b,hs:"default",floor_source:"official"};
 const footprint=[[0,0],[20,0],[20,10],[0,10]],ground=(x,z)=>x*.3;
 const p=ctx.PRPG.buildingPlinthPlan(building,footprint,ground,16,0);
 assert.equal(p.lift,2);
 assert.equal(p.baseY,2);
 assert.equal(p.bottom,-.1);
 assert.equal(p.source,"estimated-dem-plinth");
 assert.equal(ctx.PRPG.buildingPlinthPlan({...building,hs:"osm"},footprint,ground,16,0),null);
 assert.equal(ctx.PRPG.buildingPlinthPlan({...building,osm:999},footprint,ground,16,0),null);
 assert.equal(ctx.PRPG.buildingPlinthPlan({...building,floor_source:"estimated"},footprint,ground,16,0),null);
 assert.equal(ctx.PRPG.buildingPlinthPlan(building,footprint,()=>0,16,0),null);
 assert.equal(ctx.PRPG.buildingPlinthPlan(building,footprint,()=>NaN,16,0),null);
 assert.equal(ctx.PRPG.buildingPlinthPlan(building,footprint.slice().reverse(),ground,16,0).lift,2);
 const dorm={osm:1,n:"남자 기숙사 12",hs:"default",floor_source:"estimated_official_range",fl:4};
 assert.equal(JSON.stringify(ctx.PRPG.buildingPlinthPlan(dorm,footprint,ground,16,0)),JSON.stringify(ctx.PRPG.dormPlinthPlan(dorm,footprint,ground,16,0)));
 console.log("Engineering 1 estimated plinth fixture checks passed");
}

 // Grade-aware window assemblies use the same plan for runtime and Blender.
 // A synthetic slope is a regression fixture, not a measured campus grade.
 {
  const square=[[0,0],[18,0],[18,12],[0,12]],base=100;
  const terrain=(x,z)=>base+Math.max(0,x*.4);
  const flat=ctx.PRPG.engineering1FacadePlan(b,square,b.h);
  const graded=ctx.PRPG.engineering1FacadePlan(b,square,b.h,terrain,base);
  const glasses=p=>p.filter(q=>q.role==='glass');
  assert(glasses(graded).length>0&&glasses(graded).length<glasses(flat).length);
  assert.equal(graded.filter(p=>p.role==='wall').length,flat.filter(p=>p.role==='wall').length);
  for(const p of graded.filter(q=>q.role==='glass'||q.role==='metal'||(q.role==='ledge'&&q.depth===.17))){
   const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
   for(let k=0;k<=n;k++)for(const d of [Math.max(.005,p.depth-.11),p.depth]){
    const x=p.x1+(p.x2-p.x1)*k/n;
    assert(base+p.y1>=terrain(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d)-1e-8);
   }
  }
  assert.equal(JSON.stringify(ctx.PRPG.residenceFacadePlan(b,square,b.h,null,null,terrain,base)),JSON.stringify(graded));
  assert.equal(JSON.stringify(ctx.PRPG.engineering1FacadePlan(b,square,b.h,()=>base,base)),JSON.stringify(flat));
  assert.equal(glasses(ctx.PRPG.engineering1FacadePlan(b,square,b.h,()=>NaN,base)).length,0);
  assert.equal(glasses(ctx.PRPG.engineering1FacadePlan(b,square,b.h,()=>base+100,base)).length,0);
  assert.equal(glasses(ctx.PRPG.engineering1FacadePlan(b,square.slice().reverse(),b.h,terrain,base)).length,glasses(graded).length);
  console.log('Engineering 1 grade-aware glazing fixture checks passed');
 }
