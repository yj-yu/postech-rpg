// Diagnose rendered grade, not surveyed finished-floor or road elevations.
// Reuse the runtime sampler/plinth exactly; do not modify map or models.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function runtime() {
  const ctx = vm.createContext({PRPG:{}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../real-world.js'),'utf8'),ctx);
  return ctx.PRPG;
}
const point = p => Array.isArray(p) && p.length===2 && p.every(Number.isFinite);
function distance(p,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], l=dx*dx+dz*dz;
  const t=l ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)) : 0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);
}
function sample(a,b,visit) {
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
  for(let i=0;i<n;i++) visit([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);
}
function inside(p,ring) {
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if((a[1]>p[1])!==(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
  }
  return yes;
}
function stats(values) {
  if(!values.length)return null;
  const v=values.slice().sort((a,b)=>a-b),mid=(v.length-1)/2;
  return {count:v.length,min:v[0],median:(v[Math.floor(mid)]+v[Math.ceil(mid)])/2,max:v[v.length-1]};
}
function audit(D,id,prpg=runtime()) {
  if(!prpg.validRealMap(D))throw Error('Expected generated real campus map');
  const b=D.b.find(b=>Number(b.osm)===Number(id));
  if(!b || !Array.isArray(b.p) || b.p.length<3 || !b.p.every(point))throw Error('Missing valid mapped footprint');
  const [x0,z0,x1,z1]=D.bounds, within=p=>p[0]>=x0&&p[0]<=x1&&p[1]>=z0&&p[1]<=z1;
  if(!b.p.every(within))throw Error('Footprint exceeds DEM coverage');
  const ring=b.p,ground=prpg.heightSampler(D),height=Math.max(2,Math.min(80,Number(b.h)||8));
  const originalFloor=Math.min(...ring.map(p=>ground(...p)));
  const floor=prpg.buildingPlinthPlan(b,ring,ground,height,originalFloor)?.baseY??originalFloor;
  const perimeter=[],road=[];
  for(let i=0;i<ring.length;i++)sample(ring[i],ring[(i+1)%ring.length],p=>perimeter.push(ground(...p)-floor));
  // Nearby mapped ground-level lines only. DEM under a road is not a survey of its surface.
  const loX=Math.min(...ring.map(p=>p[0]))-12,hiX=Math.max(...ring.map(p=>p[0]))+12;
  const loZ=Math.min(...ring.map(p=>p[1]))-12,hiZ=Math.max(...ring.map(p=>p[1]))+12;
  const near=p=>within(p)&&p[0]>=loX&&p[0]<=hiX&&p[1]>=loZ&&p[1]<=hiZ&&!inside(p,ring)&&ring.some((a,i)=>distance(p,a,ring[(i+1)%ring.length])<=12);
  const types=new Set(['service','residential','unclassified','tertiary','secondary','primary','footway','pedestrian','cycleway','path','track']);
  for(const r of D.r){
    if(r.tu||!types.has(r.t)||!Array.isArray(r.p)||!r.p.every(point))continue;
    const visit=p=>{if(near(p))road.push(ground(...p)-floor)};
    for(let i=1;i<r.p.length;i++)sample(r.p[i-1],r.p[i],visit);
    if(r.p.length>1)visit(r.p[r.p.length-1]);
  }
  return {osm:b.osm,source:'same-rendered-dem-not-independent-survey',gridSpacingM:[(x1-x0)/(D.hm.n-1),(z1-z0)/(D.hm.n-1)],heightM:height,heightSource:b.hs??'unknown',originalFloor,floor,perimeterRelativeM:stats(perimeter),nearbyRoadRelativeM:stats(road),roadRadiusM:12,decision:'review-only; no automatic terrain or floor adjustment'};
}
module.exports={audit,distance};
if(require.main===module){
  const [file,id]=process.argv.slice(2);
  if(!file||!/^\d+$/.test(id||''))throw Error('Usage: node tools/audit_building_grade.cjs campus-real.json OSM_ID');
  console.log(JSON.stringify(audit(JSON.parse(fs.readFileSync(file,'utf8')),id),null,2));
}
