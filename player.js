/* Independent keyboard and pointer ownership; retain the public PRPG.keys Set. */
(function(){
 const aliases={ArrowUp:"KeyW",ArrowDown:"KeyS",ArrowLeft:"KeyA",ArrowRight:"KeyD"},sources=new Map();
 class InputKeys extends Set {clear(){sources.clear();super.clear()}}
 const keys=PRPG.keys=new InputKeys();
 function press(source,key){if(sources.has(source))return;sources.set(source,key);keys.add(key)}
 function release(source){const key=sources.get(source);if(!key)return;sources.delete(source);if(!Array.from(sources.values()).includes(key))keys.delete(key)}
 const blocked=e=>document.querySelector("dialog[open]")||e.target?.matches?.("input,textarea,select,[contenteditable=true]")||(e.code==="Space"&&e.target?.matches?.("button,a"));
 addEventListener("keydown",e=>{if(blocked(e))return;const key=aliases[e.code]||e.code;if(aliases[e.code]||e.code==="Space")e.preventDefault();press("keyboard:"+e.code,key);if(e.code==="KeyE"&&!e.repeat)PRPG.interact?.()});
 addEventListener("keyup",e=>release("keyboard:"+e.code));
 addEventListener("blur",()=>keys.clear());addEventListener("pagehide",()=>keys.clear());
 document.addEventListener("visibilitychange",()=>{if(document.hidden)keys.clear()});
 document.addEventListener("focusin",e=>{if(document.querySelector("dialog[open]")||e.target?.matches?.("input,textarea,select,button,a,[contenteditable=true]"))keys.clear()});
 document.querySelectorAll("[data-key]").forEach(b=>{
  b.addEventListener("pointerdown",e=>{if(document.querySelector("dialog[open]")||e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);press("pointer:"+e.pointerId,b.dataset.key)});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,e=>release("pointer:"+e.pointerId));
 });
})();
PRPG.move=function(w,dt){const k=PRPG.keys,p=w.avatar.position;if(document.querySelector('dialog[open]')){k.clear();return;}let x=Number(k.has("KeyD"))-Number(k.has("KeyA")),z=Number(k.has("KeyS"))-Number(k.has("KeyW"));const n=Math.hypot(x,z)||1,v=(k.has("ShiftLeft")||k.has("ShiftRight"))?12:6;const [dx,dz]=PRPG.cameraMove(x/n,z/n,w.view?.yaw||0);const next=PRPG.slideMove(p.x,p.z,dx*v*dt,dz*v*dt,.65,w.solids,w.bounds||104);if(w.student&&Math.hypot(next.x-p.x,next.z-p.z)>.001){const target=Math.atan2(next.x-p.x,next.z-p.z),delta=target-w.student.rotation.y;w.student.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*12);}p.x=next.x;p.z=next.z;if(w.ground)p.y=w.ground(p.x,p.z)+1.1;};