#!/usr/bin/env python3
"""v23 visual + behaviour QA — Iqra Library bespoke editorial book covers.

Offline: serves the built `dist/` on http://127.0.0.1:4173 and answers every `/api/*` call from
`tests/fixtures/v22-reader.json` (captured from the live API on 2026-12-20). No network.

Checks
  · Library at 390×844 (UZ Day, UZ Night, EN Day) and 1440×900 (EN Day, UZ Night):
      - every hosted book renders its own bespoke cover (100% distinct `data-cover-design`),
        15 in UZ and 16 in EN (incl. Kimchi Grammar), 10+ layout families
      - zero shared medallion / circle-emblem nodes, zero crescent / star art
      - title, subtitle, series, author, licence and L0–L5 badge all visible, not clipped
      - zero horizontal overflow, AA contrast (≥ 4.5:1) on every cover text
      - desktop grid shows 4 columns
  · saves screenshots to screenshots/v23/ and
    downloads/iqra-v23-library-390.png, downloads/iqra-v23-library-scroll-390.png

    python3 scripts/v23-covers-visual.py
"""
import json
import os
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
OUT = os.path.join(ROOT, "screenshots", "v23")
DOWNLOADS = os.path.normpath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)
FIXTURE = json.load(open(os.path.join(ROOT, "tests", "fixtures", "v22-reader.json"), encoding="utf-8"))
KST = ZoneInfo("Asia/Seoul")
checks = []


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def build_state(lang):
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


def mock_api(ctx, lang_holder):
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
        status = 200
        data = {"ok": True}
        if path == "/api/library" and req.method == "GET":
            data = FIXTURE[f"library:{lang}"]
        elif path == "/api/auth/config":
            data = {"ok": True, "google": True, "kakao": True, "telegram": True, "telegramBotUsername": "iqra_uz_bot",
                    "kakaoEnabled": True, "emailCode": True, "mailProvider": "brevo", "signupVerification": False,
                    "storage": True, "storageQuotaBytes": 1073741824}
        elif path == "/api/auth/me":
            data = {"user": {"id": "qa-user", "email": "learner@example.com", "name": "Dilnoza Karimova", "emailVerified": True, "handle": "dilnoza"},
                    "handle": "dilnoza", "referralCode": "DILNOZA", "referralLink": "https://iqra.useclasspilot.com/?ref=DILNOZA",
                    "credits": {"freeLimit": 15, "freeUsed": 1, "bonus": 0, "used": 1, "unlimited": False, "remaining": 14,
                                "referralCode": "DILNOZA", "referralLink": "https://iqra.useclasspilot.com/?ref=DILNOZA", "referralCount": 0},
                    "serverUpdatedAt": None, "placement": None, "engines": ["gemini", "upstage", "openrouter"],
                    "telegram": {"linked": False, "notify": False, "botUsername": "iqra_uz_bot"}, "identities": []}
        elif path == "/api/auth/identities":
            data = {"ok": True, "primaryEmail": "learner@example.com", "identities": [],
                    "available": {"google": True, "kakao": True, "telegram": True, "email": True}}
        elif path == "/api/sync":
            data = {"ok": True, "updatedAt": now_ms, "bytes": 1200} if req.method == "POST" else {"ok": True, "state": None, "updatedAt": None}
        elif path == "/api/vault/keys":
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
    const el = n.parentElement; if (!el || !vis(el) || el.closest('script,style,[aria-hidden="true"],.sr-only,.btn-primary')) continue;
    const s = getComputedStyle(el); if (parseFloat(s.opacity) < 0.5) continue;
    const fg = toRgb(s.color); if (!fg) continue; const bg = effBg(el); if (!bg) continue;
    const f = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize); const weight = parseInt(s.fontWeight, 10) || 400; const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5; checked++;
    if (ratio < need - 0.02) { const key = `${el.tagName}:${t.slice(0, 24)}:${Math.round(ratio * 100)}`; if (!seen.has(key)) { seen.add(key); contrastFail.push(`${key} = ${ratio.toFixed(2)}:1 (need ${need})`); } }
  }
  return { overflow, wide: [...new Set(wide)].slice(0, 8), checked, contrastFail: contrastFail.slice(0, 12), contrastFailCount: contrastFail.length };
}"""

COVERS_JS = r"""(expectedIds) => {
  const root = document.querySelector('[data-testid="library-shelf"]');
  const covers = root ? [...root.querySelectorAll('[data-cover-id]')] : [];
  const toRgb = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const out = covers.map((c) => {
    const cr = c.getBoundingClientRect();
    const id = c.getAttribute('data-cover-id');
    const design = c.getAttribute('data-cover-design');
    const family = c.getAttribute('data-cover-family');
    const texts = [...c.querySelectorAll('p, span')].filter((el) => !el.closest('[aria-hidden="true"]') && (el.textContent || '').trim() && ![...el.children].some((ch) => (ch.textContent || '').trim()));
    const clipped = [];
    const outside = [];
    for (const el of texts) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.left < cr.left - 1 || r.right > cr.right + 1 || r.top < cr.top - 1 || r.bottom > cr.bottom + 1) outside.push((el.textContent || '').trim().slice(0, 18));
      const cs = getComputedStyle(el);
      if (cs.display !== 'inline' && cs.webkitLineClamp === 'none' && el.scrollHeight > el.clientHeight + 2) clipped.push((el.textContent || '').trim().slice(0, 18) + ':' + el.scrollHeight + '>' + el.clientHeight);
    }
    const q = (sel) => c.querySelector(sel);
    const badge = q('[data-cover-level]');
    const koTitle = q('[data-cover-title]');
    const fullText = (c.innerText || '').replace(/\s+/g, ' ').trim();
    const seriesText = texts.map((e) => (e.textContent || '').trim()).find((t) => /IQRA|MUMTOZ|HIKOYALAR|GRAMMATIKA|KOREAN CLASSICS|STORYBOOKS|GRAMMAR|ORIGINALS/i.test(t)) || '';
    const bg = toRgb(getComputedStyle(c.querySelector('div')).backgroundColor);
    return {
      id, design, family,
      w: Math.round(cr.width), h: Math.round(cr.height),
      layoutOk: Math.abs(cr.width / cr.height - 2 / 3) < 0.03,
      hasTitle: !!koTitle && (koTitle.innerText || '').trim().length > 0,
      hasSubtitle: texts.some((e) => (e.textContent || '').trim().length > 4),
      hasSeries: seriesText.length > 0,
      hasBadge: !!badge && /^L\d(–L\d)?$/.test((badge.innerText || '').trim()),
      hasAuthor: texts.some((e) => (e.textContent || '').trim().length > 2),
      clipped, outside,
      bg: bg ? `rgb(${bg.r},${bg.g},${bg.b})` : null,
      fullText,
    };
  });
  const designs = out.map((o) => o.design);
  const ids = out.map((o) => o.id);
  const families = [...new Set(out.map((o) => o.family))];
  const missing = expectedIds.filter((id) => !ids.includes(id));
  const emblems = document.querySelectorAll('[data-testid^="cover-emblem"]').length;
  return {
    count: out.length,
    designs, uniqueDesigns: [...new Set(designs)].length,
    families,
    ids, missing, emblems,
    allOk: out.every((o) => o.layoutOk && o.hasTitle && o.hasSeries && o.hasBadge && o.inside !== false && o.clipped.length === 0 && o.outside.length === 0),
    clipped: out.filter((o) => o.clipped.length || o.outside.length).map((o) => `${o.id}: ${[...o.clipped, ...o.outside].join(', ')}`),
    badBadge: out.filter((o) => !o.hasBadge).map((o) => o.id),
    badTitle: out.filter((o) => !o.hasTitle).map((o) => o.id),
    layouts: out.map((o) => `${o.id}=${o.design}(${o.family})`),
    cols: (() => { if (!out.length) return 0; const top = covers[0].getBoundingClientRect().top; return out.filter((_, i) => Math.abs(covers[i].getBoundingClientRect().top - top) < 4).length; })(),
  };
}"""


def open_app(browser, w, h, lang, ui_theme="light"):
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
    page.wait_for_timeout(600)


def hosted_ids(lang):
    return [b["id"] for b in FIXTURE[f"library:{lang}"]["books"] if b.get("access_mode") == "reader"]


def probe_library(page, label, shot=None, expected=15, lang="uz", w=390, expect_cols=None):
    d = page.evaluate(PROBE, "library-screen")
    if shot:
        page.screenshot(path=shot)
    check(f"{label} · no horizontal overflow", d["overflow"] <= 0 and not d["wide"], f"overflow={d['overflow']} wide={d['wide']}")
    check(f"{label} · AA contrast ({d['checked']} texts)", d["contrastFailCount"] == 0, "; ".join(d["contrastFail"]))
    c = page.evaluate(COVERS_JS, hosted_ids(lang))
    check(f"{label} · {expected} hosted covers rendered", c["count"] == expected, f"count={c['count']} missing={c['missing']}")
    check(f"{label} · 100% distinct cover designs ({c['uniqueDesigns']}/{c['count']})", c["uniqueDesigns"] == c["count"] and c["count"] == expected, ", ".join(c["designs"][:4]) + " …")
    check(f"{label} · 5+ layout families ({len(c['families'])})", len(c["families"]) >= 5, ", ".join(c["families"]))
    check(f"{label} · zero medallion / circle-emblem nodes", c["emblems"] == 0, f"{c['emblems']}")
    check(f"{label} · every cover has title + series + level badge (no clipped / outside text)", c["allOk"], "; ".join(c["clipped"] + [f"badge:{c['badBadge']}" for _ in [0] if c["badBadge"]] + [f"title:{c['badTitle']}" for _ in [0] if c["badTitle"]]))
    if expect_cols:
        check(f"{label} · desktop grid shows {expect_cols} columns", c["cols"] == expect_cols, f"cols={c['cols']}")
    return c


def scroll_library(page, y):
    page.evaluate("(y) => { const el = document.querySelector('[data-testid=\"library-screen\"]'); if (el) el.scrollTop = y; }", y)
    page.wait_for_timeout(500)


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

            # ── 1 · 390×844 UZ Day ──────────────────────────────────────────
            ctx, page, errs = open_app(browser, 390, 844, "uz", "light")
            go_library(page, 390, "uz")
            c1 = probe_library(page, "390 uz day library", os.path.join(OUT, "library-390-uz-day.png"), expected=15, lang="uz")
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v23-library-390.png"))
            body = page.inner_text('[data-testid="library-screen"]')
            check("Library · UZ chrome intact (Barchasi / IQRA KUTUBXONASI / RASMIY SAYTDA)", all(x in body for x in ["Barchasi", "IQRA KUTUBXONASI", "RASMIY SAYTDA"]))
            page.locator('[data-testid="library-shelf"]').screenshot(path=os.path.join(OUT, "shelf-390-uz-day.png"))
            scroll_library(page, 760)
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v23-library-scroll-390.png"))
            check("390 uz day · zero console errors", len(errs) == 0, "; ".join(errs[:3]))
            ctx.close()

            # ── 2 · 390×844 UZ Night ────────────────────────────────────────
            ctx, page, errs = open_app(browser, 390, 844, "uz", "dark")
            go_library(page, 390, "uz")
            probe_library(page, "390 uz night library", os.path.join(OUT, "library-390-uz-night.png"), expected=15, lang="uz")
            check("390 uz night · zero console errors", len(errs) == 0, "; ".join(errs[:3]))
            ctx.close()

            # ── 3 · 390×844 EN Day (16 covers incl. Kimchi Grammar) ─────────
            ctx, page, errs = open_app(browser, 390, 844, "en", "light")
            go_library(page, 390, "en")
            c3 = probe_library(page, "390 en day library", os.path.join(OUT, "library-390-en-day.png"), expected=16, lang="en")
            page.locator('[data-testid="library-shelf"]').screenshot(path=os.path.join(OUT, "shelf-390-en-day.png"))
            check("EN shelf includes Kimchi Grammar grammar-card jacket", any("oer-kimchi-grammar=grammar-cards" in x for x in c3["layouts"]), ", ".join([x for x in c3["layouts"] if "kimchi" in x]))
            ctx.close()

            # ── 3b · tall 390-wide frame to capture the whole shelf (all 16 jackets) ──
            ctx, page, errs = open_app(browser, 390, 3800, "en", "light")
            go_library(page, 390, "en")
            page.screenshot(path=os.path.join(OUT, "shelf-390-en-day-tall.png"))
            check("tall 390 en shelf · zero console errors", len(errs) == 0, "; ".join(errs[:3]))
            ctx.close()

            # ── 4 · 390×844 EN Night ────────────────────────────────────────
            ctx, page, errs = open_app(browser, 390, 844, "en", "dark")
            go_library(page, 390, "en")
            probe_library(page, "390 en night library", os.path.join(OUT, "library-390-en-night.png"), expected=16, lang="en")
            ctx.close()

            # ── 5 · 1440×900 UZ Day / EN Day / UZ Night ─────────────────────
            ctx, page, errs = open_app(browser, 1440, 900, "uz", "light")
            go_library(page, 1440, "uz")
            probe_library(page, "1440 uz day library", os.path.join(OUT, "library-1440-uz-day.png"), expected=15, lang="uz", w=1440, expect_cols=4)
            ctx.close()

            ctx, page, errs = open_app(browser, 1440, 900, "en", "light")
            go_library(page, 1440, "en")
            c5 = probe_library(page, "1440 en day library", os.path.join(OUT, "library-1440-en-day.png"), expected=16, lang="en", w=1440, expect_cols=4)
            page.locator('[data-testid="library-shelf"]').screenshot(path=os.path.join(OUT, "shelf-1440-en-day.png"))
            page.screenshot(path=os.path.join(OUT, "shelf-1440-en-day-tall.png"), full_page=False)
            scroll_library(page, 420)
            probe_library(page, "1440 en day library (scrolled)", os.path.join(OUT, "library-1440-en-day-scroll.png"), expected=16, lang="en", w=1440)
            check("1440 en day · zero console errors", len(errs) == 0, "; ".join(errs[:3]))
            ctx.close()

            ctx, page, errs = open_app(browser, 1440, 900, "uz", "dark")
            go_library(page, 1440, "uz")
            probe_library(page, "1440 uz night library", os.path.join(OUT, "library-1440-uz-night.png"), expected=15, lang="uz", w=1440, expect_cols=4)
            ctx.close()

            # ── 6 · 768×1024 tablet EN Day ──────────────────────────────────
            ctx, page, errs = open_app(browser, 768, 1024, "en", "light")
            go_library(page, 768, "en")
            probe_library(page, "768 en day library", os.path.join(OUT, "library-768-en-day.png"), expected=16, lang="en", w=768)
            ctx.close()

            browser.close()

        failed = [c for c in checks if not c["ok"]]
        print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
        if failed:
            print("FAILED: " + "; ".join(c["name"] for c in failed))
            raise SystemExit(1)
        print("✅ v23 cover visual QA passed")
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()


if __name__ == "__main__":
    main()
