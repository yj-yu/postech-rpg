/* Standalone vehicle prototype; adapter for future shared KAIST physics. */
PRPG.initVehicles=function(w){
 const T=THREE, cars=[], key=PRPG.keys, hint=document.createElement("div");document.getElementById("status").after(hint);
 function box(group,s,x,y,z,color){const m=new T.Mesh(new T.BoxGeometry(...s),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);group.add(m);}
 const specs=[[3,12,0xb64b4a,"세단"],[-3,-45,0x59778c,"경차"],[48,3,0xc99b4b,"물류 SUV"],[-48,3,0x53634b,"훈련장 SUV"]];const spots=[];if(w.roadPoints)for(const pt of w.roadPoints){if(PRPG.canStand(pt[0],pt[1],2.65,w.solids,w.bounds)&&Math.hypot(pt[0]-w.spawn[0],pt[1]-w.spawn[1])>8&&spots.every(s=>Math.hypot(s[0]-pt[0],s[1]-pt[1])>18)){spots.push(pt);if(spots.length===4)break;}}for(const [x,z,color,name] of (w.roadPoints?spots.map((pt,i)=>[...pt,...specs[i].slice(2)]):specs)){
 const type=name==="경차"?"compact":name==="세단"?"sedan":"suv",visual=PRPG.createVehicleVisual(T,type,color),g=visual.root;
 g.position.set(x,(w.ground?.(x,z)||0)+.2,z);w.scene.add(g);cars.push({g,name,visual,speed:0,heading:0});}
 let active=null;const old=PRPG.interact;
 function nearby(){return cars.find(c=>c.g.position.distanceTo(w.avatar.position)<5);}
 PRPG.interact=()=>{if(active){const q=PRPG.exitSpot(active.g.position.x,active.g.position.z,active.heading,w.solids,w.bounds||104);if(!q){document.getElementById('message').textContent='하차 공간이 없습니다. 차량을 조금 이동하세요.';return;}active.speed=0;active.visual.update(0,0,0,false);w.avatar.position.set(q.x,(w.ground?.(q.x,q.z)||0)+1.1,q.z);w.avatar.visible=true;active=null;return;}const c=nearby();if(c){active=c;c.visual.update(0,0,0,true);w.avatar.visible=false;return;}old();};
 document.getElementById("action").onclick=()=>PRPG.interact();
 return dt=>{if(!active){const c=nearby();hint.textContent=c?"E · "+c.name+" 운전":"차량 "+cars.length+"대 · 자유 운전";return false;}
 const c=active,p=c.g.position;const throttle=Number(key.has("KeyW"))-Number(key.has("KeyS"));c.speed=Math.max(-7,Math.min(24,c.speed+throttle*12*dt));c.speed*=Math.exp(-(key.has("Space")?7:throttle?.25:1.3)*dt);
 c.heading+=(Number(key.has("KeyA"))-Number(key.has("KeyD")))*dt*1.8*Math.min(1,Math.abs(c.speed)/3)*Math.sign(c.speed);
 const next=PRPG.slideMove(p.x,p.z,Math.sin(c.heading)*c.speed*dt,-Math.cos(c.heading)*c.speed*dt,2.65,w.solids,w.bounds||103);p.x=next.x;p.z=next.z;if(w.ground)p.y=w.ground(p.x,p.z)+.2;if(next.blocked)c.speed=0;c.g.rotation.y=-c.heading;c.visual.update(c.speed,(Number(key.has("KeyA"))-Number(key.has("KeyD")))*.35,dt,true);w.avatar.position.copy(p);w.camera.position.set(p.x-Math.sin(c.heading)*13,p.y+9,p.z+Math.cos(c.heading)*13);w.camera.lookAt(p.x,p.y+1,p.z);hint.textContent=c.name+" · "+Math.round(Math.abs(c.speed)*3.6)+" km/h · E 하차";return true;};
};