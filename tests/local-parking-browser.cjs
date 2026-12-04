// Local test-only injection of the already-staged Gwanak shared ride bridge.
// Nothing in this harness is loaded by a normal game or published as a UI.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {randomInt}=require('node:crypto');
const site='http://localhost:8765/postech-rpg/?title=1&server=off';
const scripts=['shared-vehicle-origin.js','shared-ride-bodies.js','shared-ride-seat.js','net-rides.js','shared-ride-bridge.js'];
const before='const updateNet=PRPG.initMultiplayer(w,{mapSha256});';

module.exports=async function browserRides(port,manifest,excluded,label='Node'){
 const browsers=[],errors=[];
 const expected={schema:1,mapSha256:manifest.mapSha256,build:manifest.build,count:manifest.parkedOrigins.length};
 const after='const updateNet=PRPG.initMultiplayer(w,{mapSha256,expectedParking:(window.__postechTestParkingIdentity='+JSON.stringify(expected)+'),createRides:({send})=>PRPG.createSharedRideBridge(w,{send,parking:true,drive:(dt,d,obstacles)=>PRPG.driveSharedVehicle(w,dt,d,obstacles)})});';
 let stage='launch';
 try{
  async function open(){
   // Separate browser processes keep both pages visible while the donor
   // intentionally releases a seat when its own document becomes hidden.
   const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
   browsers.push(browser);
   const page=await browser.newPage({viewport:{width:800,height:520}});
   page.setDefaultTimeout(45000);
   page.on('pageerror',()=>errors.push(true));
   await page.addInitScript(()=>localStorage.setItem('postech.options.v1',JSON.stringify({quality:'low'})));
   await page.route(/\/postech-rpg\/\?title=1&server=off$/,async route=>{
    const response=await route.fetch(),html=await response.text();
    const marker=/<script src="main\.js(?:\?[^"]*)?"><\/script>/;
    if(!marker.test(html))throw Error('main script injection anchor missing');
    await route.fulfill({response,body:html.replace(marker,m=>scripts.map(s=>'<script src="'+s+'"></script>').join('')+m)});
   });
   await page.route(/\/postech-rpg\/main\.js(?:\?.*)?$/,async route=>{
    const response=await route.fetch(),source=await response.text();
    if(!source.includes(before))throw Error('bridge factory injection anchor missing');
    await route.fulfill({response,body:source.replace(before,after)});
   });
   await page.goto(site,{waitUntil:'load'});
   stage='staged ride dependencies';
   assert(await page.evaluate(()=>typeof PRPG?.sharedParkingPlan==='function'&&typeof PRPG?.sharedParkedOrigin==='function'&&typeof PRPG?.createSharedRideBridge==='function'&&typeof window.createNetworkRides==='function'),'staged ride dependencies missing');
   stage='first rendered game frame';
   await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,null,{polling:250,timeout:90000});
   stage='enter rendered game';
   await page.locator('#gm-title [data-a="play"]').click();
   await page.waitForFunction(()=>!__g.world.uiPaused&&!document.hidden&&!!__g.world.multiplayer.rides);
   return page;
  }
  async function join(page,label,point){
   await page.evaluate(p=>{
    const w=__g.world;w.avatar.position.set(p.x,w.ground(p.x,p.z)+1.1,p.z);
   },point);
   await page.locator('#hx-online').click();
   await page.locator('#mp-server').fill('http://127.0.0.1:'+port);
   await page.locator('#mp-connect').click();
   await page.waitForFunction(()=>!document.getElementById('mp-create').disabled);
   await page.locator('#mp-name').fill(label);
   await page.locator('#mp-pin').fill('2'+String(randomInt(100,1000))+'7');
   await page.locator('#mp-create').click();
   await page.waitForFunction(()=>!!__g.world.multiplayer.you&&__g.world.multiplayer.rides.enabled(),null,{polling:250});
   await page.locator('#multiplayer form[method=dialog] button').click();
   await page.evaluate(()=>document.activeElement?.blur());
  }
  stage='first actual game';
  const a=await open();
  stage='mapped collision-clear parking selection';
  const candidates=manifest.parkedOrigins.filter(c=>c.id!==excluded&&c.kind==='car'&&c.model!=='cybercab');
  // Choose a real mapped parking origin with an adjacent clear walking point
  // and room for a short straight drive; never remove world collision solids.
  const choice=await a.evaluate(candidates=>{
   const w=__g.world,plan=PRPG.sharedParkingPlan(w);
   for(const c of candidates){
    if(!plan.some(p=>p.id===c.id))continue;
    const spec=FleetSpecs[c.model];if(!spec||spec.seats<2)continue;
    const radius=PRPG.vehicleRadius(spec);
    const others=[...w.solids,...plan.filter(p=>p.id!==c.id).map(p=>({circle:true,x:p.x,z:p.z,radius:PRPG.vehicleRadius(FleetSpecs[p.model])}))];
    const along={x:Math.sin(c.yaw),z:Math.cos(c.yaw)};
    if(!PRPG.canStand(c.x+along.x*1.4,c.z+along.z*1.4,radius,others,w.bounds||104))continue;
    for(const side of [1,-1]){
     const distance=radius+.8;
     if(distance>=4.3)continue;
     const x=c.x+Math.cos(c.yaw)*side*distance,z=c.z-Math.sin(c.yaw)*side*distance;
     const all=[...others,{circle:true,x:c.x,z:c.z,radius}];
     if(PRPG.canStand(x,z,.65,all,w.bounds||104)&&PRPG.vehicleDoorPath(w,c.x,c.z,x,z,others))
      {
      // Select a point where the actual donor-derived input chooses this car,
      // rather than relying on the direct network request used by the old test.
      const mock={enabled:()=>true,recovering:()=>false,parked:()=>plan,cars:()=>[],
       obstacles:id=>plan.filter(p=>p.id!==id).map(p=>({circle:true,x:p.x,z:p.z,radius:PRPG.vehicleRadius(FleetSpecs[p.model])}))};
      if(PRPG.sharedRideAction(w,mock,{x,z})?.car.id===c.id)return {id:c.id,x,z};
     }
    }
   }
   return null;
  },candidates);
  assert(choice,'no collision-clear mapped two-seat test origin');
  stage='second actual game';
  const b=await open();
  stage='authenticated isolated bridge negotiation';
  await join(a,'브라우저 운전자',choice);
  await join(b,'브라우저 동승자',choice);
  const id=choice.id;
  stage='driver claim and passenger seat';
  await a.waitForFunction(()=>document.getElementById('hint').textContent==='E · 차량 타기');
  await a.keyboard.press('e');
  await a.waitForFunction(id=>__g.world.activeVehicle?.role==='driver'&&__g.world.activeVehicle.car.id===id,id);
  await b.waitForFunction(id=>!!__g.world.multiplayer.rides.get(id)?.driver,id);
  await b.waitForFunction(id=>PRPG.sharedRideAction(__g.world)?.car.id===id&&document.getElementById('hint').textContent==='E · 동승하기',id);
  await b.locator('#hx-vh').click();
  await b.waitForFunction(id=>__g.world.activeVehicle?.role==='passenger'&&__g.world.activeVehicle.car.id===id,id);
  assert(await a.evaluate(()=>!__g.world.avatar.visible));
  assert(await b.evaluate(()=>!__g.world.avatar.visible));
  stage='real keyboard movement and passenger replication';
  const start=await a.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
  await a.keyboard.down('w');
  try{await a.waitForFunction(p=>Math.hypot(__g.world.avatar.position.x-p.x,__g.world.avatar.position.z-p.z)>.4,start,{timeout:15000});}
  finally{await a.keyboard.up('w');}
  await b.waitForFunction(p=>Math.hypot(__g.world.avatar.position.x-p.x,__g.world.avatar.position.z-p.z)>.25,start,{timeout:20000});
  // Force-disconnect the driver. The passenger must not become driver.
  stage='driver disconnect and passenger recovery';
  await a.close();
  await b.waitForFunction(id=>{const w=__g.world,c=w.multiplayer.rides.get(id);return !c?.driver&&w.activeVehicle?.role!=='driver';},id);
  if(await b.evaluate(()=>__g.world.activeVehicle?.role==='passenger')){
   await b.waitForFunction(()=>document.getElementById('hint').textContent==='E · 차에서 내리기');
   await b.keyboard.press('e');
  }
  await b.waitForFunction(()=>!__g.world.activeVehicle&&__g.world.avatar.visible);
  // Use the same live server and stored fictional character, changing only
  // the fixture's trusted client release. No mocked protocol or server state.
  stage='reconnect with stale client release';
  const sockets=[];
  b.on('websocket',ws=>{
   if(ws.url()!=='ws://127.0.0.1:'+port+'/ws')return;
   const observation={authenticated:false,cars:0,poses:0};
   sockets.push(observation);
   const decode=payload=>{try{return JSON.parse(payload.toString())}catch{return null}};
   ws.on('framereceived',({payload})=>{
    const m=decode(payload),c=m?.parkingCatalog;
    if(m?.t==='welcome'&&m.you?.id&&m.cars===1&&c?.schema===expected.schema&&c.mapSha256===expected.mapSha256&&c.build===expected.build&&c.count===expected.count)
     observation.authenticated=true;
   });
   ws.on('framesent',({payload})=>{
    const m=decode(payload);
    if(m?.t==='car')observation.cars++;
    if(m?.t==='p')observation.poses++;
   });
  });
  const changedHex=s=>(s[0]==='0'?'1':'0')+s.slice(1);
  async function reconnect(identity,enabled){
   const index=sockets.length;
   await b.evaluate(({identity,endpoint})=>{
    Object.assign(window.__postechTestParkingIdentity,identity);
    __g.world.multiplayer.connect(endpoint,1);
   },{identity,endpoint:'http://127.0.0.1:'+port});
   await b.waitForFunction(enabled=>{
    const w=__g.world,n=w.multiplayer;
    return !!n.you&&n.rides.enabled()===enabled&&!n.rides.recovering()&&!w.activeVehicle&&w.avatar.visible;
   },enabled);
   // The ordinary pose proves the authenticated socket is still usable.
   // Do not print or retain any received account/token payloads.
   const deadline=Date.now()+12000;
   while(Date.now()<deadline){
    const seen=sockets[index];
    if(seen?.authenticated&&seen.poses>0&&(!enabled||seen.cars>0))break;
    await new Promise(resolve=>setTimeout(resolve,50));
   }
   const seen=sockets[index];
   assert.equal(sockets.length,index+1,'expected one new real socket');
   assert.equal(seen?.authenticated,true,'actual server release/authentication not observed');
   assert(seen.poses>0,'ordinary multiplayer pose missing');
   if(enabled)assert(seen.cars>0,'matching release must sync rides');
   else assert.equal(seen.cars,0,'incompatible client must not send car traffic');
  }
  await reconnect({...expected,build:changedHex(expected.build)},false);
  stage='reconnect with stale client map hash';
  await reconnect({...expected,mapSha256:changedHex(expected.mapSha256)},false);
  stage='reconnect with restored matching release';
  await reconnect(expected,true);
  console.log('Isolated '+label+': stale build/map suppress ride traffic while ordinary authenticated poses continue; exact release restores ride sync');
  assert.equal(errors.length,0,'game page error');
  console.log('Isolated '+label+': two actual Chromium games negotiated donor bridge, claimed mapped seats through keyboard and existing HUD, drove by keyboard, replicated passenger, and recovered after disconnect');
 }catch(e){
  console.error('Shared ride browser gate failed at '+stage+' ('+(e instanceof assert.AssertionError?'AssertionError':e.name==='TimeoutError'?'TimeoutError':'Error')+')');
  throw Error('Shared ride browser gate failed');
 }
 finally{await Promise.allSettled(browsers.map(b=>b.close()));}
};
