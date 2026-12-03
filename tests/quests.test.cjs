const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('quests.js','utf8'),ctx);const q=ctx.PRPG;const map=JSON.parse(fs.readFileSync('campus.json','utf8'));const ids=new Set(map.poi.map(p=>p.id));for(const v of q.QUESTS)for(const id of v.places)assert(ids.has(id));assert(q.questProgress(new Set()).every(x=>!x.complete));assert(q.questProgress(ids).every(x=>x.complete));assert.equal(q.questProgress(new Set(['admin','student','library'])).filter(x=>x.complete).length,1);console.log('Quest data and progress tests passed');
// The deployed OSM inventory leaves 3 gameplay IDs unmatched: the festival has no fixed
// public venue and the POSCO/marine zones are fictional.
const missing=new Set(['festival','steel','marine']);
const world={D:{...map,prototype:false,poi:map.poi.filter(p=>!missing.has(p.id))}};
const active=q.worldQuestProgress(world,new Set());
assert.equal(active.length,9);assert.equal(active.filter(x=>x.blocked).length,1);
assert.equal(active.filter(x=>!x.blocked).length,8);
assert(active.filter(x=>!x.blocked).every(x=>x.places.every(id=>world.D.poi.some(p=>p.id===id))));
const reachable=new Set(world.D.poi.map(p=>p.id)),finished=q.worldQuestProgress(world,reachable);
assert.equal(finished.filter(x=>x.complete).length,8);
assert.equal(finished.filter(x=>x.blocked&&x.complete).length,0);
const oldSave=q.worldQuestProgress(world,ids);assert(oldSave.every(x=>x.complete&&!x.blocked));
assert.equal(q.worldQuestProgress({D:{...map,prototype:true}},ids).length,6);
const reward=rows=>rows.filter(x=>x.complete).reduce((s,x)=>s+x.reward,0);
assert.equal(reward(finished),270);
