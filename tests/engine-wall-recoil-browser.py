"""Chromium keyboard/touch wall restitution regression; mesh and ground are test doubles."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML='<meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas,button{touch-action:none}button{width:64px;height:54px}</style><div id="status"></div><div id="message"></div><canvas id="view"></canvas><button id="view-mode">V</button><button id="action">E</button><button data-key="KeyW">W</button><button data-key="KeyS">S</button><button data-key="KeyA">A</button><button data-key="KeyD">D</button><dialog id="modal"></dialog>'
STUB='''window.PRPG={interact(){}};class Pos{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z})}copy(p){this.set(p.x,p.y,p.z)}}class Group{constructor(){this.position=new Pos();this.rotation={y:0};this.userData={}}add(){}}window.THREE={Group};window.FleetSpecs={avante:{name:'car',length:4.71,width:1.825,kind:'car'}};window.FleetModels={create:()=>new Group(),occupant(){}};window.VehPose={CAR:{},pose(g,x,z,yaw){g.position.set(x,.2,z);g.rotation.y=yaw},mul(){return 1}};'''
SETUP='''PRPG.fleetOrder=['avante'];window.w={scene:{add(){}},avatar:{position:new Pos(0,1.1,0),visible:true},camera:{position:new Pos(),lookAt(){}},renderer:{domElement:document.getElementById('view')},roadPoints:[[0,10]],solids:[],bounds:104,ground:()=>0};window.view=PRPG.initView(w);window.drive=PRPG.initVehicles(w);w.avatar.position.set(0,1.1,6);PRPG.interact();window.c=w.activeVehicle;window.tick=()=>{drive(.02);view(.02,true);if(!PRPG.canStand(c.g.position.x,c.g.position.z,c.radius,w.solids,w.bounds))throw Error('penetration');return {s:c.speed,z:c.g.position.z,x:c.g.position.x,yaw:w.view.yaw,h:c.heading}};'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    for mobile in (False,True):
        for reverse in (False,True):
            page=browser.new_page(viewport={'width':390,'height':844},is_mobile=mobile,has_touch=mobile)
            page.set_content(HTML);page.add_script_tag(content=STUB)
            for name in ['collision.js','camera.js','player.js','fleet-adapter.js','vehicles.js']:page.add_script_tag(path=ROOT/name)
            page.add_script_tag(content=SETUP)
            page.evaluate('reverse=>{w.solids=[{x0:-50,x1:50,z0:reverse?16:-5,z1:reverse?18:4}]}',reverse)
            assert page.evaluate('PRPG.vehicleBlockedSpeed(1,0,-1,0,0)===0 && PRPG.vehicleBlockedSpeed(10,1,-10,0,-10)===0 && Math.abs(PRPG.vehicleBlockedSpeed(10,0,-1,0,0)+2.3)<1e-9')
            key='KeyS' if reverse else 'KeyW';arrow='ArrowDown' if reverse else 'ArrowUp';sign=-1 if reverse else 1
            session=page.context.new_cdp_session(page)
            if mobile:
                b=page.locator(f'[data-key="{key}"]').bounding_box();session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':b['x']+b['width']/2,'y':b['y']+b['height']/2,'id':1}]})
            else:page.keyboard.down(arrow)
            previous=page.evaluate('tick()')
            for _ in range(180):
                after=page.evaluate('tick()')
                if after['s']*sign<0:break
                previous=after
            else:raise AssertionError('no recoil')
            incoming=max(-7,min(24,previous['s']+sign*.24))*__import__('math').exp(-.25*.02)
            assert abs(after['s']+incoming*.23)<1e-8,(previous,after)
            if mobile:session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else:page.keyboard.up(arrow)
            assert page.evaluate('PRPG.keys.size')==0
            away=page.evaluate('tick()');assert sign*(away['z']-after['z'])>0
            page.evaluate('document.getElementById("modal").showModal()');assert page.evaluate('tick().s')==0
            print('touch' if mobile else 'keyboard','reverse' if reverse else 'forward',round(incoming,3),round(after['s'],3))
            page.close()
    browser.close()
