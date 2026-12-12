// Exercise actual facade atlas paint operations without a GPU; browser CI still required.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function run(source){
 const canvases=[];
 const document={createElement(tag){
  assert.equal(tag,'canvas');const ops=[];let offset=0;
  const ctx={fillStyle:'',strokeStyle:'',fillRect(x,y,w,h){ops.push({kind:'fill',color:this.fillStyle,x:x+offset,y,w,h});},
   drawImage(...args){ops.push({kind:'image',args:args.length});},save(){},restore(){offset=0;},
   translate(x){offset+=x;},createLinearGradient(){return {addColorStop(){}};},
   beginPath(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){}};
  const canvas={ops,getContext(){return ctx;}};canvases.push(canvas);return canvas;
 }};
 const THREE={CanvasTexture:class{constructor(image){this.image=image;this.repeat={};}},
  MeshStandardMaterial:class{constructor(options){Object.assign(this,options);}}};
 const ctx=vm.createContext({PRPG:{},document});vm.runInContext(source,ctx);
 const P=ctx.PRPG,cache=new Map();
 const profile=P.facadeProfile({osm:136243065,n:'대학원아파트 2동',k:'lecture',fl:15});
 assert.equal(profile.frontage,'graduate-veranda');
 const material=P.makeFacadeMaterial(THREE,profile,cache);
 assert.equal(P.makeFacadeMaterial(THREE,profile,cache),material);
 const ops=material.map.image.ops,W=256*profile.windowWidth,H=256*profile.windowHeight,x=(256-W)/2,y=(256-H)/2;
 assert.equal(ops.filter(o=>o.kind==='image').length,0,'No inherited generic shadows, sill or frame');
 for(let bay=0;bay<4;bay++){
  const left=x+256*bay,match=(color,x,y,w,h)=>ops.findIndex(o=>o.kind==='fill'&&o.color===color&&[o.x-x,o.y-y,o.w-w,o.h-h].every(n=>Math.abs(n)<1e-7));
  const wall=match(profile.wall,256*bay,0,256,256),frame=match('#454c51',left,y,W,H);
  const pane=match('#526976',left+4,y+4,W-8,H-8),rail=match('#454c51',left+4,y+4+(H-8)*.72-1.5,W-8,3);
  assert(wall>=0&&frame>wall&&pane>frame&&rail>pane,'Opaque wall, bounded frame, glass inset and rail order');
  for(const f of [.25,.5,.75])assert(match('#454c51',left+W*f-2,y+4,4,H-8)>pane,'Quarter mullion');
  assert(match('#adb4b1',left,y+H,W,4)>rail,'Bounded sill');
  // The existing Blender grade mask covers the window rectangle and 65mm below it.
  // No painted facade opening should leak sideways past that mask.
  const fills=ops.slice(wall+1,wall+9);
  assert.equal(fills.length,8);
  for(const o of fills){assert(o.x>=left-1e-7&&o.x+o.w<=left+W+1e-7&&o.y>=y-1e-7&&o.y+o.h<=y+H+4+1e-7);}
 }
 const other=P.facadeProfile({osm:123,n:'Other',k:'lecture',fl:4});
 const unrelated=P.makeFacadeMaterial(THREE,other,cache);
 assert(!unrelated.map.image.ops.some(o=>o.color==='#526976'),'Only graduate atlas changes');
 assert.equal(unrelated.map.image.ops.filter(o=>o.kind==='image').length,4,'Unrelated atlas retains generic base');
 assert.equal(canvases.length,4,'Cache avoids duplicate texture allocation');
}
if(require.main===module){run(fs.readFileSync('facade-models.js','utf8'));console.log('Graduate facade LOD atlas paint fixtures passed');}
module.exports={run};
