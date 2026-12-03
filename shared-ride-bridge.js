// POSTECH parking-only adapter for Gwanak CampusCars claim/release.
// Donor: campus-cars.js @ 20cf932e2ba8febacd61e09e6de9612e09857958.
// Original parking mesh stays at home, hidden during a lease. The network
// owns a separate movable body; release never teleports a recovering rider.
PRPG.createSharedParkingPool=function(w,bodies){
  const byId=new Map();
  const emptyCar=c=>({...c,driver:null,passengers:[],v:0,alt:0});
  function close(){
    for(const c of byId.values()){
      release(c);c.mesh.removeFromParent();
    }
    byId.clear();
  }
  function open(){
    // Replacement fleet, not an overlay; offline authority must be suspended.
    if(w.activeVehicle||w.vehicles?.length||w.trafficVehicles?.length)return false;
    if(byId.size)return true;
    const plan=PRPG.sharedParkingPlan(w);
    if(!plan.length)return false;
    try{
      for(const p of plan){
        const car=emptyCar(p),mesh=bodies.sharedModel(car);
        if(!mesh||!bodies.sharedPlace(mesh,car)){
          mesh?.removeFromParent();close();return false;
        }
        bodies.sharedPillion(mesh,car);
        w.scene.add(mesh);
        byId.set(p.id,{...p,origin:car,mesh,lease:null,held:false});
      }
    }catch(e){close();throw e;}
    return true;
  }
  function resolve(id){return byId.get(id)||null;}
  function claim(c,network=false){
    if(!network||!c||byId.get(c.id)!==c||c.held||c.lease)return;
    const mesh=bodies.sharedModel(c.origin);
    if(!mesh||!bodies.sharedPlace(mesh,c.origin)){mesh?.removeFromParent();return;}
    c.lease={mesh};c.held=true;c.mesh.visible=false;
    return mesh;
  }
  function release(c){
    if(!c||byId.get(c.id)!==c||!c.lease)return;
    bodies.sharedPillion(c.lease.mesh,null);
    c.lease.mesh.removeFromParent();
    c.lease=null;c.held=false;c.mesh.visible=true;
  }
  const available=()=>[...byId.values()].filter(c=>!c.lease).map(c=>({...c.origin}));
  // Donor sync also carries an hour; this parking-only adapter owns no traffic.
  const syncTraffic=()=>false;
  return {open,close,resolve,claim,release,available,syncTraffic};
};

// Staged socket/seat bridge for the unmodified Gwanak net-rides.js.
// Explicit construction only: do not load/advertise until engine and
// deterministic parking ownership are connected and two-browser CI passes.
PRPG.createSharedRideBridge=function(w,{send,drive,hidden=()=>document.hidden,actor=()=>null,exitAvatar=()=>null,invalidate=()=>{},otherSolids=()=>[],notice=()=>{},parking=false,onTransition=()=>{}}){
  if(window.Vehicles||(parking&&window.CampusCars)||typeof drive!=="function"||typeof send!=="function")throw Error("Shared ride bridge requires exclusive vehicle authority and a driver step");
  const bodies=PRPG.createSharedRideBodies();
  let recovery=false,closed=false,rides,session=null;
  const pool=parking?PRPG.createSharedParkingPool(w,bodies):null;
  const fleet=pool?w.offlineFleetGate:null;
  function obstacles(exclude){
    const rows=[...(pool?.available()||[]),...(rides?.cars()||[])];
    const remote=rows.filter(c=>c.id!==exclude&&Number.isFinite(c.x)&&Number.isFinite(c.z)&&Object.hasOwn(window.FleetSpecs,c.model))
      .map(c=>({circle:true,x:c.x,z:c.z,radius:PRPG.vehicleRadius(window.FleetSpecs[c.model])}));
    return [...otherSolids(exclude),...remote];
  }
  const seat=PRPG.createSharedRideSeat(w,bodies,{drive:(dt,d)=>drive(dt,d,obstacles(d.car.id)),otherSolids:obstacles});
  function recover(){
    if(!seat.state()){recovery=false;return true;}
    const was=recovery;
    recovery=!seat.reset();
    if(recovery&&!was)notice("안전한 하차 위치를 찾는 중입니다.");
    return !recovery;
  }
  const V={...bodies,
    // Upstream calls this for ordinary live remote board/exit; expose the
    // actual event to the peer renderer without inventing door animation.
    transition(mesh,car,body,index,leaving=false,point=null,speed){
      onTransition({mesh,car,body,index,leaving,point,speed});invalidate();
    },
    sharedSeat(role,car,mesh,reason,body,index){
      // A server seat removal is authoritative even if local landing fails.
      // Block voluntary exits BEFORE the request; if surroundings change
      // before acknowledgement, use forced recovery.
      if(!role){
        if(seat.state()?.car.id===car?.id)recover();
        return;
      }
      if(recovery||!seat.sharedSeat(role,car,mesh,reason,body,index)){
        notice("차량 탑승을 완료할 수 없습니다.");
        rides.request("leave");
      }
    },
    state(){
      const d=seat.state();
      if(recovery||d?.role!=="driver")return null;
      const {x,z}=d.g.position;
      return {on:true,role:d.role,x,z,yaw:Math.PI-d.heading,v:d.speed,
        hp:d.car.hp??100,alt:0,thrust:0,boost:false,roof:!!d.car.roof};
    },
    sharedCorrection(car){
      const d=seat.state();
      if(recovery||d?.role!=="driver"||d.car.id!==car.id||!bodies.sharedPlace(d.g,car))return;
      d.car=car;d.heading=Math.PI-car.yaw;d.speed=car.v;d.steer=0;d.sideV=0;d.spin=0;
      w.avatar.position.copy(d.g.position);
    }
  };
  const G={scene:w.scene,get P(){const p=w.avatar.position;return {x:p.x,z:p.z,yaw:w.avatar.rotation?.y||0};},toast:notice};
  window.Vehicles=V;
  if(pool)window.CampusCars=pool;
  try{rides=window.createNetworkRides({G,send,hidden,actor,exitAvatar,invalidate});}
  catch(e){delete window.Vehicles;if(pool&&window.CampusCars===pool)delete window.CampusCars;throw e;}
  function resumeFleet(){return !fleet||fleet.resume();}
  function reset(keepFleet=false){
    session=null;rides.reset();pool?.close();
    return recover()&&(keepFleet||resumeFleet());
  }
  return {
    connect(cap,id,ch){
      if(closed)return false;
      if(!cap||!id)return reset();
      if(recovery)return false;
      if(session&&(session.id!==id||session.ch!==ch)&&!reset(true))return false;
      if(!session&&pool){
        if(fleet&&!fleet.suspend()){notice("먼저 오프라인 차량에서 하차하세요.");return false;}
        if(!pool.open()){resumeFleet();notice("공유 차량 주차장을 열 수 없습니다.");return false;}
      }
      rides.connect(cap,id,ch);session={id,ch};return true;
    },
    receive(m){if(!closed&&session&&m?.t==="car")rides.receive(m);},
    request(op,car){
      if(closed||recovery||!["drive","ride","leave"].includes(op))return false;
      if(op==="leave"){
        if(!seat.state()||!seat.landing()){notice("하차 공간이 없습니다.");return false;}
        return rides.request(op,rides.mine()?.car,undefined,true);
      }
      if(w.activeVehicle||seat.state())return false;
      if(pool){
        const live=rides.get(car?.id),origin=pool.resolve(car?.id);
        // Never send arbitrary client-supplied origin/model data.
        car=live||(op==="drive"&&origin&&!origin.lease?origin.origin:null);
        if(!car)return false;
      }
      return rides.request(op,car);
    },
    frame(now,dt){
      // If no safe destination exists after forced removal, freeze the
      // avatar and its engine mount, even after the room record is gone.
      if(recovery)return !recover();
      // A blocked offline restore is retried while the avatar walks clear,
      // even after dispose; the caller must retain this frame callback.
      if(!session&&fleet?.suspended())resumeFleet();
      if(closed)return false;
      rides.tick(now,dt);
      if(recovery)return true;
      const s=rides.mine(),d=seat.state();
      if(d&&(!s||s.car.id!==d.car.id))return !recover();
      if(!d){if(s)rides.request("leave");return false;}
      if(hidden())return true;
      return seat.frame(dt,s.car,s.index);
    },
    reset:()=>reset(),
    dispose(){closed=true;const ok=reset();if(window.Vehicles===V)delete window.Vehicles;if(pool&&window.CampusCars===pool)delete window.CampusCars;return ok;},
    enabled:()=>!closed&&!recovery&&rides.enabled(),
    mine:()=>rides.mine(),
    get:id=>rides.get(id),
    parked:()=>pool?.available()||[],
    cars:()=>rides.cars(),
    seatOf:id=>rides.seatOf(id),
    obstacles,
    recovering:()=>recovery
  };
};
