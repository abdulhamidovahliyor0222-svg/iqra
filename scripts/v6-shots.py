"""v6 visual pass — iPhone-sized (390x844) screenshots of every screen the brief touches.

    python3 scripts/v6-shots.py

Uses the live deployment. Put a signed-in session token in .v6token first (gitignored, never committed):
request a 6-digit code with POST /api/auth/email/start and exchange it at /api/auth/email/verify.
Headless Chromium needs the bundled binary: CHROME_BIN=/workspace/tools/bin/chrome-headless-shell and
LD_LIBRARY_PATH=/workspace/tools/chrome-libs/usr/lib/x86_64-linux-gnu.
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots", "v6")
TOKEN = open(os.path.join(ROOT, ".v6token")).read().strip() if os.path.exists(os.path.join(ROOT, ".v6token")) else ""

os.makedirs(OUT, exist_ok=True)
errors = []


def shot(page, name):
    path = os.path.join(OUT, f"{name}.png")
    page.screenshot(path=path)
    print("shot", path)
    return path


def scroll_main(page, frac=1.0):
    page.evaluate(
        """(frac) => {
            const m = document.querySelector('#main') || document.scrollingElement;
            if (m) m.scrollTop = (m.scrollHeight - m.clientHeight) * frac;
        }""",
        frac,
    )
    page.wait_for_timeout(500)


def run(pw):
    b = pw.chromium.launch(
        executable_path=os.environ.get('CHROME_BIN', '/workspace/tools/bin/chrome-headless-shell'),
        args=['--no-sandbox'],
    )
    ctx = b.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        user_agent=(
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
            "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
        ),
    )
    if TOKEN:
        ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {TOKEN!r})")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(f"console:{m.type}:{m.text}") if m.type == "error" else None)

    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2500)
    page.evaluate("document.body.style.overflow='auto'")
    shot(page, "01-bugun-top")
    scroll_main(page, 1.0)
    shot(page, "02-bugun-bottom")

    # Sinov: the 100-point card and the tab bar must not overlap
    page.locator("nav[aria-label] button").nth(2).click()
    page.wait_for_timeout(700)
    scroll_main(page, 1.0)
    shot(page, "03-sinov-bottom")

    # Natija: header + last skill row above the tab bar
    page.locator("nav[aria-label] button").nth(3).click()
    page.wait_for_timeout(700)
    shot(page, "04-natija-top")
    scroll_main(page, 1.0)
    shot(page, "05-natija-bottom")

    # Settings / Personal Control Panel
    page.get_by_test_id("open-settings").click()
    page.wait_for_timeout(800)
    shot(page, "06-panel-top")
    page.evaluate(
        """() => {
            const el = [...document.querySelectorAll('div')].find(d => d.scrollHeight > d.clientHeight + 40 && d.className.includes('overflow-y-auto'));
            if (el) el.scrollTop = 520;
        }"""
    )
    page.wait_for_timeout(500)
    shot(page, "07-panel-storage")
    page.get_by_test_id("settings").get_by_label("Yopish").click()
    page.wait_for_timeout(600)

    # AI Ustoz: new chat + recent chats
    page.get_by_label("AI Ustoz").click()
    page.wait_for_timeout(900)
    shot(page, "08-agent-new-chat")
    if page.get_by_test_id("agent-history").count():
        page.get_by_test_id("agent-history").click()
        page.wait_for_timeout(600)
        shot(page, "09-agent-history")
    page.locator('div[role="dialog"][aria-label="AI Ustoz"] button[aria-label="Yopish"]').click()
    page.wait_for_timeout(600)

    # So'zlar drill with the slide-up feedback banner
    page.locator("nav[aria-label] button").nth(1).click()
    page.wait_for_timeout(600)
    page.get_by_label("So'zlar mashqi").click()
    page.wait_for_timeout(800)
    shot(page, "10-sozlar-card")
    btn = page.get_by_role("button", name="Yodladim")
    if btn.count():
        btn.first.click()
        page.wait_for_timeout(700)
        shot(page, "11-sozlar-feedback")
        if page.get_by_test_id("feedback-next").count():
            page.get_by_test_id("feedback-next").click()
            page.wait_for_timeout(600)
            shot(page, "12-sozlar-next-card")
    page.get_by_label("Chiqish").first.click()
    page.wait_for_timeout(600)

    # Grammatika feedback
    page.get_by_label("Grammatika mashqi").click()
    page.wait_for_timeout(700)
    shot(page, "13-grammatika")
    tiles = page.locator("div.grid.grid-cols-3 button")
    if tiles.count() >= 3:
        tiles.nth(0).click()
        page.wait_for_timeout(600)
        shot(page, "14-grammatika-answer")
    page.get_by_label("Chiqish").first.click()
    page.wait_for_timeout(600)

    # Logged-out auth screen: the bottom link must clear the iOS toolbar
    ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    p2 = ctx2.new_page()
    p2.goto(BASE, wait_until="load")
    p2.wait_for_timeout(1500)
    p2.evaluate("localStorage.clear()")
    p2.reload(wait_until="load")
    p2.wait_for_timeout(1500)
    shot(p2, "15-auth")
    if p2.get_by_role("button", name="Hisobim yo‘q — ro‘yxatdan o‘tish").count():
        p2.get_by_role("button", name="Hisobim yo‘q — ro‘yxatdan o‘tish").click()
        p2.wait_for_timeout(500)
        p2.evaluate("() => { const m = document.querySelector('.appscroll'); if (m) m.scrollTop = m.scrollHeight; }")
        p2.wait_for_timeout(400)
        shot(p2, "16-auth-signup-bottom")

    print("\nerrors:", len(errors))
    for e in errors[:12]:
        print(" -", e)


with sync_playwright() as pw:
    run(pw)
sys.exit(0)
