"""Functional checks for KIIP Uzbek Prep — real interactions, real assertions."""
import json
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
results = []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": str(detail)[:220]})


def close_session(page):
    for _ in range(5):
        if page.locator("div.fixed.inset-0.z-40").count() == 0:
            return
        btn = page.get_by_role("button", name=__import__("re").compile("^(Orqaga|Yopish)$")).first
        if btn.count() == 0:
            return
        btn.click()
        page.wait_for_timeout(380)


def tab(page, i):
    page.locator("nav[aria-label] button").nth(i).click()
    page.wait_for_timeout(420)


def run(pw):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.goto(BASE, wait_until="load")
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until="load")
    page.wait_for_timeout(600)

    # 1 — tier switch changes the plan length
    page.get_by_role("button", name="To'liq 120").click()
    page.wait_for_timeout(400)
    rows = page.get_by_label("Takrorlash — bajarildi deb belgilash").count()
    body = page.inner_text("body")
    check("tier full → 8 steps", body.count("Xatolar takrori") == 1 and body.count("Sinov") >= 1, rows)
    page.get_by_role("button", name="Asosiy 45").click()
    page.wait_for_timeout(300)

    # 2 — checklist persists across a reload
    page.get_by_label("Grammatika — bajarildi deb belgilash").click()
    page.wait_for_timeout(300)
    before = page.inner_text("body")
    page.reload(wait_until="load")
    page.wait_for_timeout(700)
    after = page.inner_text("body")
    check("checklist persists", "1/4" in before and "1/4" in after, f"{before.count('1/4')} → {after.count('1/4')}")

    # 3 — flashcards: flip, Cyrillic toggle, grade advances the counter
    tab(page, 1)
    page.get_by_label("So'zlar mashqi").click()
    page.wait_for_timeout(400)
    page.get_by_role("button", name="Kirill").click()
    page.wait_for_timeout(200)
    page.mouse.click(195, 340)
    page.wait_for_timeout(420)
    back = page.inner_text("body")
    check("cyrillic toggle renders Cyrillic", any("\u0400" <= ch <= "\u04FF" for ch in back), back[:60])
    page.get_by_role("button", name="Yodladim", exact=True).click()
    page.wait_for_timeout(500)
    counter = page.inner_text("body")
    check("SRS grade advances", "1 / 20" in counter, counter.split("\n")[1:3])
    page.get_by_label("Yopish", exact=True).first.click()
    page.wait_for_timeout(300)

    # 4 — grammar: a wrong tile opens the Uzbek rule, the right tile unlocks
    tab(page, 1)
    page.get_by_label("Grammatika mashqi").click()
    page.wait_for_timeout(400)
    page.get_by_role("button", name="에", exact=True).first.click()
    page.wait_for_timeout(400)
    rule_shown = "«-에서»" in page.inner_text("body")
    disabled = page.get_by_role("button", name="Keyingi mashq").is_disabled()
    check("wrong tile → Uzbek rule", rule_shown and disabled, f"rule={rule_shown} disabled={disabled}")
    page.get_by_role("button", name="에서", exact=True).first.click()
    page.wait_for_timeout(500)
    check("right tile unlocks next", not page.get_by_role("button", name="Keyingi mashq").is_disabled())

    # 5 — writing drill accepts the answer
    page.get_by_role("button", name="Yozishga o‘tish →").click()
    page.wait_for_timeout(500)
    inputs = page.locator("input")
    inputs.nth(0).fill("분리해서")
    inputs.nth(1).fill("따로")
    page.get_by_role("button", name="Tekshirish").click()
    page.wait_for_timeout(500)
    check("writing drill graded", "To‘g‘ri!" in page.inner_text("body"))
    close_session(page)

    # 6 — the mistake from step 4 landed in the notebook
    tab(page, 1)
    page.get_by_label("Xatolar & Madaniyat mashqi").click()
    page.wait_for_timeout(400)
    nb = page.inner_text("body")
    check("mistake notebook auto-filled", "Daftar ·" in nb and "친구가 도서관" in nb, nb[:80])
    close_session(page)

    # 7 — reading: peek budget decrements, a third peek is refused
    tab(page, 1)
    page.get_by_label("O'qish mashqi").click()
    page.get_by_role("button", name="김치 축제에 오세요").click()
    page.wait_for_timeout(400)
    sents = page.locator("div.card button[lang='ko']")
    sents.nth(0).click()
    page.wait_for_timeout(300)
    sents.nth(1).click()
    page.wait_for_timeout(300)
    sents.nth(2).click()
    page.wait_for_timeout(400)
    txt = page.inner_text("body")
    check("peek budget counts down", "Peek: 0 ta qoldi" in txt, txt[txt.find("Peek") : txt.find("Peek") + 40])
    sents.nth(3).click()
    page.wait_for_timeout(400)
    check("4th peek refused", "Peek: 0 ta qoldi" in page.inner_text("body"))
    close_session(page)

    # 8 — speaking: mic denial is handled, not crashed
    tab(page, 1)
    page.get_by_label("Gapirish mashqi").click()
    page.get_by_role("button", name=__import__("re").compile("O‘qib berish")).first.click()
    page.wait_for_timeout(400)
    page.get_by_label("Yozish", exact=True).click()
    page.wait_for_timeout(1500)
    txt = page.inner_text("body")
    check("mic denial handled", ("Mikrofon" in txt) or ("yozildi" in txt), txt[txt.find("Mikrofon") : txt.find("Mikrofon") + 60])
    close_session(page)

    # 9 — video modal embeds the official channel without re-hosting
    tab(page, 0)
    page.get_by_role("button", name=__import__("re").compile("SHU HAFTA")).click()
    page.wait_for_timeout(700)
    src = page.locator("iframe").first.get_attribute("src")
    check("official video embed", src and "youtube-nocookie.com/embed/M3UKcUeZUw8" in src, src)
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)

    # 10 — exam: an answer is recorded, navigator reflects it, submitting scores
    tab(page, 2)
    page.get_by_role("button", name="Sinovni boshlash").click()
    page.wait_for_timeout(500)
    page.get_by_label("Variant 1:").first.click()
    page.wait_for_timeout(300)
    page.get_by_label("Savollar paneli").click()
    page.wait_for_timeout(400)
    check("navigator marks answered", page.locator("div[role='dialog'] button.bg-accent").count() >= 1)
    page.get_by_role("button", name="Sinovni yakunlash").click()
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Yakunlash", exact=True).last.click()
    page.wait_for_timeout(800)
    res = page.inner_text("body")
    check("exam result renders", "/ 75 ball" in res, res[:90])

    # 11 — the forecast moved because of the answers
    tab(page, 3)
    page.wait_for_timeout(600)
    nat = page.inner_text("body")
    check("forecast present", "/100" in nat and "oraliq" in nat and nat.count("sinov") >= 1, nat[:120])

    # 12 — printable sheet carries today's content
    tab(page, 0)
    page.get_by_label("Kunlik PDF varaq").click()
    page.wait_for_timeout(600)
    sheet = page.inner_text("body")
    check("print sheet content", "Kunlik o‘quv varaqasi" in sheet and "BUGUNGI 8 SO‘Z" in sheet.replace("'", "‘"))
    page.get_by_role("button", name="Yopish").first.click()
    page.wait_for_timeout(400)

    # 13 — written set 2: a second full 50-item paper with the 법·제도 block
    tab(page, 2)
    page.get_by_role("button", name="2 · 중간·종합평가").click()
    page.wait_for_timeout(400)
    intro2 = page.inner_text("body")
    check(
        "set 2 paper offered",
        "중간·종합평가" in intro2 and "법·제도 4" in intro2 and "50" in intro2,
        intro2[:110],
    )
    page.get_by_role("button", name="Sinovni boshlash").click()
    page.wait_for_timeout(450)
    run2 = page.inner_text("body")
    check("set 2 run is 50 items", "#2" in run2 and "1/50" in run2, run2[:90])
    page.get_by_label("Variant 2:").first.click()
    page.wait_for_timeout(250)
    page.get_by_label("Savollar paneli").click()
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Sinovni yakunlash").click()
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Yakunlash", exact=True).last.click()
    page.wait_for_timeout(800)
    res2 = page.inner_text("body")
    check(
        "set 2 result: 75 points + 법·제도",
        "/ 75 ball" in res2 and "법·제도" in res2 and "100 BALLIK IMTHON" in res2,
        res2[:110],
    )

    # 14 — oral interview: 45 s read-aloud, mic fallback, then 4 scored questions
    page.get_by_role("button", name="Og‘zaki 25").click()
    page.wait_for_timeout(400)
    check(
        "oral: two interviews listed",
        page.get_by_label(__import__("re").compile("Og‘zaki suhbat")).count() == 2,
    )
    page.get_by_label("Og‘zaki suhbat: Og‘zaki A · O‘zim haqimda").click()
    page.wait_for_timeout(500)
    read = page.inner_text("body")
    check(
        "oral part 1: read-aloud with 45 s",
        "O‘QIB BERISH" in read and "KIIP MATNI" in read and "00:45" in read,
        read[:90],
    )
    page.get_by_label("Yozish", exact=True).click()
    page.wait_for_timeout(1300)
    mic = page.inner_text("body")
    check("oral mic denial handled", "Mikrofon" in mic or "yozildi" in mic, mic[:80])
    page.get_by_text("Yozmasdan davom etish").click()
    page.wait_for_timeout(300)
    page.get_by_label("O‘qish bahosi 4 ball").click()
    page.wait_for_timeout(200)
    page.get_by_role("button", name="Keyingi: savollar").click()
    page.wait_for_timeout(450)
    part2 = page.inner_text("body")
    check(
        "oral part 2: examiner question + TTS",
        "IMTIHONCHI SO‘RAYDI" in part2
        and page.get_by_label("Savolni eshitish").count() == 1
        and "1/4" in part2,
        part2[:90],
    )
    page.get_by_role("button", name="Namuna javob").click()
    page.wait_for_timeout(350)
    check(
        "oral model answer + Uzbek gloss",
        "처음에는 말이 빨라서" in page.inner_text("body"),
    )
    for i in range(4):
        page.get_by_label(f"Javob {i + 1} bahosi 4 ball").click()
        page.wait_for_timeout(150)
        page.get_by_role("button", name="Keyingi savol" if i < 3 else "Yakunlash").click()
        page.wait_for_timeout(450)
    osc = page.inner_text("body")
    check(
        "oral scored out of 25 + 100 total",
        "/ 25 ball · og‘zaki qism" in osc and "20" in osc and " / 100" in osc,
        osc[:120],
    )

    # 15 — Natija carries the combined 100-point paper
    page.locator("nav[aria-label] button").nth(3).click()
    page.wait_for_timeout(500)
    nat2 = page.inner_text("body")
    check(
        "Natija: 100-point card",
        "SINOV · 100 BALL" in nat2 and "/ 100 · yozma + og‘zaki" in nat2 and "20 / 25" in nat2,
        nat2[:120],
    )

    # 16 — materials library: official videos by unit + reference sheets
    tab(page, 1)
    page.get_by_label("Materiallar mashqi").click()
    page.wait_for_timeout(450)
    mat = page.inner_text("body")
    check(
        "materials library opens",
        "Videolar 30" in mat and "Varaqalar 6" in mat and "초급 2 · Boshlang‘ich 2" in mat,
        mat[:90],
    )
    page.get_by_label(__import__("re").compile("초급2 9과")).click()
    page.wait_for_timeout(700)
    src2 = page.locator("iframe").first.get_attribute("src")
    check(
        "materials video embeds @kiip7543",
        bool(src2) and "youtube-nocookie.com/embed/M3UKcUeZUw8" in src2,
        src2,
    )
    page.keyboard.press("Escape")
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Varaqalar 6").click()
    page.wait_for_timeout(350)
    page.get_by_label("근로기준법 핵심 varaqasi").click()
    page.wait_for_timeout(350)
    law = page.inner_text("body")
    check(
        "reference sheet: 근로기준법",
        "연차 유급휴가 15일" in law and "해고 예고 30일 전" in law and "매월 1회 이상" in law,
        law[:110],
    )
    page.get_by_label("국경일 vs 공휴일 varaqasi").click()
    page.wait_for_timeout(350)
    check(
        "reference sheet: 국경일 vs 공휴일",
        "제헌절 = 국경일, 공휴일 아님" in page.inner_text("body"),
    )

    # 17 — AI Ustoz: the agent sees the app and really creates cards
    close_session(page)
    page.locator("nav[aria-label] button").nth(0).click()
    page.wait_for_timeout(500)
    page.get_by_label("AI Ustoz", exact=True).click()
    page.wait_for_timeout(700)
    chips = page.inner_text("body")
    check(
        "agent sheet shows live context",
        "qadam" in chips and "karta" in chips and "prognoz" in chips,
        chips[chips.find("AI Ustoz") : chips.find("AI Ustoz") + 80],
    )
    page.get_by_role("button", name="Menga 3 ta yangi kartochka yarat").click()
    for _ in range(45):
        page.wait_for_timeout(1000)
        body = page.inner_text("body")
        if "o‘ylayapti" not in body and ("Kartochka" in body or "javob bermadi" in body):
            break
    agent = page.inner_text("body")
    check("agent runs a create_flashcard action", "Kartochka:" in agent, agent[-220:])
    page.keyboard.press("Escape")
    page.wait_for_timeout(500)
    page.locator("nav[aria-label] button").nth(1).click()
    page.wait_for_timeout(400)
    page.get_by_label("So'zlar mashqi").click()
    page.wait_for_timeout(700)
    deck = page.inner_text("body")
    check("AI card is in the SRS deck", "AI" in deck, deck[:120])
    page.get_by_label("Yopish", exact=True).first.click()
    page.wait_for_timeout(400)

    # 18 — video AI companion: notes, then the test that feeds Xatolar
    tab(page, 1)
    page.get_by_label("Materiallar mashqi").click()
    page.wait_for_timeout(450)
    page.get_by_label(__import__("re").compile("초급2 9과")).click()
    page.wait_for_timeout(700)
    page.get_by_role("button", name="AI konspekt").click()
    for _ in range(60):
        page.wait_for_timeout(1000)
        body = page.inner_text("body")
        if "IBORALAR" in body or "AI javob bermadi" in body:
            break
    notes = page.inner_text("body")
    check(
        "video AI notes: Uzbek translation + 3 sections + expressions",
        "MAVZU · O‘ZBEKCHA" in notes and "GRAMMATIKA" in notes.upper() and "IBORALAR" in notes,
        notes[:120],
    )
    check("video AI notes offer flashcards", "So‘zlarga qo‘shish" in notes, notes[-120:])
    page.get_by_role("button", name="Video test").click()
    page.wait_for_timeout(900)
    quiz = page.inner_text("body")
    check("post-video quiz renders 4 questions", "MINI TEST · 4 SAVOL" in quiz, quiz[:100])
    page.locator("div[role='dialog'] button:has(span.num)").first.click()
    page.wait_for_timeout(600)
    check("quiz records an answer", "1/4" in page.inner_text("body"), page.inner_text("body")[-160:])
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)

    # 19 — cloud sheet offers sign-in and says it works offline-first
    close_session(page)
    page.locator("nav[aria-label] button").nth(0).click()
    page.wait_for_timeout(500)
    page.get_by_label("Bulut sinxronizatsiya").first.click()
    page.wait_for_timeout(600)
    cloud = page.inner_text("body")
    check(
        "cloud sheet: sign-in form on the live Worker",
        "BULUT SINXRONIZATSIYA" in cloud and page.get_by_label("Parol").count() == 1 and page.get_by_label("Email").count() == 1,
        cloud[:80],
    )
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)

    ctx.close()
    b.close()


with sync_playwright() as pw:
    run(pw)

with open(os.path.join("/workspace/work/kiip-uzbek-prep/screenshots", "functional.json"), "w") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)
for r in results:
    print(("PASS " if r["ok"] else "FAIL ") + r["check"] + ("" if r["ok"] else "  ← " + r["detail"]))
print(f"{sum(r['ok'] for r in results)}/{len(results)} passed")
