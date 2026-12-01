/* Direct SNU clock and speed controls, isolated POSTECH save.
 * Shared clock formula from Gwanak net.js (blob 1a42f1f8dfad2200d2c71e373e94ca45189bca76).
 */
PRPG.initGameClock=function(w){const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const TSCALE=10; // ×1에서 게임 1분 = 실제 10초.
const CLOCK={ms:TSCALE*1000};
let tmin=8*60+20,speed=1,online=false,synced=false,skew=0;
// Keep SNU's shared time-of-day phase, but give all POSTECH clients a common game calendar.
const day0=Math.floor(Date.UTC(2026,2,2)/CLOCK.ms/1440)*1440;
const srvNow=()=>Date.now()+skew,worldMin=()=>srvNow()/CLOCK.ms-day0;
const current=()=>online?worldMin():tmin;
const hourOf=()=>((current()%1440+1440)%1440)/60,dayIdx=()=>Math.floor(current()/1440);const DAYN=["월","화","수","목","금","토","일"];
const dateOf=d=>{const t=new Date(2026,2,2+d);return `${t.getMonth()+1}월 ${t.getDate()}일 (${DAYN[(d%7+7)%7]})`;};
const SPEEDS=[0.25,0.5,1,2,4,8,16,32,60];let lastSpeed=1;
const spLabel=s=>s===0.25?"×¼":s===0.5?"×½":"×"+s;
function renderSpeed(){const s=online?1:speed,v=online?1:lastSpeed;$("spv").textContent=spLabel(v);$("sp0").textContent=s===0?"재생":"정지";$("sp0").classList.toggle("on",s===0);$("spv").classList.toggle("on",s>0);
 for(const id of ["sp0","spDn","spv","spUp"])$(id).disabled=online;
 const sec=TSCALE/v;$("spNote").textContent=online?(synced?"함께하기: ×1 고정 · 서버 공동 시계":"함께하기: ×1 고정 · 서버 시각 미확인"):s===0?"일시정지 중.":`게임 1분 = 실제 ${sec>=1?sec:sec.toFixed(sec<0.1?3:2).replace(/0+$/,"")}초.`;}
function setSpeed(s){if(online)return;if(s>0)lastSpeed=s;speed=s;renderSpeed();}
function stepSpeed(d){if(online)return;const i=SPEEDS.indexOf(lastSpeed);setSpeed(SPEEDS[clamp((i<0?2:i)+d,0,SPEEDS.length-1)]);}
$("sp0").onclick=()=>setSpeed(speed===0?lastSpeed:0);$("spv").onclick=()=>setSpeed(1);$("spDn").onclick=()=>stepSpeed(-1);$("spUp").onclick=()=>stepSpeed(1);
try{const o=JSON.parse(localStorage.getItem("postech.clock.v1")||"null");if(o&&Number.isFinite(o.tmin)&&o.tmin>=0&&o.tmin<1440*3650)tmin=o.tmin}catch{}
let last=0;
function enterOnline(serverNow){online=true;synced=Number.isFinite(serverNow)&&serverNow>0;skew=synced?serverNow-Date.now():0;renderSpeed();}
function leaveOnline(){if(!online)return;online=false;synced=false;skew=0;renderSpeed();}
w.clock={hourOf,dayIdx,dateOf,get speed(){return online?1:speed},get synced(){return online&&synced},setSpeed,enterOnline,leaveOnline,epoch:()=>Date.UTC(2026,2,2)-9*3600000+current()*60000};
addEventListener("keydown",e=>{if(e.repeat||e.target.matches?.("input,textarea,select,[contenteditable=true]")||document.querySelector("dialog[open]"))return;if(e.key==="[")stepSpeed(-1);if(e.key==="]")stepSpeed(1);if(e.key==="0")setSpeed(speed===0?lastSpeed:0)});
setSpeed(1);return dt=>{if(online)return;if(!w.uiPaused&&!document.querySelector("dialog[open]"))tmin+=dt*speed/TSCALE;last+=dt;if(last>10){last=0;try{localStorage.setItem("postech.clock.v1",JSON.stringify({tmin}))}catch{}}};
};
PRPG.environmentEpoch=w=>w.clock?.epoch()??Date.now();
