/* First-party Gwanak route/rejoin core, pinned at 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10.
 * assets.js:314–316; vehicles.js:889–903. Same-owner port requested for POSTECH.
 * No upstream models, photos, Seoul coordinates, endpoints or save data included.
 * Staged only: world integration and traffic collision ownership remain separate. */
(function(P){
"use strict";
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function polyline(pts){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  let j=0;return {len:cum[cum.length-1],at(s){s=Math.max(0,Math.min(cum[cum.length-1],s));if(cum[j]>s)j=0;while(j<cum.length-2&&cum[j+1]<s)j++;const a=pts[j],b=pts[j+1]||a,L=(cum[j+1]-cum[j])||1,t=(s-cum[j])/L;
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
// Preserve Gwanak yaw convention (+Z). Caller adapts to PI - yaw for a
// POSTECH vehicle heading. Only the traffic record's arc length is changed.
P.trafficMergePoint=function(q,curve){
 const t=q?.t;
 if(!t||!curve||typeof curve.at!=="function"||!Number.isFinite(curve.len)||curve.len<=0||
 ![q.x,q.z,q.startX,q.startZ,t.s,t.lane].every(Number.isFinite)||
 t.s<0||t.s>curve.len||t.lane<0||!(t.dir===1||t.dir===-1))return null;
 return mergePoint(q,curve);
};
})(PRPG);
