const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"..","activities.js"),"utf8");
const P=new Function("const PRPG={};\n"+source+"\nreturn PRPG;")();
let g=P.createTugPractice();
assert.equal(g.state().rope,0);
assert.equal(g.pull().rope,3);
assert.equal(g.pull().rope,3,"one pull per sweep");
assert.equal(g.tick(NaN).pos,0);
g=P.createTugPractice();
let n=0;
while(!g.state().over&&n++<4000){const s=g.tick(.05);if(!s.used&&Math.abs(s.pos-50)<=4)g.pull();}
assert.equal(g.state().win,true,"perfect timing wins");
assert.equal(g.state().over,true);
const end=g.state();assert.deepEqual(g.tick(.05),end);
g=P.createTugPractice();n=0;while(!g.state().over&&n++<1000)g.tick(.05);
assert.equal(g.state().win,false);assert.equal(g.state().over,true,"no input loses");
for(const x of [null,-1,2,"1",{},[]])assert.equal(P.tugRecord(x,x),0);
assert.equal(P.tugRecord(1,null),1);assert.equal(P.tugRecord(0,1),1);
console.log("tug practice: core and record checks passed");
