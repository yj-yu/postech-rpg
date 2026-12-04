// Exercise cloned PCX traffic records on the real generated OSM/DEM browser map.
// No live vehicles, camera, map, inputs or saves are mutated.
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function auditTrafficTransitions(page,name){
 const result=await page.evaluate(()=>{
  const P=PRPG,w=__g.world,spec=FleetSpecs.pcx;
  const radius=Math.hypot(spec.length/2,spec.width/2)+.1,entries=w.trafficRoads;
  const check=(ok,msg)=>{if(!ok)throw Error('OSM PCX transition: '+msg);};
  check(w.D.prototype===false&&Array.isArray(entries)&&entries.length>0,'missing real route entries');
  const reports=[];
  for(const entry of entries){
   const curve=P.trafficRoute(entry.road.p),dir=entry.dir,lane=entry.lane===0?0:3.4;
   if(!curve||lane+spec.width/2+.2>entry.width/2)continue;
   const s=dir===1?curve.len:0,p=curve.at(s),fx=p.dx*dir,fz=p.dz*dir;
   const make=()=>({id:'pcx',road:entry.road,curve,x:p.x-fz*lane,z:p.z+fx*lane,yaw:Math.atan2(fx,fz),t:{s,dir,lane,v:7}});
   const q=make(),origin=[q.x,q.z,q.yaw];
   if(!P.trafficContinue(q,entries,spec,radius,w.solids,w.bounds)||!q.cruiseTarget)continue;
   const target={...q.cruiseTarget};
   check(q.road!==entry.road&&q.x===origin[0]&&q.z===origin[1]&&q.yaw===origin[2],'continuation moved body');
   const initialS=q.t.s,dist=Math.hypot(target.x-q.x,target.z-q.z);
   check(dist>radius+.2,'invalid transition distance');
   // Inject only a local synthetic obstacle into the cloned collision array.
   // Place it at the target so it cannot overlap the starting envelope.
   const obstacle={circle:true,x:target.x,z:target.z,radius:.1};
   const solids=w.solids.concat(obstacle);
   let blocked=false,steps=0,travel=0;
   const step=obstacles=>{
    const x=q.x,z=q.z,yaw=q.yaw,arc=q.t.s;
    const res=P.trafficCruiseStep(q,q.curve,.1,radius,obstacles,w.bounds);
    const moved=Math.hypot(q.x-x,q.z-z);
    check(moved<=.7+1e-7&&Math.abs(res.distance-moved)<1e-7,'unbounded movement');
    check(P.canStand(q.x,q.z,radius,obstacles,w.bounds),'collision envelope penetrated');
    if(res.state==='blocked')check(moved===0&&q.yaw===yaw&&q.t.s===arc,'blocked step changed state');
    else check(res.state==='driving'||res.state==='endpoint','unexpected step '+res.state);
    if(q.cruiseTarget)check(q.t.s===initialS,'arc committed before arrival');
    steps++;travel+=moved;return res.state;
   };
   for(let i=0;i<40;i++){
    if(step(solids)==='blocked'){blocked=true;break;}
   }
   check(blocked&&q.cruiseTarget,'failed to stop before obstacle');
   for(let i=0;i<40&&q.cruiseTarget;i++)check(step(w.solids)!=='blocked','failed to resume on clear path');
   check(!q.cruiseTarget&&Math.hypot(q.x-target.x,q.z-target.z)<1e-7&&q.t.s===target.s,'transition did not finish');
   check(Math.abs(travel-dist)<1e-6,'transition distance mismatch');
   reports.push({from:entry.sourceRoad?.osm??entry.road.osm??null,to:q.road.osm??null,dir,steps,travel,blocked});
  }
  // A changed OSM snapshot may change the count, but never silently pass a
  // map on which the transition regression was not exercised at all.
  check(reports.length>0,'no eligible transitions exercised');
  return {directions:entries.length,transitions:reports};
 });
 assert(result.transitions.length>0);
 fs.writeFileSync('smoke-output/traffic-transition-'+name+'.json',JSON.stringify(result,null,2)+'\n');
 console.log('Actual OSM cloned PCX transition audit '+name+' '+JSON.stringify(result));
 // Observe the real update loop without teleporting, advancing or rerouting NPCs.
 // Zero natural transitions is a measured result, not a passing crossing claim.
 const natural=await page.evaluate(observeNaturalTraffic);
 fs.writeFileSync('smoke-output/traffic-natural-'+name+'.json',JSON.stringify(natural,null,2)+'\n');
 console.log('Actual OSM natural traffic audit '+name+' '+JSON.stringify(natural));
};

// Serialized by Playwright; browser globals are intentionally resolved in the page.
function observeNaturalTraffic(){
 const w=__g.world, cars=w.trafficVehicles.slice(), start=performance.now();
 if(w.uiPaused||document.querySelector('dialog[open]')||!cars.length)throw Error('natural traffic audit requires active play and live NPCs');
 const read=c=>{
  const q=c.traffic;
  if(!q||![q.x,q.z,q.yaw,q.t.s].every(Number.isFinite))throw Error('invalid live NPC traffic state');
  return {x:q.x,z:q.z,road:q.road,target:q.cruiseTarget,s:q.t.s,detached:!!(q.kick||q.rejoin||q.t.skidding||q.t.taken)};
 };
 const rows=cars.map((c,index)=>({index,id:c.id,distance:0,roadChanges:0,completedTransitions:0,seamlessChanges:0,unconfirmedTransitions:0}));
 const prior=cars.map(read), pending=cars.map(()=>null);
 let lastFrame=w.renderer.info.render.frame,frames=0,raf=0,timer=0;
 return new Promise((resolve,reject)=>{
  function finish(error){
   cancelAnimationFrame(raf);clearTimeout(timer);
   if(error){reject(error);return;}
   if(frames<2){reject(Error('natural traffic audit observed fewer than two rendered frames'));return;}
   resolve({frames,elapsedMs:Math.round(performance.now()-start),cars:rows.map((row,i)=>({...row,transitionPending:!!pending[i]}))});
  }
  function sample(){
   try{
    if(w.uiPaused||document.querySelector('dialog[open]')||w.trafficVehicles.length!==cars.length||cars.some((c,i)=>w.trafficVehicles[i]!==c))throw Error('live traffic audit interrupted');
    const frame=w.renderer.info.render.frame,delta=frame-lastFrame;
    if(delta>0){
     for(let i=0;i<cars.length;i++){
      const a=prior[i],b=read(cars[i]),row=rows[i],moved=Math.hypot(b.x-a.x,b.z-a.z);
      // main.js caps dt at .05s; trafficCruiseStep permits v<=20 and slope<=2.
      // Only normal cruise is checked; skid/rejoin has a different bound.
      if(!a.detached&&!b.detached&&moved>2*delta+1e-5)throw Error('live traffic frame displacement exceeded cruise bound');
      row.distance+=moved;
      if(a.road!==b.road){
       row.roadChanges++;
       if(pending[i])row.unconfirmedTransitions++;
       pending[i]=b.target?{target:b.target}:null;
       if(!b.target)row.seamlessChanges++;
      }else if(pending[i]&&b.target!==pending[i].target){
       const {target}=pending[i];
       if(b.s===target.s&&Math.hypot(b.x-target.x,b.z-target.z)<1e-6)row.completedTransitions++;
       else row.unconfirmedTransitions++;
       pending[i]=null;
      }
      prior[i]=b;
     }
     frames+=delta;lastFrame=frame;
    }
    if(frames>=120||performance.now()-start>=12000)finish();
    else raf=requestAnimationFrame(sample);
   }catch(error){finish(error);}
  }
  timer=setTimeout(()=>finish(),12500);
  raf=requestAnimationFrame(sample);
 });
}
