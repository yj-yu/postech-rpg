const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const window={FleetSpecs:{avante:{width:1.8,length:4.7,seats:5}},FleetModels:{entry:()=>null}},PRPG={keys:new Set()};
const ctx={window,PRPG,performance};
for(const f of ["collision.js","fleet-adapter.js","vehicles.js","shared-ride-seat.js","net-rides.js","shared-ride-bridge.js"])vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx,{filename:f});
(function test(PRPG,window){
 const eq=(a,b)=>{if(a!==b)throw Error("expected "+b+", got "+a)};
 const point=(x=0,y=1.1,z=0)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z})},copy(p){this.set(p.x,p.y,p.z)}});
 const scene={add(m){m.parent=this}};
 const w={avatar:{position:point(10,1.1,0),visible:true},scene,ground:()=>0,bounds:50,solids:[],activeVehicle:null};
 PRPG.createSharedRideBodies=()=>({
  sharedModel(c){return {position:point(),userData:{vid:c.model},removeFromParent(){this.parent=null}}},
  sharedPlace(m,c){m.position.set(c.x,.2,c.z);return true},sharedPillion(){}
 });
 const out=[];let steps=0,hidden=false;
 const b=PRPG.createSharedRideBridge(w,{send:m=>(out.push(m),true),drive(dt,d){steps++;d.g.position.x+=1;d.speed=2;w.avatar.position.copy(d.g.position)},hidden:()=>hidden});
 const row={id:"p:0.0:0.0",source:"parked",model:"avante",kind:"car",x:0,z:0,yaw:0,v:0,hp:100,driver:"other",passengers:[],rev:1};
 const receive=(op,extra)=>b.receive({t:"car",op,...extra});
 eq(b.connect(true,"me",1),true);eq(out[0].op,"sync");eq(b.enabled(),false);
 receive("sync",{cars:[row]});eq(b.enabled(),true);
 eq(b.request("ride",row),true);
 receive("state",{car:{...row,passengers:["me"],rev:2}});
 eq(w.activeVehicle.role,"passenger");eq(w.avatar.visible,false);
 b.frame(100,.02);eq(steps,0);
 receive("state",{car:{...row,x:2,passengers:["me"],rev:3}});
 b.frame(130,.02);eq(steps,0);
 w.solids=[{x0:-8,x1:8,z0:-8,z1:8}];eq(b.request("leave"),false);
 w.solids.push({x0:9,x1:11,z0:-1,z1:1});
 receive("gone",{id:row.id});eq(b.recovering(),true);eq(b.frame(150,.02),true);eq(steps,0);
 eq(b.connect(true,"me",2),false);eq(w.avatar.visible,false);
 w.solids=[];eq(b.frame(180,.02),false);eq(w.avatar.visible,true);
 receive("state",{car:{...row,driver:"me",rev:4}});
 eq(w.activeVehicle.role,"driver");b.frame(210,.02);eq(steps,1);
 eq(window.Vehicles.state().x,1);eq(window.Vehicles.state().yaw,0);
 hidden=true;b.frame(240,.02);eq(steps,1);hidden=false;
 receive("correct",{car:{...row,driver:"me",x:3,z:1,yaw:.5,v:1,rev:5}});
 eq(window.Vehicles.state().x,3);eq(window.Vehicles.state().yaw,.5);
 eq(b.reset(),true);eq(w.activeVehicle,null);eq(w.avatar.visible,true);
 eq(b.dispose(),true);eq(window.Vehicles,undefined);
})(PRPG,window);
console.log("Staged net-rides bridge: role authority, server correction, forced recovery and cleanup passed");
