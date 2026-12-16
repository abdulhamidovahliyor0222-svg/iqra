"""v8 live verification + screenshots — Iqra branding, PWA install, landing page.

    python3 scripts/v8-shots.py

Runs against the live deployment (APP_URL). Logged-in checks use the throwaway demo session in
.dev-session (see scripts/dev-session.mjs) and the certificate id in .v8cert. Headless Chromium:
CHROME_BIN=/workspace/tools/bin/chrome-headless-shell. Screenshots land in screenshots/v8/.
"""
import json
import os
import pathlib
import urllib.request
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/").rstrip("/") + "/"
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots" / "v8"
TOKEN = (ROOT / ".dev-session").read_text().strip() if (ROOT / ".dev-session").exists() else ""
CERT = (ROOT / ".v8cert").read_text().strip() if (ROOT / ".v8cert").exists() else ""
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
IPHONE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)

OUT.mkdir(parents=True, exist_ok=True)
errors: list[str] = []
checks: list[tuple[str, bool]] = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def shot(page, name):
    path = OUT / name
    page.screenshot(path=str(path))
    print("shot", path.relative_to(ROOT))


def attach(page):
    page.on("pageerror", lambda e: errors.append(f"pageerror:{e}"))
    page.on(
        "console",
        lambda m: errors.append(f"console:{m.type}:{m.text}") if m.type == "error" else None,
    )


def http(url):
    try:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
                "Accept": "*/*",
            },
        )
        with urllib.request.urlopen(req, timeout=20) as res:
            return res.status, res.headers.get("content-type", ""), res.read()
    except Exception as e:  # noqa: BLE001
        return 0, str(e), b""


def landing_scroll_to(page, testid=None, el_id=None, offset=0):
    page.evaluate(
        """([id, tid, offset]) => {
            const sc = document.getElementById('landing-scroll');
            if (!sc) return;
            const el = (id && document.getElementById(id)) || (tid && document.querySelector('[data-testid="' + tid + '"]'));
            if (!el) return;
            const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop + offset;
            sc.scrollTo(0, Math.max(0, top));
        }""",
        [el_id, testid, offset],
    )
    page.wait_for_timeout(1500)


def run_http():
    print("\n— HTTP: manifest, service worker, icons")
    status, ctype, body = http(BASE + "manifest.webmanifest")
    check("manifest 200", status == 200, f"{status}")
    check("manifest json content-type", "json" in ctype, ctype)
    try:
        m = json.loads(body.decode("utf-8"))
    except Exception as e:  # noqa: BLE001
        m = {}
        print("manifest parse error", e)
    check("manifest name", m.get("name") == "Iqra — Koreys tili, KIIP & TOPIK", str(m.get("name")))
    check("manifest short_name", m.get("short_name") == "Iqra")
    check("manifest start_url /", m.get("start_url") == "/")
    check("manifest display standalone", m.get("display") == "standalone")
    check("manifest colors", m.get("background_color") == "#ffffff" and m.get("theme_color") == "#007aff")
    icons = m.get("icons", [])
    check("manifest icon 192 any", any(i.get("sizes") == "192x192" and i.get("purpose") == "any" for i in icons))
    check("manifest icon 512 any", any(i.get("sizes") == "512x512" and i.get("purpose") == "any" for i in icons))
    check("manifest icon 192 maskable", any(i.get("sizes") == "192x192" and i.get("purpose") == "maskable" for i in icons))
    check("manifest icon 512 maskable", any(i.get("sizes") == "512x512" and i.get("purpose") == "maskable" for i in icons))
    for path in ("icons/iqra-192.png", "icons/iqra-512.png", "icons/apple-touch-icon.png"):
        st, ct, raw = http(BASE + path)
        check(f"{path} 200 png", st == 200 and "png" in ct and raw[:4] == b"\x89PNG", f"{st} {ct}")
    st, ct, raw = http(BASE + "sw.js")
    check("sw.js 200 js", st == 200 and "javascript" in ct and b"fetch" in raw, f"{st} {ct}")
    st, _, raw = http(BASE + "?cert=" + CERT) if CERT else (0, "", b"")
    check("app page 200", st == 200 and b"manifest.webmanifest" in raw, f"{st}")


def run_mobile(browser):
    print("\n— Mobile 390×844 (iPhone Safari UA, logged out)")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
        user_agent=IPHONE_UA,
    )
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(1800)

    check("landing visible first", page.get_by_test_id("landing").count() == 1)
    check("no raw login form on landing", page.get_by_test_id("auth-email").count() == 0)
    h1 = page.locator("h1").inner_text()
    check("hero headline", "Koreys tili, KIIP va TOPIK" in h1 and "bitta rasmiy platformada" in h1, h1)
    check("benefit pillars ×3", page.get_by_test_id("landing-pillars").locator("> div").count() == 3)
    check("5 device cards", all(page.get_by_test_id(f"device-{k}").count() == 1 for k in ("iphone", "ipad", "android", "mac", "windows")))
    check("detected iPhone highlighted", "Siz" in page.get_by_test_id("device-iphone").inner_text())
    page.evaluate("document.getElementById('landing-scroll').scrollTo(0,0)")
    page.wait_for_timeout(400)
    shot(page, "01-landing-mobile.png")

    # Interactive hero preview: tap the third task, ring goes 67% → 100% → 67%
    pct0 = page.get_by_test_id("hero-preview-pct").inner_text()
    page.get_by_test_id("hero-task-2").click()
    page.wait_for_timeout(450)
    pct1 = page.get_by_test_id("hero-preview-pct").inner_text()
    page.get_by_test_id("hero-task-2").click()
    page.wait_for_timeout(450)
    pct2 = page.get_by_test_id("hero-preview-pct").inner_text()
    check("hero preview interactive", (pct0, pct1, pct2) == ("67%", "100%", "67%"), f"{pct0}/{pct1}/{pct2}")
    page.evaluate("document.getElementById('landing-scroll').scrollTo(0,0)")
    page.wait_for_timeout(400)

    # Install modal (iOS 2-step guide)
    page.get_by_test_id("landing-install").click()
    page.wait_for_timeout(600)
    modal = page.get_by_test_id("install-modal")
    check("install modal opens", modal.count() == 1)
    check("iOS 2-step guide", page.get_by_test_id("install-step-1").count() == 1 and page.get_by_test_id("install-step-2").count() == 1)
    step1 = page.get_by_test_id("install-step-1").inner_text()
    step2 = page.get_by_test_id("install-step-2").inner_text()
    check("iOS step 1 Share", "Ulashish" in step1, step1)
    check("iOS step 2 Add to Home Screen", "Bosh ekranga qo‘shish" in step2, step2)
    shot(page, "03-install-modal.png")
    page.get_by_test_id("install-close").click()
    page.wait_for_timeout(350)

    # Stats strip + counters
    landing_scroll_to(page, el_id="stats", offset=-10)
    page.wait_for_timeout(900)
    stats = page.get_by_test_id("landing-stats").inner_text()
    for needle in ("100 ball", "1 GB", "100%", "AES-256-GCM", "KIIP · TOPIK I & II", "Shaxsiy Xotira", "QR Sertifikat", "Maxfiylik"):
        check(f"stat «{needle}»", needle in stats, stats.replace("\n", " | ")[:200])

    # Install showcase section
    landing_scroll_to(page, el_id="install", offset=-20)
    check("install heading", "Iqra ni istalgan qurilmaga o‘rnating" in page.get_by_test_id("landing-platform-strip").inner_text())
    check(
        "platform strip mentions the live domain",
        "iqra.useclasspilot.com" in page.get_by_test_id("landing-platform-strip").inner_text(),
    )
    page.get_by_test_id("landing-platform-install").click()
    page.wait_for_timeout(500)
    check("platform install opens modal", page.get_by_test_id("install-modal").count() == 1)
    page.get_by_test_id("install-close").click()
    page.wait_for_timeout(300)

    # Feature highlights
    landing_scroll_to(page, el_id="features", offset=-20)
    page.get_by_test_id("feature-exam").get_by_role("tab", name="TOPIK II").click()
    page.wait_for_timeout(300)
    check("exam preview switches track", "214" in page.get_by_test_id("feature-exam").inner_text())
    page.get_by_test_id("feature-ai").get_by_role("button", name="Audio", exact=True).click()
    page.wait_for_timeout(250)
    check("AI preview switches mode", "koreys ovozida" in page.get_by_test_id("feature-ai").inner_text())
    page.get_by_test_id("feature-jamoa").get_by_role("button", name="Javohir hikoyasi").click()
    page.wait_for_timeout(250)
    check("Jamoa preview switches story", "214 ball" in page.get_by_test_id("feature-jamoa").inner_text())
    page.get_by_test_id("feature-cert-check").click()
    page.wait_for_timeout(250)
    check("QR cert live-check toggles", "Tasdiqlangan ✓" in page.get_by_test_id("feature-cert").inner_text())
    # the same tap opens the public verification preview sheet (no login)
    page.get_by_test_id("qr-preview-close").click()
    page.wait_for_timeout(350)

    # Trust callout + footer
    landing_scroll_to(page, testid="landing-privacy", offset=-20)
    page.wait_for_timeout(500)
    trust = page.get_by_test_id("landing-privacy").inner_text()
    check("trust callout privacy", "Shaxsiy ma’lumotlar himoyasi" in trust and "100%" in trust and "AES-256-GCM" in trust, trust[:160])
    check("trust callout memory", "1 GB" in trust and "Shaxsiy xotira" in trust)
    landing_scroll_to(page, testid="landing-footer", offset=-450)
    foot = page.get_by_test_id("landing-footer").inner_text()
    check("official Iqra footer", "Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi" in foot and "socinet.go.kr" in foot and "© 2026 Iqra" in foot)

    # Auth gate: Bepul boshlash → sign-up mode, back link
    page.evaluate("document.getElementById('landing-scroll').scrollTo(0,0)")
    page.wait_for_timeout(400)
    page.get_by_test_id("landing-start").click()
    page.wait_for_timeout(500)
    check("Bepul boshlash opens sign-up", page.get_by_test_id("auth-name").count() == 1)
    check("auth back link", page.get_by_test_id("auth-back").count() == 1)
    auth_text = page.locator(".appframe").inner_text()
    check("auth shows Iqra brand", "Iqra" in auth_text and "Koreys tili · KIIP & TOPIK" in auth_text)
    page.get_by_test_id("auth-back").click()
    page.wait_for_timeout(450)
    check("back returns to landing", page.get_by_test_id("landing").count() == 1)
    page.get_by_test_id("landing-signin").click()
    page.wait_for_timeout(500)
    check("Kirish opens sign-in", page.get_by_test_id("auth-email").count() == 1 and page.get_by_test_id("auth-name").count() == 0)
    page.get_by_test_id("auth-back").click()
    page.wait_for_timeout(400)

    # Service worker registration on the live origin
    sw = page.evaluate(
        """async () => {
            if (!('serviceWorker' in navigator)) return 'unsupported';
            try {
                const reg = await Promise.race([
                    navigator.serviceWorker.ready.then(r => r.active && r.active.scriptURL),
                    new Promise(res => setTimeout(() => res('timeout'), 8000)),
                ]);
                const regs = await navigator.serviceWorker.getRegistrations();
                return JSON.stringify({ ready: reg, count: regs.length, scope: regs[0] && regs[0].scope });
            } catch (e) { return 'error:' + e; }
        }"""
    )
    check("service worker registered", "/sw.js" in str(sw) and '"count":1' in str(sw), str(sw))
    ctx.close()

    # Referral banner context
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, user_agent=IPHONE_UA)
    p2 = ctx.new_page()
    attach(p2)
    p2.goto(BASE + "?ref=v8team", wait_until="load")
    p2.wait_for_timeout(1800)
    banner = p2.get_by_test_id("landing-referral")
    check("referral banner on landing", banner.count() == 1 and "+25 AI kredit" in banner.inner_text())
    ctx.close()


def run_desktop(browser):
    print("\n— Desktop 1280×800 (logged out)")
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2000)
    check("desktop landing visible", page.get_by_test_id("landing").count() == 1)
    check("desktop nav anchors", page.locator("header nav a").count() == 3)
    shot(page, "02-landing-desktop.png")

    page.get_by_test_id("landing-install").click()
    page.wait_for_timeout(600)
    check("desktop install modal", page.get_by_test_id("install-modal").count() == 1)
    modal_txt = page.get_by_test_id("install-modal").inner_text()
    check("desktop modal has steps", page.get_by_test_id("install-step-1").count() == 1 or page.get_by_test_id("install-prompt").count() == 1, modal_txt[:120])
    page.get_by_test_id("install-close").click()
    page.wait_for_timeout(300)

    landing_scroll_to(page, el_id="stats", offset=-10)
    page.wait_for_timeout(800)
    stats = page.get_by_test_id("landing-stats").inner_text()
    check("desktop counters complete", "100 ball" in stats and "AES-256-GCM" in stats, stats.replace("\n", " | ")[:180])

    landing_scroll_to(page, el_id="features", offset=-20)
    page.get_by_test_id("feature-exam").get_by_role("tab", name="TOPIK I", exact=True).click()
    page.wait_for_timeout(250)
    check("desktop exam preview interactive", "168" in page.get_by_test_id("feature-exam").inner_text())
    ctx.close()


def run_logged_in(browser):
    if not TOKEN:
        print("\n— skipped logged-in checks (no .dev-session token)")
        return
    print("\n— Logged-in mobile (demo session): settings, certificates, branding")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
        user_agent=IPHONE_UA,
    )
    ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {TOKEN!r})")
    page = ctx.new_page()
    attach(page)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(3200)
    check(
        "signed-in app opens (no landing)",
        page.get_by_test_id("landing").count() == 0
        and (page.get_by_test_id("tabbar").count() == 1 or page.get_by_test_id("onboarding").count() == 1),
    )
    # A demo account may not have a placement result yet: answer the 5-question placement test.
    if page.get_by_test_id("onboarding").count():
        for _ in range(6):
            if page.get_by_test_id("onboarding-result").count():
                break
            page.get_by_test_id("onboarding-option").first.click()
            page.wait_for_timeout(220)
            if page.get_by_test_id("onboarding-next").count():
                page.get_by_test_id("onboarding-next").click()
                page.wait_for_timeout(350)
            else:
                break
        page.wait_for_timeout(600)
        if page.get_by_test_id("onboarding-start").count():
            page.get_by_test_id("onboarding-start").click()
        page.wait_for_timeout(2400)
    check("app chrome after sign-in", page.get_by_test_id("tabbar").count() == 1)
    body = page.locator("body").inner_text()
    check("in-app brand Iqra", "Iqra" in body)
    check("no norasmiy wording in app", "norasmiy" not in body.lower() and "norasmіy" not in body.lower() and "unofficial" not in body.lower())

    # Settings: Profil va sozlamalar + install entry
    page.get_by_test_id("open-settings").click()
    page.wait_for_timeout(900)
    settings = page.get_by_test_id("settings")
    check("settings opens", settings.count() == 1)
    st_txt = settings.inner_text()
    check("settings brand Iqra", "Iqra" in st_txt and "norasmiy" not in st_txt.lower())
    check("settings install section", page.get_by_test_id("settings-install").count() == 1 and "Ilovani o‘rnatish" in st_txt)
    page.get_by_test_id("settings-install").click()
    page.wait_for_timeout(600)
    check("settings install opens modal", page.get_by_test_id("install-modal").count() == 1)
    page.get_by_test_id("install-close").click()
    page.wait_for_timeout(350)
    page.get_by_test_id("settings").get_by_label("Yopish").click()
    page.wait_for_timeout(500)

    # Natija → certificates
    page.get_by_test_id("tabbar").locator("button").nth(3).click()
    page.wait_for_timeout(1000)
    page.evaluate("() => { const m = document.querySelector('#main'); if (m) m.scrollTop = m.scrollHeight * 0.4; }")
    page.wait_for_timeout(700)
    cert_cards = page.get_by_test_id("certificate-card")
    check("certificate card exists for demo account", cert_cards.count() >= 1, f"count={cert_cards.count()}")
    if cert_cards.count():
        ct = cert_cards.first.inner_text()
        check("certificate badge IQRA RASMIY SERTIFIKATI", "IQRA RASMIY SERTIFIKATI" in ct)
        check("certificate platform line", "Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi" in ct)
        check("certificate card no norasmiy", "norasmiy" not in ct.lower())
    natija = page.locator("#main").inner_text()
    check("Natija screen no norasmiy", "norasmiy" not in natija.lower() and "unofficial" not in natija.lower())
    ctx.close()


def run_cert(browser):
    if not CERT:
        print("\n— skipped public certificate page (no .v8cert)")
        return
    print("\n— Public certificate verification page")
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPHONE_UA)
    page = ctx.new_page()
    attach(page)
    page.goto(BASE + "?cert=" + CERT, wait_until="load")
    page.wait_for_timeout(2400)
    check("cert verify page", page.get_by_test_id("cert-verify-page").count() == 1)
    txt = page.locator("body").inner_text()
    check("public page badge IQRA RASMIY SERTIFIKATI", "IQRA RASMIY SERTIFIKATI" in txt)
    check("public page issuer Iqra", "Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi" in txt, txt[:200])
    check("public page factual line", "Iqra platformasida tasdiqlangan o‘quv sertifikati" in txt)
    check("public page no norasmiy", "norasmiy" not in txt.lower())
    check("public page QR rendered", page.locator("[data-testid=certificate-card] svg").count() >= 1)
    shot(page, "04-cert-iqra.png")
    ctx.close()


with sync_playwright() as pw:
    run_http()
    browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    run_mobile(browser)
    run_desktop(browser)
    run_logged_in(browser)
    run_cert(browser)
    browser.close()

print("\n--- console/page errors ---")
for e in errors:
    print(e)
passed = sum(1 for _, ok in checks if ok)
print(f"\n{passed}/{len(checks)} checks passed, {len(errors)} errors")
if errors or passed != len(checks):
    raise SystemExit(1)
