/* Original Gwanak ui-polish.js dock and mini-map shell, adapted to POSTECH capabilities (a58d442588db098b307e39819497ffcd7a21982c). */
PRPG.initGwanakPolish=function(w){
 // Gwanak index.html @ 3365589be279bdf36c92b5545a6fc77186d2ede6: enableTouch, initial capability check and first touch.
 // Keep POSTECH-specific class so imported donor hint rules remain unchanged.
 const enableTouch=()=>document.body.classList.add("postech-touch");
 if(matchMedia("(pointer: coarse)").matches||navigator.maxTouchPoints>0)enableTouch();
 addEventListener("touchstart",enableTouch,{passive:true,once:true});
 const updateRideControls=PRPG.installSharedRideControls(w);
 const $=id=>document.getElementById(id),click=id=>{const b=$(id);if(b){b.click();return true}return false},snd=()=>{};
 function overlay(id,title,items){let el=$(id);if(el)el.remove();el=document.createElement("div");el.id=id;el.className="ui-ov";el.setAttribute("role","dialog");el.setAttribute("aria-label",title);const sheet=document.createElement("div");sheet.className="ui-sheet";sheet.style.width="min(420px,100%)";const head=document.createElement("div");head.className="ui-head";const h=document.createElement("h2");h.textContent=title;const x=document.createElement("button");x.type="button";x.className="ui-x";x.setAttribute("aria-label","닫기");x.textContent="✕";x.onclick=()=>el.remove();head.append(h,x);const body=document.createElement("div");body.className="ui-body";for(const [label,fn] of items){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>{el.remove();fn()};body.append(b)}sheet.append(head,body);el.append(sheet);el.onclick=e=>{if(e.target===el)el.remove()};document.body.append(el)}
 function more(){overlay("hx-more-ov","더보기",[["⚙ 설정",()=>click("settings-open")],["🎥 시점 변경 (V)",()=>click("view-mode")],["📒 탐험 수첩",()=>click("quest-open")],["🔬 연구실 미니게임",()=>click("research-open")],["🌐 함께하기",()=>click("b-multi")],["💬 채팅",openChat],["📋 생활",()=>click("sideToggle")],["✥ UI 배치 편집 (F2)",()=>window.Panels?.edit(true)],["↺ UI 배치 초기화",()=>window.Panels?.resetAll()],["💌 개발자 편지",()=>click("letter-open")],["💡 건의함",()=>window.open("https://github.com/yj-yu/postech-rpg/issues/new","_blank","noopener")]])}
 // Gwanak ui-polish.js @ 4aa3b18a96a00ee575c50075bc2ca1ae2c8d2cfa: original help sheet, hx-keys sections and dl markup.
 // POSTECH: keep unique overlay id (hx-help is already the dock button), list only implemented controls.
 const K=(...k)=>k.map(x=>`<kbd>${x}</kbd>`).join(" ");
 let helpEl=null,helpFocus=null;
 function closeHelp(){if(!helpEl)return;helpEl.remove();helpEl=null;if(helpFocus?.isConnected&&helpFocus.getClientRects().length)helpFocus.focus();helpFocus=null;}
 function help(){
  if(helpEl){closeHelp();return}
  if(document.querySelector("dialog[open]")||w.uiPaused)return;
  PRPG.keys.clear();helpFocus=document.activeElement;
  helpEl=document.createElement("div");helpEl.id="hx-help-ov";helpEl.className="ui-ov";helpEl.setAttribute("role","dialog");helpEl.setAttribute("aria-label","단축키 도움말");
  const g=[["🚶 움직이기",[[K("W","A","S","D"),"걷기 (방향키도 됨)"],[K("Shift"),"달리기 (누르고 있기)"],["드래그, 휠","시점 돌리기, 거리"]]],
    ["🖐 행동",[[K("E"),"상호작용 / 승하차"],[K("W/S","A/D","Space"),"가속과 후진, 조향, 제동"],[K("V"),"시점 변경"]]],
    ["📒 창",[[K("Tab"),"게임 메뉴"],[K("Q"),"퀘스트"],[K("C"),"캐릭터"],[K("M"),"캠퍼스 지도"],[K("O"),"설정"]]],
    ["⏱ 시간",[[K("[")+" "+K("]"),"게임 시계 느리게, 빠르게"],[K("0"),"정지, 재생"]]],
    ["🖥 화면",[[K("F2"),"UI 배치 편집(패널 옮기기)"],[K("?","F1"),"이 도움말"],[K("Esc"),"도움말 닫기"]]]];
  helpEl.innerHTML=`<div class="ui-sheet"><div class="ui-head"><h2>⌨️ 조작 한눈에</h2><span class="sp"></span><button type="button" class="ui-x" aria-label="닫기">✕</button></div><div class="ui-body">
      <div class="hx-keys">${g.map(([h,rows])=>`<section><h3>${h}</h3><dl>${rows.map(r=>`<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join("")}</dl></section>`).join("")}</div>
      <section><h3>📱 휴대폰</h3><p class="note" style="font-size:12.5px">왼쪽 아래 조이스틱으로 걷기, 오른쪽 승하차 버튼으로 상호작용, 아래 줄에서 메뉴와 설정을 열 수 있어요. 드래그로 시점을 돌리고 두 손가락으로 확대</p></section></div></div>`;
  document.body.appendChild(helpEl);helpEl.addEventListener("click",e=>{if(e.target===helpEl)closeHelp();});helpEl.querySelector(".ui-x").onclick=closeHelp;
  helpEl.querySelector(".ui-x").focus();
 }
 // Gwanak ui-polish.js @ f1ef1c1279b69762f1bd2ad1b1f91867cdb7c111: original typing guard and ?, F1 help shortcut.
 const typing=t=>t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);
 // Prevent the underlying global menu/movement shortcuts from reacting while this sheet is open.
 addEventListener("keydown",e=>{
  if((e.key==="?"||e.key==="F1")&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&!typing(e.target)&&!e.repeat&&!document.querySelector("dialog[open]")&&!w.uiPaused&&!window.Panels?.editing){e.preventDefault();e.stopImmediatePropagation();help();return;}
  if(!helpEl)return;
  e.stopImmediatePropagation();
  if(e.code==="Escape"){e.preventDefault();closeHelp();}
  else if(e.code==="Tab"){e.preventDefault();helpEl.querySelector(".ui-x").focus();}
  else if(!["Enter","Space","ArrowUp","ArrowDown","PageUp","PageDown","Home","End"].includes(e.code))e.preventDefault();
 },true);
// Gwanak ui-polish.js (blob 5fdcad3f271af8433ed9d387862632d08a063c41): original quest toggle.
function openQuests(){const GM=window.GameMenu;if(!GM)return;if(GM.isOpen&&GM.tab==="quests")GM.close();else GM.open("quests");}
function buildBar(){if($("hx-bar"))return;const bar=document.createElement("nav");bar.id="hx-bar";bar.setAttribute("aria-label","행동 버튼");
  const items=[
    ["hx-menu","☰","메뉴","Tab",()=>window.GameMenu.open("char"),"게임 메뉴"],
    ["hx-map","🗺️","지도","M",()=>window.__ui.openMap(),"캠퍼스 지도"],
    ["hx-quest","📜","퀘스트","Q",openQuests,"퀘스트 수첩"],
    ["hx-char","🎓","캐릭터","C",()=>window.GameMenu.open("char"),"캐릭터 정보"],
    ["hx-life","📅","생활","",()=>click("sideToggle"),"캠퍼스 생활"],
    ["hx-multi","🌐","함께하기","",()=>click("b-multi"),"멀티플레이 로비"],
    ["hx-side","📒","수첩","",()=>click("quest-open"),"탐험 수첩"],
    ["hx-more","⋯","더보기","",()=>more(),"모든 기능과 설정"],
    ["hx-help","？","도움말","F1",()=>help(),"단축키 도움말"]];
  for(const [id,i,n,k,fn,tip] of items){const b=document.createElement("button");b.type="button";b.id=id;b.title=tip+(k?` (${k})`:"");b.setAttribute("aria-label",n+(k?`, 단축키 ${k}`:""));
    b.innerHTML=`<span class="i" aria-hidden="true">${i}</span><span>${n}</span>${k?`<kbd>${k}</kbd>`:""}`;b.onclick=()=>{snd("click");fn();};if(id==="hx-side"||id==="hx-help"||id==="hx-bag")b.classList.add("hx-desk");/* 휴대폰은 자리가 좁아 🎒 가방(☰ 메뉴, 더보기에도 있음), 수첩, 도움말을 더보기로 */bar.appendChild(b);}
  document.body.appendChild(bar);
  if(window.Panels)Panels.make(bar,{id:"bar",title:"행동 버튼",icon:"⌨️",handle:(()=>{const g=document.createElement("span");g.className="pn-grip";g.textContent="⠿";g.title="끌어서 옮기기";bar.prepend(g);return g;})(),min:false,close:false});}


function buildMini(){const mini=$("mini");if(!mini||$("pn-mini"))return;const box=document.createElement("div");box.id="pn-mini";box.className="panel";box.setAttribute("aria-label","미니맵과 시계");
  box.innerHTML=`<div class="mh"><span class="clk" id="hx-clk">--:--</span><span class="dy" id="hx-day"></span><span class="msp"><button type="button" id="hx-settings" aria-label="설정">⚙</button><button type="button" id="hx-online" aria-label="함께하기">🌐</button></span></div><span class="msp" id="hx-msp" aria-label="게임 속도"><button type="button" data-s="spDn" title="느리게 ([)" aria-label="게임 속도 느리게">◀</button><button type="button" data-s="spv" class="on" title="게임 속도, 누르면 ×1" aria-label="게임 속도 ×1로">×1</button><button type="button" data-s="spUp" title="빠르게 (])" aria-label="게임 속도 빠르게">▶</button></span><div class="mb"><span class="mtag">지도 M</span><div class="mz"><button type="button" data-z="in" aria-label="가까이" title="카메라 가까이">＋</button><button type="button" data-z="out" aria-label="멀리" title="카메라 멀리">－</button></div></div>`;
  document.body.appendChild(box);box.querySelector(".mb").prepend(mini);$("hx-settings").onclick=()=>click("settings-open");$("hx-online").onclick=()=>click("b-multi");
  box.querySelector('[data-z="in"]').onclick=e=>{e.stopPropagation();w.view.dist=Math.max(4,w.view.dist/1.15);};box.querySelector('[data-z="out"]').onclick=e=>{e.stopPropagation();w.view.dist=Math.min(90,w.view.dist*1.15);};
  // Gwanak ui-polish.js @ 4aa3b18a96a00ee575c50075bc2ca1ae2c8d2cfa: original mini speed markup, mspBind and spSync.
  // POSTECH: preserve gear/lobby header; mirror the existing authority-controlled clock buttons.
  function mspBind(){const w=$("hx-msp");if(!w||w.dataset.b)return;w.dataset.b=1;w.querySelectorAll("[data-s]").forEach(b=>b.onclick=e=>{e.stopPropagation();click(b.dataset.s);setTimeout(spSync,30);});}
  function spSync(){mspBind();const v=$("spv"),m=document.querySelector('#hx-msp [data-s="spv"]');if(v&&m&&m.textContent!==v.textContent)m.textContent=v.textContent;for(const b of $("hx-msp").querySelectorAll("[data-s]")){const src=$(b.dataset.s);b.disabled=src.disabled;b.classList.toggle("on",src.classList.contains("on"));}}
  const speedObserver=new MutationObserver(spSync);for(const id of ["spDn","spv","spUp"])speedObserver.observe($(id),{attributes:true,attributeFilter:["disabled","class"],childList:true,characterData:true,subtree:true});spSync();
  if(window.Notify){const b=Notify.bellBtn();box.querySelector(".mh").appendChild(b);}
  // 시계는 본체가 #clock/#day 글자를 바꿀 때만 따라 바꾼다
  const tag=box.querySelector(".mtag");const sync=()=>{const c=$("clock"),d=$("day");if(c&&$("hx-clk").textContent!==c.textContent)$("hx-clk").textContent=c.textContent;if(d){const t=d.textContent+", 지도 M";if(tag.textContent!==t)tag.textContent=t;$("hx-clk").title=d.textContent;}};sync();
  const mo=new MutationObserver(sync);for(const id of ["clock","day"]){const el=$(id);if(el)mo.observe(el,{childList:true,characterData:true,subtree:true});}
  if(window.Panels)Panels.make(box,{id:"mini",title:"미니맵",icon:"🗺️",handle:box.querySelector(".mh"),min:true,close:true});
  const rb=()=>{const r=box.getBoundingClientRect();if(!box.classList.contains("pn-closed")&&r.height<80&&!box.classList.contains("pn-min"))return;const v=box.classList.contains("pn-closed")||!r.height?10:Math.round(r.bottom);document.documentElement.style.setProperty("--hud-right-b",v+"px");};
  if(window.ResizeObserver)new ResizeObserver(rb).observe(box);rb();if(window.Panels)Panels.on("change",()=>setTimeout(rb,0));addEventListener("resize",rb);setInterval(rb,2000);}


 const hud=$("hud"),head=hud.querySelector("h1").parentElement;head.id="hx-hudhead";
 const tracker=document.createElement("section");tracker.id="qn-tracker";tracker.className="panel";tracker.innerHTML='<div class="qh"><b>🎯 목표</b></div><div id="postech-target-list"></div>';document.body.append(tracker);
 const quest=$("quest");quest.hidden=true; // keep original summary node and module contract
 buildBar();buildMini();
 const mv=document.createElement("div");mv.id="hx-move";for(const [id,i,n,k,fn] of [["hx-vh","🚗","승하차","E",()=>click("action")],["hx-view","🎥","시점","V",()=>click("view-mode")],["hx-settings-move","⚙","설정","O",()=>click("settings-open")]]){const b=document.createElement("button");b.className="hx-r";b.id=id;b.title=n;b.setAttribute("aria-label",n);b.innerHTML=i+'<kbd>'+k+'</kbd><span class="tip">'+n+'</span>';b.onclick=fn;mv.append(b)}document.body.append(mv);
 const suggest=document.createElement("div");suggest.id="hx-sug";suggest.innerHTML='<button type="button" class="hx-r" title="건의함" aria-label="건의함">💡</button>';suggest.firstChild.onclick=()=>window.open("https://github.com/yj-yu/postech-rpg/issues/new","_blank","noopener");document.body.append(suggest);
 const chat=document.createElement("section");chat.id="net-box";chat.className="panel";chat.innerHTML='<div class="ui-chathead"><b>💬 채팅</b> <button type="button" id="hx-chat-join">함께하기</button> <button type="button" id="hx-chat-fold" aria-label="채팅 접기/펼치기">−</button></div><div class="postech-chat-body"></div>';document.body.append(chat);chat.querySelector(".postech-chat-body").append($("mp-chat-log"),$("mp-chat-form"));// Gwanak ui-phone.js @ f1ef1c1279b69762f1bd2ad1b1f91867cdb7c111, chat(false): blur the original input before closing.
 const blurChat=()=>{const i=$("mp-chat");if(i)i.blur();};
 let chatFocusGeneration=0;
 // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2, render(): lg.scrollTop=lg.scrollHeight.
 // The existing POSTECH log can receive messages while its parent is display:none.
 const scrollChatEnd=()=>{const lg=$("mp-chat-log");lg.scrollTop=lg.scrollHeight;};
 const foldChat=()=>{chatFocusGeneration++;blurChat();chat.classList.add("chat-fold");};
 // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2, .go: close the phone sheet before opening the lobby.
 $("hx-chat-join").onclick=()=>{if(isOn())foldChat();else blurChat();click("b-multi");};$("hx-chat-fold").onclick=()=>{if(chat.classList.contains("chat-fold")){chat.classList.remove("chat-fold");scrollChatEnd();}else foldChat();};if(matchMedia("(max-width:760px)").matches)chat.classList.add("chat-fold");
 if(window.Panels){Panels.make(hud,{id:"hud",title:"상태판",icon:"📊",handle:head,min:true,close:false,defMin:{desk:false,phone:true},followSize:true});Panels.make(tracker,{id:"tracker",title:"목표",icon:"🎯",handle:tracker.querySelector(".qh"),min:true,close:true,defMin:{desk:false,phone:true}});Panels.make(chat,{id:"chat",title:"채팅",icon:"💬",handle:chat.querySelector(".ui-chathead"),min:false,close:true,onClose:blurChat})}
 // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2: buildChat, badge and hookNet; use the real POSTECH chat log.
 const L=(ko,en)=>ko;
 // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2, render(): show the offline explanation until authenticated.
 // Keep the existing POSTECH form and real lobby button (including its disabled send state).
 const offlineHint=document.createElement("p");offlineHint.className="postech-chat-offline";offlineHint.textContent=L("함께하기에 들어가면 같은 채널 학생들과 채팅할 수 있어요.","Join Play Together to chat with students on your channel.");
 chat.querySelector(".postech-chat-body").prepend(offlineHint);
 let btn=null,pv=null,pvT=0,unread=0;
 function buildChat(){if(btn)return;
  btn=document.createElement("button");btn.type="button";btn.id="ph-chatbtn";btn.setAttribute("aria-label",L("채팅 열기","Open chat"));btn.title=L("채팅","Chat");btn.innerHTML=`<span aria-hidden="true">💬</span><span class="nb"></span>`;
  btn.setAttribute("aria-controls","net-box");
  btn.onclick=openChat;document.body.appendChild(btn);
  // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2: buildChat / preview.
  // Native button uses the same existing chat action, with no second log or network subscription.
  pv=document.createElement("button");pv.type="button";pv.id="ph-chatpv";pv.hidden=true;
  pv.setAttribute("aria-label",L("채팅 열기","Open chat"));pv.setAttribute("aria-controls","net-box");
  pv.onclick=openChat;document.body.appendChild(pv);
 }
 buildChat();
 function badge(){if(!btn)return;const online=!!w.multiplayer?.you;btn.querySelector(".nb").textContent=unread?String(unread):"";btn.classList.toggle("off",!online);offlineHint.hidden=online;$("mp-chat-log").dataset.empty=online?L("아직 대화가 없어요. 먼저 인사해 볼까요?","No messages yet. Why not say hi first?"):L("아직 대화가 없어요.","No messages yet.");btn.setAttribute("aria-label",L("채팅 열기","Open chat")+(unread?` (${unread})`:""));}
 badge();
 const hidePreview=()=>{clearTimeout(pvT);pv.hidden=true;pv.replaceChildren();};
 // Donor preview(): last three rows and a six-second lifetime. Adapt to the already
 // escaped, blocked-user-filtered DOM log instead of interpolating remote HTML or IDs.
 function preview(){if(!pv||!isOn())return;const last=[...$("mp-chat-log").children].filter(row=>!row.hidden).slice(-3);if(!last.length){hidePreview();return;}
  pv.replaceChildren(...last.map(row=>{const line=document.createElement("span");line.className=row.className;line.append(...[...row.childNodes].map(n=>n.cloneNode(true)));return line;}));
  layoutChatShortcut();pv.hidden=false;clearTimeout(pvT);pvT=setTimeout(hidePreview,6000);
 }
 const resetUnread=()=>{unread=0;badge();hidePreview();};
 $("mp-chat-log").addEventListener("postech-chat-reset",resetUnread);
 // The v4 block handler hides existing rows in place; never retain their cloned text.
 new MutationObserver(records=>{if(records.some(record=>record.target.parentElement===$("mp-chat-log")&&record.target.hidden))hidePreview();}).observe($("mp-chat-log"),{subtree:true,attributes:true,attributeFilter:["hidden"]});
 $("mp-chat-log").addEventListener("postech-chat-incoming",()=>{
  if(!isOn()||btn.getAttribute("aria-expanded")==="true")return;
  unread=Math.min(99,unread+1);badge();preview();
 });
 // Gwanak ui-phone.js (blob b49924e649dcdc4987b3600eadb317de8e3a1be2), chat(open):
 // btn.setAttribute("aria-expanded",String(!!open)). POSTECH has multiple existing open/close paths;
 // derive the donor's expanded state from the real shared chat panel rather than a second state flag.
 function syncChatExpanded(){
  const unfolded=!chat.hidden&&!chat.classList.contains("chat-fold")&&!chat.classList.contains("pn-closed")&&!chat.classList.contains("pn-min");
  const open=unfolded&&chat.classList.contains("chat-requested");
  btn.setAttribute("aria-expanded",String(!!open));
  if(open)resetUnread();
  // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2: .x uses ✕ and L("채팅 닫기","Close chat").
  // The shared POSTECH control remains a disclosure button on desktop.
  const fold=$("hx-chat-fold"),phone=window.Panels?.device()==="phone";
  fold.setAttribute("aria-expanded",String(!!unfolded));
  fold.textContent=unfolded?(phone?"✕":"−"):"+";
  fold.setAttribute("aria-label",unfolded?(phone?L("채팅 닫기","Close chat"):L("채팅 접기","Collapse chat")):L("채팅 열기","Open chat"));
 }
 chat.querySelector(".postech-chat-body").id="postech-chat-body";
 $("hx-chat-fold").setAttribute("aria-controls","postech-chat-body");
 new MutationObserver(syncChatExpanded).observe(chat,{attributes:true,attributeFilter:["class","hidden"]});
 syncChatExpanded();
 addEventListener("resize",()=>{syncChatExpanded();if(!isOn())hidePreview();});
 // Gwanak ui-phone.js @ 4aa3b18a96a00ee575c50075bc2ca1ae2c8d2cfa: keep the keyboard up when sending.
 // Reuse the existing POSTECH form submit handler; only suppress pointer focus transfer while composing.
 const chatInput=$("mp-chat"),send=$("mp-chat-send");chatInput.setAttribute("enterkeyhint","send");
 // Gwanak ui-phone.js b49924e649dcdc4987b3600eadb317de8e3a1be2, buildChat/render: original input hints and empty text; keep the single POSTECH form and transport.
 chatInput.setAttribute("autocomplete","off");chatInput.setAttribute("placeholder",L("말하기","Say something"));chatInput.setAttribute("aria-label",L("말하기","Say something"));$("mp-scope").setAttribute("aria-label",L("채팅 범위","Chat range"));
 send.addEventListener("pointerdown",e=>{if(document.activeElement===chatInput)e.preventDefault();});
 // Gwanak ui-phone.js @ 4aa3b18a96a00ee575c50075bc2ca1ae2c8d2cfa: original visualViewport keyboard inset and focus recovery.
 // POSTECH adapter: focus-scroll the existing chat, native lobby and real campus map search.
 const isOn=()=>window.Panels?.device()==="phone";
 // Gwanak ui-phone.js @ 701a8599294798319ec997f2c26b587b4f870287, chat(true):
 // if(online())setTimeout(()=>{try{chatEl.querySelector(".in input").focus({preventScroll:true});}catch(_){}},120);
 // POSTECH uses the existing authenticated session, single form and shared panel.
 function openChat(){
  const generation=++chatFocusGeneration,previous=document.activeElement;
  hidePreview();
  chat.hidden=false;chat.classList.add("chat-requested");chat.classList.remove("chat-fold");window.Panels?.get("chat")?.open();scrollChatEnd();
  if(isOn()&&w.multiplayer?.you&&!send.disabled)setTimeout(()=>{
   if(generation!==chatFocusGeneration||!isOn()||!w.multiplayer?.you||send.disabled||
     btn.getAttribute("aria-expanded")!=="true"||!chatInput.getClientRects().length||
     document.querySelector("dialog[open],#gm-menu,#hx-help-ov,#hx-more-ov")||
     (document.activeElement!==previous&&document.activeElement!==document.body))return;
   try{chatInput.focus({preventScroll:true});}catch(_){}
  },120);
 }
 window.__ui.openChat=openChat;
 // Adapt donor Escape-to-close to the existing form; do not consume an IME composition Escape.
 chatInput.addEventListener("keydown",e=>{if(isOn()&&e.key==="Escape"&&!e.isComposing&&e.keyCode!==229&&chat.classList.contains("chat-requested")&&!chat.classList.contains("chat-fold")){e.stopPropagation();e.preventDefault();foldChat();}});
 function kb(){const v=window.visualViewport;let h=0;if(v)h=Math.max(0,Math.round(innerHeight-v.height-v.offsetTop));document.documentElement.style.setProperty("--ui-kb",h+"px");}
 if(window.visualViewport){visualViewport.addEventListener("resize",kb);visualViewport.addEventListener("scroll",kb);}
 document.addEventListener("focusin",e=>{if(!isOn())return;const t=e.target;if(!t||!t.closest("#net-box,#multiplayer[open],#ui-map")||!/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;kb();setTimeout(()=>{kb();if(!isOn()||document.activeElement!==t||!t.getClientRects().length)return;try{t.scrollIntoView({block:"nearest"});}catch(_){}},350);});
 kb();

 // Gwanak ui-phone.js @ f5e0367e943ad9b365d55ac5fa49f749eb8b82c9, tick():
 // const cb=$("ph-chatbtn");if(cb&&joy){const bt=Math.round(H-joy.top+12);cb.style.bottom=bt+"px";}
 // POSTECH uses #touch as the real joystick and keeps its existing minimum safe-area offset.
 function layoutChatShortcut(){
  const joy=$("touch"),r=isOn()&&joy?.getClientRects().length&&getComputedStyle(joy).visibility!=="hidden"?joy.getBoundingClientRect():null;
  const bottom=r&&r.height?Math.max(0,Math.round(innerHeight-r.top+12))+"px":"";
  const style=document.body.style,key="--postech-chat-pad-bottom";
  if(style.getPropertyValue(key)!==bottom){if(bottom)style.setProperty(key,bottom);else style.removeProperty(key);}
  // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2, tick():
  // let lb=cbr?Math.round(H-cbr.top+8):200; ... if(pv)setS(pv,{bottom:lb});
  // POSTECH has no separate nearby-student panel; stack above the real shortcut in portrait.
  const cbr=isOn()&&btn?.getClientRects().length?btn.getBoundingClientRect():null;
  const previewBottom=cbr?.height?Math.max(0,Math.round(innerHeight-cbr.top+8))+"px":"";
  const previewKey="--postech-chat-preview-bottom";
  if(style.getPropertyValue(previewKey)!==previewBottom){if(previewBottom)style.setProperty(previewKey,previewBottom);else style.removeProperty(previewKey);}
 }
 if(window.ResizeObserver){const chatLayoutObserver=new ResizeObserver(layoutChatShortcut);chatLayoutObserver.observe($("touch"));chatLayoutObserver.observe($("hx-bar"));}
 addEventListener("resize",layoutChatShortcut);layoutChatShortcut();

 // Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2, long-press tooltip (450ms, 12px).
 // POSTECH: only discrete, existing buttons, not movement/hold controls or panel editing.
 const LP_SEL="#hx-bar>button,#ph-chatbtn,#pn-mini button:not(.pn-minb):not(.pn-xb),#hx-sug .hx-r";
 let lp=null,tipEl=null,skipClick=null,tipTimer=0;
 function tipOf(b){let t=b.getAttribute("aria-label")||b.title||"";const s=b.querySelector(".tip");if(s&&s.textContent.trim())t=s.textContent.trim();return t||(b.textContent||"").trim();}
 function showTip(b){const t=tipOf(b);if(!t)return;if(!tipEl){tipEl=document.createElement("div");tipEl.id="ph-tip";tipEl.setAttribute("role","tooltip");document.body.appendChild(tipEl);}
   tipEl.textContent=t;tipEl.hidden=false;const r=b.getBoundingClientRect(),w=tipEl.offsetWidth,h=tipEl.offsetHeight;
   let x=r.left+r.width/2-w/2,y=r.top-h-10;if(y<8)y=r.bottom+10;x=Math.max(8,Math.min(innerWidth-w-8,x));tipEl.style.left=x+"px";tipEl.style.top=y+"px";
   try{navigator.vibrate&&navigator.vibrate(12);}catch(_){}}
 function hideTip(){if(tipEl)tipEl.hidden=true;}
 function cancelHold(){if(lp)clearTimeout(lp.t);lp=null;clearTimeout(tipTimer);hideTip();}
 document.addEventListener("pointerdown",e=>{
  skipClick=null;
  if(lp){cancelHold();return;}
  clearTimeout(tipTimer);hideTip();
  if(!isOn()||e.pointerType==="mouse"||!e.isPrimary||window.Panels?.editing)return;
  const b=e.target.closest?.(LP_SEL);if(!b||b.disabled)return;
  const hold={b,x:e.clientX,y:e.clientY,id:e.pointerId,shown:false,t:0};
  lp=hold;hold.t=setTimeout(()=>{if(lp===hold&&b.isConnected&&b.getClientRects().length&&isOn()){hold.shown=true;showTip(b);}},450);
 },true);
 document.addEventListener("pointermove",e=>{
  if(lp&&e.pointerId===lp.id&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>12){if(lp.shown){clearTimeout(lp.t);hideTip();}else cancelHold();}
 },true);
 document.addEventListener("pointerup",e=>{
  if(!lp||e.pointerId!==lp.id)return;
  clearTimeout(lp.t);
  if(lp.shown){skipClick={b:lp.b,until:performance.now()+400};tipTimer=setTimeout(hideTip,900);}
  lp=null;
 },true);
 document.addEventListener("pointercancel",e=>{if(lp&&e.pointerId===lp.id)cancelHold();},true);
 // Suppress only the released long-press button, never a later independent tap or keyboard activation.
 document.addEventListener("click",e=>{
  if(skipClick&&performance.now()<=skipClick.until&&e.detail!==0&&skipClick.b.contains(e.target)){skipClick=null;e.stopImmediatePropagation();e.preventDefault();}
 },true);
 document.addEventListener("contextmenu",e=>{if(isOn()&&e.target.closest?.(LP_SEL))e.preventDefault();},true);
 addEventListener("blur",()=>{skipClick=null;cancelHold();});
 addEventListener("resize",()=>{skipClick=null;cancelHold();});
 document.addEventListener("visibilitychange",()=>{if(document.hidden){skipClick=null;cancelHold();}});

 addEventListener("keydown",e=>{if(e.code==="Escape")$("hx-more-ov")?.remove()});
 let sig="",last=-Infinity;return t=>{updateRideControls();if(t-last<400)return;last=t;layoutChatShortcut();const v=PRPG.getVisited(),qs=PRPG.worldQuestProgress(w,v),next=qs.filter(q=>!q.complete&&!q.blocked).slice(0,3),k=next.map(q=>q.name+q.count).join("|");if(k!==sig){sig=k;const list=$("postech-target-list");list.replaceChildren();for(const [i,q] of next.entries()){const row=document.createElement("div");row.className="qr"+(i===0?" on":"");const ic=document.createElement("span");ic.className="ic";ic.textContent="📖";const tx=document.createElement("div");tx.className="tx";const title=document.createElement("div");title.className="t";title.textContent=q.name;const sub=document.createElement("div");sub.className="s";sub.textContent=q.story;const count=document.createElement("div");count.className="m";count.textContent=q.count+"/"+q.places.length+" · "+q.reward+" XP";tx.append(title,sub,count);const b=document.createElement("button");b.className="go";b.textContent="▶";b.onclick=()=>window.GameMenu.open("quests");row.append(ic,tx,b);list.append(row)}if(!next.length)list.textContent=qs.some(q=>q.blocked)?"현재 방문 가능한 탐험 목표 완료 · 추가 장소 준비 중":"탐험 목표 완료"}}
};
// Gwanak vehicles.js @ cf860ea41a9c9d088c0c49df9fe13c69fdb3938f (nearby, passengerAvailable, toggleNearby, actionLabel).
// Parking-only adapter: no take/theft, taxi, owned or traffic actions are supported.
PRPG.sharedRideAction=function(w,rides=w.multiplayer?.rides,p=w.avatar.position){
 if(!rides?.enabled()||w.uiPaused||rides.recovering())return null;
 if(w.activeVehicle)return rides.mine()?{op:"leave",label:"차에서 내리기"}:null;
 let best=null,dist=4.8;
 const candidates=new Map([...rides.parked(),...rides.cars()].map(c=>[c.id,c]));
 for(const c of candidates.values()){
  const spec=window.FleetSpecs[c.model],yaw=c.ry??c.yaw;
  if(!spec||c.kind!=="car"||c.model==="cybercab"||c.held||c.coast||(c.hp??100)<=0||
    Math.abs(c.v||0)>4&&(c.driver||c.npcDriver)||Math.hypot(c.x-p.x,c.z-p.z)>4.3||!Number.isFinite(yaw))continue;
  if(c.driver&&(c.passengers?.length||0)>=spec.seats-1)continue;
  const foot=w.ground(p.x,p.z);
  if(Math.abs(w.ground(c.x,c.z)-foot)>2.2)continue;
  const solids=[...w.solids,...rides.obstacles(c.id)];
  for(const side of [-1,1]){
   const off=side*((spec.width||1.8)/2+.22),along=.28;
   const x=c.x+Math.cos(yaw)*off+Math.sin(yaw)*along,z=c.z-Math.sin(yaw)*off+Math.cos(yaw)*along,d=Math.hypot(x-p.x,z-p.z);
   if(d>=dist||!PRPG.vehicleDoorPath(w,p.x,p.z,x,z,solids))continue;
   dist=d;best={op:c.driver?"ride":"drive",car:c,label:c.driver?"동승하기":"차량 타기"};
  }
 }
 return best;
};
PRPG.installSharedRideControls=function(w){
 const rides=w.multiplayer?.rides;
 if(!rides)return ()=>{};
 const fallback=PRPG.interact,hint=document.getElementById("hint"),message=document.getElementById("message");
 PRPG.interact=()=>{
  if(!rides.enabled()&&!rides.recovering())return fallback();
  if(w.uiPaused||document.querySelector("dialog[open]")||rides.recovering())return;
  const a=PRPG.sharedRideAction(w,rides);
  if(!a){if(!w.activeVehicle)return fallback();return;}
  message.textContent=rides.request(a.op,a.car)?"🚘 "+(a.op==="leave"?"하차 요청 중…":"탑승 요청 중…"):"차량 연결 또는 하차 공간을 확인해 주세요.";
 };
 document.getElementById("action").onclick=()=>PRPG.interact();
 return ()=>{
  if(rides.recovering()){hint.textContent="안전한 하차 위치를 찾는 중입니다.";return;}
  const a=PRPG.sharedRideAction(w,rides);
  if(a)hint.textContent="E · "+a.label;
 };
};
