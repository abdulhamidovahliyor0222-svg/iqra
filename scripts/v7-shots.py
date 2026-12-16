"""v7 visual + behaviour pass at 390x844 (iPhone) and 1280x800 (laptop).

    python3 scripts/v7-shots.py [cert-id]

Uses the live deployment. A test session token is read from .v7token (gitignored) — request it through
POST /api/auth/email/start + /api/auth/email/verify, or mint a fixture row in D1 for a throwaway user.
Headless Chromium: CHROME_BIN=/workspace/tools/bin/chrome-headless-shell, LD_LIBRARY_PATH set below.
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots", "v7")
TOKEN_PATH = os.path.join(ROOT, ".v7token")
TOKEN = open(TOKEN_PATH).read().strip() if os.path.exists(TOKEN_PATH) else ""
CERT = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CERT_ID", "")

os.makedirs(OUT, exist_ok=True)
errors: list[str] = []
checks: list[tuple[str, bool]] = []


def shot(page, name):
    path = os.path.join(OUT, f"{name}.png")
    page.screenshot(path=path)
    print("shot", path)
    return path


def check(name, ok):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name)


def attach(page):
    page.on("pageerror", lambda e: errors.append(f"pageerror:{e}"))
    page.on(
        "console",
        lambda m: errors.append(f"console:{m.type}:{m.text}") if m.type == "error" else None,
    )


def scroll_main(page, frac=1.0):
    page.evaluate(
        """(frac) => {
            const m = document.querySelector('#main') || document.scrollingElement;
            if (m) m.scrollTop = (m.scrollHeight - m.clientHeight) * frac;
        }""",
        frac,
    )
    page.wait_for_timeout(400)


def run_phone(pw):
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell"),
        args=["--no-sandbox"],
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
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2600)
    page.evaluate("document.body.style.overflow='auto'")
    shot(page, "01-bugun")

    navs = page.get_by_test_id("tabbar").locator("button")
    check("five tabs on mobile", navs.count() == 5)

    # Jamoa (5th tab on mobile, as the brief asks)
    navs.nth(4).click()
    page.wait_for_timeout(2200)
    shot(page, "02-jamoa")
    check("stories row", page.get_by_test_id("story-ring").count() >= 3)
    check("feed posts", page.get_by_test_id("jamoa-post").count() >= 4)
    check("demo label", page.locator("text=demo").count() >= 1)

    # story viewer
    if page.get_by_test_id("story-ring").count():
        page.get_by_test_id("story-ring").first.click()
        page.wait_for_timeout(700)
        shot(page, "03-story-viewer")
        check("story viewer opens", page.get_by_test_id("story-viewer").count() == 1)
        page.get_by_test_id("story-viewer").click(position={"x": 10, "y": 10})
        page.wait_for_timeout(500)

    # like + comment on the first post
    if page.get_by_test_id("post-like").count():
        page.get_by_test_id("post-like").first.click()
        page.wait_for_timeout(800)
        shot(page, "04-post-liked")
        page.get_by_test_id("post-comments").first.click()
        page.wait_for_timeout(900)
        shot(page, "05-post-comments")
        check("comment box", page.get_by_test_id("comment-input").count() >= 1)

    # composer
    page.get_by_test_id("post-compose").click()
    page.wait_for_timeout(700)
    shot(page, "06-post-composer")
    check("composer fields", page.get_by_test_id("post-body").count() == 1)
    page.get_by_test_id("jamoa-sheet").get_by_label("Yopish").click()
    page.wait_for_timeout(500)

    # Sinov → TOPIK I
    navs.nth(2).click()
    page.wait_for_timeout(900)
    page.get_by_role("button", name="TOPIK I", exact=True).click()
    page.wait_for_timeout(700)
    shot(page, "07-sinov-topik")
    check("registrar card", page.get_by_test_id("registrar-card").count() == 1)
    page.get_by_test_id("track-drill").click()
    page.wait_for_timeout(900)
    shot(page, "08-topik-drill")
    check("track exam runs", page.get_by_test_id("track-exam").count() == 1)

    # answer a question and see the Uzbek reason
    opts = page.locator('[data-testid="track-exam"] button[aria-pressed]')
    if opts.count():
        opts.first.click()
        page.wait_for_timeout(700)
        shot(page, "09-drill-feedback")
    page.get_by_label("Chiqish").click()
    page.wait_for_timeout(600)

    # Natija → certificates block
    navs.nth(3).click()
    page.wait_for_timeout(900)
    scroll_main(page, 0.45)
    shot(page, "10-natija-certificates")
    check("certificate section", page.get_by_test_id("natija-certificates").count() == 1)

    # Settings: handle + credits + referral
    page.get_by_test_id("open-settings").click()
    page.wait_for_timeout(900)
    shot(page, "11-settings-top")
    page.get_by_test_id("settings").get_by_label("Yopish").click()
    page.wait_for_timeout(500)

    # Daily workbook: daily + weekly, print and download buttons
    navs.nth(0).click()
    page.wait_for_timeout(700)
    page.get_by_label("Kunlik PDF varaq").click()
    page.wait_for_timeout(900)
    shot(page, "12-workbook-daily")
    check("print button", page.get_by_test_id("sheet-print").count() == 1)
    check("download button", page.get_by_test_id("sheet-download").count() == 1)
    page.get_by_test_id("sheet-mode").locator("button").nth(1).click()
    page.wait_for_timeout(800)
    shot(page, "13-workbook-weekly")
    check("weekly pages", page.locator(".wb-day").count() == 7)
    page.get_by_label("Yopish").click()
    page.wait_for_timeout(500)

    # AI Ustoz: credits chip
    page.get_by_label("AI Ustoz").click()
    page.wait_for_timeout(900)
    shot(page, "14-agent")
    check("agent credits", page.get_by_test_id("agent-credits").count() == 1)
    page.get_by_test_id("agent-registrar").click()
    page.wait_for_timeout(600)
    shot(page, "15-agent-registrar")
    page.locator('div[role="dialog"][aria-label="AI Ustoz"] button[aria-label="Yopish"]').click()
    page.wait_for_timeout(400)

    # Auth gate (fresh context, no token): password eye + .handle field + invite
    ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    p2 = ctx2.new_page()
    attach(p2)
    p2.goto(BASE + "?ref=teamv7", wait_until="load")
    p2.wait_for_timeout(2600)
    shot(p2, "16-auth")
    check("invite banner", p2.get_by_test_id("auth-invite").count() == 1)
    check("password eye", p2.get_by_test_id("password-toggle").count() == 1)
    p2.get_by_test_id("password-toggle").click()
    p2.wait_for_timeout(300)
    check("eye switches to text", p2.evaluate("document.querySelector('[data-testid=auth-password]').type") == "text")
    p2.get_by_text("Hisobim yo‘q — ro‘yxatdan o‘tish").click()
    p2.wait_for_timeout(500)
    p2.get_by_test_id("auth-handle").fill("ali_v7")
    p2.wait_for_timeout(1500)
    shot(p2, "17-auth-signup")
    check("handle field", p2.get_by_test_id("auth-handle").count() == 1)
    ctx2.close()
    b.close()


def run_laptop(pw):
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell"),
        args=["--no-sandbox"],
    )
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    if TOKEN:
        ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {TOKEN!r})")
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2600)
    shot(page, "20-desktop-bugun")
    check("sidebar visible", page.get_by_test_id("sidebar").count() == 1)
    check("tab bar hidden on desktop", not page.get_by_test_id("tabbar").is_visible())

    page.get_by_test_id("sidebar").locator("button", has_text="Jamoa").first.click()
    page.wait_for_timeout(2200)
    shot(page, "21-desktop-jamoa")
    check("referral rail on desktop", page.get_by_test_id("referral-card").count() >= 1)

    page.get_by_test_id("sidebar").locator("button", has_text="Sinov").first.click()
    page.wait_for_timeout(700)
    page.get_by_role("button", name="TOPIK II", exact=True).click()
    page.wait_for_timeout(700)
    shot(page, "22-desktop-topik2")

    page.get_by_test_id("sidebar").locator("button", has_text="Natija").first.click()
    page.wait_for_timeout(800)
    shot(page, "23-desktop-natija")
    b.close()


def run_cert(pw):
    if not CERT:
        print("no CERT id — skipping the public verification page")
        return
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell"),
        args=["--no-sandbox"],
    )
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    attach(page)
    page.goto(f"{BASE}?cert={CERT}", wait_until="load")
    page.wait_for_timeout(2500)
    shot(page, "30-cert-public")
    check("public verification page", page.get_by_test_id("cert-verify-page").count() == 1)
    check("verified badge", page.get_by_text("Tasdiqlangan sertifikat").count() >= 1)
    check("QR rendered", page.locator("[data-testid=certificate-card] svg").count() >= 1)
    b.close()


with sync_playwright() as pw:
    run_phone(pw)
    run_laptop(pw)
    run_cert(pw)

print("\n--- console/page errors ---")
for e in errors:
    print(e)
print(f"\n{sum(1 for _, ok in checks if ok)}/{len(checks)} checks passed, {len(errors)} errors")
