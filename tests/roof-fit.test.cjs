const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../real-world.js'),'utf8'),ctx);
// Concave footprint of POSCO International Center, OSM way 135973462,
// from Pages run 46690613499 (OSM contributors, ODbL). Coordinates in local metres.
const ring=[[-214.8,147.4],[-206.4,138.2],[-199.4,141.1],[-193.9,134.8],[-189,126.2],[-184.9,120.5],[-180.8,109.4],[-179.4,97.4],[-178.4,87.3],[-179.1,78.3],[-187.3,77.8],[-188.5,69.6],[-180.3,68.1],[-182,63.3],[-168.5,60.5],[-165.4,68.6],[-164.6,74.2],[-164.1,78.2],[-164.4,87.4],[-166.1,99],[-162.5,99.7],[-162.7,105.8],[-164,113.7],[-166.6,120.5],[-169.7,127.2],[-172.4,132.8],[-175.5,131.5],[-178.9,139],[-182.8,145.8],[-188.1,153.1],[-192.7,156.7],[-196.5,160.9],[-200.2,164.3]];
function inside(x,z,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
for(const p of [ring,[...ring].reverse(),ring.map(([x,z])=>[z,x]),[[0,0],[60,0],[60,16],[0,16]]]){
 const f=ctx.fitRoofStrip(p);assert(f&&f.radius>=3&&f.span>=8);
 for(let u=-10;u<=10;u++)for(let v=-10;v<=10;v++){
  const a=u*f.span/20,b=v*f.radius/10;
  assert(inside(f.x+(f.alongZ?b:a),f.z+(f.alongZ?a:b),p),'roof projects outside footprint');
 }
}
assert.equal(ctx.fitRoofStrip([[0,0],[2,0],[2,20],[0,20]]),null);
// CI checks the pure fit before dependencies are installed. With the existing
// Pages Three.js bundle, additionally test the actual rendered mesh vertices.
if(process.env.POSTECH_THREE_PATH){
 const T=require(path.resolve(process.env.POSTECH_THREE_PATH));
 for(const p of [ring,ring.map(([x,z])=>[z,x])]){
  const parent=new T.Group(),height=19.5;
  ctx.addPoscoCurvedRoof(T,parent,p,[0,0],height);parent.updateMatrixWorld(true);
  const roof=parent.getObjectByName('posco-curved-roof');assert(roof);
  const attr=roof.geometry.attributes.position;let top=-Infinity;
  for(let i=0;i<attr.count;i++){
   const v=new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(roof.matrixWorld);
   assert(v.y>=height-1e-5,'roof dips below slab');assert(inside(v.x,v.z,p),'mesh outside footprint');top=Math.max(top,v.y);
  }
  assert(top>height+.5,'roof must arch above slab');
 }
 console.log('Actual Three.js roof mesh checks passed');
}
console.log('Roof strip fit checks passed');
