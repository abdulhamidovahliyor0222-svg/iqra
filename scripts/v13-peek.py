#!/usr/bin/env python3
"""Quick local look at the new v13 surfaces (not part of the release check).

    python3 scripts/v13-peek.py

Writes screenshots/v11/peek-*.png from the local `vite preview` build.
"""
import json
import os
import subprocess
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = "/workspace/tools/bin/chrome-headless-shell"
PORT = 4188
BASE = f"http://127.0.0.1:{PORT}/"
OUT = os.path.join(ROOT, "screenshots", "v11")
os.makedirs(OUT, exist_ok=True)


def env():
    e = dict(os.environ)
    e["PATH"] = NODE + ":" + e.get("PATH", "/usr/bin:/bin")
    return e


def main():
    server = subprocess.Popen(
        [f"{NODE}/npx", "vite", "preview", "--port", str(PORT), "--strictPort", "--host", "127.0.0.1"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        env=env(),
    )
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(BASE, timeout=1)
                break
            except Exception:
                time.sleep(0.4)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            page = ctx.new_page()
            errs = []
            page.on("pageerror", lambda e: errs.append(str(e)))
            page.goto(BASE, wait_until="domcontentloaded")
            page.wait_for_timeout(1200)
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(1200)
            # the Jamoa demo card sits in the feature row
            for sel, name in [
                ("[data-testid='jamoa-demo-posts']", "jamoa"),
                ("[data-testid='jamoa-demo-stories']", "stories"),
            ]:
                try:
                    page.locator(sel).first.scroll_into_view_if_needed(timeout=4000)
                    page.wait_for_timeout(500)
                    page.locator(sel).first.screenshot(path=os.path.join(OUT, f"peek-{name}.png"))
                except Exception as e:
                    print("miss", name, str(e)[:80])
            page.locator("[data-testid='landing-lang-en']").first.click()
            page.wait_for_timeout(800)
            page.screenshot(path=os.path.join(OUT, "peek-landing-en.png"))
            print("console errors:", errs[:3])
            browser.close()
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
