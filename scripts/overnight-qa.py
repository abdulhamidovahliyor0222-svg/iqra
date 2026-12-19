#!/usr/bin/env python3
"""Overnight full-app QA for Iqra (https://iqra.useclasspilot.com).

Covers: landing (all sections, legal sheets, launch film, certificate), auth panel
(Google/KakaoTalk/Telegram/email code/Guest), and every signed-in screen, tab, pill,
accordion, overlay across UZ/EN × Day/Night × General/TOPIK/KIIP at 390×844, 820×1180
and 1440×900.

Run:  python3 scripts/overnight-qa.py [--quick]
Writes screenshots to docs/screenshots/ (curated) and screenshots/overnight/ (raw),
plus screenshots/overnight/report.json.
"""
import hashlib
import json
import os
import re
import secrets
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
# QA run shots stay in the git-ignored screenshots/overnight/ folder; curated portfolio shots in
# docs/screenshots/ are produced separately by scripts/portfolio-shots.py.
OUT_RAW = os.path.join(ROOT, "screenshots", "overnight")
OUT_DOCS = OUT_RAW
os.makedirs(OUT_RAW, exist_ok=True)

QUICK = "--quick" in sys.argv

checks = []          # (ok, area, combo, name, detail)
defects = []         # dicts
console_errors = []


def env():
    e = dict(os.environ)
    e["PATH"] = NODE + ":" + e.get("PATH", "/usr/bin:/bin")
    return e


def d1(sql: str):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=ROOT, capture_output=True, text=True, env=env(),
    )
    if out.returncode != 0:
        raise SystemExit(f"d1 failed: {out.stdout[-300:]} {out.stderr[-300:]}")
    data = json.loads(out.stdout[out.stdout.find("["):])
    return data[0].get("results", []) if isinstance(data, list) else []


def make_user(tag="qa"):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = f"oqa{tag}-" + secrets.token_hex(5)
    email = f"sardor.{secrets.token_hex(3)}@example.com"
    uname = "Sardor"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','{uname}','.{uid[3:13]}','pbkdf2$5000$c2FsdA==$aGFzaA==',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 6 * 3600000},{now});")
    d1(
        "INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) "
        f"VALUES ('{uid}',3,70,'core','[]',{now});"
    )
    return {"uid": uid, "email": email, "token": token}


def drop_user(user):
    u = user["uid"]
    for sql in (
        f"DELETE FROM ai_messages WHERE user_id='{u}';",
        f"DELETE FROM ai_threads WHERE user_id='{u}';",
        f"DELETE FROM agent_history WHERE user_id='{u}';",
        f"DELETE FROM user_identities WHERE user_id='{u}';",
        f"DELETE FROM sessions WHERE user_id='{u}';",
        f"DELETE FROM placements WHERE user_id='{u}';",
        f"DELETE FROM user_state WHERE user_id='{u}';",
        f"DELETE FROM user_files WHERE user_id='{u}';",
        f"DELETE FROM social_posts WHERE user_id='{u}';",
        f"DELETE FROM social_comments WHERE user_id='{u}';",
        f"DELETE FROM social_likes WHERE user_id='{u}';",
        f"DELETE FROM users WHERE id='{u}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def reset_user(user):
    u = user["uid"]
    for sql in (
        f"DELETE FROM user_state WHERE user_id='{u}';",
        f"UPDATE placements SET tier='core', stage=3 WHERE user_id='{u}';",
        f"DELETE FROM ai_threads WHERE user_id='{u}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def check(ok, area, combo, name, detail=""):
    checks.append({"ok": bool(ok), "area": area, "combo": combo, "name": name, "detail": str(detail)[:400]})
    if not ok:
        defects.append({"area": area, "combo": combo, "name": name, "detail": str(detail)[:400]})
        print(f"  FAIL [{area}] {name} — {str(detail)[:220]}")
    return bool(ok)


def overflow(page):
    return page.evaluate(
        """() => {
          const main = document.getElementById('main');
          const doc = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
          const m = main ? Math.max(0, main.scrollWidth - main.clientWidth) : 0;
          const de = document.documentElement;
          return { doc, main: m, body: Math.max(0, document.body.scrollWidth - window.innerWidth) };
        }"""
    )


def wide_elements(page):
    """Visible elements sticking past the right viewport edge (or starting left of 0)."""
    return page.evaluate(
        """() => {
          const vw = window.innerWidth;
          const out = [];
          for (const el of document.querySelectorAll('body *')) {
            const st = getComputedStyle(el);
            if (st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) === 0) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) continue;
            if (r.bottom < 0 || r.top > window.innerHeight) continue;
            // ignore elements clipped by an ancestor with overflow hidden/clip
            let clipped = false, a = el.parentElement;
            while (a && a !== document.body) {
              const s = getComputedStyle(a);
              if (/(hidden|clip)/.test(s.overflowX)) { clipped = true; break; }
              a = a.parentElement;
            }
            if (clipped) continue;
            if (r.right > vw + 1.5 || r.left < -1.5) {
              out.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 60), text: (el.innerText || '').trim().slice(0, 40), right: Math.round(r.right), left: Math.round(r.left), w: Math.round(r.width) });
              if (out.length >= 6) break;
            }
          }
          return out;
        }"""
    )


class Run:
    def __init__(self, browser):
        self.browser = browser
        self.errors = []
        self.tag = ""
        self.combo = ""

    def context(self, w, h):
        ctx = self.browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1,
                                       reduced_motion="reduce" if False else "no-preference")
        return ctx

    def attach(self, page):
        page.on("console", lambda m: self._err(page, m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: self._err(page, f"pageerror: {e}"))

    def _err(self, page, text):
        low = text.lower()
        if any(x in low for x in ("youtube", "googlevideo", "net::err", "failed to load resource", "err_failed", "favicon")):
            return
        self.errors.append({"combo": self.combo, "text": text[:300]})

    def flush_errors(self, area="console"):
        if self.errors:
            uniq = []
            for e in self.errors:
                if e["text"] not in uniq:
                    uniq.append(e["text"])
            check(False, area, self.combo, "console/page errors", "; ".join(uniq[:3]))
            console_errors.extend(self.errors)
            self.errors = []


def seed(page, lang="uz", track="general", theme="light", tier="core", token=None):
    page.evaluate(
        """({ lang, track, theme, tier, token }) => {
          if (token !== undefined) localStorage.clear();
          if (token) localStorage.setItem('kiip-uz.token.v1', token);
          const k = 'kiip-uz.p2.v1';
          let s = {};
          try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {}
          s.version = 1; s.uiLang = lang; s.track = track; s.stage = s.stage || 3; s.tier = tier;
          localStorage.setItem(k, JSON.stringify(s));
          localStorage.setItem('kiip-uz.theme.v2', theme);
        }""",
        {"lang": lang, "track": track, "theme": theme, "tier": tier, "token": token},
    )


def wait_app(page, timeout=9000):
    try:
        page.wait_for_selector("[data-testid='tab-bugun']", timeout=timeout, state="attached")
        page.wait_for_timeout(1500)
        return True
    except Exception:
        return False


def goto_tab(page, key):
    sel = f"[data-testid='tab-{key}']"
    loc = page.locator(sel).first
    if loc.count() and loc.is_visible():
        loc.click()
        page.wait_for_timeout(650)
        return True
    idx = {"bugun": 0, "mashq": 1, "sinov": 2, "natija": 3, "jamoa": 4}.get(key)
    if idx is not None:
        ok = page.evaluate(
            "i => { const b = document.querySelectorAll(\"[data-testid='sidebar'] nav button\")[i]; if (!b) return false; b.click(); return true; }",
            idx,
        )
        if ok:
            page.wait_for_timeout(650)
            return True
    return False


def main_text(page):
    return page.evaluate("() => { const m = document.getElementById('main'); return m ? m.innerText : ''; }")


def shot(page, name, docs=False):
    p = os.path.join(OUT_DOCS if docs else OUT_RAW, name + ".png")
    page.screenshot(path=p)
    return p


# ────────────────────────────── Landing ──────────────────────────────

def landing_checks(run):
    print("\n=== LANDING (signed out) ===")
    vps = [(390, 844), (820, 1180), (1440, 900)]
    for (w, h) in vps:
        for lang in ("uz", "en"):
            for theme in ("light", "dark"):
                if QUICK and not (lang == "uz" and theme == "light"):
                    continue
                combo = f"landing-{w}x{h}-{lang}-{theme}"
                run.combo = combo
                run.errors = []
                ctx = run.context(w, h)
                page = ctx.new_page()
                run.attach(page)
                page.goto(BASE, wait_until="domcontentloaded")
                page.wait_for_timeout(700)
                seed(page, lang, "general", theme, token="")  # clear token, keep lang/theme
                page.reload(wait_until="domcontentloaded")
                page.wait_for_selector("[data-testid='landing']", timeout=12000)
                page.wait_for_timeout(1700)

                area = "landing"
                if w == 390:
                    page.screenshot(path=os.path.join(OUT_DOCS, f"landing-{lang}-{theme}-390.png"))
                elif w == 1440:
                    page.screenshot(path=os.path.join(OUT_DOCS, f"landing-{lang}-{theme}-1440.png"))
                elif w == 820:
                    page.screenshot(path=os.path.join(OUT_DOCS, f"landing-{lang}-{theme}-820.png"))

                body = page.locator("[data-testid='landing']").inner_text()
                # hero + sections exist
                for tid in ("landing-header", "landing-features", "landing-pillars", "landing-footer"):
                    check(page.locator(f"[data-testid='{tid}']").count() >= 1, area, combo, f"section {tid} present")
                check(page.locator("#showcase, [data-testid='showcase'], [id*='showcase']").count() >= 1 or "Showcase" in body or "Namoyish" in body, area, combo, "showcase section present")
                check(page.locator("[data-testid='nav-ilhom']").count() >= 1 and page.locator("[data-testid='nav-jamoa']").count() >= 1, area, combo, "nav Jamoa + Ilhom links")
                # language + theme actually applied
                html_lang = page.evaluate("() => document.documentElement.lang")
                theme_attr = page.evaluate("() => document.documentElement.dataset.theme")
                check(theme_attr == theme, area, combo, "theme applied", f"got {theme_attr}")
                if lang == "en":
                    check("Reply within 48 hours" in body or "within 48 hours" in body, area, combo, "EN footer reply-within-48h copy", body[-200:])
                    check("Answer 48" not in body, area, combo, "old footer typo gone")

                # full scroll: check every section renders text, no horizontal overflow at each stop
                doc_h = page.evaluate("() => document.documentElement.scrollHeight")
                steps = max(1, min(10, round(doc_h / h)))
                bad_over = []
                for i in range(steps + 1):
                    page.evaluate("y => window.scrollTo(0, y)", int(doc_h * i / steps))
                    page.wait_for_timeout(180)
                    o = overflow(page)
                    if o["doc"] > 1:
                        bad_over.append((i, o))
                check(not bad_over, area, combo, "no horizontal overflow while scrolling landing", str(bad_over[:2]))

                # section anchors scroll correctly
                page.evaluate("() => window.scrollTo(0,0)")
                page.wait_for_timeout(250)
                for nav, frag in (("nav-features", "features"), ("nav-showcase", "showcase"), ("nav-jamoa", "jamoa"), ("nav-ilhom", "ilhom")):
                    loc = page.locator(f"[data-testid='{nav}']").first
                    if loc.count() == 0 or not loc.is_visible():
                        # mobile: jump straight to the anchor instead (desktop-only nav links)
                        page.evaluate("f => { const el = document.getElementById(f); if (el) el.scrollIntoView(); }", frag)
                        page.wait_for_timeout(400)
                        sy = page.evaluate("() => window.scrollY")
                        check(sy > 40 or page.evaluate("f => !!document.getElementById(f)", frag), area, combo, f"section #{frag} anchor reachable (mobile)", f"scrollY={sy}")
                        page.evaluate("() => window.scrollTo(0,0)")
                        page.wait_for_timeout(150)
                        continue
                    loc.click()
                    page.wait_for_timeout(700)
                    sy = page.evaluate("() => window.scrollY")
                    check(sy > 40, area, combo, f"{nav} scrolls to section", f"scrollY={sy}")
                    page.evaluate("() => window.scrollTo(0,0)")
                    page.wait_for_timeout(200)

                # footer + FAB overlap at bottom
                page.evaluate("() => { const f = document.querySelector(\"[data-testid='landing-footer']\"); f && f.scrollIntoView({block:'end'}); window.scrollBy(0, 500); }")
                page.wait_for_timeout(600)
                fb = page.evaluate(
                    """() => {
                      const fab = document.querySelector("[data-testid='landing-chat-fab']");
                      const pr = document.querySelector("[data-testid='footer-legal-privacy']");
                      const tm = document.querySelector("[data-testid='footer-legal-terms']");
                      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
                      const hit = (a, b) => Boolean(a && b && !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right));
                      const f = r(fab), p = r(pr), t = r(tm);
                      return { fab: f, privacy: p, terms: t, overlapPrivacy: hit(f, p), overlapTerms: hit(f, t) };
                    }"""
                )
                if fb["fab"] and fb["privacy"]:
                    check(not fb["overlapPrivacy"] and not fb["overlapTerms"], area, combo, "AI Ustoz FAB does not cover footer legal links", str(fb))

                # footer legal sheet opens/closes (privacy) on uz light only
                if lang == "uz" and theme == "light" and w == 390:
                    pr = page.locator("[data-testid='footer-legal-privacy']").first
                    pr.click()
                    page.wait_for_timeout(700)
                    sheet = page.locator("[data-testid^='info-sheet-']").first
                    check(sheet.count() == 1 and sheet.is_visible(), area, combo, "privacy info sheet opens")
                    page.screenshot(path=os.path.join(OUT_DOCS, "landing-privacy-sheet-390.png"))
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(400)
                    check(page.locator("[data-testid^='info-sheet-']").count() == 0 or not sheet.is_visible(), area, combo, "Escape closes info sheet")

                # launch film present on landing
                if w == 390 and lang == "uz" and theme == "light":
                    film = page.locator("video").first
                    check(film.count() >= 1, area, combo, "launch film <video> present")
                    if film.count():
                        src = page.evaluate("() => document.querySelector('video')?.currentSrc || document.querySelector('video')?.src || ''")
                        check("iqra-launch" in src, area, combo, "launch film source is iqra-launch-*", src)
                    # certificate sample clickable?
                    check(page.locator("[data-testid='feature-cert-sample'], [data-testid='feature-cert-preview']").count() >= 1, area, combo, "certificate showcase present")

                run.flush_errors(area)
                ctx.close()


def landing_sheets_and_film(run):
    """Open each footer legal sheet and modal-ish control at 390 and 1440."""
    print("\n=== LANDING modals & footer sheets ===")
    for (w, h) in [(390, 844), (1440, 900)]:
        combo = f"landing-sheets-{w}"
        run.combo = combo
        run.errors = []
        ctx = run.context(w, h)
        page = ctx.new_page()
        run.attach(page)
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(600)
        seed(page, "uz", "general", "light", token="")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid='landing']", timeout=12000)
        page.wait_for_timeout(1300)

        # footer legal links → each sheet
        footer = page.locator("[data-testid='landing-footer']")
        footer.scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        keys = ["privacy", "terms"]
        for key in keys:
            loc = page.locator(f"[data-testid='footer-legal-{key}']").first
            if loc.count() == 0:
                check(False, "landing-modal", combo, f"footer-{key} present")
                continue
            loc.click()
            page.wait_for_timeout(500)
            opened = page.locator("[data-testid^='info-sheet-']").count() >= 1
            check(opened, "landing-modal", combo, f"{key} sheet opens via footer")
            if opened and w == 390:
                shot(page, f"landing-sheet-{key}-390", docs=False)
                o = overflow(page)
                check(o["doc"] <= 1, "landing-modal", combo, f"{key} sheet no overflow", str(o))
            page.keyboard.press("Escape")
            page.wait_for_timeout(350)

        # hero 1-tap socials exist
        for tid in ("hero-google", "hero-kakao", "hero-telegram"):
            check(page.locator(f"[data-testid='{tid}']").count() >= 1, "landing", combo, f"hero 1-tap {tid} present")

        # Start CTA opens auth
        page.evaluate("() => window.scrollTo(0,0)")
        page.wait_for_timeout(300)
        page.locator("[data-testid='landing-start']").first.click()
        page.wait_for_timeout(800)
        check(page.locator("[data-testid='auth-host']").count() == 1, "auth", combo, "landing Start opens auth host")
        auth_text = page.locator("[data-testid='auth-host']").inner_text() if page.locator("[data-testid='auth-host']").count() else ""
        check(page.locator("[data-testid='auth-google']").count() == 1 and page.locator("[data-testid='auth-kakao']").count() == 1
              and page.locator("[data-testid='auth-telegram']").count() == 1, "auth", combo, "Google/KakaoTalk/Telegram 1-tap buttons")
        for tid in ("auth-google", "auth-kakao", "auth-telegram"):
            btn = page.locator(f"[data-testid='{tid}']").first
            if btn.count():
                disabled = btn.get_attribute("disabled")
                check(disabled is None, "auth", combo, f"{tid} enabled (provider configured)", f"disabled={disabled}")
        o = overflow(page)
        check(o["doc"] <= 1, "auth", combo, "auth no horizontal overflow", str(o))
        page.screenshot(path=os.path.join(OUT_DOCS, f"auth-{w}.png"))

        # Telegram opens the 1-tap panel
        btn = page.locator("[data-testid='auth-telegram']").first
        if btn.count() and btn.get_attribute("disabled") is None:
            btn.click()
            page.wait_for_timeout(900)
            check(page.locator("[data-testid='auth-telegram-panel']").count() == 1, "auth", combo, "Telegram 1-tap panel opens")
            shot(page, f"auth-telegram-{w}", docs=False)
            # close it by toggling via Escape / sheet close
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)
            if page.locator("[data-testid='auth-telegram-panel']").count():
                page.locator("[data-testid='auth-telegram']").first.click()
                page.wait_for_timeout(300)
            # close TelegramLoginSheet if it is a modal
            sc = page.locator("[data-testid='tg-sheet-close'], [data-testid='telegram-sheet-close']").first
            if sc.count():
                sc.click()
                page.wait_for_timeout(300)

        # email code panel (auth-code-email)
        code_btn = page.locator("[data-testid='auth-code-email']").first
        if code_btn.count():
            check(page.locator("[data-testid='auth-code-send']").count() == 1, "auth", combo, "6-digit email code form shows email + send button")
            shot(page, f"auth-email-code-{w}", docs=False)

        # Google / Kakao 1-tap redirect (click → external OAuth URL). Use a fresh page and abort the load.
        for prov in ("kakao", "google"):
            pg2 = ctx.new_page()
            pg2.route("**/*", lambda route: route.abort() if any(h in route.request.url for h in ("accounts.google.com", "kauth.kakao.com", "kakao.com")) else route.continue_())
            pg2.goto(BASE, wait_until="domcontentloaded")
            pg2.wait_for_timeout(500)
            seed(pg2, "uz", "general", "light", token="")
            pg2.reload(wait_until="domcontentloaded")
            pg2.wait_for_timeout(900)
            pg2.locator("[data-testid='landing-start']").first.click()
            pg2.wait_for_timeout(900)
            b = pg2.locator(f"[data-testid='auth-{prov}']").first
            if b.count() and b.get_attribute("disabled") is None:
                try:
                    b.click(timeout=3000)
                    pg2.wait_for_timeout(1500)
                except Exception:
                    pass
                url = pg2.url
                host_ok = ("kakao" in url or "kauth" in url) if prov == "kakao" else ("accounts.google.com" in url)
                check(host_ok, "auth", combo, f"{prov} 1-tap redirects to provider OAuth", url[:120])
            else:
                check(False, "auth", combo, f"{prov} button clickable")
            pg2.close()

        # Offline / Guest fallback: API unreachable → guest button appears and enters the app
        pg3 = ctx.new_page()
        pg3.route(re.compile(r".*workers\.dev.*"), lambda route: route.abort())
        pg3.goto(BASE, wait_until="domcontentloaded")
        pg3.wait_for_timeout(500)
        seed(pg3, "uz", "general", "light", token="")
        pg3.reload(wait_until="domcontentloaded")
        pg3.wait_for_timeout(1200)
        pg3.locator("[data-testid='landing-start']").first.click()
        pg3.wait_for_timeout(2500)
        guest = pg3.locator("[data-testid='auth-guest']").first
        if guest.count():
            guest.click()
            pg3.wait_for_timeout(1200)
            entered = pg3.locator("[data-testid='onboarding-host'], [data-testid='tab-bugun']").count() >= 1
            check(entered, "auth", combo, "Offline guest/demo fallback enters the app")
        else:
            check(False, "auth", combo, "Offline guest/demo button shown when API unreachable")
        pg3.close()


        run.flush_errors("auth")
        ctx.close()


# ────────────────────────────── Signed-in app sweep ──────────────────────────────

UZ_WORDS = [" bugun", " mashq", " sinov", " natija", "uchun", "bilan", "qanday", "kerak", "o‘rgan", "o'rgan", "boshlash", "yopish", "saqlash", "qaytish", "karta", "so‘z", "so'z", "savol", "javob", "daqiqa", "hafta", "xato", "tugadi", "topshir", "tayyor", "daraja", "kunda", "koreyscha", "o‘zbekcha", "o'zbekcha"]


def uz_leaks(text):
    low = " " + text.lower().replace("\n", " ")
    found = []
    for w in UZ_WORDS:
        if w in low:
            i = low.find(w)
            found.append(snippet(low[max(0, i - 22):i + 30]))
    return found[:5]


def snippet(s):
    return " ".join(s.split())[:70]


def app_sweep(run, user, w, h, lang, track, theme, deep=True, docs=False):
    combo = f"app-{w}x{h}-{lang}-{track}-{theme}"
    run.combo = combo
    run.errors = []
    area = "app"
    reset_user(user)
    ctx = run.context(w, h)
    page = ctx.new_page()
    run.attach(page)
    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_timeout(500)
    seed(page, lang, track, theme, token=user["token"])
    page.reload(wait_until="domcontentloaded")
    ok = wait_app(page)
    check(ok, area, combo, "signed-in app shell loads")
    if not ok:
        run.flush_errors(area)
        ctx.close()
        return

    tag = f"{w}-{lang}-{track}-{theme}"
    # ── Bugun ──
    goto_tab(page, "bugun")
    txt = main_text(page)
    check(page.locator("[data-testid='plan-summary']").count() == 1, area, combo, "Bugun plan summary present")
    check(page.locator("[data-testid='plan-minutes']").count() == 1 and page.locator("[data-testid='plan-xp']").count() == 1, area, combo, "Bugun plan minutes + XP present")
    check(page.locator("[data-testid='today-video-card']").count() == 1, area, combo, "Today's Video Lesson card present")
    vcard = page.locator("[data-testid='today-video-card']").first
    if vcard.count():
        vl = vcard.get_attribute("data-lang") or ""
        check(vl == lang, area, combo, "Today's video matches interface language", f"video lang={vl}, ui={lang}")
    check(page.locator("[data-testid='quiz-battle-card']").count() == 1, area, combo, "Quiz Battle card present")
    check(page.locator("[data-testid='audio-week-card']").count() == 1, area, combo, "Audio lesson card present")
    check(page.locator("[data-testid='week-infographic']").count() == 1, area, combo, "7-day XP infographic present")
    check(page.locator("[data-testid='bugungi-ilhom']").count() == 1, area, combo, "Bugungi ilhom card present")
    dday = page.locator("[data-testid='kiip-dday-banner']").count() or ("KIIP" in txt and ("D-2" in txt or "D-3" in txt or "2027" in txt))
    check(bool(dday), area, combo, "KIIP D-Day banner present")
    if docs and w == 390 and lang == "uz" and theme == "light":
        shot(page, f"bugun-{track}-{theme}-390", docs=True)
    if docs and w == 1440 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "bugun-desktop", docs=True)
    if docs and w == 820 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "bugun-tablet-820", docs=True)
    o = overflow(page)
    check(o["doc"] <= 1 and o["main"] <= 1, area, combo, "Bugun overflow clean", str(o))
    if lang == "en":
        leaks = uz_leaks(txt)
        check(not leaks, area, combo, "Bugun EN has no Uzbek UI words", str(leaks))

    # Quiz battle overlay
    if page.locator("[data-testid='battle-start']").count():
        page.locator("[data-testid='battle-start']").first.click()
        page.wait_for_timeout(600)
        has_overlay = page.locator("[data-testid='battle-overlay']").count() >= 1
        check(has_overlay, area, combo, "Quiz Battle overlay opens")
        if has_overlay:
            shot(page, f"battle-{tag}", docs=False)
            o = overflow(page)
            check(o["doc"] <= 1, area, combo, "Quiz Battle overlay no overflow", str(o))
            if deep and lang == "uz" and track == "general":
                opt = page.locator("[data-testid^='battle-option-']").first
                if opt.count():
                    opt.click()
                    page.wait_for_timeout(500)
            if page.locator("[data-testid='battle-close-x']").count():
                page.locator("[data-testid='battle-close-x']").first.click()
            elif page.locator("[data-testid='battle-close']").count():
                page.locator("[data-testid='battle-close']").first.click()
            else:
                page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            if page.locator("[data-testid='battle-overlay']").count():
                # backdrop click (dialog closes on e.target === currentTarget)
                page.mouse.click(4, max(120, h // 2))
                page.wait_for_timeout(300)
            page.wait_for_timeout(300)

    # ── Mashq ──
    goto_tab(page, "mashq")
    txt = main_text(page)
    check(len(txt) > 80, area, combo, "Mashq renders content")
    o = overflow(page)
    check(o["doc"] <= 1 and o["main"] <= 1, area, combo, "Mashq overflow clean", str(o))
    if lang == "en":
        leaks = uz_leaks(txt)
        check(not leaks, area, combo, "Mashq EN has no Uzbek UI words", str(leaks))
    # count rows available
    rows = page.locator("#main button, #main [role='button']").count()
    check(rows >= 6, area, combo, "Mashq has practice rows/tiles", f"{rows} controls")
    check(page.locator("[data-testid='mashq-core']").count() == 1, area, combo, "Mashq core review rows present")
    check(page.locator("[data-testid='mashq-tools']").count() == 1, area, combo, "Mashq tools/media rows present")
    if track == "kiip":
        check(page.locator("[data-testid='mashq-rubric-coach']").count() == 1, area, combo, "Mashq KIIP oral rubric coach present")
        check(page.locator("[data-testid='mashq-textbook-map']").count() == 1, area, combo, "Mashq textbook map present")
    if docs and w == 390 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "mashq-390", docs=True)
    if docs and w == 1440 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "mashq-desktop", docs=True)

    # ── Sinov ──
    goto_tab(page, "sinov")
    txt = main_text(page)
    check(len(txt) > 80, area, combo, "Sinov renders content")
    o = overflow(page)
    check(o["doc"] <= 1 and o["main"] <= 1, area, combo, "Sinov overflow clean", str(o))
    if track == "kiip":
        # default written tab
        check(page.locator("[data-testid='seg-sinov-mode-yozma']").count() == 1 and page.locator("[data-testid='seg-sinov-mode-ogzaki']").count() == 1, area, combo, "Sinov KIIP written/oral switcher present")
        check("Sinovni boshlash" in txt or "Start the exam" in txt or "Sinov" in txt, area, combo, "Sinov KIIP written exam panel renders")
        # D-Day banner → modal with «KIIP in Busan» guide
        if page.locator("[data-testid='kiip-dday-open']").count():
            page.locator("[data-testid='kiip-dday-open']").first.click()
            page.wait_for_timeout(600)
            modal = page.locator("[data-testid='kiip-dday-modal']").count() == 1
            check(modal and page.locator("[data-testid='busan-guide']").count() == 1, area, combo, "D-Day modal with Busan KIIP guide opens")
            if modal:
                o = overflow(page)
                check(o["doc"] <= 1, area, combo, "D-Day modal no overflow", str(o))
                if deep and lang == "uz" and theme == "light" and w == 390:
                    shot(page, "kiip-dday-modal-390", docs=False)
                if page.locator("[data-testid='kiip-dday-modal-close']").count():
                    page.locator("[data-testid='kiip-dday-modal-close']").first.click()
                page.wait_for_timeout(400)
        # oral tab: gap calculator + oral rubric coach (3/5 vs 5/5)
        page.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
        page.wait_for_timeout(600)
        otxt = main_text(page)
        check(page.locator("[data-testid='gap-calculator']").count() == 1, area, combo, "Sinov 81/85 Level-5 gap calculator present")
        check(page.locator("[data-testid='oral-rubric-compare'], [data-testid^='rubric-']").count() >= 1, area, combo, "Sinov oral rubric coach present")
        check("5/5" in otxt or "3/5" in otxt or "간접화법" in otxt or "Rubric" in otxt or "rubrika" in otxt.lower(), area, combo, "Sinov rubric coach shows 3/5 vs 5/5 content")
        o = overflow(page)
        check(o["doc"] <= 1 and o["main"] <= 1, area, combo, "Sinov oral tab overflow clean", str(o))
        if deep and lang == "uz" and theme == "light" and w == 390:
            shot(page, "sinov-ogzaki-390", docs=False)
        page.locator("[data-testid='seg-sinov-mode-yozma']").first.click()
        page.wait_for_timeout(400)
    else:
        check(page.locator("[data-testid='track-mock']").count() == 1 and page.locator("[data-testid='track-drill']").count() == 1, area, combo, "Sinov mock + quick drill present")
    if lang == "en":
        leaks = uz_leaks(txt)
        if leaks:
            check(False, area, combo, "Sinov EN has no Uzbek UI words", str(leaks))
    if docs and w == 390 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "sinov-390", docs=True)
    if docs and w == 1440 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "sinov-desktop", docs=True)

    # ── Natija ──
    goto_tab(page, "natija")
    txt = main_text(page)
    check(page.locator("[data-testid='natija-hero']").count() == 1, area, combo, "Natija compact hero present")
    check(page.locator("[data-testid='natija-tabs']").count() == 1, area, combo, "Natija 3-pill switcher present")
    for pill in ("overview", "trophies", "roadmap"):
        loc = page.locator(f"[data-testid='natija-tab-{pill}']").first
        if loc.count() == 0:
            check(False, area, combo, f"Natija pill {pill} exists")
            continue
        loc.click()
        page.wait_for_timeout(500)
        o = overflow(page)
        check(o["doc"] <= 1 and o["main"] <= 1, area, combo, f"Natija {pill} overflow clean", str(o))
        if pill == "trophies":
            check(page.locator("[data-testid='natija-trophies']").count() == 1, area, combo, "Natija Trophies grid present")
            check(page.locator("[data-testid='natija-certificates']").count() == 1, area, combo, "Natija Certificates block present")
        if pill == "roadmap":
            check(page.locator("[data-testid='natija-roadmap']").count() == 1, area, combo, "Natija Roadmap card present")
        if docs and w == 390 and lang == "uz" and theme == "light" and track == "kiip":
            shot(page, f"natija-{pill}-390", docs=True)
    loc = page.locator("[data-testid='natija-tab-overview']").first
    if loc.count():
        loc.click()
        page.wait_for_timeout(400)
    check(page.locator("[data-testid='natija-mistakes-row']").count() == 1, area, combo, "Mistake notebook row present")
    if lang == "en":
        leaks = uz_leaks(txt)
        if leaks:
            check(False, area, combo, "Natija EN has no Uzbek UI words", str(leaks))
    if docs and w == 1440 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "natija-desktop", docs=True)

    # ── Jamoa ──
    goto_tab(page, "jamoa")
    page.wait_for_timeout(800)
    txt = main_text(page)
    check(len(txt) > 60, area, combo, "Jamoa renders content")
    check(page.locator("[data-testid='speaking-leaderboard']").count() >= 1, area, combo, "Jamoa leaderboard present")
    check(page.locator("[data-testid='post-compose'], [data-testid='empty-post-btn']").count() >= 1, area, combo, "Jamoa composer control present")
    o = overflow(page)
    check(o["doc"] <= 1 and o["main"] <= 1, area, combo, "Jamoa overflow clean", str(o))
    if lang == "en":
        leaks = uz_leaks(txt)
        if leaks:
            check(False, area, combo, "Jamoa EN has no Uzbek UI words", str(leaks))
    if docs and w == 390 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "jamoa-390", docs=True)
    if docs and w == 1440 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "jamoa-desktop", docs=True)

    # ── Settings ──
    open_btn = page.locator("[data-testid='open-settings']").first
    if open_btn.count() and open_btn.is_visible():
        open_btn.click()
    else:
        page.evaluate("() => document.querySelector(\"[data-testid='sidebar-profile']\")?.click()")
    page.wait_for_timeout(700)
    check(page.locator("[data-testid='settings']").count() == 1, area, combo, "Settings opens")
    o = overflow(page)
    check(o["doc"] <= 1, area, combo, "Settings overflow clean", str(o))
    if docs and w == 390 and lang == "uz" and theme == "light" and track == "kiip":
        shot(page, "settings-390", docs=True)
    # accordions
    for acc in ("til", "korinish", "handle", "ulanish", "telegram", "fayllar", "ai", "hisob"):
        loc = page.locator(f"[data-testid='settings-accordion-{acc}']").first
        if loc.count() == 0:
            check(False, area, combo, f"Settings accordion {acc} present")
            continue
        sec = page.locator(f"[data-testid='settings-section-{acc}']").first
        if sec.get_attribute("data-open") != "true":
            loc.click()
            page.wait_for_timeout(350)
        is_open = sec.get_attribute("data-open") == "true"
        check(is_open, area, combo, f"Settings accordion {acc} opens")
        o = overflow(page)
        check(o["doc"] <= 1, area, combo, f"Settings {acc} no overflow", str(o))
        if acc == "telegram":
            knob = page.locator("[data-testid='tg-notify-knob']").first
            if knob.count():
                box = knob.bounding_box()
                check(box and 44 <= box["width"] <= 52 and 24 <= box["height"] <= 32, area, combo, "Telegram toggle knob 48×28 clean", str(box))
        if acc == "ulanish":
            check(page.locator("[data-testid='identities-list']").count() == 1, area, combo, "Linked accounts list present")
            shot(page, f"settings-linked-{tag}", docs=False)
        if acc == "til" and deep:
            # switch goal to each tier and verify Bugun plan follows and never snaps back
            for tier, mins in (("standard", "80"), ("full", "120"), ("core", "45")):
                b = page.locator(f"[data-testid='settings-tier-{tier}']").first
                b.click()
                page.wait_for_timeout(450)
                note = page.locator("[data-testid='daily-goal-note']").inner_text()
                check(mins in note, area, combo, f"Daily goal {mins} selected in Settings", note[:120])
            # back to standard for coverage of 80 plan
            page.locator("[data-testid='settings-tier-standard']").first.click()
            page.wait_for_timeout(400)
        if acc == "korinish":
            shot(page, f"settings-appearance-{tag}", docs=False)
    # close settings
    close_btn = page.locator("[data-testid='settings'] button[aria-label='Yopish'], [data-testid='settings'] button[aria-label='Close']").first
    if close_btn.count():
        close_btn.click()
    else:
        page.keyboard.press("Escape")
    page.wait_for_timeout(500)
    check(page.locator("[data-testid='settings']").count() == 0, area, combo, "Settings closes")

    # verify goal (standard=80) persisted into Bugun plan after reopen
    goto_tab(page, "bugun")
    if deep:
        pm = page.locator("[data-testid='plan-minutes']").first
        if pm.count():
            ptxt = pm.inner_text()
            check("80" in ptxt, area, combo, "Bugun plan reflects 80-min goal after Settings change", ptxt[:60])
    page.reload(wait_until="domcontentloaded")
    wait_app(page)
    goto_tab(page, "bugun")
    if deep:
        pm = page.locator("[data-testid='plan-minutes']").first
        if pm.count():
            ptxt = pm.inner_text()
            check("80" in ptxt, area, combo, "80-min goal survives reload (no snap-back)", ptxt[:60])

    # reset tier to core for next combos
    page.evaluate("() => { try { const k='kiip-uz.p2.v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.tier='core'; localStorage.setItem(k, JSON.stringify(s)); } catch(e){} }")

    # ── AI Ustoz ──
    ab = page.locator("[data-testid='agent-button']").first
    if ab.count() and ab.is_visible():
        ab.click()
    else:
        # desktop: sidebar AI Ustoz action
        page.evaluate("() => document.querySelector(\"[data-testid='sidebar-agent']\")?.click()")
    if True:
        page.wait_for_timeout(700)
        check(page.locator("[data-testid='agent-sheet']").count() == 1, area, combo, "AI Ustoz sheet opens")
        if page.locator("[data-testid='agent-sheet']").count():
            o = overflow(page)
            check(o["doc"] <= 1, area, combo, "AI Ustoz no overflow", str(o))
            head_box = page.evaluate("() => { const h = document.querySelector(\"[data-testid='agent-sheet'] header\"); const r = h ? h.getBoundingClientRect() : null; return r ? {h: r.height} : null; }")
            check(head_box and 48 <= head_box["h"] <= 56, area, combo, "AI Ustoz 1-row 52px header", str(head_box))
            # history drawer
            hb = page.locator("[data-testid='agent-history']").first
            if hb.count():
                hb.click()
                page.wait_for_timeout(450)
                check(page.locator("[data-testid='agent-history-list'], [data-testid='agent-history-empty']").count() >= 1, area, combo, "Recent chats drawer opens")
                page.keyboard.press("Escape")
                page.wait_for_timeout(350)
            if docs and w == 390 and lang == "uz" and theme == "light" and track == "kiip":
                shot(page, "ai-ustoz-390", docs=True)
            if docs and w == 1440 and lang == "uz" and theme == "light" and track == "kiip":
                shot(page, "ai-ustoz-desktop", docs=True)
            cb = page.locator("[data-testid='agent-close']").first
            if cb.count():
                cb.click()
            else:
                page.keyboard.press("Escape")
            page.wait_for_timeout(450)
    else:
        check(False, area, combo, "AI Ustoz button present")

    run.flush_errors(area)
    ctx.close()


def mashq_overlays(run, user, w, h, lang, theme):
    """Open every Mashq tool / overlay and verify it renders, fits, closes."""
    combo = f"overlays-{w}-{lang}-{theme}"
    run.combo = combo
    run.errors = []
    reset_user(user)
    ctx = run.context(w, h)
    page = ctx.new_page()
    run.attach(page)
    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_timeout(500)
    seed(page, lang, "kiip", theme, token=user["token"])
    page.reload(wait_until="domcontentloaded")
    if not wait_app(page):
        check(False, "overlay", combo, "app load for overlays")
        ctx.close()
        return
    goto_tab(page, "mashq")
    page.wait_for_timeout(700)

    BACK = "button[aria-label='Orqaga']:visible, button[aria-label='Back']:visible, button[aria-label='Chiqish']:visible, button[aria-label='Yopish']:visible, button[aria-label='Close']:visible, button[aria-label='Sign out']:visible, [data-testid='audio-back']:visible"

    def back_to_mashq(tries=4):
        for _ in range(tries):
            if page.locator(BACK).count() == 0:
                break
            page.locator(BACK).first.click()
            page.wait_for_timeout(450)
        if page.locator("[data-testid='mashq-core']").count() == 0 or page.locator("[data-testid='tab-bugun']").count() == 0:
            page.reload(wait_until="domcontentloaded")
            wait_app(page)
            goto_tab(page, "mashq")
            page.wait_for_timeout(500)

    # each tool: (key, title regex on a #main button)
    tile_specs = [
        ("sozlar", re.compile(r"^(So['‘’]zlar|Words)\b", re.I)),
        ("grammatika", re.compile(r"^(Grammatika|Grammar)\b", re.I)),
        ("oqish", re.compile(r"^(O['‘’]qish|Reading)\b", re.I)),
        ("gapirish", re.compile(r"^(Gapirish|Speaking)\b", re.I)),
        ("xatolar", re.compile(r"^(Xatolar|Mistakes)\b", re.I)),
        ("materiallar", re.compile(r"(Video va audio|Video & audio|KIIP video|TOPIK video|KIIP videos|TOPIK video lessons)", re.I)),
    ]

    opened = []
    for key, rx in tile_specs:
        btns = page.locator("#main button")
        idx = -1
        n = btns.count()
        for i in range(n):
            try:
                t = (btns.nth(i).inner_text() or "").strip()
            except Exception:
                continue
            if rx.search(t):
                idx = i
                break
        if idx < 0:
            check(False, "overlay", combo, f"Mashq tool tile found: {key}")
            continue
        try:
            btns.nth(idx).scroll_into_view_if_needed()
            btns.nth(idx).click(timeout=8000)
            page.wait_for_timeout(1100)
            # did a full-screen overlay open? A visible back arrow appears on every tool sheet.
            has_back = page.locator(BACK).count() > 0
            studio = page.locator("[data-testid='video-studio']:visible").count() > 0
            audio = page.locator("[data-testid='audio-studio']:visible").count() > 0
            o = overflow(page)
            check((has_back or studio or audio) and o["doc"] <= 1, "overlay", combo, f"tool '{key}' opens cleanly", f"back={has_back} studio={studio} audio={audio} ov={o}")
            if has_back or studio or audio:
                opened.append(key)
                shot(page, f"overlay-{key}-{w}-{lang}-{theme}", docs=False)
                overlay_txt = page.locator("body").inner_text()
                if lang == "en":
                    leaks = uz_leaks(overlay_txt)
                    if leaks:
                        check(False, "overlay", combo, f"tool '{key}' EN overlay has Uzbek words", str(leaks))
                # inside Materiallar: open Video Studio and verify its list renders, then back
                if key == "materiallar" and page.locator("[data-testid='open-studio']").count():
                    page.locator("[data-testid='open-studio']").first.click()
                    page.wait_for_timeout(1200)
                    check(page.locator("[data-testid='video-studio']").count() == 1, "overlay", combo, "Video Studio opens from Materiallar")
                    o = overflow(page)
                    check(o["doc"] <= 1, "overlay", combo, "Video Studio no overflow", str(o))
                    back_to_mashq(tries=4)
                else:
                    back_to_mashq(tries=2)
            # if the click opened nothing at all, keep going; reload to be safe
            if page.locator("[data-testid='mashq-core']").count() == 0:
                page.reload(wait_until="domcontentloaded")
                wait_app(page)
                goto_tab(page, "mashq")
        except Exception as e:
            check(False, "overlay", combo, f"tool '{key}' click error", str(e)[:160])
            back_to_mashq(tries=3)

    check(len(opened) >= 6, "overlay", combo, "Mashq tools discovered and opened", f"{len(opened)}: {opened}")

    run.flush_errors("overlay")
    ctx.close()



CONTRAST_JS = """() => {
  function parse(c){ const m = c.match(/rgba?\\(([^)]+)\\)/); if(!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function lum(c){ const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function contrast(a, b){ const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }
  function bgOf(el){
    let n = el; const layers = [];
    while (n && n !== document.documentElement) {
      const st = getComputedStyle(n);
      if (n.classList && n.classList.contains('landing-nav-top')) return { r: 14, g: 43, b: 42, a: 1 };
      if (st.backgroundImage && st.backgroundImage !== 'none') return null;
      const c = parse(st.backgroundColor);
      if (c && c.a > 0.01) { layers.push(c); if (c.a >= 0.999) break; }
      n = n.parentElement;
    }
    let base;
    if (layers.length && layers[layers.length - 1].a >= 0.999) base = layers.pop();
    else {
      base = parse(getComputedStyle(document.body).backgroundColor) || { r: 250, g: 248, b: 245, a: 1 };
      if (base.a < 0.999) base = { r: 250, g: 248, b: 245, a: 1 };
    }
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i]; const a = l.a;
      base = { r: l.r * a + base.r * (1 - a), g: l.g * a + base.g * (1 - a), b: l.b * a + base.b * (1 - a), a: 1 };
    }
    return base;
  }
  const out = []; const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length > 0) continue;
    const txt = (el.innerText || '').trim();
    if (txt.length < 2) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) < 0.9) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > window.innerHeight) continue;
    let hiddenAnc = false, a = el.parentElement;
    while (a && a !== document.body) { const s = getComputedStyle(a); if (parseFloat(s.opacity) < 0.9) { hiddenAnc = true; break; } a = a.parentElement; }
    if (hiddenAnc) continue;
    const fg0 = parse(st.color); if (!fg0) continue;
    const bg = bgOf(el); if (!bg) continue;
    const fg = fg0.a < 0.999 ? { r: fg0.r * fg0.a + bg.r * (1 - fg0.a), g: fg0.g * fg0.a + bg.g * (1 - fg0.a), b: fg0.b * fg0.a + bg.b * (1 - fg0.a), a: 1 } : fg0;
    const c = contrast(fg, bg);
    const size = parseFloat(st.fontSize); const bold = parseInt(st.fontWeight) >= 600;
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    if (c < need) {
      const key = txt.slice(0, 24) + c.toFixed(1);
      if (!seen.has(key)) { seen.add(key); out.push({ text: txt.slice(0, 46), ratio: +c.toFixed(2), need, color: st.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')', size: Math.round(size) }); }
      if (out.length >= 15) break;
    }
  }
  return out;
}"""


def contrast_scan(page, area, combo, label):
    found = []
    scroller = page.evaluate("() => !!document.getElementById('main')")
    for frac in (0, 0.45, 0.9):
        if scroller:
            page.evaluate("f => { const m = document.getElementById('main'); if (m) m.scrollTop = (m.scrollHeight - m.clientHeight) * f; }", frac)
        else:
            page.evaluate("f => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * f)", frac)
        page.wait_for_timeout(300)
        res = page.evaluate(CONTRAST_JS)
        for r in res:
            key = r["text"][:20] + str(r["ratio"])
            if key not in [x["text"][:20] + str(x["ratio"]) for x in found]:
                found.append(r)
    if scroller:
        page.evaluate("() => { const m = document.getElementById('main'); if (m) m.scrollTop = 0; }")
    else:
        page.evaluate("() => window.scrollTo(0, 0)")
    if found:
        check(False, area, combo, f"contrast AA on {label}", str(found[:4]))
    else:
        check(True, area, combo, f"contrast AA on {label}")
    return found


def extras(run, user):
    """Track switcher via Settings UI, Audio Studio, Jamoa composer, contrast scans."""
    print("\n=== EXTRAS: track switcher, audio studio, Jamoa composer ===")
    combo = "extras-390-uz-light"
    run.combo = combo
    run.errors = []
    reset_user(user)
    ctx = run.context(390, 844)
    page = ctx.new_page()
    run.attach(page)
    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_timeout(500)
    seed(page, "uz", "general", "light", token=user["token"])
    page.reload(wait_until="domcontentloaded")
    check(wait_app(page), "extras", combo, "app loads for extras")

    # 1. Track switch through Settings UI
    page.locator("[data-testid='open-settings']").first.click()
    page.wait_for_timeout(700)
    check(page.locator("[data-testid='settings-track-kiip']").count() == 1, "extras", combo, "Settings has single-track switcher (Umumiy/TOPIK/KIIP)")
    page.locator("[data-testid='settings-track-kiip']").first.click()
    page.wait_for_timeout(600)
    check(page.locator("[data-testid='settings-track-kiip']").first.get_attribute("aria-pressed") == "true", "extras", combo, "KIIP track selected in Settings")
    page.locator("[data-testid='settings'] button[aria-label='Yopish'], [data-testid='settings'] button[aria-label='Close']").first.click()
    page.wait_for_timeout(600)
    goto_tab(page, "bugun")
    txt = main_text(page)
    check("KIIP" in txt and page.locator("[data-testid='kiip-dday-banner']").count() == 1, "extras", combo, "Bugun follows the KIIP track after Settings switch")
    page.reload(wait_until="domcontentloaded")
    wait_app(page)
    goto_tab(page, "bugun")
    check("KIIP" in main_text(page) and page.locator("[data-testid='kiip-dday-banner']").count() == 1, "extras", combo, "Track switch survives reload")
    # switch to TOPIK then back to general via UI
    page.locator("[data-testid='open-settings']").first.click()
    page.wait_for_timeout(600)
    page.locator("[data-testid='settings-track-topik']").first.click()
    page.wait_for_timeout(500)
    page.locator("[data-testid='settings'] button[aria-label='Yopish'], [data-testid='settings'] button[aria-label='Close']").first.click()
    page.wait_for_timeout(500)
    goto_tab(page, "sinov")
    check(page.locator("[data-testid='track-mock']").count() == 1 and page.locator("[data-testid='seg-sinov-topik-level-topik1']").count() == 1 and page.locator("[data-testid='seg-sinov-topik-level-topik2']").count() == 1, "extras", combo, "Sinov follows the TOPIK track (mock + TOPIK I/II switcher)")

    # 2. Audio Studio from Mashq (KIIP audio)
    reset_user(user)
    seed(page, "uz", "kiip", "light", token=user["token"])
    page.reload(wait_until="domcontentloaded")
    wait_app(page)
    goto_tab(page, "mashq")
    page.wait_for_timeout(600)
    btns = page.locator("#main button")
    clicked = False
    for i in range(btns.count()):
        t = (btns.nth(i).inner_text() or "").lower()
        if "audio" in t and ("kiip" in t or "topik" in t or "ovozli" in t):
            btns.nth(i).scroll_into_view_if_needed()
            btns.nth(i).click()
            clicked = True
            break
    page.wait_for_timeout(1100)
    check(clicked and page.locator("[data-testid='audio-studio']").count() == 1, "extras", combo, "Audio Studio opens from Mashq")
    if page.locator("[data-testid='audio-studio']").count():
        if page.locator("[data-testid='audio-play']").count() == 0:
            les = page.locator("[data-testid^='audio-lesson-']")
            if les.count():
                les.first.click()
                page.wait_for_timeout(900)
        check(page.locator("[data-testid='audio-player']").count() == 1 and page.locator("[data-testid='audio-play']").count() == 1, "extras", combo, "Audio Studio opens a lesson with player + play control")
        o = overflow(page)
        check(o["doc"] <= 1, "extras", combo, "Audio Studio no overflow", str(o))
        shot(page, "overlay-audio-studio-390-uz-light", docs=False)
        # play → back: the lesson docks into the persistent Spotify-style mini-player
        try:
            page.locator("[data-testid='audio-play']").first.click()
            page.wait_for_timeout(2200)
            page.locator("[data-testid='audio-back']").first.click()
            page.wait_for_timeout(700)
            mini = page.locator("[data-testid='audio-mini-player']").count() >= 1
            check(mini, "extras", combo, "Audio Studio docks into the persistent mini-player on back")
            if mini:
                shot(page, "audio-mini-player-390", docs=False)
                page.locator("[data-testid='audio-mini-close']").first.click()
                page.wait_for_timeout(400)
        except Exception as e:
            check(False, "extras", combo, "Audio Studio play → mini-player flow", str(e)[:140])

    # 3. Jamoa composer opens & closes
    goto_tab(page, "jamoa")
    page.wait_for_timeout(900)
    pc = page.locator("[data-testid='post-compose']").first
    if pc.count():
        pc.click()
        page.wait_for_timeout(600)
        check(page.locator("[data-testid='jamoa-sheet']").count() == 1 and page.locator("[data-testid='post-title']").count() == 1 and page.locator("[data-testid='post-send']").count() == 1, "extras", combo, "Jamoa Share composer opens with title, body and post button")
        shot(page, "jamoa-composer-390", docs=False)
        page.locator("[data-testid='jamoa-sheet'] button[aria-label='Yopish'], [data-testid='jamoa-sheet'] button[aria-label='Close']").first.click()
        page.wait_for_timeout(500)
        check(page.locator("[data-testid='jamoa-sheet']").count() == 0, "extras", combo, "Jamoa composer closes")
    else:
        check(False, "extras", combo, "Jamoa composer trigger present")

    run.flush_errors("extras")
    ctx.close()

    # 4. Contrast scans: tabs + settings + AI Ustoz, 390 light/dark and 1440 light
    print("\n=== EXTRAS: contrast AA scans ===")
    for (w, h, lang, theme) in [(390, 844, "uz", "light"), (390, 844, "uz", "dark"), (390, 844, "en", "dark"), (1440, 900, "uz", "light")]:
        combo = f"contrast-{w}-{lang}-{theme}"
        run.combo = combo
        run.errors = []
        reset_user(user)
        ctx = run.context(w, h)
        page = ctx.new_page()
        run.attach(page)
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(500)
        seed(page, lang, "kiip", theme, token=user["token"])
        page.reload(wait_until="domcontentloaded")
        if not wait_app(page):
            check(False, "contrast", combo, "app loads for contrast")
            ctx.close()
            continue
        for tabkey in ("bugun", "mashq", "sinov", "natija", "jamoa"):
            goto_tab(page, tabkey)
            page.wait_for_timeout(500)
            contrast_scan(page, "contrast", combo, tabkey)
        # settings + agent
        if w == 390:
            page.locator("[data-testid='open-settings']").first.click()
        else:
            page.evaluate("() => document.querySelector(\"[data-testid='sidebar-profile']\")?.click()")
        page.wait_for_timeout(700)
        contrast_scan(page, "contrast", combo, "settings")
        page.locator("[data-testid='settings'] button[aria-label='Yopish'], [data-testid='settings'] button[aria-label='Close']").first.click()
        page.wait_for_timeout(500)
        ab = page.locator("[data-testid='agent-button']").first
        if ab.count() and ab.is_visible():
            ab.click()
        else:
            page.evaluate("() => document.querySelector(\"[data-testid='sidebar-agent']\")?.click()")
        page.wait_for_timeout(700)
        # agent sheet has its own scroll container
        contrast_scan(page, "contrast", combo, "AI Ustoz")
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        run.flush_errors("contrast")
        ctx.close()

    # landing contrast
    for (w, h, theme) in [(390, 844, "light"), (390, 844, "dark"), (1440, 900, "light")]:
        combo = f"contrast-landing-{w}-{theme}"
        run.combo = combo
        ctx = run.context(w, h)
        page = ctx.new_page()
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(500)
        seed(page, "uz", "general", theme, token="")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid='landing']", timeout=12000)
        page.wait_for_timeout(1000)
        contrast_scan(page, "contrast", combo, "landing")
        ctx.close()


def main():
    ONLY = ""
    FVP = ""
    FLANG = ""
    for a in sys.argv:
        if a.startswith("--only="):
            ONLY = a.split("=", 1)[1]
        if a.startswith("--vp="):
            FVP = a.split("=", 1)[1]
        if a.startswith("--lang="):
            FLANG = a.split("=", 1)[1]
    user = make_user("a")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME, headless=True)
            run = Run(browser)
            if not ONLY or ONLY == "landing":
                landing_checks(run)
            if not ONLY or ONLY == "sheets":
                landing_sheets_and_film(run)

            print("\n=== SIGNED-IN APP SWEEPS ===")
            combos = []
            if QUICK:
                combos = [(390, 844, "uz", "kiip", "light"), (390, 844, "en", "topik", "dark"), (1440, 900, "uz", "general", "light")]
            else:
                # 390: all 3 tracks × 2 langs × day/night (deep screenshots on uz light)
                for track in ("general", "kiip", "topik"):
                    for lang in ("uz", "en"):
                        for theme in ("light", "dark"):
                            combos.append((390, 844, lang, track, theme))
                # 820 tablet + 1440 desktop: both langs × both themes, all tracks
                for (w, h) in ((820, 1180), (1440, 900)):
                    for track in ("general", "kiip", "topik"):
                        for lang in ("uz", "en"):
                            for theme in ("light", "dark"):
                                combos.append((w, h, lang, track, theme))
            if not ONLY or ONLY == "app":
                for (w, h, lang, track, theme) in combos:
                    if FVP and str(w) != FVP:
                        continue
                    if FLANG and lang != FLANG:
                        continue
                    print(f"  sweep {w}x{h} {lang} {track} {theme}")
                    app_sweep(run, user, w, h, lang, track, theme, deep=(w == 390), docs=(w in (390, 820, 1440)))

            if ONLY == "extras":
                extras(run, user)

            if not ONLY or ONLY == "overlays":
                print("\n=== MASHQ OVERLAYS ===")
                for (w, h, lang, theme) in [(390, 844, "uz", "light"), (390, 844, "en", "dark"), (1440, 900, "uz", "light")]:
                    print(f"  overlays {w}x{h} {lang} {theme}")
                    mashq_overlays(run, user, w, h, lang, theme)

            browser.close()
    finally:
        try:
            drop_user(user)
        except Exception:
            pass

    passed = sum(1 for c in checks if c["ok"])
    report = {
        "time": time.strftime("%Y-%m-%d %H:%M:%S"),
        "url": BASE,
        "total": len(checks),
        "passed": passed,
        "failed": len(checks) - passed,
        "defects": defects,
        "checks": checks,
        "console_errors": console_errors,
    }
    suffix = ("-" + FVP if FVP else "") + ("-" + FLANG if FLANG else "") + ("-" + ONLY if ONLY else "")
    fname = "report" + suffix + ".json"
    with open(os.path.join(OUT_RAW, fname), "w") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(f"\n{passed}/{len(checks)} checks passed, {len(defects)} failed")
    if defects:
        print("\nDEFECTS:")
        seen = set()
        for d in defects:
            k = (d["area"], d["name"])
            if k in seen:
                continue
            seen.add(k)
            print(f" - [{d['area']}] {d['name']} ({d['combo']}): {d['detail'][:160]}")
    sys.exit(0 if not defects else 1)


if __name__ == "__main__":
    main()
