/* Direct Gwanak menu shell (menus.js @ a58d442588db098b307e39819497ffcd7a21982c); local data bindings only. */
PRPG.initGwanakUI=function(w){
 const $=id=>document.getElementById(id),E=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),snd=()=>{};
 const G={get speed(){return w.uiPaused?0:1},setSpeed(v){w.uiPaused=!v;PRPG.keys.clear()}};
 const TABS=[{id:"char",n:"캐릭터",k:"C",c:"#f0b33a"},{id:"quests",n:"퀘스트",k:"Q",c:"#7f9cff"},{id:"campus",n:"캠퍼스 생활",k:"",c:"#5ec2b0"},{id:"lobby",n:"함께하기",k:"",c:"#6fd69a"},{id:"settings",n:"설정",k:"O",c:"#a7b3bd"}];
 let titleEl=null,pauseEl=null,menuEl=null,cur="char",menuSpeed=null;
 function hideTitle(){if(titleEl){titleEl.remove();titleEl=null;G.setSpeed(1)}}
 function resume(){if(pauseEl){pauseEl.remove();pauseEl=null;G.setSpeed(1)}}
 // Share the existing captured touch path with the quest-book handoff. The
 // scrolling book keeps pan-y; a canceled or moved gesture is never a tap.
 function bindMenuTouchAction(button,action,touchAction){
  button.style.touchAction=touchAction;
  let pointer=null;
  button.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="touch")return;
    if(!e.isPrimary||e.button!==0){pointer=null;return;}
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener("pointermove",e=>{
    if(pointer?.id===e.pointerId&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>12)pointer=null;
  });
  const cancel=e=>{if(pointer?.id===e.pointerId)pointer=null;};
  button.addEventListener("pointercancel",cancel);
  button.addEventListener("lostpointercapture",cancel);
  button.addEventListener("pointerup",e=>{
    if(e.pointerType!=="touch")return;
    const start=pointer;pointer=null;
    if(!start||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)return;
    if(!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
    e.preventDefault();e.stopPropagation();action();
  });
 }
 function go(id){close();hideTitle();$(id).click()}
function open(tab){if(titleEl)hideTitle();if(pauseEl)resume(true);tab=TABS.some(t=>t.id===tab)?tab:"char";
  if(!menuEl){menuEl=document.createElement("div");menuEl.id="gm-menu";menuEl.className="gm-ov";menuEl.setAttribute("role","dialog");menuEl.setAttribute("aria-label","게임 메뉴");
    menuEl.innerHTML=`<div class="book"><div class="gm-tabs" role="tablist" aria-label="메뉴">${TABS.map(t=>`<button type="button" role="tab" id="gmt-${t.id}" data-t="${t.id}" style="--tc:${t.c}">${E(t.n)}${t.k?`<kbd>${t.k}</kbd>`:""}</button>`).join("")}</div>
      <section class="gm-page" role="tabpanel"><div class="gm-head"><h2 id="gm-h"></h2><span class="sub" id="gm-sub"></span><span class="sp"></span><button type="button" class="gm-x" id="gm-x" aria-label="메뉴 닫기">✕</button></div><div class="gm-body" id="gm-body"></div></section></div>`;
    document.body.appendChild(menuEl);
    menuEl.addEventListener("click",e=>{if(e.target===menuEl)close();});
    const closeButton=$("gm-x");closeButton.onclick=close;
    // Touch uses a captured primary pointer instead of relying on a delayed
    // compatibility click/touchend after the browser has handled a gesture.
    // Keep ordinary click for mouse, keyboard and assistive technology.
    bindMenuTouchAction(closeButton,close,"none");
    menuEl.querySelectorAll(".gm-tabs button").forEach(b=>b.onclick=()=>{snd("click");show(b.dataset.t);});
    menuEl.querySelector(".gm-tabs").addEventListener("keydown",e=>{if(e.key!=="ArrowDown"&&e.key!=="ArrowUp"&&e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();e.stopPropagation();
      const i=TABS.findIndex(t=>t.id===cur),d=(e.key==="ArrowDown"||e.key==="ArrowRight")?1:-1;const n=TABS[(i+d+TABS.length)%TABS.length].id;show(n);$("gmt-"+n).focus();});
    if(menuSpeed==null){menuSpeed=G.speed||1;}try{G.setSpeed(0);}catch(_){}snd("open");}
  else menuEl.hidden=false;
  // Focus the selected tab before the next pointer gesture, without scrolling the mobile book.
  show(tab);$("gmt-"+tab)?.focus({preventScroll:true});}
function close(){if(!menuEl)return;menuEl.remove();menuEl=null;snd("close");try{G.setSpeed(menuSpeed||1);}catch(_){}menuSpeed=null;}
function show(tab){cur=tab;const T=TABS.find(t=>t.id===tab);menuEl.querySelectorAll(".gm-tabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.t===tab?"true":"false"));
  menuEl.querySelector(".gm-page").style.setProperty("--tc",T.c);$("gm-h").textContent=T.n;$("gm-sub").textContent="";
  const body=$("gm-body");try{body.innerHTML="";R[tab](body);}catch(e){console.warn("menu",tab,e);body.innerHTML=`<p class="gm-empty">이 화면을 그리지 못했어요. 게임을 계속하면서 다시 열어 보세요.</p>`;}}
const rerender=()=>{if(menuEl)show(cur);};
const sub=t=>{const s=$("gm-sub");if(s)s.textContent=t;};
const btn=(label,fn,pri)=>{const b=document.createElement("button");b.type="button";b.textContent=label;if(pri)b.className="pri";b.onclick=e=>{e.stopPropagation();fn();};return b;};


 const R={
 char(body){const v=PRPG.getVisited(),qs=PRPG.worldQuestProgress(w,v),xp=v.size*10+qs.filter(q=>q.complete).reduce((s,q)=>s+q.reward,0),level=1+Math.floor(xp/100);body.innerHTML='<div class="gm-id"><div class="gm-avatar">🎓</div><div><div class="nm">'+E(w.multiplayer?.you?.name||"포스텍 학생")+'</div><div class="meta">Lv '+level+' · '+xp+' XP</div><div class="gm-xp"><i style="width:'+(xp%100)+'%"></i></div></div></div><div class="gm-sec"><h3>캠퍼스 탐험</h3><dl class="gm-kv"><dt>방문 장소</dt><dd>'+v.size+'/'+w.D.poi.length+'</dd><dt>완료 퀘스트</dt><dd>'+qs.filter(q=>q.complete).length+'/'+qs.filter(q=>!q.blocked).length+(qs.some(q=>q.blocked)?' (준비 중 '+qs.filter(q=>q.blocked).length+')':'')+'</dd></dl></div>';body.append(btn("캠퍼스 지도",()=>{close();openMap()},true));},
 quests(body){for(const q of PRPG.worldQuestProgress(w,PRPG.getVisited()).sort((a,b)=>Number(a.blocked)-Number(b.blocked))){const row=document.createElement("div");row.className="gm-q"+(q.complete?" done":"");row.innerHTML='<span class="ck">'+(q.complete?"✓":"")+'</span><div><div class="t">'+E(q.name)+'</div><div class="src">'+E(q.story)+' · '+q.count+'/'+q.places.length+(q.blocked?' · 지도 연결 준비 중':'')+'</div><div class="pg"><i style="width:'+(100*q.count/q.places.length)+'%"></i></div></div>';body.append(row)}const openQuest=()=>{if(menuEl)go("quest-open")};const questButton=btn("탐험 수첩",openQuest,true);bindMenuTouchAction(questButton,openQuest,"pan-y");body.append(questButton)},
 campus(body){body.append(btn("생활 패널",()=>{close();$("side").hidden=false},true),btn("연구실 미니게임",()=>go("research-open")),btn("플레이어에게 보내는 편지",()=>go("letter-open")));const l=document.createElement("a");l.href="https://github.com/yj-yu/postech-rpg/issues/new";l.target="_blank";l.rel="noopener noreferrer";l.textContent="건의함";body.append(document.createElement("p"),l)},
 lobby(body){body.append(btn("멀티플레이 로비",()=>go("b-multi"),true));const p=document.createElement("p");p.className="note";p.textContent=w.multiplayer?.you?"온라인 연결됨":"POSTECH 전용 서버 연결 후 함께 플레이할 수 있습니다.";body.append(p)},
 settings(body){body.append(btn("화면 · 카메라 · 계절 · 날씨",()=>go("settings-open"),true))}
 };
 // Campus map: Gwanak map structure and colour/road palette, actual POSTECH footprints.
 let mapEl=null,mc=null,view=null,selection=null;
 const D=w.D,named=(D.b||[]).filter(b=>PRPG.buildingName(b)&&b.p?.length).map(b=>({b,c:b.c||b.p[0],n:PRPG.buildingName(b)}));for(const p of D.poi||[])if(p.c)named.push({b:null,c:p.c,n:p.n});
 function closeMap(){if(mapEl){mapEl.hidden=true;G.setSpeed(1)}}
 function openMap(){hideTitle();close();if(!mapEl)buildMap();mapEl.hidden=false;view={cx:w.avatar.position.x,cz:w.avatar.position.z,s:innerWidth<760?.55:.8};selection=null;$("ui-search").value="";$("ui-results").hidden=true;$("ui-pick").hidden=true;draw()}
 function buildMap(){mapEl=document.createElement("div");mapEl.id="ui-map";mapEl.className="ui-ov";mapEl.hidden=true;mapEl.setAttribute("role","dialog");mapEl.setAttribute("aria-label","캠퍼스 지도");mapEl.innerHTML='<div class="ui-sheet"><div class="ui-head"><h2>캠퍼스 안내도</h2><input id="ui-search" type="search" placeholder="건물 번호나 이름" autocomplete="off" aria-label="건물 찾기"><span class="sp"></span><button type="button" class="ui-x" id="ui-mapX">✕</button></div><div class="ui-mapwrap"><canvas id="ui-mapc"></canvas><div id="ui-results" hidden></div><div class="ui-zoom"><button id="ui-zi">＋</button><button id="ui-zo">－</button><button id="ui-me">나</button></div><div class="ui-legend">■ 건물　━ 차도　● 내 위치</div><div id="ui-pick" hidden></div></div></div>';document.body.append(mapEl);mc=$("ui-mapc");$("ui-mapX").onclick=closeMap;mapEl.onclick=e=>{if(e.target===mapEl)closeMap()};$("ui-zi").onclick=()=>zoom(1.4);$("ui-zo").onclick=()=>zoom(1/1.4);$("ui-me").onclick=()=>{view.cx=w.avatar.position.x;view.cz=w.avatar.position.z;draw()};$("ui-search").oninput=()=>{const q=$("ui-search").value.trim().toLowerCase(),r=$("ui-results");r.replaceChildren();if(q)for(const b of named.filter(b=>b.n.toLowerCase().includes(q)||String(b.b?.d||"").toLowerCase().includes(q)).slice(0,20)){r.append(btn(b.n,()=>select(b,true)))}r.hidden=!r.children.length};
 const pts=new Map();let moved=0;mc.addEventListener("pointerdown",e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);mc.setPointerCapture(e.pointerId);moved=0});mc.addEventListener("pointermove",e=>{const p=pts.get(e.pointerId);if(!p)return;const old=[...pts.values()];const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.hypot(dx,dy);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const a=[...pts.values()],d0=Math.hypot(old[0][0]-old[1][0],old[0][1]-old[1][1]),d1=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(d0>1)zoom(d1/d0);return}view.cx-=dx/view.s;view.cz-=dy/view.s;draw()});mc.addEventListener("pointerup",e=>{pts.delete(e.pointerId);if(moved>5)return;const r=mc.getBoundingClientRect(),x=view.cx+(e.clientX-r.left-r.width/2)/view.s,z=view.cz+(e.clientY-r.top-r.height/2)/view.s;const b=named.map(b=>({b,d:Math.hypot(x-b.c[0],z-b.c[1])})).sort((a,b)=>a.d-b.d)[0];if(b&&b.d<45/view.s)select(b.b,false)});for(const ev of ["pointercancel","lostpointercapture"])mc.addEventListener(ev,e=>pts.delete(e.pointerId));mc.addEventListener("wheel",e=>{e.preventDefault();zoom(e.deltaY>0?.85:1.18)},{passive:false});}
 function zoom(f){view.s=Math.max(.08,Math.min(4,view.s*f));draw()}
 function select(b,center){selection=b;if(center){view.cx=b.c[0];view.cz=b.c[1]}$("ui-results").hidden=true;const pick=$("ui-pick");pick.hidden=false;pick.replaceChildren();const title=document.createElement("h3");title.textContent=b.n;pick.append(title);if(b.b){const p=document.createElement("p");p.textContent=[b.b.d,b.b.fl?b.b.fl+"층":""].filter(Boolean).join(" · ");pick.append(p)}draw()}
 function draw(){if(!mapEl||mapEl.hidden)return;const r=mc.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),W=Math.round(r.width*dpr),H=Math.round(r.height*dpr);if(!W||!H)return;mc.width=W;mc.height=H;const c=mc.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);const s=view.s,X=x=>(x-view.cx)*s+r.width/2,Z=z=>(z-view.cz)*s+r.height/2;
 c.fillStyle="#e3e7da";c.fillRect(0,0,r.width,r.height);const path=pts=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(X(p[0]),Z(p[1])):c.moveTo(X(p[0]),Z(p[1])))};
 const AC={wood:"#bccca6",forest:"#bccca6",scrub:"#c6d3ad",park:"#c9dbb0",grass:"#cfe0b6",garden:"#cfe0b6",pitch:"#b6d29f",water:"#a9cde0",pond:"#a9cde0",parking:"#d6d3cc",stadium:"#d8ccb0"};
 for(const a of D.a||[]){if(!AC[a.t]||!a.p?.length)continue;c.fillStyle=AC[a.t];path(a.p);c.closePath();c.fill()}
 const RW={trunk:12,primary:11,secondary:10,tertiary:9,residential:7,service:5,pedestrian:5,footway:2.6,path:2.2,steps:3,unclassified:6,living_street:6,track:3};
 for(const pass of [0,1])for(const rd of D.r||[]){if(rd.tu||!rd.p?.length)continue;if(rd.t==="waterway"){if(pass){c.strokeStyle="#76b4cb";c.lineWidth=Math.max(1.3,(rd.width||1.8)*s);path(rd.p);c.stroke()}continue;}const wd=(RW[rd.t]||3)*s;c.strokeStyle=pass?(/foot|path|steps|track/.test(rd.t)?"#f6f3ea":"#ffffff"):"#c9c3b5";c.lineWidth=Math.max(pass?.8:1.6,wd+(pass?0:2));c.lineCap="round";c.lineJoin="round";path(rd.p);c.stroke()}
 for(const b of D.b||[]){if(!b.p?.length)continue;c.fillStyle="#c9bfae";path(b.p);c.closePath();c.fill();c.strokeStyle=b===selection?.b?"#f0b33a":"#8f8676";c.lineWidth=b===selection?.b?3:.8;c.stroke()}
 c.font="11px system-ui";c.textAlign="center";for(const b of named){if(s<.45&&b!==selection)continue;const x=X(b.c[0]),z=Z(b.c[1]);if(x<0||z<0||x>r.width||z>r.height)continue;c.fillStyle=b===selection?"#96344d":"#273746";c.fillText(b.n,x,z)}
 c.fillStyle="#e9776b";c.strokeStyle="#fff";c.lineWidth=2;c.beginPath();c.arc(X(w.avatar.position.x),Z(w.avatar.position.z),6,0,Math.PI*2);c.fill();c.stroke();
 }
 function title(){if(titleEl)return;G.setSpeed(0);titleEl=document.createElement("div");titleEl.id="gm-title";titleEl.setAttribute("role","dialog");titleEl.innerHTML='<h1 class="brand">POSTECH<span class="sub">Online</span></h1><div class="stripe" aria-hidden="true"></div><p class="tag">실제 포항 캠퍼스에서 당신만의 하루를 살아 보세요.</p><nav><button class="gm-big" data-a="play">시작하기 <small>캠퍼스 탐험</small></button><button class="gm-big" data-a="lobby">함께하기 <small>친구와 같은 캠퍼스</small></button><button class="gm-big" data-a="settings">설정</button></nav><p class="foot">지도 © OpenStreetMap contributors · 비공식 팬 프로젝트</p>';document.body.append(titleEl);for(const b of titleEl.querySelectorAll("[data-a]"))b.onclick=()=>{const a=b.dataset.a;hideTitle();if(a==="lobby")go("b-multi");if(a==="settings")go("settings-open")}}
 $("game-menu-open").onclick=()=>open("char");$("map-open").onclick=openMap;$("mini").onclick=openMap;$("mini").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openMap()}};$("sideToggle").onclick=()=>$("side").hidden=!$("side").hidden;
 // Gwanak vehicles.js @ 4ded23f934f9ba06c2778984c9d2fed5edef5b7a: native IME/editable guard (UI shortcut adapter).
 addEventListener("keydown",e=>{const t=e.target;if(e.isComposing||t?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName))return;if(e.repeat||document.querySelector("dialog[open]"))return;if(e.code==="Escape"){if(titleEl)hideTitle();else if(menuEl)close();else if(mapEl&&!mapEl.hidden)closeMap();else if(!$("card").hidden)PRPG.closeBuildingCard();else open("char")}else if(e.code==="Tab"){e.preventDefault();if(menuEl)close();else open("char")}else if(e.code==="KeyM"){if(mapEl&&!mapEl.hidden)closeMap();else openMap()}else if(e.code==="KeyQ"){if(menuEl&&cur==="quests")close();else open("quests");}else if(e.code==="KeyC")open("char")});
 if(!navigator.webdriver||new URLSearchParams(location.search).get('title')==='1')title();window.GameMenu={open,close,title,get tab(){return cur},get isOpen(){return !!menuEl}};window.__ui={openMap,closeMap,openSettings:()=>go("settings-open")};let last=-Infinity;return t=>{if(t-last<500)return;last=t;const d=new Date(PRPG.environmentEpoch(w));$("clock").textContent=d.toLocaleTimeString("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false});$("day").textContent=d.toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul",month:"short",day:"numeric",weekday:"short"});if(mapEl&&!mapEl.hidden)draw()};
};