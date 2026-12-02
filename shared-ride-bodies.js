// Gwanak vehicles.js d4ede5159c1ae6197e5128a2640ba63ccff93cef:
// sharedModel, sharedPlace, sharedPillion. POSTECH uses its existing VehPose
// ground adapter and the upstream +Z fleet model directly (no second body).
// Staged: no globals installed, no server capability or offline fleet changed.
PRPG.createSharedRideBodies=function(){
  const V=window.FleetModels, specs=window.FleetSpecs, pose=window.VehPose;
  const specOf=id=>typeof id==="string"&&Object.hasOwn(specs,id)?specs[id]:null;
  function sharedModel(car){
    if(!specOf(car?.model))return null;
    const mesh=V.create(car.model);
    mesh.userData.vid=car.model;
    return mesh;
  }
  function sharedPlace(mesh,car){
    const spec=specOf(car?.model),alt=car?.alt??0;
    if(!mesh||!spec||mesh.userData.vid!==car.model||
       ![car.x,car.z,car.yaw,alt].every(Number.isFinite))return false;
    // Network yaw already faces +Z. Do not apply the offline driver's PI-heading twice.
    pose.pose(mesh,car.x,car.z,car.yaw,{...pose.CAR,wb:spec.length*.6,tr:spec.width*.85,y0:.2,rk:spec.kind==="moto"?0:1});
    mesh.position.y+=alt;
    return true;
  }
  function sharedPillion(mesh,car){
    if(!mesh)return;
    const model=mesh.userData.vid,spec=specOf(model);
    if(!spec||car&&car.model!==model)return;
    V.occupant(mesh,0,!!car?.driver);
    const capacity=Math.max(0,Math.min(spec.seats,mesh.userData.seats?.length||0)-1);
    const count=Math.min(capacity,Array.isArray(car?.passengers)?car.passengers.length:0);
    const previous=Math.min(capacity,mesh.userData.passengerCount||0);
    for(let seat=1;seat<=Math.max(count,previous);seat++)V.occupant(mesh,seat,seat<=count);
    mesh.userData.passengerCount=count;
    if(model==="sl63")V.roof(mesh,Number(!!car?.roof));
    // Do not activate flight or other upstream-only gameplay.
  }
  function seatPoint(mesh,index){
    const spec=specOf(mesh?.userData.vid);
    if(!spec||!Number.isInteger(index)||index<0||index>=spec.seats)return null;
    const p=V.seat(mesh,index);
    if(!p)return null;
    mesh.updateWorldMatrix(true,false);
    return mesh.localToWorld(p);
  }
  return {sharedModel,sharedPlace,sharedPillion,seatPoint};
};
