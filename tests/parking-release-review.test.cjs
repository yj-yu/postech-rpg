const assert = require("node:assert/strict");
const {selectRelease} = require("../tools/review_parking_run.cjs");
const sha = "a".repeat(40), repo = "yj-yu/postech-rpg";
const name = "parking-release-candidate-" + sha;
const run = {id:42, repository:{full_name:repo}, head_repository:{full_name:repo},
  head_branch:"main", path:".github/workflows/pages.yml", event:"push",
  status:"completed", conclusion:"success", head_sha:sha};
const jobs = {jobs:["build","deploy"].map(name=>({name,run_id:42,status:"completed",conclusion:"success"}))};
const artifacts = {artifacts:[{name,expired:false,size_in_bytes:123}]};
const select = (r=run,j=jobs,a=artifacts,id="42") => selectRelease(r,j,a,id);
assert.deepEqual(select(),{sha,name});
assert.deepEqual(select({...run,event:"workflow_dispatch"}),{sha,name});
for(const r of [
  {...run,head_branch:"feature"}, {...run,event:"pull_request"},
  {...run,conclusion:"cancelled"}, {...run,status:"in_progress"},
  {...run,path:".github/workflows/other.yml"},
  {...run,head_repository:{full_name:"fork/postech-rpg"}},
  {...run,repository:{full_name:"other/postech-rpg"}}, {...run,head_sha:"bad"}
]) assert.throws(()=>select(r));
assert.throws(()=>select(run,jobs,artifacts,"43"));
assert.throws(()=>select(run,{jobs:[jobs.jobs[0]]}));
assert.throws(()=>select(run,{jobs:[jobs.jobs[0],{...jobs.jobs[1],conclusion:"cancelled"}]}));
assert.throws(()=>select(run,{jobs:[jobs.jobs[0],{...jobs.jobs[1],run_id:99}]}));
for(const a of [[], [{name,expired:true,size_in_bytes:123}],
  [{name,expired:false,size_in_bytes:0}], [...artifacts.artifacts,...artifacts.artifacts],
  [{...artifacts.artifacts[0],name:"parking-release-candidate-"+"b".repeat(40)}]])
  assert.throws(()=>select(run,jobs,{artifacts:a}));
console.log("Parking release provenance assertions passed");
