"""Isolated Chromium input/steering regression; rendering and terrain are test doubles."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
html='''<meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{width:200px;height:180px;touch-action:none}button{width:60px;height:50px;touch-action:none}</style><div id="status"></div><div id="message"></div><canvas id="view"></canvas><button id="view-mode">V</button><button id="action">E</button><nav><button data-key="KeyW">W</button><button data-key="KeyA">A</button><button data-key="KeyS">S</button><button data-key="KeyD">D</button></nav><dialog id="modal"><button>close</button></dialog>'''
stub='''window.PRPG={interact(){}}; class Pos{constructor(x=0,y=0,z=0){this.set(x,y,z)} set(x,y,z){Object.assign(this,{x,y,z})} copy(p){this.set(p.x,p.y,p.z)}}class Group{constructor(){this.position=new Pos();this.rotation={x:0,y:0,z:0};this.userData={};}add(){}updateWorldMatrix(){}}window.THREE={Group};window.FleetSpecs={avante:{name:'car',length:4.71,width:1.825,kind:'car'}};window.FleetModels={create:()=>new Group(),occupant(){}};window.VehPose={CAR:{},pose(g,x,z,yaw){g.position.set(x,.2,z);g.rotation.y=yaw},mul(){return 1}};'''
setup='''PRPG.fleetOrder=['avante'];window.w={scene:{add(){}},avatar:{position:new Pos(0,1.1,0),visible:true},camera:{position:new Pos(),lookAt(){}},renderer:{domElement:document.getElementById('view'),render(){return w.vehicles.map(c=>[c.g.position.y,c.g.rotation.x,c.g.rotation.z])}},roadPoints:[[0,10]],solids:[],bounds:104,ground:()=>0};window.updateView=PRPG.initView(w);window.vehicle=PRPG.initVehicles(w);w.avatar.position.set(0,1.1,6);window.tick=n=>{for(let i=0;i<n;i++){const driving=vehicle(.02);if(!driving)PRPG.move(w,.02);updateView(.02,driving)}};window.read=()=>({x:w.activeVehicle.g.position.x,z:w.activeVehicle.g.position.z,s:w.activeVehicle.speed,h:w.activeVehicle.heading,yaw:w.view.yaw,steer:w.activeVehicle.steer});'''
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 # Exercise inactive pointer capture and nested editable/control targets in a
 # real browser. Then verify a fresh CDP touch still drives and releases KeyW.
 guard=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 guard.set_content(html+'<div contenteditable="true"><span id="nested-editor" tabindex="0">editor</span></div><button><span id="nested-button" tabindex="0">control</span></button><div id="neutral-input" tabindex="-1"></div>')
 guard.add_script_tag(content="window.interactions=0;window.PRPG={interact(){window.interactions++}}")
 guard.add_script_tag(path=ROOT/'player.js')
 errors=[];guard.on('pageerror',lambda error:errors.append(str(error)))
 # KAIST capture-phase focus ownership survives an editor stopping bubbling.
 guard.evaluate("document.getElementById('nested-editor').addEventListener('focusin',e=>e.stopPropagation())")
 guard.keyboard.down('w');assert guard.evaluate("PRPG.keys.has('KeyW')")
 guard.locator('#nested-editor').focus()
 assert guard.evaluate('PRPG.keys.size')==0
 guard.keyboard.up('w')
 guard.evaluate("""()=>document.getElementById('nested-editor').dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true,cancelable:true}))""")
 assert guard.evaluate('PRPG.keys.size')==0
 # Korean IME events must not trigger walk/drive or interact even outside an editor.
 guard.evaluate("""()=>{for(const code of ['KeyW','KeyE','ArrowLeft','Space'])document.body.dispatchEvent(new KeyboardEvent('keydown',{code,isComposing:true,bubbles:true,cancelable:true}));}""")
 assert guard.evaluate('PRPG.keys.size===0 && interactions===0')
 # Native editable state also covers contenteditable=plaintext-only.
 guard.evaluate("""()=>{const ed=document.createElement('div');ed.contentEditable='plaintext-only';ed.id='plain-editor';ed.textContent='editor';document.body.append(ed)}""")
 guard.keyboard.down('w');assert guard.evaluate("PRPG.keys.has('KeyW')")==False
 guard.keyboard.up('w')
 # Blurring a nested editing host can transfer focus to its editable parent.
 # Explicitly move focus to a non-editable target before testing recovery.
 guard.locator('#neutral-input').focus()
 assert guard.evaluate("document.activeElement.id==='neutral-input'")
 guard.keyboard.down('w');assert guard.evaluate("PRPG.keys.has('KeyW')")
 guard.locator('#plain-editor').focus()
 assert guard.evaluate('PRPG.keys.size===0')
 guard.keyboard.up('w')
 guard.keyboard.press('w');assert guard.evaluate('PRPG.keys.size===0')
 guard.evaluate("""()=>document.getElementById('plain-editor').dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true,cancelable:true}))""")
 assert guard.evaluate('PRPG.keys.size===0 && interactions===0')
 guard.locator('#neutral-input').focus()
 assert guard.evaluate("document.activeElement.id==='neutral-input'")
 guard.keyboard.press('e');assert guard.evaluate('interactions===1 && PRPG.keys.size===0')
 guard.keyboard.press('Enter');assert guard.evaluate('interactions===2 && PRPG.keys.size===0')
 # A native button must receive its own Enter click, not the world interaction.
 # Playwright invokes a returned function; install the handler inside a block
 # so fixture setup cannot accidentally increment the click count.
 guard.evaluate("()=>{window.controlClicks=0;document.getElementById('nested-button').parentElement.onclick=()=>controlClicks++}")
 assert guard.evaluate('controlClicks===0')
 guard.locator('#nested-button').locator('..').focus()
 guard.keyboard.press('Enter')
 assert guard.evaluate('controlClicks===1 && interactions===2 && PRPG.keys.size===0')
 guard.evaluate("""()=>{const e=document.createElement('div');e.id='custom-enter';e.tabIndex=0;e.setAttribute('role','button');e.addEventListener('keydown',x=>{if(x.code==='Enter'){x.preventDefault();controlClicks++}});document.body.append(e)}""")
 guard.locator('#custom-enter').focus();guard.keyboard.press('Enter')
 assert guard.evaluate('controlClicks===2 && interactions===2 && PRPG.keys.size===0')
 guard.locator('#nested-button').focus()
 guard.evaluate("""()=>document.getElementById('nested-button').dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}))""")
 assert guard.evaluate('PRPG.keys.size')==0
 guard.evaluate("""()=>document.querySelector('[data-key=KeyW]').dispatchEvent(new PointerEvent('pointerdown',{pointerId:987654321,pointerType:'touch',button:0,bubbles:true,cancelable:true}))""")
 assert guard.evaluate('PRPG.keys.size')==0
 cdp=guard.context.new_cdp_session(guard)
 box=guard.locator('[data-key=KeyW]').bounding_box()
 try:
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':1}]})
  guard.wait_for_function("PRPG.keys.has('KeyW')")
 finally:
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  cdp.detach()
 guard.wait_for_function('PRPG.keys.size===0')
 assert not errors,errors
 guard.close()
 print('Inactive pointer capture, nested input ownership and fresh CDP touch passed')
 # Reproduce two browser keyboard events queued behind a render stall. The
 # timestamps are intentionally supplied by the fixture; normal CDP input is
 # covered separately below. Both events dispatch in one JS task.
 timing=browser.new_page()
 timing.set_content(html)
 timing.add_script_tag(content="window.PRPG={cameraMove:(x,z)=>[x,z],slideMove:(x,z,dx,dz)=>({x:x+dx,z:z+dz})}")
 timing.add_script_tag(path=ROOT/'player.js')
 timing.wait_for_function('performance.now()>80')
 travel=timing.evaluate("""()=>{
  const end=performance.now(),w={avatar:{position:{x:0,y:1.1,z:0},visible:true},solids:[],ground:()=>0};
  PRPG.world=w;PRPG.move(w,.02,end-60);
  for(const [type,ts] of [['keydown',end-50],['keyup',end-10]]){
   const event=new KeyboardEvent(type,{code:'KeyW',bubbles:true,cancelable:true});
   Object.defineProperty(event,'timeStamp',{value:ts});document.body.dispatchEvent(event);
  }
  PRPG.move(w,.05,end);
  return {travel:w.footTravel,keys:PRPG.keys.size};
 }""")
 assert abs(travel['travel']-8*.05*40/60)<1e-6 and travel['keys']==0,travel
 timing.close()
 print('Browser queued key tap timing passed')
 # Native keyboard and CDP touch exercise the production player/camera and
 # touch-stick adapter in an isolated DOM fixture (no real terrain or WebGL).
 page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 page.set_content('''<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{width:390px;height:844px;touch-action:none}#touch{position:fixed;left:30px;bottom:90px;width:100px;height:100px;touch-action:none}#knob{position:absolute;left:40px;top:40px;width:20px;height:20px}#view-mode{position:fixed;right:0;top:0}</style><canvas id="view"></canvas><button id="view-mode">V</button><nav id="touch"><span id="knob"></span></nav>''')
 page.add_script_tag(content="window.PRPG={humanGait(_student,_phase,run){window.gaitRun=run}}")
 for name in ['camera.js','player.js','touch-stick.js']:page.add_script_tag(path=ROOT/name)
 page.evaluate("""()=>{const w=PRPG.world={renderer:{domElement:document.getElementById('view')},avatar:{position:{x:0,y:1.1,z:0},visible:true},student:{},camera:{position:{set(){}},lookAt(){}}};window.updateView=PRPG.initView(w)}""")
 # Camera capture must not throw or leave a phantom touch blocking real orbit.
 camera_errors=[];page.on('pageerror',lambda error:camera_errors.append(str(error)))
 initial_yaw=page.evaluate('PRPG.world.view.yaw')
 page.evaluate("""()=>{const cv=document.getElementById('view');for(const type of ['pointerdown','pointermove'])cv.dispatchEvent(new PointerEvent(type,{pointerId:987654321,pointerType:'touch',button:0,clientX:type==='pointerdown'?20:80,clientY:100,bubbles:true}))}""")
 assert not camera_errors,camera_errors
 assert page.evaluate('PRPG.world.view.yaw')==initial_yaw
 assert not page.evaluate('PRPG.world.hasViewControlInput()')
 camera_session=page.context.new_cdp_session(page)
 try:
  camera_session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':180,'y':200,'id':7}]})
  assert page.evaluate('PRPG.world.hasViewControlInput()')
  camera_session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':230,'y':200,'id':7}]})
  page.wait_for_function('(yaw)=>Math.abs(PRPG.world.view.yaw-yaw)>.1',arg=initial_yaw)
 finally:
  camera_session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  camera_session.detach()
 assert not camera_errors,camera_errors
 assert not page.evaluate('PRPG.world.hasViewControlInput()')
 print('Camera rejected inactive capture and recovered native CDP touch orbit')
 # KAIST pinch deadband: actual Chromium touch events must not zoom on 1px jitter.
 pinch_session=page.context.new_cdp_session(page)
 def pinch_touch(kind, xs):
  pinch_session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':300,'id':i+10} for i,x in enumerate(xs)]})
  page.wait_for_timeout(50)
 try:
  before=page.evaluate('PRPG.world.view.dist')
  pinch_touch('touchStart',[140,240]);pinch_touch('touchMove',[140,241])
  assert page.evaluate('PRPG.world.view.dist')==before
  pinch_touch('touchMove',[140,260])
  page.wait_for_function('(d)=>PRPG.world.view.dist<d-.5',arg=before)
  pinch_touch('touchStart',[140,260,330]);held=page.evaluate('PRPG.world.view.dist')
  pinch_touch('touchMove',[120,280,330]);assert page.evaluate('PRPG.world.view.dist')==held
  pinch_touch('touchEnd',[])
  pinch_touch('touchStart',[140,240]);pinch_touch('touchMove',[140,260])
  page.wait_for_function('(d)=>PRPG.world.view.dist<d-.5',arg=held)
 finally:
  pinch_touch('touchEnd',[]);pinch_session.detach()
 assert not camera_errors,camera_errors
 print('Native pinch jitter, three-finger suspension and fresh pinch passed')
 # Hybrid input ownership: only touch pointers may form a pinch.
 # Controlled capture in this fixture permits otherwise hardware-dependent
 # overlapping mouse/pen/touch sequences. Native CDP pinch is tested above.
 page.evaluate("""()=>{
  const cv=document.getElementById('view'),capture=cv.setPointerCapture,w=PRPG.world;
  cv.setPointerCapture=()=>{};
  const send=(type,id,pointerType,x)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType,clientX:x,clientY:100,button:0,bubbles:true}));
  const check=(ok,why)=>{if(!ok)throw Error(why)};
  try{
   const d=w.view.dist,y=w.view.yaw;
   send('pointerdown',101,'mouse',100);send('pointerdown',102,'touch',200);send('pointermove',102,'touch',250);
   check(w.view.dist===d&&w.view.yaw===y,'touch stole mouse drag');
   send('pointermove',101,'mouse',130);check(w.view.yaw<y-.1,'mouse lost drag');
   send('pointerup',102,'touch',250);send('pointermove',101,'mouse',150);check(w.view.yaw<y-.2,'unrelated release ended drag');
   send('pointerup',101,'mouse',150);
   send('pointerdown',103,'touch',100);send('pointerdown',104,'touch',200);send('pointerdown',105,'pen',300);
   send('pointermove',104,'touch',240);check(w.view.dist<d,'pen blocked pinch');
   const zoom=w.view.dist;send('pointermove',105,'pen',350);check(w.view.dist===zoom,'pen changed pinch');
   window.dispatchEvent(new Event('blur'));
   const yaw=w.view.yaw;send('pointerdown',106,'mouse',100);send('pointermove',106,'mouse',130);
   check(w.view.yaw<yaw-.1,'fresh drag after blur failed');send('pointerup',106,'mouse',130);
  }finally{window.dispatchEvent(new Event('blur'));cv.setPointerCapture=capture;}
 }""")
 assert not camera_errors,camera_errors
 print('Hybrid pointer ownership and blur recovery passed (controlled capture)')
 # KAIST focus ownership: an already-held camera touch must stop when an editor gains focus.
 page.evaluate("""()=>{const editor=document.createElement('input');editor.id='camera-editor';editor.style.cssText='position:fixed;right:0;top:40px';document.body.append(editor)}""")
 focus_session=page.context.new_cdp_session(page)
 def camera_touch(kind,x=None):
  focus_session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if x is None else [{'x':x,'y':200,'id':7}]})
 try:
  before=page.evaluate('PRPG.world.view.yaw')
  camera_touch('touchStart',180);camera_touch('touchMove',230)
  page.wait_for_function('(yaw)=>Math.abs(PRPG.world.view.yaw-yaw)>.1',arg=before)
  page.locator('#camera-editor').focus()
  frozen=page.evaluate('PRPG.world.view.yaw')
  camera_touch('touchMove',280)
  page.wait_for_timeout(100)
  assert page.evaluate('PRPG.world.view.yaw')==frozen
  camera_touch('touchEnd')
  page.evaluate("document.getElementById('camera-editor').blur()")
  camera_touch('touchStart',180);camera_touch('touchMove',230)
  page.wait_for_function('(yaw)=>Math.abs(PRPG.world.view.yaw-yaw)>.1',arg=frozen)
 finally:
  camera_touch('touchEnd');focus_session.detach()
 assert not camera_errors,camera_errors
 print('Editor focus cancels held native touch orbit; fresh gesture recovers')
 # Nested contenteditable must not activate the independent camera shortcut.
 page.evaluate("""()=>{const ed=document.createElement('div');ed.contentEditable='true';ed.innerHTML='<span id=\"camera-nested-editor\" tabindex=\"0\">editor</span>';document.body.append(ed)}""")
 old_mode=page.evaluate('PRPG.world.view.mode')
 page.evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',isComposing:true,bubbles:true,cancelable:true}))")
 assert page.evaluate('PRPG.world.view.mode')==old_mode
 page.evaluate("""()=>{const ed=document.createElement('div');ed.contentEditable='plaintext-only';document.body.append(ed);ed.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',bubbles:true,cancelable:true}))}""")
 assert page.evaluate('PRPG.world.view.mode')==old_mode
 page.evaluate("document.getElementById('camera-nested-editor').dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',bubbles:true,cancelable:true}))")
 assert page.evaluate('PRPG.world.view.mode')==old_mode
 page.evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',bubbles:true,cancelable:true}))")
 assert page.evaluate('PRPG.world.view.mode')==(old_mode+1)%3
 # Restore mode so subsequent gait and driving checks retain their fixture.
 page.evaluate("for(let i=0;i<2;i++)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',bubbles:true,cancelable:true}))")
 assert page.evaluate('PRPG.world.view.mode')==old_mode
 print('Nested editor camera shortcut isolation and normal V recovery passed')

 def gait_run():
  return page.evaluate('updateView(.05,false);window.gaitRun')
 page.keyboard.down('Shift');assert gait_run() is True
 page.keyboard.up('Shift');assert gait_run() is False
 page.keyboard.down('w');assert page.evaluate("PRPG.keys.has('KeyW')")
 page.evaluate("window.dispatchEvent(new Event('blur'))")
 page.keyboard.down('w');assert not page.evaluate("PRPG.keys.has('KeyW')")
 page.keyboard.up('w');page.keyboard.down('w');assert page.evaluate("PRPG.keys.has('KeyW')")
 page.keyboard.up('w')
 session=page.context.new_cdp_session(page)
 box=page.locator('#touch').bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
 def stick_at(dy,kind):
  session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y+dy,'id':1}]})
 try:
  stick_at(0,'touchStart');stick_at(-28,'touchMove')
  assert page.evaluate('PRPG.touchStick.z')<-.2 and gait_run() is False
  assert page.evaluate('PRPG.hasFootControlInput()')
  stick_at(-52,'touchMove')
  assert page.evaluate('PRPG.touchStick.z')<-.95 and gait_run() is True
 finally:
  session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  session.detach()
 assert page.evaluate('Math.hypot(PRPG.touchStick.x,PRPG.touchStick.z)')==0 and gait_run() is False
 assert not page.evaluate('PRPG.hasFootControlInput()')
 page.close()
 print('Native keyboard repeat after blur, actual touch-stick walk/sprint/release and camera gait passed')
 for mobile in (False, True):
  for right in (False, True):
   page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
   page.set_content(html);page.add_script_tag(content=stub)
   for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
   page.add_script_tag(content=setup);session=page.context.new_cdp_session(page)
   def interact():
    if mobile:page.locator('#action').tap()
    else:page.keyboard.press('e')
   # Door endpoints can be clear even when a wall or a large terrain step blocks access.
   page.evaluate('w.solids=[{x0:-5,x1:5,z0:7.4,z1:7.6}]');interact()
   assert page.evaluate('!w.activeVehicle && w.avatar.visible')
   page.evaluate('w.solids=[];w.ground=(x,z)=>z>7?3:0');interact()
   assert page.evaluate('!w.activeVehicle && w.avatar.visible')
   page.evaluate('w.ground=()=>0');interact()
   assert page.evaluate('!!w.activeVehicle && !w.avatar.visible')
   page.evaluate('w.solids=[{x0:1.8,x1:2,z0:5,z1:15}]');interact()
   assert page.evaluate('!w.activeVehicle && w.avatar.visible && w.avatar.position.x<0')
   page.evaluate('w.solids=[];w.avatar.position.set(0,1.1,6)');interact()
   assert page.evaluate('!!w.activeVehicle && !w.avatar.visible')
   # KAIST chase grace: a 1px native mouse movement is not intentional free-look.
   # Run only on desktop; separate native CDP touch and steering tests remain below.
   if not mobile:
    page.evaluate("w.activeVehicle.heading=1;w.view.yaw=0")
    canvas=page.locator('#view').bounding_box()
    x,y=canvas['x']+50,canvas['y']+50
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+1,y);page.mouse.up()
    page.evaluate('updateView(.1,true)')
    assert page.evaluate('w.view.yaw')<-.25,'tiny mouse drag delayed chase follow'
    page.evaluate('w.view.yaw=0')
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+20,y);page.mouse.up()
    held=page.evaluate('w.view.yaw')
    page.evaluate('updateView(.1,true)')
    assert abs(page.evaluate('w.view.yaw')-held)<1e-8,'intentional drag lost free-look grace'
    page.evaluate('updateView(2.1,true)')
    assert abs(page.evaluate('w.view.yaw')+1)<1e-8,'chase follow failed to resume'
    page.evaluate('w.activeVehicle.heading=0;w.view.yaw=0;updateView(.1,true)')
   def touch(key,id):
    b=page.locator(f'[data-key="{key}"]').bounding_box();return {'x':b['x']+b['width']/2,'y':b['y']+b['height']/2,'id':id}
   up=touch('KeyW',1);turn=touch('KeyD' if right else 'KeyA',2);key='ArrowRight' if right else 'ArrowLeft'
   if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[up]})
   else:page.keyboard.down('ArrowUp')
   page.evaluate('tick(24)');before=page.evaluate('read()');assert before['s']>3 and before['h']==0
   if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[up,turn]})
   else:page.keyboard.down(key)
   page.evaluate('tick(20)');after=page.evaluate('read()');sign=1 if right else -1
   assert sign*(after['h']-before['h'])>0 and sign*(after['x']-before['x'])>0 and after['z']<before['z']
   assert sign*after['yaw']<0
   if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   else:page.keyboard.up(key);page.keyboard.up('ArrowUp')
   assert page.evaluate('PRPG.keys.size')==0
   page.evaluate('tick(50)');assert abs(page.evaluate('read().steer'))<.002
   page.evaluate('document.getElementById("modal").showModal();tick(1)');assert page.evaluate('read().s')==0
   page.evaluate('document.getElementById("modal").close();PRPG.interact()');assert page.evaluate('!w.activeVehicle && w.avatar.visible')
   print('touch' if mobile else 'keyboard','right' if right else 'left',after)
   page.close()
 # Production driving loop: native input must move a local parked car,
 # stop it at a wall, and suspend movement while a modal is open.
 for mobile in (False, True):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
  page.set_content(html);page.add_script_tag(content=stub)
  page.evaluate("FleetSpecs.avante.mass=1.31;FleetSpecs.ray={name:'ray',length:3.595,width:1.595,mass:1.05,kind:'car'}")
  for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
  page.add_script_tag(content=setup.replace("['avante']","['avante','ray']").replace('roadPoints:[[0,10]]','roadPoints:[[0,10],[0,-12]]'))
  session=page.context.new_cdp_session(page)
  if mobile:page.locator('#action').tap()
  else:page.keyboard.press('e')
  assert page.evaluate("w.vehicles.length===2 && w.activeVehicle===w.vehicles[0]")
  page.evaluate('w.solids=[{x0:-10,x1:10,z0:-18,z1:-17}]')
  if mobile:
   box=page.locator('[data-key="KeyW"]').bounding_box()
   session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':1}]})
  else:page.keyboard.down('ArrowUp')
  first=page.evaluate("""()=>{const other=w.vehicles[1],start=other.g.position.z;for(let i=0;i<250;i++){tick(1);if(other.g.position.z<start-.01)return {z:other.g.position.z,s:read().s,frame:i,render:w.renderer.render(w.scene,w.camera),base:w.vehicles.map(c=>[c.g.position.y,c.g.rotation.x,c.g.rotation.z])};}return null;}""")
  if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:page.keyboard.up('ArrowUp')
  assert first and first['z']<-12 and abs(first['s'])<12, first
  assert all(pose[0]>.2 for pose in first['render']), first
  assert first['base']==[[.2,0,0],[.2,0,0]], first
  assert page.evaluate('PRPG.keys.size')==0
  page.evaluate('document.getElementById("modal").showModal();tick(10)')
  assert page.evaluate('w.vehicles[1].g.position.z')==first['z']
  assert page.evaluate('w.renderer.render(w.scene,w.camera)')==first['render']
  page.evaluate('document.getElementById("modal").close();tick(250)')
  end=page.evaluate("""()=>{const a=w.vehicles[0],b=w.vehicles[1],p=b.g.position;return {z:p.z,clear:PRPG.canStand(p.x,p.z,b.radius,w.solids,w.bounds),gap:PRPG.vehicleContact(a,b).gap};}""")
  assert end['clear'] and end['gap']>=0 and -17<end['z']<first['z'], end
  page.evaluate('tick(100)')
  assert page.evaluate('w.vehicles[1].g.position.z')==end['z']
  assert page.evaluate('w.renderer.render(w.scene,w.camera)')==[[.2,0,0],[.2,0,0]]
  print('touch' if mobile else 'keyboard','parked impact',first,end)
  page.close()
 # Donor landing guard: trigger the real bounce state with a deterministic
 # impulse, not a fake vehicle altitude. Native E/touch must remain seated
 # until grounded; an unoccupied bouncing body must not be boardable.
 for mobile in (False, True):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
  page.set_content(html);page.add_script_tag(content=stub)
  for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
  page.evaluate("()=>{const make=PRPG.vehicleBounce;PRPG.vehicleBounce=w=>window.landingBounce=make(w)}")
  page.add_script_tag(content=setup)
  def landing_action():
   if mobile:page.locator('#action').tap()
   else:page.keyboard.press('e')
  landing_action();assert page.evaluate('w.activeVehicle===w.vehicles[0]&&!w.avatar.visible')
  page.evaluate("landingBounce.bumpBody(w.activeVehicle.g,Math.PI,25,0);tick(6)")
  assert page.evaluate('landingBounce.heightAboveGround(w.activeVehicle.g)>.4 && w.activeVehicle.g.position.y===.2')
  landing_action()
  assert page.evaluate("w.activeVehicle===w.vehicles[0]&&!w.avatar.visible&&document.getElementById('message').textContent.includes('착지')")
  page.evaluate('tick(100)')
  assert page.evaluate('!landingBounce.isAirborne(w.activeVehicle.g)')
  landing_action();assert page.evaluate('!w.activeVehicle&&w.avatar.visible')
  page.evaluate('landingBounce.bumpBody(w.vehicles[0].g,Math.PI,25,0);tick(6)')
  assert page.evaluate('landingBounce.isAirborne(w.vehicles[0].g)')
  landing_action();assert page.evaluate('!w.activeVehicle&&w.avatar.visible')
  page.evaluate('tick(100)')
  landing_action();assert page.evaluate('w.activeVehicle===w.vehicles[0]&&!w.avatar.visible')
  print('Landing guard and grounded reboarding', 'touch' if mobile else 'keyboard')
  page.close()
 # Main's parking-point priority and heading must survive engine integration.
 page=browser.new_page()
 page.set_content(html);page.add_script_tag(content=stub)
 for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
 page.add_script_tag(content=setup.replace('roadPoints:[[0,10]]','roadPoints:[[0,10]],parkingPoints:[[9,10,Math.PI/2]]').replace('ground:()=>0','ground:(x,z,...rest)=>{if(rest.length)throw Error("heading passed as terrain coordinate");return 0}'))
 assert page.evaluate('w.vehicles.length===1 && w.vehicles[0].g.position.x===9 && w.vehicles[0].g.position.z===10 && w.vehicles[0].heading===Math.PI/2 && w.vehicles[0].g.rotation.y===Math.PI/2')
 print('parking-point priority, ground arity and initial yaw passed')
 page.close()
 # Three-component parking points must retain radius separately from yaw.
 page=browser.new_page()
 page.set_content(html);page.add_script_tag(content=stub)
 page.evaluate("FleetSpecs.shuttle={name:'bus',length:10,width:2.5,mass:10.2,kind:'car'};FleetSpecs.ray={name:'ray',length:3.595,width:1.595,mass:1.05,kind:'car'}")
 for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
 page.add_script_tag(content=setup.replace("['avante']","['shuttle','ray']").replace('roadPoints:[[0,10]]','parkingPoints:[[0,10,0],[0,15.5,0],[0,25,0]]'))
 assert page.evaluate('w.vehicles.length===2 && w.vehicles[1].g.position.z===25')
 print('parking radius remains separate from heading')
 page.close()
 # Native E and touch action exercise both shuttle gates and reboarding.
 # Isolated flat terrain and model stubs; use the imported gate coordinates.
 for mobile in (False, True):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
  page.set_content(html);page.add_script_tag(content=stub)
  page.add_script_tag(path=ROOT/'fleet-shuttle.js')
  page.evaluate("""()=>{FleetSpecs.shuttle={name:'bus',length:10,width:2.5,mass:10.2,kind:'car'};
   FleetModels.entry=(_mesh,i)=>{const [a,b]=FleetShuttle.gates[i>=10?1:0];return {x:-1.47,z:(a+b)/2}};}""")
  for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
  page.add_script_tag(content=setup.replace("['avante']","['shuttle']").replace('roadPoints:[[0,10]]','parkingPoints:[[0,10,Math.PI]]'))
  def bus_action():
   if mobile:page.locator('#action').tap()
   else:page.keyboard.press('e')
  page.evaluate('w.avatar.position.set(4.5,1.1,14.28)')
  bus_action();assert page.evaluate('!w.activeVehicle && w.avatar.visible')
  page.evaluate('w.avatar.position.set(-4.5,1.1,14.28)')
  # Occupied front gate: keep the production path sampler and native action.
  # The rear gate is beyond interaction reach at this position.
  page.evaluate("w.campusPedestrianObstacles=()=>[{circle:true,x:-3,z:14.28,radius:.4}]")
  bus_action();assert page.evaluate('!w.activeVehicle && w.avatar.visible')
  page.evaluate('delete w.campusPedestrianObstacles')
  bus_action();assert page.evaluate('w.activeVehicle?.id==="shuttle" && !w.avatar.visible')
  bus_action();assert page.evaluate('!w.activeVehicle && w.avatar.visible && w.avatar.position.x<0 && Math.abs(w.avatar.position.z-14.28)<1e-8')
  # Collision-safe front exit is outside the old centre-distance cutoff.
  bus_action();assert page.evaluate('w.activeVehicle?.id==="shuttle" && !w.avatar.visible')
  page.evaluate('w.solids=[{x0:-5,x1:-.8,z0:12,z1:16}]')
  bus_action();assert page.evaluate('!w.activeVehicle && w.avatar.visible && w.avatar.position.x<0 && Math.abs(w.avatar.position.z-9.845)<1e-8')
  assert page.evaluate('PRPG.canStand(w.avatar.position.x,w.avatar.position.z,.65,w.solids.concat(PRPG.vehicleObstacles(w.vehicles)),w.bounds)')
  bus_action();assert page.evaluate('w.activeVehicle?.id==="shuttle" && !w.avatar.visible')
  page.close()
  print('Shuttle front/rear entry, closed side rejection and safe reboarding', 'touch' if mobile else 'keyboard')
 # Native input, offset parked target; verify mesh heading follows donor spin.
 for mobile in (False, True):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
  page.set_content(html);page.add_script_tag(content=stub)
  page.evaluate("FleetSpecs.avante.mass=1.31;FleetSpecs.ray={name:'ray',length:3.595,width:1.595,mass:1.05,kind:'car'}")
  for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
  page.add_script_tag(content=setup.replace("['avante']","['avante','ray']").replace('roadPoints:[[0,10]]','roadPoints:[[0,10],[.7,-12]]'))
  session=page.context.new_cdp_session(page)
  if mobile:
   page.locator('#action').tap()
   box=page.locator('[data-key="KeyW"]').bounding_box()
   session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':1}]})
  else:
   page.keyboard.press('e');page.keyboard.down('ArrowUp')
  first=page.evaluate("""()=>{const b=w.vehicles[1];for(let i=0;i<250;i++){tick(1);if(b.heading>1e-4)return {heading:b.heading,yaw:b.g.rotation.y,driverHeading:w.activeVehicle.heading,sideV:w.activeVehicle.sideV,spin:w.activeVehicle.spin};}return null;}""")
  if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:page.keyboard.up('ArrowUp')
  assert first and abs(first['yaw']-(3.141592653589793-first['heading']))<1e-9, first
  assert first['driverHeading']<0 and first['sideV']>0 and first['spin']>0, first
  page.evaluate('tick(300)')
  end=page.evaluate('w.vehicles[1].heading')
  assert end>=first['heading'] and end<3.141592653589793, end
  page.evaluate('tick(100)')
  assert page.evaluate('w.vehicles[1].heading')==end
  assert page.evaluate('Math.abs(w.activeVehicle.sideV)<1e-7 && Math.abs(w.activeVehicle.spin)<1e-7')
  print('touch' if mobile else 'keyboard','off-centre parked spin',first,end)
  page.close()


 # Native driver input -> actual local traffic collision -> donor skid/rejoin.
 # Deterministic flat road and render stubs isolate the engine from live OSM
 # variability. No direct detach(), teleport, or injected game keys.
 for mobile in (False, True):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
  page.set_content(html);page.add_script_tag(content=stub)
  for name in ['collision.js','camera.js','player.js','fleet-specs.js','fleet-adapter.js','fleet-traffic.js','vehicles.js']:
   page.add_script_tag(path=ROOT/name)
  page.evaluate("window.FleetSpawn={trafficModels:()=>['avante']};PRPG.isMotorRoad=t=>t==='primary'")
  fixture=setup.replace('new Pos(0,1.1,0)','new Pos(-2.2,1.1,50)').replace('roadPoints:[[0,10]],solids:[],bounds:104',"D:{prototype:false},trafficRoads:[{road:{t:'primary',p:[[0,-150],[0,150]]},dir:1,width:8}],roadPoints:[[-2.2,60]],solids:[],bounds:[-50,-170,50,170]").replace('w.avatar.position.set(0,1.1,6)','w.avatar.position.set(-2.2,1.1,56)')
  page.add_script_tag(content=fixture)
  session=page.context.new_cdp_session(page)
  assert page.evaluate('w.vehicles.length===1 && w.trafficVehicles.length===1')
  if mobile:
   page.locator('#action').tap()
   box=page.locator('[data-key="KeyW"]').bounding_box()
   session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':1}]})
  else:
   page.keyboard.press('e');page.keyboard.down('ArrowUp')
  assert page.evaluate('w.activeVehicle===w.vehicles[0] && !w.avatar.visible')
  hit=page.evaluate("""()=>{const a=w.activeVehicle,b=w.trafficVehicles[0],q=b.traffic;
   for(let i=0;i<500;i++){tick(1);if(q.t.skidding&&q.kick)return {
    frame:i,s:q.t.s,z:q.z,kick:q.kick.vz,driverZ:a.g.position.z,
    clear:PRPG.canStand(q.x,q.z,b.radius,PRPG.vehicleObstacles([a]),w.bounds)};}return null;}""")
  if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:page.keyboard.up('ArrowUp')
  assert hit and hit['clear'] and hit['kick']<0,hit
  assert page.evaluate('PRPG.keys.size')==0
  recovery=page.evaluate("""()=>{const a=w.activeVehicle,b=w.trafficVehicles[0],q=b.traffic,arc=q.t.s;
   for(let i=0;i<1500;i++){tick(1);
    if(!PRPG.canStand(q.x,q.z,b.radius,PRPG.vehicleObstacles([a]),w.bounds))throw Error('NPC overlapped driver');
    if(!q.t.skidding)return {frame:i,x:q.x,z:q.z,s:q.t.s,dir:q.t.dir,kick:!!q.kick,rejoin:!!q.rejoin};
    if(q.t.s!==arc)throw Error('route committed before rejoin');}return null;}""")
  assert recovery and recovery['dir']==1 and not recovery['kick'] and not recovery['rejoin'],recovery
  assert abs(recovery['x']+2.2)<1e-7 and abs(recovery['z']-(recovery['s']-150))<1e-7,recovery
  # Advance a further 60 simulation seconds; the recovered NPC must cruise,
  # then hold safely behind the stationary driver without passing through it.
  end=page.evaluate("""()=>{const a=w.activeVehicle,b=w.trafficVehicles[0],q=b.traffic;
   for(let i=0;i<3000;i++){tick(1);
    if(!PRPG.canStand(q.x,q.z,b.radius,PRPG.vehicleObstacles([a]),w.bounds))throw Error('NPC overlap during long run');
    if(![q.x,q.z,q.yaw,q.t.s,q.vx,q.vz].every(Number.isFinite)||q.t.skidding)throw Error('invalid recovered traffic');}
   return {x:q.x,z:q.z,s:q.t.s,speed:b.speed,driverZ:a.g.position.z};}""")
  assert end['s']>recovery['s'] and abs(end['x']+2.2)<1e-7 and abs(end['speed'])<1e-7,end
  print('touch' if mobile else 'keyboard','driver-to-NPC collision, lane recovery and 60s safe hold',hit,recovery,end)
  page.close()


 # Gwanak local traffic takeover: native E/tap, retained mesh and no
 # concurrent ambient step. Rendering is a test double in this section.
 for mobile in (False, True):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
  page.set_content(html);page.add_script_tag(content=stub)
  for name in ['collision.js','camera.js','player.js','fleet-specs.js','fleet-adapter.js','fleet-traffic.js','vehicles.js']:
   page.add_script_tag(path=ROOT/name)
  page.evaluate("window.FleetSpawn={trafficModels:()=>['avante']};PRPG.isMotorRoad=t=>t==='primary'")
  fixture=setup.replace("['avante']","[]").replace('roadPoints:[[0,10]],solids:[],bounds:104',"D:{prototype:false},trafficRoads:[{road:{t:'primary',p:[[0,-150],[0,150]]},dir:1,width:8}],roadPoints:[],solids:[],bounds:[-50,-170,50,170]")
  page.add_script_tag(content=fixture)
  page.evaluate("""()=>{window.npc=w.trafficVehicles[0];window.body=npc.g;window.route=npc.traffic;
   w.avatar.position.set(body.position.x+3.5,1.1,body.position.z);npc.speed=4.1;}""")
  def action():
   if mobile:page.locator('#action').tap()
   else:page.keyboard.press('e')
  action();assert page.evaluate('!w.activeVehicle&&w.trafficVehicles.length===1&&w.vehicles.length===0')
  page.evaluate('npc.speed=2')
  action();assert page.evaluate('w.activeVehicle===npc&&npc.g===body&&route.t.taken&&!npc.traffic&&w.trafficVehicles.length===0&&w.vehicles.length===1&&!w.avatar.visible')
  page.evaluate('window.arc=route.t.s;window.start=body.position.z;tick(10)')
  assert page.evaluate('route.t.s===arc&&Math.abs(body.position.z-start)<1e-7&&Math.abs(body.rotation.y-(Math.PI-npc.heading))<1e-7')
  session=page.context.new_cdp_session(page)
  if mobile:
   box=page.locator('[data-key="KeyW"]').bounding_box()
   session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':1}]})
  else:page.keyboard.down('ArrowUp')
  page.evaluate('tick(40)')
  if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:page.keyboard.up('ArrowUp')
  assert page.evaluate('body.position.z>start+.2&&route.t.s===arc&&Math.abs(body.rotation.y-(Math.PI-npc.heading))<1e-7')
  action();assert page.evaluate('!w.activeVehicle&&w.avatar.visible&&w.vehicles[0]===npc&&npc.g===body')
  page.evaluate('window.stop=body.position.z;tick(20)')
  assert page.evaluate('Math.abs(body.position.z-stop)<1e-7&&route.t.s===arc')
  action();assert page.evaluate('w.activeVehicle===npc&&npc.g===body&&w.trafficVehicles.length===0')
  print('Local traffic takeover, driving, parking and reboarding', 'touch' if mobile else 'keyboard')
  page.close()

 # Exercise the actual published loader, not an intercepted HTML response.
 # The same real OSM/DEM and donor traffic models must work on both viewports.
 if (ROOT/'_site/campus.json').is_file():
  import json, time
  for mobile in (False, True):
   page=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':720},is_mobile=mobile,has_touch=mobile)
   page_errors=[]
   page.on('pageerror',lambda error:page_errors.append(str(error)))
   page.goto('http://localhost:8765/postech-rpg/?title=1&server=off',wait_until='load')
   page.wait_for_function('window.__g?.world?.renderer?.info?.render?.frame>0',timeout=60000)
   before=page.evaluate("""()=>{
    const P=PRPG,w=P.world,review=P.trafficSimulationReview(w.D),entries=P.trafficPlayableEntries(review.entries,w.bounds,FleetSpawn.trafficModels(8),FleetSpecs),cars=w.trafficVehicles;
    if(w.D.prototype!==false||!Array.isArray(w.trafficRoads)||!Array.isArray(cars)||!w.trafficSimulationAudit)throw Error('production traffic adapter absent');
    if(entries.length!==w.trafficRoads.length||!cars.length||cars.length>6)throw Error('traffic route or fleet mismatch');
     if(JSON.stringify(entries)!==JSON.stringify(w.trafficRoads))throw Error('playable route mismatch');
    const clear=c=>P.canStand(c.g.position.x,c.g.position.z,c.radius,w.solids.concat(P.vehicleObstacles(w.vehicles.concat(cars),c)),w.bounds);
    if(!cars.every(c=>clear(c)&&c.g.parent===w.scene&&c.traffic.curve&&Number.isFinite(c.g.position.y)))throw Error('invalid traffic spawn');
    // Replay only the pure seed planner, before movement, with production inputs.
    // Audit includes route index/type, length and exclusive rejection counters.
    const spawnAudit={staticSolidCount:w.solids.length},replay=P.trafficSpawnPlan(w.trafficRoads,FleetSpawn.trafficModels(8),FleetSpecs,
      w.solids.concat(P.vehicleObstacles(w.vehicles)),w.bounds,w.avatar.position,6,spawnAudit);
    if(spawnAudit.placed!==replay.length||spawnAudit.routes.length!==entries.length||
       !spawnAudit.routes.every(a=>a.candidates===a.playerRejected+a.spawnBlocked+a.bendRejected+a.sweepBlocked+a.placed))
      throw Error('invalid spawn audit accounting');
    if(!spawnAudit.routes.every(a=>Object.values(a.spawnBlockReasons).reduce((n,k)=>n+k,0)===a.spawnBlocked&&
       !a.spawnBlockReasons.unclassified))throw Error('invalid spawn blocker attribution');
     if(spawnAudit.routes.some(a=>a.spawnBlockReasons.bounds))throw Error('playable route still seeds outside bounds');
    const byType=review.byType,sum=o=>Object.values(o).reduce((n,v)=>n+v,0);
    if(Object.values(byType).reduce((n,v)=>n+v.roads,0)!==w.D.r.length||
       Object.values(byType).reduce((n,v)=>n+v.directions,0)!==review.entries.length||
       !Object.values(byType).every(v=>v.roads===v.strictRoads+v.simulatedRoads+sum(v.rejections)))
      throw Error('road-type eligibility accounting mismatch');
    const laneProfiles=Object.create(null);
    for(const road of w.D.r){
     if(!/^(primary|secondary|tertiary)$/.test(road.t))continue;
     const t=road.traffic_tags||{},key=JSON.stringify([road.t,t.oneway??null,t.lanes??null]);
     laneProfiles[key]=(laneProfiles[key]||0)+1;
    }
    for(const e of review.entries.filter(e=>e.assumptions?.includes("simulated-lane-subset"))){
     if(!w.D.r.includes(e.road)||e.lane===0||P.trafficRoadEntries({prototype:false,r:[e.road]}).length)
      throw Error('multi-lane simulation provenance mismatch');
    }
    // Test copies of route state against actual OSM fragments and static map
    // solids. No moving fleet mutation, and no claim of a live junction trip.
    const junctionAudit={models:[],staticOnly:true};
    for(const id of ["avante","pcx"]){
     const spec=FleetSpecs[id];
     if(!spec)throw Error("missing junction test model");
     const radius=Math.hypot(spec.length/2,spec.width/2)+.1;
     const result={id,eligibleStarts:0,selected:0,transition:0,reasons:{}};
     for(const e of entries){
      const curve=P.trafficRoute(e.road.p),lane=e.lane===0?0:id==="pcx"?3.4:2.2;
      if(!curve||lane+spec.width/2+.2>e.width/2)continue;
      const s=e.dir===1?curve.len:0,p=curve.at(s),fx=p.dx*e.dir,fz=p.dz*e.dir;
      const q={id,road:e.road,curve,x:p.x-fz*lane,z:p.z+fx*lane,yaw:Math.atan2(fx,fz),t:{s,dir:e.dir,lane,v:9}};
      result.eligibleStarts++;
      if(P.trafficContinue(q,entries,spec,radius,w.solids,w.bounds,result.reasons)){
       result.selected++;
       if(q.cruiseTarget)result.transition++;
       if(q.road===e.road||Math.hypot(q.x-(p.x-fz*lane),q.z-(p.z+fx*lane))>1e-7)throw Error("junction changed position");
      }
     }
     if(result.selected>result.eligibleStarts||result.transition>result.selected)throw Error("junction audit accounting");
     junctionAudit.models.push(result);
    }
    const playableByType=Object.create(null);
    for(const e of entries){
     const v=playableByType[e.road.t]??(playableByType[e.road.t]={directions:0,roads:new Set(),parts:new Set()});
     v.directions++;v.roads.add(e.sourceRoad||e.road);v.parts.add(e.road);
    }
    const playable=Object.fromEntries(Object.entries(playableByType).map(([k,v])=>[k,{roads:v.roads.size,fragments:v.parts.size,directions:v.directions}]));
    return {roads:w.D.r.length,acceptedRoads:new Set(entries.map(e=>e.sourceRoad||e.road)).size,rawDirections:review.entries.length,directions:entries.length,spawnAudit,junctionAudit,roadEligibility:byType,laneProfiles,playableByType:playable,
     strictDirections:P.trafficRoadEntries(w.D).length,assumptions:review.assumptions,parked:w.vehicles.length,
     cars:cars.map(c=>({id:c.id,x:c.g.position.x,z:c.g.position.z,s:c.traffic.t.s,dir:c.traffic.t.dir}))};
   }""")
   play=page.locator('#gm-title [data-a="play"]')
   if mobile:play.tap()
   else:play.click()
   page.wait_for_function("!document.getElementById('gm-title')&&!__g.world.uiPaused")
   frame=page.evaluate('PRPG.world.renderer.info.render.frame')
   started=time.monotonic()
   page.wait_for_function('(n)=>PRPG.world.renderer.info.render.frame>=n+8',arg=frame,timeout=60000)
   elapsed=time.monotonic()-started
   page.wait_for_function("""start=>PRPG.world.trafficVehicles.some((c,i)=>Math.hypot(c.g.position.x-start[i].x,c.g.position.z-start[i].z)>.02)""",arg=before['cars'],timeout=30000)
   after=page.evaluate("""()=>{
    const P=PRPG,w=P.world,cars=w.trafficVehicles;
    return {frame:w.renderer.info.render.frame,drawCalls:w.renderer.info.render.calls,
     strictDirections:P.trafficRoadEntries(w.D).length,
     cars:cars.map(c=>({id:c.id,x:c.g.position.x,z:c.g.position.z,y:c.g.position.y,s:c.traffic.t.s,dir:c.traffic.t.dir,
       clear:P.canStand(c.g.position.x,c.g.position.z,c.radius,w.solids.concat(P.vehicleObstacles(w.vehicles.concat(cars),c)),w.bounds),
       finite:[c.g.position.x,c.g.position.y,c.g.position.z,c.heading,c.traffic.vx,c.traffic.vz].every(Number.isFinite)}))};
   }""")
   assert len(before['cars'])==len(after['cars'])
   assert before['strictDirections']==after['strictDirections']
   assert all(c['finite'] and c['clear'] for c in after['cars']),after
   assert not page_errors,page_errors
   # Detached 60 simulated seconds on actual map geometry and parked obstacles.
   # No scene/render mutation, no forced movement, no camera-based recycling.
   # Diagnostic only: a safe stopped vehicle is not a test failure.
   replay=None
   if not mobile:
    replay=page.evaluate("""()=>{
     const P=PRPG,w=P.world,position={x:w.avatar.position.x,z:w.avatar.position.z};
     const models={create:()=>({position:{x:0,y:0,z:0},userData:{}})};
     const pose={CAR:{},mul:()=>1,pose(g,x,z){Object.assign(g.position,{x,z});}};
     const copy={D:w.D,trafficRoads:w.trafficRoads,bounds:w.bounds,solids:w.solids,
      avatar:{position},scene:{add(){}}};
     const fleet=P.initTrafficFleet(copy,w.vehicles,models,pose),stats=new Map();
     if(!fleet.cars.length)throw Error('empty long traffic replay');
     for(const c of fleet.cars)stats.set(c,{id:c.id,states:{},metres:0,routeChanges:0,stopped:0,longestStop:0,samples:0});
     for(let i=0;i<600;i++){
      fleet.step(.1,(c,event)=>{
       const s=stats.get(c);
       s.samples++;s.states[event.state]=(s.states[event.state]||0)+1;
       s.metres+=event.distance;s.routeChanges+=Number(event.routeChanged);
       s.stopped=event.distance<.001?s.stopped+1:0;s.longestStop=Math.max(s.longestStop,s.stopped);
      });
      if(i%10===0)for(const c of fleet.cars){
       const q=c.traffic;
       if(![q.x,q.z,q.yaw,q.t.s,q.vx,q.vz].every(Number.isFinite))throw Error('nonfinite replay pose');
      }
     }
     const cars=Array.from(stats,([c,s])=>({...s,longestStopSeconds:s.longestStop*.1,
      end:{x:c.traffic.x,z:c.traffic.z,s:c.traffic.t.s,dir:c.traffic.t.dir}}));
     if(cars.some(s=>s.samples!==600||!Number.isFinite(s.metres)))throw Error('traffic replay accounting');
     // Replay actual donor terrain pose off-scene at a fixed simulated clock.
     // Keep the original flat 60s replay for comparison. Report first and
     // persistent holds without forcing a route change or weakening collision.
     const terrainModels={create:()=>({position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},
      rotation:{set(x,y,z){Object.assign(this,{x,y,z});}},userData:{}})};
     const terrainPose={CAR:VehPose.CAR,mul:VehPose.mul,pose(g,x,z,yaw,spec){
      if(g.userData.vp)g.userData.vp.t=performance.now()-50;
      VehPose.pose(g,x,z,yaw,spec);
     }};
     const terrain=P.initTrafficFleet(copy,w.vehicles,terrainModels,terrainPose),holds=new Map(),stallEvents=[];
     for(let i=0;i<3600;i++)terrain.step(.05,(c,event)=>{
      const q=c.traffic,n=event.distance<.001?(holds.get(c)||0)+1:0;
      holds.set(c,n);
      if(n!==20&&n!==400)return;
      const groups=[{key:"map",solids:w.solids},
       ...w.vehicles.map((v,j)=>({key:"parked:"+j,solids:P.vehicleObstacles([v])})),
       ...terrain.cars.flatMap((v,j)=>v===c?[]:[{key:"traffic:"+j,solids:P.trafficPeerObstacles([v],c)}]),
       {key:"player",solids:[{circle:true,x:position.x,z:position.z,radius:.65}]}];
      stallEvents.push({car:terrain.cars.indexOf(c),id:c.id,road:q.road.osm??null,
       dir:q.t.dir,s:q.t.s,state:event.state,atSeconds:(i+1)*.05,holdSeconds:n*.05,
       target:q.cruiseTarget?{x:q.cruiseTarget.x,z:q.cruiseTarget.z}:null,
       contact:P.trafficCruiseBlockers(q,c.radius,groups,w.bounds),
       peers:terrain.cars.map(v=>({id:v.id,road:v.traffic.road.osm??null,
        dir:v.traffic.t.dir,s:v.traffic.t.s,x:v.traffic.x,z:v.traffic.z,speed:v.speed}))});
     });
     if(!terrain.cars.length||!terrain.cars.every(c=>[c.traffic.x,c.traffic.z,c.traffic.t.s,c.speed].every(Number.isFinite)))throw Error('invalid terrain replay');
     return {simulatedSeconds:60,terrainSpeedMultiplier:1,cameraRecycling:false,rendered:false,cars,
      terrainStalls:{simulatedSeconds:180,poseClock:"off-scene 50ms approximation",stallEvents}};
    }""")
    print('Detached real-map traffic replay',json.dumps(replay))
   audit={'before':before,'after':after,'eightFrameWallSeconds':elapsed,'status':'production-motion-observed','detachedReplay':replay}
   mode='mobile' if mobile else 'desktop'
   (ROOT/'smoke-output').mkdir(exist_ok=True)
   (ROOT/'smoke-output'/('traffic-live-'+mode+'.json')).write_text(json.dumps(audit,indent=2)+'\n')
   print('Live fictional OSM traffic',mode,json.dumps(audit))
   # Real WebGL scene, production camera and original fleet wheel meshes.
   # Select a safe existing parked car using the actual map collision data.
   # Only the test avatar is placed by its door; the car is never teleported.
   selected=page.evaluate("""()=>{
    const P=PRPG,w=P.world,all=w.vehicles.concat(w.trafficVehicles);
    for(const c of w.vehicles){
     const p=c.g.position,h=c.heading,fx=Math.sin(h),fz=-Math.cos(h),sx=Math.cos(h),sz=Math.sin(h);
     const wheels=c.visual.mesh.children.filter(o=>o.userData.wheelRadius>0);
     if(wheels.length!==4||wheels.filter(o=>o.userData.frontWheel).length!==2)continue;
     const obstacles=w.solids.concat(P.vehicleObstacles(all,c)),withCar=w.solids.concat(P.vehicleObstacles(all));
     const exit=P.exitSpot(p.x,p.z,h,withCar,w.bounds,c.radius,q=>P.vehicleDoorPath(w,p.x,p.z,q.x,q.z,obstacles));
     if(!exit)continue;
     // Reject tight spaces before sending native input, without disabling collision.
     let clear=true;
     for(let d=0;d<=5;d+=.5)for(const side of [-.7,0,.7]){
      if(!P.canStand(p.x+fx*d+sx*side,p.z+fz*d+sz*side,c.radius,obstacles,w.bounds))clear=false;
     }
     if(!clear)continue;
     w.avatar.position.set(exit.x,w.ground(exit.x,exit.z)+1.1,exit.z);
     return {id:c.id,x:p.x,z:p.z,heading:h};
    }
    return null;
   }""")
   assert selected,'No clear four-wheel parking fixture in real campus'
   if mobile:page.locator('#action').tap()
   else:page.keyboard.press('e')
   page.wait_for_function("""id=>PRPG.world.activeVehicle?.id===id&&!PRPG.world.avatar.visible""",arg=selected['id'],timeout=30000)
   page.wait_for_function("""()=>{
    const w=PRPG.world,c=w.activeVehicle;
    return Math.abs(Math.atan2(Math.sin(w.view.yaw+c.heading),Math.cos(w.view.yaw+c.heading)))<.15;
   }""",timeout=60000)
   start=page.evaluate("""()=>{
    const w=PRPG.world,c=w.activeVehicle;
    return {x:c.g.position.x,z:c.g.position.z,h:c.heading,frame:w.renderer.info.render.frame,
     wheels:c.visual.mesh.children.filter(o=>o.userData.wheelRadius>0).map(o=>o.rotation.x)};
   }""")
   # The donor boarding sequence may hold the seat while the door closes.
   page.wait_for_function("!PRPG.world.scene.getObjectByName('staged-vehicle-entry-actor')",timeout=30000)
   # Existing isolated test covers both directions per input mode. In the real
   # world use left desktop, right touch and verify the visible wheel pivots.
   turn_key='KeyD' if mobile else 'KeyA'
   sign=1 if mobile else -1
   session=page.context.new_cdp_session(page) if mobile else None
   def live_touch(key,id):
    box=page.locator(f'[data-key="{key}"]').bounding_box()
    assert box,'missing production touch control'
    point={'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':id}
    assert page.evaluate("p=>document.elementFromPoint(p.x,p.y)?.closest('[data-key]')?.dataset.key",point)==key
    return point
   try:
    if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[live_touch('KeyW',1),live_touch(turn_key,2)]})
    else:
     page.keyboard.down('ArrowUp');page.keyboard.down('ArrowLeft')
    page.wait_for_function("key=>PRPG.keys.has('KeyW')&&PRPG.keys.has(key)",arg=turn_key)
    page.wait_for_function("""arg=>{
     const w=PRPG.world,c=w.activeVehicle;
     return c&&arg.sign*(c.heading-arg.start.h)>.055&&Math.hypot(c.g.position.x-arg.start.x,c.g.position.z-arg.start.z)>.25;
    }""",arg={'sign':sign,'start':start},timeout=30000)
    driven=page.evaluate("""()=>{
     const P=PRPG,w=P.world,c=w.activeVehicle,p=c.g.position,cam=w.camera.position;
     const wheels=c.visual.mesh.children.filter(o=>o.userData.wheelRadius>0);
     return {id:c.id,x:p.x,z:p.z,h:c.heading,frame:w.renderer.info.render.frame,
      steer:c.steer,behind:-(cam.x-p.x)*Math.sin(c.heading)+(cam.z-p.z)*Math.cos(c.heading),
      avatarDistance:w.avatar.position.distanceTo(p),
      clear:P.canStand(p.x,p.z,c.radius,w.solids.concat(P.vehicleObstacles(w.vehicles.concat(w.trafficVehicles),c)),w.bounds),
      wheels:wheels.map(o=>({spin:o.rotation.x,steer:o.rotation.y,front:o.userData.frontWheel}))};
    }""")
   finally:
    if mobile:
     try:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
     finally:session.detach()
    else:
     page.keyboard.up('ArrowLeft');page.keyboard.up('ArrowUp')
   assert driven['id']==selected['id'] and driven['frame']>start['frame'],driven
   assert driven['clear'] and driven['avatarDistance']<.01 and driven['behind']>2,driven
   assert sign*driven['steer']>0,driven
   assert all((-sign*o['steer']>0 if o['front'] else abs(o['steer'])<1e-8) for o in driven['wheels']),driven
   assert all(abs(o['spin']-old)>1e-5 for o,old in zip(driven['wheels'],start['wheels'])),driven
   page.wait_for_function("!PRPG.keys.has('KeyW')&&!PRPG.keys.has('KeyA')&&!PRPG.keys.has('KeyD')")
   if mobile:page.locator('#action').tap()
   else:page.keyboard.press('e')
   page.wait_for_function("!PRPG.world.activeVehicle&&PRPG.world.avatar.visible",timeout=30000)
   assert page.evaluate("""()=>{
    const P=PRPG,w=P.world,p=w.avatar.position;
    return P.canStand(p.x,p.z,.65,w.solids.concat(P.vehicleObstacles(w.vehicles.concat(w.trafficVehicles))),w.bounds);
   }"""),'unsafe production exit'
   # Stop one existing ambient vehicle at its current real-map position.
   # This is a controlled stationary fixture, not a natural traffic observation.
   # Keep the real collision providers and model, and use native E / touch.
   page.wait_for_function("PRPG.world.student?.getObjectByName('etaverse-avatar')",timeout=60000)
   takeover=page.evaluate("""()=>{
    const P=PRPG,w=P.world,all=w.vehicles.concat(w.trafficVehicles);
    const src=w.student?.getObjectByName('etaverse-avatar');
    if(!src)throw Error('missing skeletal avatar');
    const rejected={state:0,door:0,entry:0,plan:0,height:0};
    for(const c of w.trafficVehicles){
     const q=c.traffic,s=c.visual.spec,mesh=c.g;
     if(!q||q.turn||q.kick||q.rejoin||q.t.skidding||c.id==='cybercab'){rejected.state++;continue;}
     // Gwanak doorKey returns numeric 0 for the driver door, not a boolean.
     if(FleetModels.doorKey?.(mesh,0)==null){rejected.door++;continue;}
     const entry=FleetModels.entry(mesh,0);if(!entry){rejected.entry++;continue;}
     const side=Math.sign(entry.x)||1,yaw=Math.PI-c.heading,origin=mesh.getWorldPosition(mesh.position.clone());
     for(const off of [1.6,1.45,1.75]){
      const sx=side*(s.width/2+off),sz=entry.z+.2;
      const p={x:origin.x+Math.cos(yaw)*sx+Math.sin(yaw)*sz,
       z:origin.z-Math.sin(yaw)*sx+Math.cos(yaw)*sz};
      const plan=P.trafficTakeoverPlan(w,c,p,all);
      if(!plan){rejected.plan++;continue;}
      if(Math.abs(mesh.position.y-w.ground(p.x,p.z))>2.2){rejected.height++;continue;}
      const original=P.createStagedTrafficTakeover;
      const a=window.__liveTrafficEntry={car:c,route:q,mesh,origin:mesh.position.clone(),original,seq:null,steps:0,moving:false,anchor:true,stationary:true};
      P.createStagedTrafficTakeover=(...args)=>{
       const seq=original(...args);
       if(seq&&args[1]===c){
        a.seq=seq;a.origin=mesh.position.clone();const step=seq.step;
        const victimStart=seq.victim.model.position.clone(),entrantStart=seq.entrant.model.position.clone();
        seq.step=dt=>{
         step(dt);a.steps++;
         a.anchor=a.anchor&&w.avatar.position.distanceTo(mesh.position)<.01;
         a.stationary=a.stationary&&mesh.position.distanceTo(a.origin)<.01;
         if(!seq.done&&seq.victim.model.visible&&seq.entrant.model.visible&&
            seq.victim.model.position.distanceTo(victimStart)>.1&&seq.entrant.model.position.distanceTo(entrantStart)>.1)a.moving=true;
        };
       }
       return seq;
      };
      q.t.v=0;q.turnCheckedRoad=q.road;c.speed=0;
      w.avatar.position.set(p.x,w.ground(p.x,p.z)+1.1,p.z);
      return {id:c.id,x:origin.x,z:origin.z,rejected};
     }
    }
    return {id:null,rejected,total:w.trafficVehicles.length};
   }""")
   assert takeover['id'],f'No safe stationary ambient driver-door fixture on real campus: {takeover}'
   try:
    if mobile:page.locator('#action').tap()
    else:page.keyboard.press('e')
    page.wait_for_function("""()=>window.__liveTrafficEntry.seq?.done""",timeout=30000)
    traffic_entry=page.evaluate("""()=>{
     const w=PRPG.world,a=window.__liveTrafficEntry,s=a.seq;
     return {same:w.activeVehicle===a.car&&a.car.g===a.mesh,
      retained:a.route.t.taken&&!a.car.traffic&&!w.trafficVehicles.includes(a.car)&&w.vehicles.filter(c=>c===a.car).length===1,
      anchored:a.anchor&&w.avatar.position.distanceTo(a.mesh.position)<.01,
      stationary:a.stationary,steps:a.steps,moving:a.moving,seatReady:s.seatReady,
      clean:!s.victim.model.parent&&!s.entrant.model.parent&&!w.avatar.visible,
      frame:w.renderer.info.render.frame};
    }""")
    assert all(traffic_entry[k] for k in ['same','retained','anchored','stationary','moving','seatReady','clean']),traffic_entry
    assert traffic_entry['steps']>1 and traffic_entry['frame']>driven['frame'],traffic_entry
    (ROOT/'smoke-output'/('traffic-entry-live-'+mode+'.json')).write_text(json.dumps(traffic_entry,indent=2)+'\n')
    print('Controlled real-map native traffic boarding',mode,json.dumps(traffic_entry))
   finally:
    page.evaluate("""()=>{const a=window.__liveTrafficEntry;PRPG.createStagedTrafficTakeover=a.original;delete window.__liveTrafficEntry;}""")
   assert not page_errors,page_errors
   report=ROOT/'smoke-output'/('vehicle-live-'+mode+'.json')
   payload={'selected':selected,'start':start,'driven':driven,'status':'production-entry-drive-exit-observed'}
   report.write_text(json.dumps(payload,indent=2,allow_nan=False)+'\n',encoding='utf-8')
   assert json.loads(report.read_text(encoding='utf-8'))==payload,'invalid production vehicle audit JSON'
   print('Live production drive',mode,json.dumps(driven))
   page.close()
 # Default skeletal avatar: real packaged GLBs, renderer and storage in Chromium.
 if (ROOT/'_site/campus.json').is_file():
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  errors=[]
  page.on('pageerror',lambda error:errors.append(str(error)))
  url='http://localhost:8765/postech-rpg/?title=1&server=off'
  page.goto(url,wait_until='load')
  page.wait_for_function("PRPG.avatarBridge?.avatar?.status==='ready' || PRPG.avatarBridge?.avatar?.status==='failed' || PRPG.avatarBridge?.runtimeError",timeout=60000)
  state=page.evaluate("""()=>{const a=PRPG.avatarBridge.avatar,w=PRPG.world;return {status:a?.status,error:a?.error||PRPG.avatarBridge.runtimeError,skins:a?.skinCount,classic:w.student.userData.figure.visible,attached:w.student.getObjectByName('etaverse-avatar')!==undefined,frame:w.renderer.info.render.frame}}""")
  assert state['status']=='ready' and state['skins']>=4 and not state['classic'] and state['attached'] and state['frame']>0,state
  # Even without actual displacement, an active joystick or movement key must
  # cancel a cosmetic wardrobe wave; the bridge reads the donor input rule.
  assert page.evaluate("""()=>{const p=PRPG.avatarBridge.player;PRPG.keys.clear();try{PRPG.setWalkStick(.5,0);const stick=p.hasControlInput;PRPG.setWalkStick(0,0);PRPG.keys.add('KeyW');const key=p.hasControlInput;return stick&&key;}finally{PRPG.keys.clear();}}""")
  changed=page.evaluate("""async()=>{const a=PRPG.avatarBridge.avatar,w=PRPG.world;const original=w.avatar;const ok=await a.apply({body:'f',preset:'casual-f',colors:{top:'#96344d'}});const b=JSON.parse(localStorage.getItem('postech.avatar.v1')||'null');return {ok,body:a.profile?.body,saved:b?.body,root:w.avatar===original,student:w.student.parent===original,skin:a.skinCount,oldKey:localStorage.getItem('etaverse.avatar.v1')}}""")
  assert changed=={'ok':True,'body':'f','saved':'f','root':True,'student':True,'skin':changed['skin'],'oldKey':None} and changed['skin']>=4,changed
  for body,preset in [('m','office'),('f','office-f')]:
   suit=page.evaluate("""async ([body,preset])=>{const a=PRPG.avatarBridge.avatar;const ok=await a.apply({body,preset});const p=a.profile;return {ok,body:p.body,parts:['head','top','legs','feet'].map(s=>p[s]),skin:a.skinCount}}""",[body,preset])
   assert suit['ok'] and suit['body']==body and suit['skin']>=4 and suit['parts']==[body+'-suit-'+s for s in ['head','top','legs','feet']],suit
  # New donor worker parts: exercise every mesh on the actual renderer for both bodies.
  for body in ['m','f']:
   worker=page.evaluate("""async body=>{const a=PRPG.avatarBridge.avatar;const slots=['head','top','legs','feet'];const raw={body};for(const s of slots)raw[s]=body+'-worker-'+s;const ok=await a.apply(raw);return {ok,body:a.profile.body,parts:slots.map(s=>a.profile[s]),skin:a.skinCount,error:a.error}}""",body)
   assert worker['ok'] and worker['body']==body and worker['skin']>=4 and worker['parts']==[body+'-worker-'+s for s in ['head','top','legs','feet']],worker
   # Staged Gwanak actor adapter: duplicate the live KAIST rig, not the
   # collision root. Actual Three.js skins must remain bound to copied joints.
   clone=page.evaluate("""()=>{
    const w=PRPG.world,T=THREE,source=w.student,actor=PRPG.copyVehicleActor(source);
    if(!actor)throw Error('vehicle actor clone unavailable');
    const {model,parts}=actor,skin=[];
    source.traverse(o=>{if(o.isSkinnedMesh)skin.push(o)});
    if(skin.length<4)throw Error('missing source garment skins');
    const live=source.getObjectByName('UpperLegL'),joint=parts.get(live);
    if(!joint||joint===live)throw Error('live joint reused');
    const pose=live.quaternion.clone(),liveParent=source.parent;
    // angleTo assumes normalized inputs; raw GLTF quaternions can be slightly
    // off unit length. Exact components test mutation, even for non-unit poses.
    try{
     source.parent.add(model);
     source.parent.updateMatrixWorld(true);
     let maxError=0;
     for(const src of skin){
      const dst=parts.get(src);
      if(!dst?.isSkinnedMesh||dst.geometry!==src.geometry||dst.material!==src.material||
       dst.skeleton===src.skeleton||dst.visible!==src.visible)throw Error('skin copy lost appearance');
      for(let i=0;i<src.skeleton.bones.length;i++){
       if(dst.skeleton.bones[i]!==parts.get(src.skeleton.bones[i])||
        dst.skeleton.bones[i]===src.skeleton.bones[i])throw Error('skin references source joints');
      }
      const pos=src.geometry.attributes.position;
      for(const i of [0,Math.floor(pos.count/2),pos.count-1]){
       const a=new T.Vector3().fromBufferAttribute(pos,i),b=a.clone();
       src.applyBoneTransform(i,a);src.localToWorld(a);
       dst.applyBoneTransform(i,b);dst.localToWorld(b);
       const err=a.distanceTo(b);
       if(!Number.isFinite(err))throw Error('invalid cloned skin vertex');
       maxError=Math.max(maxError,err);
      }
     }
     if(maxError>.002)throw Error('clone skin drift '+maxError);
     model.position.x+=2;model.updateMatrixWorld(true);
     joint.rotateX(.45);model.updateMatrixWorld(true);
     if(!live.quaternion.equals(pose))throw Error('clone modified live animation');
     const frame=w.renderer.info.render.frame;
     w.renderer.render(w.scene,w.camera);
     if(w.renderer.info.render.frame<=frame)throw Error('no clone render frame');
     return {skins:skin.length,maxError};
    }finally{
     actor.dispose();actor.dispose();
     if(model.parent)throw Error('actor cleanup left clone attached');
     if(source.parent!==liveParent||liveParent!==w.avatar)throw Error('actor cleanup reparented live rig');
     if(!live.quaternion.equals(pose))throw Error('actor cleanup modified live animation');
    }
   }""")
   assert clone['skins']>=4 and clone['maxError']<=.002,clone
   print('Staged independent vehicle-entry skin clone',body,clone)
   # Exercise the donor door/seat phase on an independent real fleet mesh.
   # This is a staged visual sequence, not a live E/touch interaction yet.
   seq=page.evaluate("""()=>{
    const w=PRPG.world,T=THREE,src=w.student,mesh=FleetModels.create('avante');
    const x=w.avatar.position.x+3,z=w.avatar.position.z;
    // A fleet body can be nested under a translated/rotated pose group.
    const carrier=new T.Group();carrier.position.set(x,w.ground(x,z)+.2,z);carrier.rotation.y=.63;
    mesh.position.set(.4,0,-.2);carrier.add(mesh);w.scene.add(carrier);
    const entry=FleetModels.entry(mesh,0),door=mesh.getObjectByName('door-0');
    const outside=mesh.localToWorld(entry.clone().add(new T.Vector3(Math.sign(entry.x)*.6,0,0)));
    const c={id:'avante',heading:Math.PI-carrier.rotation.y,g:carrier,radius:PRPG.vehicleRadius(FleetSpecs.avante),visual:{mesh,spec:FleetSpecs.avante}};
    const live=src.getObjectByName('UpperLegL'),before=live.quaternion.clone(),active=w.activeVehicle;
    let enter,leave,takeover;
    try{
     if(!door)throw Error('missing vehicle door');
     const rest=door.rotation.y;
     enter=PRPG.createStagedVehicleEntry(w,c,outside);
     if(!enter||!enter.model.visible)throw Error('missing staged entry actor');
     const start=enter.model.position.clone();
     enter.step(.43);
     const travel=enter.model.position.distanceTo(start),opening=Math.abs(door.rotation.y-rest);
     if(travel<.1||opening<.2||!enter.model.visible)throw Error('missing boarding motion');
     const frame=w.renderer.info.render.frame;w.renderer.render(w.scene,w.camera);
     if(w.renderer.info.render.frame<=frame)throw Error('no staged entry render');
     enter.step(.5);
     if(!enter.done||enter.model.parent||Math.abs(door.rotation.y-rest)>.0001)throw Error('boarding cleanup');
     leave=PRPG.createStagedVehicleEntry(w,c,outside,true);
     if(!leave||leave.model.visible)throw Error('missing staged exit actor');
     leave.step(.43);
     if(!leave.model.visible||Math.abs(door.rotation.y-rest)<.2)throw Error('missing exit motion');
     leave.dispose();leave.dispose();
     if(!leave.done||leave.model.parent||Math.abs(door.rotation.y-rest)>.0001)throw Error('exit cancellation cleanup');
     const drop=mesh.localToWorld(entry.clone().add(new T.Vector3(Math.sign(entry.x)*2,0,0)));
     // Real donor mesh transforms, isolated collision fixture: accept a clear
     // door approach, reject a blocked drop and reject a new mid-sequence NPC.
     const safe=mesh.localToWorld(new T.Vector3(Math.sign(entry.x)*(FleetSpecs.avante.width/2+1.6),0,entry.z+.2));
     const fixture={student:src,solids:[],bounds:1e6,ground:()=>0};
     const plan=PRPG.trafficTakeoverPlan(fixture,c,safe,[c]);
     if(!plan)throw Error('clear takeover plan rejected');
     fixture.solids=[{circle:true,x:plan.drop.x,z:plan.drop.z,radius:.4}];
     if(PRPG.trafficTakeoverPlan(fixture,c,safe,[c]))throw Error('blocked NPC drop accepted');
     fixture.solids=[];
     fixture.campusPedestrianObstacles=()=>[{circle:true,x:plan.contact.x,z:plan.contact.z,radius:.4}];
     if(PRPG.trafficTakeoverClear(fixture,c,safe,plan,[c]))throw Error('new doorway obstruction accepted');
     takeover=PRPG.createStagedTrafficTakeover(w,c,drop);
     if(!takeover||takeover.victim.model===takeover.entrant.model)throw Error('missing independent takeover actors');
     const origin=mesh.getWorldPosition(new T.Vector3());
     const beside=mesh.localToWorld(new T.Vector3(Math.sign(entry.x)*(FleetSpecs.avante.width/2+.75),0,entry.z+.2));
     const back=mesh.localToWorld(new T.Vector3(Math.sign(entry.x)*(FleetSpecs.avante.width/2+1.12),0,entry.z+.55));
     for(const [actual,expected] of [[takeover.car,origin],[takeover.beside,beside],[takeover.back,back]]){
      if(Math.hypot(actual.x-expected.x,actual.z-expected.z)>.0001)throw Error('takeover uses local rather than world coordinates');
     }
     const npcStart=takeover.victim.model.position.clone(),playerStart=takeover.entrant.model.position.clone();
     takeover.step(.78);
     const npcTravel=takeover.victim.model.position.distanceTo(npcStart),playerTravel=takeover.entrant.model.position.distanceTo(playerStart);
     if(npcTravel<.1||playerTravel<.1||!takeover.victim.model.visible||Math.abs(door.rotation.y-rest)<.2)throw Error('missing donor takeover motion');
     const takeoverFrame=w.renderer.info.render.frame;w.renderer.render(w.scene,w.camera);
     if(w.renderer.info.render.frame<=takeoverFrame)throw Error('no takeover render');
     takeover.step(1);
     if(!takeover.done||!takeover.seatReady||takeover.victim.model.parent||takeover.entrant.model.parent||Math.abs(door.rotation.y-rest)>.0001)throw Error('takeover cleanup');
     takeover=PRPG.createStagedTrafficTakeover(w,c,drop);
     if(!takeover)throw Error('missing repeat takeover');
     takeover.step(.4);takeover.dispose();takeover.dispose();
     if(!takeover.done||takeover.victim.model.parent||takeover.entrant.model.parent||Math.abs(door.rotation.y-rest)>.0001)throw Error('takeover cancel cleanup');
     if(!live.quaternion.equals(before)||w.activeVehicle!==active||src.parent!==w.avatar)throw Error('changed live authority');
     return {travel,opening,npcTravel,playerTravel,clean:true};
    }finally{enter?.dispose();leave?.dispose();takeover?.dispose();carrier.removeFromParent();}
   }""")
   assert seq['clean'] and seq['travel']>.1 and seq['opening']>.2,seq
   print('Staged donor vehicle doorway and skeletal motion',body,seq)

   # Sample the actual donor mixer and skinned GLBs through the production
   # bridge. Deterministic frame stepping isolates the rig from slow CI terrain.
   # This is not a native-input or pixel-level clothing seam assertion.
   gait=page.evaluate("""()=>{
    const P=PRPG,w=P.world,a=P.avatarBridge.avatar,T=THREE,m=a.model;
    // The donor animation-only GLBs have no skin table. GLTFLoader
    // sanitizes UpperLeg.L to UpperLegL and loads these joint transforms
    // as Object3D, not Bone. The donor binds each garment to these same
    // transforms. Verify actual skin membership rather than the type flag.
    const names=['UpperLegL','LowerLegL','UpperLegR','LowerLegR'];
    const bones=names.map(n=>m.getObjectByName(n));
    if(bones.some(b=>!b?.isObject3D))throw Error('missing donor leg transform: '+names.filter((n,i)=>!bones[i]?.isObject3D).join(','));
    if(bones[1].parent!==bones[0]||bones[3].parent!==bones[2])throw Error('broken leg hierarchy');
    const meshes=[];m.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});
    if(meshes.length<4)throw Error('missing avatar skin pieces');
    const bound=new Set();
    for(const mesh of meshes)for(const b of mesh.skeleton.bones){
     if(!names.includes(b.name))continue;
     if(b!==bones[names.indexOf(b.name)])throw Error('detached garment leg skeleton: '+b.name);
     bound.add(b);
    }
    if(bones.some(b=>!bound.has(b)))throw Error('unbound donor leg transform: '+bones.filter(b=>!bound.has(b)).map(b=>b.name).join(','));
    const host=w.student.getObjectByName('etaverse-avatar'),root=w.avatar;
    const clips={},origin=new T.Vector3(),p=new T.Vector3();
    const sample=()=>{
     host.updateWorldMatrix(true,false);
     // SkinnedMesh.updateMatrixWorld also refreshes its bindMatrixInverse.
     host.updateMatrixWorld(true);
     host.getWorldPosition(origin);
     for(const b of bones){
      b.getWorldPosition(p);
      if(![p.x,p.y,p.z,...b.quaternion.toArray()].every(Number.isFinite)||p.distanceTo(origin)>3)
       throw Error('invalid leg joint transform: '+b.name);
     }
     for(const mesh of meshes){
      const pos=mesh.geometry.attributes.position;
      if(!pos?.count)throw Error('empty skin mesh');
      for(const i of [0,Math.floor(pos.count/2),pos.count-1]){
       p.fromBufferAttribute(pos,i);mesh.applyBoneTransform(i,p);mesh.localToWorld(p);
       if(![p.x,p.y,p.z].every(Number.isFinite)||p.distanceTo(origin)>3)
        throw Error('invalid sampled skin vertex: '+mesh.name);
      }
     }
     return [bones[0].getWorldPosition(new T.Vector3()).distanceTo(bones[1].getWorldPosition(new T.Vector3())),
      bones[2].getWorldPosition(new T.Vector3()).distanceTo(bones[3].getWorldPosition(new T.Vector3()))];
    };
    try{
     for(const [name,speed,run] of [['Walk',8,false],['Run',14,true]]){
      P.setWalkStick(0,-.5,run);
      for(let i=0;i<5;i++)w.tickCampusAvatar(.05,speed);
      if(a.clip!==name)throw Error('expected '+name+', got '+a.clip);
      const initial=bones.map(b=>b.quaternion.clone()),max=[0,0,0,0];
      const lengths=sample(),min=lengths.slice(),hi=lengths.slice();
      for(let i=0;i<32;i++){
       w.tickCampusAvatar(.05,speed);
       const links=sample();
       bones.forEach((b,j)=>max[j]=Math.max(max[j],initial[j].angleTo(b.quaternion)));
       links.forEach((v,j)=>{min[j]=Math.min(min[j],v);hi[j]=Math.max(hi[j],v)});
      }
      if(max.some(v=>v<.02||!Number.isFinite(v)))throw Error('frozen leg joint in '+name);
      if(min.some((v,j)=>v<.03||hi[j]>1||hi[j]>v*1.25))throw Error('unstable thigh link in '+name);
      clips[name]={maxJointRadians:max,minLinkMetres:min,maxLinkMetres:hi};
     }
    }finally{
     P.keys.clear();
     for(let i=0;i<5;i++)w.tickCampusAvatar(.05,0);
    }
    if(a.clip!=='Idle'||w.avatar!==root||w.student.parent!==root||w.student.userData.figure.visible)
     throw Error('idle/root restoration failed');
    return {body:a.profile.body,clips,skins:meshes.length};
   }""")
   assert gait['body']==body and set(gait['clips'])=={'Walk','Run'},gait
   print('Donor skeletal joint/skin sample',json.dumps(gait))
  lab=page.evaluate("""async()=>{const a=PRPG.avatarBridge.avatar;const ok=await a.apply({body:'m',preset:'lab'});return {ok,top:a.profile.top,preset:a.profile.preset}}""")
  assert lab=={'ok':True,'top':'m-worker-top','preset':'lab'},lab
  assert page.evaluate("PRPG.avatarBridge.avatar.apply({body:'f',preset:'office-f'})")
  page.reload(wait_until='load')
  page.wait_for_function("PRPG.avatarBridge?.avatar?.status==='ready'",timeout=60000)
  assert page.evaluate("PRPG.avatarBridge.avatar.profile.body==='f' && PRPG.avatarBridge.avatar.profile.top==='f-suit-top' && !PRPG.world.student.userData.figure.visible")
  # title=1 deliberately shows the real start overlay on every reload.
  # Unlike the deterministic rig samples above, native input must enter
  # gameplay through the actual start button before touching the joystick.
  assert page.evaluate("!!document.getElementById('gm-title') && PRPG.world.uiPaused")
  page.locator('#gm-title [data-a="play"]').tap()
  page.wait_for_function("!document.getElementById('gm-title')&&!PRPG.world.uiPaused",timeout=30000)
  # End-to-end native joystick -> collision-resolved travel -> donor mixer.
  # Keep real map collision, production rAF and the saved female rig intact.
  origin=page.evaluate("""()=>{
   const P=PRPG,w=P.world,p=w.avatar.position,ox=p.x,oz=p.z;
   const [dx,dz]=P.cameraMove(0,-1,w.view.yaw||0);
   const obstacles=w.solids.concat(P.vehicleObstacles(w.vehicles.concat(w.trafficVehicles)));
   for(const radius of [0,2,4,6,8,12])for(let i=0;i<8;i++){
    const x=ox+radius*Math.cos(i*Math.PI/4),z=oz+radius*Math.sin(i*Math.PI/4);
    let clear=true;
    for(let d=0;d<=8;d+=.5)if(!P.canStand(x+dx*d,z+dz*d,.65,obstacles,w.bounds)){clear=false;break;}
    if(!clear)continue;
    const ground=w.walkingGround||w.ground;
    p.set(x,ground(x,z)+1.1,z);
    window.__skeletalNativeAudit={root:w.avatar,student:w.student,model:P.avatarBridge.avatar.model};
    return {x,z,frame:w.renderer.info.render.frame};
   }
   return null;
  }""")
  assert origin,'No clear native locomotion fixture near the real spawn'
  box=page.locator('#touch').bounding_box()
  assert box,'Missing production joystick'
  x=box['x']+box['width']/2;y=box['y']+box['height']/2
  session=page.context.new_cdp_session(page)
  native=[]
  try:
   session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
   for name,offset,run in [('Walk',-28,False),('Run',-52,True)]:
    before=page.evaluate("""()=>{const w=PRPG.world;return {x:w.avatar.position.x,z:w.avatar.position.z,frame:w.renderer.info.render.frame}}""")
    session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y+offset,'id':1}]})
    try:
     page.wait_for_function("""arg=>{
      const P=PRPG,w=P.world,a=P.avatarBridge.avatar;
      return P.hasFootControlInput()&&P.isFootRunning()===arg.run&&a.clip===arg.name&&
       w.renderer.info.render.frame>arg.before.frame&&
       Math.hypot(w.avatar.position.x-arg.before.x,w.avatar.position.z-arg.before.z)>.25;
     }""",arg={'name':name,'run':run,'before':before},timeout=30000)
    except Exception:
     diagnostic=page.evaluate("""()=>{
      const P=PRPG,w=P.world,a=P.avatarBridge.avatar,p=w.avatar.position;
      return {paused:!!w.uiPaused,title:!!document.getElementById('gm-title'),
       input:P.hasFootControlInput(),run:P.isFootRunning(),stick:P.touchStick,
       clip:a.clip,x:p.x,z:p.z,frame:w.renderer.info.render.frame};
     }""")
     print('Native skeletal gait timeout',json.dumps({'expected':name,'before':before,'actual':diagnostic}),flush=True)
     raise
    native.append(page.evaluate("""()=>{const P=PRPG,w=P.world,a=P.avatarBridge.avatar;return {clip:a.clip,x:w.avatar.position.x,z:w.avatar.position.z,frame:w.renderer.info.render.frame,classic:w.student.userData.figure.visible}}"""))
  finally:
   try:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   finally:session.detach()
  page.wait_for_function("""()=>!PRPG.hasFootControlInput()&&!PRPG.isFootRunning()&&PRPG.avatarBridge.avatar.clip==='Idle'""",timeout=30000)
  assert not any(n['classic'] for n in native),native
  # Keep actual browser pixels for subsequent visual inspection, not a claim of seam quality.
  (ROOT/'smoke-output').mkdir(exist_ok=True)
  page.screenshot(path=str(ROOT/'smoke-output'/'skeletal-default-mobile.png'),timeout=30000)
  # Place only the test player beside a real parked vehicle; never move the car
  # or disable collision. Exercise the actual mobile action button twice.
  selected=page.evaluate("""()=>{
   const P=PRPG,w=P.world,all=w.vehicles.concat(w.trafficVehicles);
   for(const c of w.vehicles){
    if(c.visual.mesh.children.filter(o=>o.userData.wheelRadius>0).length!==4)continue;
    const exit=P.vehicleLanding(w,c,all,FleetModels.entry(c.visual.mesh,0));
    if(!exit||!P.vehicleEntryApproach(w,c,exit,all))continue;
    w.avatar.position.set(exit.x,w.ground(exit.x,exit.z)+1.1,exit.z);
    return c.id;
   }
   return null;
  }""")
  assert selected,'No safe driver-door vehicle for skeletal boarding'
  # Capture the actual production sequence returned by the donor adapter;
  # a successful instant fallback is not a pass for this regression.
  page.evaluate("""()=>{
   const original=PRPG.createStagedVehicleEntry;
   window.__liveDoorAudit={original,seq:null,car:null};
   PRPG.createStagedVehicleEntry=(...args)=>{
    const seq=original(...args);
    if(seq){window.__liveDoorAudit.seq=seq;window.__liveDoorAudit.car=args[1];}
    return seq;
   };
  }""")
  try:
   page.locator('#action').tap()
   page.wait_for_function("id=>PRPG.world.activeVehicle?.id===id&&!PRPG.world.avatar.visible",arg=selected,timeout=30000)
   page.wait_for_function("""()=>window.__liveDoorAudit.seq?.done&&
    !window.__liveDoorAudit.seq.model.parent&&
    !PRPG.world.scene.getObjectByName('staged-vehicle-entry-actor')""",timeout=30000)
   assert page.evaluate("""()=>{
    const w=PRPG.world,q=window.__liveDoorAudit;
    return w.activeVehicle===q.car&&!w.avatar.visible&&
     w.avatar.position.distanceTo(q.car.g.position)<.01;
   }"""),'Live boarding lost seat or actor cleanup'
   print('Native mobile driver-door boarding animation and cleanup',selected)
  finally:
   page.evaluate("""()=>{PRPG.createStagedVehicleEntry=window.__liveDoorAudit.original;delete window.__liveDoorAudit;}""")
  # Deterministic blocked-door fixture in the real WebGL world. Keep the
  # production NPC provider and all map/vehicle collision; append a temporary
  # ring of synthetic pedestrian envelopes, not actual moving student actors.
  blocked=page.evaluate("""()=>{
   const w=PRPG.world,c=w.activeVehicle,p=c.g.position;
   const original=w.campusPedestrianObstacles;
   if(typeof original!=='function')throw Error('missing outdoor NPC provider');
   const ring=Array.from({length:16},(_,i)=>({circle:true,x:p.x+1.5*Math.cos(i*Math.PI/8),z:p.z+1.5*Math.sin(i*Math.PI/8),radius:.4}));
   window.__blockedExitAudit={original,car:c,root:w.avatar,model:PRPG.avatarBridge.avatar.model,reads:0};
   w.campusPedestrianObstacles=()=>{
    window.__blockedExitAudit.reads++;
    return original().concat(ring);
   };
   document.getElementById('message').textContent='';
   return {frame:w.renderer.info.render.frame};
  }""")
  try:
   page.locator('#action').tap()
   page.wait_for_function("""()=>document.getElementById('message').textContent.includes('하차 공간이 없습니다')""",timeout=30000)
   page.wait_for_function("frame=>PRPG.world.renderer.info.render.frame>frame",arg=blocked['frame'],timeout=30000)
   assert page.evaluate("""()=>{
    const w=PRPG.world,q=window.__blockedExitAudit;
    return w.activeVehicle===q.car&&!w.avatar.visible&&w.avatar===q.root&&
     PRPG.avatarBridge.avatar.model===q.model&&q.reads>0;
   }"""),'Blocked exit must leave the same player seated'
  finally:
   page.evaluate("""()=>{
    const q=window.__blockedExitAudit;
    if(q){PRPG.world.campusPedestrianObstacles=q.original;delete window.__blockedExitAudit;}
   }""")
  # The reverse donor sequence must retain the seat if a new obstruction
  # appears after a valid initial landing. Append only synthetic envelopes;
  # keep the actual renderer, collision and native action event.
  page.evaluate("""()=>{
   const w=PRPG.world,c=w.activeVehicle,original=PRPG.createStagedVehicleEntry,people=w.campusPedestrianObstacles;
   const audit=window.__liveExitAudit={original,people,car:c,seq:null,block:true,starts:0};
   PRPG.createStagedVehicleEntry=(...args)=>{
    const seq=original(...args);
    if(seq&&args[3]===true){audit.seq=seq;audit.starts++;audit.origin=c.g.position.clone();}
    return seq;
   };
   w.campusPedestrianObstacles=()=>{
    const p=audit.seq?.model?.position;
    return people().concat(audit.block&&p?[{circle:true,x:audit.origin.x,z:audit.origin.z,radius:4}]:[]);
   };
   document.getElementById('message').textContent='';
  }""")
  try:
   page.locator('#action').tap()
   page.wait_for_function("""()=>window.__liveExitAudit.seq?.done&&
    document.getElementById('message').textContent.includes('하차 공간이 막혔습니다')""",timeout=30000)
   assert page.evaluate("""()=>{
    const w=PRPG.world,q=window.__liveExitAudit;
    return q.starts===1&&w.activeVehicle===q.car&&!w.avatar.visible&&
     !q.seq.model.parent&&q.car.g.position.distanceTo(q.origin)<.01;
   }"""),'Obstructed animated exit lost seat or moved car'
   page.evaluate("""()=>{const q=window.__liveExitAudit;q.block=false;q.seq=null;}""")
   page.locator('#action').tap()
   page.wait_for_function("""()=>window.__liveExitAudit.seq?.done&&
    !PRPG.world.activeVehicle&&PRPG.world.avatar.visible&&PRPG.avatarBridge.avatar.clip==='Idle'""",timeout=30000)
   assert page.evaluate("""()=>{
    const q=window.__liveExitAudit;
    return q.starts===2&&q.seq.time>=.86&&!q.seq.model.parent&&
     q.car.g.position.distanceTo(q.origin)<.01;
   }"""),'Live mobile exit did not complete the donor animation'
   print('Native mobile reverse door animation, interrupted landing and successful retry',selected)
  finally:
   page.evaluate("""()=>{
    const q=window.__liveExitAudit;
    PRPG.createStagedVehicleEntry=q.original;PRPG.world.campusPedestrianObstacles=q.people;delete window.__liveExitAudit;
   }""")
  assert page.evaluate("""()=>{
   const P=PRPG,w=P.world,a=P.avatarBridge.avatar,q=window.__skeletalNativeAudit,p=w.avatar.position;
   return w.avatar===q.root&&w.student===q.student&&a.model===q.model&&
    !w.student.userData.figure.visible&&a.status==='ready'&&
    P.canStand(p.x,p.z,.65,w.solids.concat(P.vehicleObstacles(w.vehicles.concat(w.trafficVehicles))),w.bounds);
  }"""),'Skeletal rig or safe exit was lost across boarding'
  print('Native mobile skeletal locomotion and boarding',json.dumps({'gait':native,'vehicle':selected}))
  assert not errors,errors
  print('Live WebGL default skeletal avatar: donor GLBs, mobile viewport, body switch, both suit presets, eight worker meshes, lab preset and namespaced reload passed')
  page.close()
  # The donor classic escape hatch must not load or attach a skeletal rig.
  classic=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  classic.goto(url+'&avatar=classic',wait_until='load')
  classic.wait_for_function("PRPG.world?.student?.userData?.figure?.visible && PRPG.world.renderer.info.render.frame>0",timeout=60000)
  assert classic.evaluate("!PRPG.avatarBridge && !PRPG.world.student.getObjectByName('etaverse-avatar')")
  classic.close()
  # Existing explicit skeletal URLs still work; a failed manifest must leave
  # the classic figure and collision root attached, without corrupting saves.
  fallback=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  fallback.route(lambda u: '/models/avatar-assets/manifest.json' in u,lambda route: route.fulfill(status=503,body='intentional test outage'))
  fallback.goto(url+'&avatar=skeletal',wait_until='load')
  fallback.wait_for_function("PRPG.avatarBridge?.avatar?.status==='failed'",timeout=60000)
  assert fallback.evaluate("""()=>{const w=PRPG.world,a=PRPG.avatarBridge.avatar;return a.error.includes('503')&&w.student.parent===w.avatar&&w.student.userData.figure.visible&&!w.student.getObjectByName('etaverse-avatar')&&localStorage.getItem('postech.avatar.v1')===null;}""")
  fallback.locator('#gm-title [data-a="play"]').tap()
  fallback.wait_for_function("!PRPG.world.uiPaused && PRPG.world.avatar.visible",timeout=30000)
  fallback.close()
  print('Classic opt-out and manifest outage fallback passed')

 browser.close()
