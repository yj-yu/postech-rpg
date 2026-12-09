/* Building card adapted directly from KAIST ui.js @ ebdc2710d7a6ea18964b6c9654c85f9e313d71bb. */
(function(){
 const $=id=>document.getElementById(id),L=(ko,en)=>ko,esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const KIND={lecture:["강의동"],lab:["연구 시설"],dorm:["기숙사"],food:["식당·카페"],library:["도서관"],club:["학생 공간"],admin:["행정"],other:["건물"]};
  let cardB = null;
  function openCard(B, res) {
    cardB = B; const b = false && B.b.en ? Object.assign({}, B.b, { n: B.b.en }) : B.b;
    const name = b.n || b.d || b.address || L("이름 없는 건물", "Unnamed building");
    const district="";
    const floors=B.floors?L(`${B.floors}층${b.hs==="default"?" (추정)":""}`,`${B.floors} floors`):"";
    const sub = [b.d, L(KIND[b.k]?.[0] || "기타", KIND[b.k]?.[1] || "Other"), floors, district || (""), b.address && b.address!==name ? b.address : "", b.footprintSource==="address-estimate" ? L("주소 기반 추정 외곽","Estimated footprint") : ""].filter(Boolean).join("   ");
    const f = res && res.fact;
    $("card").innerHTML = `<h2>${esc(name)}</h2><div class="sub">${esc(sub)}</div>` +
      (f ? `<div class="fact">${f.gold ? "💡 " : ""}${esc(f.t)}</div>` : "") +
      (res && res.first ? `<div style="color:#1a73e8;font-weight:700">+${10} XP  ${esc(L("처음 와 봤다", "First visit"))}</div>` : "") +
      `<div class="row"><button class="ghost" id="c-close">${esc(L("닫기", "Close"))}</button></div>`;
    $("card").hidden = false; $("c-close").onclick = closeCard;
  }
  function closeCard() { $("card").hidden = true; cardB = null; }
  PRPG.openBuildingCard = openCard; PRPG.closeBuildingCard = closeCard;


 // Escape is owned by the menu adapter so a single key cannot close the card and open the menu.
})();
PRPG.buildingName=b=>String(b.n||b.en||b.d||"").trim();
PRPG.footprintDistance=function(x,z,p){let min=Infinity,inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));min=Math.min(min,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside?0:min};
PRPG.firstBuildingInView=function(x,z,yaw,footprints,max=18){
 const vx=-Math.sin(yaw),vz=-Math.cos(yaw);let closest=max,name="";
 for(const {building,minX,maxX,minZ,maxZ} of footprints){
  if(x<minX-closest||x>maxX+closest||z<minZ-closest||z>maxZ+closest)continue;
  const polygon=building.p||[];
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
   const [ax,az]=polygon[j],[bx,bz]=polygon[i],dx=bx-ax,dz=bz-az,den=vx*dz-vz*dx;
   if(Math.abs(den)<1e-8)continue;
   const t=((ax-x)*dz-(az-z)*dx)/den,u=((ax-x)*vz-(az-z)*vx)/den;
   if(t>=0&&t<closest&&u>=0&&u<=1){closest=t;name=PRPG.buildingName(building);}
  }
 }
 return name;
};
PRPG.initBuildingLabels=function(w){
 const T=THREE,entries=(w.D.b||[]).filter(b=>PRPG.buildingName(b)&&b.p?.length>=3).map(b=>{const c=b.c||[b.p.reduce((s,p)=>s+p[0],0)/b.p.length,b.p.reduce((s,p)=>s+p[1],0)/b.p.length];return {b,c,floors:Number(b.fl)||null,sprite:null}});w.namedBuildings=entries;
 function nearest(max=18){const p=w.avatar.position;let best=null,d=max;for(const e of entries){const dist=PRPG.footprintDistance(p.x,p.z,e.b.p);if(dist<d){d=dist;best=e}}return best}w.nearestBuilding=nearest;
 function make(e){const cv=document.createElement("canvas");cv.width=512;cv.height=80;const ctx=cv.getContext("2d");ctx.font="bold 27px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";const name=PRPG.buildingName(e.b),width=Math.min(490,ctx.measureText(name).width+30);ctx.fillStyle="#ffffffed";ctx.beginPath();ctx.roundRect((512-width)/2,13,width,54,12);ctx.fill();ctx.fillStyle="#26334b";ctx.fillText(name,256,40,460);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const m=new T.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false});const s=new T.Sprite(m);s.scale.set(23,3.6,1);s.position.set(e.c[0],(w.ground?.(...e.c)||0)+(Number(e.b.h)||8)+2,e.c[1]);w.scene.add(s);return s}
 const footprints=entries.map(({b})=>{const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1]);return {building:b,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)}});
 // Gwanak ui-options.js @ 4112853af38250c55cf95aeb461d596e49b2c530: bTick distance filter; retain POSTECH lazy sprites and 14-label budget.
 let last=-Infinity;return t=>{if(t-last<250)return;last=t;const p=w.avatar.position,enabled=w.options?.labels!==false,sorted=entries.map(e=>({e,d:Math.hypot(e.c[0]-p.x,e.c[1]-p.z)})).filter(q=>q.d<=(w.options?.lbNear??220)).sort((a,b)=>a.d-b.d),visible=new Set(enabled?sorted.slice(0,14).map(q=>q.e):[]);
 for(const e of entries){if(visible.has(e)){if(!e.sprite)e.sprite=make(e);e.sprite.visible=true}else if(e.sprite)e.sprite.visible=false}
 const label=document.getElementById("building-near"),name=enabled?PRPG.firstBuildingInView(p.x,p.z,w.view?.yaw||0,footprints,18):"";if(label.textContent!==name)label.textContent=name;};
};
PRPG.initOptions=function(w){
 const d=document.getElementById("game-options"),btn=document.getElementById("settings-open"),quality=document.getElementById("graphics-quality"),labels=document.getElementById("building-labels"),follow=document.getElementById("camera-follow"),range=document.getElementById("camera-distance");
 const DEF={labels:true,lbNear:220};
 const state={quality:"auto",...DEF,follow:true,distance:14,camSens:1,camInvX:false,camInvY:false,calm:false};try{const x=JSON.parse(localStorage.getItem("postech.options.v1")||"{}");if(["auto","low","mid","high"].includes(x.quality))state.quality=x.quality;if(typeof x.labels==="boolean")state.labels=x.labels;if(Number.isFinite(x.lbNear))state.lbNear=Math.max(30,Math.min(300,Math.round(x.lbNear/10)*10));if(typeof x.follow==="boolean")state.follow=x.follow;if(Number.isFinite(x.distance))state.distance=Math.max(4,Math.min(90,x.distance));if(Number.isFinite(x.camSens))state.camSens=Math.max(.3,Math.min(2,Math.round(x.camSens*10)/10));for(const k of ["camInvX","camInvY","calm"])if(typeof x[k]==="boolean")state[k]=x[k]}catch{}
 w.options=state;const save=()=>{try{localStorage.setItem("postech.options.v1",JSON.stringify(state))}catch{}};
 function applyQuality(){const max={auto:1.5,low:.75,mid:1.25,high:2}[state.quality];w.renderer.setPixelRatio(Math.min(devicePixelRatio,max));w.renderer.setSize(innerWidth,innerHeight,false)}
 const distanceValue=document.createElement("span");
 distanceValue.setAttribute("aria-hidden","true");
 range.after(distanceValue);
 function showDistance(){
   distanceValue.textContent=range.value+" m";
   range.setAttribute("aria-valuetext",range.value+"미터");
 }
 quality.value=state.quality;labels.checked=state.labels;follow.checked=state.follow;range.value=state.distance;w.view.dist=state.distance;showDistance();applyQuality();
 quality.onchange=()=>{state.quality=quality.value;applyQuality();save()};labels.onchange=()=>{state.labels=labels.checked;syncLabelRange();save()};follow.onchange=()=>{state.follow=follow.checked;save()};range.oninput=()=>{state.distance=Number(range.value);w.view.dist=state.distance;showDistance();save()};
 // Direct Gwanak ui-options.js @ 4112853af38250c55cf95aeb461d596e49b2c530: original rng template and output binding.
 const rng=(k,t,min,max,step,unit,id)=>`<label class="ui-sl"${id?` id="${id}"`:""}><span>${t}</span><input type="range" min="${min}" max="${max}" step="${step}" data-uor="${k}" data-unit="${unit}"><output></output></label>`;
 labels.closest("label").insertAdjacentHTML("afterend",rng("lbNear","이름표 표시 거리",30,300,10,"m","uo-near"));
 const labelRange=d.querySelector('[data-uor="lbNear"]');
 function syncLabelRange(){labelRange.value=state.lbNear;labelRange.nextElementSibling.textContent=labelRange.value+(labelRange.dataset.unit||"");labelRange.disabled=!state.labels;labelRange.setAttribute("aria-valuetext",labelRange.value+"미터");}
 labelRange.oninput=()=>{state.lbNear=+labelRange.value;syncLabelRange();save();};syncLabelRange();
 // Direct Gwanak ui-options.js @ 3365589be279bdf36c92b5545a6fc77186d2ede6: camK, percentage slider (30–200%) and independent inversion.
 const get=k=>state[k];
 w.camK=()=>{const s=Math.max(0.2,Math.min(3,+get("camSens")||1));return [s*(get("camInvX")?-1:1),s*(get("camInvY")?-1:1)];};
 const sensitivity=document.getElementById("camera-sensitivity"),sensitivityValue=document.getElementById("camera-sensitivity-value"),invX=document.getElementById("camera-invert-x"),invY=document.getElementById("camera-invert-y");
 const syncCamera=()=>{sensitivity.value=Math.round(state.camSens*100);sensitivityValue.textContent=sensitivity.value+"%";sensitivity.setAttribute("aria-valuetext",sensitivity.value+"%");invX.checked=state.camInvX;invY.checked=state.camInvY;};
 sensitivity.oninput=()=>{state.camSens=Number(sensitivity.value)/100;syncCamera();save();};
 invX.onchange=()=>{state.camInvX=invX.checked;save();};invY.onchange=()=>{state.camInvY=invY.checked;save();};syncCamera();
 // Direct Gwanak ui-options.js @ 002399b8584ee6025a992250523c5cc288b3cde1: EXT.minimap. Panels retains per-device persisted state.
 const T=(f,d)=>{try{const v=f();return v===undefined||v===null?d:v;}catch(_){return d;}};
 const EXT={
  minimap:{get:()=>T(()=>!Panels.list().find(p=>p.id==="mini").closed,true),set:v=>{const p=T(()=>Panels.get("mini"),null);if(p)v?p.open():p.close();}},
 };
 const minimap=document.getElementById("minimap-visible");
 const syncMinimap=()=>{minimap.checked=EXT.minimap.get();};
 minimap.onchange=()=>{EXT.minimap.set(minimap.checked);syncMinimap();};
 window.Panels?.on("change",syncMinimap);
 // Gwanak ui-options.js @ c67116c3e2ddea3eeea3a8bdf5225efa08dd3125: section jump navigation.
 // Native POSTECH dialog adapter: map only to existing sections and honor reduced motion.
 const L=(ko,en)=>ko;
 // Direct Gwanak ui-options.js blob c5c27a39b7ffa47e6e390e491922d4b3958e2a1d: chk("calm", ...); ui.js blob 454c580d51516a60fe04de6281f43a90b00bae74: setA11y body class.
 // POSTECH uses the already-imported ui-polish CSS; camera shake/flashing are not part of this option.
 const chk=(k,t)=>`<label class="ui-chk"><input type="checkbox" data-uo="${k}"> ${t}</label>`;
 invY.closest("label").insertAdjacentHTML("afterend",chk("calm",L("창 애니메이션 줄이기","Reduce window animations")));
 const calm=d.querySelector('[data-uo="calm"]');
 const applyCalm=()=>{const B=document.body;if(!B)return;B.classList.toggle("ui-calm",!!state.calm);};
 calm.checked=state.calm;applyCalm();calm.onchange=()=>{state.calm=calm.checked;applyCalm();save();};
 // Gwanak ui-options.js blob c5c27a39b7ffa47e6e390e491922d4b3958e2a1d: dispHTML / bind dispdef.
 // Only reset implemented label settings and the real Panels minimap; keep quality, camera and environment.
 minimap.closest("label").insertAdjacentHTML("afterend",`<p class="note"><button type="button" data-uoa="dispdef">${L("표시 기본값","Display defaults")}</button></p>`);
 const defaults=d.querySelector('[data-uoa="dispdef"]');
 defaults.title="건물 이름표·거리와 미니맵 초기화";
 defaults.onclick=()=>{for(const k in DEF)state[k]=DEF[k];EXT.minimap.set(true);labels.checked=state.labels;syncLabelRange();syncMinimap();save();};
 const nav=document.createElement("nav");nav.className="uo-nav";nav.setAttribute("aria-label",L("설정 칸 바로가기","Jump to settings section"));
 const jumps=[["🖥",L("화면","Graphics"),()=>quality.closest("section")],["🎥",L("카메라","Camera"),()=>range.closest("section")],["🌤",L("환경","Environment"),()=>document.getElementById("season-mode").closest("section")]];
 for(const [i,n,f] of jumps){const b=document.createElement("button");b.type="button";b.textContent=i+" "+n;b.onclick=()=>{const el=f();if(el)el.scrollIntoView({block:"start",behavior:(document.body.classList.contains("ui-calm")||matchMedia("(prefers-reduced-motion: reduce)").matches)?"auto":"smooth"});};nav.appendChild(b);}
 d.insertBefore(nav,quality.closest("section"));
 // Direct Gwanak ui-options.js (blob c5c27a39b7ffa47e6e390e491922d4b3958e2a1d): convHTML / bind keys action.
 // POSTECH already has the real help sheet on hx-help; close the native dialog before opening it.
 calm.closest("label").insertAdjacentHTML("afterend",`<div class="uo-row"><button type="button" data-uoa="keys">⌨️ ${L("단축키 보기","Shortcuts")}</button></div>`);
 d.querySelector('[data-uoa="keys"]').onclick=()=>{const help=document.getElementById("hx-help");if(!help)return;d.close();help.click();};
 // Direct Gwanak ui-polish.js blob 65998d631e4a58a8bc6d821187716f3f2934ac39: settingsHook UI layout section and Panels handlers.
 // Native POSTECH dialog adapter: help already exists; use the same Panels instance as the dock.
 if(window.Panels){
  const layout=document.createElement("section");layout.innerHTML=`<h3>UI 배치</h3><div class="hx-row"><button type="button" data-a="edit" class="pri">✥ UI 배치 편집 (F2)</button><label class="ui-chk"><input type="checkbox" data-a="lock"> 배치 잠금</label><button type="button" data-a="reset">↺ 배치 초기화</button></div><p class="note">패널(상태판, 미니맵, 목표, 채팅, 행동 버튼)을 끌어서 옮기고 지원하는 패널은 — 로 접을 수 있어요. 배치는 컴퓨터와 휴대폰에 따로 저장돼요.</p>`;
  const lk=layout.querySelector('[data-a="lock"]');const syncL=()=>{lk.checked=!!Panels.locked;};syncL();
  layout.querySelector('[data-a="edit"]').onclick=()=>{d.close();Panels.edit(true);};
  lk.onchange=()=>{Panels.lock(lk.checked);};Panels.on("change",syncL);
  layout.querySelector('[data-a="reset"]').onclick=()=>{Panels.resetAll();};
  d.insertBefore(layout,d.querySelector("form[method=dialog]"));
 }
 function open(){PRPG.keys.clear();range.value=w.view.dist;showDistance();syncMinimap();d.showModal()}btn.onclick=open;addEventListener("keydown",e=>{const t=e.target;if(e.isComposing||t?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName))return;if(e.code==="KeyO"&&!e.repeat&&!document.querySelector("dialog[open]"))open()}); // Opening/focus already clears input; a queued close event must not clear a new movement press.
};