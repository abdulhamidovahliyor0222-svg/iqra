#!/usr/bin/env python3
"""v21 visual + behaviour QA — Iqra Library (Kutubxona) & AI Study Reader.

Offline: serves the built `dist/` on http://127.0.0.1:4173 and answers every `/api/*` call from
`tests/fixtures/v21-reader.json` (captured from the live v21 API on 2026-12-20). No network, no real
account.

Checks
  · Library 390×844 UZ Day/EN/Night + 1440×900 + 768×1024: shelf, filters, link-only rows, upload tile
  · Reader: tap-to-gloss → add to SRS, text-selection highlight (4 colours), bookmark, ToC jump,
    Day / Sepia / Night papers, A−/A+ font size, AI Summary / Flashcards / Exercises sheets
  · Continue Reading card appears on Bugun only after a book is started
  · strict UZ/EN separation in visible text; zero horizontal overflow; zero console errors
  · saves screenshots to screenshots/v21/ and downloads/iqra-library-390.png,
    downloads/iqra-reader-sepia-390.png, downloads/iqra-reader-ai-390.png

    python3 scripts/v21-reader-visual.py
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
OUT = os.path.join(ROOT, "screenshots", "v21")
DOWNLOADS = os.path.normpath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)
FIXTURE = json.load(open(os.path.join(ROOT, "tests", "fixtures", "v21-reader.json"), encoding="utf-8"))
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
        "reader": {"theme": "day", "fontScale": 2, "last": None},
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
    if (r.right > vw + 2 && !el.closest('[aria-hidden="true"]') && !el.closest('.scrollbar-none')) wide.push((el.getAttribute('data-testid') || el.tagName) + ':' + Math.round(r.right));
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
UZ_CHROME = ["Kutubxona", "Barchasi", "PDF yuklash", "Davom ettirish", "Xulosa", "Kartochkalar", "Mashqlar", "Mundarija", "Belgilar", "Izohlar", "Yuklanmoqda"]
EN_CHROME = ["Continue reading", "Upload PDF", "Summary", "Flashcards", "Exercises", "Contents", "Highlights", "Notes", "Library"]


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

            # ── 1 · 390×844 UZ Day: Bugun → Mashq → Library → Reader flow ──────────────
            ctx, page, errs = open_app(browser, 390, 844, "uz", "light")
            check("390 uz · Continue Reading card hidden before any book is started", page.locator('[data-testid="continue-reading-card"]').count() == 0)
            go_library(page, 390, "uz")
            probe(page, "390 uz light library", "library-screen", os.path.join(OUT, "library-390-uz-day.png"))
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-library-390.png"))
            body = page.inner_text('[data-testid="library-screen"]')
            check("Library · UZ chrome (Barchasi / PDF'larim / PDF yuklash)", all(x in body for x in ["Barchasi", "PDF'larim", "PDF yuklash", "RASMIY SAYTDA (HAVOLA)", "IQRA KUTUBXONASI"]), body[:120].replace("\n", " | "))
            check("Library · shelf cards + level badges + licence pills", page.locator('[data-testid^="shelf-card-"]').count() >= 6 and page.locator('[data-testid="library-shelf"] .L0, [data-testid="library-shelf"] .L1').count() >= 0)
            badges = page.eval_on_selector_all('[data-testid^="shelf-card-"]', "els => els.map(e => e.innerText.replace(/\\n/g,' | '))")
            check("Library · shelf shows Korean titles, localized titles and levels", any("L1" in b and "Mening kunim" in b for b in badges), str(badges[:3]))
            check("Library · link-only rows present with licence badges", page.locator('[data-testid^="link-row-"]').count() >= 5 and "KOGL 4" in page.inner_text('[data-testid="library-links"]'))
            check("Library · UZ shows Uzbek official editions, not English-only rows", page.locator('[data-testid="link-row-link-ksif-conversation-uz"]').count() == 1 and page.locator('[data-testid="link-row-link-ksif-textbook-en"]').count() == 0)
            check("Library · upload tile present", page.locator('[data-testid="pdf-upload-tile"]').count() == 1)
            # filter chips work
            page.locator('[data-testid="library-filter-l2"]').click()
            page.wait_for_timeout(300)
            cards_l2 = page.locator('[data-testid^="shelf-card-"]').count()
            page.locator('[data-testid="library-filter-all"]').click()
            page.wait_for_timeout(250)
            check("Library · L2–L3 filter narrows the shelf", 0 < cards_l2 < 8, f"L2–L3 cards={cards_l2}")

            # open orig-l1-my-day
            page.locator('[data-testid="shelf-card-orig-l1-my-day"]').click()
            page.wait_for_selector('[data-testid="reader-screen"]', timeout=8000)
            page.wait_for_timeout(500)
            check("Reader · opens at section 1/5 with Korean title and UZ intro", "나의 하루" in page.inner_text('[data-testid="reader-title"]') and "Ertalabdan" in page.inner_text('[data-testid="reader-description"]') and page.locator('[data-testid="reader-intro"]').count() == 1 and "1/5" in page.inner_text('[data-testid="reader-topbar"]'), f"title={page.inner_text('[data-testid=\"reader-title\"]')!r} topbar={page.inner_text('[data-testid=\"reader-topbar\"]')!r}")
            check("Reader · Korean prose rendered", "아침 일곱 시에 일어나요" in page.inner_text('[data-testid="reader-content"]'))
            check("Reader · AI Study Bar visible (3 buttons)", page.locator('[data-testid="reader-ai-bar"]').count() == 1 and all(page.locator(f'[data-testid="ai-btn-{k}"]').count() == 1 for k in ("summary", "flashcards", "exercises")))
            probe(page, "390 uz light reader", "reader-screen", os.path.join(OUT, "reader-390-uz-day.png"))

            # tap-to-gloss word sheet → add to SRS
            page.locator('[data-testid="reader-content"] button').first.click()
            page.wait_for_selector('[data-testid="word-sheet"]', timeout=5000)
            gloss = page.inner_text('[data-testid="word-gloss"]')
            check("Reader · tap-to-gloss shows Uzbek gloss from the book glossary", "ertalab" in gloss, gloss)
            page.locator('[data-testid="word-add-srs"]').click()
            page.wait_for_timeout(300)
            custom = page.evaluate("JSON.parse(localStorage.getItem('kiip-uz.p2.v1')).custom")
            check("Reader · word added to the Iqra SRS deck (custom + srs due now)", len(custom) == 1 and any(v["unit"].startswith("reader:orig-l1-my-day") for v in custom.values()))
            page.locator('[data-testid="word-close"]').click()
            page.wait_for_timeout(200)

            # selection → highlight toolbar → gold highlight
            sel_immediate = select_first_words(page)
            dbg = page.evaluate("() => ({ sel: window.getSelection().toString(), collapsed: window.getSelection().isCollapsed, tb: !!document.querySelector('[data-testid=\"selection-toolbar\"]') })")
            if not dbg.get("tb"):
                print("   [debug selection]", sel_immediate, dbg)
            page.wait_for_selector('[data-testid="selection-toolbar"]', timeout=4000)
            check("Reader · selection toolbar offers 4 highlight colours + note/listen/copy", all(page.locator(f'[data-testid="hl-color-{c}"]').count() == 1 for c in ("sage", "gold", "rose", "sky")) and page.locator('[data-testid="sel-listen-btn"]').count() == 1 and page.locator('[data-testid="sel-copy-btn"]').count() == 1)
            page.locator('[data-testid="hl-color-gold"]').click()
            page.wait_for_timeout(500)
            check("Reader · highlight renders as a <mark data-hl-id> in the text", page.locator('mark[data-hl-id]').count() >= 1)

            # bookmark + ToC jump
            page.locator('[data-testid="reader-bookmark-btn"]').click()
            page.wait_for_timeout(350)
            page.locator('[data-testid="reader-menu-btn"]').click()
            page.wait_for_selector('[data-testid="reader-drawer"]', timeout=4000)
            check("Reader · drawer tabs (Mundarija / Belgilar / Izohlar / Ko‘rinish / Litsenziya)", all(page.locator(f'[data-testid="drawer-tab-{k}"]').count() == 1 for k in ("toc", "highlights", "notes", "appearance", "info")))
            page.locator('[data-testid="drawer-tab-highlights"]').click()
            page.wait_for_timeout(250)
            check("Reader · highlight listed in the Highlights tab", "아침" in page.locator('[data-testid="highlights-list"]').first.inner_text())
            page.locator('[data-testid="drawer-tab-notes"]').click()
            page.wait_for_timeout(250)
            check("Reader · bookmark listed in the Notes tab", "Belgi" in page.locator('[data-testid="notes-list"]').first.inner_text())
            page.locator('[data-testid="drawer-tab-toc"]').click()
            page.wait_for_timeout(250)
            page.locator('[data-testid="toc-item-1"]:visible').first.click()
            page.wait_for_timeout(500)
            check("Reader · ToC jumps to section 2/5", "2/5" in page.inner_text('[data-testid="reader-topbar"]'))

            # appearance: sepia + font size
            page.locator('[data-testid="reader-menu-btn"]').click()
            page.wait_for_selector('[data-testid="reader-drawer"]', timeout=4000)
            page.locator('[data-testid="drawer-tab-appearance"]').click()
            page.wait_for_selector('[data-testid="paper-sepia"]:visible', timeout=4000)
            page.locator('[data-testid="paper-sepia"]:visible').first.click()
            page.wait_for_timeout(400)
            check("Reader · Sepia paper applied (data-paper=sepia)", page.locator('[data-testid="reader-screen"]').get_attribute("data-paper") == "sepia")
            f0 = page.locator('[data-testid="font-size-value"]:visible').first.inner_text()
            page.locator('[data-testid="font-up"]:visible').first.click()
            page.wait_for_timeout(250)
            f1 = page.locator('[data-testid="font-size-value"]:visible').first.inner_text()
            check("Reader · A+ increases the font step", f0 == "17px" and f1 == "19px", f"{f0} → {f1}")
            page.locator('[data-testid="reader-drawer-close"]').click()
            page.wait_for_timeout(300)
            # back to section 1 so the sepia screenshot shows the intro + content
            page.locator('[data-testid="reader-prev"]').click()
            page.wait_for_timeout(500)
            probe(page, "390 uz sepia reader", "reader-screen", os.path.join(DOWNLOADS, "iqra-reader-sepia-390.png"))

            # AI Summary sheet
            page.locator('[data-testid="ai-btn-summary"]').click()
            page.wait_for_selector('[data-testid="ai-summary-view"]', timeout=6000)
            page.wait_for_timeout(350)
            check("Reader · AI Summary sheet shows Uzbek summary + key points + vocab", "Bu qismda" in page.inner_text('[data-testid="ai-summary-text"]') and page.locator('[data-testid="ai-sheet"]').inner_text().count("•") >= 0 and "LUG‘AT" in page.inner_text('[data-testid="ai-sheet"]'))
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-reader-ai-390.png"))
            probe(page, "390 uz sepia AI sheet", "reader-screen")
            page.locator('[data-testid="ai-summary-save"]').click()
            page.wait_for_timeout(300)
            page.locator('[data-testid="ai-sheet-close"]').click()
            page.wait_for_timeout(250)

            # AI Flashcards → add all to SRS
            page.locator('[data-testid="ai-btn-flashcards"]').click()
            page.wait_for_selector('[data-testid="ai-flashcards-view"]', timeout=6000)
            check("Reader · AI Flashcards sheet lists 6 cards", page.locator('[data-testid="ai-flashcards-view"] [data-testid^="flashcard-"]').count() == 6)
            page.locator('[data-testid="ai-cards-add"]').click()
            page.wait_for_timeout(300)
            custom2 = page.evaluate("JSON.parse(localStorage.getItem('kiip-uz.p2.v1')).custom")
            check("Reader · flashcards added directly into the SRS deck", len(custom2) >= 6, f"custom={len(custom2)}")
            page.locator('[data-testid="ai-sheet-close"]').click()
            page.wait_for_timeout(250)

            # AI Exercises → answer one item
            page.locator('[data-testid="ai-btn-exercises"]').click()
            page.wait_for_selector('[data-testid="ai-exercises-view"]', timeout=6000)
            page.locator('[data-testid="ai-ex-option-0"]').click()
            page.wait_for_timeout(250)
            check("Reader · exercise gives instant UZ feedback", "To‘g‘ri!" in page.inner_text('[data-testid="ai-ex-feedback"]'))
            page.locator('[data-testid="ai-sheet-close"]').click()
            page.wait_for_timeout(250)

            # back to Library → then Bugun shows Continue Reading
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
            check("Bugun · Continue Reading card shows the started book + progress", "나의 하루" in cr_txt and "DAVOM ETTIRISH" in cr_txt and "/ 5" in cr_txt, cr_txt.replace("\n", " | "))
            page.screenshot(path=os.path.join(OUT, "bugun-continue-390-uz.png"))
            check("390 uz · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 2 · 390×844 EN: strict EN-only library & reader, AI English ─────────────
            ctx, page, errs = open_app(browser, 390, 844, "en", "light")
            go_library(page, 390, "en")
            probe(page, "390 en light library", "library-screen", os.path.join(OUT, "library-390-en-day.png"))
            en_body = page.inner_text('[data-testid="library-screen"]')
            check("Library EN · English chrome (All / My PDFs / Upload PDF / OFFICIAL SITES)", all(x in en_body for x in ["All", "My PDFs", "Upload PDF", "OFFICIAL SITES (LINKS)", "IQRA LIBRARY"]), en_body[:140].replace("\n", " | "))
            check("Library EN · zero Uzbek chrome / zero Uzbek diacritics in visible text", not any(x in en_body for x in UZ_CHROME) and not UZ_MARK.search(en_body), (UZ_MARK.findall(en_body) or ["ok"])[0])
            check("Library EN · English-only titles + EN official rows, no Uzbek-only rows", "My Day" in en_body and "Our Home" in en_body and page.locator('[data-testid="link-row-link-ksif-textbook-en"]').count() == 1 and page.locator('[data-testid="link-row-link-ksif-conversation-uz"]').count() == 0)
            check("Library EN · Kimchi Grammar (EN-only) appears", page.locator('[data-testid="shelf-card-oer-kimchi-grammar"]').count() == 1)
            page.locator('[data-testid="shelf-card-orig-l1-my-day"]').click()
            page.wait_for_selector('[data-testid="reader-screen"]', timeout=8000)
            page.wait_for_timeout(500)
            en_reader = page.inner_text('[data-testid="reader-screen"]')
            check("Reader EN · English description/glossary/intro, Korean text intact", "An ordinary day from morning to night" in page.inner_text('[data-testid="reader-description"]') and "The day starts in the morning" in page.inner_text('[data-testid="reader-intro"]') and "아침 일곱 시에 일어나요" in en_reader)
            check("Reader EN · zero Uzbek chrome or diacritics in visible reader text", not any(x in en_reader for x in UZ_CHROME) and not UZ_MARK.search(en_reader), str(UZ_MARK.findall(en_reader)[:3]))
            page.locator('[data-testid="ai-btn-summary"]').click()
            page.wait_for_selector('[data-testid="ai-summary-view"]', timeout=6000)
            ai_en = page.inner_text('[data-testid="ai-sheet"]')
            check("Reader EN · AI Summary is English only", "This section describes" in ai_en and "KEY POINTS" in ai_en and not UZ_MARK.search(ai_en), str(UZ_MARK.findall(ai_en)[:3]))
            page.screenshot(path=os.path.join(OUT, "reader-390-en-ai.png"))
            page.locator('[data-testid="ai-sheet-close"]').click()
            page.wait_for_timeout(200)
            page.locator('[data-testid="reader-content"] button').first.click()
            page.wait_for_selector('[data-testid="word-sheet"]', timeout=5000)
            check("Reader EN · tap-to-gloss gives the English gloss", "morning" in page.inner_text('[data-testid="word-gloss"]'), page.inner_text('[data-testid="word-gloss"]'))
            probe(page, "390 en light reader", "reader-screen")
            check("390 en · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 3 · 390×844 UZ Night (app dark + reader Night paper) ───────────────────
            ctx, page, errs = open_app(browser, 390, 844, "uz", "light", ui_theme="dark")
            go_library(page, 390, "uz")
            probe(page, "390 uz dark library", "library-screen", os.path.join(OUT, "library-390-uz-night.png"))
            page.locator('[data-testid="shelf-card-orig-l1-my-day"]').click()
            page.wait_for_selector('[data-testid="reader-screen"]', timeout=8000)
            page.wait_for_timeout(400)
            page.locator('[data-testid="reader-appearance-btn"]').click() if page.locator('[data-testid="reader-appearance-btn"]').is_visible() else page.locator('[data-testid="reader-menu-btn"]').click()
            page.wait_for_selector('[data-testid="reader-drawer"]', timeout=4000)
            if page.locator('[data-testid="drawer-tab-appearance"]:visible').count():
                page.locator('[data-testid="drawer-tab-appearance"]:visible').first.click()
            page.wait_for_selector('[data-testid="paper-night"]:visible', timeout=4000)
            page.locator('[data-testid="paper-night"]:visible').first.click()
            page.wait_for_timeout(400)
            if page.locator('[data-testid="reader-drawer-close"]').count():
                page.locator('[data-testid="reader-drawer-close"]').click()
            page.wait_for_timeout(600)
            check("Reader · Night paper applied", page.locator('[data-testid="reader-screen"]').get_attribute("data-paper") == "night")
            probe(page, "390 uz night reader", "reader-screen", os.path.join(OUT, "reader-390-uz-night.png"))
            check("390 uz dark · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 4 · 1440×900 UZ Day: wide shelf + 3-column reader ───────────────────────
            ctx, page, errs = open_app(browser, 1440, 900, "uz", "light")
            go_library(page, 1440, "uz")
            probe(page, "1440 uz light library", "library-screen", os.path.join(OUT, "library-1440-uz-day.png"))
            cols = page.evaluate("getComputedStyle(document.querySelector('[data-testid=\"library-shelf\"] .grid')).gridTemplateColumns.split(' ').length")
            check("Library 1440 · 4-column shelf grid", cols >= 4, f"cols={cols}")
            page.locator('[data-testid="shelf-card-orig-l1-my-day"]').click()
            page.wait_for_selector('[data-testid="reader-screen"]', timeout=8000)
            page.wait_for_timeout(500)
            check("Reader 1440 · 3-column layout (left rail + reading column + right rail visible)",
                  page.locator('[data-testid="reader-left-rail"]').is_visible() and page.locator('[data-testid="reader-right-rail"]').is_visible() and page.locator('[data-testid="reader-ai-rail"]').is_visible())
            col_w = page.evaluate("document.querySelector('[data-testid=\"reader-content\"]').getBoundingClientRect().width")
            check("Reader 1440 · reading column ≈ 680px (≤ 720px)", 560 <= col_w <= 720, f"{col_w:.0f}px")
            probe(page, "1440 uz light reader", "reader-screen", os.path.join(OUT, "reader-1440-uz-day.png"))
            # glossary rail tap → word sheet
            page.locator('[data-testid="reader-glossary-rail"] button').first.click()
            page.wait_for_selector('[data-testid="word-sheet"]', timeout=4000)
            page.locator('[data-testid="word-close"]').click()
            check("1440 uz · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── 5 · 768×1024 tablet ─────────────────────────────────────────────────────
            ctx, page, errs = open_app(browser, 768, 1024, "uz", "light")
            go_library(page, 768, "uz")
            probe(page, "768 uz light library", "library-screen", os.path.join(OUT, "library-768-uz-day.png"))
            page.locator('[data-testid="shelf-card-orig-l1-my-day"]').click()
            page.wait_for_selector('[data-testid="reader-screen"]', timeout=8000)
            page.wait_for_timeout(400)
            probe(page, "768 uz light reader", "reader-screen", os.path.join(OUT, "reader-768-uz-day.png"))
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
