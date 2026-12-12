/* First-party Gwanak route/rejoin core, pinned at 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10.
 * assets.js:314–316; vehicles.js:889–903. Same-owner port requested for POSTECH.
 * No upstream models, photos, Seoul coordinates, endpoints or save data included.
 * Local fictional traffic; shared network vehicle authority remains separate. */
(function(P){
"use strict";
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function polyline(pts){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  let j=0;return {len:cum[cum.length-1],at(s){s=Math.max(0,Math.min(cum[cum.length-1],s));if(j>0&&cum[j]>=s)j=0;while(j<cum.length-2&&cum[j+1]<s)j++;const a=pts[j],b=pts[j+1]||a,L=(cum[j+1]-cum[j])||1,t=(s-cum[j])/L;
    const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;return {x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,dx,dz};}};}
function mergePoint(q,curve){
  const t=q.t;if(!curve)return null;
  // The impact may push traffic several car lengths past its previous position.
  // Resume ahead of the closest point on its original lane, without reversing.
  function lane(s){
    const p=curve.at(s),fx=p.dx*t.dir,fz=p.dz*t.dir;
    return {x:p.x-fz*t.lane,z:p.z+fx*t.lane,yaw:Math.atan2(fx,fz)};
  }
  let best=t.s,dist=Infinity;
  const travel=Math.hypot(q.x-q.startX,q.z-q.startZ)+10;
  for(let s=Math.max(0,t.s-travel);s<=Math.min(curve.len,t.s+travel);s+=1.5){
    const p=lane(s),d=Math.hypot(p.x-q.x,p.z-q.z);if(d<dist){dist=d;best=s;}
  }
  t.s=clamp(best+t.dir*6,0,curve.len);return lane(t.s);
}

// POSTECH OSM adapter: each motor-road polyline stays independent. Do not join
// disconnected ways or infer access permission from a road classification.
P.trafficRoute=function(points){
 if(!Array.isArray(points)||points.length<2)return null;
 const clean=[];
 for(const p of points){
  if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return null;
  const last=clean[clean.length-1];
  if(!last||p[0]!==last[0]||p[1]!==last[1])clean.push([p[0],p[1]]);
 }
 if(clean.length<2)return null;
 const curve=polyline(clean);
 return Number.isFinite(curve.len)&&curve.len>0?curve:null;
};
P.trafficRoutes=function(roads,isMotorRoad){
 if(!Array.isArray(roads)||typeof isMotorRoad!=="function")return [];
 return roads.filter(r=>r&&!r.tu&&isMotorRoad(r.t)).map(r=>P.trafficRoute(r.displayPath||r.p)).filter(Boolean);
};
// OSM metadata boundary for the Gwanak traffic port. Fail closed rather than
// inferring public access, direction or measured width. Never exceed the
// rendered road width; retain raw OSM point order for one-way roads.
P.trafficRoadReview=function(D){
 const entries=[],rejections={};
 const reject=reason=>{rejections[reason]=(rejections[reason]||0)+1;};
 if(D?.prototype!==false||!Array.isArray(D.r)||typeof P.roadWidth!=="function")return {entries,rejections};
 for(const road of D.r){
  const t=road?.traffic_tags;
  if(!road||!P.isMotorRoad?.(road.t)){reject("not-motor-road");continue;}
  if(road.tu||road.displayPath){reject("modified-path-or-tunnel");continue;}
  if(!t||t.ambiguous!==false){reject("missing-or-ambiguous-tags");continue;}
  if(t.junction||t.service||t.area&&t.area!=="no"||t.bridge&&t.bridge!=="no"||t.tunnel&&t.tunnel!=="no"){reject("special-road");continue;}
  const access=[t.access,t.vehicle,t.motor_vehicle,t.motorcar].filter(v=>v!==undefined);
  if(!access.length){reject("missing-access");continue;}
  if(access.some(v=>!["yes","designated","permissive"].includes(v))){reject("restricted-access");continue;}
  const m=typeof t.width==="string"&&t.width.trim().match(/^(\d+(?:\.\d+)?)\s*m?$/);
  if(!m){reject(t.width===undefined?"missing-width":"invalid-width");continue;}
  const measured=Number(m[1]),rendered=P.roadWidth(road.t);
  if(!Number.isFinite(measured)||measured<=0||measured>30||!Number.isFinite(rendered)||rendered<=0){reject("invalid-width");continue;}
  const width=Math.min(measured,rendered);
  const dirs=t.oneway==="yes"?[1]:t.oneway==="-1"?[-1]:t.oneway==="no"?[1,-1]:[];
  if(!dirs.length){reject(t.oneway===undefined?"missing-direction":"invalid-direction");continue;}
  if(dirs.length===1&&t.lanes!=="1"||t.lanes!==undefined&&t.lanes!==String(dirs.length)){reject("lane-mismatch");continue;}
  if(!P.trafficRoute(road.p)){reject("invalid-polyline");continue;}
  for(const dir of dirs)entries.push({road,dir,width,...(dirs.length===1?{lane:0}:{})});
 }
 return {entries,rejections};
};
P.trafficRoadEntries=function(D){return P.trafficRoadReview(D).entries;};
// Through-road simulation policy for the fictional game, not public access or measured
// road geometry. Compare the existing strict policy against the rendered
// primary/secondary/tertiary road ribbons. Explicit tags always win;
// unknown access, width and direction are labelled assumptions. No mutation
// of OSM records. Strict road review remains available independently.
P.trafficSimulationReview=function(D){
 const strict=P.trafficRoadReview(D),entries=[],rejections={},assumptions={},byType=Object.create(null);
 const count=(o,k)=>{o[k]=(o[k]||0)+1;};
 if(D?.prototype!==false||!Array.isArray(D.r))return {entries,rejections,assumptions,byType};
 const strictRoads=new Set(strict.entries.map(e=>e.road));
 for(const road of D.r){
  const type=typeof road?.t==="string"&&road.t?road.t:"(missing)";
  const bucket=byType[type]??(byType[type]={roads:0,strictRoads:0,simulatedRoads:0,directions:0,rejections:{},assumptions:{}});
  bucket.roads++;
  const reject=k=>{count(rejections,k);count(bucket.rejections,k);};
  if(strictRoads.has(road)){
   const accepted=strict.entries.filter(e=>e.road===road);
   entries.push(...accepted);bucket.strictRoads++;bucket.directions+=accepted.length;continue;
  }
  if(!road||!/^(primary|secondary|tertiary)$/.test(road.t)){
   reject("outside-through-road-scope");continue;
  }
  const t=road.traffic_tags;
  if(!t||t.ambiguous!==false){reject("missing-or-ambiguous-tags");continue;}
  const tags={...t},inferred=[];
  const access=[t.access,t.vehicle,t.motor_vehicle,t.motorcar].filter(v=>v!==undefined);
  if(!access.length){tags.access="yes";inferred.push("simulated-access");}
  if(t.width===undefined){tags.width=String(P.roadWidth(road.t));inferred.push("rendered-width");}
  if(t.oneway===undefined){tags.oneway="no";inferred.push("simulated-two-way");}
  // Gwanak drives one modeled lane per direction with a fixed offset.
  // On simplified POSTECH through-road ribbons model a subset of numbered
  // multi-lane roads; retain raw tags and strict road review independently.
  // Odd two-way counts and missing one-way counts remain unresolved.
  const n=/^[2-8]$/.test(t.lanes||"")?Number(t.lanes):0;
  const subset=n>1&&((tags.oneway==="no"&&n>=4&&n%2===0)||
    t.oneway==="yes"||t.oneway==="-1");
  if(subset){tags.lanes=tags.oneway==="no"?"2":"1";inferred.push("simulated-lane-subset");}
  const candidate={...road,traffic_tags:tags};
  const review=P.trafficRoadReview({prototype:false,r:[candidate]});
  if(!review.entries.length){
   reject(Object.keys(review.rejections)[0]||"invalid-road");continue;
  }
  bucket.simulatedRoads++;bucket.directions+=review.entries.length;
  for(const k of inferred){count(assumptions,k);count(bucket.assumptions,k);}
  for(const e of review.entries){
   const entry={...e,road,assumptions:inferred.slice()};
   // A multi-lane one-way ribbon uses the donor offset, not its center.
   // The same width, bounds and collision gates still apply.
   if(subset&&tags.oneway!=="no")delete entry.lane;
   entries.push(entry);
  }
 }
 return {entries,rejections,assumptions,byType};
};


// POSTECH map adapter only: OSM ways can extend beyond the playable rectangle.
// Clip each segment independently, retaining ordered, disconnected fragments.
// Never connect across an outside excursion or alter the original OSM records.
P.trafficPlayableEntries=function(entries,bounds,models,specs){
 if(!Array.isArray(entries)||!Array.isArray(bounds)||bounds.length!==4||
    !bounds.every(Number.isFinite)||!Array.isArray(models)||!specs)return [];
 const out=[],cache=new Map();
 for(const e of entries){
  if(!e?.road||!P.trafficRoute(e.road.p)||!Number.isFinite(e.width)||e.width<=0)continue;
  let margin=0;
  for(const id of models){
   const s=specs[id],lane=e.lane===0?0:id==="pcx"?3.4:2.2;
   if(!s||![s.length,s.width].every(Number.isFinite)||s.length<=0||s.width<=0||lane+s.width/2+.2>e.width/2)continue;
   margin=Math.max(margin,lane+Math.hypot(s.length/2,s.width/2)+.1);
  }
  if(!margin)continue;
  margin+=.01; // numerical guard for the same circular envelope used by canStand
  const box=[bounds[0]+margin,bounds[1]+margin,bounds[2]-margin,bounds[3]-margin];
  if(box[0]>=box[2]||box[1]>=box[3])continue;
  let byMargin=cache.get(e.road);
  if(!byMargin){byMargin=new Map();cache.set(e.road,byMargin);}
  let roads=byMargin.get(margin);
  if(!roads){
   const pts=e.road.p,inside=p=>p[0]>=box[0]&&p[0]<=box[2]&&p[1]>=box[1]&&p[1]<=box[3];
   if(pts.every(inside))roads=[e.road];
   else {
    const pieces=[];let piece=null;
    // Continuation accepts >=1m; only the spawn planner requires >=30m.
    const finish=()=>{if(piece&&P.trafficRoute(piece)?.len>=1)pieces.push(piece);piece=null;};
    for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1];
     if(!dx&&!dz){if(!inside(a))finish();continue;}
     let lo=0,hi=1;
     for(const [p,d,min,max] of [[a[0],dx,box[0],box[2]],[a[1],dz,box[1],box[3]]]){
      if(!d){if(p<min||p>max){lo=1;hi=0;}continue;}
      const u=(min-p)/d,v=(max-p)/d;
      lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
     }
     if(hi<=lo){finish();continue;}
     const at=t=>t===0?[a[0],a[1]]:t===1?[b[0],b[1]]:[clamp(a[0]+dx*t,box[0],box[2]),clamp(a[1]+dz*t,box[1],box[3])];
     if(lo>0||!piece){finish();piece=[at(lo)];}
     piece.push(at(hi));
     if(hi<1)finish();
    }
    finish();roads=pieces.map(p=>({...e.road,p}));
   }
   byMargin.set(margin,roads);
  }
  for(const road of roads)out.push(road===e.road?e:{...e,road,sourceRoad:e.road});
 }
 return out;
};

// Preserve Gwanak yaw convention (+Z). Caller adapts to PI - yaw for a
// POSTECH vehicle heading. Only the traffic record's arc length is changed.
P.trafficMergePoint=function(q,curve){
 const t=q?.t;
 if(!t||!curve||typeof curve.at!=="function"||!Number.isFinite(curve.len)||curve.len<=0||
 ![q.x,q.z,q.startX,q.startZ,t.s,t.lane].every(Number.isFinite)||
 t.s<0||t.s>curve.len||t.lane<0||!(t.dir===1||t.dir===-1))return null;
 return mergePoint(q,curve);
};

// Gwanak vehicles.js @ 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10,
// moveSkids: 4 m/s return and 2.4 rad/s yaw limit, with POSTECH's existing
// circle collision sweep. Stage the arc length until the body actually arrives.
// A blocked return stays detached: caller may retry after obstacles move.
P.trafficRejoinStep=function(q,curve,dt,radius,solids,bounds){
 if(!q||!q.t||!Number.isFinite(q.yaw)||!Number.isFinite(dt)||dt<=0||
    !Number.isFinite(radius)||radius<=0||!Array.isArray(solids)||
    !Number.isFinite(q.x)||!Number.isFinite(q.z)||!curve)return {state:"invalid"};
 dt=Math.min(dt,.1);
 if(!q.rejoin){
  delete q.cruiseTarget;
  const copy={...q,t:{...q.t}},p=P.trafficMergePoint(copy,curve);
  if(!p)return {state:"invalid"};
  q.rejoin={...p,s:copy.t.s};
 }
 const p=q.rejoin;
 if(![p.x,p.z,p.yaw,p.s].every(Number.isFinite)||p.s<0||p.s>curve.len)return {state:"invalid"};
 const d=Math.hypot(p.x-q.x,p.z-q.z),k=Math.min(1,4*dt/Math.max(.001,d));
 const dx=(p.x-q.x)*k,dz=(p.z-q.z)*k;
 const angle=(d>1?Math.atan2(dx,dz):p.yaw)-q.yaw;
 const yaw=q.yaw+clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-2.4*dt,2.4*dt);
 // Reuse collision.js's .25m substeps; reject lateral slide on a rejoin,
 // which could otherwise push a vehicle off its validated path.
 const next=P.slideMove(q.x,q.z,dx,dz,radius,solids,bounds);
 if(!P.canStand(next.x,next.z,radius,solids,bounds)||
    Math.hypot(next.x-q.x-dx,next.z-q.z-dz)>1e-7)return {state:"blocked"};
 q.x=next.x;q.z=next.z;q.yaw=yaw;
 const remaining=Math.hypot(p.x-q.x,p.z-q.z);
 const turn=Math.atan2(Math.sin(p.yaw-q.yaw),Math.cos(p.yaw-q.yaw));
 if(remaining<1e-7&&Math.abs(turn)<1e-7){
  q.t.s=p.s;q.t.yaw=q.yaw;q.t.skidding=false;delete q.rejoin;
  return {state:"joined"};
 }
 return {state:"returning"};
};

// Gwanak assets.js @ 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10, ambient (493–497).
// Direct lane position, 70% pedestrian-near speed, terrain speed multiplier
// and yaw smoothing. POSTECH adapters: per-road curve, swept collision,
// bounded movement at a sharp bend, and no automatic opposite-lane teleport.
// Stop at endpoints unless the OSM continuation adapter accepts a connected lane.
// q coordinates/yaw use Gwanak +Z convention; distance is for wheel animation.
P.trafficCruiseStep=function(q,curve,dt,radius,solids,bounds,options={}){
 const t=q?.t, result=(state,distance=0)=>({state,distance});
 const slope=options?.slope??1;
 if(!t||!curve||typeof curve.at!=="function"||!Number.isFinite(curve.len)||curve.len<=0||
    ![q.x,q.z,q.yaw,t.s,t.lane,t.v,dt,radius,slope].every(Number.isFinite)||
    t.s<0||t.s>curve.len||t.lane<0||t.v<0||t.v>20||!(t.dir===1||t.dir===-1)||
    dt<0||radius<=0||slope<0||slope>2||!Array.isArray(solids))return result("invalid");
 if(t.taken||t.skidding||q.rejoin){delete q.cruiseTarget;return result("detached");}
 if(!dt||options?.running===false||!t.v||!slope)return result("paused");
 dt=Math.min(dt,.1);
 const stop=options?.stopS??(t.dir===1?curve.len:0),cap=options?.speedLimit??Infinity;
 if(!Number.isFinite(stop)||stop<0||stop>curve.len||(stop-t.s)*t.dir<0||!(cap>=0))return result("invalid");
 const travel=Math.min(t.v*(options?.nearPlayer?.70:1)*slope,cap)*dt;
 if(!travel)return result("paused");
 if(!q.cruiseTarget){
  const s=clamp(t.s+t.dir*travel,Math.min(t.s,stop),Math.max(t.s,stop));
  if(s===t.s)return result("endpoint");
  const p=curve.at(s),fx=p.dx*t.dir,fz=p.dz*t.dir;
  q.cruiseTarget={s,dir:t.dir,x:p.x-fz*t.lane,z:p.z+fx*t.lane,yaw:Math.atan2(fx,fz)};
 }
 const p=q.cruiseTarget;
 if(p.dir!==t.dir||![p.s,p.x,p.z,p.yaw].every(Number.isFinite)||
    p.s<0||p.s>curve.len||(p.s-t.s)*t.dir<0||(stop-p.s)*t.dir<0){delete q.cruiseTarget;return result("invalid");}
 const distance=Math.hypot(p.x-q.x,p.z-q.z),k=Math.min(1,travel/Math.max(.000001,distance));
 const dx=(p.x-q.x)*k,dz=(p.z-q.z)*k;
 if(!P.canStand(q.x,q.z,radius,solids,bounds))return result("blocked");
 const next=P.slideMove(q.x,q.z,dx,dz,radius,solids,bounds);
 if(!P.canStand(next.x,next.z,radius,solids,bounds)||
    Math.hypot(next.x-q.x-dx,next.z-q.z-dz)>1e-7)return result("blocked");
 const moved=Math.hypot(next.x-q.x,next.z-q.z);
 q.x=next.x;q.z=next.z;
 const d=Math.atan2(Math.sin(p.yaw-q.yaw),Math.cos(p.yaw-q.yaw));
 q.yaw+=d*Math.min(1,dt*6);t.yaw=q.yaw;
 if(Math.hypot(p.x-q.x,p.z-q.z)<1e-7){
  t.s=p.s;delete q.cruiseTarget;
  if(t.s===(t.dir===1?curve.len:0))return result("endpoint",moved);
 }
 return result("driving",moved);
};


// Diagnostic for the POSTECH split-way adapter: classify the remaining
// donor cruise target using the same conservative circle and swept collision.
// Never mutates the route, relaxes collision or runs in ordinary frames.
// Groups are caller-labelled obstacle snapshots, not network identities.
P.trafficCruiseBlockers=function(q,radius,groups,bounds){
 const target=q?.cruiseTarget;
 if(!target||![q.x,q.z,target.x,target.z,radius].every(Number.isFinite)||radius<=0||
    !Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
    !Array.isArray(groups)||!groups.every(g=>typeof g?.key==="string"&&Array.isArray(g.solids)))return null;
 const clear=solids=>{
  if(!P.canStand(q.x,q.z,radius,solids,bounds)||!P.canStand(target.x,target.z,radius,solids,bounds))return false;
  const m=P.slideMove(q.x,q.z,target.x-q.x,target.z-q.z,radius,solids,bounds);
  return Math.hypot(m.x-target.x,m.z-target.z)<=1e-7;
 };
 if(!clear([]))return {bounds:true,blockers:[],combined:true};
 const blockers=groups.filter(g=>!clear(g.solids)).map(g=>g.key);
 return {bounds:false,blockers,combined:!clear(groups.flatMap(g=>g.solids))};
};

// Gwanak ambient() advances arc length along a continuous donor route.
// POSTECH OSM ways split that route at shared endpoints. Only continue
// across an exactly connected, aligned, width-compatible lane. No invented
// junctions or U-turns; normal cruise sweeps any remaining lane gap.
P.trafficContinue=function(q,entries,spec,radius,solids,bounds,audit=null){
 const note=(reason)=>{if(audit)audit[reason]=(audit[reason]||0)+1;};
 const t=q?.t,curve=q?.curve;
 if(!q?.road||!curve||!t||t.taken||t.skidding||q.rejoin||q.cruiseTarget||
    !(t.dir===1||t.dir===-1)||t.s!==(t.dir===1?curve.len:0)||
    !Array.isArray(entries)||!Array.isArray(solids)||
    ![q.x,q.z,t.lane,spec?.width,radius].every(Number.isFinite)||
    t.lane<0||spec.width<=0||radius<=0){note("invalid-start");return false;}
 if(!P.canStand(q.x,q.z,radius,solids,bounds)){note("blocked-start");return false;}
 const end=curve.at(t.s),fx=end.dx*t.dir,fz=end.dz*t.dir;
 let best=null;
 for(const e of entries){
  if(!e?.road||e.road===q.road||e.road.tu||e.road.displayPath||
     !(e.dir===1||e.dir===-1)||!Number.isFinite(e.width)||!P.isMotorRoad?.(e.road.t)){note("ineligible-entry");continue;}
  const next=P.trafficRoute(e.road.p),lane=e.lane===0?0:(q.id==="pcx"?3.4:2.2);
  if(!next||next.len<1){note("short-or-invalid-route");continue;}
  if(lane+spec.width/2+.2>e.width/2){note("narrow-lane");continue;}
  const s=e.dir===1?0:next.len,p=next.at(s),nx=p.dx*e.dir,nz=p.dz*e.dir;
  if(Math.hypot(p.x-end.x,p.z-end.z)>1e-6){note("disconnected-endpoint");continue;}
  if(fx*nx+fz*nz<.98){note("heading-mismatch");continue;}
  const at=d=>{const a=next.at(s+d*e.dir);return {x:a.x-a.dz*e.dir*lane,z:a.z+a.dx*e.dir*lane};};
  let last={x:q.x,z:q.z},safe=true,transition=null;
  // Gwanak advances continuously; POSTECH splits routes at OSM nodes.
  // Blend a center/offset lane change over six straight metres using the
  // existing bounded cruise target. Both offsets must fit the new ribbon.
  const seam=at(0),gap=Math.hypot(q.x-seam.x,q.z-seam.z);
  // A shallow shared-endpoint bend can rotate the donor lateral offset
  // by >25cm even when both ways use the same lane. Reuse the swept
  // six-metre transition without relaxing the .98 heading gate or
  // permitting a simultaneous lane change and bend.
  const laneChange=lane!==t.lane;
  if(laneChange||gap>.25){
   if(next.len<6||(laneChange&&fx*nx+fz*nz<.999999)||(!laneChange&&gap>.7)||
      Math.max(lane,t.lane)+spec.width/2+.2>e.width/2||
      Math.hypot(q.x-(end.x-fz*t.lane),q.z-(end.z+fx*t.lane))>.01){note("lane-transition-geometry");continue;}
   const a=next.at(s+6*e.dir),target=at(6);
   if(Math.hypot(a.x-p.x-6*nx,a.z-p.z-6*nz)>1e-7){note("lane-transition-geometry");continue;}
   const b=P.slideMove(q.x,q.z,target.x-q.x,target.z-q.z,radius,solids,bounds);
   if(!P.canStand(target.x,target.z,radius,solids,bounds)||Math.hypot(b.x-target.x,b.z-target.z)>1e-7){note("blocked-transition");continue;}
   transition={s:s+6*e.dir,dir:e.dir,...target,yaw:Math.atan2(nx,nz)};
  }
  // Sweep short split ways through their exact fractional endpoint.
  const lookahead=Math.min(6,next.len),steps=Math.ceil(lookahead);
  for(let i=0;!transition&&i<=steps;i++){
   const d=Math.min(i,lookahead),a=at(d),dx=a.x-last.x,dz=a.z-last.z;
   if(Math.hypot(dx,dz)>(d===0?.25:1.1)){note("lane-gap-or-bend");safe=false;break;}
   const b=P.slideMove(last.x,last.z,dx,dz,radius,solids,bounds);
   if(!P.canStand(a.x,a.z,radius,solids,bounds)||Math.hypot(b.x-a.x,b.z-a.z)>1e-7){note("blocked-continuation");safe=false;break;}
   last=a;
  }
  if(!safe)continue;
  note(transition?"safe-transition":"safe-continuation");
  // Prefer the most aligned safe continuation, then the longer way.
  const alignment=fx*nx+fz*nz;
  if(!best||alignment>best.alignment+1e-9||
     Math.abs(alignment-best.alignment)<=1e-9&&next.len>best.next.len)
   best={e,next,s,lane,alignment,transition};
 }
 if(!best)return false;
 q.road=best.e.road;q.curve=best.next;t.s=best.s;t.dir=best.e.dir;t.lane=best.lane;
 // Route-local decisions must not leak across OSM seams (including short connectors).
 delete q.turnCheckedRoad;delete q.exitRetry;
 if(best.transition)q.cruiseTarget=best.transition;
 return true;
};

// POSTECH OSM seam adapter for the Gwanak continuous route and steering.
// Plan only: no live route swap, reversal, or map change. Require a shared
// endpoint and straight approaches over the fillet, using donor steering.
P.trafficTurnPlan=function(q,entry,fromWidth,spec,radius,solids,bounds){
 const t=q?.t,curve=q?.curve,road=entry?.road,dir=entry?.dir;
 if(!q?.road||!curve||!t||!road||road===q.road||road.tu||road.displayPath||
    q.road.tu||q.road.displayPath||!P.isMotorRoad?.(road.t)||!P.isMotorRoad?.(q.road.t)||
    typeof P.vehicleHeading!=="function"||!(dir===1||dir===-1)||!(t.dir===1||t.dir===-1)||
    t.s!==(t.dir===1?curve.len:0)||!Array.isArray(solids)||!Array.isArray(bounds)||bounds.length!==4||
    ![t.lane,fromWidth,entry.width,spec?.width,spec?.length,radius,...bounds].every(Number.isFinite)||
    t.lane<0||Math.min(fromWidth,entry.width,spec.width,spec.length,radius)<=0)return null;
 const next=P.trafficRoute(road.p),lane=entry.lane===0?0:q.id==="pcx"?3.4:2.2;
 if(!next||lane!==t.lane||lane+spec.width/2+.2>Math.min(fromWidth,entry.width)/2)return null;
 const end=curve.at(t.s),s=dir===1?0:next.len,p=next.at(s);
 if(Math.hypot(p.x-end.x,p.z-end.z)>1e-6)return null;
 const fx=end.dx*t.dir,fz=end.dz*t.dir,nx=p.dx*dir,nz=p.dz*dir;
 const cross=fx*nz-fz*nx,dot=clamp(fx*nx+fz*nz,-1,1),angle=Math.acos(dot);
 // Straight/shallow connections remain with trafficContinue; no U-turns.
 if(angle<=Math.acos(.98)||angle>Math.PI*.6||Math.abs(cross)<1e-7)return null;
 const ax=end.x-fz*lane,az=end.z+fx*lane,bx=p.x-nz*lane,bz=p.z+nx*lane;
 const along=((bx-ax)*nz-(bz-az)*nx)/cross;
 const ix=ax+fx*along,iz=az+fz*along;
 const exitAlong=(ix-bx)*nx+(iz-bz)*nz;
 const yawRate=Math.abs(P.vehicleHeading(0,1,4,1,spec));
 if(!(yawRate>0&&Number.isFinite(yawRate)))return null;
 const minRadius=4/yawRate,sign=Math.sign(cross),laneMargin=spec.width/2+.2;
 // Centerline containment in the two road ribbons with lateral margin.
 // Collision separately uses the existing full circular body envelope.
 const segmentDistance=(x,z,a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z,k=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(x-a.x-k*dx,z-a.z-k*dz);
 };
 for(const R of [minRadius,minRadius*1.15,minRadius*1.3]){
  const d=R*Math.tan(angle/2),approach=d-along,exit=d+exitAlong;
  if(approach<=0||exit<=0||approach>Math.min(25,curve.len)||exit>Math.min(25,next.len))continue;
  const startS=t.s-t.dir*approach,endS=s+dir*exit;
  const a=curve.at(startS),b=next.at(endS);
  // Arc length equals chord length only on a straight approach.
  if(Math.hypot(a.x-end.x+fx*approach,a.z-end.z+fz*approach)>1e-6||
     Math.hypot(b.x-p.x-nx*exit,b.z-p.z-nz*exit)>1e-6)continue;
  const x0=ix-fx*d,z0=iz-fz*d,x1=ix+nx*d,z1=iz+nz*d;
  const cx=x0-sign*fz*R,cz=z0+sign*fx*R,theta=Math.atan2(z0-cz,x0-cx);
  const count=Math.ceil(R*angle/.2),points=[];
  let safe=true;
  for(let i=0;i<=count;i++){
   const v=theta+sign*angle*i/count;
   const x=i===0?x0:i===count?x1:cx+R*Math.cos(v),z=i===0?z0:i===count?z1:cz+R*Math.sin(v);
   if(!P.canStand(x,z,radius,solids,bounds)||
      (segmentDistance(x,z,a,end)+laneMargin>fromWidth/2&&
       segmentDistance(x,z,p,b)+laneMargin>entry.width/2)){safe=false;break;}
   if(i){
    const last=points[i-1],move=P.slideMove(last[0],last[1],x-last[0],z-last[1],radius,solids,bounds);
    if(Math.hypot(move.x-x,move.z-z)>1e-7){safe=false;break;}
   }
   points.push([x,z]);
  }
  if(!safe)continue;
  return {startS,endS,dir,lane,radius:R,points,curve:P.trafficRoute(points),speed:4};
 }
 return null;
};

// Review a statically clear fillet against current local vehicle envelopes.
// Reuse the Gwanak three-circle obstacle adapter; report caller-list indexes,
// not network IDs. Diagnostic only: no reservation or route swap.
P.trafficTurnBlockers=function(plan,cars,exclude,radius,bounds){
 if(!Array.isArray(plan?.points)||plan.points.length<2||
    !plan.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||
    !Array.isArray(cars)||!Number.isFinite(radius)||radius<=0||
    !Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
    typeof P.vehicleObstacles!=="function")return null;
 // Invalid map bounds are not vehicle contacts, even with an empty fleet.
 if(!plan.points.every(([x,z])=>P.canStand(x,z,radius,[],bounds)))return null;
 const blockers=[];
 for(let index=0;index<cars.length;index++){
  const c=cars[index];
  if(c===exclude)continue;
  if(!c?.g?.position||![c.g.position.x,c.g.position.z,c.radius].every(Number.isFinite)||c.radius<=0)return null;
  const solids=P.vehicleObstacles([c]);
  for(let i=0;i<plan.points.length;i++){
   const [x,z]=plan.points[i];
   const occupied=!P.canStand(x,z,radius,solids,bounds);
   let swept=false;
   if(i){
    const [px,pz]=plan.points[i-1];
    const move=P.slideMove(px,pz,x-px,z-pz,radius,solids,bounds);
    swept=Math.hypot(move.x-x,move.z-z)>1e-7;
   }
   if(occupied||swept){blockers.push({index,sample:i,kind:occupied?"occupied":"sweep"});break;}
  }
 }
 return blockers;
};

// POSTECH split-way adapter using the existing Gwanak steering-limited
// fillet. Prefer static straight continuations; no U-turns.
P.trafficSelectTurn=function(q,entries,spec,radius,staticSolids,bounds){
 const t=q.t,curve=q.curve;
 if(q.road.displayPath||q.cruiseTarget||q.turn||t.taken||t.skidding||q.rejoin)return null;
 const endS=t.dir===1?curve.len:0,remaining=(endS-t.s)*t.dir;
 if(remaining>25||remaining<=0)return null;
 const end=curve.at(endS),fx=end.dx*t.dir,fz=end.dz*t.dir;
 const probe={...q,x:end.x-fz*t.lane,z:end.z+fx*t.lane,yaw:Math.atan2(fx,fz),t:{...t,s:endS}};
 if(P.trafficContinue({...probe,t:{...probe.t}},entries,spec,radius,staticSolids,bounds))return null;
 const from=entries.filter(e=>e.road===q.road&&e.dir===t.dir);
 if(from.length!==1)return null;
 let best=null;
 for(const entry of entries){
  const plan=P.trafficTurnPlan(probe,entry,from[0].width,spec,radius,staticSolids,bounds);
  if(!plan||(plan.startS-t.s)*t.dir<0)continue;
  if(!best||plan.curve.len<best.plan.curve.len)best={entry,plan,progress:0,next:P.trafficRoute(entry.road.p)};
 }
 return best;
};

// Brake toward the tangent, yield before entering an occupied arc and
// sweep the circumscribed body in bounded substeps. Swap roads only on exit.
P.trafficTurnStep=function(q,dt,radius,solids,bounds,options={}){
 const turn=q.turn,t=q.t,plan=turn?.plan;
 const result=(state,distance=0)=>({state,distance});
 if(!plan||!(dt>0)||!Number.isFinite(dt)||t.taken||t.skidding||q.rejoin)return result("invalid");
 dt=Math.min(dt,.1);
 const remaining=(plan.startS-t.s)*t.dir;
 if(remaining>1e-7)return P.trafficCruiseStep(q,q.curve,dt,radius,solids,bounds,{...options,stopS:plan.startS,
  speedLimit:Math.sqrt(plan.speed*plan.speed+6*remaining)});
 if(remaining< -1e-7||q.cruiseTarget)return result("invalid");
 const at=plan.curve.at(turn.progress);
 if(Math.hypot(q.x-at.x,q.z-at.z)>1e-6)return result("blocked");
 const clear=(a,b)=>{
  if(!P.canStand(a.x,a.z,radius,solids,bounds)||!P.canStand(b.x,b.z,radius,solids,bounds))return false;
  const m=P.slideMove(a.x,a.z,b.x-a.x,b.z-a.z,radius,solids,bounds);
  return Math.hypot(m.x-b.x,m.z-b.z)<=1e-7;
 };
 if(turn.progress===0){
  let a=at;
  for(const [x,z] of plan.points){const b={x,z};if(!clear(a,b))return result("yielding");a=b;}
 }
 const slope=options.slope??1;
 if(!Number.isFinite(slope)||slope<0||slope>2)return result("invalid");
 const travel=plan.speed*Math.min(1,slope)*(options.nearPlayer?.70:1)*dt;
 if(!travel||options.running===false)return result("paused");
 const nextS=Math.min(plan.curve.len,turn.progress+travel),count=Math.ceil((nextS-turn.progress)/.2);
 let a=at,distance=0;
 for(let i=1;i<=count;i++){
  const b=plan.curve.at(turn.progress+(nextS-turn.progress)*i/count);
  if(!clear(a,b))return result("blocked");
  distance+=Math.hypot(b.x-a.x,b.z-a.z);a=b;
 }
 const from=q.curve.at(plan.startS),to=turn.next.at(plan.endS);
 const y0=Math.atan2(from.dx*t.dir,from.dz*t.dir),y1=Math.atan2(to.dx*plan.dir,to.dz*plan.dir);
 const delta=Math.atan2(Math.sin(y1-y0),Math.cos(y1-y0)),target=y0+delta*nextS/plan.curve.len;
 q.x=a.x;q.z=a.z;q.yaw+=Math.atan2(Math.sin(target-q.yaw),Math.cos(target-q.yaw));t.yaw=q.yaw;
 turn.progress=nextS;
 if(nextS===plan.curve.len){
  q.road=turn.entry.road;q.curve=turn.next;t.s=plan.endS;t.dir=plan.dir;t.lane=plan.lane;
  delete q.turn;delete q.turnCheckedRoad;delete q.exitRetry;return result("turned",distance);
 }
 return result("turning",distance);
};

// Diagnostic only: Gwanak ambient() changes dir at the endpoint before
// calculating its lane offset. Record the destination and potential lateral
// jump. A clear straight sweep is NOT a validated turning manoeuvre.
P.trafficEndpointReview=function(q,entries,spec,radius,solids,bounds){
 const t=q?.t,curve=q?.curve;
 if(!q?.road||!t||!curve||!Array.isArray(entries)||!Array.isArray(solids)||
    !Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
    ![q.x,q.z,t.s,t.lane,spec?.width,radius].every(Number.isFinite)||
    !(t.dir===1||t.dir===-1)||t.s!==(t.dir===1?curve.len:0)||
    t.lane<0||spec.width<=0||radius<=0)return null;
 const end=curve.at(t.s),fx=end.dx*t.dir,fz=end.dz*t.dir;
 const clearance=(x,z)=>Math.min(x-bounds[0],bounds[2]-x,z-bounds[1],bounds[3]-z)-radius;
 const matching=entries.filter(e=>e?.road===q.road&&e.dir===t.dir);
 const candidates=[];
 for(const e of entries){
  if(!e?.road||e.road.tu||e.road.displayPath||!P.isMotorRoad?.(e.road.t)||
     !(e.dir===1||e.dir===-1)||!Number.isFinite(e.width)||e.width<=0||
     (e.road===q.road&&e.dir===t.dir))continue;
  const next=P.trafficRoute(e.road.p);
  if(!next||next.len<1)continue;
  const p=next.at(e.dir===1?0:next.len);
  if(Math.hypot(p.x-end.x,p.z-end.z)>1e-6)continue;
  const nx=p.dx*e.dir,nz=p.dz*e.dir,lane=e.lane===0?0:q.id==="pcx"?3.4:2.2;
  const x=p.x-nz*lane,z=p.z+nx*lane;
  const widthFits=lane+spec.width/2+.2<=e.width/2;
  const targetClear=P.canStand(x,z,radius,solids,bounds);
  const sweep=P.slideMove(q.x,q.z,x-q.x,z-q.z,radius,solids,bounds);
  const turn=matching.length===1?P.trafficTurnPlan(q,e,matching[0].width,spec,radius,solids,bounds):null;
  candidates.push({road:e.sourceRoad?.osm??e.road.osm??null,dir:e.dir,
   turnPlan:turn?{startS:turn.startS,endS:turn.endS,radius:turn.radius,length:turn.curve.len,samples:turn.points.length,speed:turn.speed}:null,
   sameRoad:e.road===q.road,clipped:!!e.sourceRoad,
   assumptions:(e.assumptions||[]).slice(),oneway:(e.sourceRoad||e.road).traffic_tags?.oneway??null,
   headingDegrees:Math.acos(clamp(fx*nx+fz*nz,-1,1))*180/Math.PI,
   laneGap:Math.hypot(x-q.x,z-q.z),widthFits,targetClear,
   straightSweepClear:targetClear&&P.canStand(q.x,q.z,radius,solids,bounds)&&
    Math.hypot(sweep.x-x,sweep.z-z)<=1e-7,
   targetBoundsClearance:clearance(x,z)});
 }
 return {clipped:matching.some(e=>!!e.sourceRoad),
  oneway:(matching[0]?.sourceRoad||q.road).traffic_tags?.oneway??null,
  bodyBoundsClearance:clearance(q.x,q.z),candidates};
};

// Gwanak assets.js @ 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10:
// reuse the model catalogue, alternating directions, speeds and lane offsets.
// POSTECH requires reviewed {road,dir,width} entries, not just a road class.
// Optional test-only audit; no extra collision checks or changes to seed ordering.
P.trafficSpawnPlan=function(entries,models,specs,solids,bounds,player,limit=6,audit=null,accept=null){
 if(!Array.isArray(entries)||!Array.isArray(models)||!specs||!Array.isArray(solids)||
 !player||![player.x,player.z].every(Number.isFinite)||!Number.isInteger(limit)||limit<1||
    (accept!==null&&typeof accept!=="function"))return [];
 const report=audit&&typeof audit==="object"?audit:null;
 if(report){report.routes=[];report.placed=0;}
 // Diagnostic grouping only: callers supply the number of map solids before
 // parked envelopes. The growing occupied tail contains already seeded NPCs.
 const split=report?.staticSolidCount;
 const classify=Number.isInteger(split)&&split>=0&&split<=solids.length;
 const groups=classify?[
  ["map-polygon",solids.slice(0,split).filter(b=>b.ring)],
  ["map-other",solids.slice(0,split).filter(b=>!b.ring)],
  ["parked",solids.slice(split)]
 ]:null;
 const routes=entries.flatMap((e,index)=>{
  const valid=e?.road&&!e.road.tu&&(e.dir===1||e.dir===-1)&&Number.isFinite(e.width)&&e.width>0&&P.isMotorRoad?.(e.road.t);
  const curve=valid?P.trafficRoute(e.road.displayPath||e.road.p):null;
  const reason=!valid?"invalid-entry":!curve?"invalid-polyline":curve.len<30?"short-route":null;
  const stats=report?{index,type:e?.road?.t??null,dir:e?.dir??null,width:e?.width??null,length:curve?.len??null,reason,
   models:0,widthRejected:0,candidates:0,playerRejected:0,spawnBlocked:0,bendRejected:0,sweepBlocked:0,placed:0}:null;
  if(stats){if(classify)stats.spawnBlockReasons={};report.routes.push(stats);}
  return !reason?[{...e,curve,stats}]:[];
 });
 const out=[],occupied=solids.slice(),roadUse=new Map();
 for(let i=0;i<models.length&&out.length<Math.min(limit,6);i++){
  const id=models[i],spec=specs[id];
  if(!spec||![spec.length,spec.width].every(Number.isFinite)||spec.length<=0||spec.width<=0)continue;
  const radius=Math.hypot(spec.length/2,spec.width/2)+.1;
  const v=id==="pcx"?7:9+(i%4),donorLane=id==="pcx"?3.4:2.2,desired=i%2?1:-1;
  // The donor advances along a continuous route. Prefer two collision-checked
  // POSTECH seams over a single seam leading immediately to a dead end.
  // Bound this to two probes per candidate/model; use fresh endpoint records,
  // not live vehicles. This checks seams, not the intervening way traversal.
  const connected=new Map();
  for(const entry of routes){
   let {road,curve,dir,width}=entry,lane=entry.lane===0?0:donorLane,hops=0;
   if(lane+spec.width/2+.2>width/2)continue;
   for(let i=0;i<2;i++){
    const s=dir===1?curve.len:0,p=curve.at(s),fx=p.dx*dir,fz=p.dz*dir;
    const q={id,road,curve,x:p.x-fz*lane,z:p.z+fx*lane,yaw:Math.atan2(fx,fz),t:{s,dir,lane,v}};
    if(!P.trafficContinue(q,entries,spec,radius,solids,bounds))break;
    hops++;road=q.road;curve=q.curve;dir=q.t.dir;lane=q.t.lane;
   }
   connected.set(entry,hops);
  }
  const byPriority=(a,b)=>(connected.get(b)||0)-(connected.get(a)||0)||
   Number(b.dir===desired)-Number(a.dir===desired)||
   (roadUse.get(a.road)||0)-(roadUse.get(b.road)||0);
  const ordered=routes.slice().sort(byPriority);
  let found=false;
  for(const {road,curve,dir,width,lane:laneOverride,stats} of ordered){
   if(stats)stats.models++;
   // Reviewed single-lane roads use their center; two-way roads retain donor offsets.
   const lane=laneOverride===0?0:donorLane;
   if(lane+spec.width/2+.2>width/2){if(stats)stats.widthRejected++;continue;}
   const pad=Math.max(12,radius+6);
   // Gwanak ambient seeds traffic at distributed arc lengths (route.len*i/models.length).
   // Use directed midpoint bins on POSTECH's split ways, retaining the entire
   // original collision-checked grid as fallback. Avoid seeding all cars at
   // the same end, especially cars that would immediately reach an endpoint.
   const slots=Math.min(models.length,limit,6),fraction=(i%slots+.5)/slots;
   const preferred=pad+(curve.len-2*pad)*(dir===1?fraction:1-fraction);
   const candidates=[];
   for(let s=pad;s<=curve.len-pad;s+=Math.max(8,radius*2+2))candidates.push(s);
   candidates.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
   for(const s of candidates){
    if(stats)stats.candidates++;
    const laneAt=s=>{const p=curve.at(s),fx=p.dx*dir,fz=p.dz*dir;return {x:p.x-fz*lane,z:p.z+fx*lane,yaw:Math.atan2(fx,fz)};};
    const p=laneAt(s);
    if(Math.hypot(p.x-player.x,p.z-player.z)<12+radius){if(stats)stats.playerRejected++;continue;}
    // Recycling may require an off-camera destination. Skip ineligible slots
    // before collision checks rather than discarding the first safe seed.
    if(accept&&!accept(p.x,p.z,radius))continue;
    let safe=P.canStand(p.x,p.z,radius,occupied,bounds),last=p;
    if(!safe){
     if(stats){
      stats.spawnBlocked++;
      if(classify){
       const reasons=[];
       if(!P.canStand(p.x,p.z,radius,[],bounds))reasons.push("bounds");
       else {
        for(const [name,group] of groups)if(!P.canStand(p.x,p.z,radius,group,bounds))reasons.push(name);
        if(!P.canStand(p.x,p.z,radius,occupied.slice(solids.length),bounds))reasons.push("seeded");
       }
       const key=reasons.join("+")||"unclassified";
       stats.spawnBlockReasons[key]=(stats.spawnBlockReasons[key]||0)+1;
      }
     }
     continue;
    }
    for(let j=1;safe&&j<=6;j++){
     const next=laneAt(s+j*dir),dx=next.x-last.x,dz=next.z-last.z;
     if(Math.hypot(dx,dz)>1.1){safe=false;if(stats)stats.bendRejected++;break;}
     const q=P.slideMove(last.x,last.z,dx,dz,radius,occupied,bounds);
     safe=P.canStand(next.x,next.z,radius,occupied,bounds)&&Math.hypot(q.x-next.x,q.z-next.z)<1e-7;
     if(!safe&&stats)stats.sweepBlocked++;
     last=next;
    }
    if(!safe)continue;
    if(stats){stats.placed++;report.placed++;}
    out.push({id,road,curve,radius,...p,t:{s,dir,v,lane,yaw:p.yaw}});
    roadUse.set(road,(roadUse.get(road)||0)+1);
    occupied.push({circle:true,x:p.x,z:p.z,radius:radius+2});found=true;break;
   }
   if(found)break;
  }
 }
 return out;
};
// Local NPCs are not shared parked rides. No network IDs or storage changes.
// Without eligible simulation road metadata, no traffic is created.
// Same displacement/heading wheelbase formula as fleet-adapter.js, but NPC
// model roots face +Z directly, so forward travel and NPC yaw share signs.
P.trafficWheelSteer=function(spec,contact,distance,deltaYaw){
 if(!(distance>.001)||!Number.isFinite(distance)||!Number.isFinite(deltaYaw)||!deltaYaw)return 0;
 const angle=spec.kind==="moto"?.56:.46;
 const wb=contact?contact.front-contact.rear:spec.length*(spec.kind==="moto"?.66:.61);
 return Number.isFinite(wb)&&wb>0?clamp(Math.atan(wb*deltaYaw/distance),-angle,angle):0;
};
// POSTECH clips the donor's continuous through-road at the playable edge.
// Recycle only a distant ambient record at an artificial exit, behind the
// camera. No on-road U-turn, network identity, or map/save change.
P.trafficBoundaryReplacement=function(q,entries,specs,solids,bounds,player,camera){
 const t=q?.t,curve=q?.curve;
 if(!t||!curve||t.taken||t.skidding||q.kick||q.rejoin||q.turn||q.cruiseTarget||
    !(t.dir===1||t.dir===-1)||t.s!==(t.dir===1?curve.len:0)||
    !Array.isArray(entries)||!Array.isArray(solids)||
    ![q.x,q.z,q.radius,t.v,player?.x,player?.z,camera?.x,camera?.z,camera?.dx,camera?.dz].every(Number.isFinite)||
    q.radius<=0||t.v<=0||t.v>20)return null;
 const end=curve.at(t.s),matches=entries.filter(e=>e.road===q.road&&e.dir===t.dir);
 if(matches.length!==1||!matches[0].sourceRoad)return null;
 const original=matches[0].sourceRoad.p,originalEnd=original?.[t.dir===1?original.length-1:0];
 if(!originalEnd||Math.hypot(end.x-originalEnd[0],end.z-originalEnd[1])<1e-6)return null;
 // Do not recycle at a real junction, even if a connected lane is blocked.
 if(entries.some(e=>{
  if(e.road===q.road)return false;
  const next=P.trafficRoute(e.road?.p);
  if(!next)return false;
  const p=next.at(e.dir===1?0:next.len);
  return Math.hypot(p.x-end.x,p.z-end.z)<1e-6;
 }))return null;
 const norm=Math.hypot(camera.dx,camera.dz);
 if(norm<.8)return null; // steep/unknown views fail closed
 // POSTECH camera adapter: the donor's continuous route needs no off-screen
 // recycle. For split map exits, a symmetric perspective camera can prove
 // that a distant body is outside even the diagonal viewing cone.
 // Project that cone onto the horizontal plane, allowing any terrain height,
 // the full body envelope, five metres of slack and ten degrees of margin.
 // Unknown optics retain the existing rear-only policy; invalid supplied
 // optics or a cone reaching the vertical axis fail closed.
 let cone=null;
 if(camera.fov!==undefined||camera.aspect!==undefined){
  if(!Number.isFinite(camera.fov)||camera.fov<=0||camera.fov>=180||
     !Number.isFinite(camera.aspect)||camera.aspect<=0||norm>1.000001)return null;
  const diagonal=Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect));
  const ratio=Math.sin(diagonal)/norm;
  if(!(ratio<1))return null;
  cone=Math.asin(ratio)+Math.PI/18;
 }
 const hidden=(x,z,r)=>{
  const dx=x-camera.x,dz=z-camera.z,d=Math.hypot(dx,dz),padding=r+5;
  if(Math.hypot(x-player.x,z-player.z)<=100+r||d<=padding)return false;
  const along=(dx*camera.dx+dz*camera.dz)/norm;
  if(cone===null)return along< -Math.max(padding,d*.5);
  const bearing=Math.acos(clamp(along/d,-1,1));
  return bearing>cone+Math.asin(padding/d);
 };
 if(!hidden(q.x,q.z,q.radius))return null;
 // Reuse donor seed selection and existing width, bounds and swept collision
 // checks. Reserve the departing body's space and exclude its outbound lane.
 const occupied=solids.concat({circle:true,x:q.x,z:q.z,radius:q.radius+2});
 const seed=P.trafficSpawnPlan(entries.filter(e=>e.road!==q.road||e.dir!==t.dir),
  [q.id],specs,occupied,bounds,player,1,null,
  (x,z,r)=>hidden(x,z,r)&&Math.hypot(x-q.x,z-q.z)>=50)[0];
 if(!seed||!hidden(seed.x,seed.z,seed.radius)||Math.hypot(seed.x-q.x,seed.z-q.z)<50)return null;
 seed.t.v=t.v;
 return seed;
};
// Same-lane POSTECH adapter: the moving body uses a circumscribed circle,
// but the stationary peer uses Gwanak's three bumper/tyre circles.
// Unequal envelopes can allow a follower to enter a gap in which the leader
// fails its own start check. Retain every donor obstacle and reserve the
// stricter of the two directional clearances for ordinary same-lane cruise.
// Never enlarge an opposing lane, parked body, skid or junction-turn envelope.
P.trafficPeerObstacles=function(cars,c){
 const obstacles=P.vehicleObstacles(cars,c),a=c?.traffic;
 const regular=q=>q?.road&&q.t&&Number.isFinite(q.t.lane)&&
  (q.t.dir===1||q.t.dir===-1)&&!q.t.taken&&!q.t.skidding&&!q.kick&&!q.rejoin&&!q.turn;
 if(!regular(a)||!Number.isFinite(c.radius)||c.radius<=0)return obstacles;
 const extent=v=>{
  const p=v.g.position;
  return Math.max(v.radius,...P.vehicleObstacles([v]).map(o=>Math.hypot(o.x-p.x,o.z-p.z)+o.radius));
 };
 const own=extent(c);
 for(const peer of cars){
  const b=peer.traffic;
  if(peer===c||!regular(b)||b.road!==a.road||b.t.dir!==a.t.dir||
     Math.abs(b.t.lane-a.t.lane)>1e-7||!Number.isFinite(peer.radius)||peer.radius<=0)continue;
  const radius=Math.max(extent(peer),peer.radius+own-c.radius);
  if(Number.isFinite(radius)&&radius>0){
   const {x,z}=peer.g.position;obstacles.push({circle:true,x,z,radius});
  }
 }
 return obstacles;
};
P.initTrafficFleet=function(w,parked,models,pose,isAirborne=()=>false){
 const cars=[];
 if(!w||w.D?.prototype||!Array.isArray(parked)||!Array.isArray(w.trafficRoads)||
 !models||typeof models.create!=="function"||typeof pose?.pose!=="function")
  return {cars,step(){},detach(){return false;},canClaim(){return false;},claim(){return false;}};
 const seeds=P.trafficSpawnPlan(w.trafficRoads,FleetSpawn.trafficModels(8),FleetSpecs,
  w.solids.concat(P.vehicleObstacles(parked)),w.bounds,w.avatar.position);
 function place(c,dt,distance,steer=0){
  const q=c.traffic,s=c.visual.spec;
  c.heading=Math.PI-q.yaw;
  pose.pose(c.g,q.x,q.z,q.yaw,{...pose.CAR,wb:s.length*.6,tr:s.width*.85,y0:.2,rk:s.kind==="moto"?0:1});
  models.poseWheels?.(c.g,distance,steer);
  c.speed=dt>0?distance/dt:0;
 }
 for(const q of seeds){
  const g=models.create(q.id,undefined,true),spec=FleetSpecs[q.id];
  g.name=q.id;
  if(q.id!=="cybercab")models.occupant?.(g,0,true);
  const c={id:q.id,g,radius:q.radius,heading:Math.PI-q.yaw,speed:0,visual:{spec},traffic:q};
  place(c,0,0);w.scene.add(g);cars.push(c);
 }
 // Optional observer for bounded real-map replay; normal frames allocate no audit records.
 function step(dt,observe){
  if(!(dt>0)||!Number.isFinite(dt))return;
  dt=Math.min(.1,dt);
  // Gwanak people() visibility filter via the local NPC adapter.
  // Use the same swept collision gate for cruise, turn, skid, rejoin and recycle.
  const pedestrians=w.campusPedestrianObstacles?.()||[];
  for(const c of cars){
   const q=c.traffic,p=w.avatar.position,solids=w.solids.concat(P.vehicleObstacles(parked,c),P.trafficPeerObstacles(cars,c),pedestrians);
   if(!w.activeVehicle)solids.push({circle:true,x:p.x,z:p.z,radius:.65});
   const x=q.x,z=q.z,yaw=q.yaw,road=q.road;
   let steering=false,state="skid";
   if(q.kick){
    // Donor moveSkids uses rendered bounce state for airborne friction.
    const k=P.vehicleSkidStep(q.kick,dt,isAirborne(c.g)),next=P.slideMove(q.x,q.z,k.dx,k.dz,c.radius,solids,w.bounds);
    const stopped=Math.hypot(next.x-q.x-k.dx,next.z-q.z-k.dz)>1e-6;
    q.x=next.x;q.z=next.z;
    if(!stopped)q.yaw+=k.dyaw;
    if(stopped||k.done)delete q.kick;
   }else if(q.t.skidding)state=P.trafficRejoinStep(q,q.curve,dt,c.radius,solids,w.bounds).state;
   else {
    if(!q.turn&&!q.cruiseTarget&&q.turnCheckedRoad!==q.road&&
       (q.t.dir===1?q.curve.len-q.t.s:q.t.s)<=25){
     q.turnCheckedRoad=q.road;
     q.turn=P.trafficSelectTurn(q,w.trafficRoads,c.visual.spec,c.radius,w.solids,w.bounds)||undefined;
    }
    const options={nearPlayer:!w.activeVehicle&&Math.hypot(q.x-p.x,q.z-p.z)<7,slope:pose.mul?.(c.g)??1};
    const result=q.turn?P.trafficTurnStep(q,dt,c.radius,solids,w.bounds,options):
     P.trafficCruiseStep(q,q.curve,dt,c.radius,solids,w.bounds,options);
    // Reuse the KAIST displacement/yaw wheel formula on ordinary OSM bends too.
    // Skid/rejoin stay unsteered; blocked/paused frames reset the wheels.
    steering=result.state==="driving"||result.state==="endpoint"||result.state==="turning"||result.state==="turned";
    state=result.state;
    if(result.state==="endpoint"&&!P.trafficContinue(q,w.trafficRoads,c.visual.spec,c.radius,solids,w.bounds)){
     state="endpoint-hold";
     q.exitRetry=(q.exitRetry||0)-dt;
     if(q.exitRetry<=0){
      q.exitRetry=2;
      const cam=w.camera,pos=cam?.position;
      if(pos?.clone&&typeof cam.getWorldDirection==="function"){
       const dir=cam.getWorldDirection(pos.clone());
       const view={x:pos.x,z:pos.z,dx:dir.x,dz:dir.z};
       if(cam.isPerspectiveCamera&&!cam.view?.enabled&&!cam.filmOffset&&typeof cam.getEffectiveFOV==="function"){
        view.fov=cam.getEffectiveFOV();view.aspect=cam.aspect;
       }
       const seed=P.trafficBoundaryReplacement(q,w.trafficRoads,FleetSpecs,solids,w.bounds,p,view);
       if(seed){
        c.traffic=seed;seed.vx=0;seed.vz=0;
        place(c,0,0);
        if(typeof observe==="function")observe(c,{state:"boundary-recycled",distance:0,routeChanged:true});
        continue;
       }
      }
     }
    }
   }
   // Actual world velocity, not desired route speed: blocked cars are stationary.
   q.vx=(q.x-x)/dt;q.vz=(q.z-z)/dt;
   const distance=Math.hypot(q.x-x,q.z-z),delta=Math.atan2(Math.sin(q.yaw-yaw),Math.cos(q.yaw-yaw));
   place(c,dt,distance,steering?P.trafficWheelSteer(c.visual.spec,c.g.userData?.wheelContact,distance,delta):0);
   if(typeof observe==="function")observe(c,{state,distance,routeChanged:q.road!==road});
  }
 }
 function detach(c,kick){
  if(!cars.includes(c)||!kick||![kick.vx,kick.vz,kick.spin].every(Number.isFinite))return false;
  const q=c.traffic;
  if(!q.t.skidding){q.startX=q.x;q.startZ=q.z;}
  q.t.skidding=true;delete q.rejoin;delete q.cruiseTarget;delete q.turn;delete q.turnCheckedRoad;q.kick={...kick};
  q.vx=kick.vx;q.vz=kick.vz;return true;
 }
 // Gwanak campus-cars.js @ 4112853af38250c55cf95aeb461d596e49b2c530:
 // trafficCar.take marks t.taken and claim/leave retain the same mesh.
 // POSTECH uses disjoint moving/parked arrays rather than donor leases.
 // Move the same body into the parked/driver list, not a second copy.
 function canClaim(c){
  const q=c?.traffic;
  return !!(cars.includes(c)&&q?.t&&!q.t.taken&&!q.t.skidding&&!q.kick&&!q.rejoin&&
   c.id!=="cybercab"&&c.g.visible!==false&&!isAirborne(c.g)&&
   Number.isFinite(c.speed)&&Math.abs(c.speed)<=4);
 }
 function claim(c){
  if(!canClaim(c)||parked.includes(c))return false;
  const q=c.traffic,visual=P.fleetVisual(null,c.id,c.g);
  q.t.taken=true;
  cars.splice(cars.indexOf(c),1);
  delete c.traffic;
  c.visual=visual;c.name=visual.spec.name;c.speed=0;
  // Gwanak vehicle-entry.js setBoardingSeat(): clear the outgoing NPC
  // before the new seat owner or a door transition becomes visible.
  // The retained mesh already has a driver; the new adapter starts empty.
  models.occupant?.(c.g,0,false);
  parked.push(c);
  return true;
 }
 return {cars,step,detach,canClaim,claim};
};
})(PRPG);
