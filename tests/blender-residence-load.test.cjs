const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../real-world.js'),'utf8');
const ids=[136242911,136240952];
const buildings=ids.map((osm,i)=>({osm,c:[i*200,0],p:[[i*200,0],[i*200+10,0],[i*200,10]],h:15,fl:5}));
const rows=buildings.map(b=>({osm:b.osm,file:b.osm+'.glb',sha256:(b.osm===ids[0]?'a':'b').repeat(64),center:b.c,ring:b.p,height:b.h,floors:b.fl,panels:12,triangles:120,bytes:1024,status:'reference-informed-schematic'}));
function fixture(models,fail=[],invalid=[],wrongMesh=[],beforeLoad=()=>{}){
 const loads=[],urls=[],warn=[],shells=buildings.map(b=>{const fallback={visible:true,userData:{panelCount:12}};return {userData:{osmWayId:b.osm},fallback,children:[],getObjectByName(){return fallback},add(o){this.children.push(o)}}});
 let constructors=0,updates=0;
 const w={D:{b:buildings},scene:{traverse(fn){shells.forEach(fn)}},avatar:{position:{x:0,z:0}},options:{quality:'low'},updateLandmarks(){updates++}};
 const PRPG={},THREE={GLTFLoader:class{constructor(){constructors++}async loadAsync(url){const id=Number(url.split('/').pop().split('.')[0]);loads.push(id);urls.push(url);await beforeLoad(id);if(fail.includes(id))throw Error('mock missing GLB');return {scene:invalid.includes(id)?null:{isObject3D:true,position:{set(...v){this.value=v}},traverse(fn){if(wrongMesh.includes(id))return;fn({isMesh:true,geometry:{index:{count:360},getAttribute(){return {count:100}}}})}}}}}};
 vm.runInNewContext(source,{PRPG,THREE,fetch:async()=>({ok:true,json:async()=>({schema:1,models})}),console:{warn(...a){warn.push(a)}}});
 return {w,shells,loads,urls,warn,run:()=>PRPG.initBlenderResidences(w),get constructors(){return constructors},get updates(){return updates}};
}
async function run(){
 for(const bad of ids){
  const f=fixture(rows,[bad]),good=ids.find(id=>id!==bad),idx=ids.indexOf(good),badIdx=ids.indexOf(bad),a=await f.run();
  assert.equal(a.length,1);assert.equal(a[0].id,good);assert.equal(f.w.blenderResidences,a);assert.deepEqual(f.loads,ids);assert.equal(f.warn.length,1);
  assert.equal(f.shells[badIdx].fallback.visible,true);assert.equal(f.shells[badIdx].children.length,0);
  f.w.avatar.position.x=buildings[idx].c[0];f.w.updateLandmarks(0);
  assert.equal(a[0].detail.visible,true);assert.equal(a[0].fallback.visible,false);
  f.w.avatar.position.x+=65;f.w.updateLandmarks(0);assert.equal(a[0].detail.visible,true);
  f.w.avatar.position.x+=10;f.w.updateLandmarks(0);assert.equal(a[0].detail.visible,false);assert.equal(a[0].fallback.visible,true);assert.equal(f.updates,3);
 }
 // A later slow download must not gate the first verified model's LOD.
 let entered,release;
 const secondStarted=new Promise(resolve=>{entered=resolve});
 const secondGate=new Promise(resolve=>{release=resolve});
 const progressive=fixture(rows,[],[],[],id=>{if(id===ids[1]){entered();return secondGate}});
 const ready=progressive.run();
 try{
  await secondStarted;
  assert.equal(progressive.w.blenderResidences.length,1);
  const first=progressive.w.blenderResidences[0];
  progressive.w.updateLandmarks(0);
  assert.equal(first.detail.visible,true);assert.equal(first.fallback.visible,false);
  progressive.w.avatar.position.x=75;progressive.w.updateLandmarks(0);
  assert.equal(first.detail.visible,false);assert.equal(first.fallback.visible,true);
  assert.equal(progressive.shells[1].fallback.visible,true);
  assert.equal(progressive.updates,2);
 }finally{release()}
 assert.equal((await ready).length,2);
 // The nearest building is loaded first even if its manifest row comes later.
 const nearSecond=fixture([rows[0],null,rows[1]]);
 nearSecond.w.avatar.position.x=200;
 assert.equal((await nearSecond.run()).length,2);
 assert.deepEqual(nearSecond.loads,[ids[1],ids[0]]);
 // Equal distances preserve source order; sorting never changes the manifest.
 const reversed=[rows[1],rows[0]];
 const tie=fixture(reversed);tie.w.avatar.position.x=100;
 assert.equal((await tie.run()).length,2);
 assert.deepEqual(tie.loads,[ids[1],ids[0]]);
 const nearFirst=fixture(reversed);
 assert.equal((await nearFirst.run()).length,2);
 assert.deepEqual(nearFirst.loads,ids);
 assert.deepEqual(reversed.map(r=>r.osm),[ids[1],ids[0]]);
 const unknown=fixture(reversed);unknown.w.avatar.position.x=NaN;
 assert.equal((await unknown.run()).length,2);
 assert.deepEqual(unknown.loads,[ids[1],ids[0]]);
 const duplicate=fixture([rows[0],rows[0],rows[1]]),a=await duplicate.run();assert.equal(a.length,2);assert.deepEqual(duplicate.loads,ids);assert.deepEqual(duplicate.urls,rows.map(r=>'models/blender-buildings/'+r.file+'?v='+r.sha256));
 const missingDigest=fixture([{...rows[0],sha256:undefined},rows[1]]);assert.equal((await missingDigest.run()).length,1);assert.deepEqual(missingDigest.loads,[ids[1]]);assert.equal(missingDigest.shells[0].fallback.visible,true);
 const badDigest=fixture([{...rows[0],sha256:'bad'},{...rows[1],sha256:'a'.repeat(63)}]);assert.equal((await badDigest.run()).length,0);assert.equal(badDigest.constructors,0);assert.equal(badDigest.shells.every(s=>s.fallback.visible),true);
 const wrong=fixture([{...rows[0],bytes:12000000},{...rows[1],center:[999,999]},null]);assert.equal((await wrong.run()).length,0);assert.equal(wrong.constructors,0);
 const stale=fixture([{...rows[0],floors:4},{...rows[1],panels:13}]);assert.equal((await stale.run()).length,0);assert.equal(stale.constructors,0);assert.equal(stale.shells.every(s=>s.fallback.visible),true);
 const emptyScene=fixture(rows,[],[],[ids[0]]);assert.equal((await emptyScene.run()).length,1);assert.equal(emptyScene.shells[0].fallback.visible,true);assert.equal(emptyScene.shells[0].children.length,0);
 const mismatched=fixture([{...rows[0],triangles:119},rows[1]]);assert.equal((await mismatched.run()).length,1);assert.equal(mismatched.warn.length,1);assert.equal(mismatched.shells[0].fallback.visible,true);
 const empty=fixture([]),old=empty.w.updateLandmarks;assert.equal((await empty.run()).length,0);assert.equal(empty.constructors,0);assert.equal(empty.w.updateLandmarks,old);
 const malformed=fixture(rows,[],ids),originalUpdate=malformed.w.updateLandmarks;assert.equal((await malformed.run()).length,0);assert.equal(malformed.w.updateLandmarks,originalUpdate);assert.equal(malformed.warn.length,2);assert.equal(malformed.shells.every(s=>s.fallback.visible&&s.children.length===0),true);
 console.log('Blender residence: partial load failures, duplicate rows, budget/footprint guard, empty manifest and LOD recovery passed');
}
run().catch(e=>{console.error(e);process.exitCode=1});
