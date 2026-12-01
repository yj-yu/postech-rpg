const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync("activities.js","utf8");
const c={PRPG:{}};vm.runInNewContext(source,c);const P=c.PRPG;
for(const rng of [()=>0,()=>.999,()=>.42,Math.random]){
 for(let j=0;j<10;j++){
  const m=P.festivalSnackRound(rng);assert.equal(m.length,4);
  let ok=false;for(let mask=1;mask<1<<P.FESTIVAL_SNACKS.length;mask++){const ids=[];for(let i=0;i<P.FESTIVAL_SNACKS.length;i++)if(mask>>i&1)ids.push(i);const v=P.festivalSnackScore(m,ids);if(!v.over&&v.happy===4){ok=true;break;}}assert.ok(ok);
 }
}
const m=Array.from({length:4},()=>({like:"단것",cant:"초코"}));
assert.equal(P.festivalSnackScore(m,[0]).happy,0);
assert.equal(P.festivalSnackScore(m,[2]).happy,4);
assert.equal(P.festivalSnackScore(m,[2]).score,115);
assert.equal(P.festivalSnackScore(m,[0,1,2,3,4]).score,0);
assert.equal(P.festivalSnackScore(m,[2,2]),null);
assert.equal(P.festivalSnackScore(m,[12]),null);
assert.equal(P.festivalSnackRecord(260,100),260);
assert.equal(P.festivalSnackRecord("260",250),250);
assert.equal(P.festivalSnackRecord(361,0),0);
console.log("festival snack solvability, scoring, preference and save passed");
