import assert from "node:assert/strict";
import { World } from "./world.js";
const db=new Map(),w=new World({get:async k=>db.get(k),getMany:async ks=>ks.map(k=>db.get(k)),put:async(k,v)=>db.set(k,v),del:async k=>db.delete(k),list:async p=>[...db].filter(([k])=>k.startsWith(p))});
function client(){const out=[],c={send:s=>out.push(JSON.parse(s)),close(){},keep(){}};w.open(c);return {c,out,say:m=>w.message(c,JSON.stringify(m)),last:t=>out.filter(x=>x.t===t).at(-1)}}
const a=client(),b=client();await a.say({t:"hello",v:4,ch:1});await b.say({t:"hello",v:4,ch:1});assert.equal(a.last("welcome").v,4);await a.say({t:"create",name:"테스트가",pin:"2468",x:10,z:10});await b.say({t:"create",name:"테스트나",pin:"2468",x:20,z:20});assert(a.last("created").you.id);assert(b.last("created").you.id);assert.equal(a.last("welcome").cars,0);assert.equal(a.last("created").cars,0);const before=a.out.length;await a.say({t:"car",op:"sync"});assert.equal(a.out.length,before,"disabled car messages must be ignored");assert(!a.c.st.carId);await a.say({t:"p",x:12,z:12,mv:1});await new Promise(r=>setTimeout(r,250));assert(b.last("ps").a.some(p=>p[0]===a.last("created").you.id));await b.say({t:"chat",m:"안녕하세요"});assert.equal(a.last("chat").m,"안녕하세요");await a.say({t:"save",base:0,blob:JSON.stringify({format:"postech-rpg-save",version:2,ext:{postech:{visits:["pond"]}}})});assert(a.last("saved").at);const tok=a.last("created").tok;await w.close(a.c);const a2=client();await a2.say({t:"hello",v:4,tok});assert.equal(a2.last("welcome").you.id,a.last("created").you.id);assert(JSON.parse(a2.last("welcome").you.save).ext.postech.visits.includes("pond"));await w.close(a2.c);await w.close(b.c);console.log("POSTECH v4 join, pose, chat, save and resume passed");


// Exercise the actual World.message allowlist, not a direct SharedVehicles call.
// This fixture is in-memory; neither Node nor Worker passes testParkingRides.
const origin={id:"p:10.0:10.0",source:"parked",x:10,z:10,yaw:0,hp:100,model:FleetSpawn.parkedModel(10,10)};
origin.kind=FleetSpecs[origin.model].kind;
const memoryStore=()=>{
 const rows=new Map();
 return {get:async k=>rows.get(k),getMany:async ks=>ks.map(k=>rows.get(k)),put:async(k,v)=>rows.set(k,structuredClone(v)),del:async k=>rows.delete(k),list:async p=>[...rows].filter(([k])=>k.startsWith(p))};
};
assert.throws(()=>new World(memoryStore(),{testParkingRides:true}),TypeError);
const staged=new World(memoryStore(),{testParkingRides:true,parkedOrigins:[origin]});
const catalogOnly=new World(memoryStore(),{parkedOrigins:[origin]});
assert.equal(catalogOnly.welcome(1,null).cars,0);
function rideClient(world){
 const out=[],c={send:s=>out.push(JSON.parse(s)),close(){},keep(){}};
 world.open(c);
 return {c,out,say:m=>world.message(c,JSON.stringify(m)),
   last:t=>out.filter(x=>x.t===t).at(-1),
   car:op=>out.filter(x=>x.t==="car"&&x.op===op).at(-1)};
}
const d=rideClient(staged),p=rideClient(staged),legacy=rideClient(staged),off=rideClient(catalogOnly);
try {
 for(const c of [d,p,off]){await c.say({t:"hello",v:4,ch:1});assert.equal(c.last("welcome").cars,0)}
 await legacy.say({t:"hello",v:3,ch:1});
 await d.say({t:"car",op:"sync"});assert.equal(d.car("sync"),undefined);
 for(const [c,name] of [[d,"승차테스트가"],[p,"승차테스트나"],[legacy,"승차테스트다"],[off,"승차테스트라"]])
   await c.say({t:"create",name,pin:"2468",x:10,z:10});
 assert.equal(d.last("created").cars,1);
 assert.equal(p.last("created").cars,1);
 assert.equal(legacy.last("created").cars,0);
 assert.equal(off.last("created").cars,0);
 for(const c of [legacy,off]){await c.say({t:"car",op:"sync"});assert.equal(c.car("sync"),undefined)}
 for(const c of [d,p]){await c.say({t:"car",op:"sync"});assert.deepEqual(c.car("sync").cars,[])}
 const drive={t:"car",op:"drive",...origin};
 for(const forged of [{...drive,id:"p:11.0:10.0"},{...drive,source:"traffic"},{...drive,op:"summon"},{...drive,op:"patrolSpawn"}]){
   const n=d.out.length;await d.say(forged);assert.equal(d.out.length,n,"unsupported ride command must be ignored");
 }
 await d.say(drive);assert.equal(d.car("ack").ok,1);
 const id=origin.id,driver=d.last("created").you.id,passenger=p.last("created").you.id;
 await p.say({t:"car",op:"ride",id});assert.equal(p.car("ack").ok,1);
 const car=staged.vehicles.room(1).cars.get(id);
 assert.equal(car.driver,driver);assert.deepEqual(car.passengers,[passenger]);
 await p.say({t:"car",op:"pose",id,x:11,z:10,yaw:0,v:2});assert.equal(car.x,10);
 await d.say({t:"car",op:"pose",id,x:11,z:10,yaw:0,v:2});assert.equal(car.x,11);
 assert.equal(p.car("state").car.x,11);
 await p.say({t:"car",op:"leave",id});assert.equal(p.car("ack").ok,1);
 assert.deepEqual(car.passengers,[]);
 await staged.close(d.c);assert.equal(car.driver,null,"disconnect releases driver authority");
} finally {
 for(const c of [d,p,legacy])if(staged.conns.has(c.c))await staged.close(c.c);
 if(catalogOnly.conns.has(off.c))await catalogOnly.close(off.c);
}
console.log("Isolated World parked-only v4 gate, two authenticated seats, pose authority and disconnect passed");
