// Promote only the reviewed graduate apartment 2 facade from the same CI build.
// Other candidates remain unpublished. No external photos or new geometry.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {validateManifest,validateGLB}=require('../tests/blender-residence-browser.cjs');
const id=136243065,version='graduate-veranda-grade-candidate-v4';
const candidateIds=[136243064,136243065,136243081,136243098];
function select(base,candidates,plans){
 validateManifest(base);
 assert.equal(candidates.schema,1);
 assert.match(candidates.generator,/^Blender \d/);
 assert.equal(candidates.generator,base.generator);
 assert.deepEqual(candidates.models.map(r=>r.osm).sort((a,b)=>a-b),candidateIds);
 assert.deepEqual(plans.map(p=>p.id).sort((a,b)=>a-b),candidateIds);
 const row=candidates.models.find(r=>r.osm===id),plan=plans.find(p=>p.id===id);
 assert.equal(row.scope,'graduate-candidate-not-runtime');
 assert.equal(plan.scope,row.scope);
 assert.equal(row.planVersion,version);assert.equal(plan.planVersion,version);
 assert.equal(plan.estimated,true);assert.equal(plan.individualPhotoMatched,false);
 assert.equal(row.status,'reference-informed-schematic');
 assert.equal(row.file,id+'.glb');
 for(const key of ['center','ring','height','floors','reference'])assert.deepEqual(row[key],plan[key],key+' mismatch');
 assert.equal(plan.grade.source,'game-dem-not-survey');
 assert(Number.isFinite(row.gradeBaseY));assert.equal(row.gradeBaseY,plan.grade.baseY);
 assert.equal(row.panels,plan.panels.length);
 assert(Number.isInteger(row.panels)&&row.panels>0&&row.panels<=6000);
 assert(Number.isInteger(row.triangles)&&row.triangles>0&&row.triangles<=55000);
 assert(Number.isInteger(row.bytes)&&row.bytes>20&&row.bytes<=3500000);
 assert.match(row.sha256,/^[a-f0-9]{64}$/);
 assert(!base.models.some(r=>r.osm===id));
 return {...base,models:[...base.models,{...row,scope:'graduate-runtime-pilot'}]};
}
function promote(root='_site/models/blender-buildings',output='smoke-output'){
 const dir=path.join(output,'graduate-candidate');
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const target=path.join(root,'manifest.json'),base=read(target);
 // Require the existing actual render audit to have passed before modifying
 // the deployable tree; no route-intercept result is a release by itself.
 assert.equal(read(path.join(output,'blender-render-status.json')).status,'render-audit-passed');
 const next=select(base,read(path.join(dir,'manifest.json')),read(path.join(output,'graduate-candidate-plans.json')));
 const row=next.models.at(-1),raw=fs.readFileSync(path.join(dir,row.file));
 validateGLB(raw,row);
 const g=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
 assert.equal(g.meshes.length,4);
 const source=fs.readFileSync(path.join(dir,id+'.blend'));
 assert.equal(source.toString('ascii',0,7),'BLENDER');
 for(const other of candidateIds)assert(!fs.existsSync(path.join(root,other+'.glb')),'Unexpected published graduate candidate');
 // Fail the build rather than upload a partly promoted tree on any error.
 fs.writeFileSync(path.join(root,row.file),raw,{flag:'wx'});
 const tmp=target+'.pilot.tmp';
 fs.writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx'});
 fs.renameSync(tmp,target);
 fs.writeFileSync(path.join(output,'graduate-release-manifest.json'),JSON.stringify({status:'requires-unintercepted-browser-audit',row},null,2));
 console.log('Graduate 2 candidate packaged; deployment requires actual HTTP browser audit:',row.sha256);
 return row;
}
module.exports={select,promote};
if(require.main===module)promote();
