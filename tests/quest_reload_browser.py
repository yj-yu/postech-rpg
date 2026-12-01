"""Run with Playwright for Python and Chromium: python tests/quest_reload_browser.py."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


def main():
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=root)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),
                                        args=["--enable-unsafe-swiftshader"])
            page = browser.new_page(viewport={"width": 800, "height": 600})
            page.set_default_timeout(30000)
            expect.set_options(timeout=30000)
            # Optional local copy of the pinned CDN build for offline browser runs.
            if asset := os.environ.get("THREE_R160_JS"):
                page.route("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
                           lambda route: route.fulfill(path=asset, content_type="application/javascript"))
            url = f"http://127.0.0.1:{server.server_port}/"
            # Seed a historical v1 save once, before the first game load.
            page.goto(url + "campus.json")
            previous = ["cabin", "clock", "fountain", "admin", "rc", "gym"]
            page.evaluate("(ids) => localStorage.setItem('postech.visits.v1', JSON.stringify(ids))", previous)
            page.goto(url)
            status = page.locator("#status")
            expect(status).to_contain_text("Lv.1 · XP 60 · 탐험 6/")
            page.keyboard.down("Shift")
            page.keyboard.down("w")
            page.keyboard.down("a")
            try:
                expect(page.locator("#hint")).to_have_text("지곡연못")
            finally:
                for key in ("a", "w", "Shift"):
                    page.keyboard.up(key)
            page.keyboard.press("e")
            for reload_game in (False, True):
                if reload_game:
                    page.reload()
                expect(status).to_contain_text("Lv.2 · XP 110 · 탐험 7/")
                expect(page.locator("#quest-summary")).to_have_text("탐험 퀘스트 1/6")
                page.get_by_role("button", name="탐험 수첩").click()
                quest = page.locator("#quest-list section").filter(has_text="포항의 오후")
                expect(quest.get_by_role("heading")).to_have_text("✓ 포항의 오후 (4/4)")
                expect(quest.get_by_text("✓ 지곡연못", exact=True)).to_be_visible()
                saved = json.loads(page.evaluate("localStorage.getItem('postech.visits.v1')"))
                assert sorted(saved) == sorted(previous + ["pond"])
            browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
