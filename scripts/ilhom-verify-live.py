"""Live check of the «Ilhom» motivation layer on https://iqra.useclasspilot.com.

    python3 scripts/ilhom-verify-live.py

  · the landing section exists at 390×844 and 1280×800, paints its three cards and the Navoiy
    quotation, causes no console/page error and no horizontal overflow;
  · signed in (session in `.dev-session`): «Bugungi ilhom» is on Bugun, «yana» turns the card,
    and «Ulashish» either opens the share sheet or copies the line.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

BASE = "https://iqra.useclasspilot.com/"
ROOT = "/workspace/work/kiip-uzbek-prep"
V9 = os.path.join(ROOT, "screenshots", "v9")
LOGO = os.path.join(ROOT, "screenshots", "logo")
os.makedirs(V9, exist_ok=True)

errors: list[str] = []
checks: list[tuple[str, bool, str]] = []


def check(name, ok, note=""):
    checks.append((name, bool(ok), note))
    print(("  ✓ " if ok else "  ✗ ") + name + (f" — {note}" if note else ""))


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def unpreview(page):
    """Let the document scroll instead of #landing-scroll, so an element capture lands true."""
    page.evaluate(
        """() => {
            const h = document.querySelector('header')
            if (h) h.style.visibility = 'hidden'
            const el = document.getElementById('landing-scroll')
            if (el) { el.style.height = 'auto'; el.style.overflow = 'visible' }
            document.body.style.height = 'auto'
            document.documentElement.style.overflow = 'visible'
        }"""
    )
    page.wait_for_timeout(400)


def overflow(page, label):
    w = page.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
    check(f"{label}: no horizontal overflow", w["doc"] <= w["win"] + 1, f"{w['doc']} vs {w['win']}")


def landing_pass(browser, width, height, scale, out_name):
    ctx = browser.new_context(
        viewport={"width": width, "height": height}, device_scale_factor=scale, reduced_motion="reduce"
    )
    page = ctx.new_page()
    attach(page, f"ilhom {width}")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(1400)
    sec = page.get_by_test_id("landing-ilhom")
    check(f"{width}: landing section present", sec.count() == 1)
    sec.scroll_into_view_if_needed()
    page.wait_for_timeout(900)
    unpreview(page)
    sec.scroll_into_view_if_needed()
    page.wait_for_timeout(600)
    sec.screenshot(path=os.path.join(V9, out_name))
    overflow(page, f"ilhom {width}")

    cards = page.locator('[data-testid^="ilhom-card-"]').count()
    check(f"{width}: three editorial cards", cards == 3, str(cards))
    body = sec.inner_text()
    for needle in ("Odami ersang demagil odami", "Samarqand", "Navoiy", "5 400"):
        check(f"{width}: section carries «{needle}»", needle in body)
    page.screenshot(path=os.path.join(LOGO, f"32-ilhom-page-{width}.png"))
    ctx.close()


def app_pass(browser, token):
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, permissions=["clipboard-read", "clipboard-write"]
    )
    ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
    page = ctx.new_page()
    attach(page, "app")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2800)

    card = page.get_by_test_id("bugungi-ilhom")
    check("Bugun: «Bugungi ilhom» card present", card.count() == 1)
    if card.count() == 0:
        ctx.close()
        return
    first = card.inner_text()
    card.screenshot(path=os.path.join(V9, "17-bugungi-ilhom-390.png"))
    card.scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(LOGO, "40-bugun-ilhom-390.png"))

    # «yana» must turn the card
    page.get_by_role("button", name="Boshqa ilhom").click()
    page.wait_for_timeout(700)
    second = card.inner_text()
    check("«yana» turns the card to a different line", first.strip() != second.strip(), second.split("\n")[1] if "\n" in second else second)
    card.screenshot(path=os.path.join(V9, "17b-bugungi-ilhom-next.png"))

    # «Ulashish» — share sheet in a real phone, clipboard in this headless browser
    page.get_by_role("button", name="Ulashish").click()
    page.wait_for_timeout(900)
    after = card.inner_text()
    ok = "Nusxalandi" in after or "Ulashildi" in after
    check("«Ulashish» confirms the action", ok, after.replace("\n", " | ")[-90:])
    if ok:
        clip = page.evaluate("() => navigator.clipboard.readText()")
        check("clipboard holds the shared line", "Iqra" in clip and "ilhom" in clip, clip[:60].replace("\n", " / "))
    page.screenshot(path=os.path.join(LOGO, "41-bugun-ilhom-shared-390.png"))
    ctx.close()


def main():
    token = ""
    try:
        token = open(os.path.join(ROOT, ".dev-session")).read().strip()
    except FileNotFoundError:
        print("  (no .dev-session — the signed-in pass is skipped)")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/workspace/tools/bin/chrome-headless-shell", args=["--no-sandbox"])
        landing_pass(browser, 1280, 800, 1, "16-uzbek-motivation.png")
        landing_pass(browser, 390, 844, 2, "16b-uzbek-motivation-390.png")
        if token:
            app_pass(browser, token)
        browser.close()

    print(f"\n{sum(1 for c in checks if c[1])}/{len(checks)} checks passed, {len(errors)} errors")
    for e in errors:
        print(" !", e)
    return 0 if all(c[1] for c in checks) and not errors else 1


if __name__ == "__main__":
    sys.exit(main())
