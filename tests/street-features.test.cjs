// OSM crossings, signals, bus stops and gates are oriented to the nearest mapped road.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={PRPG:{}};vm.createContext(c);for(const f of ['graphics-shared.js','street-features.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);const P=c.PRPG;
const D={r:[{t:'residential',p:[[-50,0],[50,0]]},{t:'footway',p:[[0,-20],[0,20]]}],fx:[
 {k:'crossing',osm:1,c:[0,0],crossing:'marked'},
 {k:'crossing',osm:2,c:[10,0],crossing:'unmarked'},
 {k:'traffic_signals',osm:3,c:[20,0]},
 {k:'bus_stop',osm:4,c:[30,5],bench:'yes',shelter:'no'},
 {k:'bus_stop',osm:5,c:[-30,-5],shelter:'yes'},
 {k:'lift_gate',osm:6,c:[-10,0]},
 {k:'bus_stop',osm:7,c:[0,80]},
 {k:'crossing',osm:8,c:[5000,0]}]};
const plan=P.streetFeaturePlan(D);
assert.equal(plan.placed.join(),'1,3,4,5,6','unmarked, far-from-road and out-of-range features skipped');
assert.equal(plan.stripes.length,3,'4 m road gets three centred 0.5 m stripes');
const vs=plan.stripes.flat().map(p=>p[1]);assert(Math.abs(Math.min(...vs)+Math.max(...vs))<1e-9,'stripes centred on the road');
for(const s of plan.stripes)for(const [x,z] of s){assert(Math.abs(x)<=1.5+1e-9);assert(Math.abs(z)<=2)}
const stop=plan.props.filter(p=>p.color===0x2f6db3);assert.equal(stop.length,2);
assert(stop.find(p=>p.z>0).z>2&&stop.find(p=>p.z<0).z<-2,'stop poles stand on the node side of the road');
assert.equal(plan.props.filter(p=>p.color===0x9aa3a8).length,2,'only the tagged shelter gets roof and wall');
assert.equal(P.nearestRoad(D,3,7,true).road.t,'residential');assert.equal(P.nearestRoad(D,3,7,false).road.t,'footway');
assert.equal(P.streetFeaturePlan({r:[],fx:[]}).placed.length,0);
const B={r:[],b:[{osm:9,c:[0,0],p:[[-5,-5],[5,-5],[5,5],[-5,5]]},{osm:135973505,c:[100,0],p:[[95,-5],[105,-5],[105,5],[95,5]]}],
 fx:[{k:'entrance',osm:1,c:[0,5]},{k:'entrance',osm:2,c:[100,5]},{k:'entrance',osm:3,c:[0,9]}]};
const doors=P.streetFeaturePlan(B);assert.equal(doors.placed.join(),'1','custom-modelled and off-wall entrances skipped');
assert(doors.props.every(p=>p.z>5),'door and canopy sit outside the wall');
console.log('street features plan passed');
