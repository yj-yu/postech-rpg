/* FleetModels uses +Z forward, whereas the POSTECH driver uses -Z. */
PRPG.steeringInput=(left,right)=>Number(!!right)-Number(!!left);
// Direct steering math from Gwanak vehicles.js (bad7c252b41d4e4b9cb1c34152a1918d2faf9c8e).
// Adapt yaw sign to POSTECH's -Z heading; retain original wheelbase/speed scaling.
PRPG.smoothSteer=(steer,input,dt)=>steer+(input-steer)*Math.min(1,dt*6);
PRPG.vehicleHeading=(heading,steer,speed,dt,spec={length:4.71,kind:"car"})=>{
 const bike=spec.kind==="moto",wb=spec.length*(bike?.66:.61),angle=bike?.56:.46;
 const yr=speed*Math.tan(steer*angle/(1+Math.abs(speed)/22))/wb;
 return heading+yr*dt;
};
PRPG.fleetOrder=["avante","ray","tucson","grandeur","sorento","modely","cybertruck","bongo","sonata","cybercab","ioniq5police","sl63","pcx","roadster","shuttle"];
PRPG.fleetVisual=function(T,id){
 const spec=FleetSpecs[id],mesh=FleetModels.create(id),root=new T.Group();mesh.rotation.y=Math.PI;root.add(mesh);
 let occupied=false;return {root,mesh,spec,update(speed,steer,dt,on){if(occupied!==!!on){occupied=!!on;FleetModels.occupant(mesh,0,occupied);} }};
};
PRPG.vehicleRadius=spec=>Math.hypot(spec.length/2,spec.width/2)+.1;
