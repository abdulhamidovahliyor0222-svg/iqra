#!/usr/bin/env python3
"""v20 visual + behaviour QA for the Ibrat-inspired Natija / Bugun / Sozlamalar polish.

Runs fully offline: serves the built `dist/` on http://127.0.0.1:4173 and mocks every `/api/*`
request in the browser (throwaway fake learner "Nodira Yusupova", 390×844 Day/Night UZ/EN and
1440×900). Checks per screen:

  · zero horizontal overflow, zero console errors
  · AA contrast on visible text (4.5:1 body / 3:1 large) in both Day and Night
  · new UI copy is fully localised (no Uzbek leaking into EN and vice versa)
  · no clipped labels on the new stat cards / chart / streak strip / settings rows
  · Natija sub-tabs (Ma’lumot | Nishonlar | Sertifikatlar), KIIP breakdown + certificate in certs
  · Bugun Mon–Sun streak strip states and status pill
  · Settings grouped cards, 3-way theme pill (system / light / dark) and red sign-out/delete rows
  · saves screenshots to screenshots/v20/ and the requested downloads/*.png

    python3 scripts/v20-visual-check.py
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
PORT = 4173
BASE = f"http://127.0.0.1:{PORT}/"
OUT = os.path.join(ROOT, "screenshots", "v20")
DOWNLOADS = os.path.normpath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)

KST = ZoneInfo("Asia/Seoul")
checks = []


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def build_state(lang: str, track: str = "kiip"):
    today = datetime.now(KST).date()

    def dk(d):
        return d.isoformat()

    days, xp_days = {}, {}

    def active(d, steps, xp):
        days[dk(d)] = {"done": steps, "target": 80}
        xp_days[dk(d)] = xp

    base4 = ["takrorlash", "yangi", "grammatika", "yozma"]
    # a 5-day run 10–14 days ago → best streak 5
    for i in range(10, 15):
        active(today - timedelta(days=i), base4[:2], 30)
    # this week: Mon Tue done, Wed missed, Thu Fri Sat done, today pending (active ring)
    monday = today - timedelta(days=today.weekday())
    patterns = {
        0: (base4, 50),
        1: (base4[:2], 25),
        3: (base4[:3], 40),
        4: (base4, 55),
        5: (base4, 60),
    }
    for wd in range(today.weekday()):
        if wd in patterns:
            steps, xp = patterns[wd]
            active(monday + timedelta(days=wd), steps, xp)

    now_ms = int(time.time() * 1000)
    responses = []

    def add_resp(skill, n, correct_n, section=None, source="drill", score=None):
        for i in range(n):
            r = {
                "b": round(-0.6 + 0.12 * i, 2),
                "correct": i < correct_n,
                "source": source,
                "skill": skill,
                "at": now_ms - (n - i) * 600_000,
            }
            if section:
                r["section"] = section
            if score is not None:
                r["score"] = score
            responses.append(r)

    add_resp("soz", 12, 10, source="srs")
    add_resp("grammatika", 8, 6)
    add_resp("oqish", 8, 6, section="읽기")
    add_resp("oqish", 8, 5, section="듣기")
    add_resp("madaniyat", 2, 1, section="한국문화")
    add_resp("grammatika", 2, 2, section="쓰기", source="writing", score=72)

    srs = {f"w{i}": {"due": now_ms - 1000, "interval": 3, "reps": 2, "lapses": 0, "ease": 2.5, "last": now_ms - 86400000}
           for i in range(46)}

    state = {
        "version": 1,
        "tier": "standard",
        "script": "latin",
        "startedAt": dk(today - timedelta(days=24)),
        "days": days,
        "srs": srs,
        "responses": responses,
        "mistakes": [
            {"id": "m1", "kind": "grammar", "title_ko": "-고 싶다", "answer_ko": "가고 싶어요", "note_uz": "Xohish ma’nosi", "count": 2, "at": now_ms - 3600000},
            {"id": "m2", "kind": "word", "title_ko": "병원", "answer_ko": "kasalxona", "note_uz": "So‘z", "count": 1, "at": now_ms - 7200000},
            {"id": "m3", "kind": "exam", "title_ko": "듣기 12번", "answer_ko": "③", "note_uz": "Tinglash", "count": 1, "at": now_ms - 9000000},
            {"id": "m4", "kind": "culture", "title_ko": "한국문화", "answer_ko": "②", "note_uz": "Madaniyat", "count": 1, "at": now_ms - 10800000},
        ],
        "traps": {},
        "exams": [{"at": now_ms - 86400000 * 2, "score": 61, "correct": 30, "total": 40, "mode": "cbt", "setId": "set1"}],
        "orals": [{"at": now_ms - 86400000 * 2, "setId": "oralA", "pair": "set1", "read": 4, "answers": [4, 4, 3, 4], "total": 20,
                   "seconds": [30, 45, 40, 35, 30]}],
        "speaks": [
            {"at": now_ms - 86400000, "promptId": "sp1", "scores": {"task": 0.8, "fluency": 0.75, "pron": 0.8, "content": 0.7}, "seconds": 65},
            {"at": now_ms - 3600000 * 5, "promptId": "sp2", "scores": {"task": 0.7, "fluency": 0.7, "pron": 0.75, "content": 0.7}, "seconds": 50},
        ],
        "peeks": {},
        "writing": {},
        "custom": {},
        "seenIntro": True,
        "resume": None,
        "stories": {},
        "bilingual": True,
        "stage": 3,
        "audioRate": 1,
        "engine": "auto",
        "lang": "both",
        "uiLang": lang,
        "track": track,
        "hangul": {"h1": True, "h2": True, "h3": True},
        "videoNotes": {},
        "videoQuiz": {},
        "xp": 580,
        "xpDays": xp_days,
        "day": {"key": dk(today), "cards": 0, "correct": 0, "xp": 0, "quests": []},
        "hints": {"key": dk(today), "daily": 3, "bonus": 2},
        "headStart": True,
        "reminderTime": "20:00",
        "freezes": 1,
        "freezeDays": [],
        "freezeSpent": 0,
        "micro": {},
        "audioDone": {},
        "audioBookmark": None,
        "lastMystery": None,
        "typingBest": 42,
    }
    return state


def mock_api(page_ctx, lang_holder):
    """Every /api/* call is answered locally — no network and no real account."""

    def handler(route):
        req = route.request
        url = req.url
        path = url.split("://", 1)[1].split("/", 1)[1]
        path = "/" + path.split("?")[0]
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
        data = {"ok": True}
        if path == "/api/auth/config":
            data = {"ok": True, "google": True, "kakao": True, "telegram": True, "telegramBotUsername": "iqra_uz_bot",
                    "kakaoEnabled": True, "emailCode": True, "mailProvider": "brevo", "signupVerification": False,
                    "storage": True, "storageQuotaBytes": 1073741824}
        elif path == "/api/auth/me":
            data = {
                "user": {"id": "qa-user", "email": "nodira@example.com", "name": "Nodira Yusupova", "emailVerified": True, "handle": "nodira"},
                "handle": "nodira",
                "referralCode": "NODIRA",
                "referralLink": "https://iqra.useclasspilot.com/?ref=NODIRA",
                "credits": {"freeLimit": 15, "freeUsed": 3, "bonus": 0, "used": 3, "unlimited": False, "remaining": 12,
                            "referralCode": "NODIRA", "referralLink": "https://iqra.useclasspilot.com/?ref=NODIRA", "referralCount": 2},
                "serverUpdatedAt": None,
                "placement": None,
                "engines": ["gemini", "upstage", "openrouter"],
                "telegram": {"linked": True, "notify": True, "botUsername": "iqra_uz_bot"},
                "identities": [
                    {"provider": "google", "email": "nodira@example.com", "displayName": "Nodira Yusupova", "createdAt": now_ms - 86400000 * 20},
                    {"provider": "email", "email": "nodira@example.com", "displayName": "Nodira", "createdAt": now_ms - 86400000 * 20},
                ],
            }
        elif path == "/api/auth/identities":
            data = {"ok": True, "primaryEmail": "nodira@example.com",
                    "identities": [
                        {"provider": "google", "email": "nodira@example.com", "displayName": "Nodira Yusupova", "createdAt": now_ms - 86400000 * 20},
                        {"provider": "email", "email": "nodira@example.com", "displayName": "Nodira", "createdAt": now_ms - 86400000 * 20},
                    ],
                    "available": {"google": True, "kakao": True, "telegram": True, "email": True}}
        elif path == "/api/referral":
            data = {"referralCode": "NODIRA", "referralLink": "https://iqra.useclasspilot.com/?ref=NODIRA", "referralCount": 2,
                    "bonusPerFriend": 25, "handle": "nodira",
                    "credits": {"freeLimit": 15, "freeUsed": 3, "bonus": 0, "used": 3, "unlimited": False, "remaining": 12,
                                "referralCode": "NODIRA", "referralLink": "https://iqra.useclasspilot.com/?ref=NODIRA", "referralCount": 2}}
        elif path == "/api/social/blocks":
            data = {"ok": True, "blocked": []}
        elif path == "/api/vault/keys":
            data = {"keys": []}
        elif path == "/api/files":
            data = {"files": [], "usedBytes": 0, "quotaBytes": 1073741824}
        elif path == "/api/certificates" and req.method == "GET":
            data = {"ok": True, "certificates": [{
                "id": "cert-1", "recipientName": "Nodira Yusupova", "recipientHandle": "@nodira", "examType": "KIIP",
                "title": "KIIP 100 ballik sinov · yozma + og‘zaki", "score": 81, "maxScore": 100, "levelLabel": "한국사회이해",
                "issuedAt": now_ms - 86400000 * 2, "verifyUrl": "https://iqra.useclasspilot.com/cert/cert-1",
            }]}
        elif path == "/api/sync":
            if req.method == "POST":
                data = {"ok": True, "updatedAt": now_ms, "bytes": 1200}
            else:
                data = {"ok": True, "state": None, "updatedAt": None}
        route.fulfill(status=200, headers=cors, body=json.dumps(data))

    page_ctx.route("**/api/**", handler)


PROBE_JS = r"""() => {
  const out = {};
  const vw = window.innerWidth, vh = window.innerHeight;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  out.overflow = Math.max(0, document.documentElement.scrollWidth - vw);
  // any element wider than the viewport?
  const wide = [];
  for (const el of document.querySelectorAll('main *, [data-testid="settings"] *')) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width > vw + 1 && !el.closest('[aria-hidden="true"]')) wide.push((el.getAttribute('data-testid') || el.tagName) + ':' + Math.round(r.width));
  }
  out.wideEls = [...new Set(wide)].slice(0, 8);

  // clipped labels that must never truncate (new UI)
  const mustFit = [
    '[data-testid^="stat-"] .t-caption',
    '[data-testid="stat-study-time"] .num',
    '[data-testid="stat-exercises"] .num',
    '[data-testid="stat-streak"] .num',
    '[data-testid="stat-best-streak"] .num',
    '[data-testid="weekly-xp-chart"] h2',
    '[data-testid="streak-status"]',
    '[data-testid="profile-name"]',
    '[data-testid="profile-handle"]',
    '[data-testid^="settings-group-"] h2',
    '[data-testid^="settings-accordion-"] .t-body',
  ];
  const clipped = [];
  for (const sel of mustFit) {
    for (const el of document.querySelectorAll(sel)) {
      if (!vis(el)) continue;
      if (el.scrollWidth > el.clientWidth + 1) clipped.push(sel + ' :: ' + (el.textContent || '').trim().slice(0, 30));
    }
  }
  out.clipped = [...new Set(clipped)].slice(0, 10);

  // theme / lang
  out.theme = document.documentElement.dataset.theme;
  out.lang = document.documentElement.lang;

  // contrast of visible text vs effective background
  const toRgb = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const effBg = (el) => {
    let node = el, r = null;
    while (node && node !== document.documentElement.parentNode) {
      const cs = getComputedStyle(node);
      if (/gradient|url\(/.test(cs.backgroundImage || '')) return null;
      const c = toRgb(cs.backgroundColor);
      if (c && c.a > 0.01) {
        if (!r) r = { r: c.r, g: c.g, b: c.b, a: c.a };
        else {
          const a = c.a + r.a * (1 - c.a);
          r = { r: (c.r * c.a + r.r * r.a * (1 - c.a)) / a, g: (c.g * c.a + r.g * r.a * (1 - c.a)) / a, b: (c.b * c.a + r.b * r.a * (1 - c.a)) / a, a };
        }
        if (r.a > 0.95) return r;
      }
      node = node.parentElement;
    }
    return r || { r: 255, g: 255, b: 255, a: 1 };
  };
  const contrastFail = [];
  let textChecked = 0;
  const seen = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = tw.nextNode())) {
    const t = (n.textContent || '').trim();
    if (t.length < 2) continue;
    const el = n.parentElement;
    if (!el || !vis(el) || el.closest('script,style,[aria-hidden="true"],.sr-only,button.btn-primary,[class*="text-white"]')) continue;
    if (el.closest('[data-testid="settings"]') && el.getBoundingClientRect().bottom > vh) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.opacity) < 0.5) continue;
    const fg = toRgb(s.color); if (!fg) continue;
    const bg = effBg(el); if (!bg) continue;
    const f = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const L1 = lum(f), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize); const weight = parseInt(s.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    textChecked++;
    if (ratio < need - 0.02) {
      const key = `${el.tagName}:${t.slice(0, 24)}:${Math.round(ratio * 100)}`;
      if (!seen.has(key)) { seen.add(key); contrastFail.push(`${key} = ${ratio.toFixed(2)}:1 (need ${need})`); }
    }
  }
  out.textChecked = textChecked;
  out.contrastFails = contrastFail.slice(0, 12);
  out.contrastFailCount = contrastFail.length;
  return out;
}
"""


def open_app(browser, w, h, lang, theme, track="kiip", scheme="light"):
    ctx = browser.new_context(viewport={"width": w, "height": h}, timezone_id="Asia/Seoul", color_scheme=scheme,
                              locale="uz-UZ" if lang == "uz" else "en-US")
    state = build_state(lang, track)
    ctx.add_init_script(
        "(() => {"
        f"localStorage.setItem('kiip-uz.token.v1', 'qa-token');"
        f"localStorage.setItem('kiip-uz.p2.v1', {json.dumps(json.dumps(state))});"
        f"localStorage.setItem('kiip-uz.theme.v2', '{theme}');"
        "})()"
    )
    mock_api(ctx, lang)
    page = ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_selector('[data-testid="primary-cta"]', timeout=15000)
    page.wait_for_timeout(600)
    return ctx, page, errs


def go_natija(page, w):
    if w < 768:
        page.locator('[data-testid="tab-natija"]').click()
    else:
        # Sidebar order: Bugun, Mashq, Sinov, Natija, Jamoa — the label is translated in EN
        page.locator('[data-testid="sidebar"] nav button').nth(3).click()
    page.wait_for_selector('[data-testid="natija-profile"]', timeout=8000)
    page.wait_for_timeout(500)


def open_settings(page, w):
    if w < 768:
        page.locator('[data-testid="open-settings"]').first.click()
    else:
        page.locator('[data-testid="sidebar-profile"]').first.click()
    page.wait_for_selector('[data-testid="settings"]', timeout=8000)
    page.wait_for_timeout(500)


def probe(page, label, shot=None):
    d = page.evaluate(PROBE_JS)
    if shot:
        page.screenshot(path=shot)
    check(f"{label} · no horizontal overflow", d["overflow"] <= 0 and not d["wideEls"], f"overflow={d['overflow']} wide={d['wideEls']}")
    check(f"{label} · no clipped new-UI labels", not d["clipped"], "; ".join(d["clipped"]))
    check(f"{label} · AA contrast ({d['textChecked']} texts, theme {d['theme']})", d["contrastFailCount"] == 0, "; ".join(d["contrastFails"]))
    return d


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

            # ── main deliverable screenshots: 390×844, UZ, Day ──────────────
            ctx, page, errs = open_app(browser, 390, 844, "uz", "light")
            d = probe(page, "390 uz light bugun", os.path.join(OUT, "bugun-390-uz-day.png"))
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-ibrat-bugun-390.png"))
            # streak strip states: current week Mon..Sun, today pending
            states = page.eval_on_selector_all('[data-testid^="streak-day-"]', "els => els.map(e => ({s: e.dataset.state, t: e.dataset.today, txt: e.innerText.replace(/\\n/g,' ')}))")
            check("Bugun · 7-day Mon–Sun strip", len(states) == 7, json.dumps(states, ensure_ascii=False))
            check("Bugun · today is the active ring", states and states[-1]["t"] == "true" and states[-1]["s"] == "today", json.dumps(states[-1] if states else None, ensure_ascii=False))
            check("Bugun · completed days marked done, missed day marked missed",
                  [s["s"] for s in states] == ["done", "done", "missed", "done", "done", "done", "today"], str([s["s"] for s in states]))
            status = page.locator('[data-testid="streak-status"]').inner_text()
            check("Bugun · UZ streak status pill", status.strip() == "Streakni davom ettiring", status)
            check("Bugun · UZ weekday labels Du..Ya", "Du" in states[0]["txt"] and "Ya" in states[6]["txt"], states[0]["txt"] + " / " + states[6]["txt"])

            go_natija(page, 390)
            d = probe(page, "390 uz light natija", os.path.join(OUT, "natija-390-uz-day.png"))
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-ibrat-natija-390.png"))
            body = page.inner_text('[data-testid="natija-overview"]')
            check("Natija · UZ stat labels", all(x in body for x in ["O‘qish vaqti", "Mashqlar", "Ketma-ketlik", "Rekord"]), body[:160].replace("\n", " | "))
            check("Natija · UZ weekly chart", "Haftalik natija" in body and "Kunma-kun yig‘ilgan XP" in body)
            tabs_txt = page.inner_text('[data-testid="natija-tabs"]')
            check("Natija · UZ sub-tabs", all(x in tabs_txt for x in ["Ma’lumot", "Nishonlar", "Sertifikatlar"]), tabs_txt.replace("\n", " | "))
            stats_num = page.eval_on_selector_all('[data-testid^="stat-"]', "els => els.map(e => e.innerText.replace(/\\n/g, ' '))")
            print("   stats:", stats_num)
            check("Natija · stat grid has real values (exercises 40, streak 3, best 5)", any("40" in x for x in stats_num) and any("3" in x for x in stats_num) and any("5" in x for x in stats_num), json.dumps(stats_num, ensure_ascii=False))
            xp_pts = page.eval_on_selector('[data-testid="weekly-xp-chart"] [role="img"] svg polyline', "el => el.getAttribute('points')")
            check("Natija · weekly XP polyline has 7 points", len(xp_pts.split(" ")) == 7, xp_pts)
            check("Natija · weekly total is real (50+25+40+55+60=230)", "230 XP" in page.inner_text('[data-testid="weekly-xp-chart"]'), page.inner_text('[data-testid="weekly-xp-total"]'))
            # scroll to chart and screenshot it too
            page.locator('[data-testid="weekly-xp-chart"]').scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            page.screenshot(path=os.path.join(OUT, "natija-390-uz-day-chart.png"))
            probe(page, "390 uz light natija (chart in view)")
            # badges tab
            page.locator('[data-testid="natija-tab-badges"]').click()
            page.wait_for_timeout(350)
            check("Natija · Badges tab renders badges", page.locator('[data-testid="natija-trophies"]').count() == 1 and page.locator('[data-testid^="badge-"]').count() >= 4)
            page.screenshot(path=os.path.join(OUT, "natija-390-uz-day-badges.png"))
            # certificates tab
            page.locator('[data-testid="natija-tab-certs"]').click()
            page.wait_for_timeout(350)
            cert_body = page.inner_text('[data-testid="natija-certs-tab"]')
            check("Natija · Certificates tab shows QR cert + KIIP 100-pt breakdown",
                  page.locator('[data-testid="natija-certificates"]').count() == 1 and page.locator('[data-testid="kiip-score-card"]').count() == 1 and page.locator('[data-testid="kiip-result-card"]').count() == 1 and "81 / 100" in cert_body or "81" in cert_body,
                  cert_body[:200].replace("\n", " | "))
            page.screenshot(path=os.path.join(OUT, "natija-390-uz-day-certs.png"))
            probe(page, "390 uz light natija (certs)")

            open_settings(page, 390)
            d = probe(page, "390 uz light settings", os.path.join(OUT, "settings-390-uz-day.png"))
            page.screenshot(path=os.path.join(DOWNLOADS, "iqra-ibrat-settings-390.png"))
            sbody = page.inner_text('[data-testid="settings"]')
            check("Settings · UZ grouped cards", all(x in sbody for x in ["Profil", "Sozlamalar", "Hisob & Xavfsizlik"]))
            title_fit = page.eval_on_selector_all('[data-testid^="settings-accordion-"] span.t-body', "els => els.map(e => ({t: (e.textContent||'').trim(), sw: e.scrollWidth, cw: e.clientWidth}))")
            clipped_titles = [x["t"] for x in title_fit if x["sw"] > x["cw"] + 1]
            check("Settings · every row title fits on one line (no ellipsis)", bool(title_fit) and not clipped_titles, str(title_fit))
            check("Settings · UZ title Sozlamalar", page.inner_text('[data-testid="settings-title"]').strip() == "Sozlamalar")
            theme_txt = page.inner_text('[data-testid="settings-theme"]')
            check("Settings · UZ 3-way theme pill Avto | Kun | Tun", all(x in theme_txt for x in ["Avto", "Kun", "Tun"]), theme_txt.replace("\n", " | "))
            check("Settings · red rows Hisobdan chiqish / Hisobni o‘chirish", page.locator('[data-testid="settings-signout"]').count() == 1 and page.locator('[data-testid="settings-delete"]').count() == 1 and "Hisobdan chiqish" in sbody and "Hisobni o‘chirish" in sbody)
            # scroll to the theme block & bottom rows
            page.locator('[data-testid="settings-theme-block"]').scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            page.screenshot(path=os.path.join(OUT, "settings-390-uz-day-theme.png"))
            probe(page, "390 uz light settings (theme block)")
            page.locator('[data-testid="settings-delete"]').scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            page.screenshot(path=os.path.join(OUT, "settings-390-uz-day-bottom.png"))
            probe(page, "390 uz light settings (bottom rows)")
            page.locator('[data-testid="settings-delete"]').click()
            page.wait_for_timeout(350)
            check("Settings · red delete row opens the confirm panel (disabled until email typed)",
                  page.locator('[data-testid="settings-delete-panel"]').count() == 1
                  and page.locator('[data-testid="settings-delete-confirm"]').is_disabled())
            probe(page, "390 uz light settings (delete panel)", os.path.join(OUT, "settings-390-uz-day-delete.png"))
            page.locator('[data-testid="settings-delete-panel"] button').first.click()
            page.wait_for_timeout(350)
            # accordions open in place
            page.locator('[data-testid="settings-accordion-til"]').scroll_into_view_if_needed()
            page.locator('[data-testid="settings-accordion-til"]').click()
            page.wait_for_timeout(400)
            check("Settings · accordion 'til' opens", page.locator('[data-testid="settings-section-til"]').get_attribute("data-open") == "true" and page.locator('[data-testid="settings-tier-standard"]').count() == 1)
            probe(page, "390 uz light settings (til open)")
            page.locator('[data-testid="settings-accordion-ulanish"]').scroll_into_view_if_needed()
            page.locator('[data-testid="settings-accordion-ulanish"]').click()
            page.wait_for_timeout(400)
            check("Settings · Linked accounts accordion opens", page.locator('[data-testid="identities-list"]').count() == 1 and page.locator('[data-testid="identity-row-google"]').count() == 1)
            probe(page, "390 uz light settings (ulanish open)")
            # theme pill works: dark -> light -> system
            page.locator('[data-testid="settings-theme-dark"]').scroll_into_view_if_needed()
            page.locator('[data-testid="settings-theme-dark"]').click()
            page.wait_for_timeout(700)
            check("Settings · theme pill switches to dark", page.evaluate("document.documentElement.dataset.theme") == "dark")
            page.locator('[data-testid="settings-theme-light"]').click()
            page.wait_for_timeout(700)
            check("Settings · theme pill switches to light", page.evaluate("document.documentElement.dataset.theme") == "light")
            page.locator('[data-testid="settings-theme-system"]').click()
            page.wait_for_timeout(700)
            check("Settings · theme pill system follows the device (light)", page.evaluate("document.documentElement.dataset.theme") == "light")
            check("390 uz light · no console errors", not errs, "; ".join(errs[:3]))
            ctx.close()

            # ── Night 390 + EN 390 matrix ───────────────────────────────────
            for theme, lang in (("dark", "uz"), ("light", "en"), ("dark", "en")):
                tag = f"390-{lang}-{theme}"
                ctx, page, errs = open_app(browser, 390, 844, lang, theme)
                probe(page, f"{tag} bugun", os.path.join(OUT, f"bugun-{tag}.png"))
                ws = page.locator('[data-testid="streak-status"]').inner_text()
                if lang == "en":
                    check(f"{tag} · EN streak pill", ws.strip() in ("Keep your streak going", "Start your streak today", "Today done — streak continues"), ws)
                    labels_txt = page.inner_text('[data-testid="weekly-streak"]')
                    check(f"{tag} · EN weekday labels Mon..Sun", "Mon" in labels_txt and "Sun" in labels_txt, labels_txt.replace("\n", " | ")[:120])
                else:
                    check(f"{tag} · UZ streak pill", ws.strip() == "Streakni davom ettiring", ws)
                go_natija(page, 390)
                probe(page, f"{tag} natija", os.path.join(OUT, f"natija-{tag}.png"))
                nd = page.inner_text('[data-testid="natija-overview"]')
                if lang == "en":
                    hdr_sub = page.evaluate("() => document.querySelector('main header p.t-secondary')?.textContent || ''")
                    check(f"{tag} · EN Natija header subline translated", "sinov" not in hdr_sub and "to‘g‘ri" not in hdr_sub, hdr_sub)
                    check(f"{tag} · EN stat labels", all(x in nd for x in ["Study time", "Exercises", "Streak", "Best streak"]), nd[:120].replace("\n", " | "))
                    check(f"{tag} · EN weekly chart", "Weekly XP" in nd and "XP accumulated day by day" in nd)
                    check(f"{tag} · no Uzbek leak in Natija overview", not any(x in nd for x in ["O‘qish vaqti", "Mashqlar", "Ketma-ketlik", "Rekord", "Haftalik natija", "Kunma-kun"]) and not any(x in nd for x in ["javob", "xato", "daftar"]), "")
                    tb = page.inner_text('[data-testid="natija-tabs"]')
                    check(f"{tag} · EN sub-tabs", all(x in tb for x in ["Overview", "Badges", "Certificates"]), tb.replace("\n", " | "))
                    page.locator('[data-testid="natija-tab-certs"]').click()
                    page.wait_for_timeout(350)
                    probe(page, f"{tag} natija certs", os.path.join(OUT, f"natija-{tag}-certs.png"))
                else:
                    check(f"{tag} · UZ natija stat labels", all(x in nd for x in ["O‘qish vaqti", "Mashqlar", "Ketma-ketlik", "Rekord"]))
                open_settings(page, 390)
                probe(page, f"{tag} settings", os.path.join(OUT, f"settings-{tag}.png"))
                sb = page.inner_text('[data-testid="settings"]')
                if lang == "en":
                    check(f"{tag} · EN settings groups", all(x in sb for x in ["Profile", "Settings", "Account & Security"]) and page.inner_text('[data-testid="settings-title"]').strip() == "Settings")
                    check(f"{tag} · EN theme pill Auto | Day | Night", all(x in page.inner_text('[data-testid="settings-theme"]') for x in ["Auto", "Day", "Night"]))
                    check(f"{tag} · EN red rows Sign out / Delete account", "Sign out" in sb and "Delete account" in sb and not any(x in sb for x in ["Hisobdan chiqish", "Hisobni o‘chirish", "Sozlamalar"]))
                else:
                    check(f"{tag} · UZ settings groups", all(x in sb for x in ["Profil", "Sozlamalar", "Hisob & Xavfsizlik"]))
                page.locator('[data-testid="settings-theme-block"]').scroll_into_view_if_needed()
                page.wait_for_timeout(250)
                probe(page, f"{tag} settings theme block", os.path.join(OUT, f"settings-{tag}-theme.png"))
                check(f"{tag} · no console errors", not errs, "; ".join(errs[:3]))
                ctx.close()

            # ── desktop 1440×900 ────────────────────────────────────────────
            for theme, lang in (("light", "uz"), ("dark", "uz"), ("dark", "en")):
                tag = f"1440-{lang}-{theme}"
                ctx, page, errs = open_app(browser, 1440, 900, lang, theme)
                probe(page, f"{tag} bugun", os.path.join(OUT, f"bugun-{tag}.png"))
                go_natija(page, 1440)
                probe(page, f"{tag} natija", os.path.join(OUT, f"natija-{tag}.png"))
                page.locator('[data-testid="weekly-xp-chart"]').scroll_into_view_if_needed()
                page.wait_for_timeout(250)
                probe(page, f"{tag} natija chart", os.path.join(OUT, f"natija-{tag}-chart.png"))
                open_settings(page, 1440)
                probe(page, f"{tag} settings", os.path.join(OUT, f"settings-{tag}.png"))
                page.locator('[data-testid="settings-theme-block"]').scroll_into_view_if_needed()
                page.wait_for_timeout(250)
                page.screenshot(path=os.path.join(OUT, f"settings-{tag}-theme.png"))
                probe(page, f"{tag} settings theme block")
                page.locator('[data-testid="settings-delete"]').scroll_into_view_if_needed()
                page.wait_for_timeout(250)
                page.screenshot(path=os.path.join(OUT, f"settings-{tag}-bottom.png"))
                probe(page, f"{tag} settings bottom")
                check(f"{tag} · no console errors", not errs, "; ".join(errs[:3]))
                ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    report = {"checks": checks, "pass": sum(1 for c in checks if c["ok"]), "fail": sum(1 for c in checks if not c["ok"])}
    with open(os.path.join(OUT, "qa-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"\n{report['pass']} passed, {report['fail']} failed")
    sys.exit(0 if report["fail"] == 0 else 1)


if __name__ == "__main__":
    main()
