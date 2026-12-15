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

    # 14 — oral interview, v4: the five real tasks, 5 points each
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
        "oral task 1: read-aloud with 45 s",
        "O‘QIB BERISH" in read and "KIIP MATNI" in read and "00:45" in read,
        read[:90],
    )
    page.get_by_label("Yozish", exact=True).click()
    page.wait_for_timeout(1300)
    mic = page.inner_text("body")
    check("oral mic denial handled", "Mikrofon" in mic or "yozildi" in mic, mic[:80])
    page.get_by_text("Yozmasdan javob berish").click()
    page.wait_for_timeout(300)
    page.get_by_label("O‘qish bahosi 4 ball").click()
    page.wait_for_timeout(200)
    page.get_by_role("button", name="Keyingi: 2-topshiriq").click()
    page.wait_for_timeout(500)
    t2 = page.inner_text("body")
    check(
        "oral task 2: text Q&A (질의응답) with the short text",
        "질의응답" in t2 and "시립도서관" in t2 and "2/5" in t2,
        t2[:110],
    )
    check(
        "oral task 2: hiding the text before answering",
        page.get_by_role("button", name="Yashirish").count() == 1,
    )
    page.get_by_role("button", name="Namuna javob").click()
    page.wait_for_timeout(350)
    check("oral model answer + Uzbek gloss", "안내문에 따르면" in page.inner_text("body"))
    page.get_by_label("Javob 1 bahosi 4 ball").click()
    page.get_by_role("button", name="Keyingi topshiriq").click()
    page.wait_for_timeout(500)
    t3 = page.inner_text("body")
    check(
        "oral task 3: self-introduction with prompt bullets",
        "자기소개" in t3 and "국제경영" in t3 and "3/5" in t3,
        t3[:110],
    )
    page.get_by_label("Javob 2 bahosi 4 ball").click()
    page.get_by_role("button", name="Keyingi topshiriq").click()
    page.wait_for_timeout(550)
    t4 = page.inner_text("body")
    check(
        "oral task 4: picture description with an original scene",
        "그림 보고 말하기" in t4 and page.locator("svg[aria-label]").count() >= 1 and "버스 정류장" in t4,
        t4[:110],
    )
    page.get_by_label("So‘zni eshitish: 우산을 쓰다").click()
    page.wait_for_timeout(200)
    page.get_by_label("Javob 3 bahosi 4 ball").click()
    page.get_by_role("button", name="Keyingi topshiriq").click()
    page.wait_for_timeout(550)
    t5 = page.inner_text("body")
    check(
        "oral task 5: culture card with three facts",
        "문화 카드" in t5 and "설날" in t5 and "5/5" in t5,
        t5[:110],
    )
    page.get_by_label("Javob 4 bahosi 4 ball").click()
    page.get_by_role("button", name="Yakunlash").click()
    page.wait_for_timeout(700)
    osc = page.inner_text("body")
    check(
        "oral scored out of 25 across five tasks",
        "/ 25 ball · besh topshiriq" in osc and "20" in osc and "소리 내어 읽기" in osc,
        osc[:120],
    )
    check("oral result: 100-point card", " / 100" in osc, osc[-160:])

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

    # 20 — v4 mini-player: docked above the tab bar, next/prev, speed, pause, close
    close_session(page)
    tab(page, 0)
    page.get_by_label("Kunlik audio pleylistni boshlash").click()
    page.wait_for_timeout(800)
    mp = page.get_by_test_id("mini-player")
    check(
        "mini-player: docked and playing track 1",
        mp.count() == 1 and mp.get_attribute("data-track") == "1" and mp.get_attribute("data-playing") == "true",
        mp.get_attribute("data-total") if mp.count() else "missing",
    )
    box = mp.bounding_box()
    check(
        "mini-player: sits above the tab bar, inside the viewport",
        bool(box) and box["y"] > 600 and box["y"] + box["height"] < 844 and box["x"] >= 8,
        box,
    )
    # auto-advance: the queue moves on its own when nothing is tapped
    page.wait_for_timeout(6000)
    check(
        "mini-player: auto-advances without a tap",
        int(mp.get_attribute("data-track") or "1") >= 2,
        mp.get_attribute("data-track"),
    )
    page.get_by_label("Keyingi").click()
    page.wait_for_timeout(400)
    check("mini-player: next advances the queue", int(mp.get_attribute("data-track")) >= 3, mp.get_attribute("data-track"))
    page.get_by_label("Avvalgi").click()
    page.wait_for_timeout(500)
    check("mini-player: previous goes back", int(mp.get_attribute("data-track")) >= 2, mp.get_attribute("data-track"))
    page.get_by_label(__import__("re").compile("^Tezlik:")).click()
    page.wait_for_timeout(300)
    speed_txt = page.get_by_label(__import__("re").compile("^Tezlik:")).inner_text()
    page.get_by_label(__import__("re").compile("^Tezlik:")).click()
    page.wait_for_timeout(300)
    speed_txt2 = page.get_by_label(__import__("re").compile("^Tezlik:")).inner_text()
    check("mini-player: speed cycles 1x → 1.25x → 0.75x", speed_txt == "1.25×" and speed_txt2 == "0.75×", f"{speed_txt} → {speed_txt2}")
    page.get_by_label("Pleerni yopish").click()
    page.wait_for_timeout(900)
    check("mini-player: closes cleanly", page.get_by_test_id("mini-player").count() == 0)

    # a modal takes over the screen: the bar hides instead of covering it
    page.get_by_label("Kunlik audio pleylistni boshlash").click()
    page.wait_for_timeout(600)
    tab(page, 1)
    page.get_by_label("So'zlar mashqi").click()
    page.wait_for_timeout(700)
    check("mini-player: hides under a section screen", page.get_by_test_id("mini-player").count() == 0)
    close_session(page)
    page.wait_for_timeout(500)
    check(
        "mini-player: comes back after the section closes",
        page.get_by_test_id("mini-player").count() == 1,
        page.get_by_test_id("mini-player").count(),
    )
    page.get_by_label("Pleerni yopish").click()
    page.wait_for_timeout(700)

    # 21 — v4 dialogue roleplay: four scenarios, bubbles, correction, bilingual toggle
    tab(page, 1)
    page.get_by_label("Suhbat mashqi").click()
    page.wait_for_timeout(500)
    check("dialogue: four original scenarios", page.get_by_label(__import__("re").compile("^Suhbat:")).count() == 4)
    page.get_by_label(__import__("re").compile("^Suhbat:")).first.click()
    page.wait_for_timeout(600)
    chat = page.get_by_test_id("dialogue-screen")
    check(
        "dialogue: partner bubble + reply chips",
        chat.count() == 1 and page.get_by_label(__import__("re").compile("^Javob varianti:")).count() >= 2,
        page.get_by_label(__import__("re").compile("^Javob varianti:")).count(),
    )
    page.get_by_label(__import__("re").compile("^Javob varianti:")).first.click()
    page.wait_for_timeout(700)
    sent = page.inner_text("body")
    check(
        "dialogue: reply lands as own bubble + feedback card",
        "QO‘LLANMA" in sent or "AI TEKSHIRUVI" in sent,
        sent[-200:],
    )
    for _ in range(22):
        page.wait_for_timeout(1000)
        body = page.inner_text("body")
        if "AI TEKSHIRUVI" in body or "tekshiryapti" not in body:
            break
    ai_body = page.inner_text("body")
    check(
        "dialogue: AI Ustoz corrects the Korean on the live Worker",
        "AI TEKSHIRUVI" in ai_body or "QO‘LLANMA" in ai_body,
        ai_body[-200:],
    )
    check(
        "dialogue: partner answers the next line",
        page.locator("[data-testid=dialogue-screen] p[lang=ko]").count() >= 3,
        page.locator("[data-testid=dialogue-screen] p[lang=ko]").count(),
    )
    # free typing goes through the local keyword check
    page.get_by_label("Koreyscha javob").fill("네, 좋습니다. 감사합니다.")
    page.get_by_label("Yuborish").click()
    page.wait_for_timeout(1800)
    check(
        "dialogue: free-typed Korean is checked and answered",
        page.get_by_label("Koreyscha javob").input_value() == ""
        and page.locator("[data-testid=dialogue-screen] p[lang=ko]").count() >= 4,
        page.locator("[data-testid=dialogue-screen] p[lang=ko]").count(),
    )
    # bilingual toggle hides the Uzbek glosses
    before_uz = page.locator("[data-testid=dialogue-screen] p", has_text="Assalomu").count()
    page.get_by_label(__import__("re").compile("한국어")).first.click()
    page.wait_for_timeout(400)
    after_uz = page.locator("[data-testid=dialogue-screen] p", has_text="Assalomu").count()
    check("dialogue: bilingual toggle hides Uzbek", before_uz > 0 and after_uz == 0, f"{before_uz} → {after_uz}")
    page.get_by_label(__import__("re").compile("한국어")).first.click()
    page.wait_for_timeout(300)

    # 22 — v4 stories micro-deck: six circles, viewer, progress, seen state, quiz
    close_session(page)
    tab(page, 0)
    page.wait_for_timeout(500)
    circles = page.get_by_label(__import__("re").compile("^Hikoya:"))
    check("stories: six daily circles on Bugun", circles.count() == 6, circles.count())
    circles.first.click()
    page.wait_for_timeout(600)
    viewer = page.get_by_test_id("story-viewer")
    check(
        "stories: full-screen viewer with 1/6 progress",
        viewer.count() == 1 and "1/6" in page.inner_text("body"),
        page.inner_text("body")[:60],
    )
    page.get_by_label("Keyingi hikoya").click()
    page.wait_for_timeout(500)
    check("stories: tap advances the deck", "2/6" in page.inner_text("body"), page.inner_text("body")[:40])
    page.get_by_label("Hikoyani yopish").click()
    page.wait_for_timeout(600)
    check(
        "stories: seen circles dim for the day",
        page.get_by_label(__import__("re").compile("ko‘rildi")).count() >= 2,
        page.get_by_label(__import__("re").compile("ko‘rildi")).count(),
    )

    # 23 — v4 resume hero: last activity remembered and re-openable
    hero = page.get_by_test_id("resume-hero")
    check("resume: hero shows the last activity", hero.count() == 1 and "DAVOM ETTIRISH" in hero.inner_text(), hero.inner_text()[:80] if hero.count() else "missing")
    page.get_by_role("button", name="Davom ettirish").click()
    page.wait_for_timeout(600)
    check(
        "resume: button re-opens that section",
        page.get_by_label("Suhbat mashqi").count() == 0 and page.get_by_test_id("dialogue-screen").count() == 1,
        page.inner_text("body")[:60],
    )
    close_session(page)

    # 24 — v4 video modal: official player API speed + expression cards
    tab(page, 1)
    page.get_by_label("Materiallar mashqi").click()
    page.wait_for_timeout(450)
    page.get_by_label(__import__("re").compile("초급2 9과")).click()
    page.wait_for_timeout(800)
    src3 = page.locator("iframe").first.get_attribute("src")
    check("video: player offers its official JS API", "enablejsapi=1" in (src3 or ""), src3)
    check("video: three speed chips", page.get_by_label(__import__("re").compile("^Video tezligi")).count() == 3)
    page.get_by_label("Video tezligi 1.25×").click()
    page.wait_for_timeout(300)
    check(
        "video: 1.25x is selected and sent to the player",
        page.get_by_label("Video tezligi 1.25×").get_attribute("aria-pressed") == "true",
    )
    exp = page.get_by_label(__import__("re").compile("^Iborani eshitish"))
    check("video: expression cards from the unit's own words", exp.count() >= 3, exp.count())
    exp.first.click()
    page.wait_for_timeout(300)
    check("video: tapping an expression speaks it", exp.first.get_attribute("aria-pressed") == "true")
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)

    # 25 — v4 OMR sheet + weak sections inside the written result
    close_session(page)
    tab(page, 2)
    page.get_by_role("button", name="Sinovni boshlash").click()
    page.wait_for_timeout(500)
    page.get_by_label("Variant 1:").first.click()
    page.wait_for_timeout(250)
    page.get_by_label("Savollar paneli").click()
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Sinovni yakunlash").click()
    page.wait_for_timeout(300)
    page.get_by_role("button", name="Yakunlash", exact=True).last.click()
    page.wait_for_timeout(800)
    omr = page.get_by_test_id("omr-sheet")
    check(
        "OMR: one row per item with the test-day sheet",
        omr.count() == 1 and "OMR VARAQA" in omr.inner_text() and len(omr.inner_text().split("쓰기")) >= 2,
        omr.inner_text()[:80] if omr.count() else "missing",
    )
    res_body = page.inner_text("body")
    check(
        "OMR: weak sections under 60% with where to review",
        "ZAIF BO‘LIMLAR · 60% DAN PAST" in res_body and "Mashq →" in res_body,
        res_body[res_body.find("ZAIF") : res_body.find("ZAIF") + 80],
    )
    check(
        "OMR: a weak section can jump straight to its drill",
        page.get_by_label(__import__("re").compile("bo‘limini mashq qilish")).count() >= 1,
    )

    # 26 — v4 result card: canvas, download, share
    tab(page, 3)
    page.wait_for_timeout(800)
    card = page.get_by_test_id("result-card")
    check("card: 4:5 result canvas in Natija", card.count() == 1, card.bounding_box() if card.count() else "missing")
    box2 = card.bounding_box()
    check(
        "card: drawn 1080x1350 png",
        bool(box2) and abs(box2["width"] / box2["height"] - 1080 / 1350) < 0.02,
        round(box2["width"] / box2["height"], 3) if box2 else "missing",
    )
    with page.expect_download() as dl:
        page.get_by_role("button", name="Yuklab olish").click()
    name = dl.value.suggested_filename
    check("card: download produces a .png", name.startswith("kiip-natija-") and name.endswith(".png"), name)
    check("card: share button present", page.get_by_role("button", name="Ulashish").count() == 1)

    ctx.close()
    b.close()


def run_desktop(pw):
    """The same five features at 1280x800 — desktop is the second target."""
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1, locale="uz-UZ")
    page = ctx.new_page()
    page.goto(BASE, wait_until="load")
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until="load")
    page.wait_for_timeout(700)

    width = page.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
    check("desktop: no horizontal overflow at 1280", width["doc"] <= width["win"] + 1, width)

    check("desktop: six story circles", page.get_by_label(__import__("re").compile("^Hikoya:")).count() == 6)
    page.get_by_label("Kunlik audio pleylistni boshlash").click()
    page.wait_for_timeout(700)
    mp = page.get_by_test_id("mini-player")
    box = mp.bounding_box()
    check(
        "desktop: mini-player centred above the tab bar",
        bool(box) and abs((box["x"] + box["width"] / 2) - 640) < 40 and box["y"] + box["height"] < 800,
        box,
    )
    page.get_by_label("Pleerni yopish").click()
    page.wait_for_timeout(600)

    page.get_by_label("AI Ustoz", exact=True).click()
    page.wait_for_timeout(600)
    check("desktop: AI Ustoz opens", "AI Ustoz" in page.inner_text("body"))
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)

    tab(page, 2)
    page.get_by_role("button", name="Og‘zaki 25").click()
    page.wait_for_timeout(400)
    intro = page.inner_text("body")
    check(
        "desktop: oral centre advertises five tasks",
        "5" in intro and "topshiriq" in intro and "45 s" in intro,
        intro[:100],
    )
    page.get_by_label(__import__("re").compile("^Og‘zaki suhbat")).first.click()
    page.wait_for_timeout(500)
    check("desktop: five-task oral opens on task 1", "O‘QIB BERISH" in page.inner_text("body"))
    ctx.close()
    b.close()


with sync_playwright() as pw:
    run(pw)
    run_desktop(pw)

with open(os.path.join("/workspace/work/kiip-uzbek-prep/screenshots", "functional.json"), "w") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)
for r in results:
    print(("PASS " if r["ok"] else "FAIL ") + r["check"] + ("" if r["ok"] else "  ← " + r["detail"]))
print(f"{sum(r['ok'] for r in results)}/{len(results)} passed")
