/* Original 2D collision adapter for synthetic mesh footprints. */
PRPG.canStand=function(x,z,r,solids,limit=104){
 const bnd=Array.isArray(limit)?limit:[-limit,-limit,limit,limit];if(!Number.isFinite(x)||!Number.isFinite(z)||x<bnd[0]+(Array.isArray(limit)?r:0)||x>bnd[2]-(Array.isArray(limit)?r:0)||z<bnd[1]+(Array.isArray(limit)?r:0)||z>bnd[3]-(Array.isArray(limit)?r:0))return false;
 return !solids.some(b=>{if(b.circle)return Math.hypot(x-b.x,z-b.z)<r+b.radius;const dx=Math.max(b.x0-x,0,x-b.x1),dz=Math.max(b.z0-z,0,z-b.z1);if(dx*dx+dz*dz>=r*r)return false;if(!b.ring)return true;let inside=false;for(let i=0,j=b.ring.length-1;i<b.ring.length;j=i++){const a=b.ring[j],c=b.ring[i],vx=c[0]-a[0],vz=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/(vx*vx+vz*vz||1)));if(Math.hypot(x-a[0]-t*vx,z-a[1]-t*vz)<r)return true;if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])inside=!inside;}return inside});
};
PRPG.slideMove=function(x,z,dx,dz,r,solids,limit=104){
 const bnd=Array.isArray(limit)?limit:[-limit,-limit,limit,limit];const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));let blocked=false;
 for(let i=0;i<n;i++){
 const nx=Math.max(bnd[0]+(Array.isArray(limit)?r:0),Math.min(bnd[2]-(Array.isArray(limit)?r:0),x+dx/n)),nz=Math.max(bnd[1]+(Array.isArray(limit)?r:0),Math.min(bnd[3]-(Array.isArray(limit)?r:0),z+dz/n));
 if(PRPG.canStand(nx,z,r,solids,limit)){if(nx!==x+dx/n)blocked=true;x=nx;}else blocked=true;
 if(PRPG.canStand(x,nz,r,solids,limit)){if(nz!==z+dz/n)blocked=true;z=nz;}else blocked=true;
 }
 return {x,z,blocked};
};
PRPG.exitSpot=function(x,z,heading,solids,limit=104,radius=2.5,pathClear=()=>true){
 const distance=Math.max(3.4,radius+.8);
 for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4]){
 const q={x:x+Math.sin(heading+a)*distance,z:z-Math.cos(heading+a)*distance};
 if(PRPG.canStand(q.x,q.z,.65,solids,limit)&&pathClear(q))return q;
 }return null;
};
PRPG.vehicleObstacles=(()=>{
// Three tyre-to-bumper circles from Gwanak vehicles.js @ 92ef8ce80d0e21971b29d8933cdd27760f0ba39c.
function circles(x,z,yaw,h,r){const fx=Math.sin(yaw),fz=Math.cos(yaw);return h>0.05?[[x+fx*h,z+fz*h,r],[x,z,r],[x-fx*h,z-fz*h,r]]:[[x,z,r]];}
// POSTECH uses -Z forward; keep legacy circular fallback for unknown/long bodies.
return function(cars,exclude=null){return cars.filter(c=>c!==exclude).flatMap(c=>{
 const {x,z}=c.g.position,s=c.visual?.spec,legacy={circle:true,x,z,radius:c.radius};
 if(!s||![s.length,s.width,c.heading,c.radius].every(Number.isFinite)||s.width<=0||s.length<s.width||c.radius<=0)return [legacy];
 const h=(s.length-s.width)*.5;
 // Cover rectangular body corners and the space between adjacent circles, not only tyre centres.
 const r=Math.max(s.width*.5+.08,Math.hypot(s.width*.5,Math.max(h*.5,s.length*.5-h))+.08);
 if(h<=.05||h+r>c.radius+.4)return [legacy];
 return circles(x,z,Math.PI-c.heading,h,r).map(([x,z,radius])=>({circle:true,x,z,radius}));
});};
})();

// Gwanak vehicles.js @ dacb8ccc46cdbd1d9c5dd931375967344ba8b05e, contact (794-802) and collide (885-901).
// Reuse POSTECH's conservative collision envelopes; no changes to existing sweep behavior.
// Normal points from the first body toward the second; negative gap means overlap.
PRPG.vehicleContact=(()=>{
function contact(A,B){
  let gap=Infinity,nx=0,nz=1;
  for(const a of A)for(const b of B){
    const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz),g=d-a[2]-b[2];
    if(g<gap){gap=g;if(d>.0001){nx=dx/d;nz=dz/d;}}
  }
  return {gap,nx,nz};
}
 return (a,b)=>contact(PRPG.vehicleObstacles([a]).map(q=>[q.x,q.z,q.radius]),PRPG.vehicleObstacles([b]).map(q=>[q.x,q.z,q.radius]));
})();
// Pure donor impulse adapter. Velocities are world m/s and masses are tonnes.
// Caller must establish a swept contact, apply both kicks and respect shared ownership.
PRPG.vehicleImpulse=function(a,b,nx,nz){
 const m=a.mass,n=b.mass;
 if(![m,a.vx,a.vz,b.vx,b.vz,nx,nz].every(Number.isFinite)||m<=0||(!b.fixed&&(!Number.isFinite(n)||n<=0)))return null;
 const length=Math.hypot(nx,nz);if(length<1e-6)return null;nx/=length;nz/=length;
 const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
 if(closing<=0)return null;
 const j=1.37*closing/(1/m+(b.fixed?0:1/n)),dv=j/m;
 const kick=b.fixed?0:j/n;
 return {closing,j,a:{vx:a.vx-nx*dv,vz:a.vz-nz*dv},b:{vx:b.vx+nx*kick,vz:b.vz+nz*kick}};
};

// Adapter for the existing conservative circular swept driver. Only a single,
// near-axial local parked or reviewed NPC-car hit is eligible; walls and ambiguous contacts
// retain the previous restitution. Do not use for server-owned vehicles.
PRPG.vehicleSweepImpact=function(c,cars,solids,bounds,dx,dz,next,skids){
 if(!next.blocked||Math.abs(c.speed)<2||Math.hypot(dx,dz)<1e-6)return null;
 const p=c.g.position,wall=PRPG.slideMove(p.x,p.z,dx,dz,c.radius,solids,bounds);
 if(wall.blocked)return null;
 const candidates=[];
 for(const other of cars){
  if(other===c)continue;
  const obs=PRPG.vehicleObstacles([other]);
  const hit=PRPG.slideMove(p.x,p.z,dx,dz,c.radius,obs,bounds);
  if(!hit.blocked)continue;
  candidates.push({other,obs,hit});
 }
 if(candidates.length!==1)return null;
 const {other,obs,hit}=candidates[0];
 // Gwanak vehicles.js @ 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10, collide:
 // retain target incoming world velocity in pushCar(o, o.vx+nx*kick, ...).
 // Only explicitly local traffic records may supply moving target velocity.
 const t=other.traffic;
 if(skids.has(other)||t?.t?.skidding||t?.t?.taken||
    (!t&&Math.abs(other.speed||0)>1e-6)||
    Math.hypot(hit.x-next.x,hit.z-next.z)>1e-6)return null;
 const ovx=t?.vx??0,ovz=t?.vz??0;
 if(![ovx,ovz].every(Number.isFinite))return null;
 let gap=Infinity,nx=0,nz=0;
 for(const o of obs){
  const x=o.x-next.x,z=o.z-next.z,d=Math.hypot(x,z),g=d-o.radius-c.radius;
  if(g<gap&&d>.0001){gap=g;nx=x/d;nz=z/d;}
 }
 const fx=Math.sin(c.heading),fz=-Math.cos(c.heading),vx=fx*c.speed+fz*(c.sideV||0),vz=fz*c.speed-fx*(c.sideV||0);
 if(gap<-.001||gap>.36||vx*nx+vz*nz<Math.abs(c.speed)*.95)return null;
 // Donor patrolContact ignores relative closing speed below 1.5 m/s.
 if(t&&(vx-ovx)*nx+(vz-ovz)*nz<1.5)return null;
 const impulse=PRPG.vehicleImpulse({mass:c.visual.spec.mass,vx,vz},
  {mass:other.visual.spec.mass,vx:ovx,vz:ovz},nx,nz);
 if(!impulse)return null;
 // Gwanak collide(): off-centre impact gives the parked body angular recoil.
 // Use the selected sweep normal and the actual local collision envelope.
 const h=obs.length>1?(other.visual.spec.length-other.visual.spec.width)*.5:0,r=obs[0].radius;
 const side=Math.max(-1,Math.min(1,((next.x-other.g.position.x)*nz-(next.z-other.g.position.z)*nx)/(h+r)));
 const kick=impulse.j/other.visual.spec.mass;
 return {other,speed:impulse.a.vx*fx+impulse.a.vz*fz,vx:impulse.b.vx,vz:impulse.b.vz,otherDvx:impulse.b.vx-ovx,otherDvz:impulse.b.vz-ovz,dvx:impulse.a.vx-vx,dvz:impulse.a.vz-vz,spin:side*kick*.18,driverSpin:-side*(impulse.j/c.visual.spec.mass)*.12};
};
// Gwanak vehicles.js @ dacb8ccc46cdbd1d9c5dd931375967344ba8b05e, moveSkids:
// retain the donor's airborne/ground friction and trapezoidal travel. POSTECH
// uses its own substepped collision sweep; traffic rejoin is not yet ported.
PRPG.vehicleSkidStep=function(q,dt,airborne=false){
 const speed=Math.hypot(q.vx,q.vz);
 if(!(dt>0)||!Number.isFinite(dt))return {dx:0,dz:0,dyaw:0,done:false};
 if(speed<.25)return {dx:0,dz:0,dyaw:0,done:true};
 const slow=Math.max(0,1-(airborne?.22:5.5)*dt/(speed||1)),travel=(1+slow)*dt*.5;
 const spin=Number.isFinite(q.spin)?q.spin:0;
 const dx=q.vx*travel,dz=q.vz*travel,dyaw=spin*travel;
 q.vx*=slow;q.vz*=slow;q.spin=spin*Math.exp(-(airborne?.5:3)*dt);
 return {dx,dz,dyaw,done:slow===0};
};


// Gwanak vehicles.js @ dacb8ccc46cdbd1d9c5dd931375967344ba8b05e: recoil (198–202), drive (979–981).
// POSTECH heading = PI - donor yaw; keep spin in donor yaw coordinates.
PRPG.vehicleDriverRecoil=function(c,vx,vz,spin=0){
 const fx=Math.sin(c.heading),fz=-Math.cos(c.heading);
 c.speed+=vx*fx+vz*fz;
 c.sideV=(c.sideV||0)+vx*fz-vz*fx;c.spin=Math.max(-2.5,Math.min(2.5,(c.spin||0)+spin));
};
PRPG.vehicleDriverMotion=function(c,dt){
 c.heading-=(c.spin||0)*dt;c.spin=(c.spin||0)*Math.exp(-4*dt);
 c.sideV=(c.sideV||0)*Math.exp(-3.5*dt);
 const fx=Math.sin(c.heading),fz=-Math.cos(c.heading);
 return {dx:(fx*c.speed+fz*c.sideV)*dt,dz:(fz*c.speed-fx*c.sideV)*dt};
};
