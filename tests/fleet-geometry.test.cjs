const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('fleet-models.js','utf8');
// Synthetic geometry fixture; browser and performance checks remain separate.

class Attribute {
 constructor(values,size){this.array=new Float32Array(values);this.count=values.length/size;}
 getX(i){return this.array[i*3]} getY(i){return this.array[i*3+1]} getZ(i){return this.array[i*3+2]}
 setXYZ(i,x,y,z){this.array.set([x,y,z],i*3)}
}
class Geometry {
 constructor(){this.attributes={}}
 setAttribute(k,a){this.attributes[k]=a;return this}
 computeVertexNormals(){} computeBoundingSphere(){}
}
class Vector {
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}
 normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;this.x/=n;this.y/=n;this.z/=n;return this}
 fromBufferAttribute(a,i){this.x=a.getX(i);this.y=a.getY(i);this.z=a.getZ(i);return this}
 applyMatrix4(m){this.x+=m.x;this.y+=m.y;this.z+=m.z;return this}
 applyNormalMatrix(){return this}
}
class Color {constructor(){this.r=.25;this.g=.5;this.b=.75}}
class Material {}
class Matrix {getNormalMatrix(){return this}}
const T={Color,MeshPhongMaterial:Material,MeshStandardMaterial:Material,BufferGeometry:Geometry,Float32BufferAttribute:Attribute,BufferAttribute:Attribute,Vector3:Vector,Matrix3:Matrix};
const win={THREE:T,FleetSpecs:{fixture:{}}};
const marker="window.FleetModels={";
assert(source.includes(marker),"private helper hook changed");
new Function("window",source.replace(marker,"window.audit={shape,tri,geometry,part,paintNormals,parkedGeometry,cache};"+marker))(win);
const {shape,tri,geometry,part,paintNormals,parkedGeometry,cache}=win.audit;
const s=shape();
assert(part(null,"empty",s)===null,"empty geometry must not instantiate a mesh");
const expected=[];
for(let i=0;i<1025;i++){
 const a=[i*.1,.123456789,-i],b=[i+.01,.2,3],c=[i+.03,-.4,7];
 expected.push(...a,...b,...c);tri(s,0xffffff,a,b,c);
}
const g=geometry(s),p=g.attributes.position,col=g.attributes.color;
assert(p.array.length===expected.length&&col.array.length===expected.length,"capacity tail leaked into geometry");
assert(p.array.every((v,i)=>v===Math.fround(expected[i])),"vertex order or value changed");
assert(col.array.every((v,i)=>v===[.25,.5,.75][i%3]),"color order changed");
const sm=new Geometry();
sm.setAttribute("position",new Attribute([0,0,0,0,0,0,0,0,0,20,0,0,20,0,0],3));
sm.setAttribute("normal",new Attribute([1,0,0,.98,.2,0,0,1,0,1,0,0,.98,.2,0],3));
sm.setAttribute("color",new Attribute(Array(15).fill(.5),3));
paintNormals({children:[{name:"wheel-test",geometry:sm}]});
const n=sm.attributes.normal;
assert(Math.abs(n.getY(0)-n.getY(1))<1e-6&&n.getY(0)>.09,"shared normals did not smooth");
assert(n.getY(2)===1&&n.getX(2)===0,"hard edge was blurred");
assert(Math.abs(n.getY(3)-n.getY(0))<1e-6&&Math.abs(n.getY(4)-n.getY(1))<1e-6,"fallback key differs");
const mesh=(indexed,x)=>{
 const geo=new Geometry().setAttribute("position",new Attribute([0,0,0,1,0,0,0,1,0],3))
 .setAttribute("normal",new Attribute([0,0,1,0,0,1,0,0,1],3))
 .setAttribute("color",new Attribute([1,0,0,0,1,0,0,0,1],3));
 if(indexed)geo.index={count:3,getX:i=>[2,0,1][i]};
 return {isMesh:true,geometry:geo,matrixWorld:{x,y:0,z:0}};
};
const nodes=[mesh(true,2),mesh(false,5)];
cache.set("fixture:default",{updateMatrixWorld(){},traverseVisible(fn){nodes.forEach(fn)}});
const parked=parkedGeometry("fixture");
assert(parkedGeometry("fixture")===parked,"parked cache identity changed");
assert(JSON.stringify([...parked.attributes.position.array])===JSON.stringify([2,1,0,2,0,0,3,0,0,5,0,0,6,0,0,5,1,0]),"parked indexed/nonindexed vertex order changed");
assert(JSON.stringify([...parked.attributes.color.array])===JSON.stringify([0,0,1,1,0,0,0,1,0,1,0,0,0,1,0,0,0,1]),"parked color order changed");
assert(parked.attributes.normal.array.every((v,i)=>v===(i%3===2?1:0)),"parked normals changed");

console.log('Fleet geometry allocation, normals, parking order and cache passed');
