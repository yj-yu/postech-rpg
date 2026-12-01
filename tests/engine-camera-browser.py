"""Actual Chromium mouse/touch camera regression; vehicle/terrain/rendering are test doubles."""
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
HTML = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{width:340px;height:400px;touch-action:none}</style><canvas id="view"></canvas><button id="view-mode">V</button>'
SETUP = '''window.PRPG={};window.w={avatar:{position:{x:0,y:1.1,z:0}},activeVehicle:{heading:0,speed:0},options:{follow:true},ground:()=>0,renderer:{domElement:document.querySelector('canvas')},camera:{position:{set(x,y,z){this.xyz=[x,y,z]}},lookAt(x,y,z){this.target=[x,y,z]}}};'''
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
    for mobile in (False, True):
        page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=mobile, has_touch=mobile)
        page.set_content(HTML)
        page.add_script_tag(content=SETUP)
        page.add_script_tag(path=ROOT/'camera.js')
        page.evaluate('''window.step=PRPG.initView(w);window.tick=(n=1,driving=true)=>{for(let i=0;i<n;i++)step(.02,driving)};window.read=()=>({pos:w.camera.position.xyz,target:w.camera.target,yaw:w.view.yaw,dist:w.view.dist,mode:w.view.mode});tick()''')
        initial = page.evaluate('read()')
        assert abs(initial['target'][2]+4)<1e-9
        page.evaluate('w.avatar.position.z=-10;tick()')
        lag = page.evaluate('read()')
        assert abs(lag['pos'][2]-(initial['pos'][2]-1.2))<1e-9
        assert abs(lag['target'][2]+5.2)<1e-9
        page.evaluate('tick(120)')
        assert abs(page.evaluate('read().target[2]')+14)<1e-5
        # Follow symmetry, including shortest-arc wrap.
        for sign in (-1,1):
            page.evaluate('(s)=>{w.view.yaw=0;w.activeVehicle.heading=s*.6;tick(50)}',sign)
            r = page.evaluate('read()')
            assert sign*r['yaw']<-.55 and sign*r['pos'][0]<0 and sign*r['target'][0]>0
        page.evaluate('w.view.yaw=Math.PI-.02;w.activeVehicle.heading=Math.PI-.02;tick()')
        assert abs(page.evaluate('read().yaw')-(math.pi-.02))<.01
        # Actual pointer input: manual orbit holds while driving; pinch works on mobile.
        if mobile:
            session=page.context.new_cdp_session(page)
            send=lambda kind,pts:session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})
            send('touchStart',[{'x':100,'y':120,'id':1}]);send('touchMove',[{'x':160,'y':120,'id':1}]);send('touchEnd',[])
        else:
            page.mouse.move(100,120);page.mouse.down();page.mouse.move(160,120);page.mouse.up()
        manual=page.evaluate('read().yaw');assert abs(manual-(math.pi-.02))>.2
        page.evaluate('tick(20)');assert abs(page.evaluate('read().yaw')-manual)<1e-9
        assert abs(page.evaluate('read().target[2]')+10)<1e-9
        if mobile:
            before=page.evaluate('read().dist');send('touchStart',[{'x':100,'y':120,'id':1},{'x':180,'y':120,'id':2}]);send('touchMove',[{'x':60,'y':120,'id':1},{'x':220,'y':120,'id':2}]);send('touchEnd',[])
            assert page.evaluate('read().dist')<before*.8
        else:
            before=page.evaluate('read().dist');page.mouse.wheel(0,-120);page.wait_for_timeout(80);assert page.evaluate('read().dist')<before
        page.evaluate('tick(120)');assert abs(page.evaluate('read().target[2]')+10)>.5
        # Switching vehicle, disabling chase, preset changes, on-foot and terrain clearance.
        page.evaluate('w.avatar.position.x=60;w.activeVehicle={heading:0,speed:0};w.view.yaw=0;tick()')
        assert abs(page.evaluate('read().pos[0]')-60)<1e-9
        page.evaluate('w.ground=()=>50;tick()');assert page.evaluate('read().pos[1]')>=51.2
        page.evaluate('w.options.follow=false;tick()');assert abs(page.evaluate('read().target[0]')-60)<1e-9
        if mobile: page.locator('#view-mode').tap()
        else: page.keyboard.press('v')
        page.evaluate('tick()');assert page.evaluate('read().mode')==1
        page.evaluate('w.options.follow=true;w.ground=()=>0;tick(1,false)');assert abs(page.evaluate('read().target[2]')+10)<1e-9
        print('Chromium', 'touch/orbit/pinch' if mobile else 'mouse/orbit/wheel/keyboard', 'chase symmetry, lag, wrap, reset, ground: passed')
        page.close()
    browser.close()
