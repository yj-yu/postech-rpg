"""Chromium regression for the umbrella adapter with real same-origin storage.
Run: CHROMIUM_PATH=/usr/bin/chromium python tests/umbrella-practice-browser.py
Campus, animation clock and visibility are controlled fixtures, not full WebGL.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
MOCK = os.getenv('UMBRELLA_MOCK_STORAGE') == '1'
URL = 'http://127.0.0.1:8765/'
KEY = 'postech.umbrella.best.v1'
OLD = 'postech.group.photo.best.v1'
HTML = '''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>dialog{box-sizing:border-box;max-width:calc(100% - 16px);max-height:90vh;overflow:auto}button{touch-action:manipulation}</style>
<aside></aside><p id="message"></p>
<script>
window.PRPG={keys:new Set()};window.w={avatar:{visible:true},activeVehicle:null};
let now=0,serial=0,hidden=false;const pending=new Map();
window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
window.cancelAnimationFrame=id=>pending.delete(id);
window.pendingFrames=()=>pending.size;
window.advance=(count)=>{for(let i=0;i<count;i++){now+=250;const batch=[...pending.values()];pending.clear();for(const f of batch)f(now)}};
Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
window.hideFixture=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
</script><script src="/activities.js"></script><script>
const factory=PRPG.createUmbrellaGame;let seed=42;
PRPG.createUmbrellaGame=()=>factory(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
PRPG.initUmbrellaPractice(w);
</script>'''


def run(browser, mobile):
    context = browser.new_context(viewport={'width':390,'height':844} if mobile else {'width':1000,'height':800},
                                  is_mobile=mobile, has_touch=mobile)
    errors = []

    def route_request(route):
        if route.request.url == URL:
            route.fulfill(content_type='text/html; charset=utf-8', body=HTML)
        elif route.request.url == URL + 'activities.js':
            route.fulfill(content_type='text/javascript; charset=utf-8', path=ROOT / 'activities.js')
        else:
            route.abort()

    context.route('**/*', route_request)

    def load(page, saved=None):
        if not MOCK:
            page.goto(URL)
            return
        markup, setup = HTML.split('<script src="/activities.js"></script><script>')
        page.set_content(markup)
        page.evaluate("saved=>{const data=new Map(Object.entries(saved||{}));Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))}})}", saved)
        page.add_script_tag(path=ROOT / 'activities.js')
        page.add_script_tag(content=setup.removesuffix('</script>'))

    def tab():
        page = context.new_page()
        page.set_default_timeout(4000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        load(page)
        return page

    def press(locator):
        locator.tap() if mobile else locator.click()

    try:
        a, b = tab(), tab()
        b.evaluate('([k,old])=>{localStorage.setItem(k,"220");localStorage.setItem(old,"100")}', [KEY, OLD])
        if MOCK:
            a.evaluate('([k,old])=>{localStorage.setItem(k,"220");localStorage.setItem(old,"100")}', [KEY, OLD])
        opener = a.locator('#umbrella-open')
        dialog = a.locator('#umbrella-practice')
        root = dialog.locator('section')
        a.evaluate('w.activeVehicle={}')
        press(opener)
        expect(dialog).not_to_be_visible()
        expect(a.locator('#message')).to_contain_text('차량에서 내려')
        a.evaluate('w.activeVehicle=null;PRPG.keys.add("KeyW")')
        press(opener)
        expect(root).to_contain_text('최고 220점')
        assert a.evaluate('PRPG.keys.size') == 0
        press(root.get_by_role('button', name='연습 시작'))
        for i in range(4):
            expect(root.get_by_role('heading')).to_have_text(f'라운드 {i+1}/4')
            sample = root.get_by_text('기억할 우산:', exact=False).inner_text().split(': ',1)[1]
            group = root.get_by_role('group', name='우산 선택')
            for _ in range(16):
                if group.count():
                    break
                a.evaluate('advance(1)')
            expect(group).to_be_visible()
            buttons = group.get_by_role('button')
            expect(buttons).to_have_count(8+i*3)
            assert all(float(v)>=44 for v in buttons.evaluate_all('bs=>bs.map(b=>b.getBoundingClientRect().height)'))
            correct = group.get_by_role('button', name=sample, exact=True)
            expect(correct).to_have_count(1)
            if i == 0:
                a.evaluate('hideFixture(true);advance(80)')
                expect(root).to_contain_text('찾기 10초')
                press(correct)
                expect(group).to_be_visible()  # hidden clicks cannot score
                a.evaluate('hideFixture(false);advance(1)')
                expect(root).to_contain_text('찾기 10초')
                wrong = next(btn for btn in buttons.all() if btn.inner_text()!=sample)
                press(wrong)
                expect(root).to_contain_text('찾기 8초')
            if mobile:
                press(correct)
            else:
                correct.focus()
                a.keyboard.press('Enter')
            expect(root.get_by_role('status')).to_contain_text('내 우산이다!')
            if i == 3 and mobile:
                b.evaluate('k=>localStorage.setItem(k,"395")', KEY)
                if MOCK:
                    a.evaluate('k=>localStorage.setItem(k,"395")', KEY)
            a.evaluate('advance(4)')
        best = 395 if mobile else 388
        expect(root).to_contain_text(f'388점 / 최고 {best}점')
        expect(root).to_contain_text('우산 명탐정 도장')
        assert (a if MOCK else b).evaluate('k=>localStorage.getItem(k)', KEY) == str(best)
        assert a.evaluate('pendingFrames()') == 0
        press(root.get_by_role('button', name='다시 도전'))
        assert a.evaluate('pendingFrames()') == 1
        if mobile:
            press(dialog.get_by_role('button', name='캠퍼스로 돌아가기'))
        else:
            a.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        expect(opener).to_be_focused()
        a.wait_for_function('pendingFrames()===0', polling=50)
        if MOCK:
            saved = {k: a.evaluate('k=>localStorage.getItem(k)', k) for k in (KEY, OLD)}
            a.close()
            a = context.new_page()
            a.on('pageerror', lambda error: errors.append(str(error)))
            load(a, saved)
            opener = a.locator('#umbrella-open')
            root = a.locator('#umbrella-practice section')
        else:
            a.reload()
        press(opener)
        expect(root).to_contain_text(f'최고 {best}점')
        assert a.evaluate('k=>localStorage.getItem(k)', OLD) == '100'
        assert not errors, errors
        print(f'{"mobile touch" if mobile else "desktop keyboard"}: 388 points, best {best}, visibility fixture, replay/close and {"mock storage snapshot" if MOCK else "real localStorage reload"} passed')
    finally:
        context.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        try:
            for mobile in (False, True):
                run(browser, mobile)
        finally:
            browser.close()
