/* Direct SNU clock and speed controls, isolated POSTECH save. */
PRPG.initGameClock=function(w){const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const TSCALE=10; // ×1에서 게임 1분 = 실제 10초. 걸음(초당 8m)과 합치면 게임 1분에 80m로 실제 걷는 속도와 맞는다
let tmin=8*60+20,speed=1;const hourOf=()=>(tmin%1440)/60,dayIdx=()=>Math.floor(tmin/1440);const DAYN=["월","화","수","목","금","토","일"];
const wday=()=>dayIdx()%7;const dateOf=d=>{const t=new Date(2026,2,2+d);return `${t.getMonth()+1}월 ${t.getDate()}일 (${DAYN[d%7]})`;};

const SPEEDS=[0.25,0.5,1,2,4,8,16,32,60];let lastSpeed=1;
const spLabel=s=>s===0.25?"×¼":s===0.5?"×½":"×"+s;
function setSpeed(s){if(w.multiplayer?.you)return;/* 함께하기: 공동 시계라 배속, 정지 없음. 메뉴, 미니게임이 잠깐 멈추려는 것도 조용히 넘긴다 */if(s>0)lastSpeed=s;speed=s;$("spv").textContent=spLabel(lastSpeed);$("sp0").textContent=s===0?"재생":"정지";$("sp0").classList.toggle("on",s===0);$("spv").classList.toggle("on",s>0);
  const sec=TSCALE/lastSpeed;$("spNote").textContent=s===0?"일시정지 중.":`게임 1분 = 실제 ${sec>=1?sec:sec.toFixed(sec<0.1?3:2).replace(/0+$/,"")}초.`;}
function stepSpeed(d){if(w.multiplayer?.you)return;const i=SPEEDS.indexOf(lastSpeed);setSpeed(SPEEDS[clamp((i<0?2:i)+d,0,SPEEDS.length-1)]);}
$("sp0").onclick=()=>setSpeed(speed===0?lastSpeed:0);$("spv").onclick=()=>{if(w.multiplayer?.you)return;setSpeed(1);};$("spDn").onclick=()=>stepSpeed(-1);$("spUp").onclick=()=>stepSpeed(1);

try{const o=JSON.parse(localStorage.getItem("postech.clock.v1")||"null");if(o&&Number.isFinite(o.tmin)&&o.tmin>=0&&o.tmin<1440*3650)tmin=o.tmin}catch{}
let last=0;w.clock={hourOf,dayIdx,dateOf,get speed(){return speed},setSpeed,epoch:()=>Date.UTC(2026,2,2)-9*3600000+tmin*60000};
addEventListener("keydown",e=>{if(e.repeat||e.target.matches?.("input,textarea,select,[contenteditable=true]")||document.querySelector("dialog[open]"))return;if(e.key==="[")stepSpeed(-1);if(e.key==="]")stepSpeed(1);if(e.key==="0")setSpeed(speed===0?lastSpeed:0)});
setSpeed(1);return dt=>{if(!w.uiPaused&&!document.querySelector("dialog[open]"))tmin+=dt*speed/TSCALE;last+=dt;if(last>10){last=0;try{localStorage.setItem("postech.clock.v1",JSON.stringify({tmin}))}catch{}}};
};
PRPG.environmentEpoch=w=>w.clock?.epoch()??Date.now();