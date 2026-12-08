const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("activities.js","utf8"),c);const P=c.PRPG;
for(const rng of [()=>0,()=>.999,()=>.47]){const round=P.scienceWarRound(rng);assert.equal(round.length,5);assert.equal(new Set(round.map(q=>q[0])).size,5);for(let i=0;i<round.length;i++){const q=round[i];assert.equal(P.scienceWarAnswer(round,i,q[3]).correct,true);assert.equal(P.scienceWarAnswer(round,i,(q[3]+1)%3).correct,false);assert(P.scienceWarAnswer(round,i,q[3]).explanation);}}
assert.equal(P.scienceWarAnswer([],0,0),null);assert.equal(P.scienceWarAnswer(P.scienceWarRound(),0,99),null);assert.equal(P.scienceWarRecord(5,2),5);assert.equal(P.scienceWarRecord(2,4),4);assert.equal(P.scienceWarRecord("5",9),0);assert.equal(P.scienceWarRecord(null,3),3);console.log("Science War question sampling, scoring, validation and replay record passed");

 // Stale-tab record regression: all existing comparators, including lower-is-better relay.
 const storage=new Map();
 c.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 // Run real Science War dialog handlers with shared storage and DOM doubles.
 function scienceTab(source){
  const mk=tag=>({tag,children:[],open:false,textContent:"",append(...v){this.children.push(...v)},
   replaceChildren(...v){this.children=v},setAttribute(){},events:{},addEventListener(type,fn){this.events[type]=fn},focus(){},
   showModal(){this.open=true},close(){this.open=false}});
  const aside=mk("aside"),body=mk("body"),msg=mk("div");
  const document={body,createElement:mk,querySelector:()=>aside,getElementById:()=>msg};
  const prpg={keys:new Set()};
  new Function("PRPG","document","window","localStorage",source)(prpg,document,{addEventListener(){}},c.localStorage);
  prpg.initScienceWar({avatar:{visible:true}});
  return {open:aside.children[0],root:body.children[0].children[3],dialog:body.children[0]};
 }
 const source=fs.readFileSync("activities.js","utf8");
 const key="postech.sciencewar.best.v1";
 storage.set(key,"1");const tab=scienceTab(source);
 storage.set(key,"5");tab.open.onclick();
 assert.match(tab.root.children[0].textContent,/5\/5/);
 tab.root.children[2].onclick();
 for(let i=0;i<5;i++){tab.root.children[2].onclick();tab.root.children.at(-1).onclick();}
 assert.equal(storage.get(key),"5");
 // Remote improvement while a round is already open.
 storage.set(key,"0");const stale=scienceTab(source);
 stale.open.onclick();stale.root.children[2].onclick();
 storage.set(key,"5");
 for(let i=0;i<5;i++){stale.root.children[2].onclick();stale.root.children.at(-1).onclick();}
 assert.equal(storage.get(key),"5");
 for(const [record,old,remote,round] of [
 [P.clubRecord,40,90,50],[P.scienceWarRecord,1,5,2],[P.penaltyRecord,1,5,2],
 [P.festivalSnackRecord,80,300,120],[P.relayRecord,52,47.5,50],[P.photoRecord,50,300,100]
 ]){
  storage.set("record",JSON.stringify(remote));
  const merged=P.activityBestFromStorage("record",old,record);
  assert.equal(record(merged,round),remote);
  storage.set("record","{broken");assert.equal(P.activityBestFromStorage("record",old,record),old);
  storage.set("record",JSON.stringify("invalid"));assert.equal(P.activityBestFromStorage("record",old,record),old);
  storage.delete("record");assert.equal(P.activityBestFromStorage("record",old,record),old);
 }
 console.log("Campus activity stale-tab record and Science War dialog regression passed");

// Direct port of the Gwanak quizCard guard: detached controls must not mutate
// the next question, skip an advance, or write a score after closing.
storage.set(key,"0");const guarded=scienceTab(source);
guarded.open.onclick();guarded.root.children[2].onclick();
const oldAnswer=guarded.root.children[2];oldAnswer.onclick();
const oldNext=guarded.root.children.at(-1);oldNext.onclick();
const nextCard=guarded.root.children;
oldAnswer.onclick();oldNext.onclick();
assert.equal(guarded.root.children,nextCard);
assert.match(nextCard[0].textContent,/문제 2\/5/);
nextCard[2].onclick();const closedNext=guarded.root.children.at(-1);
guarded.dialog.close();closedNext.onclick();
assert.equal(guarded.root.children.at(-1),closedNext);
assert.equal(storage.get(key),"0");
guarded.open.onclick();guarded.root.children[2].onclick();
const reopened=guarded.root.children;closedNext.onclick();
assert.equal(guarded.root.children,reopened);
assert.match(reopened[0].textContent,/문제 1\/5/);
console.log("Science War stale answer, duplicate advance and closed dialog guard passed");

// Same owner guard as penalty practice: start/replay/menu controls are also card-owned.
storage.set(key,"0");const lifecycle=scienceTab(source);
lifecycle.open.onclick();const oldStart=lifecycle.root.children[2];oldStart.onclick();
lifecycle.root.children[2].onclick();lifecycle.root.children.at(-1).onclick();
const second=lifecycle.root.children;oldStart.onclick();assert.equal(lifecycle.root.children,second);
for(let i=1;i<5;i++){lifecycle.root.children[2].onclick();lifecycle.root.children.at(-1).onclick();}
const retry=lifecycle.root.children[3],menu=lifecycle.root.children[4];retry.onclick();
const replay=lifecycle.root.children;menu.onclick();retry.onclick();assert.equal(lifecycle.root.children,replay);
lifecycle.dialog.close();lifecycle.dialog.events.close();oldStart.onclick();
assert.equal(lifecycle.root.children,replay);
lifecycle.open.onclick();const freshMenu=lifecycle.root.children;oldStart.onclick();menu.onclick();assert.equal(lifecycle.root.children,freshMenu);
// Native close events may be delivered after reopening; do not invalidate the new card.
lifecycle.dialog.events.close();freshMenu[2].onclick();assert(lifecycle.root.children[0].textContent.startsWith("문제 1/5"));
console.log("Science War start/replay/menu ownership and delayed close regression passed");
