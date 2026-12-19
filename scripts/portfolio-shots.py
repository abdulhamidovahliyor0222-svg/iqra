#!/usr/bin/env python3
"""Curated, portfolio-grade screenshots of the live app into docs/screenshots/.

Every persona shown is invented ("Sardor" — an example.com test account created for the run and
deleted afterwards). No real learner names, emails or handles appear in any shot.

    python3 scripts/portfolio-shots.py
"""
import hashlib
import json
import os
import re
import secrets
import subprocess
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
OUT = os.path.join(ROOT, "docs", "screenshots")
os.makedirs(OUT, exist_ok=True)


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
        raise SystemExit(f"d1 failed: {out.stdout[-300:]} {out.stderr[-300:]}")
    data = json.loads(out.stdout[out.stdout.find("["):])
    return data[0].get("results", []) if isinstance(data, list) else []


def make_user():
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = "shots-" + secrets.token_hex(4)
    email = f"sardor.{secrets.token_hex(2)}@example.com"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','Sardor','.sardor{secrets.token_hex(2)}','pbkdf2$5000$c2FsdA==$aGFzaA==',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 7200000},{now});")
    d1(f"INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) VALUES ('{uid}',3,70,'standard','[]',{now});")
    return {"uid": uid, "token": token}


def drop_user(u):
    uid = u["uid"]
    for sql in (
        f"DELETE FROM ai_messages WHERE user_id='{uid}';", f"DELETE FROM ai_threads WHERE user_id='{uid}';",
        f"DELETE FROM agent_history WHERE user_id='{uid}';", f"DELETE FROM user_identities WHERE user_id='{uid}';",
        f"DELETE FROM sessions WHERE user_id='{uid}';", f"DELETE FROM placements WHERE user_id='{uid}';",
        f"DELETE FROM user_state WHERE user_id='{uid}';", f"DELETE FROM user_files WHERE user_id='{uid}';",
        f"DELETE FROM social_posts WHERE user_id='{uid}';", f"DELETE FROM social_comments WHERE user_id='{uid}';",
        f"DELETE FROM social_likes WHERE user_id='{uid}';", f"DELETE FROM users WHERE id='{uid}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def reset_state(u):
    """A fresh context must not adopt the previous context's synced state (each screen is its own state)."""
    try:
        d1(f"DELETE FROM user_state WHERE user_id='{u['uid']}';")
        d1(f"UPDATE placements SET tier='standard', stage=3 WHERE user_id='{u['uid']}';")
    except SystemExit:
        pass


def seed(page, lang, track, theme, token):
    page.evaluate(
        """({ lang, track, theme, token }) => {
          localStorage.clear();
          if (token) localStorage.setItem('kiip-uz.token.v1', token);
          localStorage.setItem('kiip-uz.p2.v1', JSON.stringify({ version: 1, uiLang: lang, track, stage: 3, tier: 'standard' }));
          localStorage.setItem('kiip-uz.theme.v2', theme);
        }""",
        {"lang": lang, "track": track, "theme": theme, "token": token},
    )


def shot(page, name):
    page.screenshot(path=os.path.join(OUT, name))
    print("shot", name)


def wait_app(page):
    page.wait_for_selector("[data-testid='tab-bugun']", timeout=12000, state="attached")
    page.wait_for_timeout(1700)


def go(page, key):
    loc = page.locator(f"[data-testid='tab-{key}']").first
    if loc.count() and loc.is_visible():
        loc.click()
    else:
        idx = {"bugun": 0, "mashq": 1, "sinov": 2, "natija": 3, "jamoa": 4}[key]
        page.evaluate("i => document.querySelectorAll(\"[data-testid='sidebar'] nav button\")[i]?.click()", idx)
    page.wait_for_timeout(750)


def main():
    u = make_user()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=CHROME, headless=True)

            # ── signed out: landing (light/dark, uz/en, 390 / 1440) ──
            for (w, h, lang, theme, name) in [
                (1440, 900, "uz", "light", "landing-uz-light-1440.png"),
                (1440, 900, "en", "light", "landing-en-light-1440.png"),
                (390, 844, "uz", "light", "landing-uz-light-390.png"),
                (390, 844, "uz", "dark", "landing-uz-dark-390.png"),
                (390, 844, "en", "light", "landing-en-light-390.png"),
                (1440, 900, "uz", "dark", "landing-uz-dark-1440.png"),
            ]:
                ctx = b.new_context(viewport={"width": w, "height": h})
                pg = ctx.new_page()
                pg.goto(BASE, wait_until="domcontentloaded")
                pg.wait_for_timeout(500)
                seed(pg, lang, "kiip", theme, "")
                pg.reload(wait_until="domcontentloaded")
                pg.wait_for_selector("[data-testid='landing']", timeout=12000)
                pg.wait_for_timeout(1600)
                shot(pg, name)
                if lang == "uz" and theme == "light" and w == 1440:
                    # community + inspiration sections (all demo personas are invented: Aziza, Jasur…)
                    for anchor in ("jamoa", "ilhom"):
                        pg.evaluate("a => document.getElementById(a)?.scrollIntoView({ block: 'start' })", anchor)
                        pg.wait_for_timeout(1100)
                        pg.evaluate("() => window.scrollBy(0, -70)")
                        pg.wait_for_timeout(500)
                        shot(pg, f"landing-{anchor}-1440.png")
                if (w, h, lang, theme) == (390, 844, "uz", "light"):
                    # auth screen (sign-in)
                    pg.evaluate("() => window.scrollTo(0, 0)")
                    pg.locator("[data-testid='landing-signin']").first.click()
                    pg.wait_for_timeout(900)
                    shot(pg, "auth-390.png")
                ctx.close()

            # ── signed in: iPhone 390 (uz kiip light), dark, EN topik, tablet 820, desktop 1440 ──
            for (w, h, lang, track, theme, suffix) in [
                (390, 844, "uz", "kiip", "light", "390"),
                (390, 844, "uz", "kiip", "dark", "dark-390"),
                (390, 844, "en", "topik", "light", "en-390"),
                (820, 1180, "uz", "kiip", "light", "820"),
                (1440, 900, "uz", "kiip", "light", "1440"),
            ]:
                reset_state(u)
                ctx = b.new_context(viewport={"width": w, "height": h})
                pg = ctx.new_page()
                pg.goto(BASE, wait_until="domcontentloaded")
                pg.wait_for_timeout(500)
                seed(pg, lang, track, theme, u["token"])
                pg.reload(wait_until="domcontentloaded")
                wait_app(pg)
                go(pg, "bugun")
                pg.wait_for_timeout(500)
                shot(pg, f"bugun-{suffix}.png")
                if suffix == "390":
                    go(pg, "mashq")
                    shot(pg, "mashq-390.png")
                    go(pg, "sinov")
                    shot(pg, "sinov-390.png")
                    pg.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
                    pg.wait_for_timeout(600)
                    pg.evaluate("() => { const m = document.getElementById('main'); if (m) m.scrollTop = 330; }")
                    pg.wait_for_timeout(400)
                    shot(pg, "sinov-ogzaki-390.png")
                    go(pg, "natija")
                    shot(pg, "natija-overview-390.png")
                    pg.locator("[data-testid='natija-tab-trophies']").first.click()
                    pg.wait_for_timeout(500)
                    shot(pg, "natija-trophies-390.png")
                    pg.locator("[data-testid='natija-tab-roadmap']").first.click()
                    pg.wait_for_timeout(500)
                    shot(pg, "natija-roadmap-390.png")
                    # AI Ustoz
                    pg.locator("[data-testid='agent-button']").first.click()
                    pg.wait_for_timeout(800)
                    shot(pg, "ai-ustoz-390.png")
                    pg.locator("[data-testid='agent-close']").first.click()
                    pg.wait_for_timeout(400)
                    # Settings
                    pg.locator("[data-testid='open-settings']").first.click()
                    pg.wait_for_timeout(800)
                    shot(pg, "settings-390.png")
                    pg.locator("[data-testid='settings'] button[aria-label='Yopish'], [data-testid='settings'] button[aria-label='Close']").first.click()
                    pg.wait_for_timeout(400)
                    # Audio Studio + play → docked mini-player
                    go(pg, "mashq")
                    btns = pg.locator("#main button")
                    for i in range(btns.count()):
                        if "audio" in (btns.nth(i).inner_text() or "").lower():
                            btns.nth(i).scroll_into_view_if_needed()
                            btns.nth(i).click()
                            break
                    pg.wait_for_timeout(900)
                    les = pg.locator("[data-testid^='audio-lesson-']")
                    if les.count():
                        les.first.click()
                        pg.wait_for_timeout(900)
                        shot(pg, "audio-studio-390.png")
                        pg.locator("[data-testid='audio-back']").first.click()
                        pg.wait_for_timeout(500)
                if suffix == "1440":
                    shot(pg, "ai-ustoz-1440.png") if False else None
                    go(pg, "mashq")
                    shot(pg, "mashq-1440.png")
                    go(pg, "sinov")
                    shot(pg, "sinov-1440.png")
                    go(pg, "natija")
                    shot(pg, "natija-1440.png")
                ctx.close()

            # ── Video Studio (EN, 390) ──
            reset_state(u)
            ctx = b.new_context(viewport={"width": 390, "height": 844})
            pg = ctx.new_page()
            pg.goto(BASE, wait_until="domcontentloaded")
            pg.wait_for_timeout(500)
            seed(pg, "en", "general", "light", u["token"])
            pg.reload(wait_until="domcontentloaded")
            wait_app(pg)
            go(pg, "mashq")
            pg.wait_for_timeout(700)
            mtiles = pg.locator("#main button")
            for i in range(mtiles.count()):
                t = (mtiles.nth(i).inner_text() or "").lower()
                if "video" in t and ("lesson" in t or "dars" in t):
                    mtiles.nth(i).scroll_into_view_if_needed()
                    mtiles.nth(i).click()
                    break
            pg.wait_for_timeout(1000)
            pg.locator("[data-testid='open-studio']").first.click()
            pg.wait_for_timeout(1100)
            shot(pg, "video-studio-390.png")
            pg.locator("[data-testid='studio-video-e1']").first.click()
            pg.wait_for_timeout(2000)
            pg.evaluate("() => { const m = document.querySelector(\"[data-testid='video-studio']\"); if (m) m.scrollTop = 420; }")
            pg.wait_for_timeout(500)
            shot(pg, "video-lesson-390.png")
            ctx.close()

            b.close()
    finally:
        drop_user(u)


if __name__ == "__main__":
    main()
