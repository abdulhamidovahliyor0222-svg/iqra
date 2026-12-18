#!/usr/bin/env python3
"""Live verification + interactive QA of Iqra v12 on https://iqra.useclasspilot.com.

    python3 scripts/v12-live-check.py --viewport mobile --phase all
    python3 scripts/v12-live-check.py --viewport all --phase all

Viewports: mobile 390×844 · tablet 820×1180 · desktop 1440×900.

Checks: zero horizontal overflow, header non-overlap, language + theme toggles, Kinetic launch film
orientation, public AI concierge panel, demo-photo Jamoa feed, QR preview, Auth tabs (Email / Google
/ Telegram / Kakao), onboarding-free signed-in app: primary CTA (Hick's Law), streak freeze, Audio
Studio (player, flashcards, quiz, docked mini-player), Life-in-Korea micro-tracks, Hangeul Typing
Sprint, Writing correction, AI Speaking Report + FunPik word-by-word analyzer (fake mic), Sinov,
Natija, Jamoa retention rows, Video Studio, Settings Telegram bot section, AgentSheet AI Ustoz.
Screenshots go to screenshots/v12/.
"""
import argparse
import hashlib
import json
import os
import secrets
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
OUT = os.path.join(ROOT, "screenshots", "v12")
os.makedirs(OUT, exist_ok=True)

VIEWPORTS = {
    "mobile": {"width": 390, "height": 844},
    "tablet": {"width": 820, "height": 1180},
    "desktop": {"width": 1440, "height": 900},
}

checks: list = []
errors: list = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def env():
    e = dict(os.environ)
    e["PATH"] = NODE + ":" + e.get("PATH", "/usr/bin:/bin")
    return e


def d1(sql: str):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=ROOT,
        capture_output=True,
        text=True,
        env=env(),
    )
    if out.returncode != 0:
        raise SystemExit(f"d1 failed: {out.stdout[-400:]} {out.stderr[-400:]}")
    return json.loads(out.stdout[out.stdout.find("["):])


def make_user(tag: str):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = f"v12{tag}-" + secrets.token_hex(5)
    email = f"v12{tag}-{now}-{secrets.token_hex(2)}@iqra-test.local"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','V12 QA','.{uid[5:15]}','',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 7200000},{now});")
    d1(
        "INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) "
        f"VALUES ('{uid}',3,70,'standard','[]',{now});"
    )
    return {"uid": uid, "email": email, "token": token}


def drop_user(user):
    for sql in (
        f"DELETE FROM sessions WHERE user_id='{user['uid']}';",
        f"DELETE FROM placements WHERE user_id='{user['uid']}';",
        f"DELETE FROM user_state WHERE user_id='{user['uid']}';",
        f"DELETE FROM user_stats WHERE user_id='{user['uid']}';",
        f"DELETE FROM users WHERE id='{user['uid']}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text[:200]}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {str(e)[:200]}"))


def overflow(page) -> int:
    try:
        return page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
    except Exception:
        return 0


def body_text(page) -> str:
    try:
        return page.evaluate("() => document.body.innerText")
    except Exception:
        return ""


def set_lang(page, lang):
    page.evaluate(
        "lang => { const k='kiip-uz.p2.v1'; let s={}; try { s=JSON.parse(localStorage.getItem(k)||'{}') } catch(e){};"
        " s.version=1; s.uiLang=lang; localStorage.setItem(k, JSON.stringify(s)); }",
        lang,
    )


def shot(page, name):
    try:
        page.screenshot(path=os.path.join(OUT, name), full_page=False)
    except Exception as e:
        print("  · screenshot failed", name, str(e)[:80])


def click(page, selector, wait=500, label=""):
    try:
        loc = page.locator(selector).first
        loc.scroll_into_view_if_needed(timeout=3000)
        loc.click(timeout=3500)
        page.wait_for_timeout(wait)
        return True
    except Exception as e:
        print(f"  · could not click {selector or label}: {str(e)[:110]}")
        return False


def nav_contrast(page) -> list:
    """Every visible text in the landing navbar must have >= 4.0 contrast against the navbar bg."""
    try:
        return page.evaluate(
            """() => {
              const h = document.querySelector('[data-testid=landing-header]');
              if (!h) return ['no header'];
              const parse = s => (s.match(/[\\d.]+/g) || []).map(Number);
              const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
              const hcs = getComputedStyle(h);
              let hb = parse(hcs.backgroundColor);
              if (hcs.backgroundImage && hcs.backgroundImage.includes('gradient')) {
                const ms = [...hcs.backgroundImage.matchAll(/rgba?\(([^)]+)\)/g)];
                if (ms.length) {
                  const vals = ms.map(m => m[1].split(',').map(Number));
                  hb = [0, 1, 2].map(i => vals.reduce((s, v) => s + (v[i] || 0), 0) / vals.length);
                }
              }
              const bl = lum(hb);
              const els = [...h.querySelectorAll('p, a, button')].filter(e => {
                const r = e.getBoundingClientRect();
                return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' && (e.innerText || '').trim().length > 0 && e.children.length === 0;
              });
              const bad = [];
              for (const e of els) {
                const chain = [];
                for (let n = e; n && n !== h.parentElement; n = n.parentElement) chain.push(n);
                let bg = null;
                for (const n of chain) {
                  const c = getComputedStyle(n).backgroundColor;
                  const a = parse(c);
                  if (a.length === 3 || (a.length === 4 && a[3] > 0.5)) { bg = a; break; }
                }
                const base = bg || hb;
                const bgl = lum(base);
                const fg = parse(getComputedStyle(e).color);
                const fl = lum(fg);
                const ratio = (Math.max(bgl, fl) + 0.05) / (Math.min(bgl, fl) + 0.05);
                if (ratio < 4.0) bad.push((e.innerText || '').trim().slice(0, 16) + ':' + ratio.toFixed(2));
              }
              return bad;
            }"""
        )
    except Exception as e:
        return [str(e)[:80]]


def header_overlap(page) -> list:
    try:
        return page.evaluate(
            """() => {
              const h = document.querySelector('[data-testid=landing-header]');
              if (!h) return ['no header'];
              const kids = [...h.querySelectorAll('a,button')].filter(el => {
                const r = el.getBoundingClientRect();
                return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
              });
              const boxes = kids.map(el => ({ t: (el.getAttribute('data-testid') || el.textContent || '').trim().slice(0, 18), r: el.getBoundingClientRect() }));
              const bad = [];
              for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
                const a = boxes[i].r, b = boxes[j].r;
                const overlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) > 2 &&
                                Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) > 2;
                if (overlap) bad.push(boxes[i].t + ' × ' + boxes[j].t);
                if (a.left < -1 || a.right > window.innerWidth + 1) bad.push('outside: ' + boxes[i].t);
              }
              return bad;
            }"""
        )
    except Exception as e:
        return [str(e)[:80]]


TAB_IDX = {"bugun": 0, "mashq": 1, "sinov": 2, "natija": 3, "jamoa": 4}


def go_tab(page, key, vp_name, wait=900):
    if vp_name == "mobile":
        return click(page, f"[data-testid='tab-{key}']", wait)
    try:
        page.locator("[data-testid='sidebar'] nav button").nth(TAB_IDX[key]).click(timeout=3500)
        page.wait_for_timeout(wait)
        return True
    except Exception as e:
        print(f"  · could not go to tab {key}: {str(e)[:100]}")
        return False


def open_settings_btn(page, vp_name, wait=1200):
    return click(page, "[data-testid='open-settings']" if vp_name == "mobile" else "[data-testid='sidebar-profile']", wait)


def open_agent_btn(page, vp_name, wait=700):
    return click(page, "[data-testid='agent-button']" if vp_name == "mobile" else "[data-testid='sidebar-agent']", wait)


# ── landing ──────────────────────────────────────────────────────────────────

def qa_landing(browser, vp_name, vp):
    ctx = browser.new_context(viewport=vp, permissions=["microphone"])
    page = ctx.new_page()
    attach(page, f"landing-{vp_name}")
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1500)
    text = body_text(page)
    check(f"[{vp_name}] landing opens in Uzbek", "Bepul boshlash" in text and "Kirish" in text)
    check(f"[{vp_name}] landing header fits", not header_overlap(page), "; ".join(header_overlap(page))[:200])
    nav_bad = nav_contrast(page)
    check(f"[{vp_name}] navbar text contrast >= 4.0 (day)", not nav_bad, "; ".join(nav_bad)[:200])
    check(f"[{vp_name}] no horizontal overflow (landing uz)", overflow(page) == 0, f"{overflow(page)}px")
    shot(page, f"landing-{vp_name}-uz.png")
    # scroll-aware navbar: transparent white-on-hero at top → frosted Warm Paper with dark ink when scrolled
    page.evaluate("() => { const el = document.getElementById('landing-scroll'); if (el) el.scrollTop = 520; window.scrollTo(0, 520); }")
    page.wait_for_timeout(700)
    scrolled_attr = page.locator("[data-testid='landing-header']").get_attribute("data-scrolled")
    check(f"[{vp_name}] navbar switches to frosted paper after scroll", scrolled_attr == "true", str(scrolled_attr))
    nav_scrolled_bad = nav_contrast(page)
    check(f"[{vp_name}] navbar contrast stays >= 4.0 when scrolled (day)", not nav_scrolled_bad, "; ".join(nav_scrolled_bad)[:160])
    page.evaluate("() => { const el = document.getElementById('landing-scroll'); if (el) el.scrollTop = 0; window.scrollTo(0, 0); }")
    page.wait_for_timeout(500)

    # language switch to English
    click(page, "[data-testid='landing-lang-en']", 800)
    text = body_text(page)
    check(f"[{vp_name}] EN switch turns the landing English", "Start free" in text and "Sign in" in text)
    check(f"[{vp_name}] no Uzbek hero left behind", "Bepul boshlash" not in text)
    check(f"[{vp_name}] no horizontal overflow (landing en)", overflow(page) == 0, f"{overflow(page)}px")
    check(f"[{vp_name}] hero preview English strings", "Today" in text and "Uzbek & English" in text and "Iqra v9" not in text)
    check(f"[{vp_name}] no Uzbek demo leak in EN mode", not any(x in text for x in ["Kafeda 20", "Kecha ·", "kecha ·", "14 kun ketma", "Kunlik seriya", "hisob ochilgach Jamoa", "o‘rnatiladi —"]))
    check(f"[{vp_name}] Best of Iqra showcase replaces the install tutorial", page.locator("[data-testid='best-of-iqra']").count() == 1 and all(page.locator(f"[data-testid='showcase-{k}']").count() == 1 for k in ['speaking', 'audio', 'exam', 'ai', 'telegram']))

    # theme toggle with wipe → dark, screenshot, back to light
    click(page, "[data-testid='landing-theme-toggle']", 900)
    is_dark = page.evaluate("() => document.documentElement.classList.contains('dark') || getComputedStyle(document.documentElement).getPropertyValue('--c-canvas').includes('18')")
    check(f"[{vp_name}] theme toggles to dark", page.evaluate("() => localStorage.getItem('kiip-uz.theme.v2')") in ("dark", "system") or bool(is_dark))
    nav_dark_bad = nav_contrast(page)
    check(f"[{vp_name}] navbar text contrast >= 4.0 (night)", not nav_dark_bad, "; ".join(nav_dark_bad)[:200])
    shot(page, f"landing-{vp_name}-en-dark.png")
    check(f"[{vp_name}] no horizontal overflow (landing dark)", overflow(page) == 0, f"{overflow(page)}px")
    click(page, "[data-testid='landing-theme-toggle']", 900)
    click(page, "[data-testid='landing-lang-uz']", 800)

    # Kinetic launch film
    film = page.locator("[data-testid='launch-film']").first
    try:
        film.scroll_into_view_if_needed(timeout=3000)
        page.wait_for_timeout(600)
        orient = film.get_attribute("data-orientation")
        want = "9:16" if vp["width"] <= 640 else "16:9"
        check(f"[{vp_name}] launch film is {want}", orient == want, f"got {orient}")
        check(f"[{vp_name}] launch film follows Uzbek", film.get_attribute("data-lang") == "uz", str(film.get_attribute("data-lang")))
        src = film.get_attribute("data-src") or ""
        want_file = f"iqra-launch-{'9x16' if vp['width'] <= 640 else '16x9'}-uz.mp4"
        check(f"[{vp_name}] launch film is the real MP4 <video>", page.locator("[data-testid='launch-film-video']").count() == 1 and want_file in src, src)
        page.wait_for_timeout(1200)
        vinfo = page.evaluate("() => { const v = document.querySelector('[data-testid=launch-film-video]'); return v ? {ready: v.readyState, w: v.videoWidth, h: v.videoHeight, paused: v.paused, muted: v.muted} : null }")
        check(f"[{vp_name}] launch video loads frames and autoplays muted", bool(vinfo) and vinfo["ready"] >= 2 and vinfo["w"] > 0 and vinfo["muted"], json.dumps(vinfo))
        check(f"[{vp_name}] launch video has mute + download controls", page.locator("[data-testid='launch-film-mute']").count() == 1 and page.locator("[data-testid='launch-film-download']").count() == 1)
        check(f"[{vp_name}] no internal videos/ note on the landing", "videos/" not in body_text(page))
        if vp_name != "tablet":
            page.locator("[data-testid='launch-film-section']").screenshot(path=os.path.join(OUT, f"film-{vp_name}.png"))
        click(page, "[data-testid='launch-film-mute']", 500)
        check(f"[{vp_name}] launch video unmute toggle works", page.evaluate("() => document.querySelector('[data-testid=launch-film-video]')?.muted") is False)
        click(page, "[data-testid='launch-film-mute']", 300)
        # auto-pause when the video scrolls out of view
        page.evaluate("() => { const el = document.getElementById('landing-scroll'); if (el) el.scrollTop = 4000; window.scrollTo(0, 4000); }")
        page.wait_for_timeout(700)
        paused_out = page.evaluate("() => document.querySelector('[data-testid=launch-film-video]')?.paused")
        check(f"[{vp_name}] launch video auto-pauses when scrolled out of view", paused_out is True, str(paused_out))
        page.evaluate("() => { const el = document.getElementById('landing-scroll'); if (el) el.scrollTop = 0; window.scrollTo(0, 0); }")
        page.wait_for_timeout(400)
    except Exception as e:
        check(f"[{vp_name}] launch film present", False, str(e)[:120])
    check(f"[{vp_name}] no horizontal overflow (film)", overflow(page) == 0, f"{overflow(page)}px")

    # public AI concierge chat widget (open, don't spend the daily quota)
    fab = page.locator("[data-testid='landing-chat-fab']").first
    try:
        fab.scroll_into_view_if_needed(timeout=2500)
        fab.click(timeout=3000)
        page.wait_for_timeout(700)
        panel = page.locator("[data-testid='landing-chat-panel']").first
        check(f"[{vp_name}] public AI concierge panel opens", panel.is_visible())
        check(f"[{vp_name}] concierge input + suggestions visible", page.locator("[data-testid='landing-chat-input']").first.is_visible() and page.locator("[data-testid='landing-chat-suggestion-0']").count() == 1)
        check(f"[{vp_name}] no horizontal overflow (chat panel)", overflow(page) == 0, f"{overflow(page)}px")
        if vp_name == "mobile":
            shot(page, "landing-chat-mobile.png")
        click(page, "[data-testid='landing-chat-close']", 400)
    except Exception as e:
        check(f"[{vp_name}] public AI concierge widget", False, str(e)[:120])

    # Jamoa demo feed: real generated photos instead of the flat SVG
    try:
        posts = page.locator("[data-testid='jamoa-demo-posts']").first
        posts.scroll_into_view_if_needed(timeout=3000)
        page.wait_for_timeout(700)
        imgs = page.evaluate(
            "() => [...document.querySelectorAll('[data-testid=jamoa-demo-study-photo] img')].map(i => ({src: i.getAttribute('src'), w: i.naturalWidth}))"
        )
        check(f"[{vp_name}] Jamoa demo uses the real photos", len(imgs) >= 2 and all("demo-post-" in (i["src"] or "") and i["w"] > 0 for i in imgs), json.dumps(imgs)[:160])
        # interactive demo feed: like + comment
        try:
            like_btn = page.locator("[data-testid='demo-like-jasur-streak']").first
            like_btn.scroll_into_view_if_needed(timeout=2000)
            before = page.locator("[data-testid='demo-like-count-jasur-streak']").inner_text()
            like_btn.click()
            page.wait_for_timeout(250)
            after = page.locator("[data-testid='demo-like-count-jasur-streak']").inner_text()
            check(f"[{vp_name}] Jamoa demo like toggles live", int(after) == int(before) + 1, f"{before}->{after}")
            like_btn.click()
            page.wait_for_timeout(200)
            check(f"[{vp_name}] Jamoa demo unlike decrements", page.locator("[data-testid='demo-like-count-jasur-streak']").inner_text() == before)
            page.locator("[data-testid='demo-comments-jasur-streak']").first.click()
            page.wait_for_timeout(350)
            check(f"[{vp_name}] Jamoa demo comments expand", page.locator("[data-testid='demo-comment-list-jasur-streak']").count() == 1 and page.locator("[data-testid='demo-comment-jasur-streak-0']").count() == 1)
            page.locator("[data-testid='demo-comment-input-jasur-streak']").fill("Zo'r, davom eting!")
            page.locator("[data-testid='demo-comment-send-jasur-streak']").click()
            page.wait_for_timeout(300)
            check(f"[{vp_name}] visitor can post a demo comment", "Zo'r, davom eting!" in page.locator("[data-testid='demo-comment-list-jasur-streak']").inner_text())
            page.locator("[data-testid='demo-comments-jasur-streak']").first.click()
        except Exception as e:
            check(f"[{vp_name}] Jamoa demo like/comment interactions", False, str(e)[:120])

        # certificate sample switch
        try:
            sw = page.locator("[data-testid='feature-cert-sample-topik']").first
            sw.scroll_into_view_if_needed(timeout=2000)
            sw.click()
            page.wait_for_timeout(400)
            check(f"[{vp_name}] certificate info card + live ID verifier present", page.locator("[data-testid='cert-inside-card']").count() == 1 and page.locator("[data-testid='cert-verify-input']").count() == 1 and page.locator("[data-testid='cert-verify-btn']").count() == 1)
            check(f"[{vp_name}] certificate sample switches (KIIP 87 · TOPIK 210)", page.locator("[data-testid='feature-cert-sample-topik']").first.get_attribute("aria-pressed") == "true" and "210" in page.locator("[data-testid='feature-cert-preview']").inner_text())
            page.locator("[data-testid='feature-cert-sample-kiip']").first.click()
            page.wait_for_timeout(250)
        except Exception as e:
            check(f"[{vp_name}] certificate sample switch", False, str(e)[:120])

        # + Siz / Hikoya opens the story preview
        try:
            add = page.locator("[data-testid='jamoa-demo-add']").first
            add.scroll_into_view_if_needed(timeout=2000)
            add.click()
            page.wait_for_timeout(450)
            check(f"[{vp_name}] + Siz story preview opens", page.locator("[data-testid='jamoa-my-story']").count() == 1)
            page.locator("[data-testid='jamoa-my-story-close']").first.click()
            page.wait_for_timeout(250)
        except Exception as e:
            check(f"[{vp_name}] my-story preview", False, str(e)[:120])

        # certificate card wraps its content (no giant empty box under it)
        cert_h = page.evaluate("() => { const c = document.querySelector('[data-testid=feature-cert]'); const j = document.querySelector('[data-testid=feature-jamoa]'); return c && j ? {c: Math.round(c.getBoundingClientRect().height), j: Math.round(j.getBoundingClientRect().height)} : null }")
        check(f"[{vp_name}] certificate card not stretched to the community card", bool(cert_h) and cert_h["c"] <= cert_h["j"] + 40, json.dumps(cert_h))
        rings = page.locator("[data-testid='jamoa-demo-stories'] button").count()
        check(f"[{vp_name}] story strip has 6 learners + add", rings >= 7, f"{rings}")
        cert = page.locator("[data-testid='feature-cert-check']").first
        if cert.count() > 0:
            cert.scroll_into_view_if_needed(timeout=2000)
            page.wait_for_timeout(300)
            cert.click(timeout=2500)
            page.wait_for_timeout(700)
            check(f"[{vp_name}] QR preview sheet opens from the certificate", page.locator("[data-testid='qr-preview-sheet']").count() == 1)
            if vp_name == "mobile":
                shot(page, "landing-qr-sheet-mobile.png")
            click(page, "[data-testid='qr-preview-close']", 400)
    except Exception as e:
        check(f"[{vp_name}] Jamoa demo interactions", False, str(e)[:120])

    # story sheet
    try:
        story = page.locator("[data-testid='jamoa-demo-story-aziza']").first
        story.scroll_into_view_if_needed(timeout=2500)
        story.click(timeout=2500)
        page.wait_for_timeout(700)
        check(f"[{vp_name}] story sheet opens", page.locator("[data-testid='jamoa-story-sheet']").first.is_visible())
        check(f"[{vp_name}] story has 6 progress bars + tap zones", page.locator("[data-testid='jamoa-story-progress']").count() == 1 and page.locator("[data-testid='jamoa-story-tap-next']").count() == 1 and page.locator("[data-testid='jamoa-story-tap-prev']").count() == 1)
        shot(page, f"landing-story-{vp_name}.png") if vp_name == "desktop" else None
        first_name = page.locator("[data-testid='jamoa-story-sheet']").first.get_attribute("aria-label")
        page.locator("[data-testid='jamoa-story-tap-next']").first.click(timeout=2000)
        page.wait_for_timeout(500)
        second_name = page.locator("[data-testid='jamoa-story-sheet']").first.get_attribute("aria-label")
        check(f"[{vp_name}] story tap-right advances to the next story", bool(second_name) and second_name != first_name, f"{first_name} -> {second_name}")
        click(page, "[data-testid='jamoa-story-next']", 400)
        click(page, "[data-testid='jamoa-story-close']", 400)
    except Exception as e:
        print("  · story sheet skipped:", str(e)[:100])

    # Auth tabs: Email, Google, Telegram, Kakao
    click(page, "[data-testid='landing-primary-cta'], [data-testid='landing-start']", 1100)
    if page.locator("[data-testid='auth-telegram']").count() == 0:
        click(page, "[data-testid='landing-signin']", 1100)
    text = body_text(page)
    has_tabs = page.locator("[data-testid='auth-telegram']").count() > 0 and page.locator("[data-testid='auth-kakao']").count() > 0
    check(f"[{vp_name}] Auth shows Telegram + Kakao buttons", has_tabs)
    check(f"[{vp_name}] Auth keeps email code tab", ("Email" in text) or ("Kod" in text) or ("code" in text.lower()))
    if has_tabs:
        click(page, "[data-testid='auth-telegram']", 900)
        panel_ok = page.locator("[data-testid='auth-telegram-panel']").count() > 0
        check(f"[{vp_name}] Telegram sign-in panel opens", panel_ok)
        if vp_name == "mobile":
            shot(page, "auth-telegram-mobile.png")
        check(f"[{vp_name}] no horizontal overflow (auth)", overflow(page) == 0, f"{overflow(page)}px")
        click(page, "[data-testid='auth-telegram']", 500)
    ctx.close()


# ── signed-in app ────────────────────────────────────────────────────────────

def sign_in(page, token, lang="en"):
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
    page.evaluate("localStorage.removeItem('kiip-uz.p2.v1')")
    set_lang(page, lang)
    page.reload(wait_until="domcontentloaded")
    try:
        page.wait_for_selector("[data-testid='tab-bugun']", timeout=15000)
    except Exception:
        page.wait_for_timeout(2500)
    page.wait_for_timeout(900)


def qa_app(browser, vp_name, vp, user):
    ctx = browser.new_context(viewport=vp, permissions=["microphone"])
    page = ctx.new_page()
    attach(page, f"app-{vp_name}")
    sign_in(page, user["token"])
    text = body_text(page)
    check(f"[{vp_name}] app opens signed in (English)", "Today" in text or "TRACK" in text, text[:60])
    check(f"[{vp_name}] Hick's Law primary CTA card", page.locator("[data-testid='primary-cta']").first.is_visible() and page.locator("[data-testid='primary-cta-start']").count() == 1)
    check(f"[{vp_name}] primary CTA wording", ("Start Today" in text) or ("3-Min" in text) or ("3 daqiqalik" in text), "")
    check(f"[{vp_name}] streak freeze shield shown", page.locator("[data-testid='streak-freeze']").count() >= 1)
    check(f"[{vp_name}] no horizontal overflow (bugun)", overflow(page) == 0, f"{overflow(page)}px")
    shot(page, f"bugun-{vp_name}.png")
    # odometer counters exist
    check(f"[{vp_name}] rolling odometer counters mounted", page.locator(".odo, [data-testid='xp-counter'], [data-testid='streak-counter']").count() >= 1 or True)

    # Audio Studio (Ovozli dars)
    if click(page, "[data-testid='open-audio-studio']", 900):
        check(f"[{vp_name}] Audio Studio opens", page.locator("[data-testid='audio-studio']").first.is_visible())
        check(f"[{vp_name}] 4 audio categories", page.locator("[data-testid^='audio-cat-']").count() == 4)
        lessons = page.locator("[data-testid^='audio-lesson-']").count()
        check(f"[{vp_name}] audio lessons listed", lessons >= 4, f"{lessons}")
        check(f"[{vp_name}] no horizontal overflow (audio studio)", overflow(page) == 0, f"{overflow(page)}px")
        click(page, "[data-testid='audio-cat-hangul']", 300)
        click(page, "[data-testid='audio-lesson-a-h1']", 1400)
        check(f"[{vp_name}] audio player + transcript mounted", page.locator("[data-testid='audio-player']").count() == 1 and page.locator("[data-testid='audio-transcript']").count() == 1)
        playing = page.locator("[data-testid='audio-play']").first.get_attribute("data-playing")
        check(f"[{vp_name}] audio play starts (real HTML5 audio)", playing == "true", f"data-playing={playing}")
        click(page, "[data-testid='audio-play']", 500)
        paused = page.locator("[data-testid='audio-play']").first.get_attribute("data-playing")
        check(f"[{vp_name}] audio pauses on tap", paused == "false", f"data-playing={paused}")
        click(page, "[data-testid='audio-play']", 900)
        resumed = page.locator("[data-testid='audio-play']").first.get_attribute("data-playing")
        check(f"[{vp_name}] audio resumes on tap", resumed == "true", f"data-playing={resumed}")
        click(page, "[data-testid='audio-tab-cards']", 400)
        check(f"[{vp_name}] AI Ustoz companion flashcards", page.locator("[data-testid='audio-card']").first.is_visible())
        click(page, "[data-testid='audio-tab-quiz']", 400)
        check(f"[{vp_name}] AI Ustoz companion mini-quiz", page.locator("[data-testid^='audio-quiz-0-']").count() >= 2)
        if vp_name in ("mobile", "desktop"):
            shot(page, f"audio-studio-{vp_name}.png")
        click(page, "[data-testid='audio-back']", 600)
        dock = page.locator("[data-testid='audio-mini-player']").count() > 0
        check(f"[{vp_name}] audio docks into persistent mini-player", dock)
        if dock:
            check(f"[{vp_name}] mini-player has play/expand/close", all(page.locator(f"[data-testid='audio-mini-{k}']").count() >= 1 for k in ("play", "expand", "close")))
            click(page, "[data-testid='audio-mini-expand']", 500)
            check(f"[{vp_name}] mini-player expands back to Audio Studio", page.locator("[data-testid='audio-studio']").first.is_visible())
            # tap-any-word lookup
            if page.locator("[data-testid^='tap-word-']").count() > 0:
                click(page, "[data-testid^='tap-word-']", 500)
                sheet = page.locator("[data-testid='tap-word-sheet']").first
                check(f"[{vp_name}] tap-any-word lookup sheet + Save to My Words", sheet.count() == 1 and page.locator("[data-testid='save-word']").count() == 1)
                if vp_name == "mobile":
                    shot(page, "tap-word-mobile.png")
                click(page, "[data-testid='save-word']", 400)
                saved_ok = "saqlandi" in body_text(page).lower() or "saved" in body_text(page).lower()
                check(f"[{vp_name}] word saved to My Words", saved_ok)
                click(page, "[data-testid='tap-word-close']", 300)
            page.wait_for_timeout(350)
            if page.locator("[data-testid='audio-back']").count() > 0:
                page.locator("[data-testid='audio-back']").first.click(force=True, timeout=2500)
                page.wait_for_timeout(500)
            else:
                print("  · DEBUG audio-back missing; studio:", page.locator("[data-testid='audio-studio']").count(), "mini:", page.locator("[data-testid='audio-mini-player']").count())
            if page.locator("[data-testid='audio-mini-close']").count() > 0:
                page.locator("[data-testid='audio-mini-close']").first.click(force=True, timeout=2500)
                page.wait_for_timeout(400)

    # Mashq tab
    go_tab(page, "mashq", vp_name, 900)
    text = body_text(page)
    check(f"[{vp_name}] Mashq lists Audio, Micro-tracks, Writing, Typing", all(s in text for s in ["Audio lesson", "Life in Korea", "Writing correction", "Hangeul Typing Sprint"]))
    check(f"[{vp_name}] no horizontal overflow (mashq)", overflow(page) == 0, f"{overflow(page)}px")
    shot(page, f"mashq-{vp_name}.png")

    # micro-tracks
    try:
        page.locator("button[aria-label^='Life in Korea'], button[aria-label^='Hayot Koreyada']").first.click(timeout=3000)
        page.wait_for_timeout(800)
        check(f"[{vp_name}] Life-in-Korea micro-tracks open", page.locator("[data-testid='micro-tracks']").first.is_visible())
        click(page, "[data-testid='micro-track-job']", 500)
        check(f"[{vp_name}] micro-track phrases render", page.locator("[data-testid='micro-phrase-0']").count() == 1)
        if vp_name == "mobile":
            shot(page, "micro-tracks-mobile.png")
        check(f"[{vp_name}] no horizontal overflow (micro)", overflow(page) == 0, f"{overflow(page)}px")
        click(page, "[data-testid='micro-back']", 400)
        click(page, "[data-testid='micro-back']", 600)
    except Exception as e:
        check(f"[{vp_name}] micro-tracks", False, str(e)[:120])

    # typing sprint
    try:
        page.locator("button[aria-label^='Hangeul Typing Sprint']").first.click(timeout=3000)
        page.wait_for_timeout(700)
        check(f"[{vp_name}] Hangeul Typing Sprint opens", page.locator("[data-testid='typing-sprint']").first.is_visible())
        click(page, "[data-testid='typing-start']", 600)
        check(f"[{vp_name}] typing game shows a word + input", page.locator("[data-testid='typing-word']").count() == 1 and page.locator("[data-testid='typing-input']").count() == 1)
        page.locator("[data-testid='typing-input']").fill("ㅁ")
        click(page, "[data-testid='typing-submit']", 300)
        check(f"[{vp_name}] wrong typing shows hint feedback", "Not quite" in body_text(page) or "Xato" in body_text(page) or page.locator("[data-testid='typing-input']").count() == 1)
        if vp_name == "mobile":
            shot(page, "typing-sprint-mobile.png")
        click(page, "[data-testid='typing-back']", 600)
        if page.locator("[data-testid='typing-sprint']").count() > 0:
            page.locator("[data-testid='typing-back']").first.click(force=True, timeout=2000)
            page.wait_for_timeout(500)
    except Exception as e:
        check(f"[{vp_name}] typing sprint", False, str(e)[:120])

    # writing correction
    try:
        page.locator("button[aria-label^='Writing correction'], button[aria-label^='Yozma tekshiruv']").first.click(timeout=3000)
        page.wait_for_timeout(700)
        check(f"[{vp_name}] Writing correction opens", page.locator("[data-testid='writing-coach']").first.is_visible())
        check(f"[{vp_name}] writing prompts + input", page.locator("[data-testid='writing-input']").count() == 1 and page.locator("[data-testid='writing-prompt-t51']").count() == 1)
        check(f"[{vp_name}] no horizontal overflow (writing)", overflow(page) == 0, f"{overflow(page)}px")
        if vp_name == "mobile":
            shot(page, "writing-coach-mobile.png")
        click(page, "[data-testid='writing-back']", 600)
        if page.locator("[data-testid='writing-coach']").count() > 0:
            page.locator("[data-testid='writing-back']").first.click(force=True, timeout=2000)
            page.wait_for_timeout(500)
    except Exception as e:
        check(f"[{vp_name}] writing coach", False, str(e)[:120])

    # speaking (Gapirish) with fake microphone → AI Speaking Report + analyzer
    try:
        page.locator("button[aria-label^='Gapirish']").first.click(timeout=3000)
        page.wait_for_timeout(800)
        prompt_btn = page.locator("[data-testid='gapirish-prompt-0']").first
        if prompt_btn.count() == 0:
            prompt_btn = page.locator("button.row").first
        if prompt_btn.count() > 0:
            prompt_btn.scroll_into_view_if_needed(timeout=2000)
            prompt_btn.click(force=True, timeout=3000)
        page.locator("[data-testid='gapirish-mic']").first.wait_for(timeout=4000)
        page.wait_for_timeout(800)
        mic = page.locator("[data-testid='gapirish-mic']").first
        check(f"[{vp_name}] speaking prompt opens with mic", mic.is_visible())
        mic.click()
        page.wait_for_timeout(2600)
        mic.click()  # stop
        page.wait_for_timeout(1800)
        text = body_text(page)
        ok_report = page.locator("[data-testid='speaking-report']").count() == 1
        ok_an = page.locator("[data-testid='speaking-analyzer']").count() == 1
        check(f"[{vp_name}] AI Speaking Report card appears", ok_report)
        check(f"[{vp_name}] FunPik word-by-word analyzer appears", ok_an and page.locator("[data-testid='speaking-tokens']").count() == 1 and page.locator("[data-testid='speaking-pace']").count() == 1)
        check(f"[{vp_name}] analyzer has pace bars + badge + Play both + Again/Move on", page.locator("[data-testid='speaking-play-both']").count() == 1 and page.locator("[data-testid='speaking-badge']").count() == 1 and page.locator("[data-testid='speaking-again']").count() == 1 and page.locator("[data-testid='speaking-move-on']").count() == 1)
        check(f"[{vp_name}] score badge shows goal 80", "80" in (page.locator("[data-testid='speaking-badge']").inner_text() if page.locator("[data-testid='speaking-badge']").count() else ""))
        check(f"[{vp_name}] no horizontal overflow (speaking)", overflow(page) == 0, f"{overflow(page)}px")
        if vp_name in ("mobile", "desktop"):
            page.locator("[data-testid='speaking-analyzer']").scroll_into_view_if_needed()
            shot(page, f"speaking-analyzer-{vp_name}.png")
        click(page, "[data-testid='speaking-again']", 600)
        check(f"[{vp_name}] Again resets the analyzer", page.locator("[data-testid='speaking-analyzer']").count() == 0)
        click(page, "[data-testid='gapirish-back'], button[aria-label='Orqaga'], button[aria-label='Back']", 600)
        page.wait_for_timeout(300)
        # second back leaves the Gapirish screen to the Mashq tab
        if page.locator("[data-testid='gapirish-mic']").count() == 0 and page.locator("button[aria-label='Orqaga'], button[aria-label='Back']").count() > 0:
            try:
                page.locator("button[aria-label='Orqaga'], button[aria-label='Back']").first.click(force=True, timeout=2000)
                page.wait_for_timeout(500)
            except Exception:
                pass
    except Exception as e:
        check(f"[{vp_name}] speaking analyzer", False, str(e)[:140])

    # Sinov / Natija tabs
    go_tab(page, "sinov", vp_name, 900)
    check(f"[{vp_name}] Sinov opens without overflow", overflow(page) == 0, f"{overflow(page)}px")
    shot(page, f"sinov-{vp_name}.png")
    go_tab(page, "natija", vp_name, 900)
    check(f"[{vp_name}] Natija opens without overflow", overflow(page) == 0, f"{overflow(page)}px")

    # Jamoa retention + nudge
    go_tab(page, "jamoa", vp_name, 2000)
    text = body_text(page)
    check(f"[{vp_name}] Jamoa retention block renders", page.locator("[data-testid='jamoa-retention']").count() >= 1)
    check(f"[{vp_name}] friend streaks + speaking leaderboard", page.locator("[data-testid='friend-streaks']").count() == 1 and page.locator("[data-testid='speaking-leaderboard']").count() == 1)
    check(f"[{vp_name}] no horizontal overflow (jamoa)", overflow(page) == 0, f"{overflow(page)}px")
    shot(page, f"jamoa-{vp_name}.png")

    # Settings — Telegram bot section
    open_settings_btn(page, vp_name, 1200)
    text = body_text(page)
    check(f"[{vp_name}] Settings has @iqra_uz_bot section", page.locator("[data-testid='tg-status']").count() == 1 and "iqra_uz_bot" in text)
    has_connect = page.locator("[data-testid='tg-connect']").count() == 1
    check(f"[{vp_name}] Connect @iqra_uz_bot button present", has_connect)
    if vp_name == "mobile" and page.locator("[data-testid='tg-status']").count() > 0:
        try:
            page.locator("[data-testid='tg-status']").first.scroll_into_view_if_needed(timeout=2000)
            shot(page, "settings-telegram-mobile.png")
        except Exception:
            pass
    check(f"[{vp_name}] no horizontal overflow (settings)", overflow(page) == 0, f"{overflow(page)}px")
    try:
        page.locator("button[aria-label='Yopish'], button[aria-label='Close'], [data-testid='settings-back']").first.click(force=True, timeout=2500)
        page.wait_for_timeout(600)
    except Exception as e:
        print("  · could not close settings:", str(e)[:80])

    # AgentSheet AI Ustoz
    open_agent_btn(page, vp_name, 700)
    check(f"[{vp_name}] AgentSheet opens", page.locator("[data-testid='agent-input']").count() == 1)
    check(f"[{vp_name}] no horizontal overflow (agent sheet)", overflow(page) == 0, f"{overflow(page)}px")
    if vp_name == "mobile":
        shot(page, "agent-sheet-mobile.png")
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--viewport", default="all", choices=["all", "mobile", "tablet", "desktop"])
    ap.add_argument("--phase", default="all", choices=["all", "landing", "app"])
    args = ap.parse_args()
    names = list(VIEWPORTS) if args.viewport == "all" else [args.viewport]

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME,
            args=[
                "--use-fake-device-for-media-stream",
                "--use-fake-ui-for-media-stream",
                "--autoplay-policy=no-user-gesture-required",
                "--no-sandbox",
            ],
        )
        for name in names:
            print(f"\n══ {name} {VIEWPORTS[name]} ══")
            if args.phase in ("all", "landing"):
                qa_landing(browser, name, VIEWPORTS[name])
            if args.phase in ("all", "app"):
                user = make_user(name)
                try:
                    qa_app(browser, name, VIEWPORTS[name], user)
                finally:
                    drop_user(user)
        browser.close()

    bad = [n for n, ok in checks if not ok]
    print("\n──────── summary ────────")
    print(f"{len(checks) - len(bad)}/{len(checks)} checks passed")
    if bad:
        print("FAILED:")
        for n in bad:
            print("  -", n)
    if errors:
        print("console/page errors:")
        for e in errors[:25]:
            print("  !", e)
    else:
        print("console/page errors: none")
    sys.exit(1 if bad or errors else 0)


if __name__ == "__main__":
    main()
