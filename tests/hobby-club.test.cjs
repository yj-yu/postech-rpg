const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const PRPG={};
class E {
 constructor(tag){this.tag=tag;this.children=[];this.textContent="";this.events={};this.open=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(){}
 addEventListener(k,f){this.events[k]=f;}
 focus(){}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
}
const aside=new E("aside"),body=new E("body"),store=new Map(),writes=[];
const document={createElement:t=>new E(t),querySelector:()=>aside,body,getElementById:()=>null};
const localStorage={getItem:k=>store.get(k)??null,setItem(k,v){writes.push(k);store.set(k,v);}};
vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"../memes.js"),"utf8"),{PRPG,document,localStorage});
PRPG.keys=new Set();PRPG.CAMPUS_CAST=[["club","동아리 홍보왕","student"]];
let visited=[];PRPG.getVisited=()=>visited;
PRPG.initCampusLexicon({D:{poi:[]},avatar:{visible:true,position:{x:0,z:0}}});
const open=aside.children[0],dialog=body.children[0],root=dialog.children[1],key="postech.lexicon.hobby.best.v1";
const find=label=>{const b=root.children.find(e=>e.tag==="button"&&e.textContent===label);assert.ok(b,label);return b;};
const click=label=>{const b=find(label);assert.ok(!b.disabled,label+" disabled");b.onclick();};
const has=s=>root.children.some(e=>e.textContent.includes(s));
open.onclick();click("취미분과 취재");assert.ok(find("취향 퀴즈 시작").disabled);
find("취향 퀴즈 시작").onclick();assert.ok(has("취미분과 취재"));assert.equal(store.has(key),false);
dialog.close();visited=["student"];open.onclick();click("취미분과 취재");
assert.ok(has("BGM, MANIA, 별사랑 3/3"));assert.ok(find("취향 퀴즈 시작").disabled);
dialog.close();store.set("postech.npc.talk.v1",'["club","legacy"]');open.onclick();click("취미분과 취재");
const stale=find("취향 퀴즈 시작");click("사전으로");stale.onclick();assert.ok(find("취미분과 취재"));click("취미분과 취재");
const quiz=(wrong=false)=>{
 click("취향 퀴즈 시작");
 for(let i=0;i<3;i++){
  const q=root.children.find(e=>e.tag==="p").textContent;
  const answer=q.includes("보드게임")?"BGM":q.includes("만화")?"MANIA":q.includes("천체")?"별사랑":null;
  assert.ok(answer,q);
  const options=["BGM","MANIA","별사랑"];
  click(wrong?options.find(x=>x!==answer):answer);
  click(i===2?"결과 보기":"다음 문제");
 }
 click("의뢰로");
};
quiz();assert.equal(store.get(key),"3");assert.ok(has("취미분과 취재 완료"));
quiz(true);assert.equal(store.get(key),"3");assert.ok(has("취미분과 취재 완료"));
dialog.close();open.onclick();click("취미분과 취재 ✓");assert.ok(has("취향 지도 배지"));
assert.equal(store.get("postech.npc.talk.v1"),'["club","legacy"]');
assert.ok(writes.every(k=>k===key||k==="postech.lexicon.v1"));
assert.equal(PRPG.WIKI_LEXICON.filter(x=>x[0]==="hobby-bgm").length,1);
console.log("hobby club: discovery/contact gate, actual quiz, stale action, best score and existing contact preservation passed");
