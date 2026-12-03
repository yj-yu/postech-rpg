// Staged POSTECH seat adapter. Do not install before the socket/engine bridge is verified.
PRPG.createSharedRideSeat=function createSharedRideSeat(w,bodies,{otherSolids=()=>[],drive=()=>{},clearInput=()=>PRPG.keys?.clear()}={}){
  // Gwanak vehicles.js d4ede5159c1ae6197e5128a2640ba63ccff93cef:
  // sharedSeat, followPassenger, localPoint, landing; adapted to POSTECH avatar/collision.
  // No socket, global Vehicles, offline fleet mutation or capability advertisement.
  let D=null;
  const position=w.avatar.position,specs=window.FleetSpecs;
  const specOf=car=>typeof car?.model==="string"&&Object.hasOwn(specs,car.model)?specs[car.model]:null;
  const valid=car=>!!specOf(car)&&typeof car.id==="string"&&car.id.length>0&&
    [car.x,car.z,car.yaw,car.v??0,car.alt??0].every(Number.isFinite);
  const ground=(x,z)=>w.ground?.(x,z)??0,limit=()=>w.bounds||104;
  const solids=(exclude=D?.car.id)=>[...(w.solids||[]),...otherSolids(exclude)];
  const safe=(x,z,obstacles)=>Number.isFinite(ground(x,z))&&PRPG.canStand(x,z,.65,obstacles,limit());
  function localPoint(x,z,yaw,side,forward){
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    return [x+cs*side+sn*forward,z-sn*side+cs*forward];
  }
  function landing(){
    if(!D)return null;
    const {g,visual,seatIndex}=D,{x,z}=g.position,yaw=Math.PI-D.heading,spec=visual.spec;
    const obstacles=solids(),all=[...obstacles,{circle:true,x,z,radius:D.radius}];
    const off=spec.width/2+.69,end=spec.length/2+.76;
    const door=window.FleetModels.entry?.(g,seatIndex);
    const poses=[...(door?[[door.x+Math.sign(door.x)*.42,door.z]]:[]),[off,.3],[-off,.3],[off,-.9],[-off,-.9],[0,end],[0,-end]];
    const clear=(px,pz)=>safe(px,pz,all)&&PRPG.vehicleDoorPath(w,x,z,px,pz,obstacles);
    for(const [side,along] of poses){
      const [px,pz]=localPoint(x,z,yaw,side,along);
      if(clear(px,pz))return {x:px,z:pz};
    }
    return PRPG.exitSpot(x,z,D.heading,all,limit(),D.radius,q=>clear(q.x,q.z));
  }
  function finishExit(force=false){
    if(!D)return true;
    let dest=landing();
    // A server removal may occur without a voluntary exit. Restore a previously
    // safe walking location only in this case, and revalidate it against solids.
    if(!dest&&force){
      const fallback=D.before,obstacles=[...solids(),{circle:true,x:D.g.position.x,z:D.g.position.z,radius:D.radius}];
      if(safe(fallback.x,fallback.z,obstacles))dest=fallback;
    }
    if(!dest)return false;
    position.set(dest.x,ground(dest.x,dest.z)+1.1,dest.z);
    w.avatar.visible=true;
    if(w.activeVehicle===D)w.activeVehicle=null;
    D=null;clearInput();return true;
  }
  function sync(car,place){
    if(!D||!valid(car)||car.id!==D.car.id||car.model!==D.car.model)return false;
    if(place&&!bodies.sharedPlace(D.g,car))return false;
    D.car=car;D.heading=Math.PI-car.yaw;D.speed=car.v??0;
    position.copy(D.g.position);return true;
  }
  function sharedSeat(role,car,mesh,reason,newBody,seatIndex=0){
    if(!role)return !D||D.car.id!==car?.id||finishExit(reason!=="leave");
    const spec=specOf(car);
    if(!valid(car)||!mesh||mesh.userData?.vid!==car.model||
       !Number.isInteger(seatIndex)||seatIndex<0||seatIndex>=spec.seats||
       (role==="driver"?seatIndex!==0:role!=="passenger"||seatIndex===0))return false;
    if(D&&D.car.id===car.id&&D.role===role&&D.g===mesh){
      D.seatIndex=seatIndex;return role==="passenger"?sync(car,true):true;
    }
    if(D&&!finishExit(true))return false;
    // The acknowledged target can overlap the conservative walking envelope.
    // Exclude only that vehicle; retain terrain and all other car obstacles.
    if(w.activeVehicle||!safe(position.x,position.z,solids(car.id)))return false;
    const before={x:position.x,z:position.z};
    if(!bodies.sharedPlace(mesh,car))return false;
    D={role,car,g:mesh,seatIndex,before,visual:{spec},radius:PRPG.vehicleRadius(spec),
       heading:Math.PI-car.yaw,speed:car.v??0,steer:0};
    w.activeVehicle=D;w.avatar.visible=false;position.copy(mesh.position);clearInput();return true;
  }
  function followPassenger(car,seatIndex=D?.seatIndex){
    if(D?.role!=="passenger"||!Number.isInteger(seatIndex)||seatIndex<1||
       seatIndex>=D.visual.spec.seats)return false;
    if(!sync(car,true))return false;
    D.seatIndex=seatIndex;return true;
  }
  function frame(dt,car,seatIndex){
    if(!D)return false;
    if(D.role==="passenger"){followPassenger(car,seatIndex);return true;}
    if(!w.uiPaused&&Number.isFinite(dt)&&dt>0)drive(Math.min(dt,.05),D);
    return true;
  }
  return {sharedSeat,followPassenger,frame,landing,reset:()=>finishExit(true),state:()=>D};
};
