"""Render the official Iqra app icons from one crisp vector mark ("가" + progress ring).

    python3 scripts/make-iqra-icons.py

Outputs, all full-bleed so iOS/Android can mask them cleanly and the mark stays inside the
80% maskable safe zone:
    public/icons/iqra-192.png
    public/icons/iqra-512.png
    public/icons/apple-touch-icon.png  (180×180)
"""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

# Same geometry as <KiipLogo /> and public/favicon.svg, redrawn white on the royal-blue gradient.
MARK = """
  <circle cx="32" cy="32" r="23" fill="none" stroke="#ffffff" stroke-opacity="0.30" stroke-width="2.6"/>
  <circle cx="32" cy="32" r="23" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"
          stroke-dasharray="120.43 24.08" transform="rotate(-90 32 32)"/>
  <path d="M21.5 24H32.6C32.6 27 29.5 34 23.6 39.2" fill="none" stroke="#ffffff" stroke-width="3"
        stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M39.2 20.6V44.5M39.2 31.5H44.2" fill="none" stroke="#ffffff" stroke-width="3.9"/>
"""

HTML = f"""<!doctype html>
<html><head><meta charset="utf-8" /><style>
  html, body {{ margin: 0; padding: 0; background: #0066FF; }}
  svg {{ display: block; width: 100vw; height: 100vh; }}
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0B63D6"/>
      <stop offset="0.55" stop-color="#007AFF"/>
      <stop offset="1" stop-color="#1FB2A6"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.28" cy="0.12" r="0.95">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.30"/>
      <stop offset="0.62" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" fill="url(#bg)"/>
  <rect width="64" height="64" fill="url(#glow)"/>
  {MARK}
</svg>
</body></html>
"""

TARGETS = [(192, "iqra-192.png"), (512, "iqra-512.png"), (180, "apple-touch-icon.png")]

with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path="/workspace/tools/bin/chrome-headless-shell",
        args=["--no-sandbox"],
    )
    for size, name in TARGETS:
        ctx = b.new_context(viewport={"width": size, "height": size}, device_scale_factor=1)
        page = ctx.new_page()
        page.set_content(HTML)
        page.wait_for_timeout(120)
        path = OUT / name
        page.screenshot(path=str(path), omit_background=False)
        print("wrote", path.relative_to(ROOT), f"{size}x{size}")
        ctx.close()
    b.close()
