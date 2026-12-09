const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const PRPG={};
vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"../memes.js"),"utf8"),{PRPG});
const ids=["sport-tachyons","sport-pobba","sport-passing"];
const progress=PRPG.sportsClubFieldProgress;
assert.equal(progress(ids,["club"],90,48).complete,true);
assert.equal(progress(ids,["club"],2200,47.2).complete,true);
for(const id of ids)assert.equal(progress(ids.filter(x=>x!==id),["club"],90,48).complete,false);
assert.equal(progress(ids,["reader"],90,48).complete,false);
assert.equal(progress(ids,["club"],89,48).complete,false);
assert.equal(progress(ids,["club"],90,48.01).complete,false);
for(const bad of [null,undefined,{},true,"90",Infinity,-1,2201])assert.equal(progress(ids,["club"],bad,48).complete,false);
for(const bad of [null,undefined,{},true,"48",Infinity,0,47.19])assert.equal(progress(ids,["club"],90,bad).complete,false);
assert.equal(progress(["sport-tachyons","sport-tachyons","sport-tachyons"],["club"],90,48).counts.words,1);
assert.equal(progress(null,null,null,null).complete,false);
for(const id of ids){
 const rows=PRPG.WIKI_LEXICON.filter(row=>row[0]===id);
 assert.equal(rows.length,1);
 assert.ok(rows[0][4].includes("student"));
 assert.ok(rows[0][5].includes("postech.ac.kr"));
}
console.log("sports club field progress, legacy scores and discovery IDs passed");
