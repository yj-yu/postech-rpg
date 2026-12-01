/* FleetModels uses +Z forward, whereas the POSTECH driver uses -Z. */
PRPG.steeringInput=(left,right)=>Number(!!right)-Number(!!left);
PRPG.vehicleHeading=(heading,steer,speed,dt)=>heading+steer*dt*1.8*Math.min(1,Math.abs(speed)/3)*Math.sign(speed);
PRPG.fleetOrder=["avante","ray","tucson","grandeur","sorento","modely","cybertruck","bongo","sonata","cybercab","ioniq5police","sl63","pcx","roadster","shuttle"];
PRPG.fleetVisual=function(T,id){
 const spec=FleetSpecs[id],mesh=FleetModels.create(id),root=new T.Group();mesh.rotation.y=Math.PI;root.add(mesh);
 let occupied=false;return {root,mesh,spec,update(speed,steer,dt,on){if(occupied!==!!on){occupied=!!on;FleetModels.occupant(mesh,0,occupied);} }};
};
PRPG.vehicleRadius=spec=>Math.hypot(spec.length/2,spec.width/2)+.1;
