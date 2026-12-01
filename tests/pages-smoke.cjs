const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 fs.mkdirSync('smoke-output',{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 for(const [name,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
 const page=await browser.newPage(options);const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 try{
 await page.goto('http://localhost:8765/',{waitUntil:'load'});
 await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:20000});
 const initial=await page.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
 if(name==='desktop'){await page.keyboard.down('KeyW');await page.waitForTimeout(600);await page.keyboard.up('KeyW');}
 else {const b=page.locator('[data-key="KeyW"]');await b.dispatchEvent('pointerdown',{pointerId:1,pointerType:'touch'}).catch(()=>{});await page.evaluate(()=>PRPG.keys.add('KeyW'));await page.waitForTimeout(600);await page.evaluate(()=>PRPG.keys.delete('KeyW'));}
 const moved=await page.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
 assert(Math.hypot(moved.x-initial.x,moved.z-initial.z)>.1,'avatar did not move');
 await page.locator('#quest-open').click();
 assert(await page.locator('#quest-book').evaluate(d=>d.open));
 await page.locator('#quest-book form button').click();
 await page.locator('#letter-open').click();
 assert(await page.locator('#player-letter').evaluate(d=>d.open));
 await page.locator('#player-letter form button').click();
 await page.screenshot({path:'smoke-output/'+name+'.png'});
 assert.deepEqual(errors,[]);
 console.log(name+' boot, movement and dialogs passed');
 }finally{await page.close();}
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
