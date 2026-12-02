// Staged socket/seat bridge for the unmodified Gwanak net-rides.js.
// Explicit construction only: do not load/advertise until engine and
// deterministic parking ownership are connected and two-browser CI passes.
PRPG.createSharedRideBridge=function(w,{send,drive,hidden=()=>document.hidden,actor=()=>null,exitAvatar=()=>null,invalidate=()=>{},otherSolids=()=>[],notice=()=>{}}){
  if(window.Vehicles||typeof drive!=="function"||typeof send!=="function")throw Error("Shared ride bridge requires exclusive vehicle authority and a driver step");
  const bodies=PRPG.createSharedRideBodies();
  const seat=PRPG.createSharedRideSeat(w,bodies,{drive,otherSolids});
  let recovery=false,closed=false,rides,session=null;
  function recover(){
    if(!seat.state()){recovery=false;return true;}
    const was=recovery;
    recovery=!seat.reset();
    if(recovery&&!was)notice("안전한 하차 위치를 찾는 중입니다.");
    return !recovery;
  }
  const V={...bodies,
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
  try{rides=window.createNetworkRides({G,send,hidden,actor,exitAvatar,invalidate});}
  catch(e){delete window.Vehicles;throw e;}
  function reset(){
    session=null;rides.reset();return recover();
  }
  return {
    connect(cap,id,ch){
      if(closed)return false;
      if(!cap||!id)return reset();
      if(recovery)return false;
      if(session&&(session.id!==id||session.ch!==ch)&&!reset())return false;
      rides.connect(cap,id,ch);session={id,ch};return true;
    },
    receive(m){if(!closed&&m?.t==="car")rides.receive(m);},
    request(op,car){
      if(closed||recovery||!["drive","ride","leave"].includes(op))return false;
      if(op==="leave"){
        if(!seat.state()||!seat.landing()){notice("하차 공간이 없습니다.");return false;}
        return rides.request(op,rides.mine()?.car,undefined,true);
      }
      if(w.activeVehicle||seat.state())return false;
      return rides.request(op,car);
    },
    frame(now,dt){
      // If no safe destination exists after forced removal, freeze the
      // avatar and its engine mount, even after the room record is gone.
      if(recovery)return !recover();
      if(closed)return false;
      rides.tick(now,dt);
      if(recovery)return true;
      const s=rides.mine(),d=seat.state();
      if(d&&(!s||s.car.id!==d.car.id))return !recover();
      if(!d){if(s)rides.request("leave");return false;}
      if(hidden())return true;
      return seat.frame(dt,s.car,s.index);
    },
    reset,
    dispose(){closed=true;const ok=reset();if(window.Vehicles===V)delete window.Vehicles;return ok;},
    enabled:()=>!closed&&!recovery&&rides.enabled(),
    mine:()=>rides.mine(),
    get:id=>rides.get(id),
    recovering:()=>recovery
  };
};
