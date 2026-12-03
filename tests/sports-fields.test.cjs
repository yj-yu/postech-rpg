// OSM pitch/track polygons become surfaces, regulation-sized markings and goals.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync('sports-fields.js','utf8'),c);const P=c.PRPG;
const rect=(cx,cz,L,W,a=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[cx+Math.cos(a)*u*L/2-Math.sin(a)*v*W/2,cz+Math.sin(a)*u*L/2+Math.cos(a)*v*W/2]);
const f=P.fieldFrame(rect(10,20,106,61,.4));
assert(Math.abs(f.L-106)<1e-6&&Math.abs(f.W-61)<1e-6);assert(Math.abs(f.c[0]-10)<1e-6&&Math.abs(f.c[1]-20)<1e-6);
const tall=P.fieldFrame(rect(0,0,20,40));assert(tall.L>tall.W);
const D={a:[
 {t:'pitch',sport:'soccer',osm:1,p:rect(0,0,106,61)},
 {t:'track',sport:'running',osm:2,p:rect(0,0,115,71)},
 {t:'pitch',sport:'tennis',osm:3,p:rect(200,0,46,41)},
 {t:'pitch',sport:'basketball',osm:4,p:rect(-200,0,26,15)},
 {t:'pitch',sport:'tennis',osm:5,p:rect(900,0,46,41)},
 {t:'parking',p:rect(0,100,30,20)}]};
const plan=P.sportsFieldPlan(D);
assert.equal(plan.fields.map(x=>x.osm).join(),'2,1,3,4','track first, far court skipped, parking ignored');
assert(plan.lines.length>60&&plan.lines.every(r=>r.length===4&&r.flat().every(Number.isFinite)));
const goals=plan.props.filter(p=>p.color===0xf4f4f0&&p.h>2);assert.equal(goals.length,4,'two soccer goal post pairs');assert.equal(plan.props.filter(p=>p.color===0xf4f4f0&&p.sv===1.8).length,2,'two backboards');
const nets=plan.props.filter(p=>p.color===0x1f2422);assert.equal(nets.length,2,'two tennis courts fit in a 46x41 pad');
assert(P.sportsFieldPlan({a:[]}).fields.length===0);
console.log('sports fields plan passed');
