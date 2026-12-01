"""Run with Playwright for Python: python tests/vehicle_steering_browser.py."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from mobile_touch_visit import touch_point


def check_turn(browser, url, mobile, right):
    page = browser.new_page(is_mobile=mobile, has_touch=mobile,
                            viewport={"width": 390 if mobile else 800, "height": 844})
    try:
        if asset := os.environ.get("THREE_R160_JS"):
            page.route("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
                       lambda route: route.fulfill(path=asset, content_type="application/javascript"))
        page.clock.install(time="2030-01-01T11:00:00Z")
        page.goto(url)
        page.wait_for_function("window.__g?.world?.vehicles.length")
        page.clock.pause_at("2030-01-01T12:00:00Z")
        # Walk from spawn to the parked car on the bundled campus.
        page.keyboard.down("ArrowDown")
        page.clock.run_for(1600)
        page.keyboard.up("ArrowDown")
        if mobile:
            page.locator("#action").tap()
        else:
            page.keyboard.press("e")
        assert page.evaluate("Boolean(__g.world.activeVehicle)"), "boarding failed"
        session = page.context.new_cdp_session(page)
        def touch(label):
            point = touch_point(page.locator("#touch").get_by_role("button", name=label), 1)
            session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
        def release():
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        if mobile:
            touch("↑")
        else:
            page.keyboard.down("ArrowUp")
        page.clock.run_for(480)
        if mobile:
            release()
        else:
            page.keyboard.up("ArrowUp")
        read = "() => {const c=__g.world.activeVehicle;return [c.speed,c.heading,c.g.position.x,c.g.position.z]}"
        key = "ArrowRight" if right else "ArrowLeft"
        if mobile:
            touch("→" if right else "←")
        else:
            page.keyboard.down(key)
        speed, heading, x, z = page.evaluate(read)
        page.clock.run_for(240)
        _, end_heading, end_x, end_z = page.evaluate(read)
        if mobile:
            release()
        else:
            page.keyboard.up(key)
        sign = 1 if right else -1
        assert speed > 3 and heading == 0
        assert sign * (end_heading-heading) > 0 and sign * (end_x-x) > 0 and end_z < z
        print("touch" if mobile else "keyboard", key, speed, end_heading-heading, end_x-x)
        return speed
    finally:
        page.close()


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parents[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                    args=["--enable-unsafe-swiftshader"])
        speeds = [check_turn(browser, f"http://127.0.0.1:{server.server_port}/", mobile, right)
                  for mobile in (False, True) for right in (False, True)]
        assert max(speeds)-min(speeds) < 0.001, speeds
        browser.close()
