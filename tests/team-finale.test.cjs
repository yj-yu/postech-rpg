const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"..","memes.js"),"utf8");
const P=new Function("const PRPG={};\n"+source+"\nreturn PRPG;")();
const words=["stadium-life","gym-life"];
for(let mask=0;mask<32;mask++){
 const w=words.filter((_,i)=>mask&(1<<i));
 const relay=mask&4?48:55,tug=mask&8?1:0,talk=mask&16?["runner"]:["club"];
 const finale=P.teamFinaleProgress(w,relay,tug,talk);
 assert.equal(finale.complete,mask===31,"finale conditions "+mask);
 assert.equal(P.teamFieldProgress(w,relay).complete,(mask&7)===7,"old badge unchanged "+mask);
}
for(const bad of [null,undefined,"1",true,2,{},[]]){
 assert.equal(P.teamFinaleProgress(words,48,bad,["runner"]).complete,false);
}
for(const bad of [null,undefined,"48",NaN,Infinity,47,48.01]){
 assert.equal(P.teamFinaleProgress(words,bad,1,["runner"]).complete,false);
}
assert.equal(P.teamFinaleProgress(words.concat(words),47.2,1,["runner","runner"]).counts.words,2);
assert.equal(P.teamFinaleProgress(words,48,1,{runner:true}).complete,false);
assert.equal(P.teamFinaleProgress(null,48,1,["runner"]).complete,false);
console.log("sports day finale: separate derived badge and historical records pass");
