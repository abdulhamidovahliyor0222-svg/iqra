"""Build the app icons from the chosen "가" + progress-ring logo.

Source: downloads/kiip-logo-1.png (1254x1254). The ring is centred at (623, 596)
and the white squircle around it is 878 px wide, but the squircle's bottom edge
fades into an almost-white background and its corners carry a pale-blue backdrop
and soft shadow. So: whiten every neutral/pale pixel (keeping the light-blue ring
track, which is bluer than the squircle's own tint and sits on the ring radius),
then crop a square centred on the ring so the icon is full-bleed white with the
ring at 80% of the width — the same proportion as the squircle in the source.

  python3 scripts/make-icons.py
"""

from PIL import Image
import numpy as np

SRC = "/workspace/downloads/kiip-logo-1.png"
OUT = "/workspace/work/kiip-uzbek-prep/public"

CX, CY = 623.0, 596.0
SIDE = 924  # ring outer diameter 738 -> 80% of the icon

a = np.asarray(Image.open(SRC).convert("RGB")).astype(float)
h, w, _ = a.shape
yy, xx = np.mgrid[0:h, 0:w]
dist = np.hypot(xx - CX, yy - CY)

mn = a.min(axis=2)
br = a[:, :, 2] - a[:, :, 0]
pale = mn > 185
tint = br < 18                      # the squircle's own near-white body
backdrop = (br < 45) & (dist > 400)  # pale-blue corners / shadow, beyond the ring

white = pale & (tint | backdrop)
a[white] = 255.0

left, top = int(CX - SIDE / 2), int(CY - SIDE / 2)
clean = Image.fromarray(np.clip(a[top:top + SIDE, left:left + SIDE], 0, 255).astype(np.uint8))

for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
    clean.resize((size, size), Image.LANCZOS).save(f"{OUT}/{name}", optimize=True)
    print("wrote", f"{OUT}/{name}", size)
