#!/usr/bin/env python3
"""Live verification of the v10 polish pass on https://iqra.useclasspilot.com.

    python3 scripts/v10-shots.py

Checks, logged out at 390×844 and 1280×800 and signed in (temporary session in `.dev-session`):

  · the Landing header logo is the bright jewel badge (`iqra-logo.png` on a white → ice gradient
    inside a turquoise → gold conic rim with an outer glow) and stands out against the navy header;
  · «O‘ZBEKISTONDAN KOREYAGA · ILHOM» covers the whole country (Xorazm, Toshkent, Farg‘ona,
    Buxoro, Samarqand — Ibn Sino, Ulug‘bek, Navoiy — and Seoul, Busan, Incheon, Daejeon);
  · the certificate is tall and ceremonial with a girih mosaic frame (4 patterned bands + 4 corner
    rosettes), a 132 px QR, an animated gold seal and a diagonal sheen sweep (sheen gone under
    reduced motion);
  · Jamoa shows real learners only: the signed-in feed has no Dilnoza / Javohir / Sevinch / Aziz,
    the welcome empty state appears with + Hikoya / + Post and `.handle` search, the user's real
    "Salom" post is kept, and the old demo handle no longer resolves;
  · zero console/page errors and zero horizontal overflow everywhere.

Screenshots: screenshots/v9/21-hero-logo-pop.png, 22-uzb-wide-ilhom.png,
23-mosaic-certificate.png, 24-jamoa-no-demo.png.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V9 = os.path.join(ROOT, "screenshots", "v9")
TMP = "/workspace/tmp/iqra-live"
os.makedirs(V9, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
IPHONE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)

errors: list[str] = []
checks: list[tuple[str, bool]] = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def http(url, headers=None):
    merged = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"}
    merged.update(headers or {})
    req = urllib.request.Request(url, headers=merged)
    try:
        with urllib.request.urlopen(req, timeout=25) as res:
            return res.status, res.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def norm(s: str) -> str:
    return s.replace("‘", "'").replace("’", "'").replace("ʻ", "'").replace("ʼ", "'").lower()


def no_overflow(page, label):
    w = page.evaluate(
        """() => {
            const sc = document.getElementById('landing-scroll');
            return {doc: document.documentElement.scrollWidth, win: window.innerWidth,
                    box: sc ? sc.scrollWidth : 0, boxW: sc ? sc.clientWidth : 0};
        }"""
    )
    check(
        f"{label}: no horizontal overflow",
        w["doc"] <= w["win"] + 1 and (w["box"] <= w["boxW"] + 1),
        f"doc {w['doc']}/{w['win']} box {w['box']}/{w['boxW']}",
    )


def scroll_to(page, testid, offset=66):
    page.evaluate(
        """([id, off]) => {
            const el = document.querySelector(`[data-testid="${id}"]`);
            const sc = document.getElementById('landing-scroll');
            if (!el || !sc) return;
            const top = el.getBoundingClientRect().top + sc.scrollTop - off;
            sc.scrollTo({ top, behavior: 'instant' });
        }""",
        [testid, offset],
    )
    page.wait_for_timeout(550)


HEADER_LOGO_JS = """() => {
    const root = document.querySelector('[data-testid="landing"] > header [data-logo-tone]');
    if (!root) return null;
    const badge = root.querySelector(':scope > div');
    const inner = badge ? badge.querySelector(':scope > div') : null;
    const img = root.querySelector('img');
    const cs = badge ? getComputedStyle(badge) : null;
    const ics = inner ? getComputedStyle(inner) : null;
    return {
        tone: root.getAttribute('data-logo-tone'),
        size: root.getBoundingClientRect().width,
        imgSrc: img ? img.getAttribute('src') : '',
        badgeBg: cs ? cs.backgroundImage : '',
        badgeShadow: cs ? cs.boxShadow : '',
        innerBg: ics ? ics.backgroundImage : '',
    };
}"""


def check_logo(page, label):
    st = page.evaluate(HEADER_LOGO_JS)
    check(f"{label}: header logo present", bool(st))
    if not st:
        return
    check(f"{label}: dark jewel tone", st["tone"] == "dark", str(st["tone"]))
    check(f"{label}: full-colour emblem on the ice badge", "iqra-logo.png" in st["imgSrc"], st["imgSrc"])
    check(
        f"{label}: turquoise → gold conic rim",
        "conic-gradient" in st["badgeBg"] and "rgb(95, 224, 207)" in st["badgeBg"] and "rgb(241, 210, 122)" in st["badgeBg"],
        st["badgeBg"][:110],
    )
    check(
        f"{label}: bright white → ice → mint badge fill",
        "rgb(255, 255, 255)" in st["innerBg"] and "rgb(234, 246, 255)" in st["innerBg"] and "rgb(215, 245, 240)" in st["innerBg"],
        st["innerBg"][:140],
    )
    check(
        f"{label}: outer glow distinguishes it from the navy header",
        "rgba(95, 224, 207" in st["badgeShadow"] and "rgba(232, 197, 107" in st["badgeShadow"],
        st["badgeShadow"][:140],
    )
    return st


def check_ilhom_text(page, label):
    text = norm(page.evaluate("() => document.querySelector('[data-testid=\"landing-ilhom\"]')?.innerText || ''"))
    check(f"{label}: kicker is O‘ZBEKISTONDAN KOREYAGA · ILHOM", "o'zbekistondan koreyaga" in text and "ilhom" in text)
    check(f"{label}: old Samarqand-only kicker is gone", "samarqanddan koreyaga" not in text)
    for word in ["xiva", "xorazm", "al-xorazmiy", "toshkent", "farg'ona", "marg'ilon", "rishton", "buxoro", "samarqand",
                 "ibn sino", "ulug'bek", "navoiy", "seul", "busan", "incheon", "daejeon"]:
        check(f"{label}: Ilhom covers «{word}»", word in text)
    return text


CERT_STATS_JS = """(sel) => {
    const card = document.querySelector(sel);
    if (!card) return null;
    const r = card.getBoundingClientRect();
    const patternCount = card.querySelectorAll('svg pattern').length;
    const cornerCount = [...card.querySelectorAll('svg')].filter(s => s.getAttribute('viewBox') === '0 0 48 48').length;
    const qr = card.querySelector('svg[viewBox]');
    const qrs = [...card.querySelectorAll('svg')].filter(s => (s.getAttribute('height') || '') === '132' || s.getAttribute('width') === '132');
    const sheen = card.querySelector('[data-testid="cert-sheen"]');
    const seal = card.querySelector('[data-testid="cert-seal"]');
    return {
        w: r.width, h: r.height,
        patterns: patternCount, corners: cornerCount, qr132: qrs.length,
        sheen: Boolean(sheen), seal: Boolean(seal),
        sheenX: sheen ? sheen.getBoundingClientRect().x : null,
        text: card.innerText,
    };
}"""


def mobile_landing(browser):
    print("\n— Mobile 390×844 (logged out, motion on)")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        user_agent=IPHONE_UA,
    )
    page = ctx.new_page()
    attach(page, "390")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2600)

    check("landing renders logged out", page.get_by_test_id("landing").count() == 1)
    st = check_logo(page, "390")
    print("   logo stats:", json.dumps(st, ensure_ascii=False)[:300] if st else None)
    no_overflow(page, "390 top")

    # 21 · hero + header logo pop
    page.screenshot(path=os.path.join(V9, "21-hero-logo-pop.png"))
    page.locator('[data-testid="landing"] > header').screenshot(path=os.path.join(TMP, "header-390.png"))

    # 22 · Uzbekistan-wide Ilhom
    scroll_to(page, "landing-ilhom", 62)
    page.wait_for_timeout(600)
    no_overflow(page, "390 ilhom")
    check_ilhom_text(page, "390")
    page.screenshot(path=os.path.join(V9, "22-uzb-wide-ilhom.png"))

    # certificate in the feature card
    scroll_to(page, "feature-cert-preview", 140)
    page.wait_for_timeout(400)
    inline = page.evaluate(CERT_STATS_JS, '[data-testid="feature-cert-preview"] [data-testid="certificate-card"]')
    check("390: inline certificate is tall & ceremonial", bool(inline) and inline["h"] >= 520, str(inline and (round(inline["w"]), round(inline["h"]))))
    check("390: inline certificate has 4 girih mosaic bands", bool(inline) and inline["patterns"] >= 4, str(inline and inline["patterns"]))
    check("390: inline certificate has 4 corner rosettes", bool(inline) and inline["corners"] >= 4, str(inline and inline["corners"]))
    check("390: inline certificate has the 132 px QR", bool(inline) and inline["qr132"] >= 1, str(inline and inline["qr132"]))
    check("390: inline certificate has the animated gold seal", bool(inline) and inline["seal"])
    check("390: inline certificate has the sheen sweep (motion on)", bool(inline) and inline["sheen"])

    # 23 · open the QR preview sheet and inspect the certificate there
    page.get_by_test_id("feature-cert-check").click()
    page.wait_for_timeout(900)
    sheet = page.get_by_test_id("qr-preview-sheet")
    check("390: QR preview sheet opens", sheet.count() == 1)
    if sheet.count() == 1:
        st_text = norm(sheet.inner_text())
        check("390: sheet says «Tasdiqlangan sertifikat»", "tasdiqlangan sertifikat" in st_text)
        check("390: sheet names «Aziza Karimova»", "aziza karimova" in st_text)
        check("390: sheet has the live-check block", "jonli tekshiruv" in st_text and "rasmiy tasdiq" in st_text)
        cert = page.evaluate(CERT_STATS_JS, '[data-testid="qr-preview-sheet"] [data-testid="certificate-card"]')
        check("390: sheet certificate is large & taller than before", bool(cert) and cert["w"] >= 330 and cert["h"] >= 600, str(cert and (round(cert["w"]), round(cert["h"]))))
        check("390: sheet certificate mosaic frame", bool(cert) and cert["patterns"] >= 4 and cert["corners"] >= 4 and cert["qr132"] >= 1)
        check("390: sheet certificate has sheen + animated seal", bool(cert) and cert["sheen"] and cert["seal"])
        # the sheen is actually moving
        x0 = page.evaluate("() => document.querySelector('[data-testid=\"qr-preview-sheet\"] [data-testid=\"cert-sheen\"]')?.getBoundingClientRect().x")
        page.wait_for_timeout(450)
        x1 = page.evaluate("() => document.querySelector('[data-testid=\"qr-preview-sheet\"] [data-testid=\"cert-sheen\"]')?.getBoundingClientRect().x")
        check("390: diagonal sheen sweep is in motion", x0 is not None and x1 is not None and abs(x1 - x0) > 1, f"x {x0} → {x1}")
        no_overflow(page, "390 sheet")
        page.screenshot(path=os.path.join(V9, "23-mosaic-certificate.png"))
        sheet.screenshot(path=os.path.join(TMP, "sheet-390.png"))
    page.get_by_test_id("qr-preview-close").click()
    page.wait_for_timeout(500)
    check("390: QR preview closes", page.get_by_test_id("qr-preview-sheet").count() == 0)

    ctx.close()


def reduced_motion_landing(browser):
    print("\n— Mobile 390×844 (reduced motion)")
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
        user_agent=IPHONE_UA, reduced_motion="reduce",
    )
    page = ctx.new_page()
    attach(page, "390-reduced")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2200)
    check_logo(page, "390 reduced")
    no_overflow(page, "390 reduced top")
    scroll_to(page, "feature-cert-preview", 140)
    page.wait_for_timeout(400)
    inline = page.evaluate(CERT_STATS_JS, '[data-testid="feature-cert-preview"] [data-testid="certificate-card"]')
    check("reduced motion: sheen is not rendered", bool(inline) and not inline["sheen"], str(inline and inline["sheen"]))
    check("reduced motion: seal is still shown (static)", bool(inline) and inline["seal"])
    page.get_by_test_id("feature-cert-check").click()
    page.wait_for_timeout(700)
    txt = norm(page.get_by_test_id("qr-preview-sheet").inner_text())
    check("reduced motion: QR preview opens with certificate", "tasdiqlangan sertifikat" in txt and "aziza karimova" in txt)
    ctx.close()


def desktop_landing(browser):
    print("\n— Desktop 1280×800 (logged out, motion on)")
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    page = ctx.new_page()
    attach(page, "1280")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2400)
    check("desktop landing renders", page.get_by_test_id("landing").count() == 1)
    check_logo(page, "1280")
    no_overflow(page, "1280 top")
    scroll_to(page, "landing-ilhom", 70)
    page.wait_for_timeout(500)
    check_ilhom_text(page, "1280")
    page.get_by_test_id("landing-ilhom").screenshot(path=os.path.join(TMP, "ilhom-1280.png"))
    page.get_by_test_id("feature-cert-check").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.get_by_test_id("feature-cert-check").click()
    page.wait_for_timeout(800)
    check("1280: QR preview sheet opens", page.get_by_test_id("qr-preview-sheet").count() == 1)
    cert = page.evaluate(CERT_STATS_JS, '[data-testid="qr-preview-sheet"] [data-testid="certificate-card"]')
    check("1280: sheet certificate is large with mosaic + sheen + seal", bool(cert) and cert["w"] >= 400 and cert["h"] >= 400 and cert["patterns"] >= 4 and cert["corners"] >= 4 and cert["sheen"] and cert["seal"], str(cert and (round(cert["w"]), round(cert["h"]))))
    no_overflow(page, "1280 sheet")
    page.screenshot(path=os.path.join(TMP, "sheet-1280.png"))
    ctx.close()


def api_checks():
    print("\n— Live API: demo profiles gone, real rows intact")
    token_file = os.path.join(ROOT, ".dev-session")
    if not os.path.exists(token_file):
        check("signed-in API checks (no .dev-session)", False)
        return
    token = open(token_file).read().strip()
    auth = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

    status, raw = http(API + "/api/social/feed", auth)
    feed = json.loads(raw.decode("utf-8", "replace")) if raw else {}
    check("feed 200", status == 200 and feed.get("ok") is True, str(status))
    authors = [p.get("author", {}).get("name") for p in feed.get("posts", [])]
    handles = [p.get("author", {}).get("handle") for p in feed.get("posts", [])]
    stories = feed.get("stories", [])
    check("feed: zero demo stories", len(stories) == 0, f"stories={len(stories)} {[s.get('author', {}).get('name') for s in stories]}")
    bad = [n for n in authors if (n or "").strip() in {"Dilnoza", "Javohir", "Sevinch", "Aziz"}]
    check("feed: zero demo authors", not bad, str(authors))
    check("feed: no demo* handles", not any("dilnoza" in (h or "") or "javohir" in (h or "") or "sevinch" in (h or "") or "aziz_topik" in (h or "") for h in handles), str(handles))
    check("feed: real «Salom» post is preserved", any((p.get("body") or "").strip() == "Salom" for p in feed.get("posts", [])), str([p.get("body", "")[:20] for p in feed.get("posts", [])]))
    check("feed: no isDemo author", not any(p.get("author", {}).get("isDemo") for p in feed.get("posts", [])))

    status, raw = http(API + "/api/social/profile/dilnoza_kr", auth)
    check("demo handle .dilnoza_kr → 404", status == 404, str(status))
    status, raw = http(API + "/api/social/profile/javohir_k", auth)
    check("demo handle .javohir_k → 404", status == 404, str(status))
    status, raw = http(API + "/api/social/profile/uzbek", auth)
    check("real handle .uzbek → 200", status == 200, str(status))


def signed_in_jamoa(browser):
    print("\n— Signed in at 390×844: Jamoa has real learners only")
    token_file = os.path.join(ROOT, ".dev-session")
    if not os.path.exists(token_file):
        check("signed-in Jamoa pass (no .dev-session)", False)
        return
    token = open(token_file).read().strip()
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
        user_agent=IPHONE_UA,
    )
    ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
    page = ctx.new_page()
    attach(page, "jamoa-390")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2800)

    # Bugungi ilhom on Bugun: the daily cards now span the whole country
    ilhom_card = page.get_by_test_id("bugungi-ilhom")
    seen = []
    if ilhom_card.count():
        seen.append(norm(ilhom_card.inner_text()))
        for _ in range(9):
            btn = page.get_by_role("button", name="Boshqa ilhom")
            if not btn.count():
                break
            btn.first.click()
            page.wait_for_timeout(400)
            seen.append(norm(ilhom_card.inner_text()))
    blob = "\n".join(seen)
    check("Bugungi ilhom card present on Bugun", ilhom_card.count() == 1)
    for word in ["xorazm", "buxoro", "samarqand", "toshkent", "farg'ona", "andijon", "nukus"]:
        check(f"Bugungi ilhom daily cards cover «{word}»", word in blob, "" if word in blob else str(len(seen)) + " cards read")

    page.get_by_role("button", name="Jamoa").first.click()
    page.wait_for_timeout(2000)
    check("Jamoa screen opens", page.get_by_test_id("jamoa-feed").count() >= 0 and page.locator("h1:has-text('Jamoa'), p:has-text('Jamoa')").count() >= 1)
    page.wait_for_selector('[data-testid="jamoa-empty-real"], [data-testid="jamoa-feed"]', timeout=15000)
    page.wait_for_timeout(1200)

    body_text = page.evaluate("() => document.body.innerText || ''")
    low = norm(body_text)
    for name in ["dilnoza", "javohir", "sevinch", "aziz_topik", "aziz karimova"]:
        check(f"Jamoa: «{name}» is gone", name not in low)
    check("Jamoa: no demo label on the screen", "demo" not in low)

    empty = page.get_by_test_id("jamoa-empty-real")
    check("Jamoa: real-user empty state is shown", empty.count() == 1)
    if empty.count() == 1:
        et = norm(empty.inner_text())
        check("Jamoa: empty state speaks of your own stories & posts", "hozircha faqat sizning hikoya va postlaringiz" in et, et[:120])
        check("Jamoa: empty state invites via .handle", ".handle" in et and "taklif qiling" in et)
    check("Jamoa: + Hikoya button in empty state", page.get_by_test_id("empty-story-btn").count() == 1)
    check("Jamoa: + Post button in empty state", page.get_by_test_id("empty-post-btn").count() == 1)
    check("Jamoa: own + Hikoya ring still there", page.get_by_test_id("story-add").count() == 1)
    check("Jamoa: no other-user story rings", page.get_by_test_id("story-ring").count() == 0, str(page.get_by_test_id("story-ring").count()))
    check("Jamoa: composer trigger still there", page.get_by_test_id("post-compose").count() == 1)
    check("Jamoa: real post «Salom» preserved", "salom" in low and "akhliyor" in low)
    check("Jamoa: search input present", page.get_by_test_id("jamoa-search-input").count() == 1)

    # real search: a real .handle resolves and opens its profile sheet
    page.get_by_test_id("jamoa-search-input").fill("uzbek")
    page.get_by_test_id("jamoa-search-submit").click()
    page.wait_for_timeout(1300)
    sheet = page.get_by_test_id("jamoa-sheet")
    check("Jamoa: searching real .uzbek opens a profile", sheet.count() == 1 and ".uzbek" in sheet.inner_text(), sheet.inner_text()[:80] if sheet.count() else "no sheet")
    if sheet.count() == 1:
        sheet.get_by_role("button", name="Yopish").click()
        page.wait_for_timeout(600)

    # an old demo handle no longer resolves
    page.get_by_test_id("jamoa-search-input").fill("dilnoza_kr")
    page.get_by_test_id("jamoa-search-submit").click()
    page.wait_for_timeout(1300)
    msg = page.get_by_test_id("jamoa-search-msg")
    check("Jamoa: demo handle search reports not found", msg.count() == 1 and "topilmadi" in norm(msg.inner_text()), msg.inner_text() if msg.count() else "no message")
    # the deliberate 404 lookup above logs one browser resource error; it is the test's own request
    errors[:] = [e for e in errors if not ("jamoa-390" in e and "404" in e)]
    page.get_by_test_id("jamoa-search-input").fill("")
    page.wait_for_timeout(350)

    # desktop Jamoa too
    page.screenshot(path=os.path.join(V9, "24-jamoa-no-demo.png"))
    page.get_by_test_id("jamoa-empty-real").screenshot(path=os.path.join(TMP, "jamoa-empty-390.png"))
    page.get_by_test_id("jamoa-feed").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(TMP, "jamoa-feed-390.png"))

    w = page.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
    check("Jamoa 390: no horizontal overflow", w["doc"] <= w["win"] + 1, f"{w}")
    ctx.close()


def http_bundle_checks():
    print("\n— HTTP: live bundle strings")
    status, body = http(BASE)
    html = body.decode("utf-8", "replace")
    check("custom domain 200", status == 200, str(status))
    m = re.search(r"assets/index-[A-Za-z0-9_-]+\.js", html)
    if not m:
        check("bundle referenced", False)
        return
    status, js = http(BASE + m.group(0))
    text = js.decode("utf-8", "replace")
    check("bundle 200", status == 200 and len(text) > 100_000, f"{status} {len(text)}B")
    check("bundle carries «O‘zbekistondan Koreyaga»", "O‘zbekistondan Koreyaga" in text or "O'zbekistondan Koreyaga" in text)
    check("bundle carries «Samarqanddan Koreyaga» nowhere", "Samarqanddan Koreyaga" not in text)
    for word in ["XIVA & XORAZM", "TOSHKENT & FARG‘ONA", "BUXORO & SAMARQAND", "Nukus", "Andijon", "Marg‘ilon"]:
        check(f"bundle carries {word}", word in text)
    for name in ["Dilnoza", "Javohir", "Sevinch", "demo-post-", "demo.dilnoza"]:
        check(f"bundle has no «{name}»", name not in text)
    check("bundle carries mosaic certificate hooks", "cert-sheen" in text and "cert-seal" in text and "certificate-card" in text)
    check("bundle carries the empty state copy", "Hozircha faqat sizning hikoya va postlaringiz" in text)
    check("bundle carries the .handle search copy", "Do‘st qidirish" in text)


def main():
    http_bundle_checks()
    api_checks()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        mobile_landing(browser)
        reduced_motion_landing(browser)
        desktop_landing(browser)
        signed_in_jamoa(browser)
        browser.close()

    print("\n— Console / page errors")
    check("zero console/page errors", not errors, "; ".join(errors[:5]))
    failed = [n for n, ok in checks if not ok]
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
    if failed:
        print("FAILED:")
        for n in failed:
            print("  -", n)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
