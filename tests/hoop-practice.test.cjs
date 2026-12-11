const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const P={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../activities.js'),'utf8'),{PRPG:P});
const game=P.createHoopPractice(()=>.99);
for(let i=0;i<5;i++){
 const s=game.state;
 assert.equal(s.dist,[2,3.5,5,6,7][i]);
 assert.equal(s.zc,.62);
 assert.ok(Math.abs(s.zw-Math.max(.05,Math.min(.14,.15-s.dist*.011)))<1e-12);
 const old=game.marker();game.step(-1);game.step(NaN);assert.equal(game.marker(),old);
 game.step(Math.asin(.24)/(s.spd*3.2));assert.equal(game.shoot().made,true);
}
assert.equal(game.state.over,true);assert.equal(game.state.made,5);assert.equal(game.shoot(),null);
const miss=P.createHoopPractice(()=>.99);miss.step(1.5*Math.PI/(miss.state.spd*3.2));assert.equal(miss.shoot().made,false);
for(const roll of [.1,.9]){
 const g=P.createHoopPractice(()=>roll),s=g.state;
 g.step(Math.asin(2*(s.zc+s.zw*1.2)-1)/(s.spd*3.2));
 assert.equal(g.shoot().made,roll<.4);
}
assert.equal(P.hoopRecord(5,2),5);assert.equal(P.hoopRecord(9,3),3);assert.equal(P.hoopRecord("5",NaN),0);
console.log('Hoop donor timing and bounded completed-round records passed');
