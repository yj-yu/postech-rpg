const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);
for(const file of ['collision.js','fleet-specs.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
const P=ctx.PRPG,S=ctx.FleetSpecs;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`expected ${a} == ${b}`);
const car=(x,z,id,heading=0)=>({g:{position:{x,z}},heading,radius:Math.hypot(S[id].length/2,S[id].width/2)+.1,visual:{spec:S[id]}});
const a=car(0,0,'avante'),b=car(0,-10,'avante');
let c=P.vehicleContact(a,b);assert.ok(c.gap>0);near(c.nx,0);near(c.nz,-1);
b.g.position.z=-1;c=P.vehicleContact(a,b);assert.ok(c.gap<0);
b.g.position.z=-10;const swapped=P.vehicleContact(b,a);near(swapped.gap,P.vehicleContact(a,b).gap);near(swapped.nz,1);
const moving=(mass,vx,vz)=>({mass,vx,vz});
let cases=0;
for(const id of Object.keys(S))for(const other of Object.keys(S))for(const speed of [2,6,12,24])for(const sign of [-1,1]){
 const m=S[id].mass,n=S[other].mass;
 const v=moving(m,sign*speed,3),w=moving(n,0,-2);
 const q=P.vehicleImpulse(v,w,sign,0);
 near(m*q.a.vx+n*q.b.vx,m*v.vx+n*w.vx);
 near((q.b.vx-q.a.vx)*sign,speed*.37);
 near(q.a.vz,3);near(q.b.vz,-2);
 assert.ok(q.j>0);cases++;
}
const light=P.vehicleImpulse(moving(S.avante.mass,10,0),moving(S.pcx.mass,0,0),1,0);
const heavy=P.vehicleImpulse(moving(S.avante.mass,10,0),moving(S.shuttle.mass,0,0),1,0);
assert.ok(light.a.vx>heavy.a.vx&&light.b.vx>heavy.b.vx);
const fixed=P.vehicleImpulse(moving(1,10,0),{fixed:true,vx:0,vz:0},1,0);
near(fixed.a.vx,-3.7);near(fixed.b.vx,0);
assert.equal(P.vehicleImpulse(moving(1,-1,0),moving(1,0,0),1,0),null);
assert.equal(P.vehicleImpulse(moving(1,0,1),moving(1,0,0),1,0),null);
assert.equal(P.vehicleImpulse(moving(0,1,0),moving(1,0,0),1,0),null);
assert.equal(P.vehicleImpulse(moving(1,1,0),moving(NaN,0,0),1,0),null);
assert.equal(P.vehicleImpulse(moving(1,1,0),moving(1,0,0),0,0),null);
console.log('Gwanak contact and mass impulse checks passed: '+cases+' fleet pairs/speeds/directions');

// Use the same circular-driver sweep as the production loop, not a
// hypothetical overlapping 3-circle pair.
const driver=car(0,0,'avante'),park=car(0,-12,'ray');driver.speed=12;park.speed=0;
const sweep=(cars,solids=[],dx=0,dz=-12)=>P.slideMove(0,0,dx,dz,driver.radius,solids.concat(P.vehicleObstacles(cars,driver)),103);
const empty=new Map(),fleet=[driver,park];
const move=sweep(fleet),impact=P.vehicleSweepImpact(driver,fleet,[],103,0,-12,move,empty);
assert.ok(impact&&impact.other===park&&impact.vz<0);
near(impact.dvx,0);near(impact.dvz,12-impact.speed);
near(S.avante.mass*impact.dvz+S.ray.mass*impact.vz,0);
near(impact.speed,P.vehicleImpulse({mass:S.avante.mass,vx:0,vz:-12},{mass:S.ray.mass,vx:0,vz:0},0,-1).a.vz*-1);
const obstacle=[{x0:-10,x1:10,z0:-5,z1:-4}];
assert.equal(P.vehicleSweepImpact(driver,fleet,obstacle,103,0,-12,sweep(fleet,obstacle),empty),null);
assert.equal(P.vehicleSweepImpact(driver,fleet,[],103,0,-12,move,new Map([[park,{}]])),null);
const duplicate=car(0,-12,'ray');duplicate.speed=0;
assert.equal(P.vehicleSweepImpact(driver,[...fleet,duplicate],[],103,0,-12,sweep([...fleet,duplicate]),empty),null);
const skid={vx:0,vz:impact.vz};let travel=0;
for(let i=0;i<500;i++){const step=P.vehicleSkidStep(skid,.02);assert.ok(step.dz<=0);travel-=step.dz;if(step.done)break;}
assert.ok(travel>0&&Math.hypot(skid.vx,skid.vz)<.25);
const stopped=P.vehicleSkidStep({vx:0,vz:0},.02);assert.ok(stopped.done&&stopped.dz===0);
console.log('Swept local parked impact and donor skid friction passed');

// Direct donor moveSkids airborne friction: flight keeps horizontal momentum,
// while ground friction resumes immediately after landing.
const air={vx:3,vz:4},ground={...air};
const airborneStep=P.vehicleSkidStep(air,.1,true),groundStep=P.vehicleSkidStep(ground,.1,false);
near(Math.hypot(air.vx,air.vz),5-.022);
near(Math.hypot(ground.vx,ground.vz),5-.55);
near(Math.hypot(airborneStep.dx,airborneStep.dz),(5+5-.022)*.05);
assert.ok(Math.hypot(airborneStep.dx,airborneStep.dz)>Math.hypot(groundStep.dx,groundStep.dz));
P.vehicleSkidStep(air,.1,false);near(Math.hypot(air.vx,air.vz),5-.022-.55);
console.log('Airborne and ground donor friction checks passed');

 // Gwanak collide/moveSkids: symmetric off-centre kicks, donor angular damping.
near(impact.spin,0);
for(const sign of [-1,1]){
 const a=car(0,0,'avante'),b=car(sign*.7,-12,'ray');a.speed=12;b.speed=0;
 const cars=[a,b],n=P.slideMove(0,0,0,-12,a.radius,P.vehicleObstacles(cars,a),103);
 const q=P.vehicleSweepImpact(a,cars,[],103,0,-12,n,new Map());
 assert.ok(q&&sign*q.spin<0);
 const g={vx:q.vx,vz:q.vz,spin:q.spin},air={...g};
 const gs=P.vehicleSkidStep(g,.1),as=P.vehicleSkidStep(air,.1,true);
 assert.ok(sign*gs.dyaw<0&&Math.abs(as.dyaw)>Math.abs(gs.dyaw));
 near(g.spin,q.spin*Math.exp(-.3));near(air.spin,q.spin*Math.exp(-.05));
 const speed=Math.hypot(q.vx,q.vz);
 near(gs.dyaw,q.spin*(1+Math.max(0,1-.55/speed))*.05);
 near(P.vehicleSkidStep({vx:0,vz:0,spin:q.spin},.1).dyaw,0);
 near(P.vehicleSkidStep(g,0).dyaw,0);
}
console.log('Donor off-centre parked spin and angular damping passed');


// Direct donor driver recoil: signed lateral momentum and opposite yaw convention.
for(const sign of [-1,1]){
 const a=car(0,0,'avante'),b=car(sign*.7,-12,'ray');a.speed=12;b.speed=0;
 const cars=[a,b],n=P.slideMove(0,0,0,-12,a.radius,P.vehicleObstacles(cars,a),103);
 const q=P.vehicleSweepImpact(a,cars,[],103,0,-12,n,new Map());
 assert.ok(q&&sign*q.driverSpin>0);
 P.vehicleDriverRecoil(a,q.dvx,q.dvz,q.driverSpin);
 near(a.speed,q.speed);near(a.sideV,-q.dvx);near(a.spin,q.driverSpin);
 const prior=a.spin,side=a.sideV,step=P.vehicleDriverMotion(a,.02);
 near(a.heading,-prior*.02);near(a.spin,prior*Math.exp(-.08));near(a.sideV,side*Math.exp(-.07));
 near(step.dx,(Math.sin(a.heading)*a.speed-Math.cos(a.heading)*a.sideV)*.02);
 near(step.dz,(-Math.cos(a.heading)*a.speed-Math.sin(a.heading)*a.sideV)*.02);
 for(let i=0;i<300;i++)P.vehicleDriverMotion(a,.02);
 assert.ok(Math.abs(a.spin)<1e-9&&Math.abs(a.sideV)<1e-7);
}
const neutral={heading:0,speed:12};P.vehicleDriverRecoil(neutral,0,4,0);near(neutral.speed,8);near(neutral.sideV,0);near(P.vehicleDriverMotion(neutral,.02).dx,0);
console.log('Donor driver recoil, lateral velocity and yaw damping passed');
