/* Original 2D collision adapter for synthetic mesh footprints. */
PRPG.canStand=function(x,z,r,solids,limit=104){
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>limit||Math.abs(z)>limit)return false;
 return !solids.some(b=>{const dx=Math.max(b.x0-x,0,x-b.x1),dz=Math.max(b.z0-z,0,z-b.z1);return dx*dx+dz*dz<r*r});
};
PRPG.slideMove=function(x,z,dx,dz,r,solids,limit=104){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));let blocked=false;
 for(let i=0;i<n;i++){
 const nx=Math.max(-limit,Math.min(limit,x+dx/n)),nz=Math.max(-limit,Math.min(limit,z+dz/n));
 if(PRPG.canStand(nx,z,r,solids,limit)){if(nx!==x+dx/n)blocked=true;x=nx;}else blocked=true;
 if(PRPG.canStand(x,nz,r,solids,limit)){if(nz!==z+dz/n)blocked=true;z=nz;}else blocked=true;
 }
 return {x,z,blocked};
};
PRPG.exitSpot=function(x,z,heading,solids){
 for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4]){
 const q={x:x+Math.sin(heading+a)*3.4,z:z-Math.cos(heading+a)*3.4};
 if(PRPG.canStand(q.x,q.z,.65,solids))return q;
 }return null;
};