"""v6 deep pass — lesson completion, the quest payout, dark mode, and the sign-up code screen.

Needs .v6token (a signed-in session token, gitignored) and the bundled Chromium:
CHROME_BIN=/workspace/tools/bin/chrome-headless-shell with LD_LIBRARY_PATH pointing at
/workspace/tools/chrome-libs/usr/lib/x86_64-linux-gnu. The sign-up step mails a real code to a Gmail
alias, so delete that test user afterwards (see the cleanup command in README).
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots", "v6")
TOKEN = open(os.path.join(ROOT, ".v6token")).read().strip()
os.makedirs(OUT, exist_ok=True)
errors = []


def shot(page, name):
    page.screenshot(path=os.path.join(OUT, f"{name}.png"))
    print("shot", name)


def run(pw):
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell"),
        args=["--no-sandbox"],
    )
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {TOKEN!r})")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2500)

    # So'zlar: finish all 20 cards to see the celebration and the quest payout
    page.locator("nav[aria-label] button").nth(1).click()
    page.wait_for_timeout(500)
    page.get_by_label("So'zlar mashqi").click()
    page.wait_for_timeout(700)
    for i in range(22):
        if page.get_by_test_id("lesson-complete").count():
            break
        good = page.get_by_role("button", name="Yodladim")
        if good.count():
            good.first.click()
            page.wait_for_timeout(220)
        nxt = page.get_by_test_id("feedback-next")
        if nxt.count():
            nxt.click()
            page.wait_for_timeout(220)
    page.wait_for_timeout(500)
    shot(page, "17-lesson-complete")
    if page.get_by_test_id("lesson-done").count():
        page.get_by_test_id("lesson-done").click()
        page.wait_for_timeout(600)

    # Bugun: the quest bars should now show progress and paid XP
    page.locator("nav[aria-label] button").nth(0).click()
    page.wait_for_timeout(700)
    page.evaluate("document.querySelector('#main').scrollTop = 330")
    page.wait_for_timeout(500)
    shot(page, "18-quests-progress")

    # dark mode
    page.get_by_test_id("open-settings").click()
    page.wait_for_timeout(700)
    page.get_by_role("button", name="Tungi").click()
    page.wait_for_timeout(500)
    shot(page, "19-panel-dark")
    page.get_by_test_id("settings").get_by_label("Yopish").click()
    page.wait_for_timeout(500)
    page.evaluate("document.querySelector('#main').scrollTop = 0")
    page.wait_for_timeout(400)
    shot(page, "20-bugun-dark")
    page.get_by_test_id("open-settings").click()
    page.wait_for_timeout(600)
    page.get_by_role("button", name="Kunduzgi").click()
    page.wait_for_timeout(300)
    page.get_by_test_id("settings").get_by_label("Yopish").click()
    page.wait_for_timeout(400)

    # sign-up: the 6-digit verification screen
    ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    p2 = ctx2.new_page()
    p2.on("pageerror", lambda e: errors.append(str(e)))
    p2.goto(BASE, wait_until="load")
    p2.wait_for_timeout(1200)
    p2.evaluate("localStorage.clear()")
    p2.reload(wait_until="load")
    p2.wait_for_timeout(1500)
    p2.get_by_role("button", name="Hisobim yo‘q — ro‘yxatdan o‘tish").click()
    p2.get_by_test_id("auth-name").fill("V6 Verify")
    p2.get_by_test_id("auth-email").fill(f"abdulkhamidovakhliyor+v6ui{int(__import__('time').time())}@gmail.com")
    p2.get_by_test_id("auth-password").fill("v6-ui-pass")
    p2.get_by_test_id("auth-submit").click()
    p2.wait_for_timeout(6000)
    shot(p2, "21-auth-verify")
    print("verify screen:", p2.get_by_test_id("auth-verify").count())

    print("errors:", len(errors))
    for e in errors[:8]:
        print(" -", e)


with sync_playwright() as pw:
    run(pw)
sys.exit(0)
