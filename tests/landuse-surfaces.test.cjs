// OSM lawns, parks, squares and playgrounds near campus become draped surfaces.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={PRPG:{}};vm.createContext(c);for(const f of ['sports-fields.js','landuse-surfaces.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);const P=c.PRPG;
const sq=(x,z,w,h)=>[[x-w,z-h],[x+w,z-h],[x+w,z+h],[x-w,z+h]];
const D={a:[
 {t:'grass',osm:1,p:sq(10,10,5,5)},
 {t:'park',osm:2,n:'노벨동산',p:sq(-50,40,20,15)},
 {t:'square',osm:3,p:sq(0,-60,8,8)},
 {t:'playground',osm:4,p:sq(80,0,6,3)},
 {t:'playground',osm:5,p:sq(90,30,2,2)},
 {t:'grass',osm:6,p:[[-107.6,5.8],[-100,5.8],[-100,12]]},
 {t:'grass',osm:7,p:sq(5000,0,5,5)},
 {t:'parking',osm:8,p:sq(0,0,5,5)}]};
const plan=P.landuseSurfacePlan(D);
assert.equal(plan.placed.map(p=>p.osm).join(),'1,2,3,4,5','hill lawn, far and other kinds skipped');
assert.equal(Object.keys(plan.rings).sort().join(),'grass,park,playground,square');
assert(plan.props.length>0,'large playground gets a frame');
for(const p of plan.props)assert(Math.abs(p.x-80)<=6.01&&Math.abs(p.z)<=3.01,'equipment stays inside its playground');
assert.equal(P.landuseSurfacePlan({a:[]}).placed.length,0);
console.log('landuse surfaces plan passed');
