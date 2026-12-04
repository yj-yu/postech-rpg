// Real WebSocket transport test, isolated from the ordinary browser server.
// Both transports use the same raw socket and actual-game gate; no production activation.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const fs=require('node:fs/promises');
const path=require('node:path');
const WebSocket=require('../server/node_modules/ws');

module.exports=async function testLocalParkingTransport(temp,candidate,{useWorker=false}={}){
 const label=useWorker?'Worker':'Node';
 const origin=candidate.parkedOrigins.find(row=>row.kind==='car'&&row.model!=='cybercab');
 assert(origin,'map must provide a passenger-capable parked car');
 const env={...process.env,PORT:'0',DATA:path.join(temp,'ride-transport.json'),STATIC:'',ADMIN_KEY:'',PRESIDENT_KEY:''};
 let child,worker;
 const clients=[];
 let stage='start isolated server';
 async function waitFor(predicate){
  const deadline=Date.now()+12000;
  while(Date.now()<deadline){const result=predicate();if(result)return result;await delay(25);}
  throw Error('local ride transport message timed out');
 }
 let output='';
 let spawnFailed=false;
 async function connect(port){
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws');
  clients.push(ws);const inbox=[];
  ws.on('message',data=>{try{inbox.push(JSON.parse(data.toString()))}catch{}});
  ws.on('error',()=>{});
  await waitFor(()=>ws.readyState===WebSocket.OPEN);
  const send=message=>ws.send(JSON.stringify(message));
  const request=async(message,predicate)=>{const start=inbox.length;send(message);return waitFor(()=>{
   const fresh=inbox.slice(start);
   if(fresh.some(m=>m.t==='err'))throw Error('server rejected test request');
   return fresh.find(predicate);
  });};
  const car=(op,predicate=()=>true)=>m=>m.t==='car'&&m.op===op&&predicate(m);
  return {ws,inbox,send,request,car};
 }
 try{
  let port;
  if(useWorker){
   const {freePort,startWorker}=await import('../server/worker-local-harness.mjs');
   port=await freePort();
   worker=startWorker(port,path.join(temp,'ride-worker-state'),{parkingRides:true});
   await worker.ready();
   const blocked=await fetch('http://127.0.0.1:'+port+'/admin');
   assert.equal(blocked.status,404);
   const forbidden=await fetch('http://127.0.0.1:'+port+'/health',{headers:{Origin:'https://example.invalid'}});
   assert.equal(forbidden.status,403);
  }else{
   child=spawn(process.execPath,[path.join(__dirname,'../server/node.js'),'--local-test-parking-rides'],{env,stdio:['ignore','pipe','ignore']});
   child.stdout.on('data',chunk=>{output=(output+chunk).slice(-4096)});
   child.on('error',()=>{spawnFailed=true});
   port=Number(await waitFor(()=>{
    if(spawnFailed||child.exitCode!==null||child.signalCode!==null)throw Error('isolated Node startup failed');
    return output.match(/postech world on :(\d+) /)?.[1];
   }));
  }
  stage='catalog health';
  const health=await fetch('http://127.0.0.1:'+port+'/health',{signal:AbortSignal.timeout(5000)}).then(r=>r.json());
  assert.deepEqual(health.parkingCatalog,{schema:1,mapSha256:candidate.mapSha256,build:candidate.build,count:candidate.parkedOrigins.length});
  stage='open WebSockets';
  const a=await connect(port),b=await connect(port);
  async function create(c,name){
   stage='v4 welcome';
   const welcome=await c.request({t:'hello',v:4,ch:1},m=>m.t==='welcome');
   assert.equal(welcome.cars,0);
   stage='create isolated character';
   const created=await c.request({t:'create',name,pin:'2468',x:origin.x,z:origin.z},m=>m.t==='created');
   assert.equal(created.cars,1);
   assert.deepEqual(created.parkingCatalog,health.parkingCatalog);
   stage='sync empty parking room';
   assert.deepEqual((await c.request({t:'car',op:'sync'},c.car('sync'))).cars,[]);
   return created.you.id;
  }
  const driver=await create(a,'승차검사 가'),passenger=await create(b,'승차검사 나');
  const id=origin.id,ack=c=>c.car('ack',m=>m.id===id);
  stage='driver claim';
  assert.equal((await a.request({t:'car',op:'drive',...origin},ack(a))).ok,1);
  stage='passenger claim';
  assert.equal((await b.request({t:'car',op:'ride',id},ack(b))).ok,1);
  stage='seat broadcast';
  await waitFor(()=>a.inbox.find(a.car('state',m=>m.car.id===id&&m.car.driver===driver&&m.car.passengers.includes(passenger))));
  // Passenger updates are ignored. A following valid leave acknowledges processing.
  stage='passenger pose rejection and leave';
  const before=a.inbox.length;
  b.send({t:'car',op:'pose',id,x:origin.x+0.5,z:origin.z,yaw:origin.yaw,v:1});
  assert.equal((await b.request({t:'car',op:'leave',id},ack(b))).ok,1);
  const left=await waitFor(()=>a.inbox.slice(before).find(a.car('state',m=>m.car.id===id&&m.car.passengers.length===0)));
  assert.equal(left.car.x,origin.x);
  // Wait out the donor's per-command rate limit before reboarding.
  stage='passenger reboard';
  await delay(250);
  assert.equal((await b.request({t:'car',op:'ride',id},ack(b))).ok,1);
  stage='driver pose replication';
  const start=b.inbox.length;
  a.send({t:'car',op:'pose',id,x:origin.x+0.5,z:origin.z,yaw:origin.yaw,v:1});
  await waitFor(()=>b.inbox.slice(start).find(b.car('state',m=>m.car.id===id&&m.car.x===origin.x+0.5)));
  stage='driver disconnect';
  const disconnectStart=b.inbox.length;
  a.ws.close();
  const released=await waitFor(()=>b.inbox.slice(disconnectStart).find(b.car('state',m=>m.car.id===id&&m.car.driver===null)));
  assert.equal(released.car.driver,null);
  stage='close raw test sockets';
  // The raw transport and actual-game gates use separate characters and origins.
  // Terminate the last raw socket rather than waiting for a graceful handshake
  // before launching Chromium; driver release has already been asserted.
  b.ws.terminate();
  console.log('Isolated '+label+' raw WebSocket ride assertions passed');
  stage='actual-game browser gate';
  await require('./local-parking-browser.cjs')(port,candidate,origin.id,label);
  console.log('Loopback '+label+' real WebSockets: isolated v4 parked origin, driver/passenger, pose authority and disconnect passed');
 }catch(e){
  // Fixed stages only, no server responses, tokens, names, PINs or call arguments.
  console.error('Isolated '+label+' ride gate failed at '+stage+' ('+(e instanceof assert.AssertionError?'AssertionError':'Error')+')');
  throw e;
 }finally{
  for(const ws of clients)ws.terminate();
  if(worker)await worker.stop();
  if(child?.pid&&child.exitCode===null&&child.signalCode===null){
   const done=once(child,'exit');child.kill('SIGTERM');
   const timer=setTimeout(()=>child.kill('SIGKILL'),5000);
   try{await done}finally{clearTimeout(timer)}
  }
 }
};
