"""v7 functional flow: finish a TOPIK mock, get the certificate, scan it, download the workbook.

    python3 scripts/v7-flow.py
"""
import os
import pathlib
from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_URL", "https://kiip-uzbek-prep.pages.dev/")
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots" / "v7"
TOKEN = (ROOT / ".v7token").read_text().strip() if (ROOT / ".v7token").exists() else ""
errors: list[str] = []
checks: list[tuple[str, bool]] = []


def check(name, ok):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name)


def attach(page):
    page.on("pageerror", lambda e: errors.append(f"pageerror:{e}"))
    page.on("console", lambda m: errors.append(f"console:{m.type}:{m.text}") if m.type == "error" else None)


def launch(pw, width=390, height=844, mobile=True):
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell"),
        args=["--no-sandbox"],
    )
    ctx = b.new_context(viewport={"width": width, "height": height}, device_scale_factor=2 if mobile else 1)
    if TOKEN:
        ctx.add_init_script(f"localStorage.setItem('kiip-uz.token.v1', {TOKEN!r})")
    page = ctx.new_page()
    attach(page)
    return b, ctx, page


with sync_playwright() as pw:
    b, ctx, page = launch(pw)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2600)

    # ── TOPIK I full mock ────────────────────────────────────────────────────
    page.get_by_test_id("tabbar").locator("button").nth(2).click()
    page.wait_for_timeout(700)
    page.get_by_role("button", name="TOPIK I", exact=True).click()
    page.wait_for_timeout(600)
    page.get_by_test_id("track-mock").click()
    page.wait_for_timeout(900)
    check("mock started", page.get_by_test_id("track-exam").count() == 1)

    for i in range(40):
        opts = page.locator('[data-testid="track-exam"] button[aria-pressed]')
        if opts.count() == 0:
            break
        opts.first.click()
        page.wait_for_timeout(90)
        submit = page.get_by_test_id("track-submit")
        if submit.count():
            submit.click()
            break
        nxt = page.get_by_role("button", name="Keyingi", exact=True)
        if nxt.count():
            nxt.click()
        page.wait_for_timeout(120)

    page.wait_for_timeout(3500)
    check("mock result", page.get_by_test_id("track-result").count() == 1)
    shot = OUT / "40-mock-result.png"
    page.screenshot(path=str(shot))
    print("shot", shot)
    certs = page.get_by_test_id("certificate-card")
    check("certificate issued on mock", certs.count() >= 1)
    cert_id = certs.first.get_attribute("data-cert-id") if certs.count() else None
    print("cert", cert_id)

    # ── the same certificate, opened cold with no session ────────────────────
    if cert_id:
        b2, ctx2, p2 = launch(pw)
        p2.goto(f"{BASE}?cert={cert_id}", wait_until="load")
        p2.wait_for_timeout(2200)
        check("qr target verifies publicly", p2.get_by_test_id("cert-verify-page").count() == 1)
        check("recipient on public page", p2.get_by_text("Test A").count() >= 1)
        shot = OUT / "41-cert-from-mock.png"
        p2.screenshot(path=str(shot))
        print("shot", shot)
        b2.close()
    b.close()

    # ── workbook download (desktop: a real file) ─────────────────────────────
    b, ctx, page = launch(pw, 1280, 800, False)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(2400)
    page.get_by_label("Kunlik PDF varaq").click()
    page.wait_for_timeout(700)
    with page.expect_download(timeout=15000) as info:
        page.get_by_test_id("sheet-download").click()
    dl = info.value
    target = OUT / "kunlik-varaq-download.html"
    dl.save_as(str(target))
    text = target.read_text(encoding="utf-8")
    check("download is a standalone html", text.startswith("<!doctype html>"))
    check("download carries the sheet", "Kunlik o‘quv varaqasi" in text and "@page" in text)
    check("download has the print button", "Chop etish / PDF" in text)
    print("saved", target, len(text), "bytes")

    # print layout of the daily sheet
    page.emulate_media(media="print")
    page.wait_for_timeout(400)
    shot = OUT / "42-workbook-print.png"
    page.screenshot(path=str(shot), full_page=True)
    print("shot", shot)
    b.close()

print("\n--- errors ---")
for e in errors:
    print(e)
print(f"\n{sum(1 for _, ok in checks if ok)}/{len(checks)} checks passed, {len(errors)} errors")
