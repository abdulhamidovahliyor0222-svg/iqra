"""Smoke test + key-step screenshots for KIIP Uzbek Prep (Phase 2).

Runs against `vite preview` on 4173 at iPhone 14 Pro (390x844) and desktop 1280x800.
Clicks through Bugun, all five Mashq drills, Sinov and Natija, and fails loudly on any
console error, page error, or horizontal overflow.
"""
import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "http://127.0.0.1:4173/kiip-uzbek-prep/")
OUT = "/workspace/work/kiip-uzbek-prep/screenshots"
os.makedirs(OUT, exist_ok=True)

errors: list[str] = []
issues: list[str] = []
steps: list[str] = []


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def overflow(page, label):
    w = page.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
    if w["doc"] > w["win"] + 1:
        issues.append(f"[{label}] horizontal overflow: {w['doc']} > {w['win']}")


def shot(page, name, label):
    page.wait_for_timeout(420)
    overflow(page, label)
    page.screenshot(path=os.path.join(OUT, name))
    steps.append(name)


def tab(page, index):
    page.locator("nav[aria-label] button").nth(index).click()
    page.wait_for_timeout(500)


def click(page, label, exact=True, nth=0):
    page.get_by_label(label, exact=exact).nth(nth).click()
    page.wait_for_timeout(450)



def close_session(page):
    """Leave whatever session overlay is open by pressing back/close until none remains."""
    for _ in range(5):
        if page.locator("div.fixed.inset-0.z-40").count() == 0:
            return
        btn = page.get_by_role("button", name=re.compile("^(Orqaga|Yopish)$")).first
        if btn.count() == 0:
            return
        btn.click()
        page.wait_for_timeout(380)


def run(pw, width, height, suffix, dsf=2):
    browser = pw.chromium.launch()
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=dsf,
        is_mobile=width < 600,
        has_touch=width < 600,
        locale="uz-UZ",
    )
    page = ctx.new_page()
    attach(page, suffix)
    page.goto(BASE, wait_until="load")
    page.evaluate("() => document.fonts.ready")
    page.wait_for_timeout(600)

    # 1 ── Bugun
    shot(page, f"01-bugun{suffix}.png", f"{suffix}/bugun")

    # 2 ── Mashq hub + So'zlar
    tab(page, 1)
    shot(page, f"02a-mashq{suffix}.png", f"{suffix}/mashq")
    click(page, "So'zlar mashqi")
    page.wait_for_timeout(300)
    shot(page, f"02-mashq-sozlar{suffix}.png", f"{suffix}/sozlar")
    page.mouse.click(width / 2, height * 0.4)  # flip
    page.wait_for_timeout(500)
    shot(page, f"02b-sozlar-back{suffix}.png", f"{suffix}/sozlar-back")
    page.get_by_role("button", name="Yodladim", exact=True).click()
    page.wait_for_timeout(400)
    close_session(page)

    # 3 ── Grammatika
    tab(page, 1)
    click(page, "Grammatika mashqi")
    page.wait_for_timeout(300)
    shot(page, f"03-mashq-grammatika{suffix}.png", f"{suffix}/grammatika")
    page.get_by_role("button", name="에서", exact=True).first.click()
    page.wait_for_timeout(600)
    shot(page, f"03b-grammatika-solved{suffix}.png", f"{suffix}/grammatika-solved")
    close_session(page)

    # 4 ── O'qish
    tab(page, 1)
    click(page, "O'qish mashqi")
    page.get_by_role("button", name=re.compile("도서관 운영 시간 안내")).first.click()
    page.wait_for_timeout(450)
    page.get_by_role("button", name=re.compile("주말에는 저녁 6시에 닫습니다")).first.click()
    page.wait_for_timeout(450)
    shot(page, f"03c-oqish{suffix}.png", f"{suffix}/oqish")
    page.get_by_role("button", name=re.compile("Savollarga")).first.click()
    page.wait_for_timeout(400)
    page.get_by_text("6시", exact=True).first.click()
    page.wait_for_timeout(450)
    shot(page, f"03d-oqish-savol{suffix}.png", f"{suffix}/oqish-savol")
    close_session(page)

    # 5 ── Gapirish (mic denied must degrade gracefully)
    tab(page, 1)
    click(page, "Gapirish mashqi")
    page.get_by_role("button", name=re.compile("O‘qib berish")).first.click()
    page.wait_for_timeout(450)
    shot(page, f"03e-gapirish{suffix}.png", f"{suffix}/gapirish")
    page.get_by_label("Yozish", exact=True).click()
    page.wait_for_timeout(1200)
    shot(page, f"03e2-gapirish-fallback{suffix}.png", f"{suffix}/gapirish-fallback")
    close_session(page)

    # 6 ── Xatolar / Madaniyat
    tab(page, 1)
    click(page, "Xatolar & Madaniyat mashqi")
    page.get_by_role("button", name=re.compile("^Madaniyat")).first.click()
    page.wait_for_timeout(450)
    shot(page, f"03f-xatolar-madaniyat{suffix}.png", f"{suffix}/xatolar")
    page.get_by_role("button", name="To‘g‘ri", exact=True).first.click()
    page.wait_for_timeout(500)
    shot(page, f"03g-tuzoq-javob{suffix}.png", f"{suffix}/tuzoq-javob")
    close_session(page)

    # 7 ── Sinov
    tab(page, 2)
    shot(page, f"04a-sinov-intro{suffix}.png", f"{suffix}/sinov-intro")
    page.get_by_role("button", name="Sinovni boshlash").click()
    page.wait_for_timeout(600)
    shot(page, f"04-sinov{suffix}.png", f"{suffix}/sinov")

    correct = (
        [0] * 20
        + [1, 0, 1, 1, 0, 2, 1, 1, 1, 1, 1, 0]
        + [0] * 6
        + [0, 3, 0, 0, 0, 0, 0, 0, 0, 0]
    )
    wrong = {17: 2, 18: 1, 26: 3, 30: 2, 34: 1, 40: 2, 46: 3, 27: 0}
    writing = {48: ["근처에", "걸려요"], 49: ["이야기하고", "공부할 거예요"]}

    for i in range(50):
        if i in writing:
            for k, text in enumerate(writing[i]):
                page.get_by_label(f"Bo‘sh joy {k + 1}").fill(text)
        else:
            pick = wrong.get(i, correct[i])
            page.get_by_label(f"Variant {pick + 1}:").first.click()
        page.wait_for_timeout(90)
        if i == 7:
            page.get_by_label("Savollar paneli").click()
            page.wait_for_timeout(450)
            shot(page, f"04b-sinov-navigator{suffix}.png", f"{suffix}/sinov-navigator")
            page.keyboard.press("Escape")
            page.wait_for_timeout(350)
        if i < 49:
            page.get_by_role("button", name="Keyingi savol").click()
            page.wait_for_timeout(80)

    page.wait_for_timeout(300)
    page.get_by_role("button", name="Yakunlash", exact=True).first.click()
    page.wait_for_timeout(450)
    page.get_by_role("button", name="Yakunlash", exact=True).last.click()
    page.wait_for_timeout(900)
    shot(page, f"04c-sinov-natija{suffix}.png", f"{suffix}/sinov-natija")

    # 8 ── Natija
    tab(page, 3)
    page.wait_for_timeout(700)
    shot(page, f"05-natija{suffix}.png", f"{suffix}/natija")
    page.mouse.wheel(0, 420)
    page.wait_for_timeout(450)
    shot(page, f"05b-natija-skills{suffix}.png", f"{suffix}/natija-skills")

    # 9 ── Daily Study Sheet
    tab(page, 0)
    page.get_by_label("Kunlik PDF varaq").click()
    page.wait_for_timeout(700)
    shot(page, f"06-kunlik-varaq{suffix}.png", f"{suffix}/print")
    if width >= 600:
        page.emulate_media(media="print")
        page.pdf(path=os.path.join(OUT, "06-kunlik-varaq.pdf"), format="A4", print_background=True)
        page.emulate_media(media="screen")

    ctx.close()
    browser.close()


with sync_playwright() as pw:
    run(pw, 390, 844, "-390", dsf=2)
    run(pw, 1280, 800, "-1280", dsf=1)

report = {"errors": errors, "issues": issues, "shots": steps}
with open(os.path.join(OUT, "report.json"), "w") as f:
    json.dump(report, f, ensure_ascii=False, indent=2)
print(json.dumps({"errors": errors, "issues": issues, "shots": len(steps)}, ensure_ascii=False, indent=2))
sys.exit(1 if errors or issues else 0)
