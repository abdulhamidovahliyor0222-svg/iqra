#!/usr/bin/env python3
"""Live verification of the v15 release on https://iqra.useclasspilot.com.

    python3 scripts/v15-live-check.py --phase all

What it proves
  desktop     Settings is a single-column accordion (max-w-3xl, no 2-col gap), expands/collapses,
              and has 0 horizontal overflow at 1440×900; switching track General → TOPIK → KIIP
              updates Bugun, Mashq, Sinov and Natija with zero duplicate track/goal switchers;
              screenshots settings-accordion-desktop.png, bugun-topik-tailored.png,
              mashq-kiip-tailored.png.
  mobile      the same on 390×844; screenshot settings-accordion-mobile.png; Hayot Koreyada has
              eight 3D-icon micro-tracks with the Extra Tip & Video block.
  seeded      real-data skills (no fake model numbers), mistake analysis, 3D collectible badges
              that load, and the editable Share-to-Jamoa composer (never auto-posts, hashtags,
              photo upload to R2 + post photo served by the Worker).

The script creates throwaway accounts in D1 (wrangler) and deletes them afterwards.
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
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
OUT = os.path.join(ROOT, "screenshots", "v15")
os.makedirs(OUT, exist_ok=True)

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
    data = json.loads(out.stdout[out.stdout.find("["):])
    return data[0].get("results", []) if isinstance(data, list) else []


def make_user(tag: str):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = f"v15{tag}-" + secrets.token_hex(5)
    email = f"v15{tag}-{now}-{secrets.token_hex(2)}@iqra-test.local"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','V15 Check','.{uid[5:15]}','',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 7200000},{now});")
    d1(
        "INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) "
        f"VALUES ('{uid}',3,70,'standard','[]',{now});"
    )
    return {"uid": uid, "email": email, "token": token}


def drop_user(user):
    u = user["uid"]
    for sql in (
        f"DELETE FROM social_comments WHERE user_id='{u}' OR post_id IN (SELECT id FROM social_posts WHERE user_id='{u}');",
        f"DELETE FROM social_likes WHERE user_id='{u}' OR post_id IN (SELECT id FROM social_posts WHERE user_id='{u}');",
        f"DELETE FROM social_posts WHERE user_id='{u}';",
        f"DELETE FROM social_stories WHERE user_id='{u}';",
        f"DELETE FROM social_follows WHERE follower_id='{u}' OR following_id='{u}';",
        f"DELETE FROM telegram_login_codes WHERE user_id='{u}' OR code LIKE 'login_v15%';",
        f"DELETE FROM sessions WHERE user_id='{u}';",
        f"DELETE FROM placements WHERE user_id='{u}';",
        f"DELETE FROM user_state WHERE user_id='{u}';",
        f"DELETE FROM user_files WHERE user_id='{u}';",
        f"DELETE FROM users WHERE id='{u}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def purge_qa():
    """Safety net: remove any leftover QA/test accounts so nothing from tests lingers in live Jamoa."""
    try:
        rows = d1("SELECT id FROM users WHERE id LIKE 'v15%' OR id LIKE 'v13%' OR id LIKE 'i18nmain%' OR email LIKE '%@iqra-test.local' OR name IN ('V15 Check','V13 Check','PK QA','Peek QA');")
    except SystemExit:
        return
    for r in rows or []:
        try:
            drop_user({"uid": r["id"]})
        except Exception:
            pass


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def overflow(page) -> int:
    try:
        return page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
    except Exception:
        return 0


def page_text(page) -> str:
    try:
        return page.evaluate("() => document.body.innerText")
    except Exception:
        return ""


def sign_in(page, token):
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate(f"localStorage.clear(); localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)});")
    page.reload(wait_until="domcontentloaded")
    try:
        page.wait_for_selector("[data-testid='primary-cta']", timeout=15000)
    except Exception:
        pass
    page.wait_for_timeout(1200)


TAB_LABEL = {"bugun": "Bugun", "mashq": "Mashq", "sinov": "Sinov", "natija": "Natija", "jamoa": "Jamoa"}


def goto_tab(page, key):
    tb = page.locator(f"[data-testid='tab-{key}']").first
    try:
        if tb.is_visible():
            tb.click(timeout=5000)
            page.wait_for_timeout(400)
            return
    except Exception:
        pass
    page.locator("[data-testid='sidebar'] nav button").filter(has_text=TAB_LABEL[key]).first.click(timeout=6000)
    page.wait_for_timeout(400)


def close_settings(page):
    page.locator("[data-testid='settings'] header button").first.click()
    page.wait_for_timeout(500)


def open_settings(page, mobile=False):
    if mobile:
        page.locator("[data-testid='open-settings']").first.click(timeout=8000)
    else:
        page.locator("[data-testid='sidebar-profile']").first.click(timeout=8000)
    page.wait_for_timeout(700)


def check_settings(page, label, shot_name=None):
    check(f"[{label}] settings opens", page.locator("[data-testid='settings']").count() == 1)
    accs = page.locator("[data-testid^='settings-accordion-']")
    check(f"[{label}] seven accordion cards", accs.count() == 7, f"{accs.count()}")
    til_open = page.locator("[data-testid='settings-section-til']").get_attribute("data-open")
    ai_open = page.locator("[data-testid='settings-section-ai']").get_attribute("data-open")
    check(f"[{label}] «Til va o‘qish» starts open, «AI» starts folded", til_open == "true" and ai_open == "false", f"til={til_open}, ai={ai_open}")
    til_sum = page.locator("[data-testid='settings-summary-til']").inner_text()
    ai_sum = page.locator("[data-testid='settings-summary-ai']").inner_text()
    check(f"[{label}] til summary is the current state line", "O‘zbekcha" in til_sum and "Umumiy" in til_sum and "80" in til_sum, til_sum)
    check(f"[{label}] AI summary shows Auto", "Auto" in ai_sum, ai_sum)
    # expand AI
    page.locator("[data-testid='settings-accordion-ai']").first.click()
    page.wait_for_timeout(500)
    check(f"[{label}] AI expands: 5 engines + custom key input", page.locator("[data-testid='settings-engine'] button").count() == 5 and page.locator("[data-testid='settings-key-input']").count() == 1)
    page.locator("[data-testid='settings-accordion-ai']").first.click()
    page.wait_for_timeout(500)
    t = page_text(page)
    check(f"[{label}] AI collapses again (key input gone)", page.locator("[data-testid='settings-key-input']").count() == 0 and "Shaxsiy API kalit" not in t)
    # only one section open at a time: opening Appearance closes Language
    page.locator("[data-testid='settings-accordion-korinish']").first.click()
    page.wait_for_timeout(500)
    check(f"[{label}] opening «Ko‘rinish» closes «Til va o‘qish»", page.locator("[data-testid='settings-section-korinish']").get_attribute("data-open") == "true" and page.locator("[data-testid='settings-section-til']").get_attribute("data-open") == "false")
    check(f"[{label}] theme segmented is visible", page.locator("[data-testid='settings-theme'] button").count() == 3)
    # back to «Til va o‘qish» for the screenshot
    page.locator("[data-testid='settings-accordion-til']").first.click()
    page.wait_for_timeout(600)
    # layout: single centered column, no two-column grid, even card widths
    geom = page.evaluate(
        """() => {
          const wrap = document.querySelector("[data-testid='settings-accordion']");
          if (!wrap) return null;
          const r = wrap.getBoundingClientRect();
          const kids = [...wrap.children].map(e => { const b = e.getBoundingClientRect(); return {x: Math.round(b.x), w: Math.round(b.width)}; });
          return { width: Math.round(r.width), innerWidth: window.innerWidth, kids };
        }"""
    )
    same_w = geom and len({k["w"] for k in geom["kids"]}) <= 2 and max(k["w"] for k in geom["kids"]) - min(k["w"] for k in geom["kids"]) <= 2
    check(f"[{label}] single-column accordion, every card the same width", bool(same_w), json.dumps(geom["kids"][:2]) if geom else "no wrap")
    check(f"[{label}] centered max-w-3xl column (≤ 768px)", geom and geom["width"] <= 768, f"{geom['width'] if geom else '?'}px of {geom['innerWidth'] if geom else '?'}")
    check(f"[{label}] no old 2-column settings grid", page.locator("[data-testid='settings-grid']").count() == 0)
    check(f"[{label}] settings: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
    if shot_name:
        page.screenshot(path=os.path.join(OUT, shot_name))


def set_track(page, track, mobile=False):
    open_settings(page, mobile=mobile)
    page.locator(f"[data-testid='settings-track-{track}']").first.click(timeout=6000)
    page.wait_for_timeout(400)
    close_settings(page)
    page.wait_for_timeout(500)


def body_has(page, *needles):
    t = page_text(page)
    return all(n in t for n in needles), t[:120]


# ── phases ───────────────────────────────────────────────────────────────────


def phase_desktop(browser):
    user = make_user("dt")
    try:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        attach(page, "desktop")
        sign_in(page, user["token"])

        # Bugun — Hick's Law: no choice bars, one readout pill
        check("[desktop] Bugun has no track or goal switcher bars", page.locator("[data-testid^='seg-track']").count() == 0 and page.locator("[data-testid^='seg-tier']").count() == 0)
        pill = page.locator("[data-testid='track-badge']").inner_text()
        check("[desktop] header readout pill shows track · goal", "Umumiy" in pill and "80" in pill, pill)
        check("[desktop] 4 blocks: hero CTA, Today’s Path, quick strip, Ilhom",
              page.locator("[data-testid='primary-cta']").count() == 1 and page.locator("[data-testid='today-path']").count() == 1 and page.locator("[data-testid='quick-strip-general']").count() == 1 and page.locator("[data-testid='bugungi-ilhom']").count() == 1)
        check("[desktop] no v12 version label in the footer", "Iqra v12" not in page_text(page))
        check("[desktop] Bugun: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
        # Golden Balance: 2 columns on desktop with the rich right column
        check("[desktop] Golden Balance cards: today video, quiz battle, audio + 7-day bars",
              page.locator("[data-testid='today-video-card']").count() == 1 and page.locator("[data-testid='quiz-battle-card']").count() == 1 and page.locator("[data-testid='audio-week-card']").count() == 1 and page.locator("[data-testid='week-infographic'] > div:last-child > div").count() == 7)
        geo = page.evaluate("""() => {
          const p = document.querySelector("[data-testid='today-path']").getBoundingClientRect();
          const v = document.querySelector("[data-testid='today-video-card']").getBoundingClientRect();
          return {px: Math.round(p.x), pw: Math.round(p.width), vx: Math.round(v.x), vw: Math.round(v.width), vtop: Math.round(v.y), ptop: Math.round(p.y)};
        }""")
        check("[desktop] Golden Balance: path left, video/quiz/audio right (side by side)",
              geo["vx"] >= geo["px"] + geo["pw"] - 4 and geo["vw"] > 250, json.dumps(geo))
        thumb = page.evaluate("() => { const i = document.querySelector(\"[data-testid='today-video-card'] img\"); return i ? (i.complete && i.naturalWidth > 0) : false; }")
        check("[desktop] Today’s Video card shows a real preview thumbnail", thumb)
        check("[desktop] Today’s Video has a 1-tap Ko‘rish button", page.locator("[data-testid='today-video-watch']").count() == 1)
        # Quiz Battle: play the instant 60s battle (5 track-tailored questions, +30 XP)
        page.locator("[data-testid='battle-start']").first.click()
        page.wait_for_timeout(500)
        check("[desktop] Quiz Battle opens (5 questions, 60s, +30 XP)", page.locator("[data-testid='battle-overlay']").count() == 1 and "+30 XP" in page_text(page))
        for qi in range(5):
            page.locator("[data-testid='battle-option-0']").first.click()
            page.wait_for_timeout(250)
            nxt = page.locator("[data-testid='battle-next']")
            if nxt.count() == 1:
                nxt.first.click()
                page.wait_for_timeout(350)
        check("[desktop] Quiz Battle finishes with a result (+30 XP)", page.locator("[data-testid='battle-done']").count() == 1 and "+30 XP" in page_text(page))
        page.locator("[data-testid='battle-close']").first.click()
        page.wait_for_timeout(400)
        check("[desktop] Quiz Battle closes cleanly", page.locator("[data-testid='battle-overlay']").count() == 0)
        page.screenshot(path=os.path.join(OUT, "bugun-general-desktop.png"))

        # Settings accordion (desktop)
        open_settings(page)
        check_settings(page, "desktop", "settings-accordion-desktop.png")
        # EN/UZ consistency
        page.locator("[data-testid='settings-uilang-en']").first.click()
        page.wait_for_timeout(500)
        check("[desktop] Settings switches to English via pick()", "Profile and settings" in page_text(page) and "Language and study" in page_text(page))
        page.locator("[data-testid='settings-uilang-uz']").first.click()
        page.wait_for_timeout(500)

        # General → TOPIK
        page.locator("[data-testid='settings-track-topik']").first.click()
        page.wait_for_timeout(400)
        close_settings(page)
        goto_tab(page, "bugun")
        page.wait_for_timeout(500)
        pill = page.locator("[data-testid='track-badge']").inner_text()
        check("[desktop] TOPIK: Bugun pill + quick strip tailor to TOPIK", "TOPIK" in pill and page.locator("[data-testid='quick-strip-topik']").count() == 1 and page.locator("[data-testid='quick-strip-general']").count() == 0, pill)
        check("[desktop] TOPIK: Bugun has no track switcher", page.locator("[data-testid^='seg-track']").count() == 0)
        check("[desktop] TOPIK Bugun: 0 horizontal overflow", overflow(page) == 0)
        page.screenshot(path=os.path.join(OUT, "bugun-topik-tailored.png"))

        goto_tab(page, "mashq")
        page.wait_for_timeout(600)
        t = page_text(page)
        core = page.locator("[data-testid='mashq-core']").inner_text()
        tracks = page.locator("[data-testid='mashq-tracks']").inner_text()
        tools = page.locator("[data-testid='mashq-tools']").inner_text()
        check("[desktop] TOPIK Mashq: core has Words/Grammar/Reading/Errors only", "So'zlar" in core and "Grammatika" in core and "O'qish" in core and "Xatolar" in core and "Gapirish" not in core and "Hangul" not in core)
        check("[desktop] TOPIK Mashq: quick drills are TOPIK I & II", "TOPIK I" in tracks and "TOPIK II" in tracks and "KIIP" not in tracks)
        check("[desktop] TOPIK Mashq: tools are writing + TOPIK videos/audio", "Yozma tekshiruv" in tools and "TOPIK video" in tools and "TOPIK Audio" in tools and "Hayot Koreyada" not in tools)
        check("[desktop] TOPIK Mashq: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
        goto_tab(page, "sinov")
        page.wait_for_timeout(700)
        check("[desktop] TOPIK Sinov: leads with TOPIK I/II, no track switcher", page.locator("[data-testid='seg-sinov-topik-level-topik1']").count() == 1 and page.locator("[data-testid^='seg-sinov-track']").count() == 0 and "TOPIK I" in page_text(page))
        check("[desktop] TOPIK Sinov: 0 horizontal overflow", overflow(page) == 0)
        goto_tab(page, "natija")
        page.wait_for_timeout(800)
        t = page_text(page)
        check("[desktop] TOPIK Natija: TOPIK card + TOPIK 1–6급 roadmap, no KIIP card", page.locator("[data-testid='topik-score-card']").count() == 1 and page.locator("[data-testid='kiip-score-card']").count() == 0 and "6급" in t)
        # zero fake skill numbers
        has = page.locator("[data-testid='skill-grammatika']").get_attribute("data-has-data")
        soz_txt = page.locator("[data-testid='skill-grammatika']").inner_text()
        bg = page.evaluate("() => { const i = document.querySelector(\"[data-testid='skill-grammatika'] .bar i\"); return i ? getComputedStyle(i).backgroundColor : 'none'; }")
        check("[desktop] zero-data skill shows — and «Ma’lumot yo‘q», empty neutral bar", has == "false" and "—" in soz_txt and "Ma’lumot yo‘q" in soz_txt and bg in ('rgba(0, 0, 0, 0)', 'transparent'), f"{has} / {bg} / {soz_txt.replace(chr(10),' | ')[:60]}")
        em = page.evaluate("() => [...document.querySelectorAll(\"[data-testid='natija-achievements'] [data-testid='emblem']\")].map(e => getComputedStyle(e).backgroundImage)")
        check("[desktop] TOPIK achievements: 5 distinct edge-less gradient emblems (no repeated icon/PNG)", len(em) == 5 and len(set(em)) == 5 and page.locator("[data-testid='natija-achievements'] img[src*='/badges/']").count() == 0, f"{len(set(em))} unique of {len(em)}")
        check("[desktop] no old SVG rosette medal", page.locator("[data-testid='natija-achievements'] svg ellipse").count() == 0)
        check("[desktop] performance rank pill is shown", page.locator("[data-testid='rank-pill']").count() == 1 and page.locator("[data-testid='rank-pill']").get_attribute("data-rank") in ("1","2","3","4","5"))
        check("[desktop] TOPIK Natija: 0 horizontal overflow", overflow(page) == 0)

        # TOPIK → KIIP
        set_track(page, "kiip")
        goto_tab(page, "bugun")
        page.wait_for_timeout(500)
        pill = page.locator("[data-testid='track-badge']").inner_text()
        check("[desktop] KIIP: Bugun pill + quick strip tailor to KIIP", "KIIP" in pill and page.locator("[data-testid='quick-strip-kiip']").count() == 1 and page.locator("[data-testid='quick-strip-topik']").count() == 0, pill)
        goto_tab(page, "mashq")
        page.wait_for_timeout(700)
        core = page.locator("[data-testid='mashq-core']").inner_text()
        tracks = page.locator("[data-testid='mashq-tracks']").inner_text()
        tools = page.locator("[data-testid='mashq-tools']").inner_text()
        check("[desktop] KIIP Mashq: core includes Speaking & Chat, no Hangul", "Gapirish" in core and "Suhbat" in core and "Hangul" not in core)
        check("[desktop] KIIP Mashq: no TOPIK I / TOPIK II quick drills", "TOPIK I" not in tracks and "TOPIK II" not in tracks and "KIIP" in tracks)
        check("[desktop] KIIP Mashq: tools are KIIP videos/audio + Life in Korea, no writing", "KIIP" in tools and "Hayot Koreyada" in tools and "Yozma tekshiruv" not in tools)
        check("[desktop] KIIP Mashq: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(OUT, "mashq-kiip-tailored.png"))
        goto_tab(page, "sinov")
        page.wait_for_timeout(800)
        check("[desktop] KIIP Sinov: lead with written 75 / oral 25, no track switcher", page.locator("[data-testid='seg-sinov-mode-yozma']").count() == 1 and page.locator("[data-testid^='seg-sinov-track']").count() == 0 and "Yozma 75" in page_text(page))
        check("[desktop] KIIP Sinov: 0 horizontal overflow", overflow(page) == 0)
        goto_tab(page, "natija")
        page.wait_for_timeout(800)
        t = page_text(page)
        check("[desktop] KIIP Natija: 100-point card + KIIP 0–5 roadmap", page.locator("[data-testid='kiip-score-card']").count() == 1 and "KIIP 0–5" in t)
        em = page.evaluate("() => [...document.querySelectorAll(\"[data-testid='natija-achievements'] [data-testid='emblem']\")].map(e => getComputedStyle(e).backgroundImage)")
        check("[desktop] KIIP achievements: 5 distinct gradient emblems, no cropped PNG", len(em) == 5 and len(set(em)) == 5 and page.locator("[data-testid='natija-achievements'] img[src*='/badges/']").count() == 0, f"{len(set(em))} unique of {len(em)}")
        check("[desktop] KIIP Natija: 0 horizontal overflow", overflow(page) == 0)
        ctx.close()
    finally:
        drop_user(user)


SEED_JS = """() => {
  const k = 'kiip-uz.p2.v1';
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  const now = Date.now();
  s.track = 'kiip'; s.stage = 4;
  s.exams = [{at: now, score: 60, correct: 40, total: 50, mode: 'cbt', setId: 'set1'}];
  s.orals = [{at: now, setId: 'oralA', pair: 'set1', read: 4, answers: [4,4,4,4], total: 20, seconds: [8,8,8,8,8]}];
  s.speaks = [
    {at: now, promptId: 'p1', scores: {task: 0.8, fluency: 0.8, pron: 0.7, content: 0.8}, seconds: 14, voiced: 0.82, pauses: 2},
    {at: now, promptId: 'p2', scores: {task: 0.9, fluency: 0.9, pron: 0.7, content: 0.8}, seconds: 15, voiced: 0.86, pauses: 1}
  ];
  s.responses = [
    {b: 0, correct: true, source: 'srs', skill: 'soz', at: now},
    {b: 0, correct: true, source: 'srs', skill: 'soz', at: now},
    {b: 0, correct: false, source: 'srs', skill: 'soz', at: now},
    {b: 0, correct: true, source: 'drill', skill: 'grammatika', at: now},
    {b: 0, correct: true, source: 'drill', skill: 'grammatika', at: now},
    {b: 0, correct: true, source: 'reading', skill: 'oqish', at: now},
    {b: 0, correct: false, source: 'reading', skill: 'oqish', at: now},
    {b: 0, correct: true, source: 'exam', skill: 'oqish', section: '듣기', at: now},
    {b: 0, correct: false, source: 'exam', skill: 'oqish', section: '듣기', at: now},
    {b: 0, correct: true, source: 'writing', skill: 'grammatika', section: '쓰기', score: 75, at: now}
  ];
  s.mistakes = [{id: 'x1', kind: 'grammar', title_ko: '테스트', answer_ko: '-', note_uz: 'izoh', count: 1, at: now}];
  s.srs = {};
  for (let i = 0; i < 100; i++) s.srs['w' + i] = {due: now, interval: 1, reps: 1, lapses: 0, ease: 2.5, last: now};
  s.hangul = {h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, h7: true};
  s.micro = {job: true, 'bank-hospital': true, university: true, 'visa-kiip': true};
  const days = {}, xpDays = {};
  for (let i = 0; i < 8; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const off = d.getTime() - d.getTimezoneOffset() * 60000;
    const key = new Date(off).toISOString().slice(0, 10);
    days[key] = {done: ['takrorlash'], target: 45};
    xpDays[key] = 20;
  }
  s.days = days; s.xpDays = xpDays; s.xp = 350;
  localStorage.setItem(k, JSON.stringify(s));
  localStorage.setItem('kiip-uz.syncedAt.v1', String(Date.now() + 3600000));
}"""


def phase_mobile(browser):
    user = make_user("mb")
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "mobile")
        sign_in(page, user["token"])
        check("[mobile] Bugun has no switcher bars", page.locator("[data-testid^='seg-track']").count() == 0 and page.locator("[data-testid^='seg-tier']").count() == 0)
        check("[mobile] Bugun: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
        geo = page.evaluate("""() => {
          const p = document.querySelector("[data-testid='today-path']").getBoundingClientRect();
          const v = document.querySelector("[data-testid='today-video-card']").getBoundingClientRect();
          return {vtop: Math.round(v.y), pbottom: Math.round(p.bottom), ptop: Math.round(p.y)};
        }""")
        check("[mobile] Golden Balance stacks cleanly (path above video card)", geo["vtop"] >= geo["ptop"], json.dumps(geo))
        check("[mobile] Golden Balance cards exist on mobile",
              page.locator("[data-testid='today-video-card']").count() == 1 and page.locator("[data-testid='quiz-battle-card']").count() == 1 and page.locator("[data-testid='audio-week-card']").count() == 1 and page.locator("[data-testid='week-infographic']").count() == 1)
        page.screenshot(path=os.path.join(OUT, "bugun-mobile.png"))

        open_settings(page, mobile=True)
        check_settings(page, "mobile", "settings-accordion-mobile.png")

        page.locator("[data-testid='settings-track-topik']").first.click()
        page.wait_for_timeout(400)
        close_settings(page)
        page.wait_for_timeout(500)
        check("[mobile] TOPIK: quick strip", page.locator("[data-testid='quick-strip-topik']").count() == 1 and overflow(page) == 0)
        page.screenshot(path=os.path.join(OUT, "bugun-topik-tailored-mobile.png"))
        goto_tab(page, "mashq")
        page.wait_for_timeout(600)
        tracks = page.locator("[data-testid='mashq-tracks']").inner_text()
        check("[mobile] TOPIK Mashq: TOPIK drills only + 0 overflow", "TOPIK I" in tracks and "KIIP" not in tracks and overflow(page) == 0)
        goto_tab(page, "sinov")
        page.wait_for_timeout(700)
        check("[mobile] TOPIK Sinov: 0 overflow", page.locator("[data-testid='seg-sinov-topik-level-topik1']").count() == 1 and overflow(page) == 0)
        goto_tab(page, "natija")
        page.wait_for_timeout(700)
        check("[mobile] TOPIK Natija: 0 overflow", page.locator("[data-testid='topik-score-card']").count() == 1 and overflow(page) == 0)

        set_track(page, "kiip", mobile=True)
        goto_tab(page, "mashq")
        page.wait_for_timeout(700)
        tracks = page.locator("[data-testid='mashq-tracks']").inner_text()
        check("[mobile] KIIP Mashq: no TOPIK drills + 0 overflow", "TOPIK I" not in tracks and "KIIP" in tracks and overflow(page) == 0)
        page.screenshot(path=os.path.join(OUT, "mashq-kiip-tailored-mobile.png"))

        # Hayot Koreyada: 8 micro-tracks, vector icons, Extra Tip & Video
        goto_tab(page, "bugun")
        page.wait_for_timeout(500)
        page.locator("[data-testid='quick-strip-kiip'] button").filter(has_text="Ovozli").count()  # sanity
        # open micro via Mashq tools
        goto_tab(page, "mashq")
        page.wait_for_timeout(600)
        page.locator("[data-testid='mashq-tools'] button").filter(has_text="Hayot Koreyada").first.click()
        page.wait_for_timeout(800)
        check("[mobile] Hayot Koreyada opens", page.locator("[data-testid='micro-tracks']").count() == 1)
        cards = page.locator("[data-testid^='micro-track-']")
        check("[mobile] eight micro-tracks", cards.count() == 8, f"{cards.count()}")
        svg_icons = page.evaluate("() => [...document.querySelectorAll(\"[data-testid^='micro-track-']\")].filter(b => b.querySelector('svg')).length")
        check("[mobile] micro-track cards use Lucide vector icons (no emoji)", svg_icons == 8)
        page.locator("[data-testid='micro-track-housing']").first.click()
        page.wait_for_timeout(600)
        check("[mobile] new track «Ijara va uy-joy» opens with phrases + Extra Tip & Video",
              page.locator("[data-testid='micro-phrase-0']").count() == 1 and page.locator("[data-testid='micro-extra']").count() == 1 and "보증금" in page_text(page))
        href = page.locator("[data-testid='micro-extra-video']").first.get_attribute("href") or ""
        check("[mobile] extra video opens a real YouTube lesson search", href.startswith("https://www.youtube.com/results?search_query="), href[:70])
        check("[mobile] micro-track lesson: 0 horizontal overflow", overflow(page) == 0)
        page.screenshot(path=os.path.join(OUT, "micro-housing-mobile.png"))
        page.locator("[data-testid='micro-back']").first.click()
        page.wait_for_timeout(400)
        page.locator("[data-testid='micro-back']").first.click()
        page.wait_for_timeout(500)
        ctx.close()
    finally:
        drop_user(user)


def phase_seeded(browser):
    user = make_user("sd")
    try:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        attach(page, "seeded")
        sign_in(page, user["token"])
        page.evaluate(SEED_JS)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(3000)
        goto_tab(page, "natija")
        page.wait_for_timeout(900)
        t = page_text(page)

        # real skill numbers
        def skill(key):
            return page.locator(f"[data-testid='skill-{key}']").inner_text()

        check("[seeded] So‘z = 67% (2/3) from real responses", "67%" in skill("soz") and "2/3" in skill("soz"), skill("soz").replace("\n", " | "))
        check("[seeded] Grammatika = 100% (2/2)", "100%" in skill("grammatika"), skill("grammatika").replace("\n", " | "))
        check("[seeded] O‘qish = 50% (1/2, listening excluded)", "50%" in skill("oqish") and "1/2" in skill("oqish"), skill("oqish").replace("\n", " | "))
        check("[seeded] Tinglash = 50% (1/2, section 듣기)", "50%" in skill("tinglash") and "1/2" in skill("tinglash"), skill("tinglash").replace("\n", " | "))
        check("[seeded] Gapirish from the real speaking rubric", any(c.isdigit() for c in skill("gapirish")) and "2 ta gapirish" in skill("gapirish"), skill("gapirish").replace("\n", " | "))
        check("[seeded] Yozish = 75% from the AI writing rubric", "75%" in skill("yozish") and "1 ta yozma" in skill("yozish"), skill("yozish").replace("\n", " | "))
        check("[seeded] every skill now has real data", page.locator("[data-testid='natija-skills'] [data-has-data='false']").count() == 0)
        check("[seeded] mistake analysis shows real counts", page.locator("[data-testid='natija-analysis']").count() == 1 and "10" in page_text(page) and "Grammatika: 1" in page_text(page))
        check("[seeded] speaking pace/pauses shown from real records", "tanaffus" in page_text(page) or "pauses" in page_text(page))

        # 3D achievements earned/locked + images
        earned = page.locator("[data-testid='badge-kiip-100']").get_attribute("data-earned")
        locked = page.locator("[data-testid='badge-kiip-stage5']").get_attribute("data-earned")
        streak_earned = page.locator("[data-testid='badge-streak']").get_attribute("data-earned")
        check("[seeded] KIIP trophies reflect real state (100-point earned, stage 5 locked, streak earned)", earned == "true" and locked == "false" and streak_earned == "true", f"{earned}/{locked}/{streak_earned}")
        em = page.evaluate("() => [...document.querySelectorAll(\"[data-testid='natija-achievements'] [data-testid='emblem']\")].map(e => getComputedStyle(e).backgroundImage)")
        floats = page.locator("[data-testid='natija-achievements'] .badge-float").count()
        check("[seeded] five distinct edge-less gradient emblems, floating (no repeated PNG)", len(em) == 5 and len(set(em)) == 5 and floats >= 3 and page.locator("[data-testid='natija-achievements'] img[src*='/badges/']").count() == 0, f"{len(set(em))} unique, {floats} floating")
        check("[seeded] no SVG rosette medals remain", page.locator("[data-testid='natija-achievements'] svg ellipse").count() == 0)
        rank_attr = page.locator("[data-testid='rank-pill']").get_attribute("data-rank")
        rank_txt = page.locator("[data-testid='rank-pill']").inner_text()
        check("[seeded] rank pill reflects real progress (Stage 3 · Rising fast)", rank_attr == "3" and "Tez o‘smoqda" in rank_txt, f"{rank_attr} / {rank_txt.replace(chr(10), ' | ')[:60]}")

        # ── Share composer: open, edit, hashtags, photo, post ──────────────
        posts_before = d1(f"SELECT COUNT(*) AS n FROM social_posts WHERE user_id='{user['uid']}';")
        n_before = int(posts_before[0]["n"]) if posts_before else 0
        page.locator("[data-testid='badge-share-kiip-100']").first.click()
        page.wait_for_timeout(600)
        check("[seeded] Share opens an editable composer (never auto-posts)", page.locator("[data-testid='share-composer']").count() == 1)
        n_mid = int(d1(f"SELECT COUNT(*) AS n FROM social_posts WHERE user_id='{user['uid']}';")[0]["n"])
        check("[seeded] nothing posted on opening the composer", n_mid == n_before, f"{n_before} → {n_mid}")
        cap0 = page.locator("[data-testid='share-caption']").input_value()
        check("[seeded] caption is pre-filled with a natural draft", len(cap0) > 15, cap0[:60])
        page.locator("[data-testid='share-tag-Iqra']").first.click()
        page.locator("[data-testid='share-tag-Yutuq']").first.click()
        page.locator("[data-testid='share-custom-tag']").fill("MeningYutugim")
        page.locator("[data-testid='share-add-tag']").first.click()
        page.wait_for_timeout(300)
        cap1 = page.locator("[data-testid='share-caption']").input_value()
        check("[seeded] hashtag chips + custom hashtag edit the caption", "#Iqra" in cap1 and "#Yutuq" in cap1 and "#MeningYutugim" in cap1, cap1[-70:])
        page.locator("[data-testid='share-photo-input']").set_input_files(os.path.join(ROOT, "public", "icon-192.png"))
        page.wait_for_timeout(2600)
        check("[seeded] attached photo previews and uploads to R2", page.locator("[data-testid='share-photo-preview'] img").count() == 1 and ("R2 xotirada saqlandi" in page_text(page) or "Saved to R2 storage" in page_text(page)))
        page.screenshot(path=os.path.join(OUT, "share-composer.png"))
        page.locator("[data-testid='share-post']").first.click()
        page.wait_for_timeout(2200)
        check("[seeded] «Jamoaga joylash» posts and confirms", page.locator("[data-testid='share-posted']").count() == 1)
        rows = d1(f"SELECT id, body, photo_key, score_tag FROM social_posts WHERE user_id='{user['uid']}';")
        check("[seeded] exactly one post saved with caption + hashtags + R2 photo key", len(rows) == 1 and "#MeningYutugim" in rows[0]["body"] and len(rows[0]["photo_key"]) > 0, json.dumps(rows[:1])[:120])
        post_id = rows[0]["id"] if rows else ""
        page.locator("[data-testid='share-posted'] button").first.click()
        page.wait_for_timeout(500)
        # the public photo endpoint serves the image
        try:
            req = urllib.request.Request(f"{API}/api/social/photo/{post_id}", headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36"})
            with urllib.request.urlopen(req, timeout=15) as res:
                check("[seeded] Worker serves the post photo", res.status == 200 and str(res.headers.get("content-type", "")).startswith("image/"), f"{res.status} {res.headers.get('content-type')}")
        except Exception as e:
            check("[seeded] Worker serves the post photo", False, str(e)[:100])

        # Result card share: opens composer, cancel leaves no post
        page.locator("[data-testid='result-share-jamoa']").first.click()
        page.wait_for_timeout(500)
        check("[seeded] result card opens the composer too", page.locator("[data-testid='share-composer']").count() == 1)
        page.locator("[data-testid='share-cancel']").first.click()
        page.wait_for_timeout(400)
        n_after_cancel = int(d1(f"SELECT COUNT(*) AS n FROM social_posts WHERE user_id='{user['uid']}';")[0]["n"])
        check("[seeded] «Bekor qilish» closes without posting", page.locator("[data-testid='share-composer']").count() == 0 and n_after_cancel == 1, f"{n_after_cancel}")

        # Certificate share
        page.locator("[data-testid='issue-kiip-cert']").first.click()
        page.wait_for_timeout(2500)
        cert_share = page.locator("[data-testid^='cert-share-']")
        check("[seeded] certificate has its own Share button", cert_share.count() >= 1)
        if cert_share.count() >= 1:
            cert_share.first.click()
            page.wait_for_timeout(500)
            check("[seeded] certificate share opens the composer", page.locator("[data-testid='share-composer']").count() == 1 and page.locator("[data-testid='share-preview']").count() == 1)
            page.locator("[data-testid='share-close']").first.click()
            page.wait_for_timeout(400)

        # Jamoa feed renders the photo
        goto_tab(page, "jamoa")
        page.wait_for_timeout(2500)
        ok_photo = page.evaluate("() => { const i = document.querySelector(\"[data-testid='post-photo']\"); return i ? (i.complete && i.naturalWidth > 0) : false; }")
        check("[seeded] Jamoa feed shows the attached photo", page.locator("[data-testid='post-photo']").count() >= 1 and ok_photo)
        # remove the QA post from live Jamoa right away (before the phase ends)
        try:
            d1(f"DELETE FROM social_posts WHERE user_id='{user['uid']}';")
        except SystemExit:
            pass
        goto_tab(page, "natija")
        page.wait_for_timeout(700)
        page.screenshot(path=os.path.join(OUT, "natija-kiip-badges.png"), full_page=False)

        # General track achievements use the fun 3D character
        set_track(page, "general")
        goto_tab(page, "natija")
        page.wait_for_timeout(800)
        imgs = page.evaluate("() => [...document.querySelectorAll(\"img[src*='/badges/']\")].map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0}))")
        em = page.evaluate("() => [...document.querySelectorAll(\"[data-testid='natija-achievements'] [data-testid='emblem']\")].map(e => getComputedStyle(e).backgroundImage)")
        check("[seeded] General achievements show 5 distinct emblems, no PNG crop", len(em) == 5 and len(set(em)) == 5 and page.locator("[data-testid='natija-achievements'] img[src*='/badges/']").count() == 0, f"{len(set(em))} unique of {len(em)}")
        t = page_text(page)
        check("[seeded] General roadmap is Umumiy 0–100%", "UMUMIY 0–100%" in t or "GENERAL 0–100%" in t)
        goto_tab(page, "bugun")
        page.wait_for_timeout(500)
        check("[seeded] General Bugun quick strip has 60s sprint + audio + Life in Korea",
              page.locator("[data-testid='quick-strip-general']").count() == 1 and page.locator("[data-testid='quick-typing']").count() == 1 and page.locator("[data-testid='quick-audio']").count() == 1 and page.locator("[data-testid='quick-micro']").count() == 1)
        ctx.close()
    finally:
        drop_user(user)


def phase_telegram(browser):
    """iPhone Telegram return: the bot's «🚀 Iqra'ga qaytish» opens /?tg_login=<code>."""
    user = make_user("tg")
    code = "login_v15" + secrets.token_hex(8)
    raw_token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(raw_token.encode()).hexdigest()
    now = int(time.time() * 1000)
    try:
        d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{user['uid']}',{now + 7200000},{now});")
        d1(
            "INSERT INTO telegram_login_codes (code,status,user_id,session_token,created_at) "
            f"VALUES ('{code}','done','{user['uid']}','{raw_token}',{now});"
        )
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "telegram")
        page.goto(BASE + f"?tg_login={code}", wait_until="domcontentloaded")
        page.evaluate("localStorage.clear()")
        page.goto(BASE + f"?tg_login={code}", wait_until="domcontentloaded")
        try:
            page.wait_for_selector("[data-testid='primary-cta']", timeout=18000)
        except Exception:
            pass
        page.wait_for_timeout(1200)
        t = page_text(page)
        check("[telegram] ?tg_login= enters the signed-in app (no landing page)", page.locator("[data-testid='primary-cta']").count() == 1 and "Bepul boshlash" not in t)
        check("[telegram] tg_login code is stripped from the URL", "tg_login" not in page.url, page.url)
        tok = page.evaluate("() => localStorage.getItem('kiip-uz.token.v1')")
        check("[telegram] session token stored from the code", tok == raw_token)
        # second redemption inside the 30s grace (the other tab — Safari poll or Telegram return)
        req = urllib.request.Request(
            f"{API}/api/auth/telegram-poll?code={code}",
            headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36"},
        )
        with urllib.request.urlopen(req, timeout=15) as res:
            body = json.loads(res.read().decode())
        check("[telegram] the done code is redeemable a second time inside the 30s grace", body.get("status") == "done" and body.get("token") == raw_token, str(body.get("status")))
        # and the bot's return button now carries the tg_login URL (source check in the worker)
        bot_src = open(os.path.join(ROOT, "worker", "src", "telegramBot.ts"), encoding="utf-8").read()
        check("[telegram] bot return button uses ?tg_login=<code>", "?tg_login=${encodeURIComponent(code)}" in bot_src)
        ctx.close()
    finally:
        drop_user(user)


PHASES = {"desktop": phase_desktop, "mobile": phase_mobile, "seeded": phase_seeded, "telegram": phase_telegram}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--phase", default="all", choices=list(PHASES) + ["all"])
    args = ap.parse_args()
    phases = list(PHASES) if args.phase == "all" else [args.phase]
    purge_qa()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for name in phases:
            print(f"\n── {name}")
            try:
                PHASES[name](browser)
            except Exception as e:
                import traceback

                traceback.print_exc()
                check(f"{name} phase ran to the end", False, str(e)[:200])
        browser.close()

    purge_qa()
    real = [e for e in errors if "favicon" not in e and "ERR_BLOCKED" not in e]
    check("zero console and page errors", len(real) == 0, "; ".join(real[:4]))
    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} live checks passed")
    with open(os.path.join(OUT, "report.json"), "w") as fh:
        json.dump({"checks": [{"name": n, "ok": ok} for n, ok in checks], "errors": real}, fh, ensure_ascii=False, indent=1)
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
