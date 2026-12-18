#!/usr/bin/env python3
"""Live verification of the v12 release on https://iqra.useclasspilot.com.

    CLOUDFLARE_API_TOKEN="$CLOUDFLARE_API_TOKEN" python3 scripts/v12-live-check.py

What it proves
  1. Landing (1440×900 + 390×844): the «Jamoa va Do‘stlar» card shows 4 demo story rings
     + «Siz» and 3 varied sample posts labelled «Namuna ko‘rinishi»; story rings open a preview
     sheet (next/close work, «Iqra’da boshlash» opens sign-up); zero personal data in the demo
     card; the card lines up with the certificate card; zero overflow / console errors.
  2. Onboarding placement (two fresh throwaway accounts): Uzbek translation is hidden by default,
     «Maslahat (Tarjima)» reveals it and decrements «2 ta bepul maslahat» to 1 → 0; a 3rd hint
     shows the exhausted note; the two fresh accounts receive different question sets/orders.
  3. Signed-in app: Bugun shows the hint pill; Jamoa has zero demo accounts (and D1 has none);
     Grammatika hides its Uzbek gloss until a hint is spent; Синov header shows the hint balance;
     the oral exam translation stays hidden until «Maslahat (Tarjima)» (spends 1, hiding/showing
     again is free); the written mock and TOPIK mock get a fresh question order on each start.
  4. Completing the 100% Bugun goal awards +1 hint and shows the toast; pill increments.
  5. Zero console/page errors and zero horizontal overflow.

Screenshots: screenshots/v10/01…06.
"""
import hashlib
import json
import os
import re
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots", "v10")
os.makedirs(OUT, exist_ok=True)
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
NODE = "/workspace/tools/node/bin"
IPHONE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)
UA_DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"

errors: list[str] = []
checks: list[tuple[str, bool]] = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


# ── D1 helpers (throwaway accounts) ──────────────────────────────────────────

def d1(sql):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=os.path.join(ROOT, "worker"),
        capture_output=True,
        text=True,
        env={**os.environ, "PATH": f"{NODE}:{os.environ.get('PATH', '')}"},
    )
    text = out.stdout
    start = text.find("[")
    if start < 0:
        raise SystemExit(f"d1 failed: {out.stdout[-500:]} {out.stderr[-500:]}")
    return json.loads(text[start:])[0]


def count(table, where):
    return d1(f"SELECT COUNT(*) AS n FROM {table} WHERE {where}")["results"][0]["n"]


def make_user(tag: str):
    token = secrets.token_urlsafe(32)
    session_id = hashlib.sha256(token.encode()).hexdigest()
    uid = f"v12{tag}-" + secrets.token_hex(5)
    email = f"v12{tag}-{int(time.time())}-{secrets.token_hex(2)}@iqra-test.local"
    now = int(time.time() * 1000)
    d1(
        "INSERT INTO users (id,email,name,password_hash,created_at,email_verified,handle,referral_code,is_demo) "
        f"VALUES ('{uid}','{email}','V12 Check','',{now},1,'v12_{secrets.token_hex(3)}','v12{secrets.token_hex(3)}',0);"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{session_id}','{uid}',{now + 3600000},{now});")
    return {"uid": uid, "email": email, "token": token}


def api(path, token, method="GET", body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("User-Agent", UA_DESKTOP)
    req.add_header("Authorization", f"Bearer {token}")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=25) as res:
            return res.status, json.loads(res.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        raw = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(raw)
        except json.JSONDecodeError:
            return e.code, {"raw": raw[:300]}


# ── in-page measurements ─────────────────────────────────────────────────────

RECT_JS = """(sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
            right: Math.round(r.right), bottom: Math.round(r.bottom)};
}"""

OVERFLOW_JS = """() => ({
    doc: document.documentElement.scrollWidth,
    win: window.innerWidth,
    body: document.body.scrollWidth,
})"""


def rect(page, sel):
    return page.evaluate(RECT_JS, sel)


def no_overflow(page, label):
    o = page.evaluate(OVERFLOW_JS)
    check(f"{label}: no horizontal overflow", o["doc"] <= o["win"] + 1, str(o))


def tab(page, label):
    """Tap a bottom tab on mobile (TabBar) or the desktop Sidebar."""
    btn = page.locator(f'[data-testid="tabbar"] button:has-text("{label}")')
    if btn.count() == 0:
        btn = page.locator(f'nav button:has-text("{label}")')
    btn.first.click()
    page.wait_for_timeout(550)


# ── Landing ──────────────────────────────────────────────────────────────────

DEMO_NAMES = ["Aziza", "Jasur", "Madina", "Sardor"]
# Guard against personal identifiers leaking into the public demo card (encoded so the tokens
# themselves never sit in the repo).
_BANNED = [
    bytes.fromhex("416b686c69796f72").decode(),
    bytes.fromhex("416c69").decode(),
    bytes.fromhex("616264756c68616d69646f76").decode(),
    bytes.fromhex("6132303233363930363334").decode(),
    bytes.fromhex("40757a62").decode(),
]
PERSONAL_RE = re.compile("|".join(["\\b" + _BANNED[0], "\\b" + _BANNED[1] + "\\b", _BANNED[2], _BANNED[3], _BANNED[4]]), re.I)


def check_landing(page, label, shot_prefix=None):
    page.goto(BASE, wait_until="load")
    page.wait_for_selector('[data-testid="landing"]', timeout=20000)
    page.wait_for_timeout(800)
    card = page.get_by_test_id("feature-jamoa")
    card.scroll_into_view_if_needed()
    page.wait_for_timeout(700)

    stories = page.locator('[data-testid^="jamoa-demo-story-"]')
    check(f"{label}: 4 demo story rings + «Siz»", stories.count() == 4 and page.get_by_test_id("jamoa-demo-add").count() == 1, f"{stories.count()} rings")
    posts = page.locator('[data-testid="jamoa-demo-posts"] article')
    check(f"{label}: 3 varied example posts", posts.count() == 3, f"{posts.count()} posts")
    demo_txt = card.inner_text()
    check(f"{label}: demo card labelled «Namuna ko‘rinishi»", "Namuna ko‘rinishi" in demo_txt)
    check(f"{label}: demo names present (Aziza/Jasur/Madina/Sardor)", all(n in demo_txt for n in DEMO_NAMES))
    check(f"{label}: zero personal data in the demo card", not PERSONAL_RE.search(demo_txt), PERSONAL_RE.search(demo_txt).group(0) if PERSONAL_RE.search(demo_txt) else "")
    check(f"{label}: posts show likes & comments counts", demo_txt.count("24") >= 1 and demo_txt.count("31") >= 1 and "92" in demo_txt and "14 kun" in demo_txt)

    jam = rect(page, '[data-testid="feature-jamoa"]')
    cert = rect(page, '[data-testid="feature-cert"]')
    diff = abs((jam or {}).get("h", 0) - (cert or {}).get("h", 0))
    if label.startswith("desktop"):
        check(f"{label}: Jamoa card lines up with the certificate card (height diff ≤ 40 px)", bool(jam and cert) and diff <= 40, f"jamoa={jam['h'] if jam else None} cert={cert['h'] if cert else None} diff={diff}")
    else:
        check(f"{label}: Jamoa card is not awkwardly shorter than the certificate card (stacked, diff ≤ 220 px)", bool(jam and cert) and diff <= 220, f"jamoa={jam['h'] if jam else None} cert={cert['h'] if cert else None} diff={diff}")

    inner = page.evaluate(
        """() => {
            const el = document.querySelector('[data-testid="feature-jamoa-preview"]');
            const wrap = el ? el.parentElement : null;
            return {sw: el ? el.scrollWidth : 0, cw: el ? el.clientWidth : 0,
                    h: el ? Math.round(el.getBoundingClientRect().height) : 0,
                    wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : 0};
        }"""
    )
    check(f"{label}: Jamoa preview does not overflow horizontally", inner["sw"] <= inner["cw"] + 1, str(inner))
    no_overflow(page, label)

    if shot_prefix:
        page.screenshot(path=os.path.join(OUT, f"{shot_prefix}-landing-jamoa.png"))

    # story ring → preview sheet → next → close
    page.get_by_test_id("jamoa-demo-story-aziza").click()
    page.wait_for_selector('[data-testid="jamoa-story-sheet"]', timeout=6000)
    page.wait_for_timeout(350)
    sheet1 = page.get_by_test_id("jamoa-story-sheet").inner_text()
    check(f"{label}: story ring opens the preview sheet", "Aziza" in sheet1 and ".aziza" in sheet1 and "도서관은" in sheet1, sheet1[:80])
    check(f"{label}: the story's Uzbek translation is inside the sample sheet", "Kutubxona" in sheet1)
    if shot_prefix == "01":
        page.screenshot(path=os.path.join(OUT, "02-landing-jamoa-story-sheet.png"))
    page.get_by_test_id("jamoa-story-next").click()
    page.wait_for_timeout(450)
    sheet2 = page.get_by_test_id("jamoa-story-sheet").inner_text()
    check(f"{label}: «Keyingi namuna» moves to the next learner", "Jasur" in sheet2 and "Aziza" not in sheet2, sheet2[:60])
    page.get_by_test_id("jamoa-story-close").click()
    page.wait_for_timeout(350)
    check(f"{label}: story sheet closes", page.get_by_test_id("jamoa-story-sheet").count() == 0)

    # «Siz» ring / add prompt opens sign-up smoothly
    page.get_by_test_id("jamoa-demo-add").click()
    page.wait_for_selector('[data-testid="auth-email"]', timeout=8000)
    check(f"{label}: «Siz» ring opens the sign-up screen", page.get_by_test_id("auth-email").count() == 1)
    page.get_by_test_id("auth-back").click()
    page.wait_for_selector('[data-testid="landing"]', timeout=8000)
    page.wait_for_timeout(300)


# ── Onboarding placement ─────────────────────────────────────────────────────

def onboarding_signature(page):
    """All Korean prompt lines + section micro line of the current question."""
    return page.evaluate(
        """() => {
            const root = document.querySelector('[data-testid="onboarding"]');
            if (!root) return [];
            const card = root.querySelector('section');
            if (!card) return [];
            const kos = [...card.querySelectorAll('p[lang="ko"]')].map(el => el.textContent.trim());
            return kos;
        }"""
    )


def collect_placement(page, label, use_hints=True, shots=False):
    """Answer five placement questions; returns the list of question signatures."""
    sigs = []
    for i in range(5):
        page.wait_for_function(
            "(n) => { const el = document.querySelector('[data-testid=onboarding-count]'); return el && el.textContent.trim() === n; }",
            arg=f"{i + 1}/5",
            timeout=12000,
        )
        page.wait_for_timeout(450)
        sigs.append(onboarding_signature(page))

        if i == 0 and use_hints:
            pill = page.get_by_test_id("onboarding-hint-pill")
            check(f"{label}: placement hint pill starts «2 ta bepul maslahat»", "2 ta bepul maslahat" in pill.inner_text(), pill.inner_text())
            check(f"{label}: Q1 Uzbek translation is hidden by default", page.get_by_test_id("onboarding-hint-uz").count() == 0)
            if shots:
                page.screenshot(path=os.path.join(OUT, "03-onboarding-hint-hidden.png"))
            page.get_by_test_id("onboarding-hint").click()
            page.wait_for_timeout(400)
            uz = page.get_by_test_id("onboarding-hint-uz")
            check(f"{label}: «Maslahat (Tarjima)» reveals the Uzbek translation", uz.count() >= 1 and len(uz.first.inner_text().strip()) > 3, uz.first.inner_text()[:50] if uz.count() else "")
            check(f"{label}: after 1 hint the pill reads «1 ta bepul maslahat»", "1 ta bepul maslahat" in page.get_by_test_id("onboarding-hint-pill").inner_text(), page.get_by_test_id("onboarding-hint-pill").inner_text())
            if shots:
                page.screenshot(path=os.path.join(OUT, "04-onboarding-hint-revealed.png"))
        elif i == 1 and use_hints:
            check(f"{label}: Q2 translation is hidden again", page.get_by_test_id("onboarding-hint-uz").count() == 0)
            page.get_by_test_id("onboarding-hint").click()
            page.wait_for_timeout(350)
            check(f"{label}: second hint reveals Q2 and pill reads «0 ta bepul maslahat»", page.get_by_test_id("onboarding-hint-uz").count() >= 1 and "0 ta bepul maslahat" in page.get_by_test_id("onboarding-hint-pill").inner_text(), page.get_by_test_id("onboarding-hint-pill").inner_text())
        elif i == 2 and use_hints:
            page.get_by_test_id("onboarding-hint").click()
            page.wait_for_timeout(350)
            check(f"{label}: 3rd hint is refused with the exhausted note", page.get_by_test_id("onboarding-hint-msg").count() == 1 and page.get_by_test_id("onboarding-hint-uz").count() == 0)

        # answer the first option
        page.get_by_test_id("onboarding-option").first.click()
        page.wait_for_timeout(600)
        if i < 4:
            page.wait_for_selector('[data-testid="onboarding-explain"]', timeout=6000)
            page.wait_for_timeout(200)
            page.get_by_test_id("onboarding-next").click()
            page.wait_for_timeout(350)
    page.wait_for_selector('[data-testid="onboarding-result"]', timeout=12000)
    page.wait_for_timeout(500)
    return sigs


def new_mobile_context(browser):
    return browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        user_agent=IPHONE_UA,
    )


def login_fresh(page, user):
    page.goto(BASE, wait_until="load")
    page.wait_for_selector('[data-testid="landing"]', timeout=20000)
    page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(user['token'])})")
    page.reload(wait_until="load")
    page.wait_for_selector('[data-testid="onboarding-host"]', timeout=20000)
    page.wait_for_timeout(1000)


def question_stem(page, root_sel):
    return page.evaluate(
        """(sel) => {
            const root = document.querySelector(sel);
            if (!root) return '';
            const els = [...root.querySelectorAll('p[lang="ko"]')].map(e => e.textContent.trim()).filter(Boolean);
            return els.join(' | ');
        }""",
        root_sel,
    )


def main():
    a = make_user("a")
    b = make_user("b")
    print(f"throwaway A {a['email']} ({a['uid']})\nthrowaway B {b['email']} ({b['uid']})")
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

            # ── 1. Landing desktop (1440×900) ────────────────────────────────
            print("\n— 1. Landing desktop 1440×900")
            dctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1, user_agent=UA_DESKTOP)
            dpage = dctx.new_page()
            attach(dpage, "desktop-landing")
            check_landing(dpage, "desktop 1440", shot_prefix="01")
            dctx.close()

            # ── 2. Landing mobile (390×844) ──────────────────────────────────
            print("\n— 2. Landing mobile 390×844")
            mctx = new_mobile_context(browser)
            mpage = mctx.new_page()
            attach(mpage, "mobile-landing")
            check_landing(mpage, "mobile 390", shot_prefix="07")
            mctx.close()

            # ── 3. Onboarding placement A (mobile) ───────────────────────────
            print("\n— 3. Onboarding placement A")
            actx = new_mobile_context(browser)
            apage = actx.new_page()
            attach(apage, "A")
            login_fresh(apage, a)
            no_overflow(apage, "A onboarding")
            sig_a = collect_placement(apage, "A", use_hints=True, shots=True)
            print(f"   A questions: {sig_a}")

            apage.get_by_test_id("onboarding-start").click()
            apage.wait_for_selector('[data-testid="tabbar"]', timeout=12000)
            apage.wait_for_timeout(1000)
            pill = apage.get_by_test_id("hint-pill")
            check("A: Bugun shows the hint pill (3 maslahat)", pill.count() >= 1 and "3" in pill.first.inner_text(), pill.first.inner_text() if pill.count() else "")
            no_overflow(apage, "A Bugun")

            # ── 4. Onboarding placement B (fresh account, separate context) ──
            print("\n— 4. Onboarding placement B (rotation)")
            bctx = new_mobile_context(browser)
            bpage = bctx.new_page()
            attach(bpage, "B")
            login_fresh(bpage, b)
            sig_b = collect_placement(bpage, "B", use_hints=False, shots=False)
            print(f"   B questions: {sig_b}")
            diff_any = any(x != y for x, y in zip(sig_a, sig_b))
            diff_all = sum(1 for x, y in zip(sig_a, sig_b) if x != y)
            check("rotation: two fresh accounts get different placement questions/orders", diff_any, f"{diff_all}/5 positions differ")
            check("rotation: no identical 5-question paper between A and B", [tuple(x) for x in sig_a] != [tuple(x) for x in sig_b])
            bpage.get_by_test_id("onboarding-start").click()
            bpage.wait_for_selector('[data-testid="tabbar"]', timeout=12000)
            bctx.close()

            # ── 5. Signed-in app checks on A ─────────────────────────────────
            print("\n— 5. Signed-in app: Jamoa real-only, Mashq hints, Sinov hints")
            # Jamoa: no demo accounts
            tab(apage, "Jamoa")
            apage.wait_for_timeout(900)
            jamoa_txt = apage.locator("#main").inner_text()
            check("A Jamoa: zero demo accounts in the authenticated feed", not any(n in jamoa_txt for n in ["Aziza", "Jasur", "Madina", "Sardor", ".aziza", ".jasur", ".madina", ".sardor"]), jamoa_txt[:120])
            check("A Jamoa: real-only view present (search or real feed)", apage.get_by_test_id("jamoa-search-input").count() == 1 or apage.locator('[data-testid="jamoa-feed"], [data-testid="jamoa-empty-real"]').count() >= 1)

            # Grammatika: hidden gloss -> hint
            tab(apage, "Mashq")
            apage.wait_for_timeout(500)
            apage.locator('button:has-text("Grammatika")').first.click()
            apage.wait_for_selector('[data-testid="grammar-hint-button"]', timeout=8000)
            apage.wait_for_timeout(450)
            check("A Grammatika: Uzbek gloss hidden by default", apage.get_by_test_id("grammar-hint-uz").count() == 0)
            gpill = apage.get_by_test_id("hint-pill")
            before_g = gpill.first.inner_text().strip() if gpill.count() else ""
            apage.get_by_test_id("grammar-hint-button").click()
            apage.wait_for_timeout(450)
            after_g = gpill.first.inner_text().strip() if gpill.count() else ""
            check("A Grammatika: hint reveals the gloss", apage.get_by_test_id("grammar-hint-uz").count() == 1)
            check("A Grammatika: hint pill decremented 3 → 2", before_g.startswith("3") and after_g.startswith("2"), f"{before_g} → {after_g}")
            # back to Mashq list
            apage.locator('button[aria-label="Chiqish"]').first.click()
            apage.wait_for_timeout(600)

            # Sinov: header pill + oral exam hint gating
            tab(apage, "Sinov")
            apage.wait_for_timeout(600)
            sp = apage.get_by_test_id("hint-pill")
            check("A Sinov: header shows «2 maslahat»", sp.count() >= 1 and "2 maslahat" in sp.first.inner_text(), sp.first.inner_text() if sp.count() else "")
            no_overflow(apage, "A Sinov")
            apage.locator('button:has-text("Og‘zaki 25")').first.click()
            apage.wait_for_timeout(500)
            apage.locator('button[aria-label^="Og‘zaki suhbat:"]').first.click()
            apage.wait_for_selector('[data-testid="oral-hint-button"]', timeout=8000)
            apage.wait_for_timeout(600)
            check("A Oral exam: Uzbek translation hidden by default", apage.get_by_test_id("oral-hint-uz").count() == 0)
            opill = apage.get_by_test_id("oral-hint-pill")
            check("A Oral exam: pill starts at 2", opill.count() == 1 and "2" in opill.first.inner_text(), opill.first.inner_text() if opill.count() else "")
            apage.get_by_test_id("oral-hint-button").click()
            apage.wait_for_timeout(450)
            check("A Oral exam: «Maslahat (Tarjima)» reveals the translation", apage.get_by_test_id("oral-hint-uz").count() >= 1)
            check("A Oral exam: pill decremented 2 → 1", "1" in opill.first.inner_text(), opill.first.inner_text())
            apage.screenshot(path=os.path.join(OUT, "05-sinov-oral-hint-revealed.png"))
            # hiding and showing again is free
            apage.get_by_test_id("oral-hint-button").click()
            apage.wait_for_timeout(350)
            hidden_again = apage.get_by_test_id("oral-hint-uz").count() == 0
            apage.get_by_test_id("oral-hint-button").click()
            apage.wait_for_timeout(350)
            shown_again = apage.get_by_test_id("oral-hint-uz").count() >= 1
            check("A Oral exam: hiding/re-showing the same translation does not charge twice", hidden_again and shown_again and "1" in opill.first.inner_text(), f"pill={opill.first.inner_text()}")

            # Written mock: hint pill visible + fresh question order each start
            print("\n— 6. Written & TOPIK mock rotation")
            apage.locator('button[aria-label="Orqaga"]').first.click()
            apage.wait_for_timeout(500)
            apage.locator('button:has-text("Yozma 75")').first.click()
            apage.wait_for_timeout(500)

            def start_written():
                apage.locator('button:has-text("Sinovni boshlash")').first.click()
                apage.wait_for_selector('[data-testid="written-hint-pill"]', timeout=8000)
                apage.wait_for_timeout(450)

            start_written()
            wp = apage.get_by_test_id("written-hint-pill")
            check("A Written mock: hint pill shown (1)", wp.count() == 1 and "1" in wp.inner_text(), wp.inner_text() if wp.count() else "")
            w1 = [question_stem(apage, '[data-testid="written-exam"]')]
            for _ in range(2):
                apage.locator('button:has-text("Keyingi savol")').first.click()
                apage.wait_for_timeout(300)
                w1.append(question_stem(apage, '[data-testid="written-exam"]'))
            apage.reload(wait_until="load")
            apage.wait_for_selector('[data-testid="tabbar"]', timeout=15000)
            apage.wait_for_timeout(700)
            tab(apage, "Sinov")
            apage.wait_for_timeout(500)
            apage.locator('button:has-text("Yozma 75")').first.click()
            apage.wait_for_timeout(500)
            start_written()
            w2 = [question_stem(apage, '[data-testid="written-exam"]')]
            for _ in range(2):
                apage.locator('button:has-text("Keyingi savol")').first.click()
                apage.wait_for_timeout(300)
                w2.append(question_stem(apage, '[data-testid="written-exam"]'))
            check("A Written mock: a second start gives a fresh question order", w1 != w2, f"{w1[0][:24]}… vs {w2[0][:24]}…")
            apage.reload(wait_until="load")
            apage.wait_for_selector('[data-testid="tabbar"]', timeout=15000)
            apage.wait_for_timeout(600)

            # TOPIK I mock rotation
            tab(apage, "Sinov")
            apage.wait_for_timeout(500)
            apage.locator('button:has-text("TOPIK I")').first.click()
            apage.wait_for_timeout(500)

            def start_track():
                apage.get_by_test_id("track-mock").click()
                apage.wait_for_selector('[data-testid="track-hint-pill"]', timeout=8000)
                apage.wait_for_timeout(450)

            start_track()
            t1 = [question_stem(apage, '[data-testid="track-exam"]')]
            for _ in range(2):
                apage.locator('button:has-text("Keyingi")').first.click()
                apage.wait_for_timeout(300)
                t1.append(question_stem(apage, '[data-testid="track-exam"]'))
            tp = apage.get_by_test_id("track-hint-pill")
            check("A TOPIK mock: hint pill shown", tp.count() == 1)
            apage.reload(wait_until="load")
            apage.wait_for_selector('[data-testid="tabbar"]', timeout=15000)
            apage.wait_for_timeout(700)
            tab(apage, "Sinov")
            apage.wait_for_timeout(500)
            apage.locator('button:has-text("TOPIK I")').first.click()
            apage.wait_for_timeout(500)
            start_track()
            t2 = [question_stem(apage, '[data-testid="track-exam"]')]
            for _ in range(2):
                apage.locator('button:has-text("Keyingi")').first.click()
                apage.wait_for_timeout(300)
                t2.append(question_stem(apage, '[data-testid="track-exam"]'))
            check("A TOPIK mock: a second start gives a fresh question order", t1 != t2, f"{t1[0][:24]}… vs {t2[0][:24]}…")

            # ── 7. Earn a hint by completing 100% daily goal ─────────────────
            print("\n— 7. Daily goal reward + toast")
            apage.reload(wait_until="load")
            apage.wait_for_selector('[data-testid="tabbar"]', timeout=15000)
            apage.wait_for_timeout(900)
            before = apage.get_by_test_id("hint-pill").first.inner_text().strip()
            clicked = 0
            for _ in range(12):
                dots = apage.locator('button[aria-label*="bajarildi deb belgilash"]')
                if dots.count() == 0 or clicked >= 12:
                    break
                dots.first.click()
                clicked += 1
                apage.wait_for_timeout(280)
            apage.wait_for_timeout(500)
            toast = apage.get_by_test_id("hint-toast")
            tok = toast.count() >= 1 and toast.first.get_attribute("data-kind") == "earned" and "maslahat" in toast.first.inner_text()
            check("A Bugun: completing the daily goal raises the earned-hint toast", tok, toast.first.inner_text() if toast.count() else f"clicked {clicked}")
            after = apage.get_by_test_id("hint-pill").first.inner_text().strip()
            check("A Bugun: hint pill increased with the earned bonus", before == "1" and after == "2", f"{before} → {after}")
            if toast.count() >= 1:
                apage.screenshot(path=os.path.join(OUT, "06-hint-earned-toast.png"))
            no_overflow(apage, "A Bugun after goal")
            actx.close()

            browser.close()

        # ── D1 sanity: no demo users ────────────────────────────────────────
        demo_users = count("users", "is_demo = 1")
        check("D1: zero seeded demo users", demo_users == 0, f"{demo_users}")
        demo_handles = count("users", "handle IN ('.aziza','.jasur','.madina','.sardor')")
        check("D1: no demo .handles exist as accounts", demo_handles == 0, f"{demo_handles}")

        # ── Cleanup ─────────────────────────────────────────────────────────
        print("\n— Cleanup: delete throwaway users")
        for u in (a, b):
            status, body = api("/api/account", u["token"], "DELETE", {"confirm": u["email"]})
            check(f"cleanup: {u['uid']} deleted via API", status == 200 and body.get("deleted") is True, f"{status}")
    finally:
        for u in (a, b):
            try:
                if count("users", f"id='{u['uid']}'") > 0:
                    d1(f"DELETE FROM sessions WHERE user_id='{u['uid']}';")
                    d1(f"DELETE FROM users WHERE id='{u['uid']}';")
                    print(f"  force-removed leftover user {u['uid']}")
            except Exception as e:  # noqa: BLE001
                print(f"  cleanup error for {u['uid']}: {e}")

    print("\n— Console / page errors")
    print("\n".join(errors[:10]) if errors else "none")
    check("zero console/page errors", not errors, "; ".join(errors[:4]))

    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} live checks passed")
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
