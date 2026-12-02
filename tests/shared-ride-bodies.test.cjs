const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const src=fs.readFileSync(require("node:path").join(__dirname,"..","shared-ride-bodies.js"),"utf8");
const calls=[],specs={avante:{length:4.71,width:1.825,seats:5,kind:"car"},sl63:{length:4.7,width:1.9,seats:2,kind:"car"},pcx:{length:2,width:.7,seats:2,kind:"moto"}};
const window={FleetSpecs:specs,FleetModels:{
 create:id=>({userData:{fleetId:id,seats:Array(specs[id].seats).fill([])},position:{},updateWorldMatrix(...a){calls.push(["matrix",...a])},localToWorld(p){return {...p,x:p.x+this.position.x}}}),
 occupant:(_m,i,v)=>calls.push(["seat",i,v]),roof:(_m,v)=>calls.push(["roof",v]),seat:(_m,i)=>({x:i,y:1,z:0})
},VehPose:{CAR:{rate:8},pose(m,x,z,yaw,s){calls.push(["pose",yaw,s]);m.position={x,y:10,z}}}};
const ctx={window,PRPG:{}};vm.runInNewContext(src,ctx);
const B=ctx.PRPG.createSharedRideBodies(),car={model:"sl63",x:12,z:-3,yaw:.7,alt:2,driver:"a",passengers:["b","extra"],roof:true};
assert.equal(B.sharedModel({model:"constructor"}),null);
const mesh=B.sharedModel(car);
assert.equal(B.sharedPlace(mesh,car),true);assert.equal(mesh.position.y,12);
assert.equal(calls[0][1],.7);assert.equal(calls[0][2].wb,4.7*.6);
assert.equal(B.sharedPlace(mesh,{...car,x:NaN}),false);
assert.equal(B.sharedPlace(mesh,{...car,model:"pcx"}),false);
assert.equal(B.sharedPlace(mesh,car),true);assert.equal(mesh.position.y,12);
calls.length=0;B.sharedPillion(mesh,car);
assert.equal(JSON.stringify(calls),JSON.stringify([["seat",0,true],["seat",1,true],["roof",1]]));
assert.equal(B.seatPoint(mesh,1).x,13);assert.equal(B.seatPoint(mesh,2),null);
calls.length=0;B.sharedPillion(mesh,null);
assert.equal(JSON.stringify(calls),JSON.stringify([["seat",0,false],["seat",1,false],["roof",0]]));
assert.equal(mesh.userData.passengerCount,0);
const bike=B.sharedModel({model:"pcx"});calls.length=0;
assert.equal(B.sharedPlace(bike,{...car,model:"pcx",alt:0}),true);assert.equal(calls[0][2].rk,0);
console.log("Shared body pose, seat capacity, world coordinate and cleanup contract passed");
