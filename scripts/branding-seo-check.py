#!/usr/bin/env python3
"""Official-branding + SEO live QA for Iqra (https://iqra.useclasspilot.com).

Checks, on the live deployment:
  - Landing (logged out) at 390×844 and 1440×900 in Day and Night: hero H1 + single primary CTA
    above the fold, header/footer logo loaded, zero horizontal overflow, zero console errors.
  - Auth screen lockup (logo + Iqra) from the hero CTA.
  - Static legal pages /privacy and /terms (logo, headings, English section).
  - SEO: robots.txt, sitemap.xml, llms.txt, OG/Twitter meta, JSON-LD graph types.
  - Email templates (rendered from worker/src/mail.ts into tmp/email-*.html): logo present, loads.

Screenshots are written to /workspace/downloads/iqra-branding-*.png
Run: python3 scripts/branding-seo-check.py
"""
import json
import os
import re
import sys
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/")
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

results = []


def check(ok, name, detail=""):
    results.append({"ok": bool(ok), "name": name, "detail": str(detail)[:300]})
    if not ok:
        print(f"FAIL  {name} — {str(detail)[:200]}")


def http(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Iqra-branding-qa/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status, r.headers.get("content-type", ""), r.read().decode("utf-8", "replace")


def overflow(page):
    return page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")


def main():
    # ── static SEO checks ─────────────────────────────────────────────────────
    st, ct, html = http("/")
    check(st == 200, "homepage 200")
    for needle in [
        "https://iqra.useclasspilot.com/iqra-korean-learning-kiip-topik-og-preview.png",
        'property="og:title"', 'property="og:description"', 'property="og:url"', 'rel="canonical"',
        'name="twitter:card"', "application/ld+json", 'href="/privacy"', 'href="/terms"',
        "/iqra-email-logo.png" if "/iqra-email-logo.png" in html else "/iqra-logo.png",
    ]:
        check(needle in html, f"index.html contains {needle[:60]}")
    ld = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    types = set()
    for block in ld:
        try:
            data = json.loads(block)
            for node in data.get("@graph", [data]):
                types.add(node.get("@type"))
        except Exception as e:  # noqa
            check(False, "JSON-LD parses", e)
    for t in ("EducationalOrganization", "WebSite", "WebPage", "ImageObject", "SoftwareApplication", "FAQPage"):
        check(t in types, f"JSON-LD has {t}", types)
    check("aggregateRating" not in html and "reviewCount" not in html, "JSON-LD has no fake ratings")
    m = re.search(r"<title>(.*?)</title>", html, re.S)
    title = m.group(1).replace("&amp;", "&") if m else ""
    check(0 < len(title) <= 60, "<title> fits the SERP (≤ 60 chars)", f"{len(title)}: {title}")
    m = re.search(r'<meta\s+name="description"\s+content="([^"]+)"', html)
    check(m is not None and 70 <= len(m.group(1)) <= 160, "meta description fits the SERP (70–160 chars)", len(m.group(1)) if m else 0)

    # IndexNow key file (Bing, Yandex, Seznam, ChatGPT Search crawl notifications)
    for fn in sorted(os.listdir(os.path.join(ROOT, "public"))):
        if re.fullmatch(r"[0-9a-f]{32}\.txt", fn):
            st, ct, body = http("/" + fn)
            check(st == 200 and body.strip() == fn[:-4], f"IndexNow key file /{fn} served", f"{st} {body[:40]!r}")

    for path, needle, ctype in [
        ("/robots.txt", "Sitemap: https://iqra.useclasspilot.com/sitemap.xml", "text/plain"),
        ("/sitemap.xml", "<loc>https://iqra.useclasspilot.com/privacy</loc>", "xml"),
        ("/llms.txt", "Iqra — a Korean-language learning platform", "text/plain"),
    ]:
        st, ct, body = http(path)
        check(st == 200 and needle in body and ctype in ct, f"{path} live + content", f"{st} {ct}")
    st, _, _ = http("/iqra-email-logo.png")
    check(st == 200, "email logo PNG 200")
    st, _, _ = http("/iqra-korean-learning-kiip-topik-og-preview.png")
    check(st == 200, "OG image PNG 200")

    # ── browser checks ────────────────────────────────────────────────────────
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)

        for (w, h) in [(390, 844), (1440, 900)]:
            for mode in ("light", "dark"):
                ctx = browser.new_context(viewport={"width": w, "height": h}, color_scheme=mode, device_scale_factor=1)
                page = ctx.new_page()
                errors = []
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(BASE + "/", wait_until="domcontentloaded")
                page.wait_for_selector('[data-testid="landing-start"]', timeout=25000)
                page.wait_for_timeout(1500)
                combo = f"{w}x{h}-{mode}"

                check(page.locator("#boot").count() == 0, f"[{combo}] React replaced boot shell")
                check(page.locator("h1").first.is_visible(), f"[{combo}] hero H1 visible")
                title = page.title()
                check("Iqra" in title, f"[{combo}] title has Iqra", title)
                cta = page.locator('[data-testid="landing-start"]')
                box = cta.bounding_box() or {}
                check(bool(box) and box.get("y", 1e9) + box.get("height", 0) <= h, f"[{combo}] primary CTA above the fold", box)
                header_logo = page.evaluate(
                    """() => { const i = document.querySelector('[data-testid="landing-header"] img'); return i ? {ok: i.complete && i.naturalWidth > 0, src: i.getAttribute('src')} : null }"""
                )
                check(bool(header_logo and header_logo.get("ok")), f"[{combo}] header logo loaded", header_logo)
                ov = overflow(page)
                check(ov == 0, f"[{combo}] landing no horizontal overflow", ov)
                page.screenshot(path=os.path.join(OUT, f"iqra-branding-landing-hero-{w}-{mode}.png"))

                # footer lockup at the bottom
                page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                page.wait_for_timeout(900)
                footer_ok = page.evaluate(
                    """() => { const f = document.querySelector('[data-testid="landing-footer"]'); if (!f) return null; const im = f.querySelector('img'); return {text: (f.innerText||'').includes('Iqra'), logo: !!(im && im.complete && im.naturalWidth > 0)} }"""
                )
                check(bool(footer_ok and footer_ok.get("text") and footer_ok.get("logo")), f"[{combo}] footer Iqra lockup + logo", footer_ok)
                page.screenshot(path=os.path.join(OUT, f"iqra-branding-landing-footer-{w}-{mode}.png"))

                # auth screen lockup via hero CTA
                page.evaluate("window.scrollTo(0, 0)")
                page.wait_for_timeout(300)
                cta.click()
                page.wait_for_timeout(1200)
                page.wait_for_function(
                    """() => Array.from(document.querySelectorAll('img')).some(x => (x.getAttribute('src')||'').includes('iqra-logo') && x.offsetWidth > 0 && x.complete && x.naturalWidth > 0)""",
                    timeout=10000,
                )
                auth_logo = page.evaluate(
                    """() => { const i = Array.from(document.querySelectorAll('img')).find(x => (x.getAttribute('src')||'').includes('iqra-logo') && x.offsetWidth > 0); return i ? {ok: i.complete && i.naturalWidth > 0, src: i.getAttribute('src')} : null }"""
                )
                auth_text = page.locator("body").inner_text()
                check(bool(auth_logo and auth_logo.get("ok")), f"[{combo}] auth screen shows Iqra logo", auth_logo)
                check("Iqra" in auth_text, f"[{combo}] auth screen names Iqra")
                check(overflow(page) == 0, f"[{combo}] auth no horizontal overflow", overflow(page))
                page.screenshot(path=os.path.join(OUT, f"iqra-branding-auth-{w}-{mode}.png"))

                real_errors = [e for e in errors if "favicon" not in e.lower()]
                check(len(real_errors) == 0, f"[{combo}] zero console errors", real_errors[:3])
                ctx.close()

        # ── legal pages ───────────────────────────────────────────────────────
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light")
        for path, shot in [("/privacy", "iqra-branding-privacy-page-1440.png"), ("/terms", "iqra-branding-terms-page-1440.png")]:
            page = ctx.new_page()
            page.goto(BASE + path, wait_until="domcontentloaded")
            page.wait_for_timeout(700)
            check(page.locator("h1").first.is_visible(), f"{path} has h1", page.locator("h1").first.inner_text())
            body = page.locator("body").inner_text()
            check("Privacy" in body or "Terms" in body, f"{path} English section present")
            logo = page.evaluate("""() => { const i = document.querySelector('header img'); return i ? (i.complete && i.naturalWidth > 0) : false }""")
            check(bool(logo), f"{path} brand logo loaded")
            check(overflow(page) == 0, f"{path} no horizontal overflow", overflow(page))
            page.screenshot(path=os.path.join(OUT, shot), full_page=False)
            page.close()
        ctx.close()

        # ── email previews ────────────────────────────────────────────────────
        for name, src in [("signup", "tmp/email-signup.html"), ("contact", "tmp/email-contact.html")]:
            fp = os.path.join(ROOT, src)
            if not os.path.exists(fp):
                check(False, f"email preview {name} exists")
                continue
            html_mail = open(fp, encoding="utf-8").read()
            check("https://iqra.useclasspilot.com/iqra-email-logo.png" in html_mail, f"email {name} contains Iqra logo URL")
            page = browser.new_page(viewport={"width": 700, "height": 900})
            page.set_content(html_mail, wait_until="load")
            page.wait_for_timeout(600)
            img_ok = page.evaluate(
                """() => Array.from(document.images).map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0}))"""
            )
            check(all(x["ok"] for x in img_ok) and len(img_ok) >= 1, f"email {name} logo loads", img_ok)
            page.screenshot(path=os.path.join(OUT, f"iqra-branding-email-{name}.png"), full_page=True)
            page.close()

        browser.close()

    failed = [r for r in results if not r["ok"]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    for r in failed:
        print("FAIL", r["name"], r["detail"])
    with open(os.path.join(ROOT, "tmp", "branding-seo-report.json"), "w") as f:
        json.dump(results, f, indent=1)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
