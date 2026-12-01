/* Seasonal particles directly adapted from Gwanak tour.js @ 15863d8b5f51132f42930b521da25ed253856e7e; climate is a game simulation, not a forecast. */
PRPG.POHANG_CLIMATE={spring:{temp:13.8,rain:226.3,wet:.23},summer:{temp:24.4,rain:557.6,wet:.45},autumn:{temp:16.5,rain:306.1,wet:.28},winter:{temp:3.6,rain:101.1,wet:.11}};
PRPG.seasonAt=function(epoch){const m=new Date(epoch+9*3600000).getUTCMonth()+1;return m>=3&&m<=5?"spring":m>=6&&m<=8?"summer":m>=9&&m<=11?"autumn":"winter"};
PRPG.simWeather=function(epoch,season=PRPG.seasonAt(epoch)){const day=Math.floor((epoch+9*3600000)/86400000),slot=Math.floor(epoch/10800000),rand=n=>{const x=Math.sin(n*78.233+1.7)*43758.5453;return x-Math.floor(x)},c=PRPG.POHANG_CLIMATE[season],r=rand(day*17+slot),temperature=c.temp+(rand(slot+31)-.5)*10;return {temperature,kind:r<c.wet?(season==="winter"&&temperature<1?"snow":"rain"):r<c.wet+.18?"cloud":"clear"}};
PRPG.initEnvironment=function(G){
 const low=matchMedia("(pointer:coarse)").matches||new URLSearchParams(location.search).get("gfx")==="low";let PTS=null,ptsKind=null;
 const hour=()=>((Math.floor(PRPG.environmentEpoch(G)/60000)+540)%1440+1440)%1440/60;
 function makeParticles(s){if(ptsKind===s)return;ptsKind=s;if(PTS){G.scene.remove(PTS);PTS.geometry.dispose();PTS.material.dispose();PTS=null;}
  const cfg={spring:{n:220,col:"#ffd3e0",size:0.4,fall:0.9,sway:1.4,top:13},autumn:{n:200,col:"#d9873e",size:0.45,fall:1.3,sway:1.8,top:14},winter:{n:240,col:"#ffffff",size:0.42,fall:2.2,sway:0.6,top:55},rain:{n:700,col:"#b9d6f5",size:.24,fall:18,sway:3,top:45},summer:{n:120,col:"#e8ff8a",size:0.35,fall:0,sway:0.8,night:true}}[s];
  if(!cfg)return;if(low)cfg.n=Math.ceil(cfg.n/3);const g=new THREE.BufferGeometry(),pos=new Float32Array(cfg.n*3),ph=new Float32Array(cfg.n);for(let i=0;i<cfg.n;i++){pos[i*3]=(Math.random()-.5)*160;pos[i*3+1]=Math.random()*(cfg.top||40);pos[i*3+2]=(Math.random()-.5)*160;ph[i]=Math.random()*6.28;}
  g.setAttribute("position",new THREE.BufferAttribute(pos,3));const m=new THREE.PointsMaterial({color:cfg.col,size:cfg.size,transparent:true,opacity:0.9,depthWrite:false,map:dotTex(),alphaTest:0.05});
  PTS=new THREE.Points(g,m);PTS.frustumCulled=false;PTS.userData={cfg,ph};G.scene.add(PTS);}
function particleStep(rdt,now){if(!PTS)return;const {cfg,ph}=PTS.userData;const p=G.avatar.position;const cx=p.x,cz=p.z,cy=G.ground?.(cx,cz)||0;
  if(cfg.night){const h=hour();PTS.visible=h>=19.5||h<4.5;PTS.material.opacity=0.6+0.4*Math.sin(now/300);}else PTS.visible=true;
  if(!PTS.visible)return;const a=PTS.geometry.attributes.position,arr=a.array;PTS.position.set(cx,cy,cz);
  for(let i=0;i<arr.length;i+=3){const k=i/3;arr[i+1]-=cfg.fall*rdt*(0.6+0.4*Math.sin(ph[k]));arr[i]+=Math.sin(now/900+ph[k])*cfg.sway*rdt;arr[i+2]+=Math.cos(now/1100+ph[k])*cfg.sway*rdt*0.6;
    if(cfg.fall===0){arr[i+1]=2+Math.abs(Math.sin(now/2000+ph[k]))*6;}
    if(arr[i+1]<0||Math.abs(arr[i])>80||Math.abs(arr[i+2])>80){arr[i+1]=(cfg.top||40)*(0.85+Math.random()*0.15);arr[i]=(Math.random()-.5)*160;arr[i+2]=(Math.random()-.5)*160;}}
  a.needsUpdate=true;}
let DOT=null;function dotTex(){if(DOT)return DOT;const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d");const r=g.createRadialGradient(16,16,1,16,16,15);r.addColorStop(0,"#fff");r.addColorStop(0.55,"#ffffffdd");r.addColorStop(1,"#ffffff00");g.fillStyle=r;g.beginPath();g.arc(16,16,15,0,Math.PI*2);g.fill();DOT=new THREE.CanvasTexture(c);return DOT;}

 const T=THREE,select=document.getElementById("season-mode"),weather=document.getElementById("weather-mode"),label=document.getElementById("weather-status"),state={season:"auto",weather:"auto"};try{const s=JSON.parse(localStorage.getItem("postech.environment.v1")||"{}");if(["auto","spring","summer","autumn","winter"].includes(s.season))state.season=s.season;if(["auto","clear","cloud","rain","snow"].includes(s.weather))state.weather=s.weather}catch{}
 select.value=state.season;weather.value=state.weather;const save=()=>{try{localStorage.setItem("postech.environment.v1",JSON.stringify(state))}catch{}};
 select.onchange=()=>{state.season=select.value;save();last=-Infinity};weather.onchange=()=>{state.weather=weather.value;save();last=-Infinity};
 const terrain=G.scene.children.find(o=>o.isMesh&&o.geometry?.type==="PlaneGeometry"),baseTint=terrain?.material?.color?.clone();const tint={spring:0xe6edd8,summer:0xc7dfb1,autumn:0xe5c69b,winter:0xe1e6e6};let last=-Infinity,kind="clear",season="spring",wet=0;
 const sky=new T.Color(),clearDay=new T.Color(0xb7cad1),clearNight=new T.Color(0x24354e),cloudDay=new T.Color(0x8c9da9),cloudNight=new T.Color(0x394354);
 const originalFog=G.scene.fog?.far||1400,originalNear=G.scene.fog?.near||80;
 G.environment=state;
 return (dt,t)=>{if(t-last>=1000){last=t;const epoch=PRPG.environmentEpoch(G);season=state.season==="auto"?PRPG.seasonAt(epoch):state.season;const wx=PRPG.simWeather(epoch,season);kind=state.weather==="auto"?wx.kind:state.weather;const d=PRPG.campusLightState(epoch).daylight;state.kind=kind;
 const cloudy=kind!=="clear";sky.copy(cloudy?cloudNight:clearNight).lerp(cloudy?cloudDay:clearDay,d);if(!G.skyActive)G.scene.background.copy(sky);if(!G.skyActive&&G.scene.fog){G.scene.fog.color.copy(sky);G.scene.fog.near=cloudy?Math.min(originalNear,45):originalNear;G.scene.fog.far=kind==="rain"||kind==="snow"?Math.min(originalFog,260):kind==="cloud"?Math.min(originalFog,650):originalFog;}
 if(terrain&&baseTint)terrain.material.color.copy(baseTint).lerp(new T.Color(tint[season]),.65);document.body.dataset.season=season;
 makeParticles(kind==="rain"?"rain":kind==="snow"?"winter":season==="winter"?null:season);
 const names={spring:"봄",summer:"여름",autumn:"가을",winter:"겨울"},wxNames={clear:"맑음",cloud:"흐림",rain:"비",snow:"눈"};label.textContent=names[season]+" · "+wxNames[kind]+" · "+Math.round(wx.temperature)+"°C (게임 날씨)";
 }particleStep(dt,t);};
};