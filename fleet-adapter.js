/* FleetModels uses +Z forward, whereas the POSTECH driver uses -Z. */
PRPG.steeringInput=(left,right)=>Number(!!right)-Number(!!left);
// Direct steering math from Gwanak vehicles.js (bad7c252b41d4e4b9cb1c34152a1918d2faf9c8e).
// Adapt yaw sign to POSTECH's -Z heading; retain original wheelbase/speed scaling.
PRPG.smoothSteer=(steer,input,dt)=>steer+(input-steer)*Math.min(1,dt*6);
PRPG.vehicleHeading=(heading,steer,speed,dt,spec={length:4.71,kind:"car"})=>{
 const bike=spec.kind==="moto",wb=spec.length*(bike?.66:.61),angle=bike?.56:.46;
 const grip=spec.id==="kickboard"?1/(1+Math.abs(speed)/7):1;
 const yr=grip*speed*Math.tan(steer*angle/(1+Math.abs(speed)/22))/wb;
 return heading+yr*dt;
};
PRPG.fleetOrder=["avante","ray","tucson","grandeur","sorento","modely","cybertruck","bongo","sonata","cybercab","ioniq5police","sl63","pcx","roadster","shuttle","kickboard"];
PRPG.fleetVisual=function(T,id,existing=null){
 // A claimed ambient vehicle already is a +Z-facing root. Keep the same
 // mesh, world pose, wheel pivots and terrain-pose history (Gwanak claim).
 const spec=FleetSpecs[id],mesh=existing||FleetModels.create(id),root=existing||new T.Group();
 if(!existing){mesh.rotation.y=Math.PI;root.add(mesh);}
 let occupied=false,last=null;
 return {root,mesh,spec,update(speed,steer,dt,on){
  const {x,z}=root.position,yaw=root.rotation.y;
  let travel=0;
  const angle=spec.kind==="moto"?.56:.46;
  // Existing POSTECH caller supplies .35-scaled input. The model faces +Z,
  // so invert the driver's -Z heading sign. Use KAIST's displacement formula
  // and reverse-aware steering when moving, not requested throttle/speed.
  let wheelSteer=on?-steer/.35*angle/(1+Math.abs(speed)/22):0;
  if(on&&occupied&&last){
   const dx=x-last.x,dz=z-last.z;
   travel=dx*Math.sin(yaw)+dz*Math.cos(yaw);
   const change=yaw-last.yaw,turn=Math.atan2(Math.sin(change),Math.cos(change));
   const contact=mesh.userData.wheelContact,wb=contact?contact.front-contact.rear:spec.length*(spec.kind==="moto"?.66:.61);
   if(Math.abs(travel)>.001)wheelSteer=Math.atan(wb*turn/travel);
  }
  last={x,z,yaw};
  FleetModels.poseWheels?.(mesh,travel,Math.max(-angle,Math.min(angle,wheelSteer)));
  if(occupied!==!!on){occupied=!!on;FleetModels.occupant(mesh,0,occupied);}
 }};

};
PRPG.vehicleRadius=spec=>Math.hypot(spec.length/2,spec.width/2)+.1;
