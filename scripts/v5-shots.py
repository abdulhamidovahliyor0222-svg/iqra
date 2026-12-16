"""v5 live verification — auth gate, onboarding, shuffle, audio, AI attachments, settings, scroll.

Runs against the deployed app in headless Chromium at 390x844 and 1280x800, in Day and Night mode.
Saves the key-step screenshots the brief asks for and fails loudly on a console error, a horizontal
overflow, a page that scrolls instead of its own content area, or a broken /api/tts.
"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev")
OUT = "/workspace/work/kiip-uzbek-prep/screenshots"
ROOT = "/workspace/work/kiip-uzbek-prep"
os.makedirs(OUT, exist_ok=True)

with open(os.path.join(ROOT, ".dev-session")) as f:
    TOKEN = f.read().strip()

errors: list[str] = []
checks: list[dict] = []

# The correct answers of the placement test, in authored order (the app shuffles their display).
PLACEMENT_KEY = ["얼어서", "가셨어요", "드셨어요", "매월 첫째 주 월요일", "떡국"]
# Get 3 of 5 right → stage 3, "Standard 80" recommended.
PLACEMENT_PLAN = [True, False, True, False, True]


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(("  PASS " if ok else "  FAIL ") + name + (f" — {detail}" if detail else ""))


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def shot(page, name, label):
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(OUT, name))
    print(f"  shot {name}")


def scroll_state(page):
    return page.evaluate(
        """() => {
          const doc = document.documentElement;
          const main = document.getElementById('main');
          return {
            docScroll: doc.scrollHeight - window.innerHeight,
            winY: window.scrollY,
            bodyOverflow: getComputedStyle(document.body).overflow,
            overscroll: getComputedStyle(document.documentElement).overscrollBehavior,
            mainScrollable: main ? main.scrollHeight - main.clientHeight : -1,
            mainOverflow: main ? getComputedStyle(main).overflowY : 'none',
            docWidth: doc.scrollWidth,
            winWidth: window.innerWidth,
          };
        }"""
    )


def new_ctx(browser, width, height, scheme="light", token=None):
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=2 if width < 500 else 1,
        color_scheme=scheme,
        locale="uz-UZ",
    )
    if token:
        ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)});")
    return ctx


def main():
    result = {"checks": checks, "errors": errors, "screenshots": []}
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/workspace/tools/bin/chrome-headless-shell",
            args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
        )

        # ── 1. the gate, signed out ──────────────────────────────────────────
        print("\n1. Auth gate (signed out)")
        ctx = new_ctx(browser, 390, 844)
        page = ctx.new_page()
        attach(page, "auth")
        page.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("text=Hisobingizga kiring", timeout=25000)
        page.wait_for_timeout(1200)
        shot(page, "v5-01-auth.png", "auth")
        check("gate blocks the app before sign-in", page.locator("[data-testid=open-settings]").count() == 0)
        check("password form is offered", page.locator("[data-testid=auth-password]").count() == 1)
        check("Google row says it is not configured", "Hozircha sozlanmagan" in page.inner_text("[data-testid=auth-google]"))
        page.get_by_role("button", name="Email kod").click()
        page.wait_for_timeout(400)
        code_note = page.inner_text("body")
        check("email code row explains it is not configured", "Email kod yuborish hozircha sozlanmagan" in code_note)
        shot(page, "v5-01b-auth-code.png", "auth")
        page.get_by_role("button", name="Parol bilan").click()
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(OUT, "v5-01-auth.png"))  # the password form is the key step
        ctx.close()

        # ── 2. the gate, dark ────────────────────────────────────────────────
        print("\n2. Auth gate (night)")
        ctx = new_ctx(browser, 390, 844, scheme="dark")
        page = ctx.new_page()
        attach(page, "auth-dark")
        page.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("text=Hisobingizga kiring", timeout=25000)
        page.wait_for_timeout(800)
        bg = page.evaluate("() => getComputedStyle(document.body).backgroundColor")
        check("night mode is applied from the system", bg.replace(" ", "") in ("rgb(0,0,0)", "rgba(0,0,0,1)"), bg)
        shot(page, "v5-01c-auth-dark.png", "auth-dark")
        ctx.close()

        # ── 3. signed in: onboarding ─────────────────────────────────────────
        print("\n3. Placement test (signed in)")
        ctx = new_ctx(browser, 390, 844, token=TOKEN)
        page = ctx.new_page()
        attach(page, "app")
        page.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        page.wait_for_timeout(2500)
        on_onboarding = page.locator("[data-testid=onboarding]").count() > 0
        if not on_onboarding:
            # This account already has a placement: the same test is reachable from Settings, and a
            # brand-new signup returning `placement: null` is checked against the API below.
            cfg = page.request.post(
                f"{API}/api/auth/signup",
                data={"email": f"v5probe{int(time.time())}@kiip.test", "password": "probe123456", "name": "Probe"},
            )
            body = cfg.json() if cfg.ok else {}
            check("a new account starts with no placement", body.get("placement", "missing") is None, body.get("user"))
            page.locator("[data-testid=open-settings]").click()
            page.wait_for_selector("[data-testid=settings]", timeout=10000)
            page.locator("[data-testid=settings-retake]").click()
            page.wait_for_selector("[data-testid=onboarding]", timeout=15000)
            check("Settings → retake opens the placement test", True)
            shot(page, "v5-02-onboarding.png", "onboarding")
            # cancelling the retake closes Settings too (it was opened from there)
            page.get_by_label("Bekor qilish").first.evaluate("el => el.click()")
            page.wait_for_timeout(900)
        if on_onboarding:
            page.wait_for_timeout(800)
            shot(page, "v5-02-onboarding.png", "onboarding")
            def answer_step(i, correct):
                """Answer the question on screen; returns False when the deck has already finished."""
                key = PLACEMENT_KEY[i]
                for _ in range(12):
                    if page.locator("[data-testid=onboarding-result]").count() > 0:
                        # the last answer can land and advance to the result before the explain paints
                        return True
                    opts = page.locator("[data-testid=onboarding-option]")
                    if opts.count() == 0 or page.locator("[data-testid=onboarding-explain]").count() > 0:
                        page.wait_for_timeout(350)
                        continue
                    texts = [opts.nth(k).inner_text() for k in range(opts.count())]
                    target = next((k for k, t in enumerate(texts) if (key in t) == correct), 0)
                    opts.nth(target).evaluate("el => el.click()")
                    try:
                        page.wait_for_selector("[data-testid=onboarding-explain]", timeout=4000)
                    except Exception:
                        continue
                    return True
                return False

            for i, correct in enumerate(PLACEMENT_PLAN):
                accepted = answer_step(i, correct)
                check(f"placement Q{i + 1}: an answer is accepted", accepted)
                if not accepted:
                    break
                if page.locator("[data-testid=onboarding-explain]").count() > 0:
                    if correct:
                        answered = page.inner_text("[data-testid=onboarding-explain]")
                        check(f"placement Q{i + 1}: the keyed option is marked correct", "To‘g‘ri" in answered, answered[:46])
                    if page.locator("[data-testid=onboarding-next]").count() > 0:
                        page.locator("[data-testid=onboarding-next]").evaluate("el => el.click()")
                    page.wait_for_timeout(400)
            page.wait_for_selector("[data-testid=onboarding-result]", timeout=10000)
            page.wait_for_timeout(700)
            shot(page, "v5-02b-onboarding-result.png", "onboarding")
            tier_text = page.inner_text("[data-testid=onboarding-result]")
            check("the result names a stage and a goal", "bosqich" in tier_text.lower() or "/5" in tier_text, tier_text.split("\n")[2][:60])
            page.locator("[data-testid=onboarding-start]").click()
            page.wait_for_timeout(2500)

        # ── 4. Bugun, Day ────────────────────────────────────────────────────
        print("\n4. Bugun (day) and the app shell")
        page.wait_for_selector("[data-testid=open-settings]", timeout=20000)
        page.wait_for_timeout(1500)
        shot(page, "v5-03-bugun-light.png", "bugun")
        st = scroll_state(page)
        check("the document itself does not scroll", st["docScroll"] <= 2, json.dumps(st))
        check("body overflow is locked", st["bodyOverflow"] == "hidden", st["bodyOverflow"])
        check("no rubber-band overscroll on <html>", st["overscroll"] == "none", st["overscroll"])
        check("the inner main area is the scroller", st["mainOverflow"] in ("auto", "scroll"), st["mainOverflow"])
        check("no horizontal overflow (390)", st["docWidth"] <= st["winWidth"] + 1, f"{st['docWidth']} > {st['winWidth']}")
        # scrolling to the end of main must not move the document or leave blank space
        page.evaluate("() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; }")
        page.wait_for_timeout(600)
        st2 = scroll_state(page)
        check("scrolling to the end keeps window.scrollY at 0", st2["winY"] == 0, st2["winY"])
        page.evaluate("() => { const m = document.getElementById('main'); m.scrollTop = 0; }")

        # ── 5. Settings: Night, language, goal, speed, key, retake ───────────
        print("\n5. Settings and Night mode")
        page.locator("[data-testid=open-settings]").click()
        page.wait_for_selector("[data-testid=settings]", timeout=10000)
        page.wait_for_timeout(800)
        shot(page, "v5-06-settings-light.png", "settings")
        page.locator("[data-testid=settings-theme] button", has_text="Tungi").click()
        page.wait_for_timeout(900)
        dark_bg = page.evaluate("() => getComputedStyle(document.body).backgroundColor")
        card_bg = page.evaluate("() => getComputedStyle(document.querySelector('[data-testid=settings] .card')).backgroundColor")
        check("Night mode switches the canvas", dark_bg.replace(" ", "") in ("rgb(0,0,0)", "rgba(0,0,0,1)"), dark_bg)
        check("cards stay readable in Night", card_bg.replace(" ", "") == "rgb(28,28,30)", card_bg)
        shot(page, "v5-06b-settings-dark.png", "settings")
        # audio speed speaks at once; the button must exist and set the store
        page.locator("[data-testid=settings-rate] button", has_text="1.2×").click()
        page.wait_for_timeout(600)
        rate = page.evaluate("() => JSON.parse(localStorage.getItem('kiip-uz.p2.v1') || '{}').audioRate")
        check("audio speed is saved", rate == 1.2, rate)
        page.locator("[data-testid=settings] button[aria-label=Yopish]").click()
        page.wait_for_timeout(900)
        shot(page, "v5-03-bugun-dark.png", "bugun-dark")

        # ── 6. Shuffled options, live ────────────────────────────────────────
        print("\n6. Shuffled answer keys")
        page.get_by_role("button", name="Mashq").first.click()
        page.wait_for_timeout(900)
        shot(page, "v5-04-mashq.png", "mashq")
        # grammar tiles
        # the Mashq card: click the button that owns the drill, then wait for its tiles
        card = page.get_by_role("button").filter(has_text="Grammatika mashqi").first
        if card.count() > 0:
            card.evaluate("el => el.click()")
        page.wait_for_selector("div.grid.grid-cols-3", timeout=15000)
        page.wait_for_timeout(900)
        tiles = page.locator("button[lang=ko]")
        check("grammar drill shows Korean tiles", tiles.count() >= 3, f"{tiles.count()} tiles")
        shot(page, "v5-04b-mashq-tiles.png", "mashq")
        page.get_by_role("button", name="Orqaga").first.evaluate("el => el.click()")
        page.wait_for_timeout(800)

        # written paper: the same question, two page loads (two attempts), different option order
        def open_first_question():
            page.get_by_role("button", name="Sinov").first.evaluate("el => el.click()")
            page.wait_for_timeout(1300)
            page.get_by_role("button", name="Sinovni boshlash").evaluate("el => el.click()")
            page.wait_for_selector("button[aria-label^='Variant 1']", timeout=20000)
            page.wait_for_timeout(500)
            return page.evaluate(
                """() => [...document.querySelectorAll('button[aria-label^="Variant "]')].map((b) => b.getAttribute('aria-label').replace(/^Variant \\d+: /, ''))"""
            )

        first_order = open_first_question()
        shot(page, "v5-04c-sinov-question.png", "sinov")
        check("a paper question shows 4 options", len(first_order) == 4, first_order)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid=open-settings]", timeout=25000)
        page.wait_for_timeout(1500)
        second_order = open_first_question()
        check("the key moves between attempts", first_order != second_order, f"{first_order} vs {second_order}")
        shot(page, "v5-04d-sinov-question-2.png", "sinov")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid=open-settings]", timeout=25000)
        page.wait_for_timeout(1200)

        # ── 7. AI Ustoz with an image ────────────────────────────────────────
        print("\n7. AI Ustoz with an attached image")
        page.wait_for_selector("[data-testid=open-settings]", timeout=20000)
        page.get_by_role("button", name="AI Ustoz").first.evaluate("el => el.click()")
        page.wait_for_selector("[data-testid=agent-attach]", timeout=10000)
        page.wait_for_timeout(600)
        page.set_input_files(
            "[data-testid=agent-attach-library]",
            os.path.join(OUT, "03d-oqish-savol-390.png"),
        )
        page.wait_for_timeout(900)
        check("the attachment is shown as a chip", page.locator("[data-testid=agent-attach-chip]").count() == 1)
        shot(page, "v5-05-ai-attach.png", "agent")
        page.locator("input[aria-label='AI Ustozga savol']").fill("Bu varaqadagi savolni tushuntirib bering.")
        page.get_by_role("button", name="Yuborish").click()
        # wait for the answer to arrive: the sheet grows past its header and chips
        for _ in range(60):
            page.wait_for_timeout(1000)
            if len(page.locator("[role=dialog]").inner_text()) > 320:
                break
        page.wait_for_timeout(800)
        dialog_text = page.locator("[role=dialog]").inner_text()
        shot(page, "v5-05b-ai-answer.png", "agent")
        check("AI Ustoz answers about the attached page", len(dialog_text) > 260, dialog_text[-160:])
        check("the answer names the engine that read it", "Gemini" in dialog_text or "Workers AI" in dialog_text, dialog_text[-90:])
        page.locator("[role=dialog] button[aria-label=Yopish]").first.click()
        page.wait_for_timeout(700)

        # ── 8. audio route ───────────────────────────────────────────────────
        print("\n8. Korean audio")
        resp = page.request.get(f"{API}/api/tts?text=%EC%95%88%EB%85%95%ED%95%98%EC%84%B8%EC%9A%94&lang=ko")
        check("/api/tts returns 200 audio/mpeg", resp.status == 200 and "audio/mpeg" in (resp.headers.get("content-type") or ""), f"{resp.status} {resp.headers.get('content-type')}")
        check("/api/tts body is real audio", len(resp.body()) > 2000, f"{len(resp.body())} bytes")
        decoded = page.evaluate(
            """async () => {
              const a = new Audio('/__tts');
              a.src = 'https://kiip-uzbek-api.allen-ali.workers.dev/api/tts?text=' + encodeURIComponent('감사합니다') + '&lang=ko';
              return await new Promise((resolve) => {
                const t = setTimeout(() => resolve({ ok: false, why: 'timeout', ready: a.readyState }), 12000);
                a.oncanplaythrough = () => { clearTimeout(t); resolve({ ok: true, duration: a.duration, ready: a.readyState }); };
                a.onerror = () => { clearTimeout(t); resolve({ ok: false, why: 'error', ready: a.readyState }); };
                a.load();
              });
            }"""
        )
        check("the browser decodes the MP3", decoded.get("ok") is True, decoded)
        # a word card must actually call the route
        if page.locator("[role=dialog]").count() > 0:
            page.keyboard.press("Escape")
            page.wait_for_timeout(700)
        page.locator("nav[aria-label] button").nth(1).evaluate("el => el.click()")
        page.wait_for_timeout(1000)
        page.locator("main button[aria-label=\"So'zlar mashqi\"]").first.evaluate("el => el.click()")
        page.wait_for_selector("[aria-label=Talaffuz]", timeout=15000)
        page.wait_for_timeout(900)
        shot(page, "v5-03b-sozlar-audio.png", "sozlar")
        tts_calls = []
        page.on("response", lambda r: tts_calls.append((r.status, r.url)) if "/api/tts" in r.url else None)
        page.locator("[aria-label=Talaffuz]").first.evaluate("el => el.click()")
        page.wait_for_timeout(5000)
        check("tapping a word requests /api/tts", bool(tts_calls) and tts_calls[0][0] == 200, tts_calls[:1])
        page.keyboard.press("Escape")
        page.wait_for_timeout(500)
        if page.locator("[aria-label=Yopish]").count() > 0:
            page.locator("[aria-label=Yopish]").first.evaluate("el => el.click()")
        page.wait_for_timeout(900)

        # ── 9. desktop ───────────────────────────────────────────────────────
        print("\n9. Desktop 1280x800")
        ctx2 = new_ctx(browser, 1280, 800, scheme="dark", token=TOKEN)
        page2 = ctx2.new_page()
        attach(page2, "desktop")
        page2.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        page2.wait_for_selector("[data-testid=open-settings]", timeout=25000)
        page2.wait_for_timeout(2000)
        shot(page2, "v5-07-desktop-dark.png", "desktop")
        st3 = scroll_state(page2)
        check("desktop: document does not scroll", st3["docScroll"] <= 2, json.dumps(st3))
        page2.locator("[data-testid=open-settings]").click()
        page2.wait_for_selector("[data-testid=settings]", timeout=10000)
        page2.wait_for_timeout(900)
        shot(page2, "v5-07b-desktop-settings-dark.png", "desktop")
        page2.locator("[data-testid=settings-theme] button", has_text="Kunduzgi").click()
        page2.wait_for_timeout(800)
        page2.locator("[data-testid=settings] button[aria-label=Yopish]").click()
        page2.wait_for_timeout(900)
        shot(page2, "v5-07c-desktop-light.png", "desktop")
        ctx2.close()
        ctx.close()
        browser.close()

    # ── summary ──────────────────────────────────────────────────────────────
    result["screenshots"] = sorted(f for f in os.listdir(OUT) if f.startswith("v5-"))
    with open(os.path.join(OUT, "v5-report.json"), "w") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    failed = [c for c in checks if not c["ok"]]
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed; {len(errors)} console errors")
    for e in errors[:20]:
        print("  ERR", e)
    if failed or errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
