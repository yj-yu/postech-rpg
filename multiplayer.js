/* SNU WebSocket v4 adapter. POSTECH server only. */
PRPG.netURL=function(raw){try{const u=new URL(String(raw||"").trim());if(u.protocol==="https:")u.protocol="wss:";if(u.protocol==="http:")u.protocol="ws:";if(u.protocol!=="wss:"&&!(u.protocol==="ws:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname)))return "";if(u.username||u.password||u.search||u.hash)return "";const p=u.pathname.replace(/\/+$/,"");u.pathname=p.endsWith("/ws")?p:p+"/ws";return u.href}catch{return ""}};
// One movement owner per frame. Keep shared recovery ticking while paused
// or disconnected, before either offline physics or walking.
PRPG.stepPlayerFrame=function(w,offline,dt,t){
  if(w.multiplayer?.rides?.frame(t,dt))return true;
  if(w.uiPaused)return !!w.activeVehicle;
  const driving=offline(dt);
  if(!driving)PRPG.move(w,dt);
  return driving;
};
// Fail closed on the exact bytes actually loaded by main, not another map fetch.
// A separate trusted local release identity is required; the remote cannot supply it.
PRPG.parkingMapHash=async function(bytes){
 try{return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");}
 catch{return null;}
};
PRPG.parkingReleaseMatches=function(remote,expected,mapSha256){
 const valid=v=>v&&v.schema===1&&typeof v.mapSha256==="string"&&/^[0-9a-f]{64}$/.test(v.mapSha256)&&typeof v.build==="string"&&/^[0-9a-f]{40}$/.test(v.build)&&Number.isInteger(v.count)&&v.count>=1&&v.count<=15;
 return !!(valid(remote)&&valid(expected)&&expected.mapSha256===mapSha256&&remote.mapSha256===mapSha256&&remote.build===expected.build&&remote.count===expected.count);
};
PRPG.initMultiplayer=function(w,{createRides,mapSha256=null,expectedParking=null}={}){
 const T=THREE,$=id=>document.getElementById(id),peers=new Map(),chars=new Map(),dialog=$("multiplayer"),status=$("mp-status"),chip=$("b-multi"),rows=$("mp-chat-log"),endpoint=$("mp-server"),channels=$("mp-channel");
 let socket=null,you=null,token="",url="",ch=1,ready=false,base=0,dirty="",pending=null,lastSave=0,lastPose=null,lastSend=0,lastPing=0,blocked=new Set(),manual=false,retry=0,timer,connTimer,serverSkew=null,terminalNotice="";
 const key=()=> "postech.net.v1:"+url,send=o=>{if(socket?.readyState===WebSocket.OPEN){socket.send(typeof o==="string"?o:JSON.stringify(o));return true}return false};
 // Gwanak net.js negotiates cars===1 after authenticated welcome/created.
 // main.js intentionally supplies no factory until server and browser ride gates pass.
 let rideActive=false,rideAttempted=false;
 const rides=createRides?.({send:m=>rideActive&&you?send(m):false});
 function resetRides(){rideActive=false;if(rideAttempted){rideAttempted=false;rides.reset();}}
 function syncRides(m){
   if(!rides||m.cars!==1||!you?.id||!PRPG.parkingReleaseMatches(m.parkingCatalog,expectedParking,mapSha256)){resetRides();return;}
   rideAttempted=true;rideActive=true;
   if(rides.connect(true,you.id,ch)!==true)resetRides();
 }
 function state(s){if(!you)rows.dispatchEvent(new Event("postech-chat-reset"));status.textContent=s;chip.textContent=you?"멀티 "+(peers.size+1):"멀티";for(const id of ["mp-create","mp-login"])$(id).disabled=!ready||!!you;for(const id of ["mp-chat-send","mp-save","mp-switch","mp-block","mp-report"])$(id).disabled=!you}
 function remove(id){const p=peers.get(id);if(!p)return;w.scene.remove(p.g);p.label.material.map.dispose();p.label.material.dispose();peers.delete(id)}
 function clear(){for(const id of peers.keys())remove(id);chars.clear()}
 // Gwanak net.js (blob 808a2aa3d9b4f707feedcf4f159fa14731c4c1da) clears chat on identity/channel changes.
 // POSTECH renders directly into the DOM: also discard the local view and unsent draft at session boundaries.
 function resetChat(){rows.replaceChildren();$("mp-chat").value="";rows.dispatchEvent(new Event("postech-chat-reset"));}
 function nameplate(name){const cv=document.createElement("canvas");cv.width=256;cv.height=48;const g=cv.getContext("2d");g.fillStyle="#14213de8";g.fillRect(0,0,256,48);g.font="bold 24px system-ui";g.fillStyle="white";g.textAlign="center";g.textBaseline="middle";g.fillText(name,128,24,240);const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}));sp.position.y=2.1;sp.scale.set(3.8,.72,1);return sp}
 function pose(id,x,z,mv=0){if(!you||id===you.id||blocked.has(id)||!Number.isFinite(x)||!Number.isFinite(z))return;const c=chars.get(id);if(!c||!c.online||c.ch!==ch)return;let p=peers.get(id);if(!p){const g=new T.Group(),mesh=PRPG.makeStudent("#38678c"),l=nameplate(c.name);g.add(mesh,l);g.position.set(x,w.ground?.(x,z)||0,z);w.scene.add(g);p={g,mesh,label:l,x,z,phase:0};peers.set(id,p)}p.x=x;p.z=z;p.mv=mv}
 function character(c){if(!c?.id)return;chars.set(c.id,c);if(!c.online||c.ch!==ch){remove(c.id);return}if(c.pos&&!peers.has(c.id))pose(c.id,c.pos.x,c.pos.z)}
 function list(cs){clear();for(const c of cs||[])character(c)}
 function chat(m,live=false){if(blocked.has(m.id))return;const el=document.createElement("div");el.dataset.peer=m.id||"";// Gwanak ui-phone.js blob b49924e649dcdc4987b3600eadb317de8e3a1be2, line(m): system text or a named row with the near class. Use text nodes instead of interpolated HTML.
 const message=String(m.m||"").slice(0,90);
 if(m.sys){el.className="sys";el.textContent=message;}
 else{if(m.scope==="near")el.className="near";const name=document.createElement("b");name.textContent=m.name||"학생";el.append(name,document.createTextNode(": "+message));}rows.append(el);while(rows.children.length>30)rows.firstElementChild.remove();rows.scrollTop=rows.scrollHeight;
 // Gwanak ui-phone.js hookNet: notify only for fresh, non-self, non-system live chat.
 // History replay never emits; no chat text, ID or account data is included in this local event.
 if(live&&you&&m.id&&m.id!==you.id&&!m.sys&&!m.quiet&&!(m.at&&Date.now()-m.at>20000))rows.dispatchEvent(new Event("postech-chat-incoming"));
 }
 function channelList(list){channels.replaceChildren();for(const n of new Set([ch,...(list||[]).map(c=>c.ch),1,2,3])){const opt=document.createElement("option");opt.value=n;opt.textContent="채널 "+n;channels.append(opt)}channels.value=ch}
 function remember(t){token=t;try{localStorage.setItem(key(),JSON.stringify({token}))}catch{}}
 function forget(){token="";try{localStorage.removeItem(key())}catch{}}
 const signature=()=>JSON.stringify([...PRPG.getVisited()].sort());
 function accept(m){you=m.you;w.clock?.enterOnline(serverSkew===null?null:Date.now()+serverSkew);base=Number(you.saveAt)||0;blocked=new Set(you.blocks||[]);if(m.tok)remember(m.tok);$("mp-id").textContent="게임 학번 "+you.sid+" · "+you.name;let visits=[];try{const b=JSON.parse(you.save||"null");if(b?.format==="postech-rpg-save"&&b.version===2&&Array.isArray(b.ext?.postech?.visits))visits=b.ext.postech.visits}catch{}w.setMultiplayerVisits(visits);dirty=signature();pending=null;lastSave=Date.now();list(m.chars);resetChat();for(const r of m.chat||[])chat(r);state("접속 · 채널 "+ch);lastPose=null;retry=0;syncRides(m)}
 function receive(e){if(e.data==="pong")return;let m;try{m=JSON.parse(e.data)}catch{return}if(m.t==="welcome"||m.t==="created"){clearTimeout(connTimer);if(m.t==="welcome")serverSkew=m.clock?.ms===10000&&Number.isFinite(m.now)&&m.now>0?m.now-Date.now():null;ready=true;ch=m.ch||1;channelList(m.chans);if(m.you)accept(m);else{resetRides();state("캐릭터 생성 또는 로그인");if(token)forget()}return}
 if(m.t==="car"){if(rideActive)rides.receive(m);return}
 if(m.t==="login"){remember(m.tok);send({t:"hello",v:4,tok:token,ch});return}
 if(m.t==="join"||m.t==="char"||m.t==="leave"){character(m.char);if(m.t==="leave")remove(m.id);chip.textContent="멀티 "+(peers.size+1);return}
 if(m.t==="ps"){if(m.sync)for(const id of peers.keys())remove(id);for(const a of m.a||[])pose(a[0],a[1],a[2],a[4]);for(const id of m.out||[])remove(id);return}
 if(m.t==="p"){pose(m.id,m.x,m.z,m.mv);return}if(m.t==="chat"){if(you)chat(m,true);return}
 if(m.t==="saved"){base=Number(m.at)||base;if(pending!==null)dirty=pending;pending=null;state("서버 저장 완료");return}
 if(m.t==="conflict"||m.t==="kicked"){resetRides();pending=null;manual=true;terminalNotice=m.t==="conflict"?"저장 충돌 · 서버 기록을 다시 불러오세요":"다른 기기에서 같은 캐릭터로 접속";state(terminalNotice);socket?.close();return}
 if(m.t==="err"){if(m.code==="bad_token"||m.code==="banned")forget();pending=null;state(String(m.msg||m.code));return}
 if(m.t==="blocks"){blocked=new Set(m.blocks||[]);for(const id of blocked){remove(id);for(const el of rows.children)if(el.dataset.peer===id)el.hidden=true}state(m.msg||"차단 설정 저장");return}if(m.t==="chans")channelList(m.list);
 }
 function soloStatus(){return endpoint.value.trim()?"혼자 하기 · 연결 버튼으로 접속":"혼자 하기 · 서버 주소를 입력한 후 연결하세요."}
 function disconnect(){resetRides();terminalNotice="";manual=true;clearTimeout(timer);clearTimeout(connTimer);const old=socket;socket=null;old?.close();you=null;ready=false;serverSkew=null;w.clock?.leaveOnline();clear();resetChat();w.setMultiplayerVisits(null);state(soloStatus());$("mp-id").textContent=""}
 function connect(raw,channel=1,reconnecting=false){const u=PRPG.netURL(raw);if(!u){state("POSTECH 전용 wss:// 서버 주소가 필요합니다.");return}if(w.D.prototype){state("실제 캠퍼스 지도에서만 멀티 접속 가능");return}resetRides();terminalNotice="";if(!reconnecting)retry=0;manual=true;clearTimeout(timer);clearTimeout(connTimer);const old=socket;socket=null;old?.close();clear();you=null;ready=false;serverSkew=null;resetChat();$("mp-id").textContent="";w.clock?.leaveOnline();w.setMultiplayerVisits(null);url=u;ch=channel;token="";try{token=JSON.parse(localStorage.getItem(key())||"{}").token||""}catch{}manual=false;state("연결 중");let ws;try{ws=new WebSocket(u)}catch{state("서버 연결 실패");return}socket=ws;
 // Gwanak net.js (blob 808a2aa3d9b4f707feedcf4f159fa14731c4c1da): bound time to welcome, including a socket that opens but never answers.
 connTimer=setTimeout(()=>{if(socket===ws&&!ready)lost(ws);},10000);
 ws.onopen=()=>{if(socket===ws){send({t:"hello",v:4,ch,tok:token||undefined});lastPing=Date.now()}};ws.onmessage=e=>{if(socket===ws)receive(e)};ws.onerror=()=>{if(socket===ws)state("서버 연결 실패")};ws.onclose=()=>lost(ws)}
 function lost(ws){if(socket!==ws)return;clearTimeout(connTimer);resetRides();const firstEntry=!you&&!token;socket=null;ws.onclose=ws.onmessage=null;try{ws.close()}catch{}ready=false;you=null;serverSkew=null;w.clock?.leaveOnline();clear();resetChat();w.setMultiplayerVisits(null);$("mp-id").textContent="";pending=null;state(terminalNotice||(firstEntry?"서버에 연결할 수 없습니다. 주소를 확인하고 ‘연결’을 다시 누르세요.":"연결 끊김 · 저장되지 않은 온라인 진행은 복구되지 않을 수 있습니다."));if(!manual&&token&&retry<5)timer=setTimeout(()=>connect(url,ch,true),Math.min(30000,1000*2**retry++))}
 function save(){if(!you||pending!==null||Date.now()-lastSave<8500)return;const sig=signature();if(sig===dirty)return;const visits=JSON.parse(sig),p=w.avatar.position,xp=visits.length*10+PRPG.questProgress(new Set(visits)).filter(q=>q.complete).reduce((a,q)=>a+q.reward,0);if(send({t:"save",base,blob:JSON.stringify({format:"postech-rpg-save",version:2,savedAt:new Date().toISOString(),character:{level:1+Math.floor(xp/100),xp,pos:{x:p.x,z:p.z}},ext:{postech:{visits}}}),pub:{level:1+Math.floor(xp/100),xp,pos:{x:p.x,z:p.z}}})){pending=sig;lastSave=Date.now();state("저장 중")}}
 function safeLeave(fn){if(you&&(pending!==null||signature()!==dirty)){save();state("진행 저장 완료 후 다시 눌러 주세요.");return}fn()}
 endpoint.value=new URLSearchParams(location.search).get("server")==="off"?"":(new URLSearchParams(location.search).get("server")||window.POSTECH_SERVER||"");chip.onclick=()=>{PRPG.keys.clear();dialog.showModal()};$("mp-connect").onclick=()=>safeLeave(()=>connect(endpoint.value,Number(channels.value)||1));$("mp-disconnect").onclick=()=>safeLeave(disconnect);$("mp-save").onclick=save;
 $("mp-auth").onsubmit=e=>{e.preventDefault();if(!ready||you)return;const pin=$("mp-pin").value,p=w.avatar.position;if(e.submitter?.id==="mp-login")send({t:"login",sid:$("mp-sid").value,pin});else send({t:"create",name:$("mp-name").value,pin,x:p.x,z:p.z,role:"student",v:4,channelAck:1});$("mp-pin").value=""};
 $("mp-chat-form").onsubmit=e=>{e.preventDefault();const input=$("mp-chat");if(you&&send({t:"chat",m:input.value,scope:$("mp-scope").value}))input.value=""};$("mp-switch").onclick=()=>safeLeave(()=>{if(you)connect(url,Number(channels.value)||1)});
 $("mp-block").onclick=()=>{const id=$("mp-peer-id").value;if(you&&chars.has(id))send({t:"block",id,on:!blocked.has(id)})};$("mp-report").onclick=()=>{const id=$("mp-peer-id").value;if(you&&chars.has(id))send({t:"report",id,why:"채팅 신고",m:""})};
 $("mp-refresh").onclick=()=>{const select=$("mp-peer-id");select.replaceChildren();for(const c of chars.values()){if(c.id===you?.id)continue;const o=document.createElement("option");o.value=c.id;o.textContent=c.name+(blocked.has(c.id)?" (차단)":"");select.append(o)}send({t:"chans"})};
 state(soloStatus());w.multiplayer={peers,connect,disconnect,save,rides,get you(){return you}};
 return (dt,t)=>{for(const [id,p] of peers){const oldX=p.g.position.x,oldZ=p.g.position.z,k=1-Math.exp(-dt*9);p.g.position.x+=(p.x-oldX)*k;p.g.position.z+=(p.z-oldZ)*k;p.g.position.y=w.ground?.(p.g.position.x,p.g.position.z)||0;const dx=p.g.position.x-oldX,dz=p.g.position.z-oldZ,d=Math.hypot(dx,dz);if(d>.002)p.mesh.rotation.y=Math.atan2(dx,dz);p.phase+=d*2.1;PRPG.humanGait(p.mesh,p.phase,false,false,Math.min(1,d*100));p.g.visible=!(rideActive&&rides.seatOf(id))&&Math.hypot(p.g.position.x-w.avatar.position.x,p.g.position.z-w.avatar.position.z)<220}
 if(!you||document.hidden)return;const p=w.avatar.position,now=Date.now();if(now-lastPing>=30000){send("ping");lastPing=now}if(now-lastSend>=600){const prev=lastPose,elapsed=Math.max(.1,(now-lastSend)/1000),dx=prev?p.x-prev.x:0,dz=prev?p.z-prev.z:0,mv=Math.hypot(dx,dz)>.04?1:0;if(!prev||mv||prev.mv){send({t:"p",x:p.x,z:p.z,y:0,mv,vx:dx/elapsed,vz:dz/elapsed,r:w.activeVehicle?5:0});lastPose={x:p.x,z:p.z,mv}}lastSend=now}if(now-lastSave>=90000)save();
 };
};