/* CC0 campus furniture, original speculative placement. Not a survey of real objects. */
PRPG.propPlan={
 pond:["bench_wood","bench_park","trash_bin","planter","bush","flower_stand"],
 library:["bench_park","bike_rack","bicycle_b","plant_pot"],
 student:["bench_wood","trash_bin","bike_rack","banner_frame"],
 festival:["stall","canopy","banner_frame","parasol"],
 cabin:["cafe_table","chair_wood","parasol","plant_pot"],
 jigok:["cafe_table","chair_wood","trash_bin","planter"],
 admin:["bench_park","planter","bush"],
 dorm:["bike_rack","bicycle_b","trash_bin"],
 rc:["bench_wood","planter","bicycle_b"],
 fountain:["bench_park","bush","planter"]
};
PRPG.propDistance=function(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)};
PRPG.initSharedProps=async function(w){
 const T=THREE,loader=new T.GLTFLoader(),ground=w.ground||(()=>.25),bounds=w.bounds||104,cache=new Map(),placed=[],D=w.D;
 const manifest=await fetch("models/cc0/library.json").then(r=>{if(!r.ok)throw Error("prop manifest "+r.status);return r.json()});
 function model(id){if(!cache.has(id)){const row=manifest.items[id];if(!row||row.license!=="CC0-1.0")throw Error("unknown asset "+id);cache.set(id,loader.loadAsync("models/cc0/"+row.file).then(v=>v.scene))}return cache.get(id)}
 const roads=D.prototype?[{t:"service",p:[[-105,0],[105,0]]},{t:"service",p:[[0,-105],[0,105]]}]:D.r;
 function inWater(x,z,r){for(const a of D.a||[]){if(!/water|pond|lake/.test(a.t)||!a.p?.length)continue;let inside=false;for(let i=0,j=a.p.length-1;i<a.p.length;j=i++){const A=a.p[j],B=a.p[i];if(PRPG.propDistance(x,z,A,B)<r)return true;if((A[1]>z)!==(B[1]>z)&&x<(B[0]-A[0])*(z-A[1])/(B[1]-A[1])+A[0])inside=!inside}if(inside)return true}return false}
 function clear(x,z,r){return PRPG.canStand(x,z,r,w.solids,bounds)&&!inWater(x,z,r)&&!placed.some(p=>Math.hypot(x-p.x,z-p.z)<r+p.r+.8)&&!roads.some(road=>{if(road.tu||road.t==="waterway")return false;const p=road.displayPath||road.p||[];return p.some((b,i)=>i&&PRPG.propDistance(x,z,p[i-1],b)<PRPG.roadWidth(road.t)/2+r+.8)})}
 const jobs=[];for(const q of D.poi){const plan=PRPG.propPlan[q.id];if(!plan)continue;for(let j=0;j<plan.length;j++){const id=plan[j],size=manifest.items[id]?.size;if(!size)continue;const r=Math.max(.5,Math.hypot(size[0],size[2])/2);let point=null;for(let i=0;i<24;i++){const a=(i+j*3)*Math.PI/12,d=7+(i%4)*3,x=q.c[0]+Math.cos(a)*d,z=q.c[1]+Math.sin(a)*d;if(clear(x,z,r)){point={x,z,r,a};break}}if(!point)continue;placed.push(point);jobs.push({id,...point})}}
 const group=new T.Group();group.name="shared-cc0-furniture";w.scene.add(group);
 const results=await Promise.allSettled(jobs.map(async j=>{const src=await model(j.id),obj=src.clone(true);obj.position.set(j.x,ground(j.x,j.z)+.05,j.z);obj.rotation.y=j.a;obj.userData.assetId=j.id;group.add(obj)}));
 w.sharedProps={planned:jobs.length,loaded:results.filter(x=>x.status==="fulfilled").length,failed:results.filter(x=>x.status==="rejected").length};return w.sharedProps;
};