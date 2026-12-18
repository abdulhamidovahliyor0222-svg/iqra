#!/usr/bin/env python3
"""Walk every screen of Iqra and collect the text it renders.

    python3 scripts/i18n-scan.py --mode inventory --phase landing
    python3 scripts/i18n-scan.py --mode leaks     --phase all

`inventory` is run while the app is in Uzbek: it lists what has to be translated.
`leaks` is run with the interface switched to English: it lists what is still Uzbek after the
dictionary pass, which is the only honest measure of "100% coverage".

Phases exist because a full walk takes longer than one shell call: each run merges its screens into
the JSON file at `--out`, so `--phase all` on a fast machine and one phase per call end up identical.

Both modes use throwaway accounts created in D1 (wrangler) and a local `vite preview` of the current
build, so nothing here touches a real account.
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
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
PORT = int(os.environ.get("PREVIEW_PORT", "4173"))
BASE = f"http://127.0.0.1:{PORT}/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")

HANGUL = re.compile(r"[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]")
LATIN = re.compile(r"[A-Za-z]")
UZ_MARK = re.compile(r"[‘’ʻʼ`]|o'|g'|O'|G'")
UZ_WORDS = re.compile(
    r"\b(va|uchun|bilan|emas|bor|yo'q|kerak|karta|kartalar|savol|savollar|dars|darslar|so'z|so'zlar|"
    r"mashq|mashqlar|bugun|kun|kunlik|ball|javob|to'g'ri|xato|xatolar|imtihon|natija|natijalar|sinov|"
    r"reja|yangi|takrorlash|takror|keyingi|boshlash|davom|yopish|orqaga|kirish|bosing|tanlang|holat|"
    r"sozlama|sozlamalar|hisob|profil|yordam|haqida|til|tuni|kunduzgi|barchasi|hozir|keyin|avval|"
    r"mumkin|qanday|nima|qaysi|qancha|yana|faqat|barcha|o'z|o'zingiz|siz|sizning|men|mening)\b",
    re.IGNORECASE,
)

PHASES = ["landing", "auth", "onboarding", "bugun", "practice", "exam", "results", "settings", "agent"]


def tool_env():
    env = dict(os.environ)
    env["PATH"] = NODE + ":" + env.get("PATH", "/usr/bin:/bin")
    return env


def d1(sql: str):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=ROOT,
        capture_output=True,
        text=True,
        env=tool_env(),
    )
    if out.returncode != 0:
        raise SystemExit(f"d1 failed: {out.stdout[-400:]} {out.stderr[-400:]}")
    start = out.stdout.find("[")
    return json.loads(out.stdout[start:])


def make_user(tag: str, with_placement: bool):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    session_id = hashlib.sha256(token.encode()).hexdigest()
    uid = f"i18n{tag}-" + secrets.token_hex(5)
    email = f"i18n{tag}-{now}-{secrets.token_hex(2)}@iqra-test.local"
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','I18N Check','.{uid[5:15]}','',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{session_id}','{uid}',{now + 7200000},{now});")
    if with_placement:
        d1(
            "INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) "
            f"VALUES ('{uid}',2,55,'standard','[]',{now});"
        )
    return {"uid": uid, "email": email, "token": token}


def drop_user(user):
    for sql in (
        f"DELETE FROM sessions WHERE user_id='{user['uid']}';",
        f"DELETE FROM placements WHERE user_id='{user['uid']}';",
        f"DELETE FROM users WHERE id='{user['uid']}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


COLLECT = """
() => {
  const out = new Set();
  const push = (s) => {
    const t = (s || '').replace(/\\s+/g, ' ').trim();
    if (t.length >= 2) out.add(t);
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n = walker.nextNode();
  while (n) { push(n.nodeValue); n = walker.nextNode(); }
  for (const el of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]')) {
    for (const a of ['placeholder', 'aria-label', 'title', 'alt']) {
      const v = el.getAttribute(a);
      if (v) push(v);
    }
  }
  push(document.title);
  return [...out];
}
"""


class Scan:
    def __init__(self, mode, out_path, phase):
        self.mode = mode
        self.out_path = out_path
        self.phase = phase
        self.seen = {}
        self.console = []
        self.load()

    def load(self):
        try:
            with open(self.out_path) as fh:
                data = json.load(fh)
            for label, rows in data.get("labels", {}).items():
                self.seen[label] = set(rows)
            self.console = data.get("console", [])
        except Exception:
            pass

    def save(self):
        kept = {}
        for label, strings in self.seen.items():
            kept[label] = sorted(set(strings))
        total = sum(len(v) for v in kept.values())
        with open(self.out_path, "w") as fh:
            json.dump({"labels": kept, "console": self.console[:80]}, fh, ensure_ascii=False, indent=1)
        print(f"{self.mode}: {total} strings on {len(kept)} screens → {self.out_path}")

    def set_lang(self, page, lang):
        """Open the app in the interface language this run is measuring."""
        page.evaluate(
            "lang => { const k = 'kiip-uz.p2.v1'; let s = {}; try { s = JSON.parse(localStorage.getItem(k) || '{}') } catch (e) {} ;"
            " s.version = 1; s.uiLang = lang; localStorage.setItem(k, JSON.stringify(s)); }",
            lang,
        )

    def capture(self, page, label):
        try:
            page.wait_for_timeout(260)
            strings = page.evaluate(COLLECT)
        except Exception as e:
            print(f"  ! {label}: {str(e)[:90]}")
            return
        bucket = self.seen.setdefault(label, set())
        for s in strings:
            if self.mode == "inventory":
                if not LATIN.search(s):
                    continue
                bucket.add(s[:400])
            else:
                if HANGUL.search(s) and not UZ_MARK.search(s):
                    continue
                if UZ_MARK.search(s) or UZ_WORDS.search(s):
                    bucket.add(s[:400])

    def try_click(self, page, selector, label, expect=400, timeout=3500):
        try:
            page.locator(selector).first.click(timeout=timeout)
            if expect:
                page.wait_for_timeout(expect)
            return True
        except Exception:
            print(f"  · could not open {label}")
            return False

    def go_back(self, page):
        for selector in ('[data-testid="back"]', '[aria-label="Orqaga"]', '[data-testid="close"]'):
            try:
                page.locator(selector).first.click(timeout=1500)
                page.wait_for_timeout(400)
                return True
            except Exception:
                continue
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        return False

    def scroll_page(self, page, selectors, steps=10):
        for sel in selectors:
            try:
                page.eval_on_selector(
                    sel,
                    "(el, steps) => { el.scrollTop = 0; for (let i = 0; i <= steps; i++) el.scrollTop = (el.scrollHeight * i) / steps; }",
                    steps,
                )
            except Exception:
                pass

    def wheel(self, page, label, times=8, step=620):
        for _ in range(times):
            page.mouse.wheel(0, step)
            page.wait_for_timeout(120)
            self.capture(page, label)

    # ── phases ────────────────────────────────────────────────────────────────

    def landing(self, browser):
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(900)
        page.evaluate("localStorage.clear()")
        if self.mode == "leaks":
            self.set_lang(page, "en")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(900)
        for _ in range(12):
            page.mouse.wheel(0, 780)
            page.wait_for_timeout(120)
            self.capture(page, "landing")
        self.scroll_page(page, ["#landing-scroll"], 12)
        self.capture(page, "landing")
        if self.try_click(page, '[data-testid="landing-install"]', "install modal", 500):
            self.capture(page, "install-modal")
            for g in ["install-guide-ios", "install-guide-android", "install-guide-mac", "install-guide-desktop"]:
                self.try_click(page, f'[data-testid="{g}"]', g, 220)
                self.capture(page, "install-modal")
            self.try_click(page, '[data-testid="install-close"]', "install close", 250)
        ctx.close()
        for key in ["privacy", "terms", "about", "contact", "certificate", "storage"]:
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844})
                p = ctx.new_page()
                p.goto(BASE, wait_until="domcontentloaded")
                if self.mode == "leaks":
                    self.set_lang(p, "en")
                p.goto(f"{BASE}?legal={key}", wait_until="domcontentloaded")
                p.wait_for_timeout(900)
                self.capture(p, "legal:" + key)
                for _ in range(8):
                    p.mouse.wheel(0, 700)
                    p.wait_for_timeout(110)
                    self.capture(p, "legal:" + key)
                ctx.close()
            except Exception:
                pass

    def auth(self, browser):
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(800)
        page.evaluate("localStorage.clear()")
        if self.mode == "leaks":
            self.set_lang(page, "en")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(800)
        if self.try_click(page, '[data-testid="landing-start"]', "signup", 800):
            self.capture(page, "auth-signup")
            self.try_click(page, '[data-testid="password-toggle"]', "password toggle", 150)
            self.capture(page, "auth-signup")
            self.wheel(page, "auth-signup", 4)
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_timeout(700)
        if self.try_click(page, '[data-testid="landing-signin"]', "signin", 800):
            self.capture(page, "auth-signin")
        # the 6-digit email-code screen
        try:
            page.get_by_text("Kod", exact=False).first.click(timeout=1500)
            page.wait_for_timeout(600)
            self.capture(page, "auth-code")
        except Exception:
            print("  · could not open email code")
        ctx.close()

    def onboarding(self, browser):
        user = make_user("on", with_placement=False)
        try:
            ctx = browser.new_context(viewport={"width": 390, "height": 844})
            page = ctx.new_page()
            page.goto(BASE, wait_until="domcontentloaded")
            page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(user['token'])})")
            page.evaluate("localStorage.removeItem('kiip-uz.p2.v1')")
            if self.mode == "leaks":
                self.set_lang(page, "en")
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(2200)
            self.capture(page, "onboarding-intro")
            self.wheel(page, "onboarding-intro", 4)
            if self.try_click(page, '[data-testid="onboarding-start"]', "onboarding start", 400):
                self.capture(page, "onboarding-question")
            for _ in range(30):
                if not self.try_click(page, '[data-testid="onboarding-option"]', "option", 160):
                    break
                self.capture(page, "onboarding-question")
                self.try_click(page, '[data-testid="onboarding-next"]', "next", 200)
                self.capture(page, "onboarding-question")
            self.capture(page, "onboarding-result")
            self.wheel(page, "onboarding-result", 6)
            ctx.close()
        finally:
            drop_user(user)

    def app_page(self, browser, user, fn):
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        page.on("console", lambda m: self.console.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: self.console.append(str(e)))
        page.goto(BASE, wait_until="domcontentloaded")
        page.evaluate(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(user['token'])})")
        page.evaluate("localStorage.removeItem('kiip-uz.p2.v1')")
        if self.mode == "leaks":
            self.set_lang(page, "en")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(2400)
        try:
            fn(page)
        finally:
            ctx.close()

    def open_tab(self, page, name, label):
        self.try_click(page, f'[data-testid="tab-{name}"]', label, 600)
        self.wheel(page, label, 8)
        self.scroll_page(page, ["#main"], 10)
        self.capture(page, label)

    def bugun(self, browser):
        user = make_user("b", with_placement=True)
        try:
            def run(page):
                self.capture(page, "bugun")
                self.wheel(page, "bugun", 10)
                self.scroll_page(page, ["#main"], 0)
                for tier in ["core", "standard", "full"]:
                    self.try_click(page, f'[data-testid="seg-tier-{tier}"]', f"tier {tier}", 200)
                    self.capture(page, "bugun")
                self.try_click(page, '[data-testid="story-ring"]', "story viewer", 450)
                self.capture(page, "story")
                self.try_click(page, '[data-testid="story-close"]', "story close", 200)
                self.try_click(page, '[data-testid="unit-path"]', "unit sheet", 400)
                self.capture(page, "unit")
                page.keyboard.press("Escape")
                self.try_click(page, '[data-testid="hint-pill"]', "hint", 250)
                self.capture(page, "bugun")
                self.try_click(page, '[data-testid="open-settings"]', "settings open", 400)
                page.keyboard.press("Escape")
            self.app_page(browser, user, run)
        finally:
            drop_user(user)

    def practice(self, browser):
        user = make_user("p", with_placement=True)
        try:
            def run(page):
                for route, label in [
                    ("sozlar", "sozlar"),
                    ("grammatika", "grammatika"),
                    ("oqish", "oqish"),
                    ("gapirish", "gapirish"),
                    ("xatolar", "xatolar"),
                ]:
                    if self.try_click(page, f'[data-testid="step-{route}"]', label, 750):
                        self.capture(page, label)
                        self.wheel(page, label, 5)
                        # a card flip / a hint spend shows more of the screen's language
                        for probe in ["sozlar-flip", "hint-spend", "grammar-hint", "oqish-hint"]:
                            self.try_click(page, f'[data-testid="{probe}"]', probe, 250)
                            self.capture(page, label)
                        self.go_back(page)
                self.open_tab(page, "mashq", "mashq")
                self.try_click(page, '[data-testid="seg-material-tab-varaq"]', "varaqlar", 400)
                self.capture(page, "materiallar")
                self.try_click(page, '[data-testid="seg-material-tab-video"]', "videos", 400)
                self.capture(page, "materiallar")
                self.try_click(page, '[data-testid="material-open"]', "video sheet", 700)
                self.capture(page, "video-sheet")
            self.app_page(browser, user, run)
        finally:
            drop_user(user)

    def exam(self, browser):
        user = make_user("e", with_placement=True)
        try:
            def run(page):
                self.open_tab(page, "sinov", "sinov")
                self.wheel(page, "sinov", 8)
                for probe in ["exam-start", "sinov-start", "start-written", "start-oral", "start-topik"]:
                    if self.try_click(page, f'[data-testid="{probe}"]', probe, 900):
                        self.capture(page, "exam-running")
                        self.wheel(page, "exam-running", 4)
                        for _ in range(3):
                            self.try_click(page, '[data-testid="exam-next"]', "exam next", 300)
                            self.capture(page, "exam-running")
                        break
            self.app_page(browser, user, run)
        finally:
            drop_user(user)

    def results(self, browser):
        user = make_user("r", with_placement=True)
        try:
            def run(page):
                self.open_tab(page, "natija", "natija")
                self.wheel(page, "natija", 8)
                for probe in ["natija-cert", "issue-kiip-cert", "natija-settings"]:
                    self.try_click(page, f'[data-testid="{probe}"]', probe, 600)
                    self.capture(page, "natija")
                self.open_tab(page, "jamoa", "jamoa")
                self.try_click(page, '[data-testid="post-compose"]', "compose", 400)
                self.capture(page, "jamoa")
            self.app_page(browser, user, run)
        finally:
            drop_user(user)

    def settings(self, browser):
        user = make_user("s", with_placement=True)
        try:
            def run(page):
                self.try_click(page, '[data-testid="open-settings"]', "settings", 700)
                self.capture(page, "settings")
                for _ in range(16):
                    page.mouse.wheel(0, 560)
                    page.wait_for_timeout(120)
                    self.capture(page, "settings")
                self.scroll_page(page, ["[data-testid='settings']"], 16)
                self.capture(page, "settings")
                for f in ["settings-name-edit", "settings-handle-input", "settings-key-input", "settings-delete", "settings-upload"]:
                    self.try_click(page, f'[data-testid="{f}"]', f, 250)
                    self.capture(page, "settings")
                self.try_click(page, '[data-testid="settings-legal"]', "legal", 500)
                self.capture(page, "settings-legal")
            self.app_page(browser, user, run)
        finally:
            drop_user(user)

    def agent(self, browser):
        user = make_user("a", with_placement=True)
        try:
            def run(page):
                if self.try_click(page, '[data-testid="agent-button"]', "agent", 800):
                    self.capture(page, "agent")
                    self.wheel(page, "agent", 5)
                    for probe in ["agent-new", "agent-attach", "agent-history"]:
                        self.try_click(page, f'[data-testid="{probe}"]', probe, 350)
                        self.capture(page, "agent")
            self.app_page(browser, user, run)
        finally:
            drop_user(user)

    def run(self):
        server = subprocess.Popen(
            [f"{NODE}/npx", "vite", "preview", "--port", str(PORT), "--strictPort", "--host", "127.0.0.1"],
            cwd=ROOT,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            env=tool_env(),
        )
        phases = PHASES if self.phase == "all" else [self.phase]
        try:
            for _ in range(60):
                try:
                    urllib.request.urlopen(BASE, timeout=1)
                    break
                except Exception:
                    time.sleep(0.4)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
                for phase in phases:
                    if self.phase == "all":
                        self.seen = {}
                    print(f"── {phase}")
                    try:
                        getattr(self, phase)(browser)
                    except Exception as e:
                        print(f"  ! phase {phase}: {str(e)[:160]}")
                    self.save()
                browser.close()
        finally:
            server.terminate()
            try:
                server.wait(timeout=5)
            except Exception:
                server.kill()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["inventory", "leaks"], default="inventory")
    ap.add_argument("--phase", default="all", choices=PHASES + ["all"])
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    out = args.out or os.path.join(ROOT, "scripts", f".i18n-{args.mode}.json")
    Scan(args.mode, out, args.phase).run()
