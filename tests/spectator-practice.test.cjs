const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const PRPG={};vm.runInNewContext(fs.readFileSync("activities.js","utf8"),{PRPG});
const make=r=>{const g=PRPG.createSpectatorGame(()=>r);g.start();return g;};
let g=make(.8);g.step(.5);let i=g.state.seats.findIndex(s=>s.s==="e");assert(i>=0);g.choose(i);assert.equal(g.state.score,1);g.choose(i);assert.equal(g.state.score,1);g.choose(-1);g.choose(30);assert.equal(g.state.score,1);
g=make(.1);g.step(.5);i=g.state.seats.findIndex(s=>s.s==="b");assert(i>=0);g.choose(i);assert.equal(g.state.bad,1);g.choose(i);assert.equal(g.state.bad,1);assert.equal(g.state.score,0);
g=make(.8);for(let i=0;i<120;i++){g.step(.25);for(let j=0;j<30;j++)if(g.state.seats[j].s==="e")g.choose(j);}
assert(g.state.over);assert(g.state.score>=8);assert(g.state.badge);const score=g.state.score;g.choose(0);assert.equal(g.state.score,score);g.start();assert.equal(g.state.score,0);assert(!g.state.over);
assert.equal(PRPG.spectatorRecord(10,4),10);assert.equal(PRPG.spectatorRecord(10,12),12);assert.equal(PRPG.spectatorRecord("99",101),0);assert.equal(PRPG.spectatorRecord(null,NaN),0);
console.log("spectator guidance: donor grid, score, reservation guard, restart, record");
