/* Combined campus-life registration, modal lifecycle and save isolation. */
const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
class E {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.open=false;this.textContent="";}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(){}
 addEventListener(k,f){this.events[k]=f;}
 focus(){this.focused=true;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
}
const aside=new E("aside"),body=new E("body"),message=new E("p"),events={},frames=new Map();
const initial={"postech.activities.v1":'["pond"]',"postech.sciencewar.best.v1":"5","postech.penalty.best.v1":"4","postech.festival.snack.best.v1":"300","postech.relay.best.v1":"48","postech.club.recruit.best.v1":"90","postech.group.photo.best.v1":"100"};
const store=new Map(Object.entries(initial));
const document={body,hidden:false,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>message,addEventListener(){}};
const window={addEventListener:(type,fn)=>{(events[type]??=[]).push(fn);}};
const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
let next=0;
const PRPG={keys:new Set()};
const source=fs.readFileSync("activities.js","utf8");
vm.runInNewContext(source,{PRPG,document,window,localStorage,performance:{now:()=>0},requestAnimationFrame:f=>{frames.set(++next,f);return next;},cancelAnimationFrame:i=>frames.delete(i)});
const w={avatar:{visible:true,position:{x:0,z:0}},activeVehicle:null,D:{poi:[{id:"pond",c:[0,0]}]}};
PRPG.initActivities(w);
const expected=[["동아리 리크루팅","club-recruit"],["친구들과 단체 사진","group-photo"],["도서관 우산 찾기","umbrella-practice"],["포카전 과학퀴즈","science-war"],["포카전 승부차기","penalty-practice"],["해맞이한마당 간식 부스","festival-snack"],["단합대회 계주","relay-practice"],["단합대회 줄다리기","tug-practice"],["포카전 관중 안내","spectator-practice"],["포카전 농구 슛","hoop-practice"]];
assert.equal(body.children.length,expected.length);
assert.equal(aside.children.filter(e=>e.tag==="button").length,expected.length+1);
const dispatch=type=>{let stopped=0;const e={key:"w",repeat:false,preventDefault(){},stopImmediatePropagation(){stopped++;}};for(const fn of events[type]??[]){fn(e);if(stopped)break;}return stopped;};
for(const [label,id] of expected){
 const open=aside.children.find(e=>e.textContent===label),d=body.children.find(e=>e.id===id);
 assert.ok(open&&d,label);
 w.avatar.visible=false;w.activeVehicle={};open.onclick();assert.equal(d.open,false,label+" vehicle");
 w.avatar.visible=true;
 if(id==="club-recruit"||id==="relay-practice"||id==="tug-practice"||id==="group-photo"||id==="umbrella-practice"||id==="spectator-practice"||id==="hoop-practice"){open.onclick();assert.equal(d.open,false,label+" active vehicle");}
 w.activeVehicle=null;PRPG.keys.add("w");open.onclick();
 assert.equal(body.children.filter(x=>x.open).length,1,label+" open");
 assert.equal(d.open,true);assert.equal(PRPG.keys.size,0);
 // These games have dedicated capture handlers; other games rely on engine dialog handling.
 if(id==="club-recruit"||id==="science-war"||id==="group-photo"||id==="spectator-practice"||id==="hoop-practice"){PRPG.keys.add("w");assert.equal(dispatch("keydown"),1);assert.equal(PRPG.keys.size,0);}
 d.close();assert.equal(d.open,false);assert.equal(open.focused,true);
 assert.equal(frames.size,0);
 PRPG.keys.add("w");assert.equal(dispatch("keydown"),0);assert.equal(PRPG.keys.has("w"),true);
}
for(const [k,v] of Object.entries(initial))assert.equal(store.get(k),v,k);
assert.equal(store.has("postech.hoop.best.v1"),false,"opening/closing hoop must not save a round");
assert.equal(store.has("postech.tug.best.v1"),false,"opening/closing tug must not save a round");
const tugOpen=aside.children.find(e=>e.id==="tug-practice-open"),tugDialog=body.children.find(e=>e.id==="tug-practice");
tugOpen.onclick();
const tugRoot=tugDialog.children.find(e=>e.tag==="section");
const start=tugRoot.children.find(e=>e.textContent==="줄다리기 시작");
start.onclick();
assert.equal(frames.size,1,"tug schedules exactly one animation");
const stalePull=tugRoot.children.find(e=>e.textContent==="영차!");
tugDialog.close();
assert.equal(frames.size,0,"closing tug cancels its animation");
tugOpen.onclick();
start.onclick();stalePull.onclick();
assert.equal(frames.size,0,"stale tug controls cannot start a new round");
assert.equal(store.has("postech.tug.best.v1"),false,"abandoned round cannot write a record");
tugDialog.close();
const activity=aside.children.find(e=>e.textContent==="활동 시작");
for(let i=0;i<5;i++)activity.onclick();
assert.equal(store.get("postech.activities.v1"),'["pond"]');
console.log("combined campus life: registration, vehicle guard, modal lifecycle and existing saves passed");
