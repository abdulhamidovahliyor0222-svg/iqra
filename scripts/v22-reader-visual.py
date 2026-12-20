#!/usr/bin/env python3
"""v22 visual + behaviour QA — Iqra Library editorial covers, curated links & Kindle-style reader.

Offline: serves the built `dist/` on http://127.0.0.1:4173 and answers every `/api/*` call from
`tests/fixtures/v22-reader.json` (captured from the live v22 API on 2026-12-20). No network.

Checks
  · Library 390×844 UZ/EN/Night + 768×1024 + 1440×900: editorial covers (colourways, spine, emblem,
    footer), curated 4-row UZ / 6-row EN official links with Open/Ochish pill, upload tile
  · Reader: Pages mode by default (viewport-fitted columns), page turn via footer arrows, edge tap
    and keyboard, “Sahifa X / Y · ~N daqiqa qoldi” footer, tap-to-gloss, highlight, ToC, AI bar
  · Aa popover: Paper Oq/Sepiya/Tun · Font Serif/Sans · A−/A+ · Line spacing · Sahifa/Varoq
  · Scroll (Varoq) mode still works with the section pager
  · strict UZ/EN separation in visible text; zero horizontal overflow; zero console errors
  · saves screenshots to screenshots/v22/ and downloads/iqra-v22-library-390.png,
    downloads/iqra-v22-reader-pages-390.png, downloads/iqra-v22-reader-aa-390.png

    python3 scripts/v22-reader-visual.py
"""
import json
import os
import re
import subprocess
import time
import urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
PORT = 4173
BASE = f"http://127.0.0.1:{PORT}/"
OUT = os.path.join(ROOT, "screenshots", "v22")
DOWNLOADS = os.path.normpath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)
FIXTURE = json.load(open(os.path.join(ROOT, "tests", "fixtures", "v22-reader.json"), encoding="utf-8"))
KST = ZoneInfo("Asia/Seoul")
checks = []


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def build_state(lang, theme="light"):
    today = datetime.now(KST).date().isoformat()
    return {
        "version": 1, "tier": "standard", "script": "latin", "startedAt": today,
        "days": {}, "srs": {}, "responses": [], "mistakes": [], "traps": {}, "exams": [], "orals": [], "speaks": [],
        "peeks": {}, "writing": {}, "custom": {}, "seenIntro": True, "resume": None, "stories": {},
        "bilingual": True, "stage": 3, "audioRate": 1, "engine": "auto", "lang": "both",
        "uiLang": lang, "track": "kiip", "hangul": {}, "videoNotes": {}, "videoQuiz": {},
        "xp": 120, "xpDays": {}, "day": {"key": today, "cards": 0, "correct": 0, "xp": 0, "quests": []},
        "hints": {"key": today, "daily": 3, "bonus": 0}, "headStart": False, "reminderTime": None,
        "freezes": 1, "freezeDays": [], "freezeSpent": 0, "micro": {}, "audioDone": {}, "audioBookmark": None,
        "lastMystery": None, "typingBest": 0,
        "reader": {"theme": "day", "fontScale": 2, "mode": "pages", "font": "serif", "lineSpacing": "normal", "last": None},
    }


AI_FIXTURES = {
    "uz": {
        "summary": {
            "summary": "Bu qismda qahramonning ertalabki kuni tasvirlangan: u yettida uyg‘onadi, yuzini yuvib nonushta qiladi va kiyinadi.",
            "key_points": ["Qahramon yetti daqiqada uyg‘onadi.", "U yuzini yuvib nonushta qiladi.", "Kiyinib uydan chiqadi."],
            "vocab": [
                {"ko": "아침", "gloss": "ertalab", "example_ko": "아침 일곱 시에 일어나요."},
                {"ko": "일어나요", "gloss": "uyg‘onaman", "example_ko": "아침 일곱 시에 일어나요."},
                {"ko": "세수", "gloss": "yuzni yuvish", "example_ko": "세수를 하고 밥을 먹어요."},
                {"ko": "밥", "gloss": "ovqat, guruch", "example_ko": "밥을 먹어요."},
                {"ko": "옷", "gloss": "kiyim", "example_ko": "옷을 입어요."},
            ],
        },
        "flashcards": {
            "cards": [
                {"ko": "아침", "gloss": "ertalab", "example_ko": "아침 일곱 시에 일어나요.", "example_gloss": "Ertalab yettida uyg‘onaman."},
                {"ko": "일어나요", "gloss": "uyg‘onaman", "example_ko": "아침 일곱 시에 일어나요.", "example_gloss": "Ertalab yettida uyg‘onaman."},
                {"ko": "세수", "gloss": "yuzni yuvish", "example_ko": "세수를 하고 밥을 먹어요.", "example_gloss": "Yuzimni yuvib ovqat yeyman."},
                {"ko": "밥", "gloss": "ovqat, guruch", "example_ko": "밥을 먹어요.", "example_gloss": "Ovqat yeyman."},
                {"ko": "옷", "gloss": "kiyim", "example_ko": "옷을 입어요.", "example_gloss": "Kiyim kiyman."},
                {"ko": "아침밥", "gloss": "nonushta", "example_ko": "아침밥을 먹어요.", "example_gloss": "Nonushta qilaman."},
            ]
        },
        "exercises": {
            "items": [
                {"type": "comprehension", "q_ko": "몇 시에 일어나요?", "q": "Qahramon soat nechada uyg‘onadi?",
                 "options": ["Yettida", "Sakkizda", "To‘qqizda", "O‘n birda"], "answer": 0, "why": "Matnda «아침 일곱 시» — yettida deyilgan."},
                {"type": "vocab", "q_ko": "「세수」는 무슨 뜻이에요?", "q": "«세수» so‘zi nimani anglatadi?",
                 "options": ["yuzni yuvish", "kiyim", "ovqat", "uyqu"], "answer": 0, "why": "세수 — yuzni yuvish."},
                {"type": "grammar", "q_ko": "«밥을 먹어요»에서 «을»은 무슨 역할이에요?", "q": "«밥을 먹어요» gapida «을» qanday vazifa bajaradi?",
                 "options": ["Tushum kelishigi", "Ega", "O‘rin", "Vaqt"], "answer": 0, "why": "«을/를» — tushum kelishigi qo‘shimchasi."},
                {"type": "vocab", "q_ko": "「옷」은 무슨 뜻이에요?", "q": "«옷» so‘zi nimani anglatadi?",
                 "options": ["kiyim", "nonushta", "ertalab", "uy"], "answer": 0, "why": "옷 — kiyim."},
                {"type": "comprehension", "q_ko": "아침에 무엇을 해요?", "q": "Qahramon ertalab nima qiladi?",
                 "options": ["Yuzini yuvib ovqat yeydi", "Maktabga boradi", "Kitob o‘qiydi", "Uxlaydi"], "answer": 0, "why": "«세수를 하고 밥을 먹어요» — yuvinib ovqat yeydi."},
            ]
        },
    },
    "en": {
        "summary": {
            "summary": "This section describes the writer’s morning: waking at seven, washing up, eating breakfast and getting dressed.",
            "key_points": ["The writer wakes at seven in the morning.", "She washes her face and eats breakfast.", "She puts on her clothes and leaves."],
            "vocab": [
                {"ko": "아침", "gloss": "morning", "example_ko": "아침 일곱 시에 일어나요."},
                {"ko": "일어나요", "gloss": "wake up", "example_ko": "아침 일곱 시에 일어나요."},
                {"ko": "세수", "gloss": "washing your face", "example_ko": "세수를 하고 밥을 먹어요."},
                {"ko": "밥", "gloss": "meal, rice", "example_ko": "밥을 먹어요."},
                {"ko": "옷", "gloss": "clothes", "example_ko": "옷을 입어요."},
            ],
        },
        "flashcards": {
            "cards": [
                {"ko": "아침", "gloss": "morning", "example_ko": "아침 일곱 시에 일어나요.", "example_gloss": "I wake up at seven in the morning."},
                {"ko": "일어나요", "gloss": "wake up", "example_ko": "아침 일곱 시에 일어나요.", "example_gloss": "I wake up at seven in the morning."},
                {"ko": "세수", "gloss": "washing your face", "example_ko": "세수를 하고 밥을 먹어요.", "example_gloss": "I wash my face and eat breakfast."},
                {"ko": "밥", "gloss": "meal, rice", "example_ko": "밥을 먹어요.", "example_gloss": "I eat a meal."},
                {"ko": "옷", "gloss": "clothes", "example_ko": "옷을 입어요.", "example_gloss": "I put on my clothes."},
                {"ko": "아침밥", "gloss": "breakfast", "example_ko": "아침밥을 먹어요.", "example_gloss": "I eat breakfast."},
            ]
        },
        "exercises": {
            "items": [
                {"type": "comprehension", "q_ko": "몇 시에 일어나요?", "q": "What time does the writer wake up?",
                 "options": ["At seven", "At eight", "At nine", "At eleven"], "answer": 0, "why": "The text says 아침 일곱 시 — seven in the morning."},
                {"type": "vocab", "q_ko": "「세수」는 무슨 뜻이에요?", "q": "What does 세수 mean?",
                 "options": ["washing your face", "clothes", "breakfast", "sleep"], "answer": 0, "why": "세수 means washing your face."},
                {"type": "grammar", "q_ko": "«밥을 먹어요»에서 «을»은?", "q": "What is the role of 을 in 밥을 먹어요?",
                 "options": ["Object marker", "Subject marker", "Place marker", "Time marker"], "answer": 0, "why": "을/를 marks the object of the verb."},
                {"type": "vocab", "q_ko": "「옷」은 무슨 뜻이에요?", "q": "What does 옷 mean?",
                 "options": ["clothes", "breakfast", "morning", "house"], "answer": 0, "why": "옷 means clothes."},
                {"type": "comprehension", "q_ko": "아침에 무엇을 해요?", "q": "What does the writer do in the morning?",
                 "options": ["Washes up and eats breakfast", "Goes to school", "Reads a book", "Sleeps"], "answer": 0, "why": "세수를 하고 밥을 먹어요 — she washes and eats."},
            ]
        },
    },
}


def mock_api(ctx, lang_holder):
    counters = {"hl": 0, "nt": 0}

    def handler(route):
        req = route.request
        url = req.url
        path = "/" + url.split("://", 1)[1].split("/", 1)[1].split("?")[0]
        qs = url.split("?", 1)[1] if "?" in url else ""
        lang = "en" if "lang=en" in qs else ("uz" if "lang=uz" in qs else lang_holder["lang"])
        cors = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "*",
            "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
            "Content-Type": "application/json",
        }
        if req.method == "OPTIONS":
            route.fulfill(status=204, headers=cors, body="")
            return
        now_ms = int(time.time() * 1000)
        body = {}
        try:
            body = json.loads(req.post_data or "{}") if req.post_data else {}
        except Exception:
            body = {}
        status = 200
        data = {"ok": True}

        if path == "/api/library" and req.method == "GET":
            data = FIXTURE[f"library:{lang}"]
        elif path.startswith("/api/books/") and "/highlights" in path and req.method == "POST":
            counters["hl"] += 1
            data = {"ok": True, "highlight": {"id": f"hl-qa-{counters['hl']}", "sectionIdx": body.get("sectionIdx", 0), "quote": body.get("quote", ""),
                                              "startOffset": body.get("startOffset", 0), "endOffset": body.get("endOffset", 0),
                                              "color": body.get("color", "sage"), "page": None, "rects": "", "createdAt": now_ms}}
        elif path.startswith("/api/books/") and "/notes" in path and req.method == "POST":
            counters["nt"] += 1
            data = {"ok": True, "note": {"id": f"nt-qa-{counters['nt']}", "sectionIdx": body.get("sectionIdx", 0), "highlightId": body.get("highlightId"),
                                         "kind": body.get("kind", "note"), "body": body.get("body", ""), "createdAt": now_ms, "updatedAt": now_ms}}
        elif path.startswith("/api/books/") and "/progress" in path and req.method == "POST":
            data = {"ok": True, "progress": {"bookId": path.split("/api/books/")[1].split("/")[0], "sectionIndex": body.get("sectionIndex", 0),
                                             "charOffset": 0, "percent": body.get("percent", 0), "finished": False, "minutes": 1, "lastReadAt": now_ms}}
        elif path.startswith("/api/books/") and path.endswith("/ai") and req.method == "POST":
            kind = body.get("kind", "summary")
            alang = body.get("lang", lang)
            data = {"ok": True, "cached": False, "kind": kind, "lang": alang, "sectionId": body.get("sectionId", 0), "payload": AI_FIXTURES[alang][kind]}
        elif path.startswith("/api/books/") and req.method == "GET":
            bid = path.split("/api/books/", 1)[1]
            from urllib.parse import unquote
            bid = unquote(bid)
            key = f"book:{lang}:{bid}"
            data = FIXTURE.get(key)
            if not data:
                # fall back to the other-language book entry (tests only navigate lang-available books)
                alt = FIXTURE.get(f"book:{'uz' if lang == 'en' else 'en'}:{bid}")
                if alt:
                    data = alt
                else:
                    status, data = 404, {"ok": False, "error": "book_not_found", "message": "Not found"}
        elif path == "/api/auth/config":
            data = {"ok": True, "google": True, "kakao": True, "telegram": True, "telegramBotUsername": "iqra_uz_bot",
                    "kakaoEnabled": True, "emailCode": True, "mailProvider": "brevo", "signupVerification": False,
                    "storage": True, "storageQuotaBytes": 1073741824}
        elif path == "/api/auth/me":
            data = {
                "user": {"id": "qa-user", "email": "learner@example.com", "name": "Dilnoza Karimova", "emailVerified": True, "handle": "dilnoza"},
                "handle": "dilnoza", "referralCode": "DILNOZA", "referralLink": "https://iqra.useclasspilot.com/?ref=DILNOZA",
                "credits": {"freeLimit": 15, "freeUsed": 1, "bonus": 0, "used": 1, "unlimited": False, "remaining": 14,
                            "referralCode": "DILNOZA", "referralLink": "https://iqra.useclasspilot.com/?ref=DILNOZA", "referralCount": 0},
                "serverUpdatedAt": None, "placement": None, "engines": ["gemini", "upstage", "openrouter"],
                "telegram": {"linked": False, "notify": False, "botUsername": "iqra_uz_bot"}, "identities": [],
            }
        elif path == "/api/auth/identities":
            data = {"ok": True, "primaryEmail": "learner@example.com", "identities": [], "available": {"google": True, "kakao": True, "telegram": True, "email": True}}
        elif path == "/api/sync":
            data = {"ok": True, "updatedAt": now_ms, "bytes": 1200} if req.method == "POST" else {"ok": True, "state": None, "updatedAt": None}
        elif path in ("/api/vault/keys",):
            data = {"keys": []}
        elif path == "/api/files":
            data = {"files": [], "usedBytes": 0, "quotaBytes": 1073741824}
        elif path == "/api/social/blocks":
            data = {"ok": True, "blocked": []}
        elif path == "/api/referral":
            data = {"referralCode": "DILNOZA", "referralLink": "https://iqra.useclasspilot.com/?ref=DILNOZA", "referralCount": 0, "bonusPerFriend": 25, "handle": "dilnoza",
                    "credits": {"freeLimit": 15, "freeUsed": 1, "bonus": 0, "used": 1, "unlimited": False, "remaining": 14}}
        elif path == "/api/certificates":
            data = {"ok": True, "certificates": []}
        route.fulfill(status=status, headers=cors, body=json.dumps(data, ensure_ascii=False))

    ctx.route("**/api/**", handler)


PROBE_JS = r"""() => {
  const out = out || {};
  return out;
}"""

PROBE = r"""(scopeTestid) => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const root = document.querySelector(`[data-testid="${scopeTestid}"]`) || document.body;
  let overflow = Math.max(0, document.documentElement.scrollWidth - vw);
  const wide = [];
  for (const el of root.querySelectorAll('*')) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 2 && !el.closest('[aria-hidden="true"]') && !el.closest('.scrollbar-none') && !el.closest('[data-testid="page-clip"]')) wide.push((el.getAttribute('data-testid') || el.tagName) + ':' + Math.round(r.right));
  }
  const toRgb = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow(((v + 0.055) / 1.055), 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const effBg = (el) => { let node = el, r = null; while (node && node !== document.documentElement.parentNode) { const cs = getComputedStyle(node); if (/gradient|url\(/.test(cs.backgroundImage || '')) return null; const c = toRgb(cs.backgroundColor); if (c && c.a > 0.01) { if (!r) r = { ...c }; else { const a = c.a + r.a * (1 - c.a); r = { r: (c.r * c.a + r.r * r.a * (1 - c.a)) / a, g: (c.g * c.a + r.g * r.a * (1 - c.a)) / a, b: (c.b * c.a + r.b * r.a * (1 - c.a)) / a, a }; } if (r.a > 0.95) return r; } node = node.parentElement; } return r || { r: 255, g: 255, b: 255, a: 1 }; };
  const contrastFail = []; let checked = 0; const seen = new Set();
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) {
    const t = (n.textContent || '').trim(); if (t.length < 2) continue;
    const el = n.parentElement; if (!el || !vis(el) || el.closest('script,style,[aria-hidden="true"],.sr-only,[class*="text-white"],.btn-primary')) continue;
    const s = getComputedStyle(el); if (parseFloat(s.opacity) < 0.5) continue;
    const fg = toRgb(s.color); if (!fg) continue; const bg = effBg(el); if (!bg) continue;
    const f = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize); const weight = parseInt(s.fontWeight, 10) || 400; const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5; checked++;
    if (ratio < need - 0.02) { const key = `${el.tagName}:${t.slice(0, 24)}:${Math.round(ratio * 100)}`; if (!seen.has(key)) { seen.add(key); contrastFail.push(`${key} = ${ratio.toFixed(2)}:1 (need ${need})`); } }
  }
  return { overflow, wide: [...new Set(wide)].slice(0, 8), checked, contrastFail: contrastFail.slice(0, 10), contrastFailCount: contrastFail.length };
}"""


def open_app(browser, w, h, lang, theme="light", ui_theme="light"):
    ctx = browser.new_context(viewport={"width": w, "height": h}, timezone_id="Asia/Seoul", color_scheme=ui_theme,
                              locale="uz-UZ" if lang == "uz" else "en-US")
    state = build_state(lang)
    holder = {"lang": lang}
    ctx.add_init_script(
        "(() => {"
        "localStorage.setItem('kiip-uz.token.v1', 'qa-token');"
        f"localStorage.setItem('kiip-uz.p2.v1', {json.dumps(json.dumps(state))});"
        f"localStorage.setItem('kiip-uz.theme.v2', '{'dark' if ui_theme == 'dark' else 'light'}');"
        "})()"
    )
    mock_api(ctx, holder)
    page = ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_selector('[data-testid="primary-cta"]', timeout=15000)
    page.wait_for_timeout(500)
    return ctx, page, errs


def go_library(page, w, lang):
    if w < 768:
        page.locator('[data-testid="tab-mashq"]').click()
    else:
        page.locator('[data-testid="sidebar"] nav button').nth(1).click()
    page.wait_for_selector('[data-testid="mashq-core"]', timeout=8000)
    label = "Library" if lang == "en" else "Kutubxona"
    page.locator('[data-testid="mashq-core"] button', has_text=label).first.click()
    page.wait_for_selector('[data-testid="library-screen"]', timeout=8000)
    page.wait_for_selector('[data-testid="library-shelf"]', timeout=8000)
    page.wait_for_timeout(400)


def probe(page, label, scope, shot=None):
    d = page.evaluate(PROBE, scope)
    if shot:
        page.screenshot(path=shot)
    check(f"{label} · no horizontal overflow", d["overflow"] <= 0 and not d["wide"], f"overflow={d['overflow']} wide={d['wide']}")
    check(f"{label} · AA contrast ({d['checked']} texts)", d["contrastFailCount"] == 0, "; ".join(d["contrastFail"]))
    return d


def select_first_words(page):
    immediate = page.evaluate(
        """() => {
          const p = document.querySelector('[data-testid="reader-p-0"]');
          const btns = p.querySelectorAll('button');
          const first = btns[0].firstChild, last = btns[Math.min(2, btns.length - 1)].firstChild;
          const range = document.createRange();
          range.setStart(first, 0); range.setEnd(last, last.length);
          const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
          const out = { text: sel.toString(), range: range.toString(), anchor: sel.anchorNode && sel.anchorNode.nodeName, focus: sel.focusNode && sel.focusNode.nodeName };
          document.querySelector('[data-testid="reader-content"]').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          return out;
        }"""
    )
    page.wait_for_timeout(250)
    return immediate


UZ_MARK = re.compile(r"[oOgG][‘’ʻʼ]|ʻ|ʼ")
UZ_CHROME = ["Kutubxona", "Barchasi", "PDF yuklash", "Davom ettirish", "Xulosa", "Kartochkalar", "Mashqlar", "Mundarija", "Belgilar", "Izohlar", "Yuklanmoqda", "Sahifa", "Varoq", "Oq", "Sepiya", "Tun", "Zich", "Keng", "Rasmiy", "Ochish", "qoldi"]
EN_CHROME = ["Continue reading", "Upload PDF", "Summary", "Flashcards", "Exercises", "Contents", "Highlights", "Notes", "Library", "Pages", "Scroll", "White", "Sepia", "Night", "Compact", "Relaxed", "Official Resources", "Open ", "min left", "Previous", "Next"]



def wait_ready(page, ms=700):
    page.wait_for_selector('[data-testid="reader-screen"]', timeout=8000)
    page.wait_for_timeout(ms)


def page_info(page):
    return page.evaluate(
        """() => {
          const scr = document.querySelector('[data-testid="reader-screen"]');
          const pg = document.querySelector('[data-testid="reader-pages"]');
          const ind = document.querySelector('[data-testid="page-indicator"]');
          const clip = document.querySelector('[data-testid="page-clip"]');
          const track = document.querySelector('[data-testid="reader-content"]');
          const cs = track ? getComputedStyle(track) : null;
          return {
            mode: scr ? scr.getAttribute('data-mode') : null,
            paper: scr ? scr.getAttribute('data-paper') : null,
            pages: pg ? Number(pg.getAttribute('data-pages')) : null,
            cur: pg ? Number(pg.getAttribute('data-page')) : null,
            indicator: ind ? ind.innerText : null,
            clipRight: clip ? clip.getBoundingClientRect().right : null,
            clipWidth: clip ? clip.getBoundingClientRect().width : null,
            colWidth: cs ? cs.columnWidth : null,
            colCount: cs ? cs.columnCount : null,
            colFill: cs ? cs.columnFill : null,
            transform: cs ? cs.transform : null,
            fontFamily: cs ? cs.fontFamily : null,
            lineHeight: cs ? cs.lineHeight : null,
            pLineHeight: (() => { const p = document.querySelector('[data-testid="reader-content"] .reader-p'); return p ? getComputedStyle(p).lineHeight : null; })(),
            scrollW: document.documentElement.scrollWidth,
            vw: window.innerWidth,
          };
        }"""
    )


VISIBLE_JS = """() => {
  const clip = document.querySelector('[data-testid="page-clip"]').getBoundingClientRect();
  const nodes = [...document.querySelectorAll('[data-testid="reader-content"] .reader-p, [data-testid="reader-content"] h1, [data-testid="reader-content"] aside')];
  return nodes.filter((p) => { const r = p.getBoundingClientRect(); return r.right > clip.left + 4 && r.left < clip.right - 4; }).map((p) => p.innerText).join(' ').trim();
}"""


def visible_text(page):
    return page.evaluate(VISIBLE_JS)


def aa(page, tid):
    """A control inside the Aa appearance popover (the desktop rail has the same testids)."""
    return page.locator(f'[data-testid="aa-popover"] [data-testid="{tid}"]')


def main():
    env = dict(os.environ)
    env["PATH"] = NODE + ":" + env.get("PATH", "/usr/bin:/bin")
    server = subprocess.Popen(
        [os.path.join(NODE, "npx"), "vite", "preview", "--port", str(PORT), "--strictPort", "--host", "127.0.0.1"],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env,
    )
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(BASE, timeout=1).read()
                break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("preview server did not start")

        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

            # ── 1 · 390×844 UZ Day: Library covers → curated links → Pages reader → Aa popover ──
            ctx, page, errs = open_app(browser, 390, 844, "uz", "light")
            go_library(page, 390, "uz")
            probe(page, "390 uz light library", "library-screen", os.path.join(OUT, "library-390-uz-day.png"))
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v22-library-390.png"))
            body = page.inner_text('[data-testid="library-screen"]')
            check("Library · UZ chrome (Barchasi / PDF'larim / PDF yuklash / RASMIY SAYTDA / IQRA KUTUBXONASI)",
                  all(x in body for x in ["Barchasi", "PDF'larim", "PDF yuklash", "RASMIY SAYTDA", "IQRA KUTUBXONASI"]), body[:140].replace("\n", " | "))
            check("Library · old noisy links heading + 'Rasmiy saytda ochiladi' captions removed",
                  "RASMIY SAYTDA (HAVOLA)" not in body and "Rasmiy saytda ochiladi" not in body and "Rasmiy saytda ro‘yxatdan o‘tish kerak" not in body)
            cards = page.locator('[data-testid^="shelf-card-"]').count()
            check("Library · 15 hosted books on the UZ shelf", cards == 15, f"cards={cards}")
            themes = page.eval_on_selector_all('[data-testid^="shelf-card-"] [data-cover-theme]', "els => els.map(e => e.getAttribute('data-cover-theme'))")
            check("Library · editorial covers cycle the crisp colourways (no flat rectangles)",
                  len(set(themes)) >= 5 and all(t in ("cobalt", "cream", "emerald", "burgundy", "slate", "terracotta") for t in themes), str(themes))
            emblems = page.locator('[data-testid^="cover-emblem-"]').count()
            check("Library · every hosted cover carries an SVG emblem medallion", emblems == cards, f"emblems={emblems} cards={cards}")
            spines = page.eval_on_selector_all('[data-testid^="shelf-card-"]', "els => els.filter(e => e.querySelector('[data-cover-theme] span[aria-hidden]')).length")
            check("Library · spine crease + title + footer present on the cards", spines == cards)
            # titles / footer text: Korean title on cover, localized subtitle, level, licence
            first_card = page.locator('[data-testid="shelf-card-orig-vol1-hangul-daily"]').inner_text().replace("\n", " | ")
            check("Library · Vol. 1 card shows Korean title, UZ subtitle, L0–L1 and Iqra licence",
                  "한글 & 일상 한국어 1" in first_card and "Iqra Hangul & kundalik koreys tili" in first_card and "L0–L1" in first_card and "Iqra" in first_card, first_card[:150])
            # official links: exactly 4 crisp rows in UZ, clean titles + Open pill
            link_rows = page.locator('[data-testid^="link-row-"]').count()
            link_text = page.inner_text('[data-testid="library-links"]')
            link_lines = [l for l in link_text.split("\n") if l.strip()]
            check("Library · UZ official links = 4 curated rows", link_rows == 4 and "Ochish" in link_text, f"rows={link_rows}")
            check("Library · UZ links use clean localized titles (no truncation ellipsis / no Korean)",
                  all(x in link_text for x in ["KIIP — Rasmiy darsliklar", "Sejong Korean (o‘zbekcha nashr)", "EPS-TOPIK — Rasmiy qo‘llanma", "KIIP — Rasmiy portal"]) and "…" not in link_text and not re.search(r"[가-힣]", link_text), link_text[:160].replace("\n", " | "))
            check("Library · UZ hides EN-only rows and old duplicates", page.locator('[data-testid="link-row-link-sejong-en"]').count() == 0 and page.locator('[data-testid="link-row-link-ksif-conversation-uz"]').count() == 0)
            check("Library · UZ visible text contains zero English chrome leaks",
                  not any(x in body for x in ["Upload PDF", "Summary", "Flashcards", "Exercises", "Contents", "Highlights", "Notes", "Continue reading", "Official Resources", "min left"]), "ok")
            check("Library · upload tile present", page.locator('[data-testid="pdf-upload-tile"]').count() == 1)
            # filter chips
            page.locator('[data-testid="library-filter-l2"]').click()
            page.wait_for_timeout(300)
            cards_l2 = page.locator('[data-testid^="shelf-card-"]').count()
            page.locator('[data-testid="library-filter-all"]').click()
            page.wait_for_timeout(250)
            check("Library · L2–L3 filter narrows the shelf", 0 < cards_l2 < 8, f"L2–L3 cards={cards_l2}")

            # ── open the flagship Vol. 1 card → Pages reader ──
            page.locator('[data-testid="shelf-card-orig-vol1-hangul-daily"]').click()
            wait_ready(page)
            info = page_info(page)
            check("Reader · opens in Kindle Pages mode by default (data-mode=pages)", info["mode"] == "pages" and page.locator('[data-testid="reader-pages"]').count() == 1, str(info["mode"]))
            check("Reader · CSS multi-column flow measured to the viewport",
                  info["colWidth"] not in (None, "auto") and info["colCount"] == "auto" and info["colFill"] == "auto" and info["clipWidth"] > 250, f"colW={info['colWidth']} fill={info['colFill']} clipW={info['clipWidth']}")
            check("Reader · Vol. 1 title, UZ description and Korean prose on page 1",
                  "한글 & 일상 한국어 1" in page.inner_text('[data-testid="reader-title"]') and "Birinchi jild" in page.inner_text('[data-testid="reader-description"]') and "가 나 다" in page.inner_text('[data-testid="reader-content"]'))
            check("Reader · page footer shows Sahifa X / Y · ~N daqiqa qoldi", "Sahifa 1 /" in info["indicator"] and "daqiqa qoldi" in info["indicator"], info["indicator"])
            probe(page, "390 uz light reader pages", "reader-screen", os.path.join(OUT, "reader-pages-390-uz-day.png"))
            page.locator('[data-testid="page-next"]').click()
            page.wait_for_timeout(450)
            info2 = page_info(page)
            check("Reader · footer next arrow turns the page (section 2 starts)", info2["cur"] == 1 and "아 야 어 여" in page.inner_text('[data-testid="reader-content"]'), f"cur={info2['cur']} ind={info2['indicator']}")
            page.locator('[data-testid="reader-back"]').click()
            page.wait_for_selector('[data-testid="library-screen"]', timeout=6000)
            page.wait_for_timeout(300)

            # ── open a long PD classic → multi-page pagination, highlight, ToC, AI ──
            page.locator('[data-testid="shelf-card-pd-unusu-joeun-nal"]').click()
            wait_ready(page, 900)
            page.wait_for_function("() => { const el = document.querySelector('[data-testid=\"reader-pages\"]'); return el && Number(el.getAttribute('data-pages')) >= 2; }", timeout=5000)
            info = page_info(page)
            check("Reader · long section paginates to several viewport pages (data-pages ≥ 2)", info["pages"] >= 2 and info["cur"] == 1, f"pages={info['pages']} ind={info['indicator']}")
            check("Reader · footer reads Sahifa 1 / Y · ~N daqiqa qoldi with book-wide page estimate", re.match(r"^Sahifa 1 / \d+ · ~\d+ daqiqa qoldi$", info["indicator"]) is not None, info["indicator"])
            pg1_visible = visible_text(page)
            page.locator('[data-testid="page-next"]').click()
            page.wait_for_timeout(450)
            info = page_info(page)
            pg2_visible = visible_text(page)
            check("Reader · page 2 shown after next (footer arrow) with slide transform", info["cur"] == 2 and "Sahifa 2 /" in info["indicator"] and info["transform"] not in ("none", ""), f"cur={info['cur']} {info['indicator']}")
            check("Reader · page 1 and page 2 show different viewport slices of the section", pg1_visible != pg2_visible and len(pg1_visible) > 40 and len(pg2_visible) > 40, f"p1={pg1_visible[:40]!r} p2={pg2_visible[:40]!r}")
            # edge tap (right edge button) and keyboard
            page.locator('[data-testid="page-edge-next"]').click(force=True)
            page.wait_for_timeout(450)
            info_edge = page_info(page)
            check("Reader · right-edge tap turns to page 3", info_edge["cur"] == 3 and "Sahifa 3 /" in info_edge["indicator"], f"cur={info_edge['cur']}")
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(450)
            info_key = page_info(page)
            check("Reader · keyboard ← turns back to page 2", info_key["cur"] == 2, f"cur={info_key['cur']}")
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(450)
            check("Reader · footer prev arrow returns to page 1", page_info(page)["cur"] == 1 and visible_text(page) == pg1_visible)
            # touch swipe left → next page, swipe right → back
            page.evaluate("""() => {
              const el = document.querySelector('[data-testid="page-outer"]');
              const mk = (type, x, y) => {
                const tt = new Touch({ identifier: 1, target: el, clientX: x, clientY: y, pageX: x, pageY: y });
                const ev = new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [tt], targetTouches: type === 'touchend' ? [] : [tt], changedTouches: [tt] });
                el.dispatchEvent(ev);
              };
              mk('touchstart', 320, 320); mk('touchend', 140, 324);
            }""")
            page.wait_for_timeout(450)
            swipe_next = page_info(page)["cur"]
            page.evaluate("""() => {
              const el = document.querySelector('[data-testid="page-outer"]');
              const mk = (type, x, y) => {
                const tt = new Touch({ identifier: 2, target: el, clientX: x, clientY: y, pageX: x, pageY: y });
                const ev = new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [tt], targetTouches: type === 'touchend' ? [] : [tt], changedTouches: [tt] });
                el.dispatchEvent(ev);
              };
              mk('touchstart', 140, 320); mk('touchend', 320, 324);
            }""")
            page.wait_for_timeout(450)
            swipe_back = page_info(page)["cur"]
            check("Reader · touch swipe left turns forward, swipe right turns back", swipe_next == 2 and swipe_back == 1, f"after swipe left cur={swipe_next}, after swipe right cur={swipe_back}")

            # tap-to-gloss word sheet in Pages mode
            page.locator('[data-testid="reader-content"] button').first.click()
            page.wait_for_selector('[data-testid="word-sheet"]', timeout=5000)
            gloss = page.inner_text('[data-testid="word-gloss"]')
            check("Reader · tap-to-gloss works in Pages mode (UZ gloss, not the empty placeholder)", bool(gloss.strip()) and "lug‘atda hozircha yo‘q" not in gloss and gloss.strip() == "sovuqqina, kibrli", gloss[:80])
            page.locator('[data-testid="word-add-srs"]').click()
            page.wait_for_timeout(300)
            custom = page.evaluate("JSON.parse(localStorage.getItem('kiip-uz.p2.v1')).custom")
            check("Reader · word added to the Iqra SRS deck", len(custom) == 1 and any(v["unit"].startswith("reader:pd-unusu-joeun-nal") for v in custom.values()))
            page.locator('[data-testid="word-close"]').click()
            page.wait_for_timeout(200)

            # highlight a quote on the current page (selection toolbar)
            sel_immediate = select_first_words(page)
            page.wait_for_selector('[data-testid="selection-toolbar"]', timeout=4000)
            page.locator('[data-testid="hl-color-gold"]').click()
            page.wait_for_timeout(500)
            check("Reader · 4-colour highlight renders as <mark data-hl-id> in the paginated flow", page.locator('mark[data-hl-id]').count() >= 1)

            # Aa popover: open, screenshot, apply Sepia → Serif/Sans → A+ → relaxed line spacing
            page.locator('[data-testid="reader-appearance-btn"]').click()
            page.wait_for_selector('[data-testid="aa-popover"]', timeout=4000)
            page.wait_for_timeout(350)
            aa_text = page.inner_text('[data-testid="aa-popover"]')
            check("Aa popover · all Kindle controls visible (Paper / Font / Font size / Line spacing / Reading mode)",
                  all(x in aa_text for x in ["QOG‘OZ", "Oq", "Sepiya", "Tun", "SHRIFT", "Serif", "Sans", "SHRIFT O‘LCHAMI", "17px", "QATOR ORALIG‘I", "Zich", "Normal", "Keng", "O‘QISH REJIMI", "Sahifa", "Varoq"]), aa_text.replace("\n", " | ")[:220])
            aa(page, 'paper-sepia').click()
            page.wait_for_timeout(300)
            check("Aa popover · Sepiya sets data-paper=sepia", page.locator('[data-testid="reader-screen"]').get_attribute("data-paper") == "sepia")
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v22-reader-aa-390.png"))
            probe(page, "390 uz sepia reader + Aa popover", "reader-screen", os.path.join(OUT, "reader-aa-390-uz.png"))
            aa(page, 'font-sans').click()
            page.wait_for_timeout(350)
            check("Aa popover · Sans switches the prose face", "Noto Sans KR" in page_info(page)["fontFamily"], page_info(page)["fontFamily"][:50])
            aa(page, 'font-serif').click()
            page.wait_for_timeout(350)
            check("Aa popover · Serif switches the prose face", "Noto Serif" in page_info(page)["fontFamily"] or "AppleMyungjo" in page_info(page)["fontFamily"], page_info(page)["fontFamily"][:60])
            f0 = aa(page, 'font-size-value').inner_text()
            aa(page, 'font-up').click()
            page.wait_for_timeout(350)
            f1 = aa(page, 'font-size-value').inner_text()
            check("Aa popover · A+ increases font size 17px → 19px", f0 == "17px" and f1 == "19px", f"{f0} → {f1}")
            aa(page, 'lh-relaxed').click()
            page.wait_for_timeout(350)
            lh_relaxed = page_info(page)["pLineHeight"]
            aa(page, 'lh-compact').click()
            page.wait_for_timeout(350)
            lh_compact = page_info(page)["pLineHeight"]
            check("Aa popover · line spacing changes paragraph line-height (relaxed > compact)", lh_relaxed and lh_compact and float(lh_relaxed.replace("px", "")) > float(lh_compact.replace("px", "")), f"{lh_compact} < {lh_relaxed}")
            aa(page, 'lh-normal').click()
            page.wait_for_timeout(300)
            aa(page, 'font-down').click()
            page.wait_for_timeout(300)
            # close the popover with Escape
            page.keyboard.press("Escape")
            aa_closed = True
            try:
                page.wait_for_selector('[data-testid="aa-popover"]', state="detached", timeout=2500)
            except Exception:
                aa_closed = False
            check("Aa popover · Escape closes the popover", aa_closed and page.locator('[data-testid="aa-popover"]').count() == 0)
            # after font changes the section was re-measured: page count still valid and pages ≥ 2
            info = page_info(page)
            check("Reader · re-paginated after appearance change (still pages mode)", info["mode"] == "pages" and info["pages"] >= 2, f"pages={info['pages']}")
            page.locator('[data-testid="page-prev"]').click() if page_info(page)["cur"] > 1 else None
            page.wait_for_timeout(500)
            probe(page, "390 uz sepia pages", "reader-screen", os.path.join(DOWNLOADS, "iqra-v22-reader-pages-390.png"))

            # ToC drawer jump
            page.locator('[data-testid="reader-menu-btn"]').click()
            page.wait_for_selector('[data-testid="reader-drawer"]', timeout=4000)
            check("Reader · drawer tabs (Mundarija / Belgilar / Izohlar / Ko‘rinish / Litsenziya)",
                  all(page.locator(f'[data-testid="drawer-tab-{k}"]').count() == 1 for k in ("toc", "highlights", "notes", "appearance", "info")))
            page.locator('[data-testid="toc-item-1"]:visible').first.click()
            page.wait_for_timeout(700)
            topbar = page.inner_text('[data-testid="reader-topbar"]')
            ti = page_info(page)
            check("Reader · ToC jumps to section 2/8 and resets to page 1 of that section (book-wide page continues)", "2/8" in topbar and ti["cur"] == 1 and ti["pages"] >= 1 and "Sahifa " in ti["indicator"], topbar.replace("\n", " | ") + " · " + str(ti["indicator"]))

            # AI Study Bar in pages mode
            page.locator('[data-testid="ai-btn-summary"]').click()
            page.wait_for_selector('[data-testid="ai-summary-view"]', timeout=6000)
            page.wait_for_timeout(300)
            check("Reader · AI Study Bar Summary works in Pages mode", "Bu qismda" in page.inner_text('[data-testid="ai-summary-text"]'))
            page.locator('[data-testid="ai-sheet-close"]').click()
            page.wait_for_timeout(250)

            # switch to Scroll (Varoq) mode through Aa → section pager returns; then back to Pages
            page.locator('[data-testid="reader-appearance-btn"]').click()
            page.wait_for_selector('[data-testid="aa-popover"]', timeout=4000)
            aa(page, 'mode-scroll').click()
            page.wait_for_timeout(450)
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            check("Reader · Varoq (Scroll) mode shows the continuous view + section pager",
                  page.locator('[data-testid="reader-screen"]').get_attribute("data-mode") == "scroll" and page.locator('[data-testid="reader-scroll"]').count() == 1 and page.locator('[data-testid="reader-pager"]').count() == 1 and page.locator('[data-testid="reader-next"]').count() == 1)
            probe(page, "390 uz sepia reader scroll", "reader-screen", os.path.join(OUT, "reader-scroll-390-uz.png"))
            page.locator('[data-testid="reader-appearance-btn"]').click()
            page.wait_for_selector('[data-testid="aa-popover"]', timeout=4000)
            aa(page, 'mode-pages').click()
            page.wait_for_timeout(600)
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            check("Reader · Sahifa (Pages) toggle returns to the paginated view", page.locator('[data-testid="reader-screen"]').get_attribute("data-mode") == "pages" and page.locator('[data-testid="reader-pages"]').count() == 1)

            # back to Library → Continue Reading hero; Bugun → Continue card
            page.locator('[data-testid="reader-back"]').click()
            page.wait_for_selector('[data-testid="library-screen"]', timeout=6000)
            page.wait_for_timeout(400)
            check("Library · Continue Reading hero appears after reading", page.locator('[data-testid="library-continue-card"]').count() == 1)
            page.locator('[data-testid="library-back"]').click()
            page.wait_for_timeout(400)
            if page.locator('[data-testid="tab-bugun"]').count():
                page.locator('[data-testid="tab-bugun"]').click()
            else:
                page.locator('[data-testid="sidebar"] nav button').nth(0).click()
            page.wait_for_selector('[data-testid="continue-reading-card"]', timeout=6000)
            cr_txt = page.inner_text('[data-testid="continue-reading-card"]')
            check("Bugun · Continue Reading card shows the started book + progress", "운수 좋은 날" in cr_txt and "DAVOM ETTIRISH" in cr_txt, cr_txt.replace("\n", " | "))
            check("390 uz · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 2 · 390×844 EN: strict EN-only library (6 links), reader footer in English ──
            ctx, page, errs = open_app(browser, 390, 844, "en", "light")
            go_library(page, 390, "en")
            probe(page, "390 en light library", "library-screen", os.path.join(OUT, "library-390-en-day.png"))
            en_body = page.inner_text('[data-testid="library-screen"]')
            check("Library EN · English chrome (All / My PDFs / Upload PDF / OFFICIAL RESOURCES / IQRA LIBRARY)",
                  all(x in en_body for x in ["All", "My PDFs", "Upload PDF", "OFFICIAL RESOURCES", "IQRA LIBRARY"]), en_body[:140].replace("\n", " | "))
            check("Library EN · zero Uzbek chrome / zero Uzbek diacritics in visible text", not any(x in en_body for x in UZ_CHROME) and not UZ_MARK.search(en_body), str((UZ_MARK.findall(en_body) or ["ok"])[:3]))
            en_links = page.locator('[data-testid^="link-row-"]').count()
            en_link_text = page.inner_text('[data-testid="library-links"]')
            check("Library EN · 6 curated official rows with Open pill and clean titles",
                  en_links == 6 and "Open" in en_link_text and all(x in en_link_text for x in ["KIIP — Official Textbooks", "Sejong Korean — English Edition", "EPS-TOPIK — Guidebook (English)", "KIIP — Official Portal", "Beginning Korean 1 — University of Iowa", "Korean Through Folktales — Portland State"]),
                  f"rows={en_links}")
            check("Library EN · zero Korean inside the link titles/descriptions", not re.search(r"[가-힣]", en_link_text), en_link_text[:80].replace("\n", " | "))
            check("Library EN · UZ-only rows hidden; flagship volumes + Kimchi Grammar present",
                  page.locator('[data-testid="link-row-link-sejong-uz"]').count() == 0 and page.locator('[data-testid="shelf-card-orig-vol1-hangul-daily"]').count() == 1 and page.locator('[data-testid="shelf-card-oer-kimchi-grammar"]').count() == 1)
            page.locator('[data-testid="shelf-card-orig-vol1-hangul-daily"]').click()
            wait_ready(page)
            info = page_info(page)
            en_reader = page.inner_text('[data-testid="reader-screen"]')
            check("Reader EN · pages mode + English footer “Page 1 / Y · ~N min left”", info["mode"] == "pages" and re.match(r"^Page 1 / \d+ · ~\d+ min left$", info["indicator"]) is not None, info["indicator"])
            check("Reader EN · English description, Korean prose intact", "Volume 1: from the Hangul alphabet" in page.inner_text('[data-testid="reader-description"]') and "가 나 다" in en_reader)
            check("Reader EN · zero Uzbek chrome or diacritics in visible reader text", not any(x in en_reader for x in UZ_CHROME) and not UZ_MARK.search(en_reader), str((UZ_MARK.findall(en_reader) or ["ok"])[:3]))
            page.locator('[data-testid="reader-appearance-btn"]').click()
            page.wait_for_selector('[data-testid="aa-popover"]', timeout=4000)
            aa_en = page.inner_text('[data-testid="aa-popover"]')
            check("Aa popover EN · White / Sepia / Night · Serif / Sans · Compact / Relaxed · Pages / Scroll",
                  all(x in aa_en for x in ["White", "Sepia", "Night", "Serif", "Sans", "Compact", "Normal", "Relaxed", "Pages", "Scroll"]) and not UZ_MARK.search(aa_en), aa_en.replace("\n", " | ")[:180])
            aa(page, 'mode-scroll').click()
            page.wait_for_timeout(400)
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            check("Reader EN · Varoq (Scroll) toggle works with EN pager (Previous / Next)",
                  page.locator('[data-testid="reader-screen"]').get_attribute("data-mode") == "scroll" and "Next" in page.inner_text('[data-testid="reader-pager"]'))
            probe(page, "390 en light reader scroll", "reader-screen", os.path.join(OUT, "reader-scroll-390-en.png"))
            check("390 en · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 3 · 390×844 UZ Night ──
            ctx, page, errs = open_app(browser, 390, 844, "uz", "light", ui_theme="dark")
            go_library(page, 390, "uz")
            probe(page, "390 uz dark library", "library-screen", os.path.join(OUT, "library-390-uz-night.png"))
            page.locator('[data-testid="shelf-card-pd-unusu-joeun-nal"]').click()
            wait_ready(page)
            page.locator('[data-testid="reader-appearance-btn"]').click()
            page.wait_for_selector('[data-testid="aa-popover"]', timeout=4000)
            aa(page, 'paper-night').click()
            page.wait_for_timeout(300)
            page.keyboard.press("Escape")
            page.wait_for_timeout(500)
            check("Reader · Night paper via Aa popover (data-paper=night)", page.locator('[data-testid="reader-screen"]').get_attribute("data-paper") == "night" and page_info(page)["mode"] == "pages")
            probe(page, "390 uz night reader pages", "reader-screen", os.path.join(OUT, "reader-pages-390-uz-night.png"))
            check("390 uz dark · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 4 · 1440×900 UZ Day: wide shelf + 3-column Pages reader ──
            ctx, page, errs = open_app(browser, 1440, 900, "uz", "light")
            go_library(page, 1440, "uz")
            probe(page, "1440 uz light library", "library-screen", os.path.join(OUT, "library-1440-uz-day.png"))
            cols = page.evaluate("getComputedStyle(document.querySelector('[data-testid=\"library-shelf\"] .grid')).gridTemplateColumns.split(' ').length")
            check("Library 1440 · 4-column shelf grid", cols >= 4, f"cols={cols}")
            page.locator('[data-testid="shelf-card-pd-unusu-joeun-nal"]').click()
            wait_ready(page, 900)
            page.wait_for_function("() => { const el = document.querySelector('[data-testid=\"reader-pages\"]'); return el && Number(el.getAttribute('data-pages')) >= 2; }", timeout=5000)
            check("Reader 1440 · 3-column layout (left rail + reading column + right rail visible) in Pages mode",
                  page.locator('[data-testid="reader-left-rail"]').is_visible() and page.locator('[data-testid="reader-right-rail"]').is_visible() and page.locator('[data-testid="reader-ai-rail"]').is_visible() and page_info(page)["mode"] == "pages")
            col_w = page.evaluate("document.querySelector('[data-testid=\"reader-content\"]').getBoundingClientRect().width")
            check("Reader 1440 · paginated column ≈ 680px (≤ 720px)", 560 <= col_w <= 720, f"{col_w:.0f}px")
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(450)
            check("Reader 1440 · keyboard → turns page", "Sahifa 2 /" in page_info(page)["indicator"], page_info(page)["indicator"])
            probe(page, "1440 uz light reader pages", "reader-screen", os.path.join(OUT, "reader-pages-1440-uz-day.png"))
            page.locator('[data-testid="reader-appearance-btn"]').click()
            page.wait_for_selector('[data-testid="aa-popover"]', timeout=4000)
            aa(page, 'paper-sepia').click()
            page.wait_for_timeout(300)
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            probe(page, "1440 uz sepia reader pages", "reader-screen", os.path.join(OUT, "reader-pages-1440-uz-sepia.png"))
            check("1440 uz · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 5 · 768×1024 tablet ──
            ctx, page, errs = open_app(browser, 768, 1024, "uz", "light")
            go_library(page, 768, "uz")
            probe(page, "768 uz light library", "library-screen", os.path.join(OUT, "library-768-uz-day.png"))
            page.locator('[data-testid="shelf-card-orig-vol3-folktales"]').click()
            wait_ready(page, 900)
            page.wait_for_function("() => { const el = document.querySelector('[data-testid=\"reader-pages\"]'); return el && Number(el.getAttribute('data-pages')) >= 1; }", timeout=5000)
            check("768 · Vol. 3 folktales opens in Pages mode", page_info(page)["mode"] == "pages" and "심청" in page.inner_text('[data-testid="reader-content"]'))
            probe(page, "768 uz light reader pages", "reader-screen", os.path.join(OUT, "reader-pages-768-uz-day.png"))
            check("768 uz · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    failed = [c for c in checks if not c["ok"]]
    json.dump(checks, open(os.path.join(OUT, "checks.json"), "w"), ensure_ascii=False, indent=1)
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
    if failed:
        print("FAILURES:")
        for c in failed:
            print(" -", c["name"], c["detail"])
        raise SystemExit(1)


if __name__ == "__main__":
    main()
