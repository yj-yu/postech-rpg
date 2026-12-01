const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url='http://localhost:8765/postech-rpg/';
async function touchMove(page,start){
 const point=async(key,id)=>{const b=await page.locator('[data-key="'+key+'"]').boundingBox();assert(b,'missing touch button');return {x:b.x+b.width/2,y:b.y+b.height/2,id}};
 const up=await point('KeyW',1),left=await point('KeyA',2),session=await page.context().newCDPSession(page);
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[up]});
 try{
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[up,left]});
 await page.waitForFunction(()=>PRPG.keys.has('KeyW')&&PRPG.keys.has('KeyA'));
 await page.waitForFunction(s=>__g.world.avatar.position.x<s.x-.1&&__g.world.avatar.position.z<s.z-.1,start);
 }finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 await page.waitForFunction(()=>!PRPG.keys.has('KeyW')&&!PRPG.keys.has('KeyA'));
 await session.detach();
}
(async()=>{
 fs.mkdirSync('smoke-output',{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 for(const [name,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
 const page=await browser.newPage(options),errors=[],responses=new Map();page.setDefaultTimeout(30000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
 page.on('response',r=>{responses.set(r.url(),r.status());if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 try{
 await page.goto(url,{waitUntil:'load'});
 await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,{},{timeout:30000});
 const scripts=await page.locator('script[src]').evaluateAll(nodes=>nodes.map(n=>n.src));
 for(const asset of [url,url+'vendor/three.min.js',url+'ui.css',url+'campus.json',...scripts]){
 assert(asset.startsWith(url),'outside project path: '+asset);assert.equal(responses.get(asset),200,'missing runtime asset '+asset);
 }
 assert(await page.evaluate(()=>PRPG.validRealMap(__g.world.D)),"deployment must use real map");
 assert(await page.evaluate(()=>Boolean(__g.world.student?.userData?.hips?.length===2&&__g.world.avatar.isGroup&&__g.world.student.parent===__g.world.avatar)),'KAIST student rig not installed');
 await page.locator("#settings-open").click();assert(await page.locator("#game-options").evaluate(d=>d.open));await page.locator("#graphics-quality").selectOption("low");assert.equal(await page.evaluate(()=>__g.world.options.quality),"low");await page.locator("#building-labels").uncheck();assert.equal(await page.evaluate(()=>__g.world.options.labels),false);await page.locator("#building-labels").check();await page.locator("#game-options form button").click();
 const oldMode=await page.evaluate(()=>__g.world.view.mode);
 await page.locator('#view-mode').click();
 assert.equal(await page.evaluate(()=>__g.world.view.mode),(oldMode+1)%3,'camera preset failed');
 await page.locator('#view-mode').click();await page.locator('#view-mode').click();
 const initial=await page.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
 if(name==='desktop'){await page.keyboard.down('w');try{await page.waitForFunction(z=>__g.world.avatar.position.z<z-.1,initial.z)}finally{await page.keyboard.up('w')}}
 else await touchMove(page,initial);
 const activate=async selector=>{const b=page.locator(selector);if(name==='mobile')await b.tap();else await b.click()};
 await activate('#quest-open');assert(await page.locator('#quest-book').evaluate(d=>d.open));
 await activate('#quest-book form button');assert(!(await page.locator('#quest-book').evaluate(d=>d.open)));
 await activate('#sideToggle');await activate('#letter-open');assert(await page.locator('#player-letter').evaluate(d=>d.open));
 await activate('#player-letter form button');assert(!(await page.locator('#player-letter').evaluate(d=>d.open)));
 await activate('#game-menu-open');assert(await page.locator('#gm-menu').isVisible());await activate('#gm-x');await activate('#map-open');assert(await page.locator('#ui-map').isVisible());await activate('#ui-mapX');
 await page.screenshot({path:'smoke-output/'+name+'.png'});assert.deepEqual(errors,[]);
 console.log(name+' project-subpath assets, real input and dialogs passed');
 }finally{await page.close();}
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
