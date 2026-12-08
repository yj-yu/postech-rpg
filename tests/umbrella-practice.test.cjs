const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const PRPG={};vm.runInNewContext(fs.readFileSync("activities.js","utf8"),{PRPG});
let seed=42;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const g=PRPG.createUmbrellaGame(rng);g.start();
const same=(a,b)=>a.c===b.c&&a.p===b.p&&a.h===b.h;
for(let round=0;round<4;round++){
 const st=g.state;
 assert.equal(st.round,round);assert.equal(st.ph,"show");assert.equal(st.list.length,8+round*3);
 assert.equal(new Set(st.list.map(u=>[u.c,u.p,u.h].join(","))).size,st.list.length);
 assert.equal(st.list.filter(u=>same(u,st.me)).length,1);
 const right=st.list.findIndex(u=>same(u,st.me)),wrong=st.list.findIndex(u=>!same(u,st.me));
 g.choose(right);assert.equal(st.ph,"show");g.step(2.3);assert.equal(st.ph,"find");
 g.choose(-1);g.choose(st.list.length);assert.equal(st.rt,10);
 g.choose(wrong);assert.equal(st.rt,8);assert.equal(st.wrong,round+1);
 g.choose(right);assert.equal(st.score,(round+1)*88);assert.equal(st.ph,"res");
 g.choose(right);assert.equal(st.score,(round+1)*88);g.step(1.3);
}
assert.equal(g.state.over,true);assert.equal(g.state.score,352);assert.equal(g.state.badge,false);
g.start();g.step(2.3);const st=g.state;const wrong=st.list.findIndex(u=>!same(u,st.me));
for(let i=0;i<5;i++)g.choose(wrong);
assert.equal(st.rt,0);g.choose(st.list.findIndex(u=>same(u,st.me)));assert.equal(st.score,0);g.step(.01);assert.equal(st.ph,"res");
assert.equal(PRPG.umbrellaRecord(390,20),390);assert.equal(PRPG.umbrellaRecord("400",100),100);assert.equal(PRPG.umbrellaRecord(401,-1),0);
console.log("umbrella practice: original round mechanics, uniqueness, timeout, record passed");

 // Native-dialog card ownership: stale buttons from previous rounds/sessions,
 // delayed close events, and visibility pauses must not affect the new game.
function checkOwnership(code,eq,ok){
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.style={};this.open=false;this.textContent="";}
  append(...x){this.children.push(...x)}
  replaceChildren(...x){this.children=x}
  contains(x){return this===x||this.children.some(c=>c.contains(x))}
  setAttribute(){} addEventListener(k,f){this.events[k]=f}
  showModal(){this.open=true} close(){this.open=false} focus(){}
 }
 const body=new E("body"),aside=new E("aside"),msg=new E("p"),frames=new Map(),docEvents={},storage=new Map([["postech.umbrella.best.v1","390"]]);
 let seq=0,now=0,seed=42;
 const document={body,hidden:false,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>msg,addEventListener:(k,f)=>docEvents[k]=f};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const P={keys:new Set(["w"])};
 new Function("PRPG","document","localStorage","requestAnimationFrame","cancelAnimationFrame",code)(P,document,localStorage,f=>{frames.set(++seq,f);return seq},id=>frames.delete(id));
 const create=P.createUmbrellaGame;let game;
 P.createUmbrellaGame=()=>game=create(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
 P.initUmbrellaPractice({avatar:{visible:true},activeVehicle:null});
 const open=aside.children[0],d=body.children[0],root=d.children[3];
 const tick=()=>{now+=250;const f=[...frames.values()];frames.clear();for(const fn of f)fn(now)};
 const until=pred=>{for(let i=0;i<200&&!pred();i++)tick();ok(pred());};
 open.onclick();const oldStart=root.children[1];oldStart.onclick();until(()=>game.state.ph==="find");
 const wrongIndex=()=>game.state.list.findIndex(u=>u.c!==game.state.me.c||u.p!==game.state.me.p||u.h!==game.state.me.h);
 const rightIndex=()=>game.state.list.findIndex(u=>u.c===game.state.me.c&&u.p===game.state.me.p&&u.h===game.state.me.h);
 const stale=root.children[2].children[wrongIndex()];
 root.children[2].children[rightIndex()].onclick();until(()=>game.state.round===1&&game.state.ph==="find");
 const before=game.state.rt,score=game.state.score;stale.onclick();eq(game.state.rt,before);eq(game.state.score,score);
 d.close();open.onclick();const fresh=root.children;oldStart.onclick();eq(root.children,fresh);eq(frames.size,0);
 root.children[1].onclick();eq(frames.size,1);d.events.close();eq(frames.size,1);eq(d.open,true);
 until(()=>game.state.ph==="find");const rt=game.state.rt;document.hidden=true;docEvents.visibilitychange();for(let i=0;i<8;i++)tick();eq(game.state.rt,rt);document.hidden=false;docEvents.visibilitychange();tick();eq(game.state.rt,rt);
 for(let i=0;i<4;i++){until(()=>game.state.ph==="find");root.children[2].children[rightIndex()].onclick();until(()=>game.state.over||game.state.ph==="show");}
 eq(game.state.over,true);eq(frames.size,0);ok(Number(storage.get("postech.umbrella.best.v1"))>=390);
 const retry=root.children[2],back=root.children[3];retry.onclick();const playing=root.children;back.onclick();eq(root.children,playing);eq(frames.size,1);
 d.close();d.events.close();eq(frames.size,0);open.onclick();const menu=root.children;retry.onclick();back.onclick();eq(root.children,menu);eq(frames.size,0);
}
checkOwnership(fs.readFileSync("activities.js","utf8"),assert.equal,assert.ok);
console.log("umbrella practice: card ownership passed");
