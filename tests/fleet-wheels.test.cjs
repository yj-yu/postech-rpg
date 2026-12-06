/* Wheel rig regression using actual source and minimal Three.js test doubles. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
function exercise(modelSource,adapterSource,check){
 class Vec{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}normalize(){return this;}fromArray(v){[this.x,this.y,this.z]=v;return this;}}
 class Group{constructor(){this.position=new Vec();this.rotation={x:0,y:0,z:0};this.children=[];this.userData={};}add(m){this.children.push(m);}}
 class Geo{constructor(){this.attributes={};}setAttribute(k,v){this.attributes[k]=v;}computeVertexNormals(){}computeBoundingSphere(){}translate(x,y,z){const a=this.attributes.position.array;for(let i=0;i<a.length;i+=3){a[i]+=x;a[i+1]+=y;a[i+2]+=z;}}}
 class Attr{constructor(a){this.array=new Float32Array(a);}}
 class Color{constructor(n){this.r=(n>>16&255)/255;this.g=(n>>8&255)/255;this.b=(n&255)/255;}}
 class Mesh extends Group{constructor(g,m){super();this.geometry=g;this.material=m;}}
 const THREE={Vector3:Vec,Group,BufferGeometry:Geo,Float32BufferAttribute:Attr,Color,Mesh,MeshPhongMaterial:class{},MeshStandardMaterial:class{}};
 const specs={car:{kind:"car",length:4.7},pcx:{kind:"moto",length:1.9}};
 const window={THREE,FleetSpecs:specs};
 const injected=modelSource.replace("window.FleetModels={specs,","window.testWheels={wheelPart,wheel,shape};window.FleetModels={specs,");
 new Function("window",injected)(window);
 const {wheelPart,wheel,shape}=window.testWheels;
 const close=(a,b)=>check(Math.abs(a-b)<1e-9,"expected "+a+" = "+b);
 // Splitting assemblies must preserve all original vertex positions/colors.
 for(const [style,r,x] of [["avante",.343,.83],["pcx",.252,.036],["bus",.49,1.12],["ioniq5police",.371,.83],["roadster",.355,.87]]){
  const root=new Group();
  for(const z of [-1.5,1.5])for(const side of [-1,1]){
   const s=shape();wheel(s,side*x,r,z,r,.20,side,style);
   const part=wheelPart(root,side*x,r,z,r,.20,side,style);
   check(part.name==="wheel-"+(z>0?"front":"rear")+"-"+side,"stable name");
   check(part.geometry.attributes.color.array.join()===s.c.map(Math.fround).join(),"colors");
   const v=part.geometry.attributes.position.array,offset=[part.position.x,part.position.y,part.position.z];
   // Position builders may reserve capacity. The color count is the emitted length.
   check(v.length===s.c.length,"vertex count");
   for(let i=0;i<v.length;i++)check(v[i]===Math.fround(Math.fround(s.p[i])-offset[i%3]),"float32 vertex and pivot");
   if(style==="pcx")close(part.position.x,0);
  }
  window.FleetModels.poseWheels(root,.25,.3);
  for(const part of root.children){close(part.rotation.x,.25/r);close(part.rotation.y,part.userData.frontWheel?.3:0);check(part.rotation.order==="YXZ","rotation order");}
  window.FleetModels.poseWheels(root,-.25,0);for(const part of root.children){close(part.rotation.x,0);close(part.rotation.y,0);}
 }
 // Drive the actual adapter against minimal model fixtures.
 const F=window.FleetModels;
 F.create=()=>{const g=new Group();g.userData.wheelContact={front:1.4,rear:-1.4};for(const z of [-1.4,1.4])for(const side of [-1,1])wheelPart(g,side*.8,.35,z,.35,.2,side,"avante");return g;};
 let changes=[];F.occupant=(m,i,on)=>changes.push(on);
 const PRPG={};new Function("PRPG","FleetSpecs","FleetModels",adapterSource)(PRPG,specs,F);
 const v=PRPG.fleetVisual(THREE,"car"),other=PRPG.fleetVisual(THREE,"car"),wheel0=v.mesh.children[0],front=v.mesh.children[2];
 v.root.rotation.y=Math.PI;v.update(0,0,0,true);
 v.root.position.z=-.7;v.update(9,0,.02,true);close(wheel0.rotation.x,2);
 // No actual displacement on impact, regardless of requested speed.
 v.update(15,.35,.02,true);close(wheel0.rotation.x,2);check(front.rotation.y<0,"right steering sign");
 v.root.position.z=0;v.update(-9,0,.02,true);close(wheel0.rotation.x,0);
 v.root.rotation.y=-Math.PI+.02;v.root.position.z=.2;v.update(-4,0,.02,true);check(front.rotation.y<0,"wrapped reverse steering");
 v.update(0,0,0,false);close(front.rotation.y,0);close(other.mesh.children[0].rotation.x,0);
 check(changes.join()==="true,false","occupancy transitions");
}
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
exercise(read("fleet-models.js"),read("fleet-adapter.js"),(ok,label)=>assert.ok(ok,label));
console.log("wheel geometry, displacement, reverse, steering and occupancy passed");
