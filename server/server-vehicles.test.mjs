// Regression coverage for the directly ported Gwanak SharedVehicles module.
// Keep the public World message gate closed until the POSTECH client adapter is ready.
import assert from "node:assert/strict";
import { SharedVehicles } from "./vehicles.js";

const db=new Map();
const x=10,z=10,model=FleetSpawn.parkedModel(x,z),id="p:10.0:10.0";
const drive={op:"drive",id,source:"parked",model,kind:FleetSpecs[model].kind,x,z,yaw:0};
function fixture(origins=[drive]){
  const world={
    store:{get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v))},
    byId:new Map(),members:new Map(),conns:new Set(),
    rate:()=>true,keep(){},queueP(){},blocked:()=>false,
    defer(){throw Error("unexpected coasting timer")},log(){},
    bcastCh(ch,m,_except,filter){for(const c of this.members.get(ch)||[])if(!filter||filter(c))c.send(JSON.stringify(m))}
  };
  const rides=new SharedVehicles(world,origins);
  function client(id,ch=1){
    const out=[],c={st:{id,ch,x:10,z:10},send:s=>out.push(JSON.parse(s))};
    world.conns.add(c);world.byId.set(id,c);
    if(!world.members.has(ch))world.members.set(ch,new Set());
    world.members.get(ch).add(c);
    return {c,out,say:m=>rides.handle(c,m),last:op=>out.filter(m=>m.op===op).at(-1)};
  }
  return {rides,client};
}
const f=fixture(),a=f.client("a"),b=f.client("b"),other=f.client("c",2);
await Promise.all([a.say({op:"sync"}),b.say({op:"sync"}),other.say({op:"sync"})]);
assert.deepEqual(a.last("sync").cars,[]);
// A correctly formatted, nearby ID is not proof that a parking place exists.
const unknown={...drive,x:11,id:"p:11.0:10.0",model:FleetSpawn.parkedModel(11,z)};
unknown.kind=FleetSpecs[unknown.model].kind;
for(const forged of [unknown,{...drive,x:10.04},{...drive,yaw:Math.PI},{...drive,hp:50},{...drive,roof:true}]){
  await a.say(forged);
  assert.equal(a.last("ack").reason,"invalid");
}
const empty=fixture([]),emptyClient=empty.client("empty");
await emptyClient.say({op:"sync"});
await emptyClient.say(drive);
assert.equal(emptyClient.last("ack").reason,"invalid");
assert.throws(()=>fixture([drive,drive]),TypeError);
assert.throws(()=>fixture([{...drive,x:10.04}]),TypeError);
const mutable={...drive},snapshot=fixture([mutable]);
mutable.yaw=Math.PI;
const snapClient=snapshot.client("snapshot");
await snapClient.say({op:"sync"});
await snapClient.say(mutable);
assert.equal(snapClient.last("ack").reason,"invalid");
for(const malformed of [{toString:null},[""+model],null]){
  await a.say({...drive,model:malformed,req:"bad"});
  assert.equal(a.last("ack").ok,0);
  assert.equal(a.last("ack").reason,"invalid");
}
assert.equal(f.rides.room(1).cars.size,0);
await Promise.all([a.say({...drive,req:"a"}),b.say({...drive,req:"b"})]);
assert.equal(a.last("ack").ok,1);
assert.equal(b.last("ack").ok,0);
assert.equal(b.last("ack").reason,"occupied");
assert.equal(other.last("state"),undefined);
const car=f.rides.room(1).cars.get(id);
assert.equal(car.driver,"a");
await a.say({op:"hit",id,other:unknown.id,otherVehicle:unknown});
assert.equal(f.rides.room(1).cars.has(unknown.id),false);
await b.say({op:"ride",id});
assert.equal(b.last("ack").ok,1);
assert.deepEqual(car.passengers,["b"]);
await b.say({op:"pose",id,x:12,z,yaw:0,v:2});
assert.equal(car.x,10,"passenger must not control pose");
await a.say({op:"pose",id,x:11,z,yaw:0,v:2});
assert.equal(car.x,11);
assert.equal(b.last("state").car.x,11);
assert.equal(other.last("state"),undefined);
await b.say({op:"leave",id});
await a.say({op:"leave",id,x:11,z,yaw:0,v:0});
assert.equal(car.driver,null);
assert.deepEqual(car.passengers,[]);
assert.equal(db.get("cars:1")[0].x,11);
assert.equal(db.get("cars:1")[0].driver,null);
const restarted=fixture(),returning=restarted.client("d");
await returning.say({op:"sync"});
assert.equal(returning.last("sync").cars[0].x,11);
assert.equal(returning.last("sync").cars[0].driver,null);
console.log("Shared vehicle malformed input, exclusive driver, passenger authority, channel isolation and parked persistence passed");
