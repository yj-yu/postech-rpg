/* Orbit camera adapted from KAIST RPG player.js; keeps PRPG collision root intact. */
PRPG.cameraOffset=function(yaw,pitch,dist){const h=Math.cos(pitch)*dist;return [Math.sin(yaw)*h,Math.sin(pitch)*dist,Math.cos(yaw)*h]};
PRPG.cameraMove=function(x,z,yaw){const c=Math.cos(yaw),s=Math.sin(yaw);return [x*c+z*s,-x*s+z*c]};
PRPG.initView=function(w){
 const cv=w.renderer.domElement,cam={yaw:0,pitch:.32,dist:14,mode:0},points=new Map();let freeLook=0,lastVehicle=false,phase=0,amount=0,px=w.avatar.position.x,pz=w.avatar.position.z;w.view=cam;
 const btn=document.getElementById("view-mode"),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function cycle(){cam.mode=(cam.mode+1)%3;btn.textContent=["시점: 3인칭","시점: 근접","시점: 위에서"][cam.mode];}
 btn.addEventListener("click",cycle);
 const dist=()=>{const a=[...points.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};
 cv.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch"&&e.button!==0)return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});cv.setPointerCapture(e.pointerId)});
 cv.addEventListener("pointermove",e=>{const old=points.get(e.pointerId);if(!old)return;const before=dist();points.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=dist();freeLook=2;if(before>1&&after>1){cam.dist=clamp(cam.dist*before/after,4,90);return}if(points.size===1){cam.yaw-=(e.clientX-old.x)*.005;cam.pitch=clamp(cam.pitch+(e.clientY-old.y)*.004,.05,1.35)}});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])cv.addEventListener(type,e=>points.delete(e.pointerId));
 cv.addEventListener("wheel",e=>{e.preventDefault();cam.dist=clamp(cam.dist*Math.exp(clamp(e.deltaY,-500,500)*.001),4,90)},{passive:false});
 addEventListener("keydown",e=>{if(e.code==="KeyV"&&!e.repeat&&!document.querySelector("dialog[open]")&&!e.target.matches?.("input,textarea,select,[contenteditable=true]"))cycle()});
 addEventListener("blur",()=>points.clear());document.addEventListener("visibilitychange",()=>{if(document.hidden)points.clear()});
 return (dt,driving)=>{
 freeLook=Math.max(0,freeLook-dt);if(driving&&w.activeVehicle&&w.options?.follow!==false&&!points.size&&!freeLook){const delta=-w.activeVehicle.heading-cam.yaw;cam.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*3);}const p=w.avatar.position,travel=Math.hypot(p.x-px,p.z-pz);px=p.x;pz=p.z;
 if(w.student){amount+=((travel>.005&&!driving?1:0)-amount)*(1-Math.exp(-dt*12));phase+=travel*2.1;PRPG.humanGait(w.student,phase,PRPG.keys.has("ShiftLeft")||PRPG.keys.has("ShiftRight"),false,amount);}
 // Preserve manual orbit in both vehicle and foot modes.
 const pitch=cam.mode===2?1.15:cam.pitch,range=cam.mode===1?Math.min(cam.dist,6):cam.mode===2?Math.max(cam.dist,28):cam.dist;
 const d=driving?Math.max(9,range)+(Math.abs(w.activeVehicle?.speed||0)*.15):range,[x,y,z]=PRPG.cameraOffset(cam.yaw,pitch,d),fy=p.y+(driving?1:.45);
 const cx=p.x+x,cz=p.z+z,cy=Math.max(fy+y,(w.ground?.(cx,cz)||0)+1.2);
 w.camera.position.set(cx,cy,cz);w.camera.lookAt(p.x,fy,p.z);lastVehicle=driving;
 };
};