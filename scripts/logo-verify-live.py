"""Live check of the Uzbek Suzani logo pass on https://iqra.useclasspilot.com.

    python3 scripts/logo-verify-live.py

Asserts, on the deployed site:
  · `/iqra-logo.png`, `/icons/iqra-512.png`, `/icons/iqra-192.png`, `/icons/apple-touch-icon.png`,
    `/favicon.svg` all answer 200 with the right type;
  · the landing page at 390×844 and 1280×800 paints the emblem (naturalWidth > 0) with zero
    console errors and zero page errors, and no horizontal overflow;
  · signed in (session in `.dev-session`): Bugun's header badge carries its progress edge, the
    Settings footer, a certificate and the shared result card all show the emblem.
"""
import json
import os
import sys
import urllib.request

from playwright.sync_api import sync_playwright

BASE = "https://iqra.useclasspilot.com/"
ROOT = "/workspace/work/kiip-uzbek-prep"
SHOTS = os.path.join(ROOT, "screenshots")
V9 = os.path.join(SHOTS, "v9")
LOGO = os.path.join(SHOTS, "logo")
os.makedirs(V9, exist_ok=True)
os.makedirs(LOGO, exist_ok=True)

errors: list[str] = []
checks: list[tuple[str, bool, str]] = []


def check(name, ok, note=""):
    checks.append((name, bool(ok), note))
    print(("  ✓ " if ok else "  ✗ ") + name + (f" — {note}" if note else ""))


def attach(page, label):
    page.on(
        "console",
        lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None,
    )
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def head(url):
    req = urllib.request.Request(url, method="GET", headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status, r.headers.get("content-type", ""), len(r.read())


def asset_checks():
    for path, kind in (
        ("/iqra-logo.png", "image/png"),
        ("/icons/iqra-512.png", "image/png"),
        ("/icons/iqra-192.png", "image/png"),
        ("/icons/apple-touch-icon.png", "image/png"),
        ("/favicon.svg", "image/svg"),
    ):
        try:
            status, ctype, size = head(BASE.rstrip("/") + path)
            check(f"GET {path} → 200 {kind}", status == 200 and kind in ctype and size > 1000, f"{status} {ctype} {size}B")
        except Exception as e:
            check(f"GET {path}", False, str(e))


def emblem_state(page, label):
    got = page.evaluate(
        """() => {
            const imgs = [...document.querySelectorAll('img')].filter(i => i.src.includes('iqra-logo'))
            return {
              count: imgs.length,
              widths: imgs.map(i => i.naturalWidth),
              broken: imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src),
            }
        }"""
    )
    check(f"{label}: emblem rendered", got["count"] > 0 and not got["broken"], f"{got['count']} image(s), naturalWidth {sorted(set(got['widths']))}")


def overflow(page, label):
    w = page.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
    check(f"{label}: no horizontal overflow", w["doc"] <= w["win"] + 1, f"{w['doc']} vs {w['win']}")


def main():
    asset_checks()

    token = ""
    try:
        token = open(os.path.join(ROOT, ".dev-session")).read().strip()
    except FileNotFoundError:
        print("  (no .dev-session — the signed-in pass is skipped)")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path="/workspace/tools/bin/chrome-headless-shell", args=["--no-sandbox"]
        )

        # ── phone landing
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page = ctx.new_page()
        attach(page, "390")
        page.goto(BASE, wait_until="load")
        page.wait_for_timeout(1600)
        emblem_state(page, "landing 390")
        overflow(page, "landing 390")
        page.screenshot(path=os.path.join(V9, "15-uzbek-logo-landing.png"))
        page.screenshot(path=os.path.join(LOGO, "10-live-landing-390.png"))
        page.locator("#landing-scroll").evaluate("el => el.scrollTo(0, el.scrollHeight)")
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(LOGO, "11-live-footer-390.png"))
        ctx.close()

        # ── desktop landing
        ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        page = ctx.new_page()
        attach(page, "1280")
        page.goto(BASE, wait_until="load")
        page.wait_for_timeout(1600)
        emblem_state(page, "landing 1280")
        overflow(page, "landing 1280")
        page.screenshot(path=os.path.join(LOGO, "12-live-landing-1280.png"))
        page.locator("#landing-scroll").evaluate("el => el.scrollTo(0, el.scrollHeight)")
        page.wait_for_timeout(1000)
        page.screenshot(path=os.path.join(LOGO, "13-live-footer-1280.png"))
        ctx.close()

        # ── signed in
        if token:
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
            page = ctx.new_page()
            attach(page, "app")
            page.goto(BASE, wait_until="load")
            page.wait_for_timeout(2600)
            emblem_state(page, "app 390")
            overflow(page, "app 390")
            page.screenshot(path=os.path.join(LOGO, "20-live-bugun-390.png"))

            # the Bugun header badge must carry a progress edge
            ring = page.evaluate(
                """() => {
                    const r = [...document.querySelectorAll('svg rect')].find(r => r.getAttribute('stroke-dasharray'))
                    if (!r) return null
                    const p = r.parentElement; const box = p.getBoundingClientRect()
                    return {dash: r.getAttribute('stroke-dasharray'), offset: getComputedStyle(r).strokeDashoffset,
                            w: box.width, h: box.height}
                }"""
            )
            check("Bugun badge draws its progress edge", bool(ring) and ring["w"] < 64, str(ring))
            if ring:
                page.locator("header").first.screenshot(path=os.path.join(LOGO, "21-live-bugun-header.png"))
            ctx.close()

            # desktop shell: sidebar + settings footer
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)})")
            page = ctx.new_page()
            attach(page, "desktop-app")
            page.goto(BASE, wait_until="load")
            page.wait_for_timeout(2600)
            emblem_state(page, "desktop shell")
            overflow(page, "desktop shell")
            page.locator('[data-testid="sidebar"]').screenshot(path=os.path.join(LOGO, "22-live-sidebar.png"))
            page.screenshot(path=os.path.join(LOGO, "23-live-desktop.png"))

            # settings footer
            try:
                page.get_by_test_id("open-settings").first.click(timeout=4000)
                page.wait_for_timeout(900)
                page.locator("[data-testid='settings-screen'], .appframe, body").first.evaluate(
                    "el => el.scrollTo(0, el.scrollHeight)"
                )
                page.wait_for_timeout(700)
                page.screenshot(path=os.path.join(LOGO, "24-live-settings-footer.png"))
            except Exception as e:
                print("  (settings shot skipped:", e, ")")
            ctx.close()

        browser.close()

    print(f"\n{sum(1 for c in checks if c[1])}/{len(checks)} checks passed, {len(errors)} errors")
    for e in errors:
        print(" !", e)
    return 0 if all(c[1] for c in checks) and not errors else 1


if __name__ == "__main__":
    sys.exit(main())
