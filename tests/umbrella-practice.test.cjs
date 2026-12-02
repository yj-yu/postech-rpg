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
