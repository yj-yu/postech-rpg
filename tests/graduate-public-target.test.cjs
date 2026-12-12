// Shared release-audit guards; standalone fixtures run in the normal unit suite.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const id=136243065;
function targetFor(args){
 if(args.length===0)return {base:'http://localhost:8765/postech-rpg/',expected:null,prefix:'graduate-published',status:'assembled-site-http-audit-passed'};
 assert(args.length===2&&args[0]==='--public'&&/^(?:[a-f0-9]{12}|[a-f0-9]{40})$/.test(args[1]),'Usage: node tests/graduate-published-browser.cjs [--public <deployed commit SHA>]');
 return {base:'https://yj-yu.github.io/postech-rpg/',expected:args[1].slice(0,12),prefix:'graduate-public',status:'public-pages-http-audit-passed'};
}
function verifyBuild(target,label){
 if(target.expected)assert.equal(String(label).trim(),'Build '+target.expected,'Public Pages build is stale or different');
}
function pilotRow(manifest){
 assert.equal(manifest.schema,1);
 const rows=manifest.models.filter(r=>r.scope==='graduate-runtime-pilot');
 assert.equal(rows.length,1);const row=rows[0];assert.equal(row.osm,id);
 assert.equal(row.file,id+'.glb');assert.equal(row.planVersion,'graduate-veranda-grade-candidate-v4');
 assert(Number.isInteger(row.bytes)&&row.bytes>20&&row.bytes<=3500000);
 assert(Number.isInteger(row.triangles)&&row.triangles>0&&row.triangles<=55000);
 assert.match(row.sha256,/^[a-f0-9]{64}$/);
 assert.equal(manifest.models.filter(r=>r.osm===id).length,1);
 return row;
}
function releaseRows(manifest){
 const pilot=pilotRow(manifest),rows=manifest.models.filter(r=>r.scope==='graduate-runtime-extension');
 assert.deepEqual(rows.map(r=>r.osm).sort((a,b)=>a-b),[136243064,136243081,136243098],'Exactly the three reviewed extensions');
 for(const row of rows){
  assert.equal(row.file,row.osm+'.glb');
  assert.equal(manifest.models.filter(r=>r.osm===row.osm).length,1);
  assert.equal(row.planVersion,pilot.planVersion);
  assert(Number.isInteger(row.bytes)&&row.bytes>20&&row.bytes<=3500000);
  assert(Number.isInteger(row.triangles)&&row.triangles>0&&row.triangles<=55000);
  assert.match(row.sha256,/^[a-f0-9]{64}$/);
 }
 const all=[pilot,...rows.sort((a,b)=>a.osm-b.osm)];
 assert(all.reduce((n,r)=>n+r.triangles,0)<=200000);
 assert(all.reduce((n,r)=>n+r.bytes,0)<=11000000);

 return all;
}
function verifyBody(bytes,row){
 assert.equal(bytes.length,row.bytes,'GLB byte length');
 assert.equal(bytes.toString('ascii',0,4),'glTF','GLB magic');
 assert.equal(bytes.readUInt32LE(4),2,'GLB version');
 assert.equal(bytes.readUInt32LE(8),bytes.length,'GLB header length');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256,'HTTP body SHA-256 mismatch');
}
// Validate all released graduate overlays in a single scene, not just the focus building.
function verifyJointSamples(samples,rows){
 assert.equal(samples.length,6,'Joint LOD samples missing');
 const ids=rows.map(r=>r.osm).sort((a,b)=>a-b);
 for(const quality of ['low','medium','high']){
  const pair=samples.filter(s=>s.quality===quality);
  assert.equal(pair.length,2);
  const far=pair.find(s=>s.phase==='far'),shared=pair.find(s=>s.phase==='shared');
  assert(far&&shared);
  for(const sample of [far,shared]){
   assert.deepEqual(sample.entries.map(e=>e.id).sort((a,b)=>a-b),ids);
   let sum=0;
   for(const entry of sample.entries){
    const row=rows.find(r=>r.osm===entry.id);
    assert.equal(entry.triangles,row.triangles);
    assert.equal(entry.visible,entry.expected);
    assert.equal(entry.near,entry.expected);
    assert.equal(entry.shell,true);
    if(entry.visible){assert.equal(entry.fallback,false);sum+=entry.triangles;}
   }
   assert.equal(sample.activeTriangles,sum);
  }
  assert.equal(far.activeTriangles,0);
 }
 return samples.some(s=>s.phase==='shared'&&s.entries.every(e=>e.visible));
}
// Summarize scene-level software-renderer samples, not real-device FPS or isolated GLB cost.
function summarizeRenderFrames(frames){
 assert(Array.isArray(frames)&&frames.length===6,'Expected six fixed-camera render samples');
 for(const frame of frames){
  assert.equal(typeof frame.near,'boolean','Invalid render phase');
  assert(Number.isFinite(frame.ms)&&frame.ms>=0,'Invalid render duration');
  assert(Number.isSafeInteger(frame.triangles)&&frame.triangles>0,'Invalid scene triangle count');
  assert(Number.isSafeInteger(frame.calls)&&frame.calls>0,'Invalid scene draw call count');
 }
 const median=values=>values.slice().sort((a,b)=>a-b)[1];
 const summarize=near=>{
  const group=frames.filter(f=>f.near===near);
  assert.equal(group.length,3,'Expected three render samples per phase');
  const [first,...warm]=group.map(f=>f.ms);
  const warmMeanMs=warm[0]/2+warm[1]/2;
  return {medianMs:median(group.map(f=>f.ms)),medianTriangles:median(group.map(f=>f.triangles)),medianCalls:median(group.map(f=>f.calls)),firstMs:first,warmMinMs:Math.min(...warm),warmMaxMs:Math.max(...warm),warmMeanMs,firstMinusWarmMeanMs:first-warmMeanMs};
 };
 // The first measured render may already follow scene setup; not a cold-start benchmark.
 assert.deepEqual(frames.map(f=>f.near),[false,false,false,true,true,true],'Render phases must be ordered');
 const far=summarize(false),near=summarize(true);
 return {kind:'fixed-camera-scene-render-software-not-device-fps',far,near,delta:{medianMs:near.medianMs-far.medianMs,medianTriangles:near.medianTriangles-far.medianTriangles,medianCalls:near.medianCalls-far.medianCalls}};
}
function summarizeRenderBreakdown(frames){
 // The render call can itself block; finish measures only the remaining wait.
 // Program/geometry counts are cache indicators, not measured compilation/upload durations.
 summarizeRenderFrames(frames);
 for(const f of frames){
  for(const key of ['renderMs','finishMs'])assert(Number.isFinite(f[key])&&f[key]>=0,'Invalid '+key);
  assert(Math.abs(f.ms-f.renderMs-f.finishMs)<=1e-6,'Render phase sum mismatch');
  for(const key of ['programsBefore','programsAfter','geometriesBefore','geometriesAfter'])assert(Number.isSafeInteger(f[key])&&f[key]>=0,'Invalid '+key);
 }
 const summarize=near=>{
  const group=frames.filter(f=>f.near===near),first=group[0],warm=group.slice(1);
  return {firstRenderMs:first.renderMs,firstFinishMs:first.finishMs,warmRenderMeanMs:warm[0].renderMs/2+warm[1].renderMs/2,warmFinishMeanMs:warm[0].finishMs/2+warm[1].finishMs/2,firstProgramDelta:first.programsAfter-first.programsBefore,firstGeometryDelta:first.geometriesAfter-first.geometriesBefore};
 };
 return {kind:'render-call-and-remaining-finish-wait-not-isolated-gpu-timing',far:summarize(false),near:summarize(true)};
}
module.exports={targetFor,verifyBuild,pilotRow,releaseRows,verifyBody,verifyJointSamples,summarizeRenderFrames,summarizeRenderBreakdown};
if(require.main===module){
 const local=targetFor([]),live=targetFor(['--public','a'.repeat(40)]);
 assert.equal(local.expected,null);assert.equal(live.expected,'a'.repeat(12));
 assert.equal(targetFor(['--public','a'.repeat(12)]).base,live.base);
 for(const args of [['--public'],['--public','main'],['--public','https://example.com'],['--public','a'.repeat(40),'extra']])assert.throws(()=>targetFor(args),/Usage/);
 verifyBuild(local,null);verifyBuild(live,'Build '+live.expected);assert.throws(()=>verifyBuild(live,'Build '+'b'.repeat(12)),/stale/);
 const raw=Buffer.alloc(24);raw.write('glTF');raw.writeUInt32LE(2,4);raw.writeUInt32LE(raw.length,8);
 const row={osm:id,scope:'graduate-runtime-pilot',file:id+'.glb',planVersion:'graduate-veranda-grade-candidate-v4',bytes:raw.length,triangles:1,sha256:createHash('sha256').update(raw).digest('hex')};
 const m={schema:1,models:[row]};assert.equal(pilotRow(m),row);verifyBody(raw,row);
 assert.throws(()=>pilotRow({...m,models:[] }));assert.throws(()=>pilotRow({...m,models:[row,row]}));assert.throws(()=>pilotRow({...m,models:[{...row,file:'../bad.glb'}]}));assert.throws(()=>pilotRow({...m,models:[{...row,planVersion:'old'}]}));
 const extension={...row,osm:136243064,file:'136243064.glb',scope:'graduate-runtime-extension'};
 const third={...extension,osm:136243081,file:'136243081.glb'};
 const fourth={...extension,osm:136243098,file:'136243098.glb'};
 assert.deepEqual(releaseRows({schema:1,models:[fourth,third,extension,row]}),[row,extension,third,fourth]);
 for(const models of [[row],[row,extension],[row,extension,third],[row,extension,third,third],[row,extension,third,{...fourth,osm:136243099}],[row,extension,third,{...fourth,bytes:3500001}],[row,extension,third,{...fourth,triangles:55001}],[row,extension,third,fourth,{...fourth,scope:'other'}],[row,extension,third,{...fourth,scope:'graduate-candidate-not-runtime'}],[row,extension,third,{...fourth,file:'bad.glb'}],[row,extension,third,fourth].map(r=>({...r,triangles:51000})),[row,extension,third,fourth].map(r=>({...r,bytes:2800000}))])assert.throws(()=>releaseRows({schema:1,models}));
 const joint=['low','medium','high'].flatMap(quality=>['far','shared'].map(phase=>({
  quality,phase,activeTriangles:phase==='shared'?4:0,
  entries:[row,extension,third,fourth].map(r=>({id:r.osm,triangles:r.triangles,visible:phase==='shared',expected:phase==='shared',near:phase==='shared',shell:true,fallback:phase==='far'}))
 })));
 assert.equal(verifyJointSamples(joint,[row,extension,third,fourth]),true);
 const broken=JSON.parse(JSON.stringify(joint));broken[1].entries[0].fallback=true;
 assert.throws(()=>verifyJointSamples(broken,[row,extension,third,fourth]));
 assert.throws(()=>verifyJointSamples(joint.slice(1),[row,extension,third,fourth]));
 const noOverlap=JSON.parse(JSON.stringify(joint));
 for(const sample of noOverlap){sample.activeTriangles=0;for(const e of sample.entries){e.visible=e.near=e.expected=false;e.fallback=true;}}
 assert.equal(verifyJointSamples(noOverlap,[row,extension,third,fourth]),false);
 const altered=Buffer.from(raw);altered[20]=1;assert.throws(()=>verifyBody(altered,row),/SHA-256/);
 assert.throws(()=>verifyBody(raw.subarray(0,20),row),/byte length/);
 const badHeader=Buffer.from(raw);badHeader.writeUInt32LE(1,4);assert.throws(()=>verifyBody(badHeader,row),/version/);
 const renderFrames=[{near:false,ms:9,triangles:100,calls:10},{near:false,ms:3,triangles:110,calls:11},{near:false,ms:5,triangles:120,calls:12},{near:true,ms:12,triangles:220,calls:20},{near:true,ms:7,triangles:210,calls:19},{near:true,ms:8,triangles:200,calls:18}];
 assert.deepEqual(summarizeRenderFrames(renderFrames),{kind:'fixed-camera-scene-render-software-not-device-fps',far:{medianMs:5,medianTriangles:110,medianCalls:11,firstMs:9,warmMinMs:3,warmMaxMs:5,warmMeanMs:4,firstMinusWarmMeanMs:5},near:{medianMs:8,medianTriangles:210,medianCalls:19,firstMs:12,warmMinMs:7,warmMaxMs:8,warmMeanMs:7.5,firstMinusWarmMeanMs:4.5},delta:{medianMs:3,medianTriangles:100,medianCalls:8}});
 const stalled=summarizeRenderFrames(renderFrames.map((f,i)=>i===0?{...f,ms:3500}:f));
 assert.equal(stalled.far.firstMinusWarmMeanMs,3496);assert.equal(stalled.far.medianMs,5);
 const fastFirst=summarizeRenderFrames(renderFrames.map((f,i)=>i===0?{...f,ms:0}:f));
 assert.equal(fastFirst.far.firstMinusWarmMeanMs,-4);
 assert.throws(()=>summarizeRenderFrames([renderFrames[3],renderFrames[1],renderFrames[2],renderFrames[0],...renderFrames.slice(4)]),/ordered/);
 for(const invalid of [renderFrames.slice(1),renderFrames.map(f=>({...f,near:true})),...['ms','triangles','calls','near'].map(key=>[{...renderFrames[0],[key]:NaN},...renderFrames.slice(1)]),[{...renderFrames[0],ms:-1},...renderFrames.slice(1)],[{...renderFrames[0],calls:0},...renderFrames.slice(1)],[{...renderFrames[0],triangles:1.5},...renderFrames.slice(1)]])assert.throws(()=>summarizeRenderFrames(invalid));
 const phased=renderFrames.map((f,i)=>({...f,renderMs:f.ms-1,finishMs:1,programsBefore:4,programsAfter:i===0?7:4,geometriesBefore:10,geometriesAfter:i===0?12:10}));
 const split=summarizeRenderBreakdown(phased);
 assert.deepEqual(split.far,{firstRenderMs:8,firstFinishMs:1,warmRenderMeanMs:3,warmFinishMeanMs:1,firstProgramDelta:3,firstGeometryDelta:2});
 assert.equal(split.near.firstRenderMs,11);
 for(const bad of [{renderMs:NaN},{finishMs:-1},{renderMs:1},{programsAfter:1.5},{geometriesBefore:-1}])assert.throws(()=>summarizeRenderBreakdown([{...phased[0],...bad},...phased.slice(1)]));
 console.log('Graduate release target, stale build, manifest, HTTP integrity and render metrics fixtures passed');
}
