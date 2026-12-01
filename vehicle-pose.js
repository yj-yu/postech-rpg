/* 차량 자세 (vehicle-pose.js), 언덕에서 셔틀, 택시, 배경 차량, 킥보드가 땅에 박히거나 뜨거나 수평으로 미끄러지지 않게 한다.
   window.VehPose = {
     pose(obj, x, z, yaw, spec) → {pitch, roll, slope}  앞, 뒤 바퀴(축거 wb)와 좌, 우 바퀴(윤거 tr) 지점의 노면 높이로
        pitch(앞뒤), roll(좌우)을 구하고 부드럽게 보간해 obj 에 넣는다(rotation.order "YXZ": 방향 → 앞뒤 → 좌우).
        높이는 네 바퀴 평균(가운데가 더 높으면 거기에 맞춤) + spec.y0. 높이 함수가 끊기는 곳(인도 연석, 도로 가장자리)은
        튀지 않게 흡수했다가 0.1초 남짓에 걸쳐 따라간다. 순간이동(25m↑)은 바로 붙인다. 시간은 obj 마다 스스로 잰다.
     h(x,z)    차가 밟는 높이 = Roads.vehH(도로 메시와 같은 식: 땅 메시 삼각형 + LIFT + 땅 뚫림 들어올림). 도로가 없으면 땅 높이
     hs(x,z)   사람, 킥보드가 밟는 높이 = Roads.surfaceH(인도는 연석 위)
     mul(obj)  마지막 pose 기준 경사 속도 배율(오르막 느리게 0.72까지, 내리막 조금 빠르게 1.12까지). 셔틀은 시간표 때문에 쓰지 않는다
     BUS, CAR, TAXI, SCOOTER, MOTO  기본 치수(spec)
   }
   그리기 호출, 물체 수는 늘지 않는다(행렬만 바꿈). 차 한 대에 높이 표본 5번. */
(function(){
"use strict";
const G=()=>window.__g;
const ground=(x,z)=>{const R=window.Roads,g=G();if(R&&R.ready&&R.groundHeight)return R.groundHeight(x,z);return g?.world?.ground?.(x,z)??0;};
function h(x,z){const R=window.Roads;if(R&&R.ready&&R.vehH)return R.vehH(x,z);return ground(x,z);}
function hs(x,z){const R=window.Roads;if(R&&R.ready&&R.surfaceH)return R.surfaceH(x,z);return ground(x,z);}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
function pose(o,x,z,yaw,S){if(!o)return null;S=S||CAR;const now=performance.now();let u=o.userData.vp;
  if(!u)u=o.userData.vp={t:now,x,z,ty:null,off:0,p:0,r:0,s:0};
  const dt=Math.min(0.25,Math.max(0,(now-u.t)/1000));u.t=now;
  const H=S.walk?hs:h,fx=Math.sin(yaw),fz=Math.cos(yaw);
  const contact=o.userData.wheelContact||o.userData.fleetBody?.userData.wheelContact||o.userData.body?.userData.wheelContact;
  const front=contact?.front??S.wb/2,rear=contact?.rear??-S.wb/2,track=contact?.track??S.tr;
  const dx=fz*track/2,dz=-fx*track/2;
  const xf=x+fx*front,zf=z+fz*front,xb=x+fx*rear,zb=z+fz*rear;
  const fl=H(xf-dx,zf-dz),fr=track?H(xf+dx,zf+dz):fl;
  const bl=H(xb-dx,zb-dz),br=track?H(xb+dx,zb+dz):bl;
  const hf=(fl+fr)/2,hb=(bl+br)/2,slope=(hf-hb)/(front-rear);
  // The origin is not always halfway between the axles. Keep the tyre contact
  // plane continuous when a traffic or timetable vehicle becomes player-driven.
  const ty=Math.max(hb-rear*slope,H(x,z)-(S.clear??.08));
  const pitch=-Math.atan(slope),roll=track?Math.atan2(fr+br-fl-bl,2*track*Math.hypot(1,slope)):0;
  const mv=Math.hypot(x-u.x,z-u.z);
  if(u.ty==null||mv>25){u.off=0;u.p=pitch;u.r=roll;u.s=slope;}
  else{const dy=ty-u.ty;// 높이 함수가 한 번에 껑충 뛰면(연석, 도로 끝) 그만큼 흡수했다가 서서히 따라간다. 이어진 경사는 그대로 따라가 늦지 않는다
    if(Math.abs(dy)>0.05+0.4*mv)u.off-=dy;u.off*=Math.exp(-dt*(S.yRate||9));if(Math.abs(u.off)<1e-4)u.off=0;u.off=clamp(u.off,-0.6,0.6);
    const k=1-Math.exp(-dt*(S.rate||7));u.p+=(pitch-u.p)*k;u.r+=(roll-u.r)*k;u.s+=(slope-u.s)*(1-Math.exp(-dt*3));}
  u.ty=ty;u.x=x;u.z=z;
  const pm=S.pmax||0.4,rm=S.rmax||0.25;
  o.rotation.order="YXZ";o.rotation.set(clamp(u.p,-pm,pm),yaw,clamp(u.r*(S.rk==null?1:S.rk),-rm,rm));
  o.position.set(x,ty+u.off+(S.y0||0),z);
  return {pitch:u.p,roll:u.r,slope:u.s};}
// 경사 속도 배율: 오르막은 느리게, 내리막은 살짝 빠르게(급하게 바뀌지 않게 pose 안에서 평활)
function mul(o){const u=o&&o.userData&&o.userData.vp;if(!u)return 1;return clamp(1-1.4*u.s,0.72,1.12);}
// 기울인 자세를 풀어 원래대로(탈것에서 내릴 때)
function reset(o){if(!o)return;o.rotation.x=0;o.rotation.z=0;if(o.userData)delete o.userData.vp;}
const BUS={wb:6.0,tr:2.1,y0:1.5,clear:0.15,rate:6,pmax:0.3,rk:0.8};
const CAR={wb:2.6,tr:1.6,y0:0,rate:8};
const TAXI={wb:2.7,tr:1.6,y0:0,rate:8};
const MOTO={wb:1.3,tr:0.2,y0:0,rate:9,rk:0};
const SCOOTER={wb:0.9,tr:0.25,y0:0,rate:10,yRate:12,walk:true,rk:0,pmax:0.3};
window.VehPose={pose,h,hs,mul,reset,BUS,CAR,TAXI,MOTO,SCOOTER};
})();
