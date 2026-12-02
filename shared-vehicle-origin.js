// POSTECH adapter for Gwanak SharedVehicles' parked-coordinate identity.
// FleetSpawn.parkedModel is the identical upstream algorithm used by server/vehicles.js.
// Geometry and collision must be checked by the engine at the rounded position before spawning.
PRPG.sharedParkedOrigin=function(x,z,yaw=0){
  if(![x,z,yaw].every(Number.isFinite)||Math.abs(x)>3000||Math.abs(z)>3000||Math.abs(yaw)>100000)return null;
  // Normalize negative zero so every client generates the same immutable origin ID.
  x=Number(x.toFixed(1))||0;z=Number(z.toFixed(1))||0;
  const model=FleetSpawn.parkedModel(x,z);
  return {id:"p:"+x.toFixed(1)+":"+z.toFixed(1),source:"parked",model,kind:FleetSpecs[model].kind,x,z,yaw,hp:100};
};
