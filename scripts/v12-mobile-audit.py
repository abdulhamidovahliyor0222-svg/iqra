#!/usr/bin/env python3
"""v12.1 signed-in mobile audit (#8722) — 390×844, real account, every main tab.

    python3 scripts/v12-mobile-audit.py            # against https://iqra.useclasspilot.com/
    python3 scripts/v12-mobile-audit.py --local    # against the local `vite preview` dist

Creates a throwaway account in D1 (wrangler), signs in with its token on a 390×844 iPhone-sized
viewport, and asserts that no tab pans or clips horizontally:
  · documentElement.scrollWidth <= innerWidth and #main.scrollWidth <= innerWidth on every tab;
  · every visible heading / card / test-id block inside <main> stays within 0..390 px;
  · Settings opens without horizontal overflow;
  · screenshots land in screenshots/v12/bugun-mobile-390.png and settings-mobile-390.png.
The throwaway account is removed afterwards.
"""
import argparse
import hashlib
import json
import os
import secrets
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = "/workspace/tools/bin/chrome-headless-shell"
OUT = os.path.join(ROOT, "screenshots", "v12")
os.makedirs(OUT, exist_ok=True)
LIVE = "https://iqra.useclasspilot.com/"
LOCAL_PORT = 4198
LOCAL = f"http://127.0.0.1:{LOCAL_PORT}/"

results: list[tuple[str, bool, str]] = []
console_errors: list[str] = []


def check(name, ok, note=""):
    results.append((name, bool(ok), note))
    print(("  ✓ " if ok else "  ✗ ") + name + (f" — {note}" if note else ""))


def env():
    e = dict(os.environ)
    e["PATH"] = NODE + ":" + e.get("PATH", "/usr/bin:/bin")
    return e


def d1(sql):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=ROOT, capture_output=True, text=True, env=env(),
    )
    if out.returncode != 0:
        raise SystemExit(f"d1 failed: {out.stdout[-400:]} {out.stderr[-400:]}")
    return json.loads(out.stdout[out.stdout.find("["):])


def make_user():
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = "audit-" + secrets.token_hex(5)
    email = f"audit-{now}-{secrets.token_hex(2)}@iqra-test.local"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','Audit QA','.{uid[:12]}','',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 7200000},{now});")
    d1(
        "INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) "
        f"VALUES ('{uid}',3,70,'standard','[]',{now});"
    )
    return {"uid": uid, "token": token}


def drop_user(u):
    for sql in (
        f"DELETE FROM sessions WHERE user_id='{u['uid']}';",
        f"DELETE FROM user_state WHERE user_id='{u['uid']}';",
        f"DELETE FROM user_stats WHERE user_id='{u['uid']}';",
        f"DELETE FROM placements WHERE user_id='{u['uid']}';",
        f"DELETE FROM users WHERE id='{u['uid']}';",
    ):
        try:
            d1(sql)
        except Exception:
            pass


MEASURE = """() => {
    const vw = window.innerWidth;
    const main = document.getElementById('main');
    const bad = [];
    const inScroller = (el) => {
        let p = el.parentElement;
        while (p && p !== main && p !== document.body) {
            const cs = getComputedStyle(p);
            if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return true;
            p = p.parentElement;
        }
        return false;
    };
    const inClippedDecoration = (el) => {
        let p = el.parentElement;
        while (p && p !== main && p !== document.body) {
            const cs = getComputedStyle(p);
            if (cs.overflowX === 'hidden' || cs.overflowX === 'clip') return true;
            p = p.parentElement;
        }
        return false;
    };
    for (const el of document.querySelectorAll('main h1, main h2, main h3, main p, main article, main section, main button, main [data-testid]')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
            if (inScroller(el) || inClippedDecoration(el)) continue;
            const cs = getComputedStyle(el);
            if (cs.position === 'fixed') continue;
            bad.push({ tag: el.tagName, tid: el.getAttribute('data-testid') || '', txt: (el.textContent || '').trim().slice(0, 40), l: Math.round(r.left), r: Math.round(r.right) });
        }
    }
    return {
        vw,
        docSW: document.documentElement.scrollWidth,
        bodySW: document.body.scrollWidth,
        mainSW: main ? main.scrollWidth : null,
        mainCW: main ? main.clientWidth : null,
        mainScrollLeft: main ? main.scrollLeft : null,
        winScrollX: window.scrollX,
        badCount: bad.length,
        bad: bad.slice(0, 6),
    };
}"""


def tab_audit(page, label):
    m = page.evaluate(MEASURE)
    ok = (
        m["docSW"] <= m["vw"] + 1
        and m["bodySW"] <= m["vw"] + 1
        and (m["mainSW"] is None or m["mainSW"] <= m["vw"] + 1)
        and m["mainScrollLeft"] in (0, None)
        and m["winScrollX"] == 0
        and m["badCount"] == 0
    )
    check(f"{label}: no horizontal overflow / shift", ok, json.dumps(m)[:400])
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--local", action="store_true")
    args = ap.parse_args()
    base = LOCAL if args.local else LIVE

    server = None
    if args.local:
        server = subprocess.Popen(
            [f"{NODE}/npx", "vite", "preview", "--port", str(LOCAL_PORT), "--strictPort", "--host", "127.0.0.1"],
            cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env(),
        )
        for _ in range(80):
            try:
                urllib.request.urlopen(base, timeout=1)
                break
            except Exception:
                time.sleep(0.4)

    user = make_user()
    print(f"Target: {base} · throwaway {user['uid']}")
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            ctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
            )
            page = ctx.new_page()
            page.on("console", lambda m: console_errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_timeout(800)
            page.evaluate(
                "(t) => { localStorage.clear(); localStorage.setItem('kiip-uz.token.v1', t); localStorage.setItem('kiip-uz.theme.v2', 'light'); }",
                user["token"],
            )
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(3200)
            boot = page.evaluate("() => ({ tabbar: !!document.querySelector('[data-testid=tabbar]'), onboarding: !!document.querySelector('[data-testid=onboarding-host]') })")
            check("signed in → app shell (no onboarding)", boot["tabbar"] and not boot["onboarding"], str(boot))

            for key, name in [("bugun", "Bugun"), ("mashq", "Mashq"), ("sinov", "Sinov"), ("natija", "Natija"), ("jamoa", "Jamoa")]:
                loc = page.locator(f"[data-testid=tab-{key}]")
                if loc.count() == 0:
                    check(f"{name}: tab present", False)
                    continue
                loc.first.click()
                page.wait_for_timeout(1300)
                tab_audit(page, name)
                if key == "bugun":
                    page.screenshot(path=os.path.join(OUT, "bugun-mobile-390.png"))
                    # scroll through the whole Bugun page (daily 60-second strip, review card, Ilhom …)
                    height = page.evaluate("() => { const m = document.getElementById('main'); return m ? m.scrollHeight : 0; }")
                    y = 0
                    while y < height:
                        page.evaluate("(y) => document.getElementById('main').scrollTo(0, y)", y)
                        page.wait_for_timeout(180)
                        y += 600
                    page.wait_for_timeout(500)
                    tab_audit(page, "Bugun (scrolled to the end)")
                    page.screenshot(path=os.path.join(OUT, "bugun-mobile-390-bottom.png"))
                    # the 60-second story strip scrolls inside its own box, never the page
                    strip = page.evaluate(
                        """() => {
                            const el = document.querySelector('[data-testid=story-ring]')?.parentElement;
                            if (!el) return null;
                            const cs = getComputedStyle(el);
                            return { ox: cs.overflowX, sw: el.scrollWidth, cw: el.clientWidth, right: Math.round(el.getBoundingClientRect().right) };
                        }"""
                    )
                    check(
                        "Bugun: 60-second strip scrolls inside its own box",
                        bool(strip) and strip["ox"] in ("auto", "scroll") and strip["right"] <= 391,
                        str(strip),
                    )
                    page.evaluate("() => document.getElementById('main').scrollTo(0, 0)")
                    page.wait_for_timeout(400)

            # Settings overlay
            btn = page.locator("[data-testid=open-settings]")
            if btn.count() > 0:
                btn.first.click()
                page.wait_for_timeout(1200)
                m = page.evaluate(
                    """() => {
                        const s = document.querySelector('[data-testid=settings]');
                        const scroller = s ? s.querySelector('.overflow-y-auto') : null;
                        const vw = window.innerWidth;
                        return { vw, docSW: document.documentElement.scrollWidth, settingsSW: s ? s.scrollWidth : null, scrollerSW: scroller ? scroller.scrollWidth : null, scrollerCW: scroller ? scroller.clientWidth : null };
                    }"""
                )
                ok = m["docSW"] <= m["vw"] + 1 and (m["scrollerSW"] is None or m["scrollerSW"] <= (m["scrollerCW"] or 0) + 1)
                check("Settings: no horizontal overflow at 390px", ok, json.dumps(m))
                page.screenshot(path=os.path.join(OUT, "settings-mobile-390.png"))
                close = page.locator("[data-testid=settings] button[aria-label='Yopish']")
                if close.count() > 0:
                    close.first.click()
                    page.wait_for_timeout(500)
            else:
                check("Settings: open-settings button present", False)
            ctx.close()
            browser.close()
    finally:
        drop_user(user)
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except Exception:
                server.kill()

    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots → {OUT}")
    print(f"Console/page errors: {len(console_errors)}")
    for e in console_errors[:8]:
        print("   ", e)
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    for name, _ok, note in failed:
        print("  FAILED:", name, "—", note)
    sys.exit(1 if failed or console_errors else 0)


if __name__ == "__main__":
    main()
