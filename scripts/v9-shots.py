"""v9 live verification — the custom domain, the written pages behind the footer, moderation, deletion.

    python3 scripts/v9-shots.py

Runs against the live deployment (APP_URL, default the custom domain). The deletion pass signs in
with the throwaway account in .v9test.json (created by scripts/v9-account.mjs), exercises the app and
then deletes it for real — the account is gone when the script ends, which is the point.
"""
import json
import os
import pathlib
import urllib.request
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots" / "v9"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
IPHONE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)
TEST = json.loads((ROOT / ".v9test.json").read_text()) if (ROOT / ".v9test.json").exists() else None

OUT.mkdir(parents=True, exist_ok=True)
errors: list[str] = []
checks: list[tuple[str, bool]] = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def shot(page, name):
    path = OUT / name
    page.screenshot(path=str(path))
    print("shot", path.relative_to(ROOT))


def attach(page, bucket=None):
    target = bucket if bucket is not None else errors
    page.on("pageerror", lambda e: target.append(f"pageerror:{e}"))
    page.on(
        "console",
        lambda m: target.append(f"console:{m.type}:{m.text}") if m.type == "error" else None,
    )


BROWSER_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0 Safari/537.36"
)


def http(url, headers=None):
    try:
        merged = {"Accept": "*/*", "User-Agent": BROWSER_UA}
        merged.update(headers or {})
        req = urllib.request.Request(url, headers=merged)
        with urllib.request.urlopen(req, timeout=20) as res:
            return res.status, dict(res.headers), res.read()
    except Exception as e:  # noqa: BLE001
        return 0, {}, str(e).encode()


def sheet(page, key):
    return page.get_by_test_id(f"info-sheet-{key}")


def open_footer(page, key):
    page.get_by_test_id(f"footer-{key}").scroll_into_view_if_needed()
    page.wait_for_timeout(250)
    page.get_by_test_id(f"footer-{key}").click()
    page.wait_for_timeout(500)


def close_sheet(page):
    page.get_by_test_id("info-close").click()
    page.wait_for_timeout(350)


def run_http():
    print("\n— HTTP: the custom domain, headers, the API it talks to")
    status, headers, body = http(BASE)
    check("custom domain 200", status == 200, str(status))
    text = body.decode("utf-8", "replace")
    check("canonical link on the page", 'rel="canonical" href="https://iqra.useclasspilot.com/"' in text)
    check("og:url on the page", 'content="https://iqra.useclasspilot.com/"' in text)
    h = {k.lower(): v for k, v in headers.items()}
    check("nosniff", h.get("x-content-type-options") == "nosniff", h.get("x-content-type-options", ""))
    check("frame options", h.get("x-frame-options") == "SAMEORIGIN", h.get("x-frame-options", ""))
    check("referrer policy", h.get("referrer-policy") == "strict-origin-when-cross-origin", h.get("referrer-policy", ""))
    check("hsts", "max-age=" in h.get("strict-transport-security", ""), h.get("strict-transport-security", ""))
    check("permissions policy allows the mic", "microphone=(self)" in h.get("permissions-policy", ""), h.get("permissions-policy", ""))

    status, _, raw = http(API + "/api/health")
    health = json.loads(raw.decode("utf-8")) if status == 200 else {}
    check("worker health 200", status == 200 and health.get("ok") is True, str(status))
    check("d1 reachable", health.get("db") == "ok", str(health.get("db")))
    check("r2 bound", health.get("r2") == "bound", str(health.get("r2")))
    check("google sign-in configured", health.get("googleSignIn") == "configured")

    status, headers, _ = http(API + "/api/auth/config", {"Origin": "https://iqra.useclasspilot.com", "Accept": "*/*"})
    check(
        "CORS allows the custom domain",
        {k.lower(): v for k, v in headers.items()}.get("access-control-allow-origin") == "https://iqra.useclasspilot.com",
        str(headers.get("Access-Control-Allow-Origin")),
    )
    status, headers, _ = http(API + "/api/auth/config", {"Origin": "https://kiip-uzbek-prep.pages.dev", "Accept": "*/*"})
    check(
        "CORS allows the pages.dev host too",
        {k.lower(): v for k, v in headers.items()}.get("access-control-allow-origin") == "https://kiip-uzbek-prep.pages.dev",
        str(headers.get("Access-Control-Allow-Origin")),
    )
    status, headers, _ = http(API + "/api/auth/config", {"Origin": "https://evil.example.com", "Accept": "*/*"})
    check(
        "a foreign origin gets no CORS pass",
        "access-control-allow-origin" not in {k.lower() for k in headers},
        str(headers.get("Access-Control-Allow-Origin")),
    )

    # Google sign-in must answer with a redirect to accounts.google.com, carrying the start host back.
    req = urllib.request.Request(
        API + "/api/auth/google?from=https%3A%2F%2Fiqra.useclasspilot.com",
        headers={"Accept": "*/*", "User-Agent": BROWSER_UA},
    )
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None

    opener = urllib.request.build_opener(NoRedirect)
    try:
        opener.open(req, timeout=20)
        loc = ""
        state = ""
    except urllib.error.HTTPError as e:  # 302 arrives as an error when redirects are off
        loc = e.headers.get("Location", "") or ""
        state = e.headers.get("Set-Cookie", "") or ""
    check("google sign-in redirects to Google", "accounts.google.com" in loc, loc[:90])
    check("redirect_uri is the worker callback", "google%2Fcallback" in loc or "api/auth/google/callback" in loc, loc[:200])
    check("oauth state cookie set", "kiip_oauth_state=" in state, state[:60])

    # The state carries the host the learner started on, and the callback must return there — with a
    # bogus code Google refuses, the redirect still has to land on the custom domain, not pages.dev.
    cookie_state = state.split("kiip_oauth_state=")[1].split(";")[0] if "kiip_oauth_state=" in state else ""
    if cookie_state:
        req = urllib.request.Request(
            API + "/api/auth/google/callback?code=bogus&state=" + cookie_state,
            headers={"Accept": "*/*", "User-Agent": BROWSER_UA, "Cookie": f"kiip_oauth_state={cookie_state}"},
        )
        try:
            opener.open(req, timeout=20)
            cb_loc = "(no redirect)"
        except urllib.error.HTTPError as e:
            cb_loc = e.headers.get("Location", "") or ""
        check("callback returns to the custom domain", cb_loc.startswith("https://iqra.useclasspilot.com/"), cb_loc[:120])
        check("callback reports the failure honestly", "auth=exchange" in cb_loc, cb_loc[:120])


def run_mobile(browser):
    print("\n— Mobile 390×844 (logged out): the footer and every written page")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPHONE_UA
    )
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2200)
    check("landing renders on the custom domain", page.get_by_test_id("landing").count() == 1)

    page.get_by_test_id("landing-footer").scroll_into_view_if_needed()
    page.wait_for_timeout(900)
    foot = page.get_by_test_id("landing-footer").inner_text()
    for needle in ("© 2026 Iqra", "South Korea", "socinet.go.kr", "topik.go.kr", "Janubiy Koreya"):
        check(f"footer shows «{needle}»", needle in foot, foot.replace("\n", " | ")[:160])
    for key, label in (
        ("security", "Xavfsizlik"),
        ("privacy", "Maxfiylik siyosati"),
        ("terms", "Foydalanish shartlari"),
        ("about", "Biz haqimizda"),
        ("how", "Qanday ishlaydi"),
        ("help", "Yordam"),
        ("contact", "Aloqa"),
    ):
        check(f"footer link «{label}»", page.get_by_test_id(f"footer-{key}").count() == 1)
    shot(page, "01-footer-mobile.png")

    # Xavfsizlik — the page App Store reviewers and nervous users both look for.
    open_footer(page, "security")
    sec = sheet(page, "security")
    check("security sheet opens", sec.count() == 1)
    sec_txt = sec.inner_text()
    for needle in ("PBKDF2", "HMAC", "AES-256-GCM", "1 GB", "email tasdiqlash"):
        check(f"security explains {needle}", needle.lower() in sec_txt.lower(), sec_txt[:120])
    shot(page, "05-footer-security.png")
    close_sheet(page)

    open_footer(page, "privacy")
    priv = sheet(page, "privacy")
    check("privacy sheet opens", priv.count() == 1)
    priv_txt = priv.inner_text()
    for needle in ("sotmaymiz", "reklama", "Hisobni butunlay o‘chirish", "Cloudflare"):
        check(f"privacy covers «{needle}»", needle.lower() in priv_txt.lower(), priv_txt[:140])
    shot(page, "06-footer-privacy.png")
    close_sheet(page)

    open_footer(page, "terms")
    terms = sheet(page, "terms")
    terms_txt = terms.inner_text()
    check("terms sheet opens", terms.count() == 1)
    for needle in ("Jamoa qoidalari", "15 ta bepul", "socinet.go.kr", "Janubiy Koreya qonun"):
        check(f"terms covers «{needle}»", needle.lower() in terms_txt.lower(), terms_txt[:140])
    close_sheet(page)

    open_footer(page, "about")
    check("about sheet opens", sheet(page, "about").count() == 1)
    check("about names Busan", "Busan" in sheet(page, "about").inner_text())
    close_sheet(page)

    open_footer(page, "how")
    how_txt = sheet(page, "how").inner_text()
    check("how sheet opens", sheet(page, "how").count() == 1)
    for needle in ("Joylashtirish testi", "100 ballik", "AI Ustoz", "QR sertifikat"):
        check(f"how covers «{needle}»", needle.lower() in how_txt.lower(), how_txt[:140])
    close_sheet(page)

    open_footer(page, "help")
    check("help sheet opens", sheet(page, "help").count() == 1)
    check("help answers the missing code", "emailimga kelmadi" in sheet(page, "help").inner_text().lower())
    close_sheet(page)

    # Aloqa: the support band in the footer and the form inside the sheet.
    page.get_by_test_id("footer-contact-cta").click()
    page.wait_for_timeout(500)
    con = sheet(page, "contact")
    check("contact sheet opens from the footer band", con.count() == 1)
    check("contact form present", page.get_by_test_id("contact-form").count() == 1)
    check("contact form asks for a message", page.get_by_test_id("contact-message").count() == 1)
    check("contact page states the reply window", "48 soat" in con.inner_text())
    shot(page, "07-footer-contact.png")

    # The jump row inside the sheet moves between pages without closing it.
    page.get_by_test_id("info-jump-security").click()
    page.wait_for_timeout(450)
    check("sheet jumps to Xavfsizlik", sheet(page, "security").count() == 1)
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    check("Escape closes the sheet", page.get_by_test_id("info-backdrop").count() == 0)

    # The sign-in screen offers the same pages, one tap away.
    page.get_by_test_id("landing-signin").click()
    page.wait_for_timeout(700)
    check("auth legal row", page.get_by_test_id("auth-legal").count() == 1)
    auth_txt = page.get_by_test_id("auth-legal").inner_text()
    for needle in ("Xavfsizlik", "Maxfiylik", "shartlari", "Aloqa", "© 2026 Iqra"):
        check(f"auth shows «{needle}»", needle in auth_txt, auth_txt.replace("\n", " | "))
    page.get_by_test_id("auth-security").click()
    page.wait_for_timeout(500)
    check("auth opens Xavfsizlik", sheet(page, "security").count() == 1)
    close_sheet(page)
    page.get_by_test_id("auth-back").click()
    page.wait_for_timeout(500)
    ctx.close()


def run_desktop(browser):
    print("\n— Desktop 1280×800 (logged out)")
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2200)
    check("desktop landing", page.get_by_test_id("landing").count() == 1)
    page.get_by_test_id("landing-footer").scroll_into_view_if_needed()
    page.wait_for_timeout(700)
    shot(page, "02-footer-desktop.png")
    open_footer(page, "security")
    check("desktop sheet opens", sheet(page, "security").count() == 1)
    box = sheet(page, "security").bounding_box()
    check("desktop sheet is a centred card", bool(box) and box["width"] <= 620, str(box and box["width"]))
    shot(page, "03-security-desktop.png")
    check("no horizontal scroll", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    ctx.close()


def run_logged_in(browser):
    if not TEST:
        print("\n— skipped the signed-in pass (no .v9test.json)")
        return
    print("\n— Signed-in throwaway account: Jamoa moderation, then deleting the account")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPHONE_UA
    )
    ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {TEST['token']!r})")
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(3200)

    if page.get_by_test_id("onboarding").count():
        for _ in range(6):
            if page.get_by_test_id("onboarding-result").count():
                break
            page.get_by_test_id("onboarding-option").first.click()
            page.wait_for_timeout(200)
            if page.get_by_test_id("onboarding-next").count():
                page.get_by_test_id("onboarding-next").click()
                page.wait_for_timeout(320)
            else:
                break
        page.wait_for_timeout(500)
        if page.get_by_test_id("onboarding-start").count():
            page.get_by_test_id("onboarding-start").click()
        page.wait_for_timeout(2200)
    check("signed-in app opens", page.get_by_test_id("tabbar").count() == 1)

    # Jamoa → a post's menu → report sheet
    page.get_by_test_id("tabbar").get_by_role("button", name="Jamoa").click()
    page.wait_for_timeout(2000)
    feed = page.get_by_test_id("jamoa-feed")
    check("jamoa feed loads", feed.count() == 1)
    # The test account's own post renders no menu (you cannot report yourself), so the first menu on
    # the feed belongs to somebody else — exactly the case a moderator button is for.
    try:
        page.get_by_test_id("post-menu").first.wait_for(state="visible", timeout=8000)
    except Exception:  # noqa: BLE001 — the count below reports it as a failure
        pass
    check("someone else's post carries a menu", page.get_by_test_id("post-menu").count() > 0)
    page.get_by_test_id("post-menu").first.click()
    page.wait_for_timeout(400)
    check("post menu opens", page.get_by_test_id("post-menu-panel").count() == 1)
    check("menu offers Shikoyat qilish", "Shikoyat qilish" in page.get_by_test_id("post-menu-panel").inner_text())
    check("menu offers Bloklash", "Bloklash" in page.get_by_test_id("post-menu-panel").inner_text())
    shot(page, "08-jamoa-post-menu.png")

    page.get_by_test_id("post-report").click()
    page.wait_for_timeout(600)
    check("report sheet opens", page.get_by_test_id("report-reasons").count() == 1)
    page.get_by_test_id("report-reason-spam").click()
    page.get_by_test_id("report-note").fill("v9 avtomatik tekshiruv — spam")
    shot(page, "09-jamoa-report.png")
    page.get_by_test_id("report-send").click()
    page.wait_for_timeout(1500)
    check("report sends and confirms", page.get_by_test_id("jamoa-toast").count() == 1, page.get_by_test_id("jamoa-toast").inner_text() if page.get_by_test_id("jamoa-toast").count() else "")

    # Block from a post: the author disappears from the feed at once.
    page.wait_for_timeout(1200)
    authors_before = page.get_by_test_id("jamoa-post").count()
    target_handle = None
    for i in range(authors_before):
        post = page.get_by_test_id("jamoa-post").nth(i)
        txt = post.inner_text()
        if "V9 Tester" not in txt and post.get_by_test_id("post-menu").count():
            target_handle = txt.split("\n")[0]
            post.get_by_test_id("post-menu").click()
            page.wait_for_timeout(350)
            page.get_by_test_id("post-block").click()
            page.wait_for_timeout(350)
            page.get_by_test_id("post-block-confirm").click()
            break
    page.wait_for_timeout(1600)
    check("a post was blocked from its menu", target_handle is not None, str(target_handle))
    check("toast confirms the block", page.get_by_test_id("jamoa-toast").count() == 1)
    posts_after = page.get_by_test_id("jamoa-post").count()
    check("the blocked author's post is gone", posts_after < authors_before, f"{authors_before} → {posts_after}")
    shot(page, "10-jamoa-blocked.png")

    # Settings: the blocked list and the red delete button.
    page.get_by_test_id("open-settings").click()
    page.wait_for_timeout(1200)
    settings = page.get_by_test_id("settings")
    check("settings opens", settings.count() == 1)
    settings.get_by_test_id("settings-delete").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    check("delete button present", settings.get_by_test_id("settings-delete").count() == 1)
    check("blocked list in settings", settings.get_by_test_id("settings-blocked").count() == 1)
    check("legal links in settings", settings.get_by_test_id("settings-legal").count() == 1)
    shot(page, "11-settings-legal.png")

    settings.get_by_test_id("settings-delete").click()
    page.wait_for_timeout(500)
    panel = page.get_by_test_id("settings-delete-panel")
    check("delete panel opens", panel.count() == 1)
    check("delete panel names the account", TEST["email"] in panel.inner_text(), panel.inner_text()[:160])
    check("confirm is disabled until the email is typed", page.get_by_test_id("settings-delete-confirm").is_disabled())
    shot(page, "12-settings-delete.png")
    page.get_by_test_id("settings-delete-word").fill(TEST["email"])
    page.wait_for_timeout(300)
    check("confirm unlocks with the right email", not page.get_by_test_id("settings-delete-confirm").is_disabled())
    page.get_by_test_id("settings-delete-confirm").click()
    page.wait_for_timeout(4000)
    check("after deletion the app is signed out", page.get_by_test_id("landing").count() == 1)
    shot(page, "13-after-delete.png")

    token_gone = page.evaluate("localStorage.getItem('kiip-uz.token.v1')")
    check("local session token cleared", not token_gone, str(token_gone))
    ctx.close()


with sync_playwright() as pw:
    run_http()
    browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    run_mobile(browser)
    run_desktop(browser)
    run_logged_in(browser)
    browser.close()

print("\n--- console/page errors ---")
for e in errors:
    print(e)
passed = sum(1 for _, ok in checks if ok)
print(f"\n{passed}/{len(checks)} checks passed, {len(errors)} errors")
if errors or passed != len(checks):
    raise SystemExit(1)
