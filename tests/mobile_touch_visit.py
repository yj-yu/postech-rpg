"""Run with Playwright for Python and Chromium: python tests/mobile_touch_visit.py."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


def touch_point(button, identifier):
    expect(button).to_be_in_viewport()
    box = button.bounding_box()
    return {"id": identifier, "x": box["x"] + box["width"] / 2,
            "y": box["y"] + box["height"] / 2}


def visit_pond(browser, url):
    page = browser.new_page(is_mobile=True, has_touch=True,
                            viewport={"width": 390, "height": 844})
    if asset := os.environ.get("THREE_R160_JS"):
        page.route("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
                   lambda route: route.fulfill(path=asset, content_type="application/javascript"))
    page.goto(url)
    hint = page.locator("#hint")
    expect(hint).to_have_text("황금색 표지로 이동하세요.", timeout=30000)
    pad = page.locator("#touch")
    up = touch_point(pad.get_by_role("button", name="↑"), 1)
    left = touch_point(pad.get_by_role("button", name="←"), 2)
    session = page.context.new_cdp_session(page)
    session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [up]})
    try:
        session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [up, left]})
        expect(hint).to_have_text("지곡연못", timeout=60000)
    finally:
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.get_by_role("button", name="E 상호작용").tap()
    expect(page.locator("#message")).to_contain_text("지곡연못 발견!")
    page.close()


def main():
    handler = partial(SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parents[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),
                                        args=["--enable-unsafe-swiftshader"])
            visit_pond(browser, f"http://127.0.0.1:{server.server_port}/")
            browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
