const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const ctx=vm.createContext({PRPG:{keys:new Set()},FleetModels:{entry:()=>null},performance});
ctx.window=ctx;
for(const f of ["fleet-specs.js","collision.js","fleet-adapter.js","vehicles.js","shared-vehicle-origin.js","shared-ride-seat.js","net-rides.js","shared-ride-bridge.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx,{filename:f});
const {PRPG,window}=ctx;
const eq=(a,b)=>{if(a!==b)throw Error("expected "+b+", got "+a)};
const ok=(v)=>{if(!v)throw Error("assertion failed")};
const point=(x=0,y=0,z=0)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z})},copy(p){this.set(p.x,p.y,p.z)}});
const meshes=new Set(),events=[],out=[];
const scene={add(m){m.parent=this;meshes.add(m)}};
const w={D:{prototype:false},spawn:[0,0],roadPoints:[[20,0],[-20,0],[0,20]],bounds:[-60,-60,60,60],solids:[],
  avatar:{position:point(20,1.1,5),visible:true},scene,ground:()=>0,activeVehicle:null,vehicles:[],trafficVehicles:[]};
PRPG.createSharedRideBodies=()=>({
  sharedModel(c){return {visible:true,position:point(),userData:{vid:c.model},removeFromParent(){meshes.delete(this);this.parent=null}}},
  sharedPlace(m,c){m.position.set(c.x,.2,c.z);return true},sharedPillion(){}
});
let driverObstacles=[];
const b=PRPG.createSharedRideBridge(w,{parking:true,send:m=>(out.push(JSON.parse(JSON.stringify(m))),true),
  hidden:()=>false,drive:(dt,c,solids)=>{driverObstacles=solids},onTransition:e=>events.push(e)});
w.vehicles.push({});eq(b.connect(true,"me",1),false);eq(meshes.size,0);eq(out.length,0);w.vehicles.pop();
ok(b.connect(true,"me",1));eq(meshes.size,3);eq(b.parked().length,3);eq(b.enabled(),false);
b.receive({t:"car",op:"sync",cars:[]});eq(b.enabled(),true);
const origin=b.parked().find(c=>c.x===20),other=b.parked().find(c=>c.x===-20),home=window.CampusCars.resolve(origin.id);
ok(origin&&other&&home);eq(b.request("drive",{...origin,model:"fake",x:999}),true);
eq(out.at(-1).model,origin.model);eq(out.at(-1).x,origin.x);
eq(b.request("drive",{id:"p:999.0:0.0"}),false);
const row={...origin,driver:"other",passengers:[],rev:1};
b.receive({t:"car",op:"state",car:row});eq(events.length,1);eq(events[0].index,0);
eq(b.seatOf("other").role,"driver");eq(home.mesh.visible,false);
eq(b.parked().length,2);eq(meshes.size,4);
const leased=home.lease.mesh;ok(leased!==home.mesh);
b.receive({t:"car",op:"state",car:{...row,passengers:["me","guest"],rev:2}});
eq(b.mine().role,"passenger");eq(w.activeVehicle.g,leased);eq(events.length,2);
eq(events[1].index,2);eq(b.obstacles(origin.id).length,2);
b.receive({t:"car",op:"state",car:{...row,driver:"other",passengers:["me"],rev:3}});
eq(events.length,3);eq(events[2].leaving,true);eq(b.seatOf("guest"),undefined);
b.receive({t:"car",op:"gone",id:origin.id});eq(home.mesh.visible,true);eq(home.lease,null);
eq(meshes.size,3);eq(w.activeVehicle,null);eq(w.avatar.visible,true);
b.receive({t:"car",op:"state",car:{...origin,driver:"me",passengers:[],rev:4}});
eq(w.activeVehicle.role,"driver");b.frame(500,.02);eq(driverObstacles.length,2);
ok(driverObstacles.every(c=>c.x!==origin.x||c.z!==origin.z));
ok(b.connect(true,"me",2));eq(w.activeVehicle,null);eq(b.parked().length,3);eq(meshes.size,3);
ok(b.dispose());eq(meshes.size,0);eq(window.CampusCars,undefined);eq(window.Vehicles,undefined);
console.log("Deterministic parking lease, canonical request, remote live transitions, collision envelopes and channel cleanup passed");

// A real local collision envelope, retained positions and original visibility.
const offline={g:{position:point(20,.2,5),visible:true},radius:2};
const traffic={g:{position:point(-20,.2,5),visible:false},radius:2};
const local=[offline], moving=[traffic];let stops=0;
w.vehicles=local;w.trafficVehicles=moving;
const gate=w.offlineFleetGate=PRPG.createOfflineFleetGate(w,{stopMotion:()=>stops++});
w.activeVehicle=offline;eq(gate.suspend(),false);eq(offline.g.visible,true);
w.activeVehicle=null;w.avatar.position.set(0,1.1,0);
PRPG.keys.add("KeyW");
ok(gate.suspend());ok(gate.suspend());eq(stops,1);eq(PRPG.keys.size,0);
eq(w.vehicles.length,0);eq(w.trafficVehicles.length,0);eq(offline.g.visible,false);
w.avatar.position.set(20,1.1,5);
eq(gate.resume(),false);eq(gate.suspended(),true);eq(w.vehicles.length,0);
w.avatar.position.set(0,1.1,0);
ok(gate.resume());eq(w.vehicles,local);eq(w.trafficVehicles,moving);eq(offline.g.visible,true);eq(traffic.g.visible,false);
const b2=PRPG.createSharedRideBridge(w,{parking:true,send:()=>true,hidden:()=>false,drive(){}});
ok(b2.connect(true,"me",1));ok(gate.suspended());eq(w.vehicles.length,0);
ok(b2.connect(true,"me",2));eq(stops,2);ok(gate.suspended());
w.avatar.position.set(20,1.1,5);
eq(b2.dispose(),false);eq(meshes.size,0);eq(w.vehicles.length,0);
w.avatar.position.set(0,1.1,0);
eq(b2.frame(500,.02),false);eq(gate.suspended(),false);eq(w.vehicles,local);eq(offline.g.visible,true);
console.log("Offline fleet gate, mount refusal, channel ownership, blocked restore and retry passed");
