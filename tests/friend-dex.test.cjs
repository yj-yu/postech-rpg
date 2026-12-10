const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const PRPG={};vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"../memes.js"),"utf8"),{PRPG});
const cast=[["club","동아리 홍보왕","student"],["senior","계단 마스터 선배","stairs"],["reader","도서관 탐험가","library"],["runner","응원단원","festival"]];
const pois=[{id:"student",n:"학생회관"},{id:"stairs",n:"78계단"},{id:"library",n:"학술정보관"}];
const calc=t=>PRPG.friendDexProgress(cast,t,pois);
assert.equal(calc(null).met.length,0);
assert.equal(calc("club").met.length,0);
assert.equal(calc(["club","club","unknown"]).met.length,1);
assert.equal(calc(["senior","reader","runner"]).complete,false);
assert.equal(calc(["club","senior"]).complete,false);
assert.equal(calc(["club","senior","reader"]).complete,true);
assert.equal(calc(["club","runner","senior"]).complete,true);
assert.equal(calc(["runner"]).met[0].hint,null);
assert.equal(calc(["runner"]).total,4);
assert.equal(calc([]).hints.length,3);
assert.equal(calc(["club"]).hints.includes("학생회관"),false);
assert.equal(PRPG.friendDexProgress(null,null,null).total,0);
const saved=["club","reader","unknown"];calc(saved);assert.deepEqual(saved,["club","reader","unknown"]);
assert.equal(calc([]).clubMet,false);
assert.equal(calc(["club"]).clubMet,true);
assert.equal(calc([]).targets.length,3);
assert.equal(calc([]).targets.find(n=>n.id==="club").hint,"학생회관");
assert.equal(calc(["club"]).targets.some(n=>n.id==="club"),false);
assert.equal(calc([]).targets.some(n=>n.id==="runner"),false);
assert.equal(calc(["runner"]).met[0].name,"응원단원");
console.log("friend dex: 20 assertions passed");

/* Relationship stories use genuine old contact/score records, never mint points. */
for(const [id,mid,goal,invalid] of [["club",45,90,2201],["reader",110,220,401],["researcher",5,10,13],["runner",3,5,6],["walker",150,300,301],["senior",3,5,6]]){
 const p=(talks,score)=>PRPG.friendStoryProgress(id,talks,score);
 assert.equal(p([],goal).stage,0);
 assert.equal(p([id],null).stage,1);
 assert.equal(p([id],mid-1).stage,1);
 assert.equal(p([id],mid).stage,2);
 assert.equal(p([id],goal-1).stage,2);
 assert.equal(p([id,id],goal).stage,3);
 assert.equal(p([id],invalid).stage,1);
 assert.equal(p([id],String(goal)).stage,1);
 assert.equal(p(id,goal).stage,0);
}
assert.equal(PRPG.friendStoryProgress("__proto__",[],0),null);
assert.equal(PRPG.friendStoryProgress("unknown",[],0),null);
const P={};
class E{
 constructor(tag){this.tag=tag;this.children=[];this.textContent="";this.events={};this.open=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(){}
 addEventListener(k,f){this.events[k]=f;}
 focus(){}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
}
const aside=new E("aside"),body=new E("body"),opener=new E("button");
opener.id="club-recruit-open";let launches=0,writes=0;opener.click=()=>launches++;
const store=new Map([["postech.npc.talk.v1",'["club","legacy"]'],["postech.club.recruit.best.v1","45"]]);
const doc={createElement:t=>new E(t),querySelector:()=>aside,body,getElementById:id=>id===opener.id?opener:null};
vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"../memes.js"),"utf8"),{PRPG:P,document:doc,localStorage:{getItem:k=>store.get(k)??null,setItem(){writes++;}}});
P.keys=new Set();P.CAMPUS_CAST=cast;P.getVisited=()=>[];
P.initCampusLexicon({D:{poi:[]},avatar:{visible:true,position:{x:0,z:0}}});
const open=aside.children[0],dialog=body.children[0],root=dialog.children[1];
const click=label=>{const b=root.children.find(e=>e.tag==="button"&&e.textContent===label);assert.ok(b,label);b.onclick();return b;};
const has=text=>root.children.some(e=>e.textContent.includes(text));
open.onclick();click("캠퍼스 친구 수첩");
assert(!has("도서관 탐험가 이야기"));
const stale=click("동아리 홍보왕 이야기 · 2/3");
assert(has("이야기 2/3"));assert(has("2. 창작 대화"));assert(!has("3. 창작 대화"));
click("친구 수첩으로");stale.onclick();assert(has("캠퍼스 친구 수첩"));
click("동아리 홍보왕 이야기 · 2/3");click("리크루팅 연습 열기");
assert.equal(dialog.open,false);assert.equal(launches,1);
store.set("postech.club.recruit.best.v1","90");
open.onclick();click("캠퍼스 친구 수첩");click("동아리 홍보왕 이야기 · 3/3");
assert(has("3. 창작 대화"));assert.equal(writes,0);assert.equal(store.get("postech.npc.talk.v1"),'["club","legacy"]');
console.log("friend stories: stage boundaries, legacy records, native dialog handoff, stale controls and no writes passed");

// Supporter story reuses the same real penalty opener and existing scores, not a new save.
const penalty=new E("button");penalty.id="penalty-open";let penaltyLaunches=0;
penalty.click=()=>{assert.equal(dialog.open,false);penaltyLaunches++;};
doc.getElementById=id=>id===opener.id?opener:id===penalty.id?penalty:null;
store.set("postech.npc.talk.v1",'["club","runner","legacy"]');
store.set("postech.penalty.best.v1","3");
dialog.close();open.onclick();click("캠퍼스 친구 수첩");click("응원단원 이야기 · 2/3");
assert(has("경기 뒤의 박수"));assert(has("2. 창작 대화"));assert(!has("3. 창작 대화"));
const stalePenalty=root.children.find(e=>e.textContent==="승부차기 연습 열기");assert.ok(stalePenalty);
click("친구 수첩으로");stalePenalty.onclick();assert.equal(penaltyLaunches,0);
click("응원단원 이야기 · 2/3");click("승부차기 연습 열기");assert.equal(penaltyLaunches,1);
store.set("postech.penalty.best.v1","5");open.onclick();click("캠퍼스 친구 수첩");click("응원단원 이야기 · 3/3");
assert(has("3. 창작 대화"));assert.equal(writes,0);assert.equal(store.get("postech.npc.talk.v1"),'["club","runner","legacy"]');
console.log("supporter story: stage boundaries, existing penalty opener, stale controls and legacy saves");

// Fifth story: existing group-photo score and original opener, no writes.
const photo=new E("button");photo.id="group-photo-open";let photoLaunches=0;
photo.click=()=>{assert.equal(dialog.open,false);photoLaunches++;};
P.CAMPUS_CAST=[...cast,["walker","지곡 산책 친구","pond"]];
doc.getElementById=id=>id===photo.id?photo:null;
const openPhotoBook=()=>{dialog.close();open.onclick();const b=root.children.find(e=>e.tag==="button"&&/^캠퍼스 친구 수첩(?: ✓)?$/.test(e.textContent));assert.ok(b);b.onclick();};
store.set("postech.group.photo.best.v1","300");openPhotoBook();assert(!has("지곡 산책 친구 이야기"));
store.set("postech.npc.talk.v1",'["club","runner","walker","legacy"]');
store.set("postech.group.photo.best.v1","150");openPhotoBook();click("지곡 산책 친구 이야기 · 2/3");
assert(has("연못에 남긴 세 장"));assert(has("2. 창작 대화"));assert(!has("3. 창작 대화"));
const stalePhoto=root.children.find(e=>e.textContent==="단체 사진 연습 열기");assert.ok(stalePhoto);
click("친구 수첩으로");stalePhoto.onclick();assert.equal(photoLaunches,0);
click("지곡 산책 친구 이야기 · 2/3");click("단체 사진 연습 열기");assert.equal(photoLaunches,1);
store.set("postech.group.photo.best.v1","300");openPhotoBook();click("지곡 산책 친구 이야기 · 3/3");
assert(has("3. 창작 대화"));assert.equal(writes,0);assert.equal(store.get("postech.npc.talk.v1"),'["club","runner","walker","legacy"]');
console.log("pond friend story: existing group photo score, contact gate, stale opener, no writes");

// Sixth story: existing science quiz record, contact gate and real opener.
const quiz=new E("button");quiz.id="science-war-open";let quizLaunches=0;
quiz.click=()=>{assert.equal(dialog.open,false);quizLaunches++;};
doc.getElementById=id=>id===quiz.id?quiz:null;
store.set("postech.sciencewar.best.v1","5");
openPhotoBook();assert(!has("계단 마스터 선배 이야기"));
store.set("postech.npc.talk.v1",'["club","runner","walker","senior","legacy"]');
store.set("postech.sciencewar.best.v1","3");openPhotoBook();click("계단 마스터 선배 이야기 · 2/3");
assert(has("계단 끝의 다섯 문제"));assert(has("2. 창작 대화"));assert(!has("3. 창작 대화"));
const staleQuiz=root.children.find(e=>e.textContent==="과학퀴즈 연습 열기");assert.ok(staleQuiz);
click("친구 수첩으로");staleQuiz.onclick();assert.equal(quizLaunches,0);
click("계단 마스터 선배 이야기 · 2/3");click("과학퀴즈 연습 열기");assert.equal(quizLaunches,1);
store.set("postech.sciencewar.best.v1","5");openPhotoBook();click("계단 마스터 선배 이야기 · 3/3");
assert(has("3. 창작 대화"));assert.equal(writes,0);assert.equal(store.get("postech.npc.talk.v1"),'["club","runner","walker","senior","legacy"]');
console.log("senior story: existing science quiz score, contact gate, stale opener, no writes");
