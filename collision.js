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
/* Conservative circular envelopes match the existing vehicleRadius. */
PRPG.vehicleObstacles=function(cars,exclude=null){return cars.filter(c=>c!==exclude).map(c=>({circle:true,x:c.g.position.x,z:c.g.position.z,radius:c.radius}));};
