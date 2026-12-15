import os, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "http://127.0.0.1:4173/kiip-uzbek-prep/")
OUT = "/workspace/work/kiip-uzbek-prep/screenshots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    logs = []
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(1200)
    page.screenshot(path=f"{OUT}/debug-bugun.png")
    print("TITLE", page.title())
    print("TEXT0", page.inner_text("body")[:600].replace("\n", " | "))
    page.get_by_role("button", name="Mashq").first.click()
    page.wait_for_timeout(800)
    page.screenshot(path=f"{OUT}/debug-mashq.png")
    print("TEXT1", page.inner_text("body")[:800].replace("\n", " | "))
    print("BUTTONS", [b.get_attribute("aria-label") or b.inner_text()[:40] for b in page.get_by_role("button").all()][:20])
    print("LOGS", json.dumps(logs, ensure_ascii=False, indent=1)[:2000])
    b.close()
