const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("activities.js","utf8"),c);const P=c.PRPG;
for(const rng of [()=>0,()=>.999,()=>.47]){const r=P.penaltyRound(rng);assert.equal(r.length,5);assert.equal(new Set(r).size,3);}
for(let k=0;k<3;k++)for(let lane=0;lane<3;lane++){const p=P.penaltyChance(k,lane);assert(p>0&&p<1);assert.equal(P.penaltyShot(k,lane,0).goal,true);assert.equal(P.penaltyShot(k,lane,p).goal,false);assert.equal(P.penaltyShot(k,lane,p/2).goal,true);if(k===lane)assert.equal(p,.20);else assert(p>.20);}
for(const args of [[-1,0,0],[0,3,0],[0,0,1],[0,0,NaN],[0,0,-.1],[0,1.5,0]])assert.equal(P.penaltyShot(...args),null);
assert.equal(P.penaltyRecord(5,2),5);assert.equal(P.penaltyRecord(2,4),4);assert.equal(P.penaltyRecord("5",9),0);assert.equal(P.penaltyRecord(null,3),3);
assert.equal(P.penaltyChance(0,2),.90);assert.equal(P.penaltyChance(1,0),.85);assert.equal(P.penaltyChance(2,1),.60);
console.log("Penalty round, chance boundaries, validation and best score passed");
