"""Check an assembled Pages artifact: python tests/pages_project_path.py _site"""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


def check(page, url):
    responses = {}
    failures = []
    page.on("response", lambda response: responses.update({response.url: response.status}))
    page.on("requestfailed", lambda request: failures.append(request.url))
    page.goto(url)
    page.wait_for_function("window.__g?.world?.renderer?.info.render.frame > 0")
    start = page.evaluate("__g.world.avatar.position.z")
    page.keyboard.down("w")
    try:
        page.wait_for_function("z => __g.world.avatar.position.z < z - 0.1", arg=start)
    finally:
        page.keyboard.up("w")
    for name in ("vendor/three.min.js", "ui.css", "campus.json", "main.js"):
        assert responses.get(url + name) == 200, (name, responses)
    assert not failures, failures
    for asset, status in responses.items():
        assert asset.startswith(url) and status == 200, (asset, status)


def main(site):
    if not (site / "index.html").is_file():
        raise SystemExit("Expected an assembled Pages directory containing index.html")
    with TemporaryDirectory() as root:
        (Path(root) / "postech-rpg").symlink_to(site.resolve(), target_is_directory=True)
        handler = partial(SimpleHTTPRequestHandler, directory=root)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),
                                            args=["--enable-unsafe-swiftshader"])
                check(browser.new_page(), f"http://127.0.0.1:{server.server_port}/postech-rpg/")
                browser.close()
            finally:
                server.shutdown()


if __name__ == "__main__":
    main(Path(sys.argv[1]))
