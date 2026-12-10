/* Independent keyboard and pointer ownership; retain the public PRPG.keys Set. */
(function(){
 const aliases={ArrowUp:"KeyW",ArrowDown:"KeyS",ArrowLeft:"KeyA",ArrowRight:"KeyD"},sources=new Map();
 // KAIST player.js @ 39c6ee514e4fb74944348f688f30322d05aa93e4:
 // retain input changes between rendered frames, including a complete tap.
 let footInput={x:0,z:0,run:false},lastEnd=null,lastWorld=null;
 let stick={x:0,z:0,run:false};
 let lastForwardPress=-Infinity, sprintSource=null;
 const changes=[];
 const now=()=>typeof performance!=="undefined"?performance.now():0;
 // KAIST player.js @ d10faf00520b0b36c0784711f4db166976d1afce uses
 // recordInput(e.timeStamp) so a queued tap survives a busy render frame.
 // The browser event and rAF clocks share the performance time origin.
 const eventTime=e=>{const t=now(),v=e.timeStamp;return Number.isFinite(v)&&v>=0&&v<=t?v:t;};
 class InputKeys extends Set {
  add(key,time=now()){super.add(key);recordInput(time);return this}
  delete(key,time=now()){const removed=super.delete(key);if(removed)recordInput(time);return removed}
  clear(){stick={x:0,z:0,run:false};lastForwardPress=-Infinity;sprintSource=null;sources.clear();super.clear();resetFootInput()}
 }
 const keys=PRPG.keys=new InputKeys();
 PRPG.setWalkStick=function(x,z,run=false){
  if(!Number.isFinite(x)||!Number.isFinite(z))return;
  const scale=Math.max(1,Math.hypot(x,z));
  stick={x:x/scale,z:z/scale,run:Boolean(run)};
  recordInput(now());
 };
 function readInput(){return {x:stick.x+Number(keys.has("KeyD"))-Number(keys.has("KeyA")),z:stick.z+Number(keys.has("KeyS"))-Number(keys.has("KeyW")),run:stick.run||Math.hypot(stick.x,stick.z)>.95||sprintSource!==null||keys.has("ShiftLeft")||keys.has("ShiftRight")}}
 // KAIST player.js frame input.run; use the same keyboard/stick sprint state for the visual gait.
 PRPG.isFootRunning=()=>readInput().run;
 // KAIST player.js @ bdfe6091c6621893576044bbc857cb2f9a41eb7e, P.hasControlInput:
 // retained movement input counts even when collision prevents displacement.
 PRPG.hasFootControlInput=()=>!!(keys.has("KeyW")||keys.has("KeyA")||keys.has("KeyS")||keys.has("KeyD")||Math.hypot(stick.x,stick.z)>.05);
 function resetFootInput(){changes.length=0;footInput=readInput();lastEnd=null}
 function recordInput(time){
  const w=PRPG.world||lastWorld;
  if(w&&(w.activeVehicle||w.uiPaused||w.avatar?.visible===false)){resetFootInput();return}
  const input=readInput(),last=changes[changes.length-1]||footInput;
  if(last.x!==input.x||last.z!==input.z||last.run!==input.run)changes.push({...input,time:Math.max(time,last.time??0)});
  // Bound the history even when rendering is suspended.
  if(changes.length>256)footInput=changes.shift();
 }
 function press(source,key,time){if(sources.has(source))return;sources.set(source,key);keys.add(key,time)}
 function release(source,time){const key=sources.get(source);if(!key)return;sources.delete(source);if(!Array.from(sources.values()).includes(key))keys.delete(key,time)}
 // KAIST player.js @ 74630179d9de57838794efb2ab995a8c8f07400e:
 // focused descendants of controls must receive their native input.
 const within=(target,selector)=>target?.closest?.(selector)||target?.matches?.(selector);
 // Gwanak vehicles.js @ 4ded23f934f9ba06c2778984c9d2fed5edef5b7a: IME composition and native editable ownership.
 // KAIST player.js @ 2a252d04f550cd95065e24769717e97dfcbb78e2: Enter/E act; native control activation takes precedence.
 const blocked=e=>(e.code==="Enter"&&e.defaultPrevented)||e.isComposing||e.target?.isContentEditable||document.querySelector("dialog[open]")||within(e.target,"input,textarea,select,[contenteditable=true]")||((e.code==="Space"||e.code==="Enter")&&within(e.target,"button,a,[role=button],[role=link]"));
 addEventListener("keydown",e=>{if(blocked(e))return;const key=aliases[e.code]||e.code;if(aliases[e.code]||e.code==="Space")e.preventDefault();const source="keyboard:"+e.code,time=eventTime(e);
  // A held key must not restart movement after focus or visibility cleared input.
  if (e.repeat) return;
  if(key==="KeyW"&&!e.repeat&&!keys.has(key)){
   const w=PRPG.world||lastWorld;
   if(w?.activeVehicle||w?.uiPaused||w?.avatar?.visible===false)lastForwardPress=-Infinity;
   else {if(time-lastForwardPress<=280)sprintSource=source;lastForwardPress=time;}
  }
  press(source,key,time);if((e.code==="KeyE"||e.code==="Enter")&&!e.repeat)PRPG.interact?.()});
 addEventListener("keyup",e=>{
  const source="keyboard:"+e.code,time=eventTime(e);
  if(source===sprintSource){sprintSource=null;recordInput(time);}
  release(source,time);
 });
 const clearFootControls=()=>keys.clear();
 addEventListener("blur",clearFootControls);addEventListener("pagehide",clearFootControls);
 // Rotation can move the touch controls without blurring the page or ending a pointer.
 // Use physical screen orientation, not viewport resize (the mobile keyboard resizes it).
 if (typeof screen !== "undefined" && screen.orientation?.addEventListener) {
   screen.orientation.addEventListener("change", clearFootControls);
 } else {
   addEventListener("orientationchange", clearFootControls);
 }
 document.addEventListener("visibilitychange",()=>{if(document.hidden)keys.clear()});
 // KAIST player.js @ 2ef734a754b9225e2662439ef185457e578794b2: capture focus before a widget can stop propagation.
 document.addEventListener("focusin",e=>{if(e.target?.isContentEditable||document.querySelector("dialog[open]")||within(e.target,"input,textarea,select,button,a,[contenteditable=true]"))keys.clear()},true);
 document.querySelectorAll("[data-key]").forEach(b=>{
  b.addEventListener("pointerdown",e=>{
   if(document.querySelector("dialog[open]")||e.button!==0)return;
   // KAIST player.js stick/brake: do not claim an inactive pointer.
   try { b.setPointerCapture(e.pointerId); } catch (_) { return; }
   e.preventDefault();press("pointer:"+e.pointerId,b.dataset.key,eventTime(e));
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,e=>release("pointer:"+e.pointerId,eventTime(e)));
 });
 // Source: KAIST player.js walk/walkFrame; use swept
 // circle collision, root height and camera conventions. As in KAIST's
 // footBlocked rule, walking must also respect parked vehicle footprints.
 function walk(w,input,seconds,solids){
  const length=Math.hypot(input.x,input.z);
  if(length<=.05||seconds<=0)return;
  const [dx,dz]=PRPG.cameraMove(input.x/Math.max(1,length),input.z/Math.max(1,length),w.view?.yaw||0);
  const p=w.avatar.position,speed=input.run?14:8;
  const next=PRPG.slideMove(p.x,p.z,dx*speed*seconds,dz*speed*seconds,.65,solids,w.bounds||104);
  if(w.student&&Math.hypot(next.x-p.x,next.z-p.z)>.001){
   const angle=Math.atan2(next.x-p.x,next.z-p.z)-w.student.rotation.y;
   w.student.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,seconds*12);
  }
  // KAIST player.js @ a974f6b3d688bdd268038699746e421b0b1f99de: integrate actual collision-resolved walking distance, not root relocation.
  w.footTravel+=Math.hypot(next.x-p.x,next.z-p.z);
  p.x=next.x;p.z=next.z;
 }
 function walkFrame(w,dt,end,wallDt,solids){
  if(wallDt<=0)return;
  const secondsPerMs=dt/(wallDt*1000);
  let from=end-wallDt*1000,used=0;
  for(const change of changes){
   if(change.time>end)break;
   const until=Math.max(from,change.time);
   walk(w,footInput,(until-from)*secondsPerMs,solids);
   from=until;footInput=change;used++;
  }
  if(used)changes.splice(0,used);
  walk(w,footInput,(end-from)*secondsPerMs,solids);
 }
 PRPG.move=function(w,dt,end=now()){
  w.footTravel=0;
  if(document.querySelector('dialog[open]')||w.uiPaused||w.activeVehicle||w.avatar.visible===false){keys.clear();return}
  if(!Number.isFinite(dt)||dt<=0)return;
  if(lastWorld&&lastWorld!==w)resetFootInput();
  lastWorld=w;
  // After a long pause do not replay input accumulated while not walking.
  const gap=lastEnd===null?dt:(end-lastEnd)/1000;
  if(gap>.25||gap<0)resetFootInput();
  const wallDt=gap>0&&gap<=.25?gap:dt;
  lastEnd=end;
  const p=w.avatar.position,vehicles=(w.vehicles||[]).concat(w.trafficVehicles||[]),solids=vehicles.length?w.solids.concat(PRPG.vehicleObstacles(vehicles)):w.solids;
  walkFrame(w,dt,end,wallDt,solids);
  const ground=w.walkingGround||w.ground;
  if(ground)p.y=ground(p.x,p.z)+1.1;
 };
})();
