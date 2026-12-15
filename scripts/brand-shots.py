"""Brand pass screenshots: the 가 mark in the Bugun header + the icon links.

  APP_URL=http://127.0.0.1:4173/kiip-uzbek-prep/ python3 scripts/brand-shots.py
"""

import os
import urllib.request

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "http://127.0.0.1:4173/kiip-uzbek-prep/")
OUT = "/workspace/work/kiip-uzbek-prep/screenshots"
errors = []

# 1) the icon assets are actually served from the built site
for name in ("favicon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png"):
    with urllib.request.urlopen(BASE + name) as r:
        body = r.read()
    print(name, r.status, r.headers.get("content-type"), len(body), "bytes")

with sync_playwright() as pw:
    browser = pw.chromium.launch()

    # phone
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_timeout(260)  # mid-entrance: arc sweeping, 가 springing in
    page.screenshot(path=f"{OUT}/brand-01-header-motion.png", clip={"x": 0, "y": 0, "width": 390, "height": 130})
    page.wait_for_timeout(1400)
    page.screenshot(path=f"{OUT}/brand-02-bugun-390.png")
    page.locator("header").screenshot(path=f"{OUT}/brand-03-header.png")

    # the mark on its own, large
    page.locator("header svg").first.screenshot(path=f"{OUT}/brand-04-mark.png")

    # after ticking a step the ring should grow (progress is live)
    before = page.evaluate("() => document.querySelector('header svg circle:nth-of-type(2)')?.getAttribute('stroke-dasharray')")
    page.locator("button[aria-label*='bajarildi deb belgilash']").first.click()
    page.wait_for_timeout(1200)
    after = page.evaluate("() => document.querySelector('header svg circle:nth-of-type(2)')?.getAttribute('stroke-dasharray')")
    print("ring dasharray before/after:", before, after)
    page.screenshot(path=f"{OUT}/brand-05-after-step.png", clip={"x": 0, "y": 0, "width": 390, "height": 130})

    # desktop
    d = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    d.goto(BASE, wait_until="networkidle")
    d.wait_for_timeout(1600)
    d.screenshot(path=f"{OUT}/brand-06-bugun-1280.png")

    browser.close()

print("errors:", errors or "none")
