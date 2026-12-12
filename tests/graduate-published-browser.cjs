// Validate the promoted file over actual HTTP, locally or on the exact public Pages build; no request routing.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {targetFor,verifyBuild,releaseRows,verifyBody,verifyJointSamples,summarizeRenderFrames,summarizeRenderBreakdown}=require('./graduate-public-target.test.cjs');
const root='_site/models/blender-buildings',out='smoke-output';
async function run(){
 const target=targetFor(process.argv.slice(2));
 fs.mkdirSync(out,{recursive:true});
 // Never leave an earlier success report behind when a new audit fails.
 for(const suffix of ['','-1','-3','-4'])fs.rmSync(path.join(out,target.prefix+suffix+'-audit.json'),{force:true});
 let manifest;
 if(target.expected){
  const url=new URL('models/blender-buildings/manifest.json',target.base);
  const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200,'Public manifest HTTP status');
  manifest=await response.json();
 }else manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const rows=releaseRows(manifest);
 for(const row of rows){
  await audit({...target,prefix:target.prefix+(row.osm===136243064?'-1':row.osm===136243081?'-3':row.osm===136243098?'-4':'')},manifest,row);
 }
}
async function audit(target,manifest,row){
 const id=row.osm;
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const reports=[];
 try{
  for(const [name,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
   const page=await browser.newPage(options),responses=[];
   page.on('response',r=>{const u=new URL(r.url());if(u.pathname.endsWith('/'+row.file))responses.push(r)});
   try{
    const started=Date.now();
    const url=new URL('?title=1&server=off',target.base);
    const navigation=await page.goto(url.href,{waitUntil:'load',timeout:90000});
    assert.equal(navigation.status(),200);
    assert.equal(new URL(page.url()).origin,url.origin);
    if(target.expected)verifyBuild(target,await page.locator('#build-version').textContent({timeout:30000}));
    await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
    const report=await page.evaluate(async ({id,sha,count,graduateIds})=>{
     const w=__g.world,assets=await Promise.race([w.blenderResidencesReady,new Promise((_,reject)=>setTimeout(()=>reject(Error('GLB load timeout')),90000))]);
     if(assets.length!==count)throw Error('Previously published GLB missing');
     const e=assets.find(a=>a.id===id);
     if(!e?.graduate||e.detail.userData.triangles<=0)throw Error('Published graduate GLB did not load');
     const b=w.D.b.find(b=>b.osm===id),shell=e.detail.parent;
     const start=w.avatar.position.clone(),oldOptions=w.options,samples=[],frames=[],shots=[],joint=[];
     const x1=Math.max(...b.p.map(p=>p[0])),z=b.c[1];
     try{
      for(const quality of ['low','medium','high']){
       w.options={...oldOptions,quality};const limit=quality==='low'?60:115;
       for(const [d,near] of [[limit+20,false],[limit-1,true],[limit+5,true],[limit+13,false],[limit+5,false]]){
        w.avatar.position.x=x1+d;w.avatar.position.z=z;w.updateLandmarks(0);
        if(e.detail.visible!==near||e.near!==near||!shell.visible||(near&&e.fallback.visible))throw Error('Published pilot LOD mismatch '+quality+' '+d);
        samples.push({quality,d,near});
       }
      }
      // Pick the midpoint of the aggregate bounding-box intervals. Record
      // actual shared coverage without changing any OSM positions.
      const all=assets.filter(a=>a.graduate);
      if(all.length!==graduateIds.length||!graduateIds.every(id=>all.some(a=>a.id===id)))throw Error('Joint graduate inventory mismatch');
      const midpoint=(lo,hi)=> (Math.max(...all.map(a=>a[lo]))+Math.min(...all.map(a=>a[hi])))/2;
      const shared={x:midpoint('x0','x1'),z:midpoint('z0','z1')};
      const far={x:Math.max(...all.map(a=>a.x1))+150,z:shared.z};
      for(const quality of ['low','medium','high']){
       w.options={...oldOptions,quality};
       for(const [phase,point] of [['far',far],['shared',shared]]){
        const limit=quality==='low'?60:115;
        w.avatar.position.x=point.x;w.avatar.position.z=point.z;w.updateLandmarks(0);
        const entries=all.map(a=>({
         id:a.id,triangles:a.detail.userData.triangles,visible:a.detail.visible,near:a.near,
         expected:phase==='shared'&&Math.hypot(Math.max(0,a.x0-point.x,point.x-a.x1),Math.max(0,a.z0-point.z,point.z-a.z1))<limit,
         shell:a.detail.parent.visible,fallback:a.fallback.visible
        }));
        joint.push({quality,phase,entries,activeTriangles:entries.reduce((n,a)=>n+(a.visible?a.triangles:0),0)});
       }
      }
      const camera=w.camera.clone(),sides=PRPG.facadeGroundAudit(b.p,Math.max(2,Math.min(80,Number(b.h)||8)),shell.position.y,w.ground);
      const view=sides.flatMap(s=>s.candidates).find(v=>!v.terrainObstructed)||sides[0].candidates[0];
      camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
      for(const near of [false,true]){
       w.avatar.position.x=x1+(near?15:150);w.avatar.position.z=z;w.updateLandmarks(0);
       if(e.detail.visible!==near)throw Error('Published render LOD mismatch');
       for(let i=0;i<3;i++){
        const info=w.renderer.info,programsBefore=info.programs.length,geometriesBefore=info.memory.geometries;
        const t=performance.now();w.renderer.render(w.scene,camera);
        const submitted=performance.now();w.renderer.getContext().finish();
        const finished=performance.now();
        frames.push({near,ms:finished-t,renderMs:submitted-t,finishMs:finished-submitted,programsBefore,programsAfter:info.programs.length,geometriesBefore,geometriesAfter:info.memory.geometries,triangles:info.render.triangles,calls:info.render.calls});
       }
       shots.push({near,png:w.renderer.domElement.toDataURL('image/png').slice(22)});
      }
      const timing=performance.getEntriesByType('resource').find(r=>{const u=new URL(r.name);return u.pathname.endsWith('/'+id+'.glb')&&u.searchParams.get('v')===sha});
      if(!timing)throw Error('Missing actual content-addressed HTTP resource timing');
      return {samples,frames,shots,joint,triangles:e.detail.userData.triangles,resource:{duration:timing.duration,encodedBodySize:timing.encodedBodySize,decodedBodySize:timing.decodedBodySize,transferSize:timing.transferSize},terrainObstructed:view.terrainObstructed};
     }finally{w.options=oldOptions;w.avatar.position.copy(start);w.updateLandmarks(0);w.renderer.render(w.scene,w.camera)}
    },{id,sha:row.sha256,count:manifest.models.length,graduateIds:releaseRows(manifest).map(r=>r.osm)});
    assert.equal(responses.length,1);assert.equal(responses[0].status(),200);
    const actual=new URL(responses[0].url());
    assert.equal(actual.origin,new URL(target.base).origin);
    assert.equal(actual.pathname,new URL('models/blender-buildings/'+row.file,target.base).pathname);
    assert.equal(actual.searchParams.get('v'),row.sha256);
    verifyBody(await responses[0].body(),row);
    if(target.expected)verifyBuild(target,await page.locator('#build-version').textContent());
    report.sharedNearObserved=verifyJointSamples(report.joint,releaseRows(manifest));
    report.renderMetrics=summarizeRenderFrames(report.frames);
    report.renderBreakdown=summarizeRenderBreakdown(report.frames);
    assert.equal(report.triangles,row.triangles);assert.equal(report.samples.length,15);
    // A public CDN may compress the wire representation; verify decoded bytes.
    assert.equal(report.resource.decodedBodySize,row.bytes);
    if(!target.expected)assert.equal(report.resource.encodedBodySize,row.bytes);
    for(const shot of report.shots){
     const raw=Buffer.from(shot.png,'base64');
     assert(raw.length>1000&&raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
     fs.writeFileSync(path.join(out,target.prefix+'-'+name+'-'+(shot.near?'near':'far')+'.png'),raw);
    }
    delete report.shots;
    reports.push({name,elapsedMs:Date.now()-started,...report});
   }finally{await page.close()}
  }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(out,target.prefix+'-audit.json'),JSON.stringify({status:target.status,base:target.base,expectedBuild:target.expected,sha256:row.sha256,bodyIntegrityVerified:true,softwareRendering:true,reports},null,2));
 console.log(target.status+': graduate '+id+' HTTP/LOD audit passed on PC and mobile emulation');
}
run().catch(e=>{console.error(e);process.exitCode=1});
