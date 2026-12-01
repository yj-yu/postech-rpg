const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('campus-lighting.js','utf8'),ctx);
const state=ctx.PRPG.campusLightState;
const at=(h,m=0)=>Date.UTC(2026,11,1,h-9,m);
assert.equal(state(at(0)).daylight,0);
assert.equal(state(at(6,30)).daylight,.5);
assert.equal(state(at(12)).daylight,1);
assert.equal(state(at(18,30)).daylight,.5);
assert.equal(state(at(22)).night,1);
assert.equal(state(at(23,59)+60000).minute,0);
for(let m=0;m<1440;m++){const s=state(at(0,m));assert(s.daylight>=0&&s.daylight<=1);assert.equal(s.daylight+s.night,1);}
console.log('KST lighting boundary and range checks passed');
