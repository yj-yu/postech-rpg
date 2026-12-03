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

// Deterministic online parking plan. Use the canonical map spawn, never the
// player's live position, and validate each rounded origin with the engine's
// existing conservative fleet radius and static collision geometry.
// Staged only: the offline fleet and network capability remain unchanged.
PRPG.sharedParkingPlan=function(w,count=15){
  if(w.D?.prototype||!Array.isArray(w.spawn)||w.spawn.length!==2||!w.spawn.every(Number.isFinite)||
    (!Array.isArray(w.parkingPoints)&&!Array.isArray(w.roadPoints))||!Array.isArray(w.solids)||!Array.isArray(w.bounds)||
    w.bounds.length!==4||!w.bounds.every(Number.isFinite)||w.bounds[2]<=w.bounds[0]||
    w.bounds[3]<=w.bounds[1]||!Number.isInteger(count)||count<1)return [];
  const [sx,sz]=w.spawn,unique=new Map(),result=[];
  // The actual POSTECH world supplies mapped parking bays, including their
  // local -Z heading. Never fall back to the travel lane if that list is empty.
  // Road-only fixtures/older staged callers retain their original contract.
  const mapped=Array.isArray(w.parkingPoints);
  for(const q of mapped?w.parkingPoints:w.roadPoints){
    if(!Array.isArray(q)||(mapped&&!Number.isFinite(q[2])))continue;
    const heading=mapped?q[2]:0;
    const yaw=Math.PI-heading;
    const origin=PRPG.sharedParkedOrigin(q[0],q[1],yaw);
    // Rounded duplicates with different headings must not depend on iteration order.
    if(origin&&(!unique.has(origin.id)||origin.yaw<unique.get(origin.id).yaw))unique.set(origin.id,origin);
  }
  const candidates=[...unique.values()].sort((a,b)=>
    Math.hypot(a.x-sx,a.z-sz)-Math.hypot(b.x-sx,b.z-sz)||a.x-b.x||a.z-b.z);
  for(const c of candidates){
    const radius=PRPG.vehicleRadius(FleetSpecs[c.model]);
    if(Math.hypot(c.x-sx,c.z-sz)<=Math.max(7,radius+1)||
      !PRPG.canStand(c.x,c.z,radius,w.solids,w.bounds)||
      !result.every(p=>Math.hypot(p.x-c.x,p.z-c.z)>Math.max(9,p.radius+radius+1)))continue;
    result.push({...c,radius});
    if(result.length>=Math.min(count,15))break;
  }
  return result;
};
