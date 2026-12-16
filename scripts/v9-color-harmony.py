"""Live check of the v9 colour-harmony / sample-name / public-install pass on iqra.useclasspilot.com.

    python3 scripts/v9-color-harmony.py

Logged out, at 390×844 (iPhone Safari UA) and 1280×800, against the live deployment:

  · the Landing header and footer show the midnight-navy badge with the luminous emblem (not a
    stark white box), and the deployed bundle carries the luminous logo;
  · «Samarqanddan Koreyaga · Ilhom» paints the midnight-navy → turquoise → gold gradient with
    frosted glass cards (`rgba(255,255,255,0.04)` + `rgba(255,255,255,0.1)` border), gold #EAB308
    kicker — no cream `#FBF6EC`;
  · the sample QR certificate shows «Aziza Karimova» and the bundle has zero «Ali Muhammad» /
    «Akhliyor» / `.ali_kr`;
  · every «Ilovani o‘rnatish» button (top bar, hero, platform strip, footer) opens the install
    modal without leaving the landing, the iOS guide carries the 1-tap «Havolani nusxalash»
    button that copies https://iqra.useclasspilot.com, and «QR ni tekshirish» opens the public
    verification preview with no account;
  · zero console/page errors and zero horizontal overflow.

Screenshots: screenshots/v9/18-color-harmony-hero.png, 18b-…-dark.png, 19-color-harmony-ilhom.png,
19b-color-harmony-ilhom-desktop.png, 20-public-qr-verify.png, 20b-public-install-copy-ios.png.
"""
import os
import re
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
ROOT = "/workspace/work/kiip-uzbek-prep"
V9 = os.path.join(ROOT, "screenshots", "v9")
os.makedirs(V9, exist_ok=True)
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
IPHONE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)
SITE_URL = "https://iqra.useclasspilot.com"

errors: list[str] = []
checks: list[tuple[str, bool]] = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.status, r.headers.get("content-type", ""), r.read()


def local_js_name() -> str:
    html = open(os.path.join(ROOT, "dist", "index.html"), encoding="utf-8").read()
    m = re.search(r"assets/index-[A-Za-z0-9_-]+\.js", html)
    return m.group(0) if m else ""


def wait_for_deploy():
    """The deploy is live when the served HTML references the same bundle as dist/."""
    want = local_js_name()
    check("local dist bundle found", bool(want), want)
    for i in range(45):
        try:
            _, _, body = get(BASE)
            html = body.decode("utf-8", "replace")
            if want and want in html:
                check("live HTML serves the new bundle", True, f"{want} (after {i + 1}s)")
                return
        except Exception:  # noqa: BLE001
            pass
        time.sleep(2)
    check("live HTML serves the new bundle", False, f"expected {want}")


def http_checks():
    print("\n— HTTP: luminous emblem asset and bundle strings")
    try:
        status, ctype, raw = get(BASE + "iqra-logo-luminous.png")
        check("GET /iqra-logo-luminous.png → 200 image/png", status == 200 and "image/png" in ctype and len(raw) > 1000, f"{status} {ctype} {len(raw)}B")
    except Exception as e:  # noqa: BLE001
        check("GET /iqra-logo-luminous.png", False, str(e))

    _, _, body = get(BASE)
    html = body.decode("utf-8", "replace")
    m = re.search(r"assets/index-[A-Za-z0-9_-]+\.js", html)
    if not m:
        check("bundle referenced by live HTML", False)
        return
    status, _, js = get(BASE + m.group(0))
    text = js.decode("utf-8", "replace")
    check("live bundle 200", status == 200 and len(text) > 100_000, f"{status} {len(text)}B")
    check("bundle carries the sample name «Aziza Karimova»", "Aziza Karimova" in text)
    check("bundle has 0 «Ali Muhammad»", "Ali Muhammad" not in text)
    check("bundle has 0 «Akhliyor» (any case)", "akhliyor" not in text.lower())
    check("bundle has 0 `.ali_kr` sample handle", "ali_kr" not in text)
    check("bundle references the luminous emblem", "iqra-logo-luminous.png" in text)
    check("bundle carries the copy-link button label", "Havolani nusxalash" in text)


def logo_style(page, selector):
    return page.evaluate(
        """(sel) => {
            const root = document.querySelector(sel)
            if (!root) return null
            const badge = root.querySelector(':scope > div')
            const img = root.querySelector('img')
            const cs = badge ? getComputedStyle(badge) : null
            return {
              tone: root.getAttribute('data-logo-tone'),
              bgColor: cs ? cs.backgroundColor : null,
              bgImage: cs ? cs.backgroundImage.slice(0, 160) : null,
              borderColor: cs ? cs.borderColor : null,
              imgSrc: img ? img.getAttribute('src') : null,
              natural: img ? img.naturalWidth : 0,
            }
        }""",
        selector,
    )


def check_dark_logo(page, label, selector):
    st = logo_style(page, selector)
    ok_tone = bool(st) and st["tone"] == "dark"
    check(f"{label}: badge uses the dark tone", ok_tone, str(st and st["tone"]))
    if not st:
        return
    check(
        f"{label}: badge is navy glass, not a white box",
        st["bgColor"] not in ("rgb(255, 255, 255)", "rgba(255, 255, 255, 1)") and "radial-gradient" in (st["bgImage"] or ""),
        f"bg={st['bgColor']} image={(st['bgImage'] or '')[:70]}",
    )
    check(f"{label}: luminous emblem loaded", "iqra-logo-luminous.png" in (st["imgSrc"] or "") and st["natural"] > 0, f"{st['imgSrc']} natural={st['natural']}")


def ilhom_style(page):
    return page.evaluate(
        """() => {
            const s = document.querySelector('[data-testid="landing-ilhom"]')
            if (!s) return null
            const cs = getComputedStyle(s)
            const card = s.querySelector('[data-testid="ilhom-card-1"]')
            const ccs = card ? getComputedStyle(card) : null
            const kicker = s.querySelector('p')
            const kcs = kicker ? getComputedStyle(kicker) : null
            return {
              bgImage: cs.backgroundImage,
              bgColor: cs.backgroundColor,
              cardBg: ccs ? ccs.backgroundColor : null,
              cardBorder: ccs ? ccs.borderColor : null,
              cardRadius: ccs ? ccs.borderRadius : null,
              kickerColor: kcs ? kcs.color : null,
              text: s.innerText.slice(0, 400),
            }
        }"""
    )


def check_ilhom(page, label):
    st = ilhom_style(page)
    check(f"{label}: Ilhom section present", bool(st))
    if not st:
        return
    bg = st["bgImage"] or ""
    check(
        f"{label}: midnight-navy gradient (#060E24 → #09193D → #050C1F)",
        "linear-gradient" in bg and "rgb(6, 14, 36)" in bg and "rgb(9, 25, 61)" in bg and "rgb(5, 12, 31)" in bg,
        bg[:150],
    )
    check(
        f"{label}: no cream #FBF6EC background",
        "rgb(251, 246, 236)" not in bg and st["bgColor"] != "rgb(251, 246, 236)",
        f"bgColor={st['bgColor']}",
    )
    check(
        f"{label}: frosted glass card (white 4% + white 10% border)",
        st["cardBg"] == "rgba(255, 255, 255, 0.04)" and "255, 255, 255, 0.1" in (st["cardBorder"] or ""),
        f"bg={st['cardBg']} border={st['cardBorder']}",
    )
    check(f"{label}: gold #EAB308 kicker", st["kickerColor"] == "rgb(234, 179, 8)", str(st["kickerColor"]))
    low = st["text"].lower()
    check(
        f"{label}: Ilhom copy intact",
        "samarqanddan koreyaga" in low and "bir varaq meros" in low,
        st["text"].replace("\n", " | ")[:90],
    )


def check_names(page, label):
    text = page.evaluate("() => document.body.textContent || ''")
    check(f"{label}: sample certificate shows «Aziza Karimova»", "Aziza Karimova" in text)
    check(f"{label}: 0 «Ali Muhammad» on the page", "Ali Muhammad" not in text)
    check(f"{label}: 0 «Akhliyor» on the page", "akhliyor" not in text.lower())
    check(f"{label}: sample handle is .aziza", ".aziza" in text and "ali_kr" not in text)


def no_overflow(page, label):
    w = page.evaluate(
        """() => {
            const scroll = document.getElementById('landing-scroll')
            return {
              doc: document.documentElement.scrollWidth,
              win: window.innerWidth,
              box: scroll ? scroll.scrollWidth : 0,
              boxW: scroll ? scroll.clientWidth : 0,
            }
        }"""
    )
    check(
        f"{label}: no horizontal overflow",
        w["doc"] <= w["win"] + 1 and w["box"] <= w["boxW"] + 1,
        f"doc {w['doc']}/{w['win']}, landing {w['box']}/{w['boxW']}",
    )


def no_auth(page, label, step):
    check(f"{label}: {step} — still on Landing, no Auth redirect", page.get_by_test_id("landing").count() == 1 and page.get_by_test_id("auth-legal").count() == 0)


def close_modal(page):
    page.get_by_test_id("install-close").click()
    page.wait_for_timeout(400)


def mobile_pass(browser):
    print("\n— Mobile 390×844 (iPhone Safari UA, logged out)")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        user_agent=IPHONE_UA,
        reduced_motion="reduce",
        permissions=["clipboard-read", "clipboard-write"],
    )
    page = ctx.new_page()
    attach(page, "390")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2400)

    check("landing renders logged out", page.get_by_test_id("landing").count() == 1)
    check("no Auth screen on first visit", page.get_by_test_id("auth-legal").count() == 0)

    # 18 · hero + header in the default (Day) theme
    page.screenshot(path=os.path.join(V9, "18-color-harmony-hero.png"))

    check_dark_logo(page, "header logo", '[data-testid="landing"] > header [data-logo-tone]')
    check_dark_logo(page, "footer logo", '[data-testid="landing-footer"] [data-logo-tone]')
    hero_logo = logo_style(page, '[data-testid="hero-preview"] [data-logo-tone]')
    check("hero preview card logo stays light on the white card", bool(hero_logo) and hero_logo["tone"] == "light" and "iqra-logo.png" in (hero_logo["imgSrc"] or ""), str(hero_logo and (hero_logo["tone"], hero_logo["imgSrc"])))
    check(
        "all emblem images rendered",
        page.evaluate("() => [...document.querySelectorAll('img')].filter(i => i.src.includes('iqra-logo')).every(i => i.complete && i.naturalWidth > 0)"),
    )

    check_names(page, "390")
    check_ilhom(page, "390")
    no_overflow(page, "390 (top)")

    # 19 · Ilhom section in view
    page.get_by_test_id("landing-ilhom").scroll_into_view_if_needed()
    page.wait_for_timeout(700)
    no_overflow(page, "390 (ilhom)")
    page.screenshot(path=os.path.join(V9, "19-color-harmony-ilhom.png"))

    # dark theme mirror of the user's phone
    page.get_by_test_id("landing-theme-toggle").click()
    page.wait_for_timeout(500)
    page.locator("#landing-scroll").evaluate("el => el.scrollTo(0, 0)")
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(V9, "18b-color-harmony-hero-dark.png"))
    check_dark_logo(page, "header logo (Night)", '[data-testid="landing"] > header [data-logo-tone]')
    check_ilhom(page, "390 Night")
    page.get_by_test_id("landing-ilhom").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(V9, "19c-color-harmony-ilhom-dark.png"))

    # ── every «Ilovani o‘rnatish» button opens the install modal, logged out ──
    page.locator("#landing-scroll").evaluate("el => el.scrollTo(0, 0)")
    page.wait_for_timeout(400)

    page.get_by_test_id("landing-install").click()
    page.wait_for_timeout(600)
    check("top-bar install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    no_auth(page, "390", "top-bar install")
    check("iOS guide shows the 2 Safari steps", page.get_by_test_id("install-step-1").count() == 1 and page.get_by_test_id("install-step-2").count() == 1)
    check("iOS guide offers the 1-tap copy-link button", page.get_by_test_id("install-copy-link").count() == 1)
    page.screenshot(path=os.path.join(V9, "20b-public-install-copy-ios.png"))
    page.get_by_test_id("install-copy-link").click()
    page.wait_for_timeout(500)
    check("copy-link confirms with a status line", page.get_by_test_id("install-copy-done").count() == 1)
    try:
        clip = page.evaluate("() => navigator.clipboard.readText()")
        check("clipboard holds https://iqra.useclasspilot.com", clip.strip() == SITE_URL, clip[:60])
    except Exception as e:  # noqa: BLE001
        check("clipboard holds https://iqra.useclasspilot.com", False, str(e)[:80])
    close_modal(page)
    check("install modal closes", page.get_by_test_id("install-modal").count() == 0)

    page.get_by_test_id("landing-download").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.get_by_test_id("landing-download").click()
    page.wait_for_timeout(600)
    check("hero install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    no_auth(page, "390", "hero install")
    close_modal(page)

    page.get_by_test_id("landing-platform-install").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.get_by_test_id("landing-platform-install").click()
    page.wait_for_timeout(600)
    check("platform-strip install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    no_auth(page, "390", "platform install")
    close_modal(page)

    page.get_by_test_id("footer-install").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.get_by_test_id("footer-install").click()
    page.wait_for_timeout(600)
    check("footer install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    no_auth(page, "390", "footer install")
    close_modal(page)

    # ── «QR ni tekshirish» opens the public verification preview, logged out ──
    page.get_by_test_id("feature-cert-check").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.get_by_test_id("feature-cert-check").click()
    page.wait_for_timeout(700)
    sheet = page.get_by_test_id("qr-preview-sheet")
    check("QR check opens the verification preview", sheet.count() == 1)
    no_auth(page, "390", "QR ni tekshirish")
    if sheet.count() == 1:
        st = sheet.inner_text()
        check("QR preview says «Tasdiqlangan sertifikat ✓»", "Tasdiqlangan sertifikat" in st)
        check("QR preview names «Aziza Karimova»", "Aziza Karimova" in st)
    check("inline QR pill flips to «Tasdiqlangan ✓»", "Tasdiqlangan ✓" in page.get_by_test_id("feature-cert").inner_text())
    page.screenshot(path=os.path.join(V9, "20-public-qr-verify.png"))
    page.get_by_test_id("qr-preview-close").click()
    page.wait_for_timeout(600)
    check("QR preview closes", page.get_by_test_id("qr-preview-sheet").count() == 0)

    ctx.close()


def desktop_pass(browser):
    print("\n— Desktop 1280×800 (logged out)")
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1, reduced_motion="reduce")
    page = ctx.new_page()
    attach(page, "1280")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2400)

    check("desktop landing renders logged out", page.get_by_test_id("landing").count() == 1)
    check_dark_logo(page, "desktop header logo", '[data-testid="landing"] > header [data-logo-tone]')
    check_dark_logo(page, "desktop footer logo", '[data-testid="landing-footer"] [data-logo-tone]')
    check_names(page, "1280")
    check_ilhom(page, "1280")
    no_overflow(page, "1280")

    ilhom = page.get_by_test_id("landing-ilhom")
    ilhom.scroll_into_view_if_needed()
    page.wait_for_timeout(600)
    ilhom.screenshot(path=os.path.join(V9, "19b-color-harmony-ilhom-desktop.png"))
    page.locator("#landing-scroll").evaluate("el => el.scrollTo(0, 0)")
    page.wait_for_timeout(400)

    page.get_by_test_id("landing-install").click()
    page.wait_for_timeout(500)
    check("desktop top-bar install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    no_auth(page, "1280", "top-bar install")
    close_modal(page)

    page.get_by_test_id("landing-download").click()
    page.wait_for_timeout(500)
    check("desktop hero install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    no_auth(page, "1280", "hero install")
    close_modal(page)

    page.get_by_test_id("landing-platform-install").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.get_by_test_id("landing-platform-install").click()
    page.wait_for_timeout(500)
    check("desktop platform install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    close_modal(page)

    page.get_by_test_id("footer-install").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.get_by_test_id("footer-install").click()
    page.wait_for_timeout(500)
    check("desktop footer install opens the modal", page.get_by_test_id("install-modal").count() == 1)
    close_modal(page)

    page.get_by_test_id("feature-cert-check").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.get_by_test_id("feature-cert-check").click()
    page.wait_for_timeout(600)
    check("desktop QR check opens the verification preview", page.get_by_test_id("qr-preview-sheet").count() == 1)
    no_auth(page, "1280", "QR ni tekshirish")
    page.get_by_test_id("qr-preview-close").click()
    page.wait_for_timeout(500)
    ctx.close()


def main():
    wait_for_deploy()
    http_checks()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        mobile_pass(browser)
        desktop_pass(browser)
        browser.close()

    print("\n--- console/page errors ---")
    for e in errors:
        print(e)
    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} checks passed, {len(errors)} errors")
    return 0 if errors == [] and passed == len(checks) else 1


if __name__ == "__main__":
    sys.exit(main())
