"""Isolated Chromium input/steering regression; rendering and terrain are test doubles."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
html='''<meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{width:200px;height:180px;touch-action:none}button{width:60px;height:50px;touch-action:none}</style><div id="status"></div><div id="message"></div><canvas id="view"></canvas><button id="view-mode">V</button><button id="action">E</button><nav><button data-key="KeyW">W</button><button data-key="KeyA">A</button><button data-key="KeyS">S</button><button data-key="KeyD">D</button></nav><dialog id="modal"><button>close</button></dialog>'''
stub='''window.PRPG={interact(){}}; class Pos{constructor(x=0,y=0,z=0){this.set(x,y,z)} set(x,y,z){Object.assign(this,{x,y,z})} copy(p){this.set(p.x,p.y,p.z)}}class Group{constructor(){this.position=new Pos();this.rotation={y:0};this.userData={};}add(){}}window.THREE={Group};window.FleetSpecs={avante:{name:'car',length:4.71,width:1.825,kind:'car'}};window.FleetModels={create:()=>new Group(),occupant(){}};window.VehPose={CAR:{},pose(g,x,z,yaw){g.position.set(x,.2,z);g.rotation.y=yaw},mul(){return 1}};'''
setup='''PRPG.fleetOrder=['avante'];window.w={scene:{add(){}},avatar:{position:new Pos(0,1.1,0),visible:true},camera:{position:new Pos(),lookAt(){}},renderer:{domElement:document.getElementById('view')},roadPoints:[[0,10]],solids:[],bounds:104,ground:()=>0};window.updateView=PRPG.initView(w);window.vehicle=PRPG.initVehicles(w);w.avatar.position.set(0,1.1,6);window.tick=n=>{for(let i=0;i<n;i++){const driving=vehicle(.02);if(!driving)PRPG.move(w,.02);updateView(.02,driving)}};window.read=()=>({x:w.activeVehicle.g.position.x,z:w.activeVehicle.g.position.z,s:w.activeVehicle.speed,h:w.activeVehicle.heading,yaw:w.view.yaw,steer:w.activeVehicle.steer});'''
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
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
 browser.close()
