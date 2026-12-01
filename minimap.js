/* KAIST-style cached map base; POSTECH coordinate adapter, north up. */
PRPG.mapTransform=function(bounds,size){const [x0,z0,x1,z1]=bounds,k=size/Math.max(x1-x0,z1-z0);return {k,x:x=>(x-x0)*k+(size-(x1-x0)*k)/2,z:z=>(z-z0)*k+(size-(z1-z0)*k)/2}};
PRPG.initMinimap=function(w){
 const cv=document.getElementById("mini"),g=cv.getContext("2d"),base=document.createElement("canvas");base.width=base.height=1024;const ctx=base.getContext("2d"),D=w.D,m=PRPG.mapTransform(D.bounds,1024);
 const path=(c,p,close=false)=>{c.beginPath();p.forEach(([x,z],i)=>i?c.lineTo(m.x(x),m.z(z)):c.moveTo(m.x(x),m.z(z)));if(close)c.closePath()};
 ctx.fillStyle="#e8efe0";ctx.fillRect(0,0,1024,1024);
 for(const a of D.a||[]){if(!a.p?.length)continue;ctx.fillStyle=/water|pond|lake/.test(a.t)?"#84b5c0":/forest|wood|grass/.test(a.t)?"#b8d2a7":"#d5d8cb";path(ctx,a.p,true);ctx.fill()}
 if(D.prototype){ctx.strokeStyle="#fff";ctx.lineWidth=8*m.k;for(const p of [[[-105,0],[105,0]],[[0,-105],[0,105]]]){path(ctx,p);ctx.stroke()}}
 for(const road of D.r||[]){
  if(road.tu||!road.p?.length)continue;if(road.t==="waterway"){ctx.strokeStyle="#6eafca";ctx.lineWidth=Math.max(1.5,(road.width||1.8)*m.k);ctx.setLineDash([]);path(ctx,road.p);ctx.stroke();continue;}
  const walking=road.t==="footway"||road.t==="pedestrian";
  ctx.strokeStyle=walking?"#875626":"#465565";
  ctx.lineWidth=Math.max(walking?2:3,PRPG.roadWidth(road.t)*m.k);
  ctx.setLineDash(walking?[4,3]:[]);
  path(ctx,road.displayPath||road.p);
  ctx.stroke();
 }
 ctx.setLineDash([]);
 for(const b of D.b||[]){if(!b.p?.length)continue;ctx.fillStyle=b.in?"#9aa7b8":"#c8c6c0";path(ctx,b.p,true);ctx.fill()}
 let last=0;return t=>{if(t-last<80)return;last=t;const W=cv.width,R=D.prototype?65:240,k=W/2/R,p=w.avatar.position,px=m.x(p.x),pz=m.z(p.z),scale=k/m.k;g.clearRect(0,0,W,W);g.save();g.beginPath();g.rect(0,0,W,W);g.clip();g.fillStyle="#e8efe0";g.fillRect(0,0,W,W);g.drawImage(base,W/2-px*scale,W/2-pz*scale,1024*scale,1024*scale);const visited=PRPG.getVisited?.()||new Set();for(const car of w.vehicles||[]){const c=car.g.position,x=W/2+(c.x-p.x)*k,y=W/2+(c.z-p.z)*k;if(Math.hypot(x-W/2,y-W/2)>W/2)continue;g.fillStyle="#485669";g.fillRect(x-2,y-2,4,4)}for(const peer of w.multiplayer?.peers.values()||[]){const c=peer.g.position;g.fillStyle="#7953aa";g.beginPath();g.arc(W/2+(c.x-p.x)*k,W/2+(c.z-p.z)*k,3,0,Math.PI*2);g.fill()}for(const q of D.poi){const x=W/2+(q.c[0]-p.x)*k,y=W/2+(q.c[1]-p.z)*k;g.fillStyle=visited.has(q.id)?"#37875d":"#d29424";g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill()}
 g.save();
 g.translate(W/2,W/2);
 g.beginPath();
 if(w.activeVehicle){g.rotate(w.activeVehicle.heading);g.moveTo(0,-10);g.lineTo(6,7);g.lineTo(0,4);g.lineTo(-6,7);g.closePath();}else if(w.avatar.visible && w.student){
  // The character's forward axis is world +Z, which points down on this north-up map.
  g.rotate(Math.PI-w.student.rotation.y);
  g.moveTo(0,-10);g.lineTo(6,7);g.lineTo(0,4);g.lineTo(-6,7);g.closePath();
 }else{
  g.arc(0,0,5,0,Math.PI*2);
 }
 g.fillStyle="#a82f4a";g.strokeStyle="#fff";g.lineWidth=2;g.lineJoin="round";
 g.fill();g.stroke();g.restore();
 g.fillStyle="#283a43";g.font="bold 12px system-ui";g.textAlign="center";g.fillText("N",W/2,15);g.restore()};
};