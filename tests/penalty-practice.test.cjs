const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("activities.js","utf8"),c);const P=c.PRPG;
for(const rng of [()=>0,()=>.999,()=>.47]){const r=P.penaltyRound(rng);assert.equal(r.length,5);assert.equal(new Set(r).size,3);}
for(let k=0;k<3;k++)for(let lane=0;lane<3;lane++){const p=P.penaltyChance(k,lane);assert(p>0&&p<1);assert.equal(P.penaltyShot(k,lane,0).goal,true);assert.equal(P.penaltyShot(k,lane,p).goal,false);assert.equal(P.penaltyShot(k,lane,p/2).goal,true);if(k===lane)assert.equal(p,.20);else assert(p>.20);}
for(const args of [[-1,0,0],[0,3,0],[0,0,1],[0,0,NaN],[0,0,-.1],[0,1.5,0]])assert.equal(P.penaltyShot(...args),null);
assert.equal(P.penaltyRecord(5,2),5);assert.equal(P.penaltyRecord(2,4),4);assert.equal(P.penaltyRecord("5",9),0);assert.equal(P.penaltyRecord(null,3),3);
assert.equal(P.penaltyChance(0,2),.90);assert.equal(P.penaltyChance(1,0),.85);assert.equal(P.penaltyChance(2,1),.60);
console.log("Penalty round, chance boundaries, validation and best score passed");


 // Detached buttons must never act on another shot, menu, replay, or closed dialog.
 function assertPenaltyDialog(source,check){
  class E {
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.open=false;this.textContent="";}
   append(...nodes){this.children.push(...nodes);}
   replaceChildren(...nodes){this.children=nodes;}
   setAttribute(){}
   addEventListener(k,fn){this.events[k]=fn;}
   showModal(){this.open=true;}
   close(){this.open=false;this.events.close?.();}
   focus(){}
  }
  const body=new E("body"),aside=new E("aside"),msg=new E("div");
  const document={body,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>msg};
  const data=new Map([["postech.penalty.best.v1","4"]]);let writes=0;
  const localStorage={getItem:k=>data.get(k)||null,setItem(k,v){writes++;data.set(k,v);}};
  const P={keys:new Set()};
  const math=Object.create(Math);math.random=()=>0;
  new Function("PRPG","document","localStorage","Math",source)(P,document,localStorage,math);
  const w={avatar:{visible:true},activeVehicle:null};P.initPenaltyPractice(w);
  const open=aside.children[0],dialog=body.children[0],root=dialog.children.find(x=>x.tag==="section");
  const flatten=e=>[e,...e.children.flatMap(flatten)];
  const button=label=>{const b=flatten(root).find(e=>e.tag==="button"&&e.textContent.startsWith(label));check(!!b,"missing "+label);return b;};
  const heading=()=>root.children[0].textContent;
  const hit=()=>button("왼쪽").onclick();
  open.onclick();const oldStart=button("연습 시작");oldStart.onclick();
  check(heading()==="슛 1/5 · 골 0","first shot");
  const oldShot=button("왼쪽");hit();const oldNext=button("다음 슛");oldNext.onclick();
  check(heading()==="슛 2/5 · 골 1","second shot");
  oldShot.onclick();check(!flatten(root).some(e=>e.textContent==="다음 슛"),"stale shot acted");
  hit();oldNext.onclick();check(heading()==="슛 2/5 · 골 1","stale advance acted");
  button("다음 슛").onclick();oldStart.onclick();check(heading()==="슛 3/5 · 골 2","stale start acted");
  for(let i=3;i<=5;i++){hit();button(i===5?"결과 보기":"다음 슛").onclick();}
  check(heading()==="연습 결과 5/5","five shots completed");
  check(writes===1&&data.get("postech.penalty.best.v1")==="5","best score saved exactly once");
  const retry=button("다시 도전"),menu=button("연습 메뉴");retry.onclick();menu.onclick();
  check(heading()==="슛 1/5 · 골 0","stale menu interrupted replay");
  const closedShot=button("왼쪽");dialog.close();closedShot.onclick();open.onclick();button("연습 시작").onclick();closedShot.onclick();
  check(heading()==="슛 1/5 · 골 0"&&!flatten(root).some(e=>e.textContent==="다음 슛"),"closed shot acted after reopen");
  dialog.close();open.onclick();check(heading().includes("5/5"),"saved score restored");
  check(writes===1,"no duplicate score writes");
 }

assertPenaltyDialog(fs.readFileSync("activities.js","utf8"),(ok,message)=>assert.ok(ok,message));
console.log("Penalty dialog ownership, replay and persisted score passed");
