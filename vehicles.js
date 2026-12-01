/* Standalone vehicle prototype; adapter for future shared KAIST physics. */
// Gwanak vehicles.js: wall restitution D.v*=-.23; POSTECH uses scalar speed and swept sliding.
// Keep low-speed contacts and glancing scrapes stationary instead of reversing along the road.
PRPG.vehicleBlockedSpeed=function(speed,dx,dz,movedX,movedZ){
 const lx=dx-movedX,lz=dz-movedZ,lost=Math.hypot(lx,lz),requested=Math.hypot(dx,dz);
 if(Math.abs(speed)<2||lost<1e-6||requested<1e-6||lx*dx+lz*dz<.8*lost*requested)return 0;
 speed*=-.23;return speed;
};
PRPG.initVehicles=function(w){
 const T=THREE, cars=[], key=PRPG.keys, hint=document.createElement("div");hint.id="vehicle-status";document.getElementById("status").after(hint);
 function box(group,s,x,y,z,color){const m=new T.Mesh(new T.BoxGeometry(...s),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);group.add(m);}
 const order=PRPG.fleetOrder,spots=[];
 const fallback=[[3,12],[-3,-45],[48,3],[-48,3],[3,45],[-3,72],[3,-72],[22,3],[-22,3],[72,3],[-72,3],[3,90],[-3,-90],[90,3],[-90,3]];
 const road=w.roadPoints||fallback;
 for(const id of order){const spec=FleetSpecs[id],r=PRPG.vehicleRadius(spec);
  const pt=road.find(q=>PRPG.canStand(q[0],q[1],r,w.solids,w.bounds||103)&&Math.hypot(q[0]-w.avatar.position.x,q[1]-w.avatar.position.z)>7&&spots.every(s=>Math.hypot(s[0]-q[0],s[1]-q[1])>Math.max(9,s[2]+r+1)));
  if(!pt)continue;const visual=PRPG.fleetVisual(T,id),g=visual.root;spots.push([...pt,r]);g.position.set(pt[0],(w.ground?.(...pt)||0)+.2,pt[1]);w.scene.add(g);cars.push({g,name:spec.name,visual,speed:0,heading:0,steer:0,radius:r,id});
 }
 w.vehicles=cars;for(const c of cars){c.visual.mesh.userData.wheelContact&&(c.g.userData.wheelContact=c.visual.mesh.userData.wheelContact);c.visual.mesh.rotation.y=0;VehPose.pose(c.g,c.g.position.x,c.g.position.z,Math.PI,{...VehPose.CAR,wb:c.visual.spec.length*.6,tr:c.visual.spec.width*.85,y0:.2});}
 let active=null;w.activeVehicle=null;const old=PRPG.interact;
 function nearby(){return cars.find(c=>Math.hypot(c.g.position.x-w.avatar.position.x,c.g.position.z-w.avatar.position.z)<Math.max(5,c.radius+1.3));}
 PRPG.interact=()=>{if(active){const q=PRPG.exitSpot(active.g.position.x,active.g.position.z,active.heading,w.solids.concat(PRPG.vehicleObstacles(cars)),w.bounds||104,active.radius);if(!q){document.getElementById('message').textContent='하차 공간이 없습니다. 차량을 조금 이동하세요.';return;}active.speed=0;active.steer=0;active.visual.update(0,0,0,false);w.avatar.position.set(q.x,(w.ground?.(q.x,q.z)||0)+1.1,q.z);w.avatar.visible=true;active=null;w.activeVehicle=null;return;}const c=nearby();if(c){active=c;w.activeVehicle=c;c.steer=0;c.visual.update(0,0,0,true);w.avatar.visible=false;return;}old();};
 document.getElementById("action").onclick=()=>PRPG.interact();
 return dt=>{if(!active){const c=nearby();hint.textContent=c?"E · "+c.name+" 운전":"차량 "+cars.length+"대 · 자유 운전";return false;}
 const c=active,p=c.g.position;if(document.querySelector('dialog[open]')){key.clear();c.speed=0;c.steer=0;}const throttle=Number(key.has("KeyW"))-Number(key.has("KeyS"));c.speed=Math.max(-7,Math.min(24,c.speed+throttle*12*dt*VehPose.mul(c.g)));c.speed*=Math.exp(-(key.has("Space")?7:throttle?.25:1.3)*dt);
 const steer=PRPG.steeringInput(key.has("KeyA"),key.has("KeyD"));c.steer=PRPG.smoothSteer(c.steer,steer,dt);c.heading=PRPG.vehicleHeading(c.heading,c.steer,c.speed,dt,c.visual.spec);
 const dx=Math.sin(c.heading)*c.speed*dt,dz=-Math.cos(c.heading)*c.speed*dt;const next=PRPG.slideMove(p.x,p.z,dx,dz,c.radius,w.solids.concat(PRPG.vehicleObstacles(cars,c)),w.bounds||103);if(next.blocked)c.speed=PRPG.vehicleBlockedSpeed(c.speed,dx,dz,next.x-p.x,next.z-p.z);p.x=next.x;p.z=next.z;VehPose.pose(c.g,p.x,p.z,Math.PI-c.heading,{...VehPose.CAR,wb:c.visual.spec.length*.6,tr:c.visual.spec.width*.85,y0:.2,rk:c.visual.spec.kind==="moto"?0:1});c.visual.mesh.rotation.y=0;c.visual.update(c.speed,c.steer*.35,dt,true);w.avatar.position.copy(p);hint.textContent=c.name+" · "+Math.round(Math.abs(c.speed)*3.6)+" km/h · E 하차";return true;};
};
