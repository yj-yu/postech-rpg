"""Run after npm ci in server/ and building campus-real.json (Playwright Chromium).

Set THREE_R160_JS to a local Three.js r160 build. CAMPUS_REAL_JSON and
CHROMIUM_PATH can override the map and browser paths.
"""
import os
import re
import secrets
import select
import socket
import socketserver
import threading
import subprocess
import tempfile
from contextlib import ExitStack
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Link(socketserver.BaseRequestHandler):
    """Forward loopback TCP while the moving player's link is available."""
    def handle(self):
        if not self.server.online.is_set():
            return
        with socket.create_connection(self.server.upstream) as upstream:
            streams = (self.request, upstream)
            while self.server.online.is_set():
                readable, _, _ = select.select(streams, [], [], 0.05)
                for stream in readable:
                    chunk = stream.recv(65536)
                    if not chunk:
                        return
                    destination = upstream if stream is self.request else self.request
                    destination.sendall(chunk)


def join(browser, url, name, campus, three, endpoint):
    page = browser.new_page(viewport={"width": 740, "height": 520})
    def local_assets(route):
        request = route.request.url
        if request == "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js":
            route.fulfill(path=three, content_type="application/javascript")
        elif request == url + "/campus.json":
            route.fulfill(path=campus, content_type="application/json")
        elif urlsplit(request).netloc == urlsplit(url).netloc:
            route.continue_()
        else:
            route.abort()
    page.route("**/*", local_assets)
    page.goto(url + "/?server=off")
    page.wait_for_function("window.__g?.world?.multiplayer && !__g.world.D.prototype")
    page.locator("#b-multi").click()
    page.locator("#mp-server").fill(endpoint)
    page.locator("#mp-connect").click()
    page.locator("#mp-name").fill(name)
    page.locator("#mp-pin").fill(str(100000 + secrets.randbelow(900000)))
    page.locator("#mp-create").click()
    page.wait_for_function("Boolean(__g.world.multiplayer.you)")
    page.locator("#multiplayer").get_by_role("button", name="닫기").click()
    return page


def run():
    campus = Path(os.getenv("CAMPUS_REAL_JSON", ROOT / "campus-real.json")).resolve(strict=True)
    three = Path(os.environ["THREE_R160_JS"]).resolve(strict=True)
    with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
        server = subprocess.Popen(["node", "node.js"], cwd=ROOT / "server", stdout=subprocess.PIPE,
                                  text=True, env={"PATH": os.environ["PATH"], "PORT": "0",
                                                  "STATIC": str(ROOT), "DATA": tmp + "/world.json"})
        def stop():
            server.terminate()
            server.wait(timeout=10)
        stack.callback(stop)
        port = next((m for line in server.stdout if (m := re.search(r"world on :(\d+)", line))), None)
        assert port, "Local POSTECH server did not start"
        url = "http://127.0.0.1:" + port[1]
        playwright = stack.enter_context(sync_playwright())
        relay = stack.enter_context(socketserver.ThreadingTCPServer(("127.0.0.1", 0), Link))
        relay.daemon_threads = True
        relay.upstream = ("127.0.0.1", int(port[1]))
        relay.online = threading.Event()
        relay.online.set()
        threading.Thread(target=relay.serve_forever, daemon=True).start()
        stack.callback(relay.shutdown)
        clients = []
        for name in ("이동학생", "관찰학생"):
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                                 args=["--enable-unsafe-swiftshader"])
            stack.callback(browser.close)
            ws_port = relay.server_address[1] if not clients else port[1]
            clients.append(join(browser, url, name, campus, three, f"ws://127.0.0.1:{ws_port}/ws"))
        mover, observer = clients
        peer_id = mover.evaluate("__g.world.multiplayer.you.id")
        observer.wait_for_function("id => __g.world.multiplayer.peers.has(id)", arg=peer_id)
        old_group = observer.evaluate_handle("id => __g.world.multiplayer.peers.get(id).g", peer_id)
        relay.online.clear()
        observer.wait_for_function("""old => !old.parent && __g.world.multiplayer.peers.size === 0""",
                                   arg=old_group)
        mover.wait_for_function("!__g.world.multiplayer.you")
        relay.online.set()
        mover.wait_for_function("id => __g.world.multiplayer.you?.id === id", arg=peer_id)
        observer.wait_for_function("""id => __g.world.multiplayer.peers.size === 1 &&
            __g.world.multiplayer.peers.has(id)""", arg=peer_id)
        start = mover.evaluate("__g.world.avatar.position.z")
        mover.keyboard.down("w")
        try:
            mover.wait_for_function("z => __g.world.avatar.position.z < z - 2", arg=start)
        finally:
            mover.keyboard.up("w")
        end = mover.evaluate("__g.world.avatar.position.z")
        observer.wait_for_function("""([id,z]) => {
            const w=__g.world, peer=w.multiplayer.peers.get(id);
            return peer?.g.visible && peer.g.parent===w.scene && Math.abs(peer.g.position.z-z)<0.4;
        }""", arg=[peer_id, end])
        seen = observer.evaluate("id => __g.world.multiplayer.peers.get(id).g.position.z", peer_id)
        print(f"Movement {end-start:.2f} m, observer mesh error {abs(seen-end):.2f} m")
        assert old_group.evaluate("g => !g.parent")
        assert observer.locator("#b-multi").inner_text() == "멀티 2"
        print("Original group detached; same identity restored; HUD shows two participants.")


if __name__ == "__main__":
    run()
