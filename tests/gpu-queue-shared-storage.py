"""Chromium regression for the GPU best score across real same-origin tabs.
Run: CHROMIUM_PATH=/usr/bin/chromium python tests/gpu-queue-shared-storage.py
The campus and clock are controlled fixtures; localStorage is native Chromium.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8769/postech-rpg/'
KEY = 'postech.research.gpu.queue.best.v1'
OLD = {'postech.research.v1': '{"gpu":3}', 'postech.research.page8.best.v1': '220'}
HTML = '<meta charset="utf-8"><aside></aside><p id="message"></p>'
CLOCK = '''window.PRPG={keys:new Set()};window.w={avatar:{visible:true},activeVehicle:null};
let now=0,serial=0;const pending=new Map();
window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
window.cancelAnimationFrame=id=>pending.delete(id);
window.advance=count=>{for(let i=0;i<count;i++){now+=50;const batch=[...pending.values()];pending.clear();for(const f of batch)f(now)}};'''
SETUP = '''const factory=PRPG.createGpuGame;PRPG.createGpuGame=()=>factory(()=>.1);PRPG.initGpuGame(w);'''


def install(page):
    page.add_script_tag(content=CLOCK)
    page.add_script_tag(path=ROOT / 'research-games.js')
    page.add_script_tag(content=SETUP)


def run(browser):
    context = browser.new_context()
    try:
        context.route('http://127.0.0.1:8769/**', lambda route: route.fulfill(
            status=200, content_type='text/html; charset=utf-8', body=HTML))
        a = context.new_page()
        a.goto(URL)
        a.evaluate('saved=>Object.entries(saved).forEach(([k,v])=>localStorage.setItem(k,v))', {**OLD, KEY: '45'})
        install(a)
        b = context.new_page()
        b.goto(URL)
        install(b)
        a.bring_to_front()
        a.locator('#gpu-queue-open').click()
        root = a.locator('#gpu-queue-practice section')
        expect(root).to_contain_text('최고 45점')
        root.get_by_role('button', name='배정 시작').click()
        a.keyboard.press('1')
        # A's in-memory best is still 45. Simulate B completing a higher-scoring game.
        b.evaluate('(k)=>localStorage.setItem(k,"80")', KEY)
        assert a.evaluate('(k)=>localStorage.getItem(k)', KEY) == '80'
        a.bring_to_front()
        assert not a.evaluate('document.hidden')
        a.evaluate('advance(810)')
        expect(root.get_by_role('heading')).to_have_text('배정 결과 2점')
        expect(root).to_contain_text('최고 80점')
        assert b.evaluate('(k)=>localStorage.getItem(k)', KEY) == '80'
        root.get_by_role('button', name='연습 메뉴').click()
        expect(root).to_contain_text('최고 80점')
        # B was initialized before A's game. Opening the menu refreshes the best.
        a.evaluate('(k)=>localStorage.setItem(k,"95")', KEY)
        b.bring_to_front()
        b.locator('#gpu-queue-open').click()
        expect(b.locator('#gpu-queue-practice section')).to_contain_text('최고 95점')
        b.reload()
        install(b)
        b.locator('#gpu-queue-open').click()
        expect(b.locator('#gpu-queue-practice section')).to_contain_text('최고 95점')
        assert b.evaluate('keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]))', list(OLD)) == OLD
        print('GPU shared localStorage: stale tab, menu refresh, reload and legacy keys passed')
    finally:
        context.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        try:
            run(browser)
        finally:
            browser.close()
