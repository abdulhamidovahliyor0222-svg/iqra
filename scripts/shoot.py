"""Smoke test + key-step screenshots for KIIP Uzbek Prep (100-point exam build).

Runs against `vite preview` on 4173 at iPhone 14 Pro (390x844) and desktop 1280x800.
Clicks through Bugun, all six Mashq drills (including Materiallar), the oral interview,
the 75-point Sinov paper and Natija, and fails loudly on any console error, page error,
or horizontal overflow.
"""
import json
import os
import re
import shutil
import sys

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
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


def to_top(page):
    """The session screens scroll inside their own fixed container."""
    page.evaluate("() => { document.querySelectorAll('div.fixed.inset-0').forEach((el) => { el.scrollTop = 0 }) }")
    page.wait_for_timeout(350)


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

    # 1b ── the daily stories micro-deck (Instagram-shaped, app's own ring)
    page.get_by_label(re.compile("^Hikoya:")).first.click()
    page.wait_for_timeout(900)
    shot(page, f"12-ig-stories{suffix}.png", f"{suffix}/stories")
    page.get_by_label("Keyingi hikoya").click()
    page.wait_for_timeout(600)
    shot(page, f"12b-ig-stories-quiz{suffix}.png", f"{suffix}/stories-quiz")
    page.get_by_label("Hikoyani yopish").click()
    page.wait_for_timeout(500)

    # 1c ── the hands-free audio mini-player, docked above the tab bar
    page.get_by_label("Kunlik audio pleylistni boshlash").click()
    page.wait_for_timeout(900)
    shot(page, f"10-audio-player{suffix}.png", f"{suffix}/audio-player")
    page.get_by_label(re.compile("^Tezlik:")).click()
    page.wait_for_timeout(400)
    shot(page, f"10b-audio-player-speed{suffix}.png", f"{suffix}/audio-player-speed")
    page.get_by_label("Pleerni yopish").click()
    page.wait_for_timeout(700)

    # 1d ── the KakaoTalk-shaped dialogue roleplay with the AI correction
    tab(page, 1)
    click(page, "Suhbat mashqi")
    page.get_by_label(re.compile("^Suhbat:")).first.click()
    page.wait_for_timeout(700)
    page.get_by_label(re.compile("^Javob varianti:")).first.click()
    for _ in range(20):
        page.wait_for_timeout(1000)
        if "AI TEKSHIRUVI" in page.inner_text("body"):
            break
    page.wait_for_timeout(500)
    shot(page, f"11-kakao-dialogue{suffix}.png", f"{suffix}/dialogue")
    page.get_by_label("Orqaga").click()
    page.wait_for_timeout(400)
    page.get_by_label("Orqaga").click()
    page.wait_for_timeout(500)

    # 2 ── Mashq hub + So'zlar
    tab(page, 1)
    shot(page, f"02a-mashq{suffix}.png", f"{suffix}/mashq")

    # 2b ── Materiallar: the official video library + the reference sheets
    click(page, "Materiallar mashqi")
    page.get_by_role("button", name="Varaqalar 6").click()
    page.wait_for_timeout(450)
    shot(page, f"02c-materiallar{suffix}.png", f"{suffix}/materiallar")
    page.get_by_role("button", name="Videolar 30").click()
    page.wait_for_timeout(300)
    page.get_by_label(re.compile("초급2 9과")).click()
    page.wait_for_timeout(700)
    shot(page, f"02d-materiallar-video{suffix}.png", f"{suffix}/materiallar-video")
    page.keyboard.press("Escape")
    page.wait_for_timeout(350)
    close_session(page)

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

    # 7 ── Sinov: the oral interview first, then the written paper
    tab(page, 2)
    shot(page, f"04a-sinov-intro{suffix}.png", f"{suffix}/sinov-intro")
    page.get_by_role("button", name="Og‘zaki 25").click()
    page.wait_for_timeout(400)
    page.get_by_label("Og‘zaki suhbat: Og‘zaki A · O‘zim haqimda").click()
    page.wait_for_timeout(500)
    shot(page, f"04b-sinov-oral{suffix}.png", f"{suffix}/sinov-oral")
    page.get_by_label("Yozish", exact=True).click()
    page.wait_for_timeout(1100)
    page.get_by_text("Yozmasdan javob berish").click()
    page.wait_for_timeout(250)
    page.get_by_label("O‘qish bahosi 4 ball").click()
    page.wait_for_timeout(200)
    page.get_by_role("button", name="Keyingi: 2-topshiriq").click()
    page.wait_for_timeout(450)
    shot(page, f"04c-sinov-oral-savol{suffix}.png", f"{suffix}/sinov-oral-savol")
    # the five real tasks — the picture task is the one worth seeing
    page.get_by_label("Javob 1 bahosi 4 ball").click()
    page.get_by_role("button", name="Keyingi topshiriq").click()
    page.wait_for_timeout(500)
    page.get_by_label("Javob 2 bahosi 4 ball").click()
    page.get_by_role("button", name="Keyingi topshiriq").click()
    page.wait_for_timeout(700)
    page.evaluate("() => { document.querySelectorAll('div.fixed.inset-0').forEach((el) => { el.scrollTop = 0 }) }")
    page.wait_for_timeout(450)
    shot(page, f"04c2-oral-picture{suffix}.png", f"{suffix}/oral-picture")
    page.get_by_label("Javob 3 bahosi 4 ball").click()
    page.get_by_role("button", name="Keyingi topshiriq").click()
    page.wait_for_timeout(600)
    shot(page, f"04c3-oral-culture{suffix}.png", f"{suffix}/oral-culture")
    page.get_by_label("Javob 4 bahosi 4 ball").click()
    page.get_by_role("button", name="Yakunlash").click()
    page.wait_for_timeout(700)
    shot(page, f"04d-sinov-oral-natija{suffix}.png", f"{suffix}/sinov-oral-natija")
    shutil.copyfile(os.path.join(OUT, f"04d-sinov-oral-natija{suffix}.png"), os.path.join(OUT, f"13b-oral5{suffix}.png"))

    # back to the 75-point paper — its result now carries the 100-point total
    page.get_by_role("button", name="Boshqa suhbatni tanlash").click()
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Yozma 75").click()
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Sinovni boshlash").click()
    page.wait_for_timeout(600)
    shot(page, f"04-sinov{suffix}.png", f"{suffix}/sinov")

    correct = (
        [0] * 20
        + [1, 0, 1, 1, 0, 2, 1, 1, 1, 1, 1, 0]
        + [0] * 6
        + [0, 3, 0, 0, 0, 0, 0, 0, 0, 0]
    )
    # deliberately weak in 문법 (10-19) and 읽기 (20-31) so the OMR screenshot
    # shows the weak-section list doing its job
    wrong_ids = {10, 11, 12, 13, 14, 17, 18, 21, 23, 24, 26, 27, 30, 34, 40, 46}
    writing = {48: ["근처에", "걸려요"], 49: ["이야기하고", "공부할 거예요"]}

    for i in range(50):
        if i in writing:
            for k, text in enumerate(writing[i]):
                page.get_by_label(f"Bo‘sh joy {k + 1}").fill(text)
        else:
            pick = (correct[i] + 2) % 4 if i in wrong_ids else correct[i]
            page.get_by_label(f"Variant {pick + 1}:").first.click()
        page.wait_for_timeout(90)
        if i == 7:
            page.get_by_label("Savollar paneli").click()
            page.wait_for_timeout(450)
            shot(page, f"04e-sinov-navigator{suffix}.png", f"{suffix}/sinov-navigator")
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
    shot(page, f"04f-sinov-natija{suffix}.png", f"{suffix}/sinov-natija")
    page.mouse.wheel(0, 520)
    page.wait_for_timeout(450)
    shot(page, f"04g-sinov-100{suffix}.png", f"{suffix}/sinov-100")
    # the test-day OMR sheet and the weak-section list
    page.get_by_test_id("omr-sheet").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    shot(page, f"13-omr-oral5{suffix}.png", f"{suffix}/omr")
    page.get_by_text("ZAIF BO‘LIMLAR · 60% DAN PAST").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.mouse.wheel(0, 240)
    page.wait_for_timeout(450)
    shot(page, f"13c-omr-weak{suffix}.png", f"{suffix}/omr-weak")

    # 8 ── Natija
    tab(page, 3)
    page.wait_for_timeout(700)
    shot(page, f"05-natija{suffix}.png", f"{suffix}/natija")
    page.mouse.wheel(0, 420)
    page.wait_for_timeout(450)
    shot(page, f"05b-natija-skills{suffix}.png", f"{suffix}/natija-skills")

    # 9 ── AI Ustoz: the connected agent, asked a real question
    tab(page, 0)
    page.wait_for_timeout(400)
    page.get_by_label("AI Ustoz", exact=True).click()
    page.wait_for_timeout(700)
    shot(page, f"07-ai-ustoz{suffix}.png", f"{suffix}/ai-ustoz")
    page.get_by_role("button", name="Menga 3 ta yangi kartochka yarat").click()
    for _ in range(60):
        page.wait_for_timeout(1000)
        body = page.inner_text("body")
        if "o‘ylayapti" not in body and ("Kartochka" in body or "javob bermadi" in body):
            break
    page.wait_for_timeout(500)
    shot(page, f"07b-ai-ustoz-cards{suffix}.png", f"{suffix}/ai-ustoz-cards")
    page.keyboard.press("Escape")
    page.wait_for_timeout(500)

    # 10 ── Video AI companion: Uzbek notes from the Worker, then the video test
    tab(page, 1)
    click(page, "Materiallar mashqi")
    page.get_by_label(re.compile("초급2 9과")).click()
    page.wait_for_timeout(700)
    page.get_by_role("button", name="AI konspekt").click()
    for _ in range(60):
        page.wait_for_timeout(1000)
        body = page.inner_text("body")
        if "IBORALAR" in body or "AI javob bermadi" in body:
            break
    page.wait_for_timeout(600)
    shot(page, f"08-video-ai{suffix}.png", f"{suffix}/video-ai")
    page.get_by_role("button", name="Video test").click()
    page.wait_for_timeout(900)
    page.locator("div[role='dialog'] button:has(span.num)").first.click()
    page.wait_for_timeout(600)
    shot(page, f"08b-video-test{suffix}.png", f"{suffix}/video-test")
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    close_session(page)

    # 11 ── Cloud sync sheet
    tab(page, 0)
    page.wait_for_timeout(300)
    page.get_by_label("Bulut sinxronizatsiya").first.click()
    page.wait_for_timeout(600)
    shot(page, f"09-bulut{suffix}.png", f"{suffix}/bulut")
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)

    # 12 ── Daily Study Sheet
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

# the two shots the brief names without a size suffix
for base in ("04b-sinov-oral", "02c-materiallar", "07-ai-ustoz", "08-video-ai",
             "10-audio-player", "11-kakao-dialogue", "12-ig-stories", "13-omr-oral5"):
    shutil.copyfile(os.path.join(OUT, f"{base}-390.png"), os.path.join(OUT, f"{base}.png"))

print(json.dumps({"errors": errors, "issues": issues, "shots": len(steps)}, ensure_ascii=False, indent=2))
sys.exit(1 if errors or issues else 0)
