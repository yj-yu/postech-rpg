// Synthetic grade only; actual DEM and near/far verification run in Pages CI.
const fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../real-world.js'),'utf8'),ctx);
const PRPG=ctx.PRPG;
const b={osm:136961597,fl:4},ring=[[0,0],[22,0],[22,12],[0,12]],height=16,base=50;
const plain=PRPG.piaiFacadePlan(b,ring,height);
const windowParts=p=>['glazing','window-frame','mullion','window-sill'].includes(p.part);
const serial=x=>JSON.stringify(x);
function check(v,m){if(!v)throw Error(m);}
check(plain.length>0,'missing baseline');
check(serial(PRPG.piaiFacadePlan(b,ring,height,()=>base,base))===serial(plain),'flat plan changed');
for(const R of [ring,[...ring].reverse()]){
 const flat=PRPG.piaiFacadePlan(b,R,height);
 const grade=(x,z)=>base+Math.max(0,x)*.32;
 const sloped=PRPG.residenceFacadePlan(b,R,height,null,null,grade,base);
 check(sloped.length<flat.length,'expected buried bay omission');
 check(sloped.some(p=>p.part==='glazing')&&sloped.some(p=>p.part==='mullion'),'visible windows lost');
 check(serial(sloped.filter(p=>!windowParts(p)))===serial(flat.filter(p=>!windowParts(p))),'cladding or roof changed');
 for(const p of sloped.filter(windowParts)){
  const n=Math.max(1,Math.ceil((p.x2-p.x1)/.05));
  for(let k=0;k<=n;k++)for(const d of [Math.max(.005,p.depth-.11),p.depth]){
   const x=p.x1+(p.x2-p.x1)*k/n,h=grade(p.a[0]+p.ux*x+p.nx*d,p.a[1]+p.uz*x+p.nz*d);
   check(base+p.y1>=h,'buried window component '+p.part);
  }
 }
 const unknown=PRPG.piaiFacadePlan(b,R,height,()=>NaN,base);
 check(unknown.every(p=>!windowParts(p)),'unknown grade must not assert visible window');
}
check(PRPG.piaiFacadePlan({osm:1},ring,height).length===0,'wrong OSM ID accepted');
console.log('PIAI grade contact: flat parity, two winding directions, dense sample, unknown grade, ID guard passed');
