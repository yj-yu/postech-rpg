// Real Gwanak client state machine + POSTECH SharedVehicles, with in-process transport.
// This is a contract test, not a WebSocket, Chromium, or playable fleet test.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const clientSource=read("net-rides.js"),originSource=read("shared-vehicle-origin.js"),fleetSource=read("fleet-specs.js");
(async()=>{
  const {SharedVehicles}=await import("../server/vehicles.js");
  const db=new Map(),world={
    store:{get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v))},
    byId:new Map(),members:new Map(),conns:new Set(),rate:()=>true,keep(){},queueP(){},blocked:()=>false,
    defer(){throw Error("unexpected coasting timer")},log(){},
    bcastCh(ch,m,_except,filter){for(const c of this.members.get(ch)||[])if(!filter||filter(c))c.send(JSON.stringify(m))}
  };
  const server=new SharedVehicles(world);
  function client(id,ch){
    const out=[],seatChanges=[],meshes=new Set(),P={x:10,z:10,yaw:0};
    const scene={add(mesh){mesh.parent=this;meshes.add(mesh)}};
    const w={Vehicles:{
      sharedModel(){return {position:{y:0},removeFromParent(){meshes.delete(this);this.parent=null}}},
      sharedPlace(mesh){mesh.position.y=0},
      sharedSeat(role){seatChanges.push(role)},transition(){},
      state(){return {on:true,role:"driver",x:P.x,z:P.z,yaw:P.yaw,v:0,hp:100,alt:0,thrust:0,boost:false,roof:false}}
    }};
    const ctx=vm.createContext({window:w,PRPG:{},performance});
    vm.runInContext(fleetSource,ctx);vm.runInContext(originSource,ctx);vm.runInContext(clientSource,ctx);
    const rides=w.createNetworkRides({G:{P,scene},send:m=>(out.push(JSON.parse(JSON.stringify(m))),true),
      hidden:()=>false,actor:()=>null,exitAvatar:()=>null,invalidate:()=>{}});
    const conn={st:{id,ch,x:P.x,z:P.z},send:s=>{const m=JSON.parse(s);if(m.t==="car")rides.receive(m)}};
    world.conns.add(conn);world.byId.set(id,conn);
    if(!world.members.has(ch))world.members.set(ch,new Set());world.members.get(ch).add(conn);
    async function flush(){while(out.length){const m=out.shift();if(m.t==="p")Object.assign(conn.st,{x:m.x,z:m.z});else await server.handle(conn,m)}}
    return {rides,out,flush,seatChanges,meshes,origin:(...a)=>ctx.PRPG.sharedParkedOrigin(...a)};
  }
  const a=client("a",1),b=client("b",1),c=client("c",2);
  const parked=a.origin(10.03,10.04,0);
  assert.equal(parked.id,"p:10.0:10.0");
  assert.equal(parked.model,FleetSpawn.parkedModel(10,10));
  assert.equal(a.origin(-.01,-.01).id,"p:0.0:0.0");
  assert.equal(a.origin(3000.01,0),null);assert.equal(a.origin(NaN,0),null);
  assert.equal(b.origin(10.01,10.02).id,parked.id);
  assert.equal(a.rides.request("drive",parked),false);
  for(const [x,id,ch] of [[a,"a",1],[b,"b",1],[c,"c",2]]){
    x.rides.connect(1,id,ch);assert.equal(x.rides.enabled(),false);await x.flush();assert.equal(x.rides.enabled(),true);
  }
  assert.equal(a.rides.request("drive",parked),true);
  await a.flush();assert.equal(a.rides.mine().role,"driver");
  assert.equal(b.rides.get(parked.id).driver,"a");assert.equal(c.rides.get(parked.id),null);
  assert.equal(b.rides.request("drive",parked),true);await b.flush();assert.equal(b.rides.mine(),null);
  assert.equal(b.rides.request("ride",b.rides.get(parked.id)),true);await b.flush();
  assert.equal(b.rides.mine().role,"passenger");assert.equal(a.rides.get(parked.id).passengers[0],"b");
  assert.equal(b.rides.request("leave"),true);await b.flush();assert.equal(b.rides.mine(),null);
  assert.equal(a.rides.request("leave"),true);await a.flush();assert.equal(a.rides.mine(),null);
  assert.equal(db.get("cars:1")[0].id,parked.id);assert.equal(db.get("cars:1")[0].driver,null);
  assert.equal(a.seatChanges.join(","),"driver,");assert.equal(b.seatChanges.join(","),"passenger,");
  a.rides.reset();b.rides.reset();c.rides.reset();assert.equal(a.rides.enabled(),false);assert.equal(a.meshes.size,0);assert.equal(b.meshes.size,0);
  console.log("Gwanak rides + POSTECH server contract, canonical parked ID, exclusive driver/passenger, channel and cleanup passed");
})().catch(e=>{console.error(e);process.exitCode=1});
