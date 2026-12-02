"""Chromium keyboard/touch taps between walking frames; terrain and model are fixtures."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = '''<meta name="viewport" content="width=device-width,initial-scale=1">
<style>button{width:72px;height:72px;touch-action:none}</style>
<button data-key="KeyW">W</button><button data-key="KeyD">D</button>
<dialog id="modal"><button>close</button></dialog>'''
SETUP = '''window.w=PRPG.world={avatar:{position:{x:0,y:1.1,z:0},visible:true},
 student:{rotation:{y:0}},solids:[],bounds:104,ground:()=>0,view:{yaw:0},vehicles:[]};
 window.tick=(dt=.05)=>PRPG.move(w,dt);
 window.pos=()=>({...w.avatar.position});
 window.reset=()=>{PRPG.keys.clear();Object.assign(w.avatar.position,{x:0,y:1.1,z:0});w.vehicles=[];w.activeVehicle=null;w.uiPaused=false;w.view.yaw=0;tick()};'''

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
    for mobile in (False, True):
        page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=mobile, has_touch=mobile)
        page.set_content(HTML)
        page.add_script_tag(content='window.PRPG={interact(){}}')
        for name in ['collision.js','camera.js','player.js']:
            page.add_script_tag(path=ROOT/name)
        page.add_script_tag(content=SETUP)
        session = page.context.new_cdp_session(page)
        def point(key, ident):
            b = page.locator(f'[data-key="{key}"]').bounding_box()
            return {'x':b['x']+b['width']/2,'y':b['y']+b['height']/2,'id':ident}
        up, right = point('KeyW',1), point('KeyD',2)
        def press():
            if mobile: session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[up]})
            else: page.keyboard.down('ArrowUp')
        def release():
            if mobile: session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else: page.keyboard.up('ArrowUp')
        # Press AND release with no tick in between; previously no motion at all.
        page.evaluate('reset()');press();page.wait_for_timeout(25);release()
        assert page.evaluate('PRPG.keys.size') == 0
        page.evaluate('tick()'); after = page.evaluate('pos()')
        assert -.31 < after['z'] < -.015, after
        page.evaluate('tick()'); assert page.evaluate('pos()') == after
        # Independent right/up ownership, normalized diagonal and release.
        page.evaluate('reset()');press()
        if mobile: session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[up,right]})
        else: page.keyboard.down('ArrowRight')
        page.evaluate('tick()');page.evaluate('tick()');diagonal=page.evaluate('pos()')
        assert diagonal['x'] > 0 and diagonal['z'] < 0, diagonal
        if not mobile: page.keyboard.up('ArrowRight')
        release();page.evaluate('tick()');assert page.evaluate('PRPG.keys.size') == 0
        # The actual swept-circle collision module blocks a parked car.
        page.evaluate('reset();w.vehicles=[{g:{position:{x:0,z:-3}},radius:1.5}]')
        press();page.evaluate('for(let i=0;i<24;i++)tick()');stopped=page.evaluate('pos()');release()
        assert -.851 <= stopped['z'] < -.5, stopped
        page.evaluate('reset();w.view.yaw=Math.PI/2');press();page.evaluate('tick();tick()');release()
        rotated=page.evaluate('pos()');assert rotated['x'] < -.05 and abs(rotated['z']) < 1e-6, rotated
        # Focus/lifecycle clears queued as well as currently pressed actions.
        page.evaluate('reset()');press();release();page.evaluate('modal.showModal();tick();modal.close();tick()')
        assert page.evaluate('pos().z') == 0
        page.evaluate('reset()');press();release();page.evaluate('dispatchEvent(new Event("blur"));tick()')
        assert page.evaluate('pos().z') == 0
        page.evaluate('reset()');press();release();page.wait_for_timeout(300);page.evaluate('tick()')
        assert page.evaluate('pos().z') == 0
        # Driver input must not queue walking after leaving the car.
        page.evaluate('reset();w.activeVehicle={};w.avatar.visible=false');press();release()
        page.evaluate('w.activeVehicle=null;w.avatar.visible=true;tick()');assert page.evaluate('pos().z') == 0
        print('mobile' if mobile else 'keyboard', 'tap', after, 'diagonal',diagonal,'parked stop',stopped)
        page.close()
    browser.close()
