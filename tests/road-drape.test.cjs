const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context=vm.createContext({PRPG:{},console});
for(const file of ['graphics-shared.js','real-world.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
const PRPG=context.PRPG;
const map={bounds:[-10,-10,10,10],hm:{n:3,v:[0,10,0,10,0,10,0,10,0]}};
const ground=PRPG.heightSampler(map);
let samples=0;
function near(a,b,e=1e-8){if(Math.abs(a-b)>e)throw Error('Expected '+a+' ~= '+b);}
function area(v){let a=0;for(let k=0;k<v.length;k+=9)a+=Math.abs((v[k+3]-v[k])*(v[k+8]-v[k+2])-(v[k+5]-v[k+2])*(v[k+6]-v[k]))/2;return a;}
function check(v,offset){
 if(!v.length||v.length%9)throw Error('Invalid triangle array');
 for(let k=0;k<v.length;k+=9){
  for(let i=0;i<=8;i++)for(let j=0;j<=8-i;j++){
   const a=i/8,b=j/8,c=1-a-b;
   const x=v[k]*a+v[k+3]*b+v[k+6]*c,y=v[k+1]*a+v[k+4]*b+v[k+7]*c,z=v[k+2]*a+v[k+5]*b+v[k+8]*c;
   if(x< -10-1e-8||x>10+1e-8||z< -10-1e-8||z>10+1e-8||!Number.isFinite(y))throw Error('Invalid road point');
   near(y-ground(x,z),offset);samples++;
  }
 }
}
const roadPath=[[-6,-5],[-2,2],[5,5]];
for(const width of [2,8]){
 const raw=PRPG.roadRibbon(roadPath,width,ground);
 const fit=PRPG.drapeRoadTriangles(raw,map,ground,.16);
 check(fit,.16);near(area(raw),area(fit),1e-7);
}
const raw=PRPG.roadRibbon([[-12,0],[12,0]],2,ground);
const fit=PRPG.drapeRoadTriangles(raw,map,ground,.2);
check(fit,.2);near(area(fit),40);
const saddle=[-9,0,-9,-1,0,-2,-2,0,-1];
for(let k=0;k<9;k+=3)saddle[k+1]=ground(saddle[k],saddle[k+2])+.16;
const mid=[0,1,2].map(i=>(saddle[i]+saddle[3+i]+saddle[6+i])/3);
if(Math.abs(mid[1]-ground(mid[0],mid[2])-.16)<1)throw Error('Saddle fixture must reproduce road penetration');
const fitSaddle=PRPG.drapeRoadTriangles(saddle,map,ground,.16);
check(fitSaddle,.16);near(area(saddle),area(fitSaddle));
if(PRPG.drapeRoadTriangles([30,0,30,31,0,30,30,0,31],map,ground).length)throw Error('Off-map triangle not clipped');
console.log('DEM road drape regression passed: '+samples+' height samples');

 // A ribbon fully inside a DEM face must not be split; touching a boundary
 // or crossing a saddle remains subject to the exact clipping tests above.
const local=[-9,0,-9,-8,0,-9,-9,0,-8];
const localFit=PRPG.drapeRoadTriangles(local,map,ground,.2);
if(localFit.length!==9)throw Error('Single-face triangle should stay intact');
check(localFit,.2);near(area(local),area(localFit));
for(const [path,width,offset] of [[roadPath,2,.16],[[[-12,0],[12,0]],2,.2],[[[-10,-10],[10,10]],8,.16]]){
 let calls=0;
 const fit=PRPG.drapedRoadRibbon(path,width,map,(x,z)=>{calls++;return ground(x,z)},offset);
 const reference=PRPG.drapeRoadTriangles(PRPG.roadRibbon(path,width,ground),map,ground,offset);
 if(calls!==fit.length/3)throw Error('Redundant intermediate DEM sampling');
 if(fit.length!==reference.length||fit.some((v,i)=>v!==reference[i]))throw Error('Draped ribbon differs from original input');
 check(fit,offset);
}
console.log('Road fast-path and sample count regression passed: '+samples+' height samples');
