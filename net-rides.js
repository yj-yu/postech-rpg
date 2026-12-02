// One room record owns the vehicle body. Occupants reference seats on that record.
(function(){
"use strict";
window.createNetworkRides=function({G,send,hidden,actor,exitAvatar,invalidate}){
  const records=new Map(),seats=new Map(),requests=new Map(),hits=new Map();
  const dispatch=[],reported=new Map();
  let user=null,channel=0,active=false,synced=false,seq=0,suspended=false,lastPose=null,poseAt=-Infinity;
  const L=(ko,en)=>window.I18N?.L(ko,en)||ko;
  const get=id=>records.get(id)?.car||null;
  const mine=()=>seats.get(user)||null;
  const enabled=()=>active&&synced&&!hidden();
  const cars=()=>Array.from(records.values(),entry=>entry.car);
  const ownId=model=>user?"own:"+user+":"+model:null;
  const near=(c,r)=>Math.hypot(G.P.x-c.x,G.P.z-c.z)<=r;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function body(entry){
    const V=window.Vehicles,source=window.CampusCars;
    if(!V?.sharedModel||!G.scene)return;
    if(entry.car.pursuit){
      if(entry.car.pursuit===user){
        const local=source?.resolve(entry.car.id);
        // The pursuing player's simulation still owns the original until a seat is claimed.
        if(local?.mesh)return local.mesh;
        return;
      }
      entry.mesh ||= V.sharedModel(entry.car);
      if(!entry.mesh.parent)G.scene.add(entry.mesh);
      entry.mesh.visible=true;
      entry.lights??=[entry.mesh.getObjectByName("patrol-red"),entry.mesh.getObjectByName("patrol-blue")];
      const pulse=Math.floor(performance.now()*.006);
      entry.lights.forEach((light,i)=>{if(light)light.visible=(pulse+i)%2===0;});
      window.FleetModels?.occupant(entry.mesh,0,entry.car.npcDriver);
      return entry.mesh;
    }
    if(!entry.original&&entry.car.source!=="owned"){
      const c=source?.resolve(entry.car.id);
      if(c){
        const original=source.claim(c,true);
        if(original){
          entry.original=c;
          if((!entry.mesh||entry.mesh===original)&&c.model===entry.car.model)entry.mesh=original;
          else original.visible=false;
        }
      }
    }
    if(!entry.mesh)entry.mesh=V.sharedModel(entry.car);
    if(!entry.mesh)return;
    if(!entry.mesh.parent)G.scene.add(entry.mesh);
    entry.mesh.visible=true;
    if(entry.paint!==entry.car.hp){
      V.paintCondition?.(entry.mesh,entry.car.hp);entry.paint=entry.car.hp;
    }
    V.sharedPillion?.(entry.mesh,entry.car);
    if(entry.car.model==="sl63"){
      window.VehicleEntry?.seatAvatar(entry.mesh,0,actor(entry.car.driver));
      window.VehicleEntry?.seatAvatar(entry.mesh,1,actor(entry.car.passengers[0]));
    }
    return entry.mesh;
  }
  function place(entry){
    const mesh=body(entry);
    const c=entry.car;
    if(c.pursuit===user)return mesh;
    const roadsReady=!!window.Roads?.ready;
    if(mesh&&(entry.placed!==mesh||entry.px!==c.x||entry.pz!==c.z||entry.py!==c.yaw||entry.alt!==c.alt||entry.roadsReady!==roadsReady)){
      window.Vehicles.sharedPlace(mesh,c);entry.placed=mesh;entry.px=c.x;entry.pz=c.z;entry.py=c.yaw;entry.alt=c.alt;entry.roadsReady=roadsReady;c.y=mesh.position.y;
    }
    return mesh;
  }
  function drop(id,reason){
    const entry=records.get(id);if(!entry)return;
    if(entry.car.pursuit===user)window.FleetTransit?.netPatrolEnded?.(id);
    reported.delete(id);
    if(entry.officer)window.FleetIntercept?.remoteOfficer(entry,null,0);
    if(entry.mesh){
      window.Vehicles?.sharedPillion?.(entry.mesh,null);
      if(entry.car.model==="sl63"){
        window.VehicleEntry?.seatAvatar(entry.mesh,0,null);
        window.VehicleEntry?.seatAvatar(entry.mesh,1,null);
      }
    }
    const seat=mine();
    if(seat?.car.id===id)window.Vehicles?.sharedSeat(null,entry.car,entry.mesh,reason);
    for(const [who,s] of seats)if(s.car.id===id)seats.delete(who);
    if(entry.mesh&&entry.mesh!==entry.original?.lease?.mesh){
      window.Vehicles?.paintCondition?.(entry.mesh,100);entry.mesh.removeFromParent();
    }
    window.CampusCars?.release(entry.original);
    records.delete(id);
  }
  function reset(){
    for(const id of records.keys())drop(id,"disconnect");
    requests.clear();hits.clear();seats.clear();dispatch.length=0;reported.clear();
    user=null;channel=0;active=false;synced=false;suspended=false;lastPose=null;poseAt=-Infinity;
  }
  function connect(cap,id,ch){
    if(!id||!cap){reset();return;}
    if(active&&user===id&&channel===ch)return;
    reset();
    window.Vehicles?.enterSharedWorld?.();
    active=true;user=id;channel=ch;
    send({t:"car",op:"sync"});
  }
  function apply(row,live,exit){
    if(!row?.id||!Array.isArray(row.passengers))return;
    const now=performance.now();let e=records.get(row.id);
    const previousAuthority=e?.car.pursuit,wasPatrol=!!previousAuthority,hadOfficer=wasPatrol&&e.car.npcDriver,wasNew=!e,oldDriver=e?.car.driver,oldPassengers=e?.car.passengers||[],oldHealth=e?.serverHP,old=seats.get(user);
    if(e&&e.rev>=row.rev)return;
    if(!e){
      e={car:{...row},mesh:null,original:null};records.set(row.id,e);
    }else{
      const c=e.car;
      Object.assign(c,{pursuit:row.pursuit||null,npcDriver:!!row.npcDriver,officer:row.officer||null,driver:row.driver,passengers:row.passengers,hp:row.hp,rev:row.rev,v:row.v,alt:row.alt||0,thrust:row.thrust||0,boost:!!row.boost,roof:!!row.roof});
      if(c.coast||row.coast||row.pursuit===user||oldDriver!==row.driver||Math.hypot(c.x-row.x,c.z-row.z)>20)Object.assign(c,{x:row.x,z:row.z,yaw:row.yaw});
      c.coast=row.coast;
    }
    const c=e.car;
    if(row.hp===0&&old?.car.id===row.id&&oldHealth!==0)window.Vehicles?.setCondition?.(0);
    if(live&&oldHealth>0&&!row.hp&&old?.car.id!==c.id&&near(c,200))window.FleetTransit?.wreckEffect(e.mesh);
    if(oldHealth!==row.hp){
      window.Vehicles?.rememberCondition?.(c);
      if(c.pursuit===user||previousAuthority===user)window.FleetTransit?.patrolHealth?.(c.id,c.hp);
    }
    e.rev=row.rev;e.serverHP=row.hp;e.target=row;e.received=now;
    const taken=oldDriver&&row.driver&&oldDriver!==row.driver;
    const firstTheft=(wasNew&&c.source==="traffic"||wasPatrol&&!c.pursuit&&hadOfficer)&&!!c.driver;
    if(wasPatrol&&!c.pursuit){
      if(e.officer)window.FleetIntercept?.remoteOfficer(e,null,0);
      reported.delete(c.id);
      for(const light of e.lights||[])if(light)light.visible=false;
    }
    const reason=taken?"take":row.hp<=0?"destroyed":"leave";
    let oldExit;
    for(const [id,s] of seats)if(s.car.id===c.id&&id!==row.driver&&!row.passengers.includes(id)){
      seats.delete(id);
      if(id!==user){const p=exitAvatar(id,c,id===oldDriver?-1:1);if(id===oldDriver)oldExit=p;
        if(live&&e.mesh&&near(c,110)&&!(taken&&id===oldDriver))window.Vehicles?.transition(e.mesh,c,actor(id),id===oldDriver?0:oldPassengers.indexOf(id)+1,true,p,exit?.id===id?exit.speed:undefined);}
    }
    if(row.driver)seats.set(row.driver,{car:c,role:"driver",index:0});
    for(const [i,id] of row.passengers.entries()){
      seats.set(id,{car:c,role:"passenger",index:i+1});
      if(live&&id!==user&&!oldPassengers.includes(id)&&near(c,110))window.Vehicles?.transition(place(e),c,actor(id),i+1);
    }
    const seat=mine(),newBody=actor(row.driver),V=window.Vehicles;
    if(old?.car.id===c.id&&!seat){
      V?.sharedSeat(null,c,e.mesh,reason,newBody,old.index,exit?.id===user?exit.speed:undefined);invalidate();lastPose=null;
    }
    if(seat?.car.id===c.id&&(!old||old.role!==seat.role||old.car.id!==seat.car.id)){
      const mesh=place(e);if(mesh)V.sharedSeat(seat.role,c,mesh,taken?"take":firstTheft?"npc":wasPatrol&&!c.pursuit?"patrol":"enter",newBody,seat.index);
      invalidate();lastPose=null;poseAt=-Infinity;
    }
    if(seat?.role==="passenger"&&seat.car.id===c.id&&V?._D)V._D.seatIndex=seat.index;
    if(live&&near(c,110)){
      if(c.driver&&c.driver!==user&&oldDriver!==c.driver&&!taken&&!firstTheft)
        V?.transition(place(e),c,newBody,0);
      if(taken&&oldDriver!==user){
        const target=oldExit||exitAvatar(oldDriver,c,-1),oldBody=actor(oldDriver);
        if(oldBody)V?.showPull(c,oldBody,-1,target,newBody);
      }else if(firstTheft){
        const mesh=e.mesh||place(e);if(mesh)V?.ejectNPC(c,mesh,newBody);
      }
    }
    if(oldHealth!==row.hp&&seat?.role==="driver"&&seat.car.id===c.id)V?.setCondition?.(row.hp);
    if(e.mesh&&!c.pursuit)V?.sharedPillion?.(e.mesh,c);
    if(e.mesh&&e.paint!==row.hp){V?.paintCondition?.(e.mesh,row.hp);e.paint=row.hp;}
  }
  function receive(m){
    if(!active)return;
    if(m.op==="sync"){
      dispatch.splice(0,dispatch.length,...(m.dispatch||[]));
      window.CampusCars?.syncTraffic(m.fleetHour);
      const ids=new Set();for(const c of m.cars||[]){ids.add(c.id);apply(c,false);}
      for(const id of records.keys())if(!ids.has(id))drop(id,"gone");
      synced=true;return;
    }
    if(m.op==="dispatch"){if(!dispatch.includes(m.ticket))dispatch.push(m.ticket);return;}
    if(m.op==="state")apply(m.car,true,m.exit);
    else if(m.op==="correct"&&mine()?.role==="driver"&&mine().car.id===m.car?.id){
      const e=records.get(m.car.id);
      if(m.car.rev<e.rev)return;
      Object.assign(e.car,{x:m.car.x,z:m.car.z,yaw:m.car.yaw,v:m.car.v,hp:m.car.hp,alt:m.car.alt||0,thrust:m.car.thrust||0,boost:!!m.car.boost,roof:!!m.car.roof});
      e.target=m.car;e.received=performance.now();e.serverHP=m.car.hp;e.rev=m.car.rev;
      window.Vehicles?.sharedCorrection?.(e.car);
      lastPose=null;
    }
    else if(m.op==="gone")drop(m.id,"gone");
    else if(m.op==="bump"){
      const e=records.get(m.id);
      if(e&&near(e.car,260)){
        const mesh=e.mesh||place(e);
        if(mesh)window.Vehicles?.bumpBody?.(mesh,e.car.yaw,m.vx,m.vz);
      }
    }
    else if(m.op==="impact"&&mine()?.car.id===m.id){
      const hp=Number.isFinite(m.hp)?m.hp:Math.max(0,(records.get(m.id)?.serverHP??100)-m.damage);
      window.Vehicles?.networkImpact?.(m.id,m.vx,m.vz,hp,m.damage);
    }else if(m.op==="ack"){
      const p=requests.get(m.req);if(!p)return;
      requests.delete(m.req);
      if(p.op==="patrolSpawn"){
        if(!m.ok){reported.delete(m.id);window.FleetTransit?.netPatrolEnded?.(m.id);}
        return;
      }
      if(m.ok)p.done?.(get(m.id));
      else if(!hidden()){
        const notice=p.op==="drive"&&m.reason==="occupied"
          ? L("다른 이용자가 운전석에 먼저 탔어요.","Another player took the driver's seat first.")
          : L("차량 상태가 바뀌어 요청을 완료하지 못했어요.","The vehicle is no longer available for that action.");
        G.toast?.(notice);
      }
    }
  }
  function pose(now,force=false){
    const seat=mine();if(seat?.role!=="driver"||hidden())return;
    const v=window.Vehicles?.state();if(!v?.on||v.role!=="driver")return;
    const {x,z,yaw,alt,thrust,boost,roof}=v,hp=Math.round(v.hp),speed=v.v;
    Object.assign(seat.car,{x,z,yaw,v:speed,hp,alt,thrust,boost,roof});
    if(!force&&now-poseAt<205)return;
    if(!force&&lastPose&&Math.abs(lastPose.x-x)+Math.abs(lastPose.z-z)<.035&&Math.abs(wrap(lastPose.yaw-yaw))<.006&&Math.abs(lastPose.v-speed)<.08&&lastPose.hp===hp&&lastPose.roof===roof&&lastPose.thrust===thrust&&lastPose.boost===boost&&Math.abs(lastPose.alt-alt)<.02)return;
    const packet={t:"car",op:"pose",id:seat.car.id,x,z,yaw,v:speed,hp,alt,thrust,boost,roof};
    if(send(packet)){poseAt=now;lastPose=packet;}
  }
  function request(op,car=mine()?.car,done,voluntary=false){
    if(!enabled()||!car?.id)return false;
    const now=performance.now();
    for(const p of requests.values())if(p.id===car.id&&p.op===op&&now-p.at<5000)return true;
    if(!mine()){
      const p=G.P;
      send({t:"p",x:p.x,z:p.z,y:p.yaw,mv:0,r:0,in:p.inside?.label||null});
    }else if(op==="leave")pose(now,true);
    const req=++seq,msg={t:"car",op,id:car.id,req};
    if(op==="leave"&&voluntary)msg.voluntary=true;
    if(op==="take")msg.from=car.driver;
    if(op==="leave"&&mine()?.role==="driver"){
      const v=window.Vehicles?.state();
      if(v?.on){
        Object.assign(msg,{x:v.x,z:v.z,yaw:v.yaw,v:v.v,hp:v.hp,alt:v.alt,thrust:v.thrust,boost:v.boost,roof:v.roof});
        if(voluntary&&Math.abs(v.v)>.1&&window.FleetCoast)msg.coastLimit=window.Vehicles.coastClearance?.({...car,x:v.x,z:v.z,yaw:v.yaw},FleetCoast.sample(v.v,Infinity).distance);
      }
    }
    if(op==="drive"||op==="summon"){
      for(const key of ["source","kind","model","x","z","yaw","hp","roof"])msg[key]=car[key];
      if(car.id.startsWith("t:"))msg.source="traffic";
    }
    if(!send(msg))return false;
    requests.set(req,{id:msg.id,op,done,at:now});return true;
  }
  function reportCrime(kind,p){
    if(!enabled()||!["assault","pedestrian"].includes(kind))return;
    if(mine())pose(performance.now(),true);
    else send({t:"p",x:G.P.x,z:G.P.z,y:G.P.yaw,mv:0,r:0,in:null});
    send({t:"car",op:"incident",id:kind,x:p.x,z:p.z});
  }
  function patrolHit(id,point){
    if(!enabled()||!reported.has(id)||mine()?.role!=="driver")return;
    pose(performance.now(),true);
    send({t:"car",op:"patrolHit",id,...point});
  }
  function patrolSpawn(point){
    if(!enabled()||!dispatch.length)return null;
    const id=dispatch.shift(),req=++seq;
    if(!send({t:"car",op:"patrolSpawn",id,req,x:point.x,z:point.z,yaw:point.yaw})){dispatch.unshift(id);return null;}
    requests.set(req,{id,op:"patrolSpawn",at:performance.now()});
    reported.set(id,{time:-Infinity});return id;
  }
  function patrolPose(id,point){
    const last=reported.get(id),now=performance.now();
    if(!enabled()||!last||now-last.time<235)return;
    const a=last.officer,b=point.officer;
    const sameOfficer=(!a&&!b)||(a&&b&&Math.hypot(a.x-b.x,a.z-b.z)<.035&&Math.abs(wrap(a.yaw-b.yaw))<.04&&Math.abs(a.swing-b.swing)<.02);
    if(sameOfficer&&last.npcDriver===point.npcDriver&&Math.abs((last.x??0)-point.x)+Math.abs((last.z??0)-point.z)<.04&&Math.abs(wrap((last.yaw??0)-point.yaw))<.01&&Math.abs((last.v??0)-point.v)<.1)return;
    if(send({t:"car",op:"patrolPose",id,x:point.x,z:point.z,yaw:point.yaw,v:point.v,npcDriver:point.npcDriver,officer:point.officer}))reported.set(id,{...point,time:now});
  }
  function patrolRemove(id){
    if(!reported.delete(id)||!enabled())return;
    send({t:"car",op:"patrolRemove",id});
  }
  function hit(id,other,otherVehicle){
    if(!enabled()||mine()?.role!=="driver"||mine().car.id!==id||!other||other===id)return false;
    const now=performance.now();
    if(now-(hits.get(other)??-Infinity)<450)return false;
    pose(now,true);hits.set(other,now);return send({t:"car",op:"hit",id,other,otherVehicle});
  }
  function nearby(x,z){
    if(!enabled())return null;
    let best=null,r=8;
    for(const {car:c} of records.values()){
      if(c.hp<=0||c.coast||c.alt>.4||c.pursuit===user||c.id===mine()?.car.id)continue;
      const d=Math.hypot(c.x-x,c.z-z);if(d<r&&d<(c.model==="shuttle"?8:4.3)){best=c;r=d;}
    }
    return best;
  }
  function tick(now,dt){
    if(!active)return;
    if(hidden()){
      if(!suspended&&mine())send({t:"car",op:"leave",id:mine().car.id});
      suspended=true;return;
    }
    suspended=false;
    for(const [id,p] of requests)if(now-p.at>12000)requests.delete(id);
    if(!records.size)return;
    pose(now);
    const driver=mine()?.role==="driver"?mine().car:null;
    for(const e of records.values()){
      const c=e.car;
      if(c.pursuit===user)continue;
      if(c===driver){
        // A passenger's outfit may arrive a few frames after the seat reservation.
        if(c.model==="sl63"&&c.passengers.length&&now>=(e.nextOutfit||0)){
          e.nextOutfit=now+300;body(e);
        }
        if(!e.original&&c.source!=="owned"&&now>=(e.nextFind||0)){e.nextFind=now+1000;body(e);}
        continue;
      }
      const foot=c.pursuit&&c.officer&&near(c.officer,300)?c.officer:null;
      if(foot||e.officer){
        if(window.FleetIntercept)FleetIntercept.remoteOfficer(e,foot,dt);
        else window.FleetTransit?.loadIntercept();
      }
      const t=e.target,q=t.coast;
      if(q&&window.FleetCoast){
        const sample=FleetCoast.sample(q.v,Math.max(0,(window.__net.now()-q.at)/1000));
        const distance=Math.sign(q.v)*Math.min(q.limit,Math.abs(sample.distance));
        c.x=q.x+Math.sin(t.yaw)*distance;c.z=q.z+Math.cos(t.yaw)*distance;
        c.yaw=t.yaw;c.v=Math.abs(sample.distance)>=q.limit?0:sample.speed;
      }else{
        const look=Math.min(.28,(now-e.received)/1000),k=Math.min(1,dt*13);
        c.x+=(t.x+Math.sin(t.yaw)*t.v*look-c.x)*k;
        c.z+=(t.z+Math.cos(t.yaw)*t.v*look-c.z)*k;c.yaw+=wrap(t.yaw-c.yaw)*k;
        if(!t.v&&Math.abs(c.x-t.x)+Math.abs(c.z-t.z)+Math.abs(wrap(c.yaw-t.yaw))<.001){
          c.x=t.x;c.z=t.z;c.yaw=t.yaw;
        }
      }
      if(near(c,320)||c===mine()?.car)place(e);
      else if(e.mesh)e.mesh.visible=false;
      // A relocated car may be out of view while its original parking lot loads nearby.
      if(!e.original&&c.source!=="owned"&&now>=(e.nextFind||0)){
        e.nextFind=now+1000;
        const src=window.CampusCars?.resolve(c.id);
        if(src&&near(src,320)&&!near(c,320)){
          const mesh=body(e);if(mesh)mesh.visible=false;
        }
      }
    }
  }
  return {connect,reset,receive,tick,enabled,reportCrime,patrolHit,patrolSpawn,patrolPose,patrolRemove,mine,get,cars,ownId,nearby,request,hit,meshOf:id=>records.get(id)?.mesh,seatOf:id=>seats.get(id)};
};
})();
