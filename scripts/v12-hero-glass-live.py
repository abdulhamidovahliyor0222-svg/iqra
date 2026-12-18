#!/usr/bin/env python3
"""v12.1 live verification — Hero glass navbar, editable «Bugungi maqsad» card, anchor flow,
scroll-reveal, and the 1-tap native Telegram app sign-in sheet.

    python3 scripts/v12-hero-glass-live.py            # against https://iqra.useclasspilot.com/
    python3 scripts/v12-hero-glass-live.py --local    # against the local `vite preview` dist

Writes the release screenshots to screenshots/v12/hero-glass-polish*.png and exits non-zero when
any check fails.
"""
import argparse
import os
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = "/workspace/tools/bin/chrome-headless-shell"
OUT = os.path.join(ROOT, "screenshots", "v12")
os.makedirs(OUT, exist_ok=True)

LIVE = "https://iqra.useclasspilot.com/"
LOCAL_PORT = 4193
LOCAL = f"http://127.0.0.1:{LOCAL_PORT}/"

results: list[tuple[str, bool, str]] = []
console_errors: list[str] = []


def check(name, ok, note=""):
    results.append((name, bool(ok), note))
    print(("  ✓ " if ok else "  ✗ ") + name + (f" — {note}" if note else ""))


def attach(page, label):
    page.on("console", lambda m: console_errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append(f"[{label}] pageerror: {e}"))


def prep(page, theme="light", lang=None):
    page.evaluate(
        """([theme, lang]) => {
            localStorage.clear();
            localStorage.setItem('kiip-uz.theme.v2', theme);
            if (lang) localStorage.setItem('kiip-uz.uiLang.v1', lang);
        }""",
        [theme, lang],
    )
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1200)


def scroll_y(page, y):
    page.evaluate("(y) => window.scrollTo({ top: y, behavior: 'instant' })", y)
    page.wait_for_timeout(800)


def header_style(page):
    return page.evaluate(
        """() => {
            const h = document.querySelector('[data-testid=landing-header]');
            const cs = getComputedStyle(h);
            return {
                scrolled: h.getAttribute('data-scrolled'),
                bg: cs.backgroundImage,
                backdrop: cs.backdropFilter || cs.webkitBackdropFilter,
                shadow: cs.boxShadow,
                color: cs.color,
                borderBottom: cs.borderBottomColor,
            };
        }"""
    )


def no_overflow(page, label):
    w = page.evaluate("() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth })")
    check(f"{label}: no horizontal overflow", w["doc"] <= w["win"] + 1, f"{w['doc']} vs {w['win']}")


def jamoa_clip(page, label):
    """#8700 — nothing inside the Jamoa / Certificate cards may be cut off at the right edge."""
    info = page.evaluate(
        """() => {
            const sec = document.querySelector('#jamoa');
            if (!sec) return null;
            const bad = [];
            const clips = (el) => {
                let p = el.parentElement;
                while (p && p !== document.body) {
                    const cs = getComputedStyle(p);
                    const ox = cs.overflowX, oy = cs.overflowY;
                    if (ox !== 'visible' || oy !== 'visible') return p;
                    p = p.parentElement;
                }
                return null;
            };
            for (const el of sec.querySelectorAll('*')) {
                if (el.closest('[data-testid=jamoa-demo-stories]')) continue; // deliberate horizontal story strip
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
                const tag = el.tagName;
                if (!(hasText || tag === 'IMG' || tag === 'INPUT' || tag === 'BUTTON')) continue;
                const c = clips(el);
                if (!c) continue;
                const cb = c.getBoundingClientRect();
                if (r.right > cb.right + 1 || r.left < cb.left - 1) {
                    bad.push({ tag, tid: el.getAttribute('data-testid') || '', cls: (el.className && el.className.toString ? el.className.toString() : '').slice(0, 60), r: Math.round(r.right), clipRight: Math.round(cb.right), txt: (el.textContent || '').trim().slice(0, 30) });
                }
            }
            const secBox = (s) => { const e = sec.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width) }; };
            const certBox = sec.querySelector('[data-testid=certificate-card]')?.getBoundingClientRect();
            const certHost = sec.querySelector('[data-testid=feature-cert]')?.getBoundingClientRect();
            const jamoaHost = sec.querySelector('[data-testid=feature-jamoa]')?.getBoundingClientRect();
            const posts = [...sec.querySelectorAll('[data-testid=jamoa-demo-posts] article')].map((a) => a.getBoundingClientRect());
            const secRect = sec.getBoundingClientRect();
            return {
                bad: bad.slice(0, 12),
                badCount: bad.length,
                certRightOk: !!certBox && !!certHost && certBox.right <= certHost.right + 0.5 && certBox.right <= secRect.right,
                postsRightOk: posts.length > 0 && posts.every((p) => !!jamoaHost && p.right <= jamoaHost.right + 0.5 && p.right <= secRect.right),
                widths: { jamoa: secBox('[data-testid=feature-jamoa]'), cert: secBox('[data-testid=feature-cert]'), certificate: secBox('[data-testid=certificate-card]'), section: secBox('#jamoa') },
            };
        }"""
    )
    check(f"{label}: no text clipped inside #jamoa cards", bool(info) and info["badCount"] == 0, str(info["bad"][:4]) if info else "no #jamoa")
    check(f"{label}: CertificateCard right edge inside its card", bool(info) and info["certRightOk"], str(info["widths"]) if info else "")
    check(f"{label}: Jamoa post cards right edge inside their card", bool(info) and info["postsRightOk"], str(info["widths"]) if info else "")


def scroll_traps(page, label):
    traps = page.evaluate(
        """() => {
            const root = document.querySelector('[data-testid=landing]');
            if (!root) return -1;
            let n = 0;
            for (const el of root.querySelectorAll('*')) {
                const cs = getComputedStyle(el);
                const oy = cs.overflowY;
                if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 8) {
                    // modals / sheets are portals on <body>, never inside the landing tree
                    n++;
                }
            }
            return n;
        }"""
    )
    check(f"{label}: no nested overflow-y scroll trap inside Landing", traps == 0, f"{traps} found")


def check_scrolled_glass(page, label, theme):
    st = header_style(page)
    check(f"{label}: header is scrolled state", st["scrolled"] == "true", str(st["scrolled"]))
    check(f"{label}: frosted glass gradient", "linear-gradient" in st["bg"], st["bg"][:90])
    check(f"{label}: backdrop blur", "blur" in (st["backdrop"] or ""), str(st["backdrop"]))
    check(f"{label}: glow shadow present", "rgba" in st["shadow"] or "rgb" in st["shadow"], st["shadow"][:70])
    if theme == "light":
        check(f"{label}: day gradient tokens", "223, 241, 235" in st["bg"] and "247, 244, 238" in st["bg"] and "216, 239, 232" in st["bg"], st["bg"][:160])
        check(f"{label}: crisp dark ink #15201D", st["color"].replace(" ", "") == "rgb(21,32,29)", st["color"])
        check(f"{label}: day teal glow shadow", "14, 102, 85, 0.12" in st["shadow"], st["shadow"][:90])
        check(f"{label}: white/50 bottom border", st["borderBottom"].replace(" ", "") == "rgba(255,255,255,0.5)", st["borderBottom"])
    else:
        check(f"{label}: night obsidian-emerald gradient", "14, 29, 25" in st["bg"] and "16, 24, 22" in st["bg"] and "13, 33, 28" in st["bg"], st["bg"][:160])
        check(f"{label}: night teal border", "45, 212, 191" in st["borderBottom"] or "2dd4bf" in st["borderBottom"].lower(), st["borderBottom"])
        check(f"{label}: light ink on night glass", "242, 245, 243" in st["color"], st["color"])
    return st


def check_top_glass(page, label):
    st = header_style(page)
    check(f"{label}: header at top is transparent white-on-hero", st["scrolled"] == "false", str(st["scrolled"]))
    check(f"{label}: top ink is white", "255, 255, 255" in st["color"], st["color"])


def anchors(page, label):
    smooth = page.evaluate("() => getComputedStyle(document.documentElement).scrollBehavior")
    check(f"{label}: html scroll-behavior smooth", smooth == "smooth", smooth)
    links = [
        ("#features", "Imkoniyatlar", "[data-testid=landing-platform-strip]", "Iqra ichida nimalar bor|What’s inside Iqra"),
        ("#showcase", "Showcase", "[data-testid=launch-film-section]", "KINEMATIK FILM|KINETIC FILM"),
        ("#jamoa", "Jamoa", "[data-testid=landing-features]", "Jamoa, hikoyalar va QR-sertifikat|Community, stories and QR certificates"),
        ("#ilhom", "Ilhom", "[data-testid=landing-ilhom]", "Xorazm|Samarqand"),
    ]
    for href, _, sel, _text in links:
        scroll_y(page, 0)
        page.click(f"header a[href='{href}']")
        page.wait_for_timeout(1400)
        info = page.evaluate(
            """(sel) => {
                const target = document.querySelector(sel);
                const head = document.querySelector('[data-testid=landing-header]');
                if (!target) return null;
                const r = target.getBoundingClientRect();
                const h = head.getBoundingClientRect();
                return { top: Math.round(r.top), hb: Math.round(h.bottom), hash: location.hash, y: Math.round(window.scrollY) };
            }""",
            sel,
        )
        ok = bool(info) and info["hash"] == href and info["hb"] - 2 <= info["top"] <= info["hb"] + 140
        check(f"{label}: nav {href} lands on its section below the sticky bar", ok, str(info))


def reveal(page, label):
    before = page.evaluate("() => document.querySelectorAll('[data-reveal=out]').length")
    height = page.evaluate("() => document.documentElement.scrollHeight")
    step = 500
    y = 0
    while y < height:
        page.evaluate("(y) => window.scrollTo({ top: y, behavior: 'instant' })", y)
        page.wait_for_timeout(140)
        y += step
    page.evaluate("(y) => window.scrollTo({ top: y, behavior: 'instant' })", height)
    page.wait_for_timeout(900)
    page.evaluate("() => window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait_for_timeout(600)
    after = page.evaluate("() => document.querySelectorAll('[data-reveal=out]').length")
    check(f"{label}: scroll-reveal sections start hidden and reveal in view", before > 0 and after == 0, f"out {before} → {after}")
    st = page.evaluate(
        """() => {
            const el = document.querySelector('[data-testid=landing-privacy]').closest('[data-reveal]');
            if (!el) return null;
            const cs = getComputedStyle(el);
            return { cls: el.className, opacity: cs.opacity, transform: cs.transform, dur: cs.transitionDuration };
        }"""
    )
    ok = bool(st) and "opacity-100" in st["cls"] and "translate-y-0" in st["cls"] and st["opacity"] == "1" and "0.5s" in st["dur"]
    check(f"{label}: revealed section ends opacity-100 translate-y-0 · 500ms", ok, str(st))


def hero_card(page, label):
    pct = lambda: page.locator("[data-testid=hero-preview-pct] [data-odometer]").first.get_attribute("data-odometer")
    xp = lambda: page.locator("[data-testid=hero-preview] .chip-blue [data-odometer]").first.get_attribute("data-odometer")
    count = lambda: page.locator("[data-testid=hero-preview] .t-caption").first.inner_text().replace("\n", " ").strip()
    rows = lambda: page.locator("[data-testid=hero-preview] [data-testid^=hero-task-row-]").count()

    check(f"{label}: starts 67% · +80 XP · 2/3", pct() == "67%" and xp() == "80" and rows() == 3, f"{pct()} · +{xp()} XP · {count()}")
    page.click("[data-testid=hero-task-2]")
    page.wait_for_timeout(600)
    check(f"{label}: tap task 3 → ring 100% and XP 120", pct() == "100%" and xp() == "120", f"{pct()} · +{xp()} XP")
    ring = page.evaluate("() => getComputedStyle(document.querySelector('[data-testid=hero-preview] svg circle:nth-of-type(2)')).stroke")
    check(f"{label}: completed ring turns good-green", "46, 143, 91" in ring or "62, 207, 142" in ring, ring)
    page.click("[data-testid=hero-task-2]")
    page.wait_for_timeout(500)
    check(f"{label}: untap → back to 67% · +80 XP", pct() == "67%" and xp() == "80", f"{pct()} · +{xp()} XP")

    # + add task
    page.click("[data-testid=hero-task-add]")
    page.wait_for_selector("[data-testid=hero-task-input]")
    page.fill("[data-testid=hero-task-input]", "TOPIK so‘zlari: 10 ta karta")
    page.click("[data-testid=hero-task-submit]")
    page.wait_for_timeout(500)
    check(f"{label}: + Vazifa qo‘shish adds a 4th task live", rows() == 4 and "TOPIK so‘zlari" in page.inner_text("[data-testid=hero-tasks]") and pct() == "50%", f"{rows()} rows · {pct()}")
    check(f"{label}: reset appears once the list is edited", page.locator("[data-testid=hero-task-reset]").count() == 1)

    # toggle the added task
    page.click("[data-testid=hero-task-3]")
    page.wait_for_timeout(500)
    check(f"{label}: added task toggles → 75% · +120 XP", pct() == "75%" and xp() == "120", f"{pct()} · +{xp()} XP")

    # edit the added task inline
    page.click("[data-testid=hero-task-edit-3]")
    page.wait_for_selector("[data-testid=hero-task-edit-input-3]")
    page.fill("[data-testid=hero-task-edit-input-3]", "TOPIK so‘zlari · 10 karta")
    page.click("[data-testid=hero-task-edit-save-3]")
    page.wait_for_timeout(500)
    check(f"{label}: inline edit saves the new text", "10 karta" in page.inner_text("[data-testid=hero-task-row-3]"), page.inner_text("[data-testid=hero-task-row-3]").replace("\n", " "))

    # delete the added task
    page.click("[data-testid=hero-task-delete-3]")
    page.wait_for_timeout(500)
    check(f"{label}: delete removes the task → 3 rows · 67%", rows() == 3 and pct() == "67%", f"{rows()} rows · {pct()}")

    # add + reset
    page.click("[data-testid=hero-task-add]")
    page.wait_for_selector("[data-testid=hero-task-input]")
    page.fill("[data-testid=hero-task-input]", "Talaffuz mashqi")
    page.keyboard.press("Enter")
    page.wait_for_timeout(400)
    check(f"{label}: Enter submits the add form", rows() == 4)
    page.click("[data-testid=hero-task-reset]")
    page.wait_for_timeout(500)
    check(f"{label}: Tiklash restores the 3 default tasks at 67%", rows() == 3 and pct() == "67%" and xp() == "80" and page.locator("[data-testid=hero-task-reset]").count() == 0, f"{pct()} · +{xp()} XP")


def hero_card_en(page, label):
    page.click("[data-testid=landing-lang-en]")
    page.wait_for_timeout(600)
    body = page.inner_text("[data-testid=hero-preview]")
    for needle in ["Today’s goal", "tasks done", "Done", "7-day streak", "Add task", "Interactive sample — tap, add or edit tasks"]:
        check(f"{label}: EN hero has «{needle}»", needle in body)
    check(f"{label}: EN hero has no leftover Uzbek", "Bugungi maqsad" not in body and "Vazifa qo‘shish" not in body and "Bajarildi" not in body)
    page.click("[data-testid=hero-task-add]")
    page.wait_for_selector("[data-testid=hero-task-input]")
    ph = page.get_attribute("[data-testid=hero-task-input]", "placeholder")
    check(f"{label}: EN add input placeholder", ph == "New task name…", str(ph))
    page.fill("[data-testid=hero-task-input]", "Practice pronunciation")
    page.click("[data-testid=hero-task-submit]")
    page.wait_for_timeout(400)
    row = page.inner_text("[data-testid=hero-task-row-3]")
    check(f"{label}: EN new task row shows Done/New meta", "New" in row or "Bajarildi" in row, row.replace("\n", " "))
    page.click("[data-testid=hero-task-delete-3]")
    page.wait_for_timeout(300)
    page.click("[data-testid=landing-lang-uz]")
    page.wait_for_timeout(500)
    check(f"{label}: back to UZ restores «Bugungi maqsad»", "Bugungi maqsad" in page.inner_text("[data-testid=hero-preview]"))


def telegram_sheet(page, label, from_auth=False):
    if from_auth:
        page.click("[data-testid=landing-signin]")
        page.wait_for_selector("[data-testid=auth-telegram]", timeout=8000)
        page.click("[data-testid=auth-telegram]")
    else:
        page.click("[data-testid=hero-telegram]")
    page.wait_for_selector("[data-testid=tg-login-sheet]", timeout=8000)
    page.wait_for_selector("[data-testid=tg-login-open-app]", timeout=12000)
    href = page.get_attribute("[data-testid=tg-login-open-app]", "href")
    check(f"{label}: sheet offers Telegram app deep link", bool(href) and href.startswith("https://t.me/iqra_uz_bot?start=login_"), str(href))
    code = page.inner_text("[data-testid=tg-login-code]").strip()
    check(f"{label}: one-time code matches the deep link", href.endswith(code), f"{code} vs {href}")
    status = page.get_attribute("[data-testid=tg-login-status]", "data-phase")
    check(f"{label}: sheet polls (status=ready)", status == "ready", str(status))
    label_txt = page.inner_text("[data-testid=tg-login-open-app]")
    check(f"{label}: 1-tap label present", "1 bosish" in label_txt or "1 tap" in label_txt, label_txt.replace("\n", " "))
    page.click("[data-testid=tg-login-web-toggle]")
    page.wait_for_timeout(500)
    check(f"{label}: Telegram Web widget fallback is inside the sheet", page.locator("[data-testid=tg-login-web-fallback]").count() == 1 and page.locator("[data-testid=tg-login-widget]").count() == 1)
    page.screenshot(path=os.path.join(OUT, "hero-glass-polish-tg-sheet.png")) if not from_auth else None
    page.click("[data-testid=tg-login-close]")
    page.wait_for_timeout(500)
    check(f"{label}: sheet closes cleanly", page.locator("[data-testid=tg-login-sheet]").count() == 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--local", action="store_true")
    ap.add_argument("--shots-only", action="store_true")
    args = ap.parse_args()

    base = LOCAL if args.local else LIVE
    server = None
    if args.local:
        env = dict(os.environ)
        env["PATH"] = NODE + ":" + env.get("PATH", "/usr/bin:/bin")
        server = subprocess.Popen(
            [f"{NODE}/npx", "vite", "preview", "--port", str(LOCAL_PORT), "--strictPort", "--host", "127.0.0.1"],
            cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env,
        )
        for _ in range(80):
            try:
                urllib.request.urlopen(base, timeout=1)
                break
            except Exception:
                time.sleep(0.4)
    print(f"Target: {base}")
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

            # ── 1 · Desktop 1440×900 (Day) ─────────────────────────────────────
            print("\n— Desktop 1440×900 · Day")
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            attach(page, "desktop-day")
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            prep(page, "light", "uz")
            check_top_glass(page, "desktop-day")
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish-top.png"))
            scroll_y(page, 420)
            check_scrolled_glass(page, "desktop-day", "light")
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish-scrolled.png"))
            scroll_y(page, 110)
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish.png"))
            no_overflow(page, "desktop-day")
            scroll_traps(page, "desktop-day")
            reveal(page, "desktop-day")
            anchors(page, "desktop-day")
            scroll_y(page, 320)
            hero_card(page, "desktop-day")
            scroll_y(page, 320)
            hero_card_en(page, "desktop-day")
            scroll_y(page, 0)
            telegram_sheet(page, "desktop-day")
            ctx.close()

            # ── 2 · Desktop dark ───────────────────────────────────────────────
            print("\n— Desktop 1440×900 · Dark")
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            attach(page, "desktop-dark")
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            prep(page, "dark", "uz")
            scroll_y(page, 420)
            check_scrolled_glass(page, "desktop-dark", "dark")
            no_overflow(page, "desktop-dark")
            scroll_y(page, 110)
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish-dark.png"))
            ctx.close()

            # ── 3 · Mobile 390×844 (Day + Dark) ────────────────────────────────
            print("\n— Mobile 390×844 · Day")
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            attach(page, "mobile-day")
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            prep(page, "light", "uz")
            check_top_glass(page, "mobile-day")
            scroll_y(page, 430)
            check_scrolled_glass(page, "mobile-day", "light")
            no_overflow(page, "mobile-day")
            scroll_traps(page, "mobile-day")
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish-mobile.png"))
            reveal(page, "mobile-day")
            jamoa_clip(page, "mobile-day")
            page.evaluate("() => document.querySelector('#jamoa').scrollIntoView({ block: 'start', behavior: 'instant' })")
            page.wait_for_timeout(700)
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish-jamoa-mobile.png"))
            page.locator("[data-testid=feature-cert]").screenshot(path=os.path.join(OUT, "hero-glass-polish-cert-mobile.png"))
            page.locator("[data-testid=feature-jamoa]").screenshot(path=os.path.join(OUT, "hero-glass-polish-jamoa-card-mobile.png"))
            # the hero card on a phone: every row fits, add/edit/delete all work by touch
            page.evaluate("() => document.querySelector('[data-testid=hero-preview]').scrollIntoView({ block: 'center' })")
            page.wait_for_timeout(600)
            box = page.evaluate(
                """() => {
                    const el = document.querySelector('[data-testid=hero-preview]');
                    const r = el.getBoundingClientRect();
                    const rows = [...document.querySelectorAll('[data-testid^=hero-task-row-]')];
                    const clipped = rows.filter((row) => {
                        const rr = row.getBoundingClientRect();
                        return rr.left < 0 || rr.right > window.innerWidth + 0.5;
                    }).length;
                    const labelTrunc = rows.filter((row) => {
                        const lbl = row.querySelector('.truncate');
                        return lbl ? lbl.scrollWidth > lbl.clientWidth + 1 : false;
                    }).length;
                    const actions = [...document.querySelectorAll('[data-testid^=hero-task-edit-], [data-testid^=hero-task-delete-]')].map((b) => {
                        const r = b.getBoundingClientRect();
                        return [Math.round(r.width), Math.round(r.height)];
                    });
                    return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), clipped, labelTrunc, actions };
                }"""
            )
            check("mobile-day: hero card fits 390px", box["left"] >= 0 and box["right"] <= 390 and box["clipped"] == 0, str(box))
            check("mobile-day: task labels are not truncated", box["labelTrunc"] == 0, f"{box['labelTrunc']} truncated of {len(box['actions'])//2}")
            hero_card(page, "mobile-day")
            scroll_y(page, 0)
            telegram_sheet(page, "mobile-day")
            ctx.close()

            print("\n— Mobile 390×844 · Dark")
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            attach(page, "mobile-dark")
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            prep(page, "dark", "uz")
            scroll_y(page, 430)
            check_scrolled_glass(page, "mobile-dark", "dark")
            no_overflow(page, "mobile-dark")
            page.screenshot(path=os.path.join(OUT, "hero-glass-polish-mobile-dark.png"))
            ctx.close()

            # ── 4 · Auth screen → Telegram sheet ───────────────────────────────
            print("\n— Auth screen (desktop) · Telegram sheet")
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            attach(page, "auth-tg")
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            prep(page, "light", "uz")
            telegram_sheet(page, "auth-tg", from_auth=True)
            ctx.close()

            browser.close()
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except Exception:
                server.kill()

    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots → {OUT}")
    print(f"Console/page errors: {len(console_errors)}")
    for e in console_errors[:10]:
        print("   ", e)
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    for name, _ok, note in failed:
        print("  FAILED:", name, "—", note)
    sys.exit(1 if failed or console_errors else 0)


if __name__ == "__main__":
    main()
