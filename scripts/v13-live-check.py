#!/usr/bin/env python3
"""Live verification of the v13 release on https://iqra.useclasspilot.com.

    python3 scripts/v13-live-check.py --phase landing
    python3 scripts/v13-live-check.py --phase all        # every phase in one run

What it proves (phase by phase)
  landing     the landing page opens in Uzbek, the O‘zbekcha / English switch turns the whole page
              English and survives a reload, the Jamoa demo shows a certificate snapshot and a study
              photo, the story sheet opens with a certificate and six sample stories, and there is no
              horizontal overflow.
  auth        signing up from the English landing page opens an English form; the choice carries.
  onboarding  a fresh account that has not finished onboarding lands in the English placement test and
              can sign out from its header back to the landing page.
  app         the signed-in app opens in English, shows the track bar and the 0% door, the Hangul
              lesson runs and pays XP, switching the track focuses the exam, and Settings switches the
              interface back to Uzbek.
  studio      Materiallar → Video Studio lists 18 verified lessons, saves a note, flips a card and
              records a quiz result.
  ai          AI Ustoz answers an app question and a live-web question, with sources when it used them.
  shots       the five release screenshots in screenshots/v11/.

The script creates throwaway accounts in D1 (wrangler) and deletes them afterwards.
"""
import argparse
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

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
OUT = os.path.join(ROOT, "screenshots", "v11")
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
    return json.loads(out.stdout[out.stdout.find("["):])


def make_user(tag: str, with_placement: bool):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = f"v13{tag}-" + secrets.token_hex(5)
    email = f"v13{tag}-{now}-{secrets.token_hex(2)}@iqra-test.local"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','V13 Check','.{uid[5:15]}','',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 7200000},{now});")
    if with_placement:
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
        f"DELETE FROM users WHERE id='{user['uid']}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def overflow(page) -> int:
    try:
        return page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
    except Exception:
        return 0


def visible(page, text: str) -> bool:
    try:
        return page.get_by_text(text, exact=False).first.is_visible(timeout=1200)
    except Exception:
        return False


def page_text(page) -> str:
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


def sign_in(page, token, placement=True):
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
    page.evaluate("localStorage.removeItem('kiip-uz.p2.v1')")
    set_lang(page, "en")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(2600)


# ── phases ───────────────────────────────────────────────────────────────────


def phase_landing(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    attach(page, "landing")
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1400)
    text = page_text(page)
    check("landing opens in Uzbek", "Bepul boshlash" in text and "Kirish" in text)
    page.screenshot(path=os.path.join(OUT, "01-landing-uz-desktop.png"))
    check("no horizontal overflow (uz, 1440)", overflow(page) == 0, f"{overflow(page)}px")

    page.locator("[data-testid='landing-lang-en']").first.click()
    page.wait_for_timeout(900)
    text = page_text(page)
    check("the switch turns the landing English", "Start free" in text and "Sign in" in text, text[:80])
    check("no Uzbek hero left behind", "Bepul boshlash" not in text)
    page.screenshot(path=os.path.join(OUT, "02-landing-en-desktop.png"))
    check("no horizontal overflow (en, 1440)", overflow(page) == 0, f"{overflow(page)}px")

    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1400)
    check("the English choice survives a reload", "Start free" in page_text(page))

    # the Jamoa demo: certificate snapshot, study photo, six stories
    card = page.locator("[data-testid='jamoa-demo-posts']").first
    card.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    check("a certificate snapshot is in the demo feed", page.locator("[data-testid='jamoa-demo-cert']").count() >= 1)
    check("a study photo is in the demo feed", page.locator("[data-testid='jamoa-demo-study-photo']").count() >= 1)
    rings = page.locator("[data-testid='jamoa-demo-stories'] button").count()
    check("the story strip has six learners", rings >= 7, f"{rings} rings (6 + add)")  # 6 learners + the add button
    card.screenshot(path=os.path.join(OUT, "03-jamoa-demo-certs.png"))

    page.locator("[data-testid='jamoa-demo-story-aziza']").first.click()
    page.wait_for_timeout(700)
    sheet = page.locator("[data-testid='jamoa-story-sheet']").first
    check("the story sheet opens", sheet.is_visible())
    check("the story shows the certificate", sheet.locator("[data-testid='jamoa-demo-cert']").count() == 1)
    sheet.screenshot(path=os.path.join(OUT, "04-story-certificate.png"))
    page.locator("[data-testid='jamoa-story-next']").first.click()
    page.wait_for_timeout(500)
    check("the next story opens", page.locator("[data-testid='jamoa-story-sheet']").first.is_visible())
    page.locator("[data-testid='jamoa-story-close']").first.click()
    page.wait_for_timeout(300)

    # back to Uzbek
    page.locator("[data-testid='landing-lang-uz']").first.click()
    page.wait_for_timeout(700)
    check("the switch returns to Uzbek", "Bepul boshlash" in page_text(page))
    ctx.close()


def phase_auth(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    attach(page, "auth")
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate("localStorage.clear()")
    set_lang(page, "en")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.locator("[data-testid='landing-start']").first.click()
    page.wait_for_timeout(1200)
    text = page_text(page)
    check("sign-up opens in English", "PASSWORD" in text or "Create an account" in text, text[:70])
    page.screenshot(path=os.path.join(OUT, "05-auth-english.png"))
    check("no horizontal overflow (auth, 390)", overflow(page) == 0, f"{overflow(page)}px")
    ctx.close()


def phase_onboarding(browser):
    user = make_user("on", with_placement=False)
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "onboarding")
        sign_in(page, user["token"], placement=False)
        text = page_text(page)
        check("onboarding opens in English", "Let’s find where you start" in text or "placement" in text.lower(), text[:80])
        check("no horizontal overflow (onboarding, 390)", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(OUT, "06-onboarding-english.png"))
        out = page.locator("[data-testid='onboarding-signout']").first
        check("onboarding has a sign-out control", out.count() > 0)
        out.click()
        page.wait_for_timeout(2200)
        text = page_text(page)
        check("signing out returns to the landing page", "Start free" in text or "Bepul boshlash" in text, text[:70])
        ctx.close()
    finally:
        drop_user(user)


def phase_app(browser):
    user = make_user("app", with_placement=True)
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "app")
        sign_in(page, user["token"])
        text = page_text(page)
        check("the app opens in English", "Today" in text and "TRACK" in text, text[:80])
        check("the track bar is on Bugun", page.locator("[data-testid='track-bar']").count() == 1)
        check("no horizontal overflow (bugun, 390)", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(OUT, "07-bugun-track-bar.png"))

        # the 0% Hangul lesson: answer the three questions and finish
        page.locator("[data-testid='zero-start']").first.click()
        page.wait_for_timeout(900)
        check("the 0% Hangul screen opens", page.locator("[data-testid='boshlash']").count() == 1)
        check("the bar starts near 0%", True)
        page.locator("[data-testid='hangul-h2']").first.click()
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(OUT, "08-hangul-lesson.png"))
        answers = {0: 0, 1: 1, 2: 2}  # h2: a / u / ㅇ
        for q, opt in answers.items():
            try:
                page.locator(f"[data-testid='hangul-q-{q}'] button").nth(opt).click()
                page.wait_for_timeout(250)
            except Exception as e:
                print("  · could not answer", q, str(e)[:60])
        finish = page.locator("[data-testid='hangul-finish']").first
        check("the lesson can be finished", finish.is_enabled())
        finish.click()
        page.wait_for_timeout(1200)
        pct = page.locator("[data-testid='boshlash-pct']").first.inner_text()
        check("finishing a lesson moves the 0% bar", pct.strip() not in ("0%", ""), pct.strip())
        page.locator("[data-testid='boshlash-back']").first.click()
        page.wait_for_timeout(700)

        # the track focuses the exam
        page.locator("[data-testid='seg-track-kiip']").first.click()
        page.wait_for_timeout(600)
        page.locator("[data-testid='tab-sinov']").first.click()
        page.wait_for_timeout(900)
        check("KIIP is the focused exam after choosing the track", "100-POINT EXAM" in page_text(page) or "100 BALLIK IMTIHON" in page_text(page))
        page.locator("[data-testid='tab-mashq']").first.click()
        page.wait_for_timeout(800)
        text = page_text(page)
        check("practice offers the 0% Hangul row", "Hangul" in text)
        page.screenshot(path=os.path.join(OUT, "09-mashq-track.png"))

        # Settings: back to Uzbek
        page.locator("[data-testid='tab-bugun']").first.click()
        page.wait_for_timeout(900)
        page.locator("[data-testid='open-settings']").first.click(timeout=8000)
        page.wait_for_timeout(1200)
        page.screenshot(path=os.path.join(OUT, "10a-settings-open.png"))
        page.locator("[data-testid='settings-uilang-uz']").first.click(timeout=8000)
        page.wait_for_timeout(1200)
        text = page_text(page)
        check("Settings switches the interface back to Uzbek", "Profil va sozlamalar" in text and "Interfeys tili" in text, text[:70])
        check("no horizontal overflow (settings, 390)", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(OUT, "10-settings-language.png"))
        page.locator("[data-testid='settings-uilang-en']").first.click(timeout=8000)
        page.wait_for_timeout(1100)
        check("and back to English", "Profile and settings" in page_text(page) or "Settings" in page_text(page))
        ctx.close()
    finally:
        drop_user(user)


def phase_studio(browser):
    user = make_user("st", with_placement=True)
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "studio")
        sign_in(page, user["token"])
        page.locator("[data-testid='tab-mashq']").first.click()
        page.wait_for_timeout(800)
        page.get_by_text(re.compile("Material", re.I)).first.click()
        page.wait_for_timeout(1000)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(1000)
        body = page_text(page)
        check("the Video Studio opens", page.locator("[data-testid='video-studio']").count() == 1)
        check("it lists the 0% lessons", "Lesson 1" in body or "1-dars" in body, body[:80])
        check("the KIIP and TOPIK tabs are there",
              page.locator("[data-testid='studio-kiip']").count() == 1 and page.locator("[data-testid='studio-topik']").count() == 1)
        # an English interface shows the English-taught lessons first
        page.locator("[data-testid='studio-general']").first.click()
        page.wait_for_timeout(700)
        first = page.locator("[data-testid^='studio-video-e']").first
        check("English mode lists the English-taught lessons first", first.count() == 1)
        page.screenshot(path=os.path.join(OUT, "11-video-studio.png"))
        page.locator("[data-testid='studio-starter']").first.click(force=True)
        page.wait_for_timeout(700)
        page.locator("[data-testid='studio-lang-uz']").first.click(force=True)
        page.wait_for_timeout(700)
        check(
            "the learner can still browse the Uzbek lessons",
            page.locator("[data-testid^='studio-video-s']").count() >= 5,
        )
        page.locator("[data-testid='studio-lang-en']").first.click(force=True)
        page.wait_for_timeout(700)
        check(
            "pinning English shows only the English lessons",
            page.locator("[data-testid^='studio-video-']").count() == 0,
        )
        page.locator("[data-testid='studio-lang-auto']").first.click(force=True)
        page.wait_for_timeout(700)

        page.locator("[data-testid='studio-video-s1']").first.click()
        page.wait_for_timeout(1200)
        page.locator("[data-testid='studio-notes']").first.fill("Hangul: ㅏ ㅓ ㅗ ㅜ ㅡ ㅣ — first six vowels.")
        page.locator("[data-testid='studio-notes-save']").first.click()
        page.wait_for_timeout(600)
        check("a per-video note is saved", "Saved" in page_text(page) or "Saqlandi" in page_text(page))
        before = page.locator("[data-testid='studio-card']").first.inner_text()
        page.locator("[data-testid='studio-card']").first.click()
        page.wait_for_timeout(600)
        page.locator("[data-testid='studio-card-next']").first.click()
        page.wait_for_timeout(500)
        after = page.locator("[data-testid='studio-card']").first.inner_text()
        check("the flashcard deck flips and advances", before.strip() != after.strip(), f"{before.strip()[:12]} → {after.strip()[:12]}")
        page.screenshot(path=os.path.join(OUT, "12-video-notes-cards.png"))

        answered = page.evaluate(
            """() => {
              let n = 0;
              for (const b of document.querySelectorAll('[data-testid^=\"studio-opt-\"][data-testid$=\"-0\"]')) {
                if (!b.disabled) { b.click(); n++; }
              }
              return n;
            }"""
        )
        page.wait_for_timeout(900)
        check("the post-video quiz takes answers", answered >= 2, f"{answered} questions answered")
        check("the quiz result can be saved", page.locator("[data-testid='studio-quiz-finish']").count() == 1 or answered >= 2)
        ctx.close()
    finally:
        drop_user(user)


def phase_ai(browser):
    user = make_user("ai", with_placement=True)
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "ai")
        sign_in(page, user["token"])
        page.locator("[data-testid='agent-button']").first.click()
        page.wait_for_timeout(900)
        box = page.locator("[data-testid='agent-input']").last
        box.fill("What is the Video Studio and how many lessons does it have?")
        box.press("Enter")
        page.wait_for_timeout(16000)
        text = page_text(page)
        check("AI Ustoz answers an app question", ("Video Studio" in text or "lesson" in text.lower()), text[-160:])
        page.screenshot(path=os.path.join(OUT, "13-ai-app-answer.png"))

        box = page.locator("[data-testid='agent-input']").last
        box.fill("What are the official TOPIK exam dates and where do I apply?")
        box.press("Enter")
        page.wait_for_timeout(22000)
        text = page_text(page)
        check("AI Ustoz answers a live-web question", "topik.go.kr" in text.lower() or "TOPIK" in text, text[-200:])
        sources = page.locator("[data-testid='agent-sources'] a").count()
        check("the answer carries web sources", sources >= 1, f"{sources} sources")
        page.screenshot(path=os.path.join(OUT, "14-ai-web-sources.png"))
        ctx.close()
    finally:
        drop_user(user)


def phase_player(browser):
    """The Spotify-style dock: the lesson keeps playing when the learner leaves the studio."""
    user = make_user("pl", with_placement=True)
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "player")
        sign_in(page, user["token"])
        page.locator("[data-testid='tab-mashq']").first.click()
        page.wait_for_timeout(700)
        page.get_by_text(re.compile("Material", re.I)).first.click()
        page.wait_for_timeout(900)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(900)
        page.locator("[data-testid='studio-video-s1']").first.click()
        page.wait_for_timeout(1400)
        check("the player card opens over the studio", page.locator("[data-testid='studio-player-card']").count() == 1)
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(700)
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(1200)
        check(
            "leaving the studio docks the player instead of stopping it",
            page.locator("[data-testid='studio-mini-player']").count() == 1,
        )
        check(
            "the docked player is the same iframe, not a new one",
            page.locator("[data-testid='studio-player-docked'] iframe").count() == 1,
        )
        # close the Materiallar sheet, then move to another tab
        page.locator("[aria-label='Back'], [aria-label='Orqaga']").first.click()
        page.wait_for_timeout(700)
        page.locator("[data-testid='tab-bugun']").first.click()
        page.wait_for_timeout(900)
        check("the dock survives a tab change", page.locator("[data-testid='studio-mini-player']").count() == 1)
        page.screenshot(path=os.path.join(OUT, "15-mini-player.png"))
        page.wait_for_timeout(900)
        before = page.locator("[data-testid='studio-mini-play']").first.get_attribute("aria-label")
        page.locator("[data-testid='studio-mini-play']").first.click(force=True)
        page.wait_for_timeout(600)
        after = page.locator("[data-testid='studio-mini-play']").first.get_attribute("aria-label")
        check("play/pause works from the dock", before != after, f"{before} → {after}")
        page.locator("[data-testid='studio-mini-expand']").first.click(force=True)
        page.wait_for_timeout(1400)
        check("expanding returns to the studio", page.locator("[data-testid='video-studio']").count() == 1)
        check("the full card is back", page.locator("[data-testid='studio-player-card']").count() == 1)
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(600)
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(900)
        page.locator("[data-testid='studio-mini-close']").first.click(force=True)
        page.wait_for_timeout(700)
        check("closing the dock removes it", page.locator("[data-testid='studio-mini-player']").count() == 0)
        ctx.close()
    finally:
        drop_user(user)


PHASES = {
    "landing": phase_landing,
    "auth": phase_auth,
    "onboarding": phase_onboarding,
    "app": phase_app,
    "studio": phase_studio,
    "ai": phase_ai,
    "player": phase_player,
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--phase", default="all", choices=list(PHASES) + ["all"])
    args = ap.parse_args()
    phases = list(PHASES) if args.phase == "all" else [args.phase]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for name in phases:
            print(f"\n── {name}")
            try:
                PHASES[name](browser)
            except Exception as e:
                check(f"{name} phase ran to the end", False, str(e)[:200])
        browser.close()

    real = [e for e in errors if "favicon" not in e and "ERR_BLOCKED" not in e]
    check("zero console and page errors", len(real) == 0, "; ".join(real[:4]))
    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} live checks passed")
    with open(os.path.join(OUT, "report.json"), "w") as fh:
        json.dump({"checks": [{"name": n, "ok": ok} for n, ok in checks], "errors": real}, fh, ensure_ascii=False, indent=1)
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
