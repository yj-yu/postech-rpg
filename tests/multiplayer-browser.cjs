// Two real Chromium clients against the isolated local POSTECH v4 server.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {randomInt}=require('node:crypto');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const site='http://localhost:8765/postech-rpg/?title=1&server=off';
const pin=()=> '2'+randomInt(100,1000)+'7';
async function run(){
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'postech-online-smoke-'));
 let server,worker,browser,activePage,stage='start local server';
 try{
  const useWorker=process.env.POSTECH_TEST_TRANSPORT==='worker';
  let port;
  if(useWorker){
   const {freePort,startWorker}=await import('../server/worker-local-harness.mjs');
   port=await freePort();worker=startWorker(port,path.join(temp,'worker-state'));await worker.ready();
  }else{
  server=spawn(process.execPath,[path.join(__dirname,'../server/node.js')],{env:{...process.env,PORT:'0',DATA:path.join(temp,'test-data.json'),STATIC:'',ADMIN_KEY:'',PRESIDENT_KEY:''},stdio:['ignore','pipe','pipe']});
  server.stderr.resume();
  port=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('local server readiness timed out')),20000);
   let output='';
   server.stdout.on('data',chunk=>{output=(output+chunk).slice(-4096);const m=output.match(/postech world on :(\d+) /);if(m){clearTimeout(timeout);resolve(Number(m[1]))}});
   server.once('error',()=>{clearTimeout(timeout);reject(Error('local server failed to start'))});
   server.once('exit',()=>{clearTimeout(timeout);reject(Error('local server exited'))});
  });
  }
  const endpoint='http://127.0.0.1:'+port;
  const health=await fetch(endpoint+'/health').then(r=>r.json());assert(health.ok&&health.v===4&&/^postech-v4-/.test(health.build));
  // This catalog is generated from the exact assembled map by the earlier
  // browser audit. Both local transports must install the same trusted release.
  if(process.env.POSTECH_TEST_PARKING_CATALOG==='1'){
   const candidate=JSON.parse(await fs.readFile('smoke-output/shared-parking-manifest.json','utf8'));
   assert.deepEqual(health.parkingCatalog,{schema:1,mapSha256:candidate.mapSha256,build:candidate.build,count:candidate.parkedOrigins.length});
   stage='isolated local parked ride WebSocket transport';await require('./local-parking-transport.cjs')(temp,candidate,{useWorker});
  }else assert.equal(health.parkingCatalog,null,'Default local checkout must have no catalog');
  browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const errors=[];
  async function open(label){
   stage=label+' / create browser page';
   const page=await browser.newPage({viewport:{width:960,height:600}});activePage=page;page.setDefaultTimeout(45000);
   page.on('pageerror',()=>errors.push('page error'));
   // Software Chromium shares a GPU process across contexts. Use the real saved
   // low quality option before the first rendered frame, not after startup.
   await page.addInitScript(()=>localStorage.setItem('postech.options.v1',JSON.stringify({quality:'low'})));
   await page.bringToFront();
   stage=label+' / load site';await page.goto(site,{waitUntil:'load'});
   stage=label+' / first rendered frame';
   // The second SwiftShader context can need longer to complete its first
   // real draw. Keep the rendered-frame assertion; do not bypass the canvas.
   await page.waitForFunction(()=>window.__g?.world?.renderer?.info?.render?.frame>0,null,{polling:250,timeout:90000});
   stage=label+' / title play';await page.locator('#gm-title [data-a="play"]').click();
   await page.waitForFunction(()=>!document.getElementById('gm-title')&&!__g.world.uiPaused,null,{polling:250});
   stage=label+' / settings';await page.locator('#hx-settings').click();
   assert.equal(await page.locator('#graphics-quality').inputValue(),'low');
   await page.locator('#game-options form button').click();
   return page;
  }
  async function lobby(page,label){
   activePage=page;await page.bringToFront();
   stage=label+' / lobby open';await page.locator('#hx-online').click();
   stage=label+' / endpoint';await page.locator('#mp-server').fill(endpoint);
   stage=label+' / connect';await page.locator('#mp-connect').click();
   stage=label+' / v4 welcome';
   await page.waitForFunction(()=>!document.getElementById('mp-create').disabled||!!__g.world.multiplayer.you,null,{polling:250});
  }
  async function create(page,name,code,label){
   await lobby(page,label);stage=label+' / auth form';await page.locator('#mp-name').fill(name);await page.locator('#mp-pin').fill(code);
   stage=label+' / submit create';await page.locator('#mp-create').click();
   stage=label+' / created and synced clock';
   await page.waitForFunction(()=>!!__g.world.multiplayer.you&&__g.world.clock.synced,null,{polling:250});
   assert(await page.locator('#mp-pin').inputValue()==='');
   stage=label+' / close lobby';await page.locator('#multiplayer form[method=dialog] button').click();
  }
  async function chatPanel(page){
   activePage=page;await page.bringToFront();
   await page.locator('#hx-cat-together').click();
   await page.locator('#dk-chat').click();
   await page.locator('#dk-panel').waitFor({state:'hidden'});
   assert(await page.locator('#mp-chat-form').isVisible(),'visible chat form required');
  }
  const a=await open('client A'),code=pin();
  stage='offline mobile chat guidance';await a.setViewportSize({width:390,height:844});
  const shortcut=a.locator('#ph-chatbtn'),offlineHint=a.locator('#net-box .postech-chat-offline');
  assert(await shortcut.evaluate(el=>el.classList.contains('off')),'solo shortcut must reflect offline status');
  await shortcut.click();assert(await offlineHint.isVisible(),'offline chat guidance hidden');
  assert(await a.locator('#mp-chat-send').isDisabled(),'solo chat must not send');
  assert.equal(await a.locator('#mp-chat-log').getAttribute('data-empty'),'아직 대화가 없어요.');
  assert((await a.locator('#mp-chat-log').evaluate(el=>getComputedStyle(el,'::before').content)).includes('아직 대화가 없어요.'),'offline empty hint not rendered');
  assert.equal(await a.locator('#mp-chat').getAttribute('autocomplete'),'off');
  assert.equal(await a.locator('#mp-chat').getAttribute('placeholder'),'말하기');
  assert.equal(await a.locator('#mp-scope').getAttribute('aria-label'),'채팅 범위');
  await a.locator('#hx-chat-join').click();assert(await a.locator('#multiplayer').isVisible(),'chat join must open real lobby');
  assert(await a.locator('#net-box').evaluate(el=>el.classList.contains('chat-fold')),'phone chat must fold before lobby opens');
  assert.equal(await shortcut.getAttribute('aria-expanded'),'false');
  await a.locator('#multiplayer form[method=dialog] button').click();
  await shortcut.waitFor({state:'visible'});
  assert(!(await a.locator('#mp-chat-form').isVisible()),'closing lobby must not reopen phone chat');
  await a.setViewportSize({width:960,height:600});
  await create(a,'테스트가',code,'client A');
  assert(!(await shortcut.evaluate(el=>el.classList.contains('off'))),'authenticated shortcut still offline');
  assert(await offlineHint.evaluate(el=>el.hidden),'authenticated guidance not hidden');
  assert.equal(await a.locator('#mp-chat-log').getAttribute('data-empty'),'아직 대화가 없어요. 먼저 인사해 볼까요?');
  const b=await open('client B');await create(b,'테스트나',pin(),'client B');
  const identity=await a.evaluate(()=>{const u=__g.world.multiplayer.you;return {id:u.id,sid:u.sid}});
  const other=await b.evaluate(()=>__g.world.multiplayer.you.id);assert(identity.id!==other,'characters must differ');
  const ta=await a.evaluate(()=>__g.world.clock.epoch()),tb=await b.evaluate(()=>__g.world.clock.epoch());
  assert(Math.abs(ta-tb)<120000,'shared game clocks disagree');
  for(const page of [a,b]){
   await page.waitForFunction(()=>[...document.querySelectorAll('#hx-msp [data-s]')].length===3&&[...document.querySelectorAll('#hx-msp [data-s]')].every(b=>b.disabled)&&document.querySelector('#hx-msp [data-s="spv"]').textContent==='×1');
   assert.equal(await page.evaluate(()=>__g.world.clock.speed),1,'shared clock must stay ×1');
   await page.bringToFront();await page.locator('#hx-cat-settings').click();
   assert(await page.locator('#dk-clock-note').isVisible(),'online clock authority note hidden');
   assert((await page.locator('#dk-clock-note').textContent()).includes('서버 공동 시계'),'shared clock authority not explained');
   for(const id of ['pause','spDn','spv','spUp'])assert(await page.locator('#dk-clock-'+id).isDisabled(),'online dock clock control enabled');
   await page.locator('#dk-panel .dk-x').click();
  }
  // A hidden sender skips pose sends. SwiftShader can render fewer than two
  // frames in 1500ms, so wait for actual input/frame/receiver state, not a delay.
  stage='sender foreground and input readiness';activePage=a;await a.bringToFront();
  await a.waitForFunction(()=>document.visibilityState==='visible'&&document.hasFocus()&&!__g.world.uiPaused&&!document.querySelector('dialog[open]')&&document.getElementById('dk-panel').hidden,null,{polling:250});
  await a.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const initial=await a.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
  stage='sender real keyboard movement';
  await a.keyboard.down('w');try{
   await a.waitForFunction(()=>PRPG.keys.has('KeyW'),null,{polling:250});
   await a.waitForFunction(p=>Math.hypot(__g.world.avatar.position.x-p.x,__g.world.avatar.position.z-p.z)>0.7,initial,{polling:250});
  }finally{await a.keyboard.up('w')}
  stage='sender release and final rendered pose';
  await a.waitForFunction(()=>!PRPG.keys.has('KeyW'),null,{polling:250});
  await a.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const moved=await a.evaluate(()=>({x:__g.world.avatar.position.x,z:__g.world.avatar.position.z}));
  assert(Math.hypot(moved.x-initial.x,moved.z-initial.z)>0.7,'sender did not move after release');
  const matchesPose=({id,p})=>{const remote=__g.world.multiplayer.peers.get(id);return remote&&Math.hypot(remote.x-p.x,remote.z-p.z)<0.25};
  // Receiving WebSocket messages does not require rendering in B; interval
  // polling avoids background requestAnimationFrame throttling. Keep A visible.
  stage='receiver WebSocket pose while sender foreground';activePage=b;
  await b.waitForFunction(matchesPose,{id:identity.id,p:moved},{polling:250});
  stage='receiver foreground pose';await b.bringToFront();
  await b.waitForFunction(matchesPose,{id:identity.id,p:moved},{polling:250});
  stage='chat through visible HUD';await chatPanel(a);await chatPanel(b);await a.bringToFront();
  const chatInput=a.locator('#mp-chat');
  await chatInput.fill('브라우저 연결 검사');await a.locator('#mp-chat-send').click();
  assert(await chatInput.evaluate(el=>document.activeElement===el),'sending must not steal focus from chat input');
  assert.equal(await chatInput.inputValue(),'','sent chat input did not clear');
  await b.waitForFunction(()=>document.getElementById('mp-chat-log').textContent.includes('브라우저 연결 검사'));
  assert.equal(await b.locator('#mp-chat-log').evaluate(el=>getComputedStyle(el,'::before').content),'none','empty hint must disappear on real message');
  const namedRow=b.locator('#mp-chat-log > div').filter({hasText:'브라우저 연결 검사'}).last();
  assert.equal(await namedRow.locator('b').count(),1,'donor named chat row missing');
  assert.equal(await namedRow.locator('b').evaluate(el=>getComputedStyle(el).color),'rgb(159, 211, 255)','donor name color');
  assert.equal(await namedRow.evaluate(el=>el.classList.contains('near')||el.classList.contains('sys')),false,'ordinary chat must not be marked near or system');
  stage='authenticated narrow-screen chat focus';activePage=b;await b.bringToFront();
  // Same real client and original shared form; narrow viewport invokes donor phone layout.
  await b.setViewportSize({width:390,height:844});
  await b.locator('#hx-chat-fold').click();
  assert.equal(await b.locator('#ph-chatbtn .nb').textContent(),'','history/open chat must not count as unread');
  assert(!(await b.locator('#ph-chatpv').isVisible()),'history/open chat must not show preview');
  // The folded panel still receives real server messages; constrain the existing log
  // to a short viewport to make overflow deterministic without synthetic messages.
  await a.bringToFront();await chatInput.fill('접힌 채팅에 도착한 새 메시지');await a.locator('#mp-chat-send').click();
  await b.waitForFunction(()=>document.getElementById('mp-chat-log').textContent.includes('접힌 채팅에 도착한 새 메시지'),null,{polling:100});
  await b.waitForFunction(()=>document.querySelector('#ph-chatbtn .nb').textContent==='1',null,{polling:100});
  assert.equal(await b.locator('#ph-chatbtn').getAttribute('aria-label'),'채팅 열기 (1)');
  await b.bringToFront();
  const preview=b.locator('#ph-chatpv');
  assert(await preview.isVisible(),'fresh real message must show donor preview');
  assert((await preview.textContent()).includes('접힌 채팅에 도착한 새 메시지'),'preview must display actual message');
  assert(await preview.locator(':scope > span').count()<=3,'preview max three rows');
  assert.equal(await preview.locator('[data-peer]').count(),0,'preview must not duplicate peer identifiers');
  // Original donor tick(): preview above the actual mobile shortcut by 8px.
  const stack=await b.evaluate(()=>{const p=document.getElementById('ph-chatpv'),c=document.getElementById('ph-chatbtn'),pr=p.getBoundingClientRect(),cr=c.getBoundingClientRect();return {gap:cr.top-pr.bottom,left:Math.abs(pr.left-cr.left),hit:p.contains(document.elementFromPoint(pr.left+pr.width/2,pr.top+pr.height/2))};});
  assert(stack.gap>=7&&stack.gap<=9&&stack.left<=1&&stack.hit,'portrait preview stack '+JSON.stringify(stack));
  const log=b.locator('#mp-chat-log');
  const savedStyle=await log.evaluate(el=>{const old=el.getAttribute('style');for(const [k,v] of Object.entries({height:'16px','min-height':'0px','max-height':'16px',flex:'none'}))el.style.setProperty(k,v,'important');return old;});
  await preview.click();
  assert(!(await preview.isVisible()),'opening chat must dismiss preview');
  await b.waitForFunction(()=>{const el=document.getElementById('mp-chat-log');return el.scrollHeight>el.clientHeight&&Math.abs(el.scrollHeight-el.clientHeight-el.scrollTop)<=1;},null,{polling:100});
  await log.evaluate((el,style)=>style===null?el.removeAttribute('style'):el.setAttribute('style',style),savedStyle);
  await b.waitForFunction(()=>document.activeElement===document.getElementById('mp-chat'),null,{polling:100});
  assert.equal(await b.locator('#ph-chatbtn').getAttribute('aria-expanded'),'true');
  assert.equal(await b.locator('#ph-chatbtn .nb').textContent(),'','opening the actual panel clears the unread count');
  await b.locator('#hx-chat-fold').click();
  assert(!(await b.locator('#mp-chat').evaluate(el=>document.activeElement===el)),'folded authenticated chat retained focus');
  assert.equal(await b.locator('#ph-chatbtn').getAttribute('aria-expanded'),'false');
  // The v4 block handler sets hidden on real existing rows. Exercise that DOM
  // contract without changing the test accounts' persistent block lists.
  const blockedRow=log.locator(':scope > div').filter({hasText:'접힌 채팅에 도착한 새 메시지'});
  assert.equal(await blockedRow.count(),1,'expected exactly one prior live row');
  await blockedRow.evaluate(el=>{el.hidden=true;});
  await a.bringToFront();await chatInput.fill('잠시 표시되는 채팅');await a.locator('#mp-chat-send').click();
  await b.bringToFront();await preview.waitFor({state:'visible'});
  assert((await preview.textContent()).includes('잠시 표시되는 채팅'),'second live preview missing');
  assert(!(await preview.textContent()).includes('접힌 채팅에 도착한 새 메시지'),'hidden blocked row leaked into new preview');
  await preview.waitFor({state:'hidden',timeout:12000});
  assert.equal(await preview.textContent(),'','expired preview must clear message text');
  await a.bringToFront();await chatInput.fill('차단 즉시 숨김 확인');await a.locator('#mp-chat-send').click();
  await b.bringToFront();await preview.waitFor({state:'visible'});
  assert((await preview.textContent()).includes('차단 즉시 숨김 확인'),'third live preview missing');
  const currentRow=log.locator(':scope > div').filter({hasText:'차단 즉시 숨김 확인'});
  await currentRow.evaluate(el=>{el.hidden=true;});
  await b.waitForFunction(()=>{const el=document.getElementById('ph-chatpv');return el.hidden&&!el.textContent;});
  await blockedRow.evaluate(el=>{el.hidden=false;});await currentRow.evaluate(el=>{el.hidden=false;});
  console.log('mobile chat preview: hidden history excluded and active preview cleared on hidden-row change');
  stage='receiver disconnect clears chat session';
  await b.setViewportSize({width:960,height:600});await b.bringToFront();activePage=b;
  assert((await log.textContent()).includes('브라우저 연결 검사'),'real received message required before disconnect');
  await b.locator('#mp-chat').evaluate(el=>{el.value='보내지 않은 입력';});
  await b.locator('#hx-online').click();await b.locator('#mp-disconnect').click();
  await b.waitForFunction(()=>!__g.world.multiplayer.you);
  assert.equal(await log.locator(':scope > *').count(),0,'disconnect must clear local chat history');
  assert.equal(await b.locator('#mp-chat').inputValue(),'','disconnect must discard unsent draft');
  assert.equal(await preview.textContent(),'','disconnect must clear preview text');
  assert.equal(await b.locator('#ph-chatbtn .nb').textContent(),'','disconnect must clear unread badge');
  await b.locator('#mp-connect').click();await b.waitForFunction(id=>__g.world.multiplayer.you?.id===id,other);
  assert.equal(await b.locator('#ph-chatbtn .nb').textContent(),'','authorized history replay must not count as unread');
  await b.locator('#multiplayer form[method=dialog] button').click();
  await a.bringToFront();activePage=a;
  stage='visit and persist on server';
  // Arrange a real mapped POI away from parked cars, then use the real E key.
  const visit=await a.evaluate(()=>{const w=__g.world,q=w.D.poi.find(q=>q.c?.every(Number.isFinite)&&w.vehicles.every(c=>Math.hypot(c.g.position.x-q.c[0],c.g.position.z-q.c[1])>Math.max(5,c.radius+1.3)));if(!q)return null;w.avatar.position.set(q.c[0],w.ground(q.c[0],q.c[1])+1.1,q.c[1]);return q.id});
  assert(visit,'no eligible mapped test POI');await a.evaluate(()=>document.activeElement?.blur());await a.keyboard.press('e');
  await a.waitForFunction(id=>PRPG.getVisited().has(id),visit);
  await a.locator('#hx-online').click();
  await a.waitForTimeout(8600);await a.locator('#mp-save').click();
  await a.waitForFunction(()=>document.getElementById('mp-status').textContent==='서버 저장 완료');
  stage='explicit disconnect and token resume';
  await a.locator('#mp-disconnect').click();
  assert.equal(await a.locator('#mp-chat-log > *').count(),0,'explicit disconnect must clear local history');
  assert(await shortcut.evaluate(el=>el.classList.contains('off')),'disconnected shortcut still online');
  assert(!(await offlineHint.evaluate(el=>el.hidden)),'disconnect did not restore guidance');
  assert(await a.locator('#mp-id').textContent()==='');assert(await a.evaluate(id=>!PRPG.getVisited().has(id),visit),'solo visits must be separate');
  await a.locator('#mp-connect').click();
  await a.waitForFunction(({id,visit})=>__g.world.multiplayer.you?.id===id&&PRPG.getVisited().has(visit),{id:identity.id,visit});
  assert(!(await shortcut.evaluate(el=>el.classList.contains('off'))),'resumed shortcut still offline');
  assert(await offlineHint.evaluate(el=>el.hidden),'resume did not hide offline guidance');
  stage='duplicate login and session notice';
  await b.close();const replacement=await open('replacement');await lobby(replacement,'replacement');
  await replacement.locator('#mp-sid').fill(identity.sid);await replacement.locator('#mp-pin').fill(code);await replacement.locator('#mp-login').click();
  await replacement.waitForFunction(id=>__g.world.multiplayer.you?.id===id,identity.id);
  await a.waitForFunction(()=>!__g.world.multiplayer.you&&document.getElementById('mp-status').textContent==='다른 기기에서 같은 캐릭터로 접속');
  assert(await a.locator('#mp-id').textContent()==='');assert(await a.locator('#mp-save').isDisabled());
  assert.equal(await a.locator('#mp-chat-log > *').count(),0,'duplicate login must clear prior local history');
  assert.equal(await a.locator('#ph-chatpv').textContent(),'','duplicate login must clear preview text');
  assert(await replacement.evaluate(id=>PRPG.getVisited().has(id),visit),'saved visit missing after PIN login');
  assert(errors.length===0,'client page errors occurred');
  console.log((useWorker?'Worker':'Node')+' two Chromium clients: v4 auth, clock, keyboard/remote pose, HUD chat, visit save, resume and duplicate login passed');
 }catch(e){
  // Only fixed boolean/number diagnostics: never log URLs, PINs, account IDs,
  // tokens, arbitrary server messages, screenshots or Playwright call arguments.
  if(activePage&&!activePage.isClosed()){
   try{
    const diagnostic=await activePage.evaluate(()=>{
     const w=window.__g?.world;
     return {world:!!w,frame:w?.renderer?.info?.render?.frame??null,
      visible:document.visibilityState==='visible',focused:document.hasFocus(),paused:!!w?.uiPaused,
      walkingKey:!!window.PRPG?.keys?.has('KeyW'),dockOpen:document.getElementById('dk-panel')?.hidden===false,
      panelEditing:document.body.classList.contains('pn-edit'),peerCount:w?.multiplayer?.peers?.size??null,
      title:!!document.getElementById('gm-title'),
      lobby:!!document.getElementById('multiplayer')?.open,
      settings:!!document.getElementById('game-options')?.open,
      canCreate:document.getElementById('mp-create')?.disabled===false,
      authenticated:!!w?.multiplayer?.you,clockSynced:!!w?.clock?.synced};
    });
    console.error('sanitized browser state '+JSON.stringify(diagnostic));
   }catch{}
  }
  throw Error('multiplayer browser smoke failed at '+stage+' ('+e.name+')');
 }
 finally{
  try{if(browser)await browser.close();}finally{
  try{if(worker)await worker.stop();
  if(server&&server.exitCode===null){const done=once(server,'exit');server.kill('SIGTERM');const timer=setTimeout(()=>server.kill('SIGKILL'),5000);await done;clearTimeout(timer)}
  }finally{await fs.rm(temp,{recursive:true,force:true});}}
 }
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
