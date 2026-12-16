"""Signed-in screenshots of the logo + Ilhom work against the live app (session in `.dev-session`).

    python3 scripts/app-brand-shots.py

Bugun (logo progress edge, «Bugungi ilhom»), Natija (share card + certificates), Sozlamalar footer,
and the certificate card itself. Each shot centres its target above the floating tab bar instead of
letting `scroll_into_view_if_needed` park it under the chrome.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

BASE = "https://iqra.useclasspilot.com/"
ROOT = "/workspace/work/kiip-uzbek-prep"
OUT = os.path.join(ROOT, "screenshots", "logo")
V9 = os.path.join(ROOT, "screenshots", "v9")
os.makedirs(OUT, exist_ok=True)

errors: list[str] = []


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def centre(page, locator):
    """Centre a target inside its own scroll container, clear of the floating tab bar and AI pill."""
    locator.evaluate(
        """el => {
            const scroller = document.getElementById('main') || document.scrollingElement
            const r = el.getBoundingClientRect()
            const nr = scroller.getBoundingClientRect()
            scroller.scrollTop = Math.max(0, scroller.scrollTop + (r.top - nr.top) - (nr.height - r.height) / 2)
        }"""
    )
    page.wait_for_timeout(800)


def scroll_everything_down(page):
    page.evaluate(
        """() => {
            document.querySelectorAll('*').forEach(el => {
                const st = getComputedStyle(el)
                if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 20) {
                    el.scrollTop = el.scrollHeight
                }
            })
        }"""
    )
    page.wait_for_timeout(700)


def main():
    token = open(os.path.join(ROOT, ".dev-session")).read().strip()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/workspace/tools/bin/chrome-headless-shell", args=["--no-sandbox"])

        # ── phone
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
        page = ctx.new_page()
        attach(page, "phone")
        page.goto(BASE, wait_until="load")
        page.wait_for_timeout(2800)

        card = page.get_by_test_id("bugungi-ilhom")
        centre(page, card)
        page.screenshot(path=os.path.join(OUT, "40-bugun-ilhom-390.png"))
        card.screenshot(path=os.path.join(V9, "17-bugungi-ilhom-390.png"))

        # Natija: result card + certificate
        page.get_by_role("button", name="Natija").first.click()
        page.wait_for_timeout(1400)
        page.screenshot(path=os.path.join(OUT, "42-natija-top-390.png"))
        rc = page.get_by_test_id("result-card")
        if rc.count():
            centre(page, rc)
            page.screenshot(path=os.path.join(OUT, "43-natija-card-390.png"))
        cert = page.get_by_test_id("certificate-card")
        if cert.count():
            centre(page, cert)
            cert.screenshot(path=os.path.join(V9, "18-certificate-emblem.png"))
            page.screenshot(path=os.path.join(OUT, "44-certificate-390.png"))

        # Sozlamalar footer (the emblem sits on the last line of the settings screen)
        page.get_by_test_id("open-settings").first.click()
        page.wait_for_timeout(1200)
        scroll_everything_down(page)
        scroll_everything_down(page)
        page.screenshot(path=os.path.join(OUT, "45-settings-390.png"))
        ctx.close()

        # ── desktop
        ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
        page = ctx.new_page()
        attach(page, "desktop")
        page.goto(BASE, wait_until="load")
        page.wait_for_timeout(2800)
        centre(page, page.get_by_test_id("bugungi-ilhom"))
        page.screenshot(path=os.path.join(OUT, "46-bugun-desktop.png"))
        ctx.close()
        browser.close()

    print("errors:", errors)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
