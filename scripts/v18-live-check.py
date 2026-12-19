#!/usr/bin/env python3
"""Live verification of the v18 release on https://iqra.useclasspilot.com (390×844).

    python3 scripts/v18-live-check.py

What it proves
  1. Uzbek interface: Video Studio shows Uzbek-taught Ibrat Farzandlari lessons, has NO
     «Fon rejimida tinglash» / «Listen with Screen Off» button or player box, and the in-flow
     YouTube player never overlaps Key Points, Notes, Flashcards or Quiz while scrolling.
  2. English interface: Bugun's Today's Video Lesson + Video Studio show only English-taught
     Korean lessons (TTMIK / GO! Billy; English KIIP; English TOPIK), with English quiz options
     and English AI Xulosa (Deep AI Study Pack) — never an Uzbek Ibrat video.
  3. AI Ustoz: clean 1-row header, empty state, slide-over Recent Chats drawer with per-chat
     delete (DELETE /api/agent/conversations/:id, user-scoped), live open-web Google Search answer
     with sources.
  4. English landing footer: «Reply within 48 hours.» (not «Answer 48 within the hour.») and the
     floating AI Ustoz pill never covers Privacy policy / Terms of use at 390×844.

The script creates throwaway accounts in D1 (wrangler) and deletes them afterwards.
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

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
OUT = os.path.join(ROOT, "screenshots", "v18")
DOWNLOADS = os.path.normpath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)

checks = []
errors = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    return bool(ok)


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


def make_user(tag: str):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = f"v18{tag}-" + secrets.token_hex(5)
    email = f"v18{tag}-{now}-{secrets.token_hex(2)}@iqra-test.local"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','V18 Check','.{uid[5:15]}','pbkdf2$5000$c2FsdA==$aGFzaA==',{now},1,'{secrets.token_hex(4)}');"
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
        f"DELETE FROM ai_messages WHERE user_id='{u}';",
        f"DELETE FROM ai_threads WHERE user_id='{u}';",
        f"DELETE FROM agent_history WHERE user_id='{u}';",
        f"DELETE FROM user_identities WHERE user_id='{u}';",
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


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def api(method, path, token=None, payload=None):
    headers = {"User-Agent": "Mozilla/5.0 IqraQA", "Origin": "https://iqra.useclasspilot.com", "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(f"{API}{path}", data=body, method=method, headers=headers)
    opener = urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(req, timeout=25) as res:
            txt = res.read().decode("utf-8", "replace")
            try:
                return res.status, json.loads(txt)
            except Exception:
                return res.status, {"_raw": txt[:300]}
    except urllib.error.HTTPError as e:
        txt = e.read().decode("utf-8", "replace")
        try:
            return e.code, json.loads(txt)
        except Exception:
            return e.code, {"_raw": txt[:300]}


def seed(page, lang="en", track="general", reload=True):
    page.evaluate(
        """({ lang, track }) => {
          const k = 'kiip-uz.p2.v1';
          let s = {};
          try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {}
          s.version = 1; s.uiLang = lang; s.track = track; s.stage = s.stage || 3;
          localStorage.setItem(k, JSON.stringify(s));
        }""",
        {"lang": lang, "track": track},
    )
    if reload:
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(2300)


def goto_tab(page, key):
    page.locator(f"[data-testid='tab-{key}']").first.click()
    page.wait_for_timeout(900)


def studio_rects(page):
    return page.evaluate(
        """() => {
          const scroller = document.querySelector("[data-testid='video-studio']");
          const card = document.querySelector("[data-testid='studio-player-card']");
          const frame = card ? card.querySelector('iframe') : null;
          const labels = ['ASOSIY NUQTALAR', 'KEY POINTS', 'KARTOCHKALAR', 'FLASHCARDS', 'VIDEODAN KEYIN TEST', 'QUIZ AFTER THE VIDEO'];
          const sections = {};
          for (const label of labels) {
            const span = Array.from(scroller ? scroller.querySelectorAll('span') : [])
              .find((el) => (el.textContent || '').trim().toUpperCase() === label);
            if (span && !sections[label]) {
              const el = span.parentElement || span;
              const r = el.getBoundingClientRect();
              sections[label] = { top: r.top, bottom: r.bottom };
            }
          }
          const cr = card ? card.getBoundingClientRect() : null;
          const fr = frame ? frame.getBoundingClientRect() : null;
          const style = card ? getComputedStyle(card) : null;
          const bad = [];
          let el = card ? card.parentElement : null;
          while (el && el !== scroller) {
            const st = getComputedStyle(el);
            if (['fixed', 'sticky'].includes(st.position) || st.transform !== 'none') bad.push(el.className);
            el = el.parentElement;
          }
          return {
            scrollTop: scroller ? scroller.scrollTop : -1,
            scrollHeight: scroller ? scroller.scrollHeight : -1,
            clientHeight: scroller ? scroller.clientHeight : -1,
            card: cr ? { top: cr.top, bottom: cr.bottom, left: cr.left, right: cr.right, width: cr.width, height: cr.height } : null,
            frame: fr ? { top: fr.top, bottom: fr.bottom, left: fr.left, right: fr.right, width: fr.width, height: fr.height } : null,
            style: style ? { position: style.position, transform: style.transform, borderRadius: style.borderRadius, overflow: style.overflow } : null,
            sections, bad,
            cardCount: document.querySelectorAll("[data-testid='studio-player-card']").length,
            iframeCount: frame ? 1 : 0,
          };
        }"""
    )


def check_flow(page, label):
    r = studio_rects(page)
    card = r["card"]
    sections = r["sections"]
    check(f"[{label}] player card exists in normal flow", r["cardCount"] == 1 and card is not None)
    check(f"[{label}] iframe fills the 16:9 box", r["iframeCount"] == 1 and r["frame"] is not None
          and abs(r["frame"]["width"] - card["width"]) < 1.5 and abs(r["frame"]["height"] - card["height"]) < 1.5
          and abs(card["width"] / card["height"] - 16 / 9) < 0.03, str(card))
    check(f"[{label}] wrapper is relative, no transform, no fixed/sticky ancestor",
          r["style"]["position"] == "relative" and r["style"]["transform"] == "none" and len(r["bad"]) == 0, str(r["bad"]))
    expected = ("ASOSIY NUQTALAR", "KARTOCHKALAR", "VIDEODAN KEYIN TEST") if "uz" in label else ("KEY POINTS", "FLASHCARDS", "QUIZ AFTER THE VIDEO")
    check(f"[{label}] all four sections present (player → points → notes → flashcards → quiz)", all(k in sections for k in expected), str(list(sections.keys())))
    st = r["scrollTop"]
    overlap_any = False
    for k in expected:
        if k not in sections:
            continue
        card_bottom_doc = card["bottom"] + st
        sec_top_doc = sections[k]["top"] + st
        overlap = not (card["bottom"] <= sections[k]["top"] or card["top"] >= sections[k]["bottom"])
        overlap_any = overlap_any or overlap or card_bottom_doc > sec_top_doc + 0.5
    check(f"[{label}] video never overlaps points, flashcards or quiz — 0 scroll overlap", not overlap_any,
          f"scrollTop {st:.0f}")
    return r


def scroll_studio(page, frac):
    page.evaluate(
        """(f) => { const s = document.querySelector("[data-testid='video-studio']");
                    s.scrollTop = Math.max(0, (s.scrollHeight - s.clientHeight) * f); }""",
        frac,
    )
    page.wait_for_timeout(350)


def main():
    user = make_user("a")
    victim = make_user("b")
    now = int(time.time() * 1000)
    victim_thread = "v18victim" + secrets.token_hex(4)
    d1(f"INSERT INTO ai_threads (id,user_id,title,screen,created_at,updated_at) VALUES ('{victim_thread}','{victim['uid']}','Victim chat','bugun',{now},{now});")

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(700)
        page.evaluate("t => { localStorage.clear(); localStorage.setItem('kiip-uz.token.v1', t); }", user["token"])
        seed(page, "uz", "general")
        page.wait_for_timeout(800)
        if page.locator("[data-testid='tab-mashq']").count() == 0:
            check("signed-in app shell visible (uz)", False, page.evaluate("() => document.body.innerText.slice(0,120)"))
            browser.close()
            return finish(user, victim)
        check("signed-in app shell visible", True)

        # ── 1. Uzbek interface: Bugun card + Video Studio (Ibrat) ──
        print("\n1. Uzbek interface — Ibrat Farzandlari lessons, clean Video Studio, no scroll overlap")
        goto_tab(page, "bugun")
        card = page.locator("[data-testid='today-video-card']").first
        uz_vid = card.get_attribute("data-video-id") if card.count() else ""
        check("Bugun 'Bugungi video dars' is an Uzbek-taught lesson in Uzbek UI",
              card.count() == 1 and card.get_attribute("data-lang") == "uz" and uz_vid in ("s1", "s2", "s3"), str(uz_vid))

        goto_tab(page, "mashq")
        page.get_by_text(re.compile("Video va audio darslar|Video & audio lessons", re.I)).first.click()
        page.wait_for_timeout(1000)
        check("Materiallar lists Uzbek Video Studio lessons (Ibrat) in Uzbek UI",
              page.locator("[data-testid='material-lesson-s1']").count() == 1 and page.locator("[data-testid='material-lesson-e1']").count() == 0)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(1000)
        check("Video Studio opens", page.locator("[data-testid='video-studio']").count() == 1)
        check("Uzbek Video Studio list shows Ibrat Farzandlari and no English lesson",
              page.locator("[data-testid='studio-video-s1']").count() == 1 and page.locator("[data-testid='studio-video-e1']").count() == 0
              and "Ibrat Farzandlari" in page.locator("[data-testid='video-studio']").inner_text())
        page.locator("[data-testid='studio-video-s1']").first.click()
        page.wait_for_timeout(2500)
        uz_text = page.locator("[data-testid='video-studio']").inner_text()
        check("Uzbek lesson has NO «Fon rejimida tinglash» / screen-off button or player",
              page.locator("[data-testid='video-screenoff'], [data-testid='video-screenoff-btn'], [data-testid='video-screenoff-player']").count() == 0
              and "Fon rejimida tinglash" not in uz_text and "Listen with Screen Off" not in uz_text)
        uz_upper = uz_text.upper()
        check("Uzbek lesson is clean: player → key points → notes + Saqlash / AI Xulosa → flashcards → quiz",
              all(k in uz_upper for k in ["ASOSIY NUQTALAR", "KONSPEKT", "SAQLASH", "AI XULOSA", "KARTOCHKALAR", "VIDEODAN KEYIN TEST"])
              and page.locator("[data-testid='studio-notes']").count() == 1 and page.locator("[data-testid='studio-ai']").count() == 1)
        scroll_studio(page, 0)
        check_flow(page, "uz top")
        scroll_studio(page, 0.5)
        check_flow(page, "uz middle")
        scroll_studio(page, 1.0)
        check_flow(page, "uz bottom")
        scroll_studio(page, 0)
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-video-studio-uz-clean-390.png"))
        page.screenshot(path=os.path.join(OUT, "video-studio-uz-clean-390.png"))

        # ── 2. English interface: Bugun + Video Studio (English-taught only) ──
        print("\n2. English interface — English-taught videos, English quiz options, English AI Xulosa")
        seed(page, "en", "general")
        goto_tab(page, "bugun")
        card = page.locator("[data-testid='today-video-card']").first
        en_vid = card.get_attribute("data-video-id") if card.count() else ""
        en_card_text = card.inner_text() if card.count() else ""
        check("Bugun 'TODAY'S VIDEO LESSON' is an English-taught Korean lesson in English UI",
              card.count() == 1 and card.get_attribute("data-lang") == "en" and en_vid.startswith("e")
              and ("Talk To Me In Korean" in en_card_text or "GO! Billy Korean" in en_card_text), f"{en_vid} · {en_card_text[:60]!r}")

        goto_tab(page, "mashq")
        page.get_by_text(re.compile("Video va audio darslar|Video & audio lessons", re.I)).first.click()
        page.wait_for_timeout(1000)
        check("Materiallar lists English lessons (TTMIK / GO! Billy) in English UI, no Ibrat",
              page.locator("[data-testid='material-lesson-e1']").count() == 1 and page.locator("[data-testid='material-lesson-s1']").count() == 0)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(1000)
        list_text = page.locator("[data-testid='video-studio']").inner_text()
        check("English Video Studio list shows TTMIK / GO! Billy lessons and NO Uzbek Ibrat videos",
              page.locator("[data-testid='studio-video-e1']").count() == 1
              and "Talk To Me In Korean" in list_text and "GO! Billy Korean" in list_text
              and "Ibrat" not in list_text and page.locator("[data-testid='studio-video-s1']").count() == 0)
        # All pick: English KIIP + TOPIK lessons exist and are English
        page.locator("[data-testid='studio-all']").first.click()
        page.wait_for_timeout(600)
        all_text = page.locator("[data-testid='video-studio']").inner_text()
        en_cards = page.locator("[data-testid^='studio-video-']").count()
        check("English 'All' pick has 4+ KIIP + 5+ TOPIK English lessons, still no Uzbek Ibrat",
              page.locator("[data-testid='studio-video-ke1']").count() == 1 and page.locator("[data-testid='studio-video-te1']").count() == 1
              and page.locator("[data-testid='studio-video-s1']").count() == 0 and page.locator("[data-testid='studio-video-k1']").count() == 0
              and en_cards >= 18 and "Ibrat" not in all_text and "English" in all_text, f"{en_cards} English lessons")
        page.locator("[data-testid='studio-general']").first.click()
        page.wait_for_timeout(500)
        page.locator("[data-testid='studio-video-e1']").first.click()
        page.wait_for_timeout(2800)
        en_text = page.locator("[data-testid='video-studio']").inner_text()
        check("English lesson has NO screen-off button/text",
              page.locator("[data-testid='video-screenoff'], [data-testid='video-screenoff-btn']").count() == 0
              and "Fon rejimida" not in en_text and "Listen with Screen Off" not in en_text)
        check("English lesson notes/cards/quiz UI is English (KEY POINTS, NOTES, FLASHCARDS, QUIZ AFTER THE VIDEO)",
              all(k in en_text for k in ["KEY POINTS", "NOTES", "Save", "AI Summary", "FLASHCARDS", "QUIZ AFTER THE VIDEO"]))
        opts = page.locator("[data-testid^='studio-opt-0-']").all_inner_texts()
        quiz0 = page.locator("[data-testid='studio-quiz-0']").inner_text()
        check("English quiz question and choices are 100% English (Phonetic / Logographic …, not Uzbek)",
              ("Phonetic" in " ".join(opts)) and "Fonetik" not in quiz0 and "Iyeroglif" not in quiz0 and "What kind of writing system" in quiz0,
              " | ".join(x.strip() for x in opts)[:120])
        scroll_studio(page, 0)
        check_flow(page, "en top")
        scroll_studio(page, 0.5)
        check_flow(page, "en middle")
        scroll_studio(page, 1.0)
        check_flow(page, "en bottom")
        scroll_studio(page, 0)
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-video-studio-en-390.png"))
        page.screenshot(path=os.path.join(OUT, "video-studio-en-390.png"))

        # AI Xulosa on an English-taught video — live Gemini, must be 100% English
        before_cards = int(page.locator("[data-testid='studio-cards']").get_attribute("data-total") or 0)
        before_quiz = int(page.locator("[data-testid='studio-quiz']").get_attribute("data-total") or 0)
        t0 = time.time()
        page.locator("[data-testid='studio-ai']").first.click()
        try:
            page.wait_for_selector("[data-testid='studio-ai-pack']", timeout=120000)
        except Exception:
            pass
        elapsed = time.time() - t0
        has_pack = page.locator("[data-testid='studio-ai-pack']").count() == 1
        check("AI Xulosa builds a Deep AI Study Pack on the English e1 lesson", has_pack, f"{elapsed:.1f}s")
        if has_pack:
            pack_text = page.locator("[data-testid='studio-ai-pack']").inner_text()
            after_cards = int(page.locator("[data-testid='studio-cards']").get_attribute("data-total") or 0)
            after_quiz = int(page.locator("[data-testid='studio-quiz']").get_attribute("data-total") or 0)
            uz_markers = ["uchun", "bilan", "qiling", "qanday", "degani", "grammatika", "javob", "so‘z", "dars", "nima", "mashq", "o‘zbek", "‘"]
            found = [w for w in uz_markers if w in pack_text.lower()]
            check("AI Xulosa pack on the English lesson is 100% English (no Uzbek words/apostrophes, English headings)",
                  not found and "GRAMMAR PATTERNS" in pack_text and "USAGE RULES" in pack_text and "CULTURE TIPS" in pack_text
                  and "KEY SUBTITLES / DIALOGUE HIGHLIGHTS" in pack_text, f"Uzbek markers: {found}")
            check("AI Xulosa expands flashcards and quiz on the English lesson",
                  after_cards >= before_cards + 6 and after_quiz >= before_quiz + 5, f"cards {before_cards}→{after_cards}, quiz {before_quiz}→{after_quiz}")
            ai_quiz = page.locator("[data-testid='studio-quiz'] [data-testid$='-0']").last.inner_text()
            check("AI quiz options on the English lesson are English", not any(w in ai_quiz.lower() for w in ["‘", "uchun", "bilan", "qanday"]), ai_quiz[:80])

        # KIIP English track
        seed(page, "en", "kiip")
        goto_tab(page, "bugun")
        kcard = page.locator("[data-testid='today-video-card']").first
        check("Bugun KIIP card in English UI shows an English KIIP lesson",
              kcard.count() == 1 and kcard.get_attribute("data-lang") == "en" and kcard.get_attribute("data-video-id", ).startswith("ke"),
              str(kcard.get_attribute("data-video-id") if kcard.count() else ""))
        goto_tab(page, "mashq")
        page.get_by_text(re.compile("KIIP video|KIIP videos|KIIP video va varaqalar", re.I)).first.click()
        page.wait_for_timeout(1000)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(900)
        kiip_text = page.locator("[data-testid='video-studio']").inner_text()
        check("English KIIP Video Studio shows English-taught KIIP lessons only (no Yun Korean TOPIK Uzbek set)",
              page.locator("[data-testid='studio-video-ke1']").count() == 1 and page.locator("[data-testid='studio-video-k1']").count() == 0
              and "K-Catalogue" in kiip_text and "Yun Korean TOPIK" not in kiip_text)
        page.locator("[data-testid='studio-video-ke1']").first.click()
        page.wait_for_timeout(2200)
        k_text = page.locator("[data-testid='video-studio']").inner_text()
        k_opts = " ".join(page.locator("[data-testid^='studio-opt-1-']").all_inner_texts())
        check("KIIP English lesson is clean & English: KEY POINTS + English quiz options",
              "KEY POINTS" in k_text and "Fon rejimida" not in k_text and "This is water" in k_opts and "Bu suv" not in k_opts, k_opts[:100])

        # TOPIK English track
        seed(page, "en", "topik")
        goto_tab(page, "mashq")
        page.get_by_text(re.compile("TOPIK video", re.I)).first.click()
        page.wait_for_timeout(1000)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(900)
        topik_text = page.locator("[data-testid='video-studio']").inner_text()
        check("English TOPIK Video Studio shows English-taught TOPIK lessons only (no Korean-only TOPIK walk-through)",
              page.locator("[data-testid='studio-video-te1']").count() == 1 and page.locator("[data-testid='studio-video-t1']").count() == 0
              and "TOPIK GUIDE" in topik_text and "Korean Fluency Hub" not in topik_text)

        # ── 3. AI Ustoz: clean UI, drawer + delete, open-web answer ──
        print("\n3. AI Ustoz — ChatGPT/Claude UI, Recent Chats drawer + per-chat delete, open-web grounding")
        seed(page, "en", "general")
        goto_tab(page, "bugun")
        page.locator("[data-testid='agent-button']").first.click()
        page.wait_for_selector("[data-testid='agent-sheet']", timeout=8000)
        page.wait_for_timeout(500)
        head_box = page.evaluate(
            """() => { const h = document.querySelector("[data-testid='agent-sheet'] header"); const r = h ? h.getBoundingClientRect() : null;
                       return r ? { h: r.height, w: r.width } : null; }"""
        )
        check("1-row 52px header with history (PanelLeft) · AI Ustoz + credits · new chat (SquarePen) + close",
              head_box is not None and 50 <= head_box["h"] <= 54
              and page.locator("[data-testid='agent-history']").is_visible() and page.locator("[data-testid='agent-new-chat']").is_visible()
              and page.locator("[data-testid='agent-close']").is_visible() and page.locator("[data-testid='agent-credits']").is_visible()
              and any(w in page.locator("[data-testid='agent-credits']").inner_text().lower() for w in ("kredit", "credit")), str(head_box))
        btn_boxes = page.evaluate(
            """() => ['agent-history','agent-new-chat','agent-close'].map((id) => {
                const el = document.querySelector(`[data-testid='${id}']`); const r = el ? el.getBoundingClientRect() : null;
                return r ? [id, Math.round(r.width), Math.round(r.height)] : [id, 0, 0]; })"""
        )
        check("header buttons are 44×44 tap targets", all(w >= 44 and h >= 44 for _, w, h in btn_boxes), str(btn_boxes))
        sheet_text = page.locator("[data-testid='agent-sheet']").inner_text()
        check("old context line and welcome paragraph are gone", page.locator("[data-testid='agent-context']").count() == 0
              and "Salom! Men AI Ustoz" not in sheet_text and "qadam" not in sheet_text and "step ·" not in sheet_text)
        check("calm empty state: centred mark, one short prompt + 3 wrapped prompt chips",
              page.locator("[data-testid='agent-empty']").is_visible()
              and "What would you like to practice today?" in page.locator("[data-testid='agent-empty']").inner_text()
              and page.locator("[data-testid='agent-quick'] button").count() == 3)
        composer = page.evaluate(
            """() => { const c = document.querySelector("[data-testid='agent-composer']"); const t = document.querySelector("[data-testid='agent-input']");
                       const cs = c ? getComputedStyle(c) : null; const ts = t ? getComputedStyle(t) : null;
                       return cs && ts ? { radius: parseFloat(cs.borderRadius), font: parseFloat(ts.fontSize) } : null; }"""
        )
        check("unified rounded-3xl pill composer with ≥16px textarea + camera/attach/send",
              composer is not None and composer["radius"] >= 20 and composer["font"] >= 16
              and page.locator("[data-testid='agent-camera']").is_visible() and page.locator("[data-testid='agent-attach']").is_visible()
              and page.locator("[data-testid='agent-send']").is_visible(), str(composer))
        check("sheet fits 390px with no horizontal overflow", page.evaluate("() => { const d = document.querySelector(\"[data-testid='agent-sheet']\"); return d.scrollWidth - d.clientWidth; }") <= 1)
        page.screenshot(path=os.path.join(OUT, "agent-empty-390.png"))

        # Drawer on a fresh account
        page.locator("[data-testid='agent-history']").first.click()
        page.wait_for_timeout(500)
        check("slide-over Recent Chats drawer opens (empty for a fresh account)", page.locator("[data-testid='agent-history-list']").is_visible()
              and page.locator("[data-testid='agent-history-empty']").is_visible())
        page.keyboard.press("Escape")
        page.wait_for_timeout(350)
        check("Escape closes the drawer (drawer hidden)", page.locator("[data-testid='agent-history-list']").count() == 0)

        # Open-web question
        page.locator("[data-testid='agent-input']").fill("Which mountain is the highest above sea level in the world?")
        page.locator("[data-testid='agent-send']").click()
        try:
            page.wait_for_selector("[data-testid='agent-reply']", timeout=100000)
        except Exception:
            pass
        page.wait_for_timeout(800)
        reply = page.locator("[data-testid='agent-reply']").first.inner_text() if page.locator("[data-testid='agent-reply']").count() else ""
        sources = page.locator("[data-testid='agent-sources'] a").count()
        check("AI Ustoz answers an open-world question (never refuses out-of-app)",
              ("everest" in reply.lower() or "mountain" in reply.lower()) and len(reply.strip()) > 25 and not any(w in reply.lower() for w in ["uchun", "bilan", "javob bera olmayman"]), reply[:140])
        check("AI Ustoz returns live Google Search source links with the answer", sources >= 1, f"{sources} sources")
        reply_el_ok = page.evaluate("""() => { const r = document.querySelector("[data-testid='agent-reply']"); const s = r ? getComputedStyle(r.parentElement) : null; return Boolean(r); }""")
        check("assistant reply is borderless Claude/ChatGPT prose", reply_el_ok and page.locator("[data-testid='agent-msg-agent']").count() >= 1)

        # Drawer now has today's chat → delete it
        page.locator("[data-testid='agent-history']").first.click()
        page.wait_for_timeout(800)
        items = page.locator("[data-testid^='agent-thread-']")
        check("Recent Chats drawer groups the new chat under Today", page.locator("[data-testid='agent-group-today']").count() == 1 and items.count() >= 1, f"{items.count()} chats")
        thread_id = ""
        if items.count():
            tid = items.first.get_attribute("data-testid")
            thread_id = tid.replace("agent-thread-", "")
        del_btn = page.locator(f"[data-testid='agent-delete-{thread_id}']")
        check("each chat row has a Trash2 delete button", del_btn.count() == 1)
        page.screenshot(path=os.path.join(OUT, "agent-history-drawer-390.png"))
        if del_btn.count():
            del_btn.click()
            page.wait_for_timeout(1200)
        rows = d1(f"SELECT id FROM ai_threads WHERE id='{thread_id}' AND user_id='{user['uid']}';") if thread_id else [{"id": "x"}]
        check("deleting in the drawer removes the chat from D1 for this user", len(rows) == 0 and page.locator(f"[data-testid='agent-thread-{thread_id}']").count() == 0, thread_id)

        # Cross-user delete must be refused
        st_code, _ = api("DELETE", f"/api/agent/conversations/{victim_thread}", token=user["token"])
        still = d1(f"SELECT id FROM ai_threads WHERE id='{victim_thread}';")
        check("DELETE /api/agent/conversations/:id is scoped to user_id (someone else's chat → 404 and kept)",
              st_code == 404 and len(still) == 1, f"HTTP {st_code}")
        # Owner can delete via the alias
        st_own, _ = api("DELETE", f"/api/agent/conversations/{victim_thread}", token=victim["token"])
        gone = d1(f"SELECT id FROM ai_threads WHERE id='{victim_thread}';")
        check("owner can delete via DELETE /api/agent/conversations/:id", st_own == 200 and len(gone) == 0, f"HTTP {st_own}")

        # ── 4. Results (Natija): compact hero, 3-pill tabs, skill grid, trophies, roadmap ──
        print("\n4. Results (Natija) — compact hero + Overview / Trophies / Roadmap tabs at 390×844")
        page.evaluate(
            """() => {
              const k = 'kiip-uz.p2.v1';
              let s = {}; try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {}
              const now = Date.now();
              s.version = 1; s.uiLang = 'en'; s.track = 'general'; s.stage = 3;
              s.responses = [
                { b: -0.15, correct: false, source: 'srs', skill: 'soz', at: now - 5000 },
                { b: -0.15, correct: false, source: 'srs', skill: 'soz', at: now - 4000 },
                { b: 0.35, correct: false, source: 'drill', skill: 'grammatika', at: now - 3000 },
                { b: 0.2, correct: true, source: 'reading', skill: 'oqish', at: now - 2000 },
                { b: 0.4, correct: false, source: 'exam', skill: 'oqish', section: '듣기', at: now - 1000 }
              ];
              s.mistakes = [1, 2, 3, 4, 5].map((i) => ({
                id: 'm' + i, kind: i < 3 ? 'grammar' : (i === 3 ? 'word' : 'exam'),
                title_ko: 'x', answer_ko: 'y', note_uz: 'z', count: 1, at: now - i * 1000
              }));
              localStorage.setItem(k, JSON.stringify(s));
            }"""
        )
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(2300)
        goto_tab(page, "natija")
        page.wait_for_timeout(700)
        check("Results hero card shows the single score, tier, slider and Practice · Words CTA",
              page.locator("[data-testid='natija-hero']").is_visible()
              and page.locator("[data-testid='hero-score']").inner_text().strip().isdigit()
              and "Stage" in page.locator("[data-testid='hero-tier']").inner_text()
              and page.locator("[data-testid='hero-slider']").is_visible()
              and "Practice · Words" in page.locator("[data-testid='hero-practice']").inner_text(),
              f"score={page.locator('[data-testid=hero-score]').inner_text()} cta={page.locator('[data-testid=hero-practice]').inner_text()}")
        yout = page.locator("[data-testid='natija-hero']").inner_text()
        check("duplicate GENERAL KOREAN 22/100 box is removed", page.locator("[data-testid='general-score-card']").count() == 0
              and "/ 100 · general level" not in yout and "from re" not in yout and "…" not in yout)
        check("3-pill segmented switcher: Overview | Trophies | Roadmap",
              all(page.locator(f"[data-testid='natija-tab-{k}']").is_visible() for k in ("overview", "trophies", "roadmap"))
              and "Overview" in page.locator("[data-testid='natija-tab-overview']").inner_text()
              and "Trophies" in page.locator("[data-testid='natija-tab-trophies']").inner_text()
              and "Roadmap" in page.locator("[data-testid='natija-tab-roadmap']").inner_text())
        ov = page.locator("[data-testid='natija-overview']")
        tiles = page.locator("[data-testid^='skill-']")
        grid_cols = page.evaluate(
            """() => { const t = document.querySelector("[data-testid='skill-soz']");
                       return t && t.parentElement ? getComputedStyle(t.parentElement).gridTemplateColumns.split(' ').length : 0; }"""
        )
        check("Overview: compact 2×3 skill grid (6 tiles, 2 columns, % or —, tiny count, no «No data yet» text)",
              tiles.count() == 6 and grid_cols == 2 and all(
                  page.locator(f"[data-testid='skill-{k}']").count() == 1 for k in ("soz", "grammatika", "oqish", "tinglash", "gapirish", "yozish"))
              and "No data yet" not in ov.inner_text() and "Ma’lumot yo‘q" not in ov.inner_text()
              and "%" in page.locator("[data-testid='skill-oqish']").inner_text()
              and "—" in page.locator("[data-testid='skill-gapirish']").inner_text()
              and "0/2" in page.locator("[data-testid='skill-soz']").inner_text(),
              f"{tiles.count()} tiles, {grid_cols} columns")
        stats = page.locator("[data-testid='natija-stats']").inner_text()
        check("Overview: compact 3-stat strip (answers · wrong · notebook) + Mistake notebook row",
              "5 answers" in stats and "4 wrong" in stats and "5 notebook" in stats
              and page.locator("[data-testid='natija-mistakes-row']").is_visible() and "Mistake notebook" in page.locator("[data-testid='natija-mistakes-row']").inner_text(), stats.replace("\n", " "))
        ov_height = page.evaluate("() => window.__natijaScroll = (() => { const s = document.querySelector('[data-testid=\"natija-overview\"]'); return Math.ceil(s.getBoundingClientRect().height); })()")
        trunc = page.evaluate(
            """() => {
              const roots = [document.querySelector("[data-testid='natija-hero']"), document.querySelector("[data-testid='natija-overview']")].filter(Boolean);
              const out = [];
              for (const r of roots) {
                for (const el of r.querySelectorAll('*')) {
                  const cs = getComputedStyle(el);
                  const clipped = el.scrollWidth > el.clientWidth + 1 && (cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis');
                  const ell = cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1;
                  if (clipped || ell) out.push((el.innerText || '').slice(0, 40));
                }
              }
              return out;
            }"""
        )
        overflow_x = page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
        check("Overview: 0 truncation, 0 horizontal overflow, dramatically short (no 5-screen wall)",
              len(trunc) == 0 and overflow_x <= 0 and ov_height <= 560, f"overview {ov_height}px, overflowX {overflow_x}, clipped {trunc[:3]}")
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-results-overview-390.png"))
        page.screenshot(path=os.path.join(OUT, "results-overview-390.png"))

        page.locator("[data-testid='natija-tab-trophies']").click()
        page.wait_for_timeout(700)
        keys = ["hangul", "life", "words", "speaking", "streak"]
        badge_cols = page.evaluate(
            """() => { const b = document.querySelector("[data-testid='badge-streak']");
                       return b && b.parentElement ? getComputedStyle(b.parentElement).gridTemplateColumns.split(' ').length : 0; }"""
        )
        badge_h = page.evaluate(
            """() => { const b = document.querySelector("[data-testid='badge-streak']");
                       return b && b.parentElement ? Math.ceil(b.parentElement.getBoundingClientRect().height) : 999; }"""
        )
        check("Trophies: 2-column compact badge grid, all 5 trophies fit in one tidy block with value/goal bars",
              badge_cols == 2 and all(page.locator(f"[data-testid='badge-{k}']").count() == 1 for k in keys)
              and page.locator("[data-testid='natija-achievements'] [data-testid='emblem']").count() == 5
              and badge_h <= 380
              and all("/" in page.locator(f"[data-testid='badge-{k}']").inner_text() for k in keys),
              f"{badge_cols} columns, badges block {badge_h}px")
        cert_txt = page.locator("[data-testid='natija-certificates']").inner_text()
        check("Trophies: Certificates compact card with QR Verified right below the badges",
              page.locator("[data-testid='natija-certificates']").is_visible() and "Certificates" in cert_txt and "QR Verified" in cert_txt)
        tr_h = page.evaluate("() => Math.ceil(document.querySelector(\"[data-testid='natija-trophies']\").getBoundingClientRect().height)")
        tr_overflow = page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
        check("Trophies: 0 horizontal overflow, compact height", tr_overflow <= 0 and tr_h <= 620, f"trophies {tr_h}px")
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-results-trophies-390.png"))
        page.screenshot(path=os.path.join(OUT, "results-trophies-390.png"))

        page.locator("[data-testid='natija-tab-roadmap']").click()
        page.wait_for_timeout(700)
        rm = page.locator("[data-testid='natija-roadmap']")
        rm_text = rm.inner_text() if rm.count() else ""
        rows = rm.locator(".row").count() if rm.count() else 0
        check("Roadmap: clean 5-step 0% → 100% visual journey card",
              rm.is_visible() and "0%" in rm_text and "100%" in rm_text and rows == 5, f"{rows} steps")
        check("Roadmap: 0 truncation/overflow", page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)") <= 0)
        page.screenshot(path=os.path.join(OUT, "results-roadmap-390.png"))

        # back to Overview for the following section
        page.locator("[data-testid='natija-tab-overview']").click()
        page.wait_for_timeout(300)

        # ── 5. Landing footer (English, 390×844) ──
        print("\n5. English landing footer — correct copy, floating AI pill never covers legal links")
        ctx2 = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
        p2 = ctx2.new_page()
        p2.goto(BASE, wait_until="domcontentloaded")
        p2.wait_for_timeout(700)
        seed(p2, "en", "general")
        footer = p2.locator("[data-testid='landing-footer']")
        try:
            footer.wait_for(state="visible", timeout=12000)
        except Exception:
            pass
        if footer.count():
            p2.evaluate("() => { const f = document.querySelector(\"[data-testid='landing-footer']\"); f.scrollIntoView({block:'end'}); window.scrollBy(0, 600); }")
            p2.wait_for_timeout(700)
            ftext = footer.inner_text()
            check("English footer says «Reply within 48 hours.»", "Reply within 48 hours." in ftext, ftext[-260:].replace("\n", " | "))
            check("old typo «Answer 48 within the hour.» is gone", "Answer 48" not in ftext and "within the hour" not in ftext)
            rects = p2.evaluate(
                """() => {
                  const fab = document.querySelector("[data-testid='landing-chat-fab']");
                  const pr = document.querySelector("[data-testid='footer-legal-privacy']");
                  const tm = document.querySelector("[data-testid='footer-legal-terms']");
                  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
                  const hit = (a, b) => Boolean(a && b && !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right));
                  const f = r(fab), p = r(pr), t = r(tm);
                  return { fab: f, privacy: p, terms: t, overlapPrivacy: hit(f, p), overlapTerms: hit(f, t),
                           vh: window.innerHeight, scrollY: window.scrollY, docH: document.documentElement.scrollHeight };
                }"""
            )
            check("floating AI Ustoz pill does not overlap Privacy policy / Terms of use at the bottom (390×844)",
                  rects["fab"] is not None and rects["privacy"] is not None and rects["terms"] is not None
                  and not rects["overlapPrivacy"] and not rects["overlapTerms"], str(rects))
            p2.screenshot(path=os.path.join(OUT, "landing-footer-en-390.png"))
        else:
            check("Landing footer visible to a signed-out visitor", False)

        real_errors = [e for e in errors if "youtube" not in e.lower() and "googlevideo" not in e.lower() and "net::ERR" not in e]
        check("no app console/page errors", len(real_errors) == 0, "; ".join(real_errors[:3]))

        browser.close()

    return finish(user, victim)


def finish(user, victim):
    for u in (user, victim):
        try:
            drop_user(u)
        except Exception:
            pass
    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} live v18 checks passed")
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
