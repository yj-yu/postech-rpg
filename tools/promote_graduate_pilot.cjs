// Promote all four reviewed graduate apartment candidates from the same CI build.
// Reference-informed schematic only; no external photos or new geometry.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {validateManifest,validateGLB}=require('../tests/blender-residence-browser.cjs');
const id=136243065,version='graduate-veranda-grade-candidate-v4';
const candidateIds=[136243064,136243065,136243081,136243098];
function select(base,candidates,plans,selectedId=id){
 assert(candidateIds.includes(selectedId),"Unreviewed graduate candidate");
 validateManifest(base);
 assert.equal(candidates.schema,1);
 assert.match(candidates.generator,/^Blender \d/);
 assert.equal(candidates.generator,base.generator);
 assert.deepEqual(candidates.models.map(r=>r.osm).sort((a,b)=>a-b),candidateIds);
 assert.deepEqual(plans.map(p=>p.id).sort((a,b)=>a-b),candidateIds);
 const row=candidates.models.find(r=>r.osm===selectedId),plan=plans.find(p=>p.id===selectedId);
 assert.equal(row.scope,'graduate-candidate-not-runtime');
 assert.equal(plan.scope,row.scope);
 assert.equal(row.planVersion,version);assert.equal(plan.planVersion,version);
 assert.equal(plan.estimated,true);assert.equal(plan.individualPhotoMatched,false);
 assert.equal(row.status,'reference-informed-schematic');
 assert.equal(row.file,selectedId+'.glb');
 for(const key of ['center','ring','height','floors','reference'])assert.deepEqual(row[key],plan[key],key+' mismatch');
 assert.equal(plan.grade.source,'game-dem-not-survey');
 assert(Number.isFinite(row.gradeBaseY));assert.equal(row.gradeBaseY,plan.grade.baseY);
 assert.equal(row.panels,plan.panels.length);
 assert(Number.isInteger(row.panels)&&row.panels>0&&row.panels<=6000);
 assert(Number.isInteger(row.triangles)&&row.triangles>0&&row.triangles<=55000);
 assert(Number.isInteger(row.bytes)&&row.bytes>20&&row.bytes<=3500000);
 assert.match(row.sha256,/^[a-f0-9]{64}$/);
 assert(!base.models.some(r=>r.osm===selectedId));
 return {...base,models:[...base.models,{...row,scope:selectedId===id?'graduate-runtime-pilot':'graduate-runtime-extension'}]};
}
function promote(root='_site/models/blender-buildings',output='smoke-output'){
 const dir=path.join(output,'graduate-candidate');
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const target=path.join(root,'manifest.json'),base=read(target);
 // Require the existing actual render audit to have passed before modifying
 // the deployable tree; no route-intercept result is a release by itself.
 assert.equal(read(path.join(output,'blender-render-status.json')).status,'render-audit-passed');
 const candidates=read(path.join(dir,'manifest.json')),plans=read(path.join(output,'graduate-candidate-plans.json'));
 const next=select(base,candidates,plans);
 const first=select(base,candidates,plans,136243064).models.at(-1),row=next.models.at(-1);
 const third=select(base,candidates,plans,136243081).models.at(-1);
 const fourth=select(base,candidates,plans,136243098).models.at(-1);
 const rows=[row,first,third,fourth];
 // Prior three-model rollout: 143408 triangles, 7983180 bytes.
 // Reviewed fourth candidate: 47668 triangles; provisional four-model ceiling.
 // Not a real-device performance guarantee; actual HTTP/LOD audit is still required.
 assert(rows.reduce((n,r)=>n+r.triangles,0)<=200000,'Combined graduate triangle budget');
 assert(rows.reduce((n,r)=>n+r.bytes,0)<=11000000,'Combined graduate byte budget');
 next.models.push(first,third,fourth);
 // Validate all four exports and sources before making any deployable-tree changes.
 const assets=rows.map(r=>{
  const raw=fs.readFileSync(path.join(dir,r.file));validateGLB(raw,r);
  const g=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
  assert.equal(g.meshes.length,4);
  assert.equal(fs.readFileSync(path.join(dir,r.osm+'.blend')).toString('ascii',0,7),'BLENDER');
  return {row:r,raw};
 });
 for(const other of candidateIds)assert(!fs.existsSync(path.join(root,other+'.glb')),'Unexpected published graduate candidate');
 // Fail the build rather than upload a partly promoted tree on any error.
 for(const a of assets)fs.writeFileSync(path.join(root,a.row.file),a.raw,{flag:'wx'});
 const tmp=target+'.pilot.tmp';
 fs.writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx'});
 fs.renameSync(tmp,target);
 fs.writeFileSync(path.join(output,'graduate-release-manifest.json'),JSON.stringify({status:'requires-unintercepted-browser-audit',row,rows},null,2));
 console.log('Graduate 1, 2, 3 and 4 candidates packaged; deployment requires actual HTTP browser audits:',rows.map(r=>r.sha256));
 return row;
}
module.exports={select,promote};
if(require.main===module)promote();
