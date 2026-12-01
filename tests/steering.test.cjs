const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync('fleet-adapter.js','utf8'),c);
const P=c.PRPG,car={length:4.71,kind:'car'},bus={length:10,kind:'car'},bike={length:1.935,kind:'moto'};
const turn=(s,v,spec)=>P.vehicleHeading(0,s,v,.02,spec);
assert(turn(1,5,car)>0);assert.equal(turn(-1,5,car),-turn(1,5,car));assert.equal(turn(1,-5,car),-turn(1,5,car));assert.equal(turn(1,0,car),0);
assert(turn(1,5,bus)<turn(1,5,car));assert(turn(1,5,bike)>turn(1,5,car));assert(turn(1,20,car)/20<turn(1,5,car)/5);
assert.equal(P.smoothSteer(0,1,.02),.12);let s=1;for(let i=0;i<50;i++)s=P.smoothSteer(s,0,.02);assert(s<.002&&s>0);
console.log('Gwanak steering: reverse, symmetry, speed, wheelbase and recentering passed');
