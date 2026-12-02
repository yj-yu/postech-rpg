"""Real Chromium input/dialog and mocked-storage regression for the GPU adapter.
Run: CHROMIUM_PATH=/usr/bin/chromium python tests/gpu-queue-browser.py
The campus is a fixture; the animation clock, random source and storage are controlled.
"""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = 'postech.research.gpu.queue.best.v1'
HTML = '''<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>dialog{box-sizing:border-box;max-width:calc(100% - 16px);max-height:90vh;overflow:auto}button{touch-action:manipulation}</style>
<aside></aside><p id="message"></p>'''
CLOCK = '''window.PRPG={keys:new Set()};window.w={avatar:{visible:true},activeVehicle:null};
let now=0,serial=0;const pending=new Map();
window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
window.cancelAnimationFrame=id=>pending.delete(id);
window.pendingFrames=()=>pending.size;
window.advance=(count,ms=50)=>{for(let i=0;i<count;i++){now+=ms;const batch=[...pending.values()];pending.clear();for(const f of batch)f(now)}};'''
SETUP = '''const factory=PRPG.createGpuGame;PRPG.createGpuGame=()=>factory(()=>.1);PRPG.initGpuGame(w);'''


def install(page, saved):
    page.set_content(HTML)
    page.evaluate("saved=>{const data=new Map(Object.entries(saved));Object.defineProperty(window, 'localStorage', {configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))}})}", saved)
    page.add_script_tag(content=CLOCK)
    page.add_script_tag(path=ROOT / 'research-games.js')
    page.add_script_tag(content=SETUP)


def run(browser, mobile):
    page = browser.new_page(viewport={'width': 390, 'height': 844} if mobile else {'width': 1000, 'height': 800},
                            is_mobile=mobile, has_touch=mobile)
    errors = []
    page.set_default_timeout(3000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    saved = {'postech.research.v1': '{"gpu":3}', 'postech.research.page8.best.v1': '220', KEY: '45'}
    install(page, saved)
    opener = page.locator('#gpu-queue-open')
    dialog = page.locator('#gpu-queue-practice')
    root = dialog.locator('section')

    def press(locator):
        locator.tap() if mobile else locator.click()

    page.evaluate('w.activeVehicle={}')
    press(opener)
    expect(dialog).not_to_be_visible()
    expect(page.locator('#message')).to_contain_text('차량에서 내려')
    page.evaluate('w.activeVehicle=null;PRPG.keys.add("KeyW")')
    press(opener)
    expect(dialog).to_be_visible()
    expect(root).to_contain_text('최고 45점')
    assert page.evaluate('PRPG.keys.size') == 0
    press(root.get_by_role('button', name='배정 시작'))
    gpu = root.get_by_role('button', name=re.compile(r'^GPU [1-4] ·'))
    expect(gpu).to_have_count(4)
    assert all(b.bounding_box()['height'] >= 44 for b in gpu.all())
    if mobile:
        press(gpu.nth(0))
        expect(gpu.nth(0)).to_contain_text('1개')
    else:
        page.keyboard.down('1')
        page.keyboard.down('1')  # repeated native keydown must not enqueue twice
        page.keyboard.up('1')
        expect(gpu.nth(0)).to_contain_text('1개')
    for i in range(4):
        for _ in range(7 if i == 0 else 8):
            press(gpu.nth(i))
        expect(gpu.nth(i)).to_contain_text('8개')
    page.evaluate('advance(810)')
    expect(root.get_by_role('heading')).to_have_text('배정 결과 64점')
    assert page.evaluate('(k)=>localStorage.getItem(k)', KEY) == '64'
    assert page.evaluate('pendingFrames()') == 0
    press(root.get_by_role('button', name='다시 도전'))
    assert page.evaluate('pendingFrames()') == 1
    if mobile:
        press(dialog.get_by_role('button', name='캠퍼스로 돌아가기'))
    else:
        page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    expect(opener).to_be_focused()
    page.wait_for_function('pendingFrames()===0', polling=50)
    page.evaluate('advance(900)')
    assert page.evaluate('(k)=>localStorage.getItem(k)', KEY) == '64'
    snapshot = {k: page.evaluate('(k)=>localStorage.getItem(k)', k) for k in saved}
    assert snapshot == {**saved, KEY: '64'}
    restored = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=mobile, has_touch=mobile)
    restored.on('pageerror', lambda error: errors.append(str(error)))
    install(restored, snapshot)
    press(restored.locator('#gpu-queue-open'))
    expect(restored.locator('#gpu-queue-practice section')).to_contain_text('최고 64점')
    restored.close()
    assert not errors, errors
    print(('mobile touch' if mobile else 'desktop keyboard') + ': GPU 64 points; replay, close, save restoration passed')
    page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        try:
            for mobile in (False, True):
                run(browser, mobile)
        finally:
            browser.close()
