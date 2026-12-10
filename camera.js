/* Orbit camera adapted from KAIST RPG player.js; keeps PRPG collision root intact. */
PRPG.cameraOffset=function(yaw,pitch,dist){const h=Math.cos(pitch)*dist;return [Math.sin(yaw)*h,Math.sin(pitch)*dist,Math.cos(yaw)*h]};
PRPG.cameraMove=function(x,z,yaw){const c=Math.cos(yaw),s=Math.sin(yaw);return [x*c+z*s,-x*s+z*c]};
// Position/target interpolation directly from Gwanak vehicles.js camStep,
// 418e57ccef41361ed286e80d52676f80660093a0. Adapt only yaw, ground and orbit settings.
PRPG.chaseStep=function(CAM,wx,wy,wz,tx,ty,tz,dt){
 if(!CAM.init){CAM.x=wx;CAM.y=wy;CAM.z=wz;CAM.tx=tx;CAM.ty=ty;CAM.tz=tz;CAM.init=true;}
 const k=Math.min(1,dt*6);CAM.x+=(wx-CAM.x)*k;CAM.y+=(wy-CAM.y)*k;CAM.z+=(wz-CAM.z)*k;CAM.tx+=(tx-CAM.tx)*k;CAM.ty+=(ty-CAM.ty)*k;CAM.tz+=(tz-CAM.tz)*k;
 return CAM;
};
PRPG.initView=function(w){
 const cv=w.renderer.domElement,cam={yaw:0,pitch:.32,dist:14,mode:0},points=new Map();let freeLook=0,lastVehicle=null,chase={},phase=0,amount=0;w.view=cam;
 const btn=document.getElementById("view-mode"),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function cycle(){cam.mode=(cam.mode+1)%3;btn.textContent=["시점: 3인칭","시점: 근접","시점: 위에서"][cam.mode];chase={};}
 btn.addEventListener("click",cycle);
 // KAIST player.js @ 116894e5291c40e152473bc5797b8c3c58ce0f4a: resetPinch/touchmove.
 // Preserve the last accepted distance so sub-2px changes accumulate instead of jittering.
 let pinch=0;
 function resetPinch(){
  pinch=0;
  if(points.size===2){const [a,b]=[...points.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);}
 }
 // KAIST player.js @ b11c20e16dcb74a02d45002b79311b4a6e77d3c8: failed capture must not own a drag.
 // KAIST player.js @ 0ea0b9d27280a915d49524ded5a4593f130249cb:
 // separate the single non-touch drag owner from the multi-touch gesture.
 // A mouse/pen must never become the second finger of a pinch.
 // KAIST player.js @ 3a8c6bf962a0de220c6a53208bfc41fa7c559628: only an intentional mouse drag delays chase follow.
 let drag=null,dragDistance=0;
 // KAIST P.hasControlInput: drag !== null || tp.size; camera owns its pointers.
 w.hasViewControlInput=()=>drag!==null||points.size>0;
 cv.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch"){if(drag!==null)return;}
  else if(e.button!==0||drag!==null||points.size)return;
  try { cv.setPointerCapture(e.pointerId); } catch (_) { return; }
  if(e.pointerType!=="touch"){drag=e.pointerId;dragDistance=0;}
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});resetPinch();
 });
 cv.addEventListener("pointermove",e=>{const old=points.get(e.pointerId);if(!old)return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const dx=e.clientX-old.x,dy=e.clientY-old.y;
  if(drag===e.pointerId){dragDistance+=Math.hypot(dx,dy);if(dragDistance>5)freeLook=2;}
  else freeLook=2;
  if(points.size>=2){
   if(points.size!==2)return;
   const [a,b]=[...points.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);
   if(distance===0){pinch=0;return;}
   if(!pinch||Math.abs(distance-pinch)>=2){
    if(pinch)cam.dist=clamp(cam.dist*pinch/distance,4,90);
    pinch=distance;
   }
   return;
  }
  if(points.size===1){const [kx,ky]=w.camK?.()||[1,1];cam.yaw-=(e.clientX-old.x)*.005*kx;cam.pitch=clamp(cam.pitch+(e.clientY-old.y)*.004*ky,.05,1.35)}});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])cv.addEventListener(type,e=>{if(points.delete(e.pointerId)){if(drag===e.pointerId)drag=null;resetPinch();}});
 cv.addEventListener("wheel",e=>{e.preventDefault();cam.dist=clamp(cam.dist*Math.exp(clamp(e.deltaY,-500,500)*.001),4,90);chase={}},{passive:false});
 addEventListener("keydown",e=>{if(!e.isComposing&&!e.target?.isContentEditable&&e.code==="KeyV"&&!e.repeat&&!document.querySelector("dialog[open]")&&!e.target.closest?.("input,textarea,select,[contenteditable=true]"))cycle()});
 const clearViewInput=()=>{points.clear();pinch=0;drag=null;dragDistance=0;};
 // KAIST player.js @ 612f5a47a0ff87466c5917edbf533d8302a83ecd: editors take ownership of gameplay input.
 document.addEventListener("focusin", e => {
      if (e.target?.isContentEditable || e.target.closest?.("input, textarea, select, [contenteditable=true], dialog[open]")) clearViewInput();
    }, true);
 addEventListener("blur",clearViewInput);addEventListener("pagehide",clearViewInput);
 // Rotation can move the touch controls without blurring the page or ending a pointer.
 // Use physical screen orientation, not viewport resize (the mobile keyboard resizes it).
 if (typeof screen !== "undefined" && screen.orientation?.addEventListener) {
   screen.orientation.addEventListener("change", clearViewInput);
 } else {
   addEventListener("orientationchange", clearViewInput);
 }
 document.addEventListener("visibilitychange",()=>{if(document.hidden)clearViewInput()});
 PRPG.startCampusAvatar?.(w);
 return (dt,driving)=>{
 const vehicle=driving?w.activeVehicle:null;if(vehicle!==lastVehicle){chase={};lastVehicle=vehicle;}
 freeLook=Math.max(0,freeLook-dt);const following=vehicle&&w.options?.follow!==false&&!points.size&&!freeLook;
 if(following){const delta=-vehicle.heading-cam.yaw;cam.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*3.5);}const p=w.avatar.position;
 // KAIST player.js walkT and gaitAmount: only actual foot travel advances gait.
 // Consume once; vehicle movement, dismount, and network/quest relocation are not steps.
 const travel=!driving&&w.avatar.visible!==false&&Number.isFinite(w.footTravel)?w.footTravel:0;
 w.footTravel=0;
 w.tickCampusAvatar?.(dt,dt>0?travel/dt:0);
 if(w.student){const speed=dt>0?travel/dt:0;amount+=((speed>.1?1:0)-amount)*(1-Math.exp(-dt*12));phase+=travel*1.6;PRPG.humanGait(w.student,phase,!driving&&PRPG.isFootRunning(),false,amount);}
 // Preserve manual orbit in both vehicle and foot modes.
 const pitch=cam.mode===2?1.15:cam.pitch,range=cam.mode===1?Math.min(cam.dist,6):cam.mode===2?Math.max(cam.dist,28):cam.dist;
 const d=driving?Math.max(9,range)+(Math.abs(w.activeVehicle?.speed||0)*.15):range,[x,y,z]=PRPG.cameraOffset(cam.yaw,pitch,d),fy=p.y+(driving?1:.45);
 const cx=p.x+x,cz=p.z+z,cy=Math.max(fy+y,(w.ground?.(cx,cz)||0)+1.2);
 if(following&&cam.mode===0){
  // Gwanak's four-metre look-ahead; POSTECH yaw points behind the -Z vehicle nose.
  const tx=p.x-Math.sin(cam.yaw)*4,tz=p.z-Math.cos(cam.yaw)*4;
  PRPG.chaseStep(chase,cx,cy,cz,tx,fy,tz,dt);
  // The interpolated position can cross terrain higher than either endpoint.
  chase.y=Math.max(chase.y,(w.ground?.(chase.x,chase.z)||0)+1.2);
  w.camera.position.set(chase.x,chase.y,chase.z);w.camera.lookAt(chase.tx,chase.ty,chase.tz);
 }else{
  chase={};w.camera.position.set(cx,cy,cz);w.camera.lookAt(p.x,fy,p.z);
 }
 };
};
