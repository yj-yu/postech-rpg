// Validate the promoted file on the real assembled static site; no request routing.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const id=136243065,root='_site/models/blender-buildings',out='smoke-output';
async function run(){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const pilots=manifest.models.filter(r=>r.scope==='graduate-runtime-pilot');
 assert.equal(pilots.length,1);const row=pilots[0];assert.equal(row.osm,id);
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const reports=[];
 try{
  for(const [name,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
   const page=await browser.newPage(options),responses=[];
   page.on('response',r=>{const u=new URL(r.url());if(u.pathname.endsWith('/'+row.file))responses.push({url:r.url(),status:r.status()})});
   try{
    const started=Date.now();
    await page.goto('http://localhost:8765/postech-rpg/?title=1&server=off',{waitUntil:'load'});
    await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
    const report=await page.evaluate(async ({id,sha,count})=>{
     const w=__g.world,assets=await Promise.race([w.blenderResidencesReady,new Promise((_,reject)=>setTimeout(()=>reject(Error('GLB load timeout')),90000))]);
     if(assets.length!==count)throw Error('Previously published GLB missing');
     const e=assets.find(a=>a.id===id);
     if(!e?.graduate||e.detail.userData.triangles<=0)throw Error('Published graduate GLB did not load');
     const b=w.D.b.find(b=>b.osm===id),shell=e.detail.parent;
     const start=w.avatar.position.clone(),oldOptions=w.options,samples=[],frames=[],shots=[];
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
      const camera=w.camera.clone(),sides=PRPG.facadeGroundAudit(b.p,Math.max(2,Math.min(80,Number(b.h)||8)),shell.position.y,w.ground);
      const view=sides.flatMap(s=>s.candidates).find(v=>!v.terrainObstructed)||sides[0].candidates[0];
      camera.position.set(...view.camera);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
      for(const near of [false,true]){
       w.avatar.position.x=x1+(near?15:150);w.avatar.position.z=z;w.updateLandmarks(0);
       if(e.detail.visible!==near)throw Error('Published render LOD mismatch');
       for(let i=0;i<3;i++){const t=performance.now();w.renderer.render(w.scene,camera);w.renderer.getContext().finish();frames.push({near,ms:performance.now()-t,triangles:w.renderer.info.render.triangles,calls:w.renderer.info.render.calls});}
       shots.push({near,png:w.renderer.domElement.toDataURL('image/png').slice(22)});
      }
      const timing=performance.getEntriesByType('resource').find(r=>{const u=new URL(r.name);return u.pathname.endsWith('/'+id+'.glb')&&u.searchParams.get('v')===sha});
      if(!timing)throw Error('Missing actual content-addressed HTTP resource timing');
      return {samples,frames,shots,triangles:e.detail.userData.triangles,resource:{duration:timing.duration,encodedBodySize:timing.encodedBodySize,transferSize:timing.transferSize},terrainObstructed:view.terrainObstructed};
     }finally{w.options=oldOptions;w.avatar.position.copy(start);w.updateLandmarks(0);w.renderer.render(w.scene,w.camera)}
    },{id,sha:row.sha256,count:manifest.models.length});
    assert.equal(responses.length,1);assert.equal(responses[0].status,200);
    assert.equal(new URL(responses[0].url).searchParams.get('v'),row.sha256);
    assert.equal(report.triangles,row.triangles);assert.equal(report.samples.length,15);
    assert.equal(report.resource.encodedBodySize,row.bytes);
    for(const shot of report.shots){
     const raw=Buffer.from(shot.png,'base64');
     assert(raw.length>1000&&raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
     fs.writeFileSync(path.join(out,'graduate-published-'+name+'-'+(shot.near?'near':'far')+'.png'),raw);
    }
    delete report.shots;
    reports.push({name,elapsedMs:Date.now()-started,...report});
   }finally{await page.close()}
  }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(out,'graduate-published-audit.json'),JSON.stringify({status:'assembled-site-http-audit-passed',sha256:row.sha256,softwareRendering:true,reports},null,2));
 console.log('Published graduate 2 HTTP/LOD audit passed on PC and mobile emulation');
}
run().catch(e=>{console.error(e);process.exitCode=1});
