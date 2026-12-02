"""Chromium regression: real same-origin localStorage, two tabs and reload.
Run: CHROMIUM_PATH=/usr/bin/chromium python tests/campus-lexicon-browser.py
Only the campus/visit adapter is a fixture; no external requests or storage mocks.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8765/'
KEY = 'postech.lexicon.v1'
OLD = 'postech.memes.v1'
HTML = '''<!doctype html><meta charset="utf-8"><aside></aside><p id="message"></p>
<script>window.PRPG={keys:new Set(),getVisited:()=>new Set()};
window.w={avatar:{visible:true,position:{x:999,z:999}},D:{poi:[
{id:'stairs',n:'78계단',c:[0,0]},{id:'pond',n:'지곡연못',c:[100,0]},
{id:'student',n:'학생회관',c:[200,0]},{id:'gym',n:'체육관',c:[300,0]}]}};</script>
<script src="/memes.js"></script><script>PRPG.initMemes(w);</script>'''


def run(browser):
    context = browser.new_context()
    errors = []
    def route_request(route):
        url = route.request.url
        if url == URL:
            route.fulfill(content_type='text/html; charset=utf-8', body=HTML)
        elif url == URL + 'memes.js':
            route.fulfill(content_type='text/javascript; charset=utf-8', path=ROOT / 'memes.js')
        else:
            route.abort()
    context.route('**/*', route_request)

    def tab():
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(URL)
        return page

    def show(page, count, x=None):
        if x is not None:
            page.evaluate('x=>{w.avatar.position={x,z:0}}', x)
        page.get_by_role('button', name='포스텍 생활 사전', exact=True).click()
        dialog = page.locator('#campus-lexicon')
        expect(dialog).to_be_visible()
        expect(dialog.locator('section > p').first).to_contain_text(f'{count}/29')
        return dialog

    def close(dialog):
        dialog.get_by_role('button', name='닫기', exact=True).click()
        expect(dialog).not_to_be_visible()

    def words(page):
        return page.evaluate('k=>JSON.parse(localStorage.getItem(k)).w', KEY)

    try:
        a, b = tab(), tab()  # both adapters exist before either discovery
        a.evaluate('k=>localStorage.setItem(k,\'["m1"]\')', OLD)
        close(show(a, 4, 0))
        assert set(words(b)) == {'stairs', 'notice', 'storm', 'teletubby'}
        close(show(b, 6, 100))
        assert set(words(a)) == {'stairs', 'notice', 'storm', 'teletubby', 'pond', 'spring'}
        d = show(a, 21, 200)
        d.get_by_role('button', name='밥약', exact=True).click()
        close(show(b, 22, 300))
        d.get_by_role('button', name='사전으로', exact=True).click()
        expect(d.locator('section > p').first).to_contain_text('22/29')
        expect(d.get_by_role('button', name='포카전', exact=True)).to_be_enabled()
        close(d)
        a.reload()
        close(show(a, 22))
        expected = {'stairs', 'notice', 'storm', 'teletubby', 'pond', 'spring', 'bobyak', 'gwajam', 'pokawar',
                    'pokajun', 'saejun', 'chukjun', 'gpos', 'marcus', 'poscat', 'plus', 'cheero', 'atlas', 'starlovers',
                    'pbs', 'bluepeanuts', 'pohang-station'}
        assert set(words(a)) == expected and len(words(a)) == 22
        assert b.evaluate('k=>localStorage.getItem(k)', OLD) == '["m1"]'
        # Both pages already initialized; a later rumor must not erase b's collection.
        a.evaluate('()=>{w.avatar.position={x:200,z:0}}')
        b.evaluate('()=>{w.avatar.position={x:0,z:0}}')
        b.get_by_role('button', name='캠퍼스 소문 듣기', exact=True).click()
        a.get_by_role('button', name='캠퍼스 소문 듣기', exact=True).click()
        assert set(a.evaluate('k=>JSON.parse(localStorage.getItem(k))', OLD)) == {'m1', 'm2', 'm8'}
        assert not errors, errors
        print('Lexicon: real two-tab storage, stale dialog refresh, reload and legacy rumors passed (22/29)')
    finally:
        context.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        try:
            run(browser)
        finally:
            browser.close()
