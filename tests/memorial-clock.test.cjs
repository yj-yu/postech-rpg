const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("real-world.js","utf8"),ctx);
const plan=ctx.PRPG.memorialClockPlan;
const check=(ring)=>{
 const beams=plan(ring,15);assert.equal(beams.length,68);
 assert.equal(beams.filter(b=>b.colour==="#743746").length,48);
 for(const b of beams){
  assert(b.width>0&&b.a.every(Number.isFinite)&&b.b.every(Number.isFinite));
  assert(Math.hypot(...b.a.map((v,i)=>v-b.b[i]))>0);
  for(const p of [b.a,b.b]){
   assert(p[1]>=15&&p[1]<=19.35+1e-9);
   let inside=false;for(let i=0;i<ring.length;i++){
    const a=ring[i],z=ring[(i+1)%ring.length];
    if((a[1]>p[2])!==(z[1]>p[2])&&p[0]<(z[0]-a[0])*(p[2]-a[1])/(z[1]-a[1])+a[0])inside=!inside;
   }assert(inside);
  }
 }
};
const rectangle=[[0,0],[25,0],[25,12],[0,12]],concave=[[0,0],[25,0],[25,8],[8,8],[8,20],[0,20]];
check(rectangle);check(rectangle.slice().reverse());check(concave);
assert.equal(plan([[0,0],[3,0],[3,3],[0,3]],15).length,0);
assert.equal(plan(rectangle,NaN).length,0);
console.log("memorial clock plan geometry passed");
