#!/usr/bin/env python3
"""Live verification of the v11 mobile fixes on https://iqra.useclasspilot.com (390×844, iPhone UA).

    python3 scripts/v11-fix-check.py

1. Bug 1 — placement / onboarding is a full-screen view:
   · a fresh account (no placement yet) opens straight into `onboarding-host` — the app shell and
     tab bar are NOT rendered underneath it;
   · the result screen («KUNLIK MAQSAD») spans the full 390 px (never a 2-column split with Bugun);
   · after «O‘qishni boshlash» Bugun renders alone, full-width, with zero horizontal overflow;
   · deleting the account from Profil wipes the local store (stage null, no token) and the next
     fresh account goes through placement and lands on Bugun cleanly again.
2. Bug 2 — AI Ustoz sheet is clean:
   · header has AI Ustoz + compact «N kredit» pill + Yangi + So‘nggi + × — all inside 390 px;
   · no referral / registration buttons in the sheet;
   · one subtle context line, friendly intro, 4 starter prompts, + attach, input;
   · zero console / page errors.

Screenshots: screenshots/v9/25-onboarding-mobile.png, 25a-onboarding-question-mobile.png,
26-bugun-after-onboarding.png, 27-ai-ustoz-clean.png. Throwaway D1 users are deleted at the end.
"""
import hashlib
import json
import os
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
V9 = os.path.join(ROOT, "screenshots", "v9")
os.makedirs(V9, exist_ok=True)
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
    uid = f"v11{tag}-" + secrets.token_hex(5)
    email = f"v11{tag}-{int(time.time())}-{secrets.token_hex(2)}@iqra-test.local"
    now = int(time.time() * 1000)
    d1(
        "INSERT INTO users (id,email,name,password_hash,created_at,email_verified,handle,referral_code,is_demo) "
        f"VALUES ('{uid}','{email}','V11 Fix Test','',{now},1,'v11_{secrets.token_hex(3)}','v11{secrets.token_hex(3)}',0);"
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


def answer_placement(page):
    """Answer all five questions with the first option and land on the result screen."""
    for i in range(5):
        # wait until this question's counter is on screen and its card stopped animating
        page.wait_for_function(
            "(n) => { const el = document.querySelector('[data-testid=onboarding-count]'); return el && el.textContent.trim() === n; }",
            arg=f"{i + 1}/5",
            timeout=12000,
        )
        page.wait_for_timeout(400)
        last = i == 4
        for attempt in range(4):
            try:
                page.get_by_test_id("onboarding-option").first.click(timeout=4000)
            except Exception:  # noqa: BLE001
                page.wait_for_timeout(350)
                continue
            page.wait_for_timeout(650)
            # answering the 5th question goes straight to the result screen (no explain/next step)
            if last:
                if not page.get_by_test_id("onboarding-option").count():
                    break
            elif page.get_by_test_id("onboarding-explain").count():
                break
        if last:
            break
        page.wait_for_selector('[data-testid="onboarding-explain"]', timeout=6000)
        page.wait_for_timeout(250)
        page.get_by_test_id("onboarding-next").click()
        page.wait_for_timeout(300)
    page.wait_for_selector('[data-testid="onboarding-result"]', timeout=12000)


def check_onboarding_fullscreen(page, label):
    host = rect(page, '[data-testid="onboarding-host"]')
    check(f"{label}: onboarding-host fills 390×844", bool(host) and host["x"] == 0 and host["w"] == 390 and host["h"] == 844, str(host))
    check(f"{label}: app shell is not rendered while onboarding is up", page.locator("#main").count() == 0 and page.get_by_test_id("tabbar").count() == 0)
    o = page.evaluate(OVERFLOW_JS)
    check(f"{label}: no horizontal overflow", o["doc"] <= o["win"] + 1, str(o))


def check_result_fullscreen(page, label):
    res = rect(page, '[data-testid="onboarding-result"]')
    check(f"{label}: result view is full 390 px wide (no split)", bool(res) and res["x"] == 0 and abs(res["w"] - 390) <= 1, str(res))
    check(f"{label}: Bugun / tab bar absent behind the result view", page.locator("#main").count() == 0 and page.get_by_test_id("tabbar").count() == 0)
    goals = page.evaluate(
        """() => [...document.querySelectorAll('[data-testid^="goal-"]')].map(el => Math.round(el.getBoundingClientRect().width))"""
    )
    check(f"{label}: goal cards are full-width (>= 300 px, not crushed)", len(goals) == 3 and all(w >= 300 for w in goals), str(goals))
    start = rect(page, '[data-testid="onboarding-start"]')
    check(f"{label}: start button is full-width", bool(start) and start["w"] >= 300 and start["right"] <= 390, str(start))
    o = page.evaluate(OVERFLOW_JS)
    check(f"{label}: no horizontal overflow on result", o["doc"] <= o["win"] + 1, str(o))


def check_bugun_fullwidth(page, label):
    main = rect(page, "#main")
    check(f"{label}: Bugun main column is full 390 px", bool(main) and main["x"] == 0 and abs(main["w"] - 390) <= 1, str(main))
    check(f"{label}: tab bar present", page.get_by_test_id("tabbar").count() == 1)
    check(f"{label}: onboarding gone", page.locator('[data-testid="onboarding-host"], [data-testid="onboarding-result"], [data-testid="onboarding"]').count() == 0)
    o = page.evaluate(OVERFLOW_JS)
    check(f"{label}: no horizontal overflow", o["doc"] <= o["win"] + 1, str(o))
    # no two-column split: the content column inside #main spans the whole phone
    col = page.evaluate(
        """() => { const el = document.querySelector('#main > div'); if (!el) return null; const r = el.getBoundingClientRect(); return {x: Math.round(r.x), w: Math.round(r.width)}; }"""
    )
    check(f"{label}: Bugun content column is a single full-width column", bool(col) and col["x"] == 0 and col["w"] == 390, str(col))
    # nothing inside Bugun spills past the right edge unless it sits in a clipped/scrolling row
    spill = page.evaluate(
        """() => [...document.querySelectorAll('#main *')].filter(el => {
            const r = el.getBoundingClientRect();
            if (r.right <= 391) return false;
            for (let p = el.parentElement; p && p.id !== 'main'; p = p.parentElement) {
                const ox = getComputedStyle(p).overflowX;
                if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return false;
            }
            return true;
        }).map(el => el.tagName + '.' + (el.className || '').toString().slice(0, 30)).slice(0, 4)"""
    )
    check(f"{label}: nothing in Bugun spills past 390 px", len(spill) == 0, str(spill))
    hdr = page.evaluate(
        """() => { const h = document.querySelector('header'); const b = h.querySelector('[data-testid=open-settings]').getBoundingClientRect();
            return {sw: h.scrollWidth, cw: h.clientWidth, gear: {x: Math.round(b.x), right: Math.round(b.right), w: Math.round(b.width)}}; }"""
    )
    check(f"{label}: top bar fits 390 px and the settings button is not clipped", hdr["sw"] <= hdr["cw"] + 1 and hdr["gear"]["right"] <= 390 and hdr["gear"]["w"] >= 32, str(hdr))


def check_ai_sheet(page, label):
    page.wait_for_selector('[role="dialog"][aria-label="AI Ustoz"]', timeout=8000)
    page.wait_for_timeout(450)
    dlg = page.locator('[role="dialog"][aria-label="AI Ustoz"]')
    dlg_scroll = dlg.evaluate("el => ({sw: el.scrollWidth, cw: el.clientWidth})")
    check(f"{label}: AI sheet has no horizontal overflow", dlg_scroll["sw"] <= dlg_scroll["cw"] + 1, str(dlg_scroll))
    credits = rect(page, '[data-testid="agent-credits"]')
    check(f"{label}: credits pill is in the header with «kredit»", bool(credits) and credits["right"] <= 390 and "kredit" in page.get_by_test_id("agent-credits").inner_text(), f"{credits} text={page.get_by_test_id('agent-credits').inner_text() if credits else ''}")
    new_btn = rect(page, '[data-testid="agent-new-chat"]')
    hist_btn = rect(page, '[data-testid="agent-history"]')
    close_btn = rect(page, '[role="dialog"][aria-label="AI Ustoz"] button[aria-label="Yopish"]')
    for name, r in (("Yangi", new_btn), ("So‘nggi", hist_btn), ("close", close_btn)):
        check(f"{label}: {name} fully inside 390 px (not clipped)", bool(r) and r["x"] >= 0 and r["right"] <= 390 and r["w"] >= 28, str(r))
    check(f"{label}: Yangi label is clean", "Yangi" in page.get_by_test_id("agent-new-chat").inner_text() and "suhbat" not in page.get_by_test_id("agent-new-chat").inner_text(), page.get_by_test_id("agent-new-chat").inner_text())
    check(f"{label}: So‘nggi label is clean", page.get_by_test_id("agent-history").inner_text().strip().startswith("So‘nggi"), page.get_by_test_id("agent-history").inner_text())
    check(f"{label}: no +25 taklif button in the sheet", page.get_by_test_id("agent-referral").count() == 0 and "+25" not in page.locator('[role="dialog"]').inner_text())
    check(f"{label}: no Ro‘yxatdan o‘tish button in the sheet", page.get_by_test_id("agent-registrar").count() == 0)
    ctx = page.get_by_test_id("agent-context")
    ctx_text = ctx.inner_text() if ctx.count() else ""
    ctx_h = rect(page, '[data-testid="agent-context"]')
    check(f"{label}: one subtle context line (qadam · karta · xato · prognoz)", ctx.count() == 1 and all(w in ctx_text for w in ("qadam", "karta", "xato", "prognoz")) and ctx_h["h"] <= 20, f"{ctx_text} h={ctx_h['h'] if ctx_h else None}")
    prompts = page.locator('[role="dialog"] button.w-full.rounded-\\[13px\\]')
    prompt_texts = [prompts.nth(i).inner_text().strip() for i in range(prompts.count())]
    check(f"{label}: 4 starter prompts visible", len(prompt_texts) == 4, str(prompt_texts))
    comp = rect(page, '[role="dialog"] input[aria-label="AI Ustozga savol"]')
    check(f"{label}: input bar visible inside the sheet", bool(comp) and comp["right"] <= 390 and comp["w"] >= 150, str(comp))
    page.screenshot(path=os.path.join(V9, "27-ai-ustoz-clean.png"))
    # interactions still work
    page.get_by_test_id("agent-history").click()
    page.wait_for_timeout(450)
    dlg_text = dlg.inner_text()
    check(f"{label}: So‘nggi opens the history panel", "Suhbatlar tarixi" in dlg_text or "Hozircha suhbat yo‘q" in dlg_text or "agent-thread" in dlg.inner_html())
    page.get_by_test_id("agent-new-chat").click()
    page.wait_for_timeout(300)
    page.locator('[role="dialog"][aria-label="AI Ustoz"] button[aria-label="Yopish"]').click()
    page.wait_for_timeout(450)


def main():
    a = make_user("a")
    b = make_user("b")
    print(f"throwaway A {a['email']} ({a['uid']})\nthrowaway B {b['email']} ({b['uid']})")
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            ctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                user_agent=IPHONE_UA,
            )
            page = ctx.new_page()
            attach(page, "fresh-A")
            # logged out first (like a real device), then the new account's session lands in localStorage
            page.goto(BASE, wait_until="load")
            page.wait_for_selector('[data-testid="landing"]', timeout=20000)
            page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(a['token'])})")
            page.reload(wait_until="load")
            page.wait_for_selector('[data-testid="onboarding-host"]', timeout=20000)
            page.wait_for_timeout(1200)

            print("\n— Flow A: fresh account → placement → Bugun")
            check_onboarding_fullscreen(page, "A question")
            page.screenshot(path=os.path.join(V9, "25a-onboarding-question-mobile.png"))
            answer_placement(page)
            page.wait_for_timeout(500)
            check_result_fullscreen(page, "A result")
            page.screenshot(path=os.path.join(V9, "25-onboarding-mobile.png"))
            page.get_by_test_id("onboarding-start").click()
            page.wait_for_selector('[data-testid="tabbar"]', timeout=12000)
            page.wait_for_timeout(900)
            check_bugun_fullwidth(page, "A after start")
            page.screenshot(path=os.path.join(V9, "26-bugun-after-onboarding.png"))

            print("\n— Flow A: AI Ustoz sheet")
            page.locator('button[aria-label="AI Ustoz"]').first.click()
            check_ai_sheet(page, "AI Ustoz")

            print("\n— Flow A: delete account from Profil wipes local state")
            page.get_by_test_id("open-settings").click()
            page.wait_for_selector('[data-testid="settings"]', timeout=8000)
            page.get_by_test_id("settings-delete").scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            page.get_by_test_id("settings-delete").click()
            page.wait_for_selector('[data-testid="settings-delete-word"]', timeout=6000)
            page.get_by_test_id("settings-delete-word").fill(a["email"])
            page.wait_for_timeout(200)
            page.get_by_test_id("settings-delete-confirm").click()
            page.wait_for_selector('[data-testid="landing"]', timeout=35000)
            page.wait_for_timeout(500)
            local = page.evaluate(
                """() => {
                    const raw = localStorage.getItem('kiip-uz.p2.v1');
                    let stage = null, seenIntro = null;
                    try { const s = JSON.parse(raw); stage = s.stage; seenIntro = s.seenIntro; } catch {}
                    return {token: localStorage.getItem('kiip-uz.token.v1'), synced: localStorage.getItem('kiip-uz.syncedAt.v1'), stage, seenIntro};
                }"""
            )
            check("delete: token removed from localStorage", local["token"] is None, str(local))
            check("delete: local store reset (stage null, seenIntro false)", local["stage"] is None and local["seenIntro"] is False, str(local))
            status, _ = api("/api/auth/me", a["token"])
            check("delete: old session no longer answers (401)", status == 401, str(status))
            check("delete: account rows gone from D1", count("users", f"id='{a['uid']}'") == 0)

            print("\n— Flow B: fresh account B on the same device storage after deletion")
            page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(b['token'])})")
            page.reload(wait_until="load")
            page.wait_for_selector('[data-testid="onboarding-host"]', timeout=20000)
            page.wait_for_timeout(700)
            check_onboarding_fullscreen(page, "B question")
            answer_placement(page)
            page.wait_for_timeout(500)
            check_result_fullscreen(page, "B result")
            page.get_by_test_id("onboarding-start").click()
            page.wait_for_selector('[data-testid="tabbar"]', timeout=12000)
            page.wait_for_timeout(900)
            check_bugun_fullwidth(page, "B after start")
            page.locator('button[aria-label="AI Ustoz"]').first.click()
            check_ai_sheet(page, "AI Ustoz (B)")
            ctx.close()
            browser.close()

        print("\n— Cleanup: delete throwaway B via API")
        status, body = api("/api/account", b["token"], "DELETE", {"confirm": b["email"]})
        check("cleanup: B deleted via API", status == 200 and body.get("deleted") is True, f"{status} {json.dumps(body)[:120]}")
        status, _ = api("/api/auth/me", b["token"])
        check("cleanup: B session 401", status == 401, str(status))
        check("cleanup: B rows gone", count("users", f"id='{b['uid']}'") == 0)
    finally:
        # belt and braces: nothing left in D1 even if a UI step failed
        for u in (a, b):
            try:
                if count("users", f"id='{u['uid']}'") > 0:
                    d1(f"DELETE FROM users WHERE id='{u['uid']}';")
                    print(f"  force-removed leftover user {u['uid']}")
            except Exception as e:  # noqa: BLE001
                print(f"  cleanup error for {u['uid']}: {e}")

    print("\n— Console / page errors")
    print("\n".join(errors[:10]) if errors else "none")
    check("zero console/page errors", not errors, "; ".join(errors[:4]))
    failed = [n for n, ok in checks if not ok]
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
    if failed:
        print("FAILED:")
        for n in failed:
            print("  -", n)
        sys.exit(1)


if __name__ == "__main__":
    main()
