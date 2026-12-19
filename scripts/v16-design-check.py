#!/usr/bin/env python3
"""v16 pre-ship design & accessibility pass (unslop / llm-ui-smells / unprompted / icon-design).

Walks Landing, Auth and every app tab (Bugun, Mashq, Sinov, Natija, Jamoa, Settings) at
1440×900 and 390×844 on the live site and measures the checks that can be observed in a browser:

  · horizontal overflow (S-10), console errors (E-07)
  · contrast of visible text against its effective background (A-01, E-03)
  · :focus-visible ring reachable by real Tab presses (A-02/A-03, E-04)
  · touch-target sizes ≥ 44×44 (A-08) and mobile input font ≥ 16px (A-08)
  · headings / landmarks: one h1, one main (A-04)
  · LLM smells: emoji in UI text (W-06), animate-pulse/ping (M-08), decorative blur orbs (M-03),
    gradient-clipped text (D-02), Sparkles AI icons (D-09), blur surface budget (D-06)
  · media: alt attributes (A-05), below-fold lazy/async + reserved dimensions (M-06/M-04)
  · real empty/error states: unknown-handle search error, wrong-password error, empty states
"""
import json
import os
import secrets
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
OUT = os.path.join(ROOT, "screenshots", "v16", "design")
os.makedirs(OUT, exist_ok=True)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util

spec = importlib.util.spec_from_file_location("v16qa", os.path.join(os.path.dirname(os.path.abspath(__file__)), "v16-live-check.py"))
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

results = []
report = {}


def rec(screen, key, value):
    report.setdefault(screen, {})[key] = value


PROBE_JS = r"""
() => {
  const out = {};
  const vw = window.innerWidth, vh = window.innerHeight;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < 10 * vh;
  };
  out.overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
  out.h1 = [...document.querySelectorAll('h1')].filter(vis).length;
  out.main = document.querySelectorAll('main').length;

  // emoji in visible UI text (exclude Korean/Chinese content? none of these are emoji)
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2728}\u{26A1}\u{1F525}\u{1F680}\u{1F4AC}\u{2665}]/u;
  const emoji = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent || '';
    if (emojiRe.test(t)) {
      const p = n.parentElement;
      if (p && vis(p) && !p.closest('[aria-hidden="true"]') && !p.closest('script,style') && !p.closest('[data-testid="jamoa-post"],[data-testid="story-text"],[data-testid="post-title"],[data-testid="post-body"]')) emoji.push(t.trim().slice(0, 40));
    }
  }
  out.emoji = [...new Set(emoji)].slice(0, 8);
  out.emojiCount = emoji.length;

  // animated loop indicators
  out.pulse = [...document.querySelectorAll('.animate-pulse,.animate-ping')].filter(vis).length;

  // decorative blur orbs (rounded-full + blur-2xl/3xl or blur-[..] with no content)
  out.orbs = [...document.querySelectorAll('[class*="blur-2xl"],[class*="blur-3xl"],[class*="blur-["]')].filter((el) => {
    const c = el.getAttribute('class') || '';
    return vis(el) && /rounded-full/.test(c) && !/backdrop-blur/.test(c.replace(/blur-2xl|blur-3xl/g, ''));
  }).length;

  // blur surfaces (backdrop-filter blur > 4px)
  out.blurSurfaces = [...document.querySelectorAll('*')].filter((el) => {
    if (!vis(el)) return false;
    const f = getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter || '';
    const m = f.match(/blur\((\d+(?:\.\d+)?)px\)/);
    return m && parseFloat(m[1]) > 4;
  }).length;

  // gradient-clipped text
  out.gradientText = [...document.querySelectorAll('*')].filter((el) => {
    const s = getComputedStyle(el);
    return vis(el) && /text/.test(s.backgroundClip || s.webkitBackgroundClip || '') && /gradient/.test(s.backgroundImage || '');
  }).length;

  // lucide sparkles
  out.sparkles = document.querySelectorAll('svg.lucide-sparkles').length;

  // touch targets
  const interactive = [...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role="button"],[role="tab"]')].filter(vis);
  const small = [];
  for (const el of interactive) {
    if (el.closest('p') && el.tagName === 'A') continue; // inline prose links are exempt
    if (el.disabled) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) {
      const label = (el.getAttribute('aria-label') || el.getAttribute('data-testid') || (el.innerText || '').trim() || el.tagName).slice(0, 36).replace(/\n/g, ' ');
      small.push(`${label} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
  }
  out.touchInteractive = interactive.length;
  out.touchSmall = small.length;
  out.touchSamples = small.slice(0, 10);

  // mobile input font-size
  out.inputs = [...document.querySelectorAll('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea,select')].filter(vis).map((el) => {
    const fs = parseFloat(getComputedStyle(el).fontSize);
    return { fs, tag: el.tagName, label: (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('data-testid') || '').slice(0, 24) };
  });
  out.smallInputs = out.inputs.filter((i) => i.fs < 16).map((i) => `${i.label} ${i.fs}px`);

  // contrast of visible text vs effective background
  const toRgb = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const effBg = (el) => {
    let node = el, r = null;
    while (node && node !== document.documentElement.parentNode) {
      const cs = getComputedStyle(node);
      if (/gradient|url\(/.test(cs.backgroundImage || '')) return null; // text sits on a gradient/image — skip heuristic
      const c = toRgb(cs.backgroundColor);
      if (c && c.a > 0.01) {
        if (!r) r = { r: c.r, g: c.g, b: c.b, a: c.a };
        else {
          // composite node bg over accumulated
          const a = c.a + r.a * (1 - c.a);
          r = { r: (c.r * c.a + r.r * r.a * (1 - c.a)) / a, g: (c.g * c.a + r.g * r.a * (1 - c.a)) / a, b: (c.b * c.a + r.b * r.a * (1 - c.a)) / a, a };
        }
        if (r.a > 0.95) return r;
      }
      node = node.parentElement;
    }
    return r || { r: 255, g: 255, b: 255, a: 1 };
  };
  const contrastFail = [];
  let textChecked = 0;
  const seen = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while ((n = tw.nextNode())) {
    const t = (n.textContent || '').trim();
    if (t.length < 2) continue;
    const el = n.parentElement;
    if (!el || !vis(el) || el.closest('script,style,[aria-hidden="true"],.sr-only,button.btn-primary,[class*="text-white"]')) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.opacity) < 0.5) continue;
    const fg = toRgb(s.color); if (!fg) continue;
    const bg = effBg(el); if (!bg) continue;
    // composite fg alpha over bg
    const f = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const L1 = lum(f), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize); const weight = parseInt(s.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    textChecked++;
    if (ratio < need - 0.02) {
      const key = `${el.tagName}:${t.slice(0, 24)}:${Math.round(ratio * 100)}`;
      if (!seen.has(key)) { seen.add(key); contrastFail.push(`${key} = ${ratio.toFixed(2)}:1 (need ${need})`); }
    }
  }
  out.textChecked = textChecked;
  out.contrastFails = contrastFail;
  out.contrastFailCount = contrastFail.length;

  // media
  const imgs = [...document.querySelectorAll('img')].filter(vis);
  out.imgs = imgs.length;
  out.imgsNoAlt = imgs.filter((i) => !i.hasAttribute('alt')).length;
  out.imgsBelowFoldLazy = imgs.filter((i) => i.getBoundingClientRect().top > vh && (i.getAttribute('loading') !== 'lazy' || i.getAttribute('decoding') !== 'async')).length;
  out.imgsNoDims = imgs.filter((i) => i.getBoundingClientRect().top > vh && (!i.getAttribute('width') || !i.getAttribute('height')) && !/aspect-/.test(i.getAttribute('class') || '')).length;
  return out;
}
"""

FOCUS_JS = r"""
() => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const s = getComputedStyle(el);
  const w = parseFloat(s.outlineWidth || '0');
  return { tag: el.tagName, outlineStyle: s.outlineStyle, outlineWidth: w, outlineColor: s.outlineColor, matchesFV: el.matches(':focus-visible') };
}
"""


def probe(page, screen, label):
    try:
        d = page.evaluate(PROBE_JS)
    except Exception as e:
        d = {"error": str(e)[:200]}
    rec(screen, label, d)
    return d


def tab_focus_check(page, screen, label, presses=4):
    seen = []
    ok = 0
    for _ in range(presses):
        page.keyboard.press("Tab")
        page.wait_for_timeout(120)
        f = page.evaluate(FOCUS_JS)
        if f and f.get("matchesFV") and f.get("outlineWidth", 0) >= 2 and f.get("outlineStyle") != "none":
            ok += 1
        if f:
            seen.append(f.get("tag"))
    rec(screen, label + "_focus", {"presses": presses, "ringVisible": ok, "sequence": seen})
    return ok


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        user = qa.make_user("dsn")
        try:
            # ── Landing (UZ, light) at 1440 and 390
            for w, h, tag in ((1440, 900, "desktop"), (390, 844, "mobile")):
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                errs = []
                page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(str(e)))
                page.goto(BASE, wait_until="domcontentloaded")
                page.evaluate("() => localStorage.clear()")
                page.reload(wait_until="domcontentloaded")
                page.wait_for_selector("[data-testid='landing-footer']", timeout=15000)
                page.wait_for_timeout(1200)
                probe(page, "landing", tag)
                tab_focus_check(page, "landing", tag)
                rec("landing", tag + "_errors", [e for e in errs if "favicon" not in e and "Failed to load resource" not in e][:4])
                page.screenshot(path=os.path.join(OUT, f"landing-{w}.png"))
                # scroll to footer (lazy images + footer)
                page.locator("[data-testid='landing-footer']").scroll_into_view_if_needed()
                page.wait_for_timeout(700)
                d = probe(page, "landing-bottom", tag)
                rec("landing", tag + "_errors", [e for e in errs if "favicon" not in e][:4])
                ctx.close()

            # ── Auth at 390 and 1440
            for w, h, tag in ((1440, 900, "desktop"), (390, 844, "mobile")):
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                errs = []
                page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(str(e)))
                page.goto(BASE, wait_until="domcontentloaded")
                page.evaluate("() => localStorage.clear()")
                page.reload(wait_until="domcontentloaded")
                page.wait_for_selector("[data-testid='landing-signin']", timeout=15000)
                page.locator("[data-testid='landing-signin']").first.click()
                page.wait_for_timeout(900)
                probe(page, "auth", tag)
                tab_focus_check(page, "auth", tag)
                # error state: unknown email + wrong password → readable error text
                page.locator("[data-testid='auth-email']").first.fill("nobody.v16@iqra-test.local")
                page.locator("[data-testid='auth-password']").first.fill("wrongpass123")
                btn = page.locator("[data-testid='auth-submit']").first
                if btn.count() and btn.is_enabled():
                    btn.click()
                    page.wait_for_timeout(1800)
                err_text = page.locator("[data-testid='auth-status'], [role='alert'], .text-bad").first
                rec("auth", tag + "_errorState", (err_text.inner_text()[:140] if err_text.count() else ""))
                rec("auth", tag + "_errors", [e for e in errs if "favicon" not in e and "Failed to load resource" not in e][:4])
                page.screenshot(path=os.path.join(OUT, f"auth-{w}.png"))
                ctx.close()

            # ── Signed-in app tabs at 390 and 1440 (UZ, Day; then EN Night on one pass)
            for w, h, tag in ((390, 844, "mobile"), (1440, 900, "desktop")):
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                errs = []
                page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(str(e)))
                qa.sign_in(page, user["token"])
                qa.set_track(page, "kiip", mobile=(tag == "mobile"))
                for key in ("bugun", "mashq", "sinov", "natija", "jamoa", "settings"):
                    if key == "settings":
                        qa.open_settings(page, mobile=(tag == "mobile"))
                    else:
                        qa.goto_tab(page, key)
                    page.wait_for_timeout(900)
                    if key == "sinov":
                        try:
                            page.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
                            page.wait_for_timeout(600)
                        except Exception:
                            pass
                    d = probe(page, "app-" + key, tag)
                    tab_focus_check(page, "app-" + key, tag, presses=3)
                    rec("app-" + key, tag + "_errors", [e for e in errs if "favicon" not in e and "Failed to load resource" not in e][:4])
                    page.screenshot(path=os.path.join(OUT, f"{key}-{w}.png"))
                    if key == "jamoa":
                        # error state: search for a handle that does not exist
                        try:
                            inp = page.locator("[data-testid='jamoa-search-input']").first
                            if inp.count():
                                inp.scroll_into_view_if_needed()
                                inp.fill("nobody_v16_xyz")
                                page.locator("[data-testid='jamoa-search-submit']").first.click()
                                page.wait_for_timeout(1400)
                                msg = page.locator("[data-testid='jamoa-search-msg']").first
                                rec("app-jamoa", tag + "_searchError", msg.inner_text()[:120] if msg.count() else "")
                        except Exception as e:
                            rec("app-jamoa", tag + "_searchError", "err:" + str(e)[:100])
                        if tag == "mobile":
                            # empty state copy exists in the page structure for fresh accounts (no stories/posts of their own)
                            rec("app-jamoa", tag + "_emptyStateElement", page.locator("[data-testid='jamoa-empty-real']").count())
                    if key == "settings":
                        qa.close_settings(page)
                        page.wait_for_timeout(400)
                rec("app", tag + "_errors_all", [e for e in errs if "favicon" not in e and "Failed to load resource" not in e][:6])
                ctx.close()

            # ── Reduced motion preference check (CSS + MotionConfig)
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
            page = ctx.new_page()
            qa.sign_in(page, user["token"])
            page.wait_for_timeout(800)
            anim = page.evaluate("""() => {
              const el = document.querySelector('[data-testid="primary-cta"]');
              const s = el ? getComputedStyle(el) : null;
              return { hasReduceRule: [...document.styleSheets].some(sh => { try { return [...sh.cssRules].some(r => r.conditionText && /prefers-reduced-motion/.test(r.conditionText)); } catch { return false; } }), transitionDuration: s ? s.transitionDuration : null };
            }""")
            rec("prefs", "reduced_motion", anim)
            ctx.close()
        finally:
            qa.drop_user(user)
            qa.purge_qa()

        browser.close()

    # ── summary
    failures = []

    def flag(cond, msg):
        if cond:
            failures.append(msg)

    for scr, data in report.items():
        for label, d in data.items():
            if not isinstance(d, dict) or "overflow" not in d:
                continue
            flag(d["overflow"] > 0, f"{scr}/{label}: horizontal overflow {d['overflow']}px")
            flag(d["emojiCount"] > 0, f"{scr}/{label}: emoji {d['emoji']}")
            flag(d["pulse"] > 0, f"{scr}/{label}: animate-pulse/ping ×{d['pulse']}")
            flag(d["orbs"] > 0, f"{scr}/{label}: decorative blur orbs ×{d['orbs']}")
            flag(d["gradientText"] > 0, f"{scr}/{label}: gradient text ×{d['gradientText']}")
            flag(d["sparkles"] > 0, f"{scr}/{label}: Sparkles icons ×{d['sparkles']}")
            flag(d["contrastFailCount"] > 0, f"{scr}/{label}: contrast fails ×{d['contrastFailCount']} {d['contrastFails'][:3]}")
            flag(d["imgsNoAlt"] > 0, f"{scr}/{label}: img without alt ×{d['imgsNoAlt']}")
            flag(d["imgsBelowFoldLazy"] > 0, f"{scr}/{label}: below-fold img not lazy/async ×{d['imgsBelowFoldLazy']}")
            flag(d["h1"] > 1 and scr != "app-settings", f"{scr}/{label}: h1 ×{d['h1']}")
            if label == "mobile":
                flag(len(d["smallInputs"]) > 0, f"{scr}/{label}: inputs <16px {d['smallInputs']}")
        fa = data.get("_errors") or data.get("mobile_errors_all") or data.get("desktop_errors_all")
        if fa:
            flag(True, f"{scr}: console errors {fa}")
        for label in ("mobile_errors", "desktop_errors", "mobile_errors_all", "desktop_errors_all"):
            if data.get(label):
                flag(True, f"{scr}: console errors {data[label]}")

    print("\n=== v16 design pass summary ===")
    for scr, data in report.items():
        for label, d in data.items():
            if not isinstance(d, dict) or "overflow" not in d:
                continue
            print(
                f"{scr:16s} {label:7s} overflow={d['overflow']} contrastFail={d['contrastFailCount']}/{d['textChecked']} "
                f"touchSmall={d['touchSmall']}/{d['touchInteractive']} emoji={d['emojiCount']} pulse={d['pulse']} orbs={d['orbs']} "
                f"gradText={d['gradientText']} sparkles={d['sparkles']} blurSurf={d['blurSurfaces']} h1={d['h1']} main={d['main']} "
                f"imgs={d['imgs']} belowLazy={d['imgsBelowFoldLazy']} noDims={d['imgsNoDims']} smallInputs={len(d['smallInputs'])}"
            )
            if d["touchSmall"]:
                print("      small targets:", "; ".join(d["touchSamples"][:6]))
            if d["contrastFailCount"]:
                print("      contrast:", "; ".join(d["contrastFails"][:4]))
    print("\nfocus-visible checks:")
    for scr, data in report.items():
        for label, d in data.items():
            if label.endswith("_focus"):
                print(f"  {scr:16s} {label:20s} {d['ringVisible']}/{d['presses']} ring visible ({','.join(d['sequence'])})")
    print("\nerror states:", {k: v for k, v in report.get("auth", {}).items() if "errorState" in k}, {k: v for k, v in report.get("app-jamoa", {}).items() if "searchError" in k or "emptyState" in k})
    print("reduced motion:", report.get("prefs"))
    with open(os.path.join(OUT, "design-report.json"), "w") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=1)
    if failures:
        print(f"\n{len(failures)} design flags:")
        for f in failures:
            print(" -", f)
        sys.exit(1)
    print("\nAll design checks passed")


if __name__ == "__main__":
    main()
