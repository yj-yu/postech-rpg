// Real upstream Three.js models and VehPose, not a socket or full gameplay test.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("node:path");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.goto("about:blank");
  await page.evaluate(()=>{window.PRPG={};window.__g={world:{ground:(x,z)=>5+.05*x+.025*z}}});
  for(const f of ["vendor/three.min.js","fleet-specs.js","fleet-roadster.js","fleet-details.js","fleet-police-model.js","fleet-shuttle.js","fleet-models.js","vehicle-pose.js","shared-ride-bodies.js"])
   await page.addScriptTag({path:path.join(__dirname,"..","_site",f)});
  const result=await page.evaluate(()=>{
   const b=PRPG.createSharedRideBodies(),scene=new THREE.Scene(),car={model:"sl63",x:12,z:8,yaw:Math.PI/2,alt:0,driver:"driver",passengers:["passenger"],roof:false};
   const m=b.sharedModel(car);scene.add(m);
   if(!b.sharedPlace(m,car))throw Error("pose rejected");
   b.sharedPillion(m,car);
   const a=b.seatPoint(m,0),p=b.seatPoint(m,1),both=[0,1].every(i=>m.getObjectByName("occupant-"+i)?.visible);
   const ground=__g.world.ground(car.x,car.z),yaw=m.rotation.y;
   b.sharedPillion(m,{...car,passengers:[]});
   const cleared=m.getObjectByName("occupant-1")?.visible===false&&m.getObjectByName("occupant-0")?.visible===true;
   b.sharedPillion(m,null);
   const released=m.getObjectByName("occupant-0")?.visible===false;
   const y=m.position.y;m.removeFromParent();
   return {both,cleared,released,detached:!m.parent,dist:a.distanceTo(p),y,ground,yaw};
  });
  assert(result.both&&result.cleared&&result.released&&result.detached);
  assert(result.dist>.3&&result.dist<2);
  assert(Math.abs(result.y-result.ground)<.5);
  assert(Math.abs(result.yaw-Math.PI/2)<1e-8);
  console.log("Real Chromium fleet body, terrain pose and seat visibility passed");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
