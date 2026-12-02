const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const PRPG={keys:new Set(["KeyW"])};
const spec={width:1.8,length:4.7,seats:5,kind:"car",mass:1.5};
const point=(x=0,y=0,z=0)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z})},copy(p){this.set(p.x,p.y,p.z)}});
const FleetModels={entry:()=>null,poseWheels(mesh,travel,steer){mesh.wheels=[travel,steer]}};
const window={FleetSpecs:{avante:spec},FleetModels};
const VehPose={CAR:{},mul:()=>1,pose(mesh,x,z,yaw){mesh.position.set(x,.2,z);mesh.yaw=yaw}};
const ctx={PRPG,window,FleetModels,VehPose,performance};
for(const f of ["collision.js","fleet-adapter.js","vehicles.js","shared-ride-seat.js","net-rides.js","shared-ride-bridge.js"])vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx,{filename:f});
const w={avatar:{position:point(10,1.1,0),visible:true},scene:{add(m){m.parent=this}},ground:()=>0,bounds:50,solids:[],activeVehicle:null};
PRPG.createSharedRideBodies=()=>({
 sharedModel(c){return {position:point(),userData:{vid:c.model},removeFromParent(){this.parent=null}}},
 sharedPlace(m,c){m.position.set(c.x,.2,c.z);return true},sharedPillion(){}
});
const out=[],remote={circle:true,x:0,z:5,radius:1};
const b=PRPG.createSharedRideBridge(w,{send:m=>(out.push(m),true),drive:(dt,c)=>PRPG.driveSharedVehicle(w,dt,c,[remote]),hidden:()=>false});
const row={id:"p:0.0:0.0",source:"parked",model:"avante",kind:"car",x:0,z:0,yaw:0,v:0,hp:100,driver:"me",passengers:[],rev:1};
b.connect(true,"me",1);b.receive({t:"car",op:"sync",cars:[row]});
assert.equal(w.activeVehicle.role,"driver");
PRPG.keys.add("KeyW");b.frame(100,.05);assert(w.avatar.position.z>0);
assert(w.activeVehicle.g.wheels[0]>0);
const before=w.avatar.position.z;w.uiPaused=true;b.frame(150,.05);assert.equal(w.avatar.position.z,before);w.uiPaused=false;
for(let i=0;i<100;i++)b.frame(200+i*50,.05);
assert(w.avatar.position.z<=remote.z-remote.radius-w.activeVehicle.radius+1e-6);
assert.equal(remote.z,5);assert.equal(remote.radius,1);
assert(Number.isFinite(w.activeVehicle.speed));assert.equal(w.avatar.position.z,w.activeVehicle.g.position.z);
assert(b.reset());assert.equal(w.activeVehicle,null);
b.connect(true,"me",1);b.receive({t:"car",op:"sync",cars:[{...row,driver:"other",passengers:["me"],rev:2}]});
assert.equal(w.activeVehicle.role,"passenger");
const passengerZ=w.avatar.position.z;
PRPG.keys.add("KeyW");assert.equal(PRPG.driveSharedVehicle(w,.05,w.activeVehicle,[remote]),false);
b.frame(6000,.05);assert.equal(w.avatar.position.z,passengerZ);
assert(b.dispose());assert.equal(w.activeVehicle,null);
const local={id:"avante",g:{position:point()},heading:Math.PI,speed:10,steer:0,radius:PRPG.vehicleRadius(spec),visual:{spec}};
let blocked=0;PRPG.stepVehicleDriver(w,local,.05,{key:new Set(),stick:null,obstacles:[{x0:-10,x1:10,z0:local.radius+.1,z1:20}],onBlocked(dx,dz,next){blocked++;assert(next.blocked);assert(dz>0)}});
assert.equal(blocked,1);assert(local.g.position.z<=.1+1e-6);
console.log("Extracted driver step: real steering/collision, driver-only input, pause, remote obstacle authority and local collision callback passed");
