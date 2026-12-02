const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const c={PRPG:{}};vm.createContext(c);for(const file of ['collision.js','real-world.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);const P=c.PRPG;const D={bounds:[0,0,10,20],hm:{n:2,v:[10,20,30,40]}};assert.equal(P.heightSampler(D)(5,10),15);assert.equal(P.heightSampler(D)(10,20),30);assert(!P.validRealMap({prototype:true}));const s=[{x0:0,z0:0,x1:10,z1:10,ring:[[0,0],[10,0],[0,10]]}];assert(!P.canStand(2,2,.5,s,100));assert(P.canStand(9,9,.5,s,100));assert(!P.canStand(5,20,.5,[],[0,0,10,20]));const saddle=P.heightSampler({bounds:[0,0,10,10],hm:{n:2,v:[0,0,0,20]}});assert.equal(saddle(5,5),0);assert.equal(saddle(2.5,2.5),0);assert.equal(saddle(7.5,7.5),10);assert.equal(saddle(10,10),20);assert.equal(saddle(-10,-10),0);console.log('real terrain interpolation and polygon collision passed');
const slope=(x,z)=>z*.28+x*.03;
const treads=P.stairTreads([[0,0],[0,10],[1,20],[1,20],[2,28]],slope);
assert.equal(treads.length,78);
for (const {x,z,top} of treads) assert.equal(P.stairWalkingHeight(treads,slope,x,z),top);
assert.equal(P.stairWalkingHeight(treads,slope,4,1),slope(4,1));
assert.equal(P.stairWalkingHeight(treads,slope,0,-2),slope(0,-2));
assert.equal(P.stairTreads([[0,0],[0,0]],slope).length,0);
