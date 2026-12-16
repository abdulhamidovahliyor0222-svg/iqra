"""Turn the chosen emblems source (`downloads/iqra-uzbek-3.png`) into Iqra's app assets.

    python3 scripts/make-uzbek-logo-assets.py

The source is a tall Suzani-knot emblem — a gold nuqta diamond above a woven royal-blue /
teal knot around a twelve-petal rosette — drawn on plain white. Everything here is cut from
that one image so the tab, the home-screen icon, the certificate and the in-app badge stay
the same object at every size.

Outputs
    public/iqra-logo.png               512×512, transparent around the emblem (in-app badge)
    public/iqra-logo-luminous.png      512×512, the same emblem recoloured luminous (azure /
                                       turquoise / bright gold) for the midnight-navy squircle
                                       on dark surfaces (Landing header/footer, Night mode)
    public/icons/iqra-192.png          192×192, full-bleed soft-ice card, emblem inside the
    public/icons/iqra-512.png          512×512, 80 % maskable safe circle
    public/icons/apple-touch-icon.png  180×180, same
    public/favicon.svg                 64×64 white squircle holding the emblem (self-contained)

Geometry notes
    Content box of the source emblem: x 435–818, y 171–947 (384×777, ratio 0.494). It is a
    narrow mark: the woven frame is ~296 px wide, the diagonal arms at mid-height reach the
    full 384. Inside a circular mask the binding constraint is the frame's bottom corners,
    so the emblem can stand at most 0.748 of the icon's height and stay inside the 80 %
    safe circle; 0.72 leaves ~0.037 of margin (19 px at 512) and reads the same at 192.
"""
import base64
import io
import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT.parent.parent / "downloads" / "iqra-uzbek-3.png"
OUT = ROOT / "public"
ICONS = OUT / "icons"

# the emblem's own bounding box in the source, measured from pixels (not guessed)
BOX = (435, 171, 819, 948)  # left, top, right, bottom (exclusive)

# how much of an icon's height the emblem takes: circle-safe at 0.72 (see docstring)
ICON_EMBLEM_H = 0.73
# how much of the square in-app canvas the emblem takes
LOGO_EMBLEM_H = 0.84

ICE_TOP = (255, 255, 255)
ICE_BOTTOM = (233, 240, 251)


def cut_emblem() -> Image.Image:
    """The emblem as RGBA: white knocked out, edges unpremultiplied so no grey halo."""
    src = Image.open(SRC).convert("RGB").crop(BOX)
    a = np.asarray(src).astype(np.float32)

    # distance from paper: a solid palette colour is 216–224 away, paper is 0
    dist = 255.0 - a.min(axis=2)
    alpha = np.clip(dist / 210.0, 0.0, 1.0)

    al = alpha[..., None]
    with np.errstate(invalid="ignore", divide="ignore"):
        rgb = np.where(al > 0.004, (a - 255.0 * (1.0 - al)) / np.maximum(al, 1e-6), 255.0)
    rgb = np.clip(rgb, 0, 255)

    out = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def ice_card(size: int) -> Image.Image:
    """Full-bleed soft-ice card: a white top easing into a pale ice blue at the bottom."""
    top = np.array(ICE_TOP, dtype=np.float32)
    bottom = np.array(ICE_BOTTOM, dtype=np.float32)
    ramp = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None, None]
    col = top[None, None, :] * (1.0 - ramp) + bottom[None, None, :] * ramp
    rgb = np.repeat(col, size, axis=1)

    # a barely-there royal glow from the top-left, so the card has a light source
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / (size - 1)
    glow = np.clip(1.0 - np.sqrt((xx - 0.22) ** 2 + (yy - 0.12) ** 2) / 1.05, 0.0, 1.0) ** 2
    accent = np.array([0.0, 102.0, 255.0], dtype=np.float32)
    rgb = rgb * (1.0 - 0.035 * glow[..., None]) + accent * (0.035 * glow[..., None])

    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def place(canvas: Image.Image, emblem: Image.Image, height: int) -> None:
    """Paste the emblem centred, at `height` px tall, keeping its own aspect."""
    width = max(1, round(height * emblem.width / emblem.height))
    scaled = emblem.resize((width, height), Image.LANCZOS)
    x = (canvas.width - width) // 2
    y = (canvas.height - height) // 2
    canvas.alpha_composite(scaled, (x, y))


def app_icon(size: int) -> Image.Image:
    card = ice_card(size)
    place(card, EMBLEM, round(size * ICON_EMBLEM_H))
    return card.convert("RGB")


def in_app_logo(size: int = 512, emblem: Image.Image | None = None) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    place(canvas, emblem or EMBLEM, round(size * LOGO_EMBLEM_H))
    return canvas


def luminous_emblem(emblem: Image.Image) -> Image.Image:
    """The emblem recoloured to glow on a deep midnight-navy squircle.

    The source artwork is drawn for paper: deep royal blue (h ≈ 222°), teal (h ≈ 183°) and a
    dark ochre gold (h ≈ 43°). On #0B1B3D the blue all but disappears, which is why the light
    badge used a white box. Here the same pixels are moved in HSV — blue → luminous azure,
    teal → bright Samarkand turquoise, gold → bright warm gold — keeping every pixel's alpha
    so the Suzani knot stays razor-sharp on navy without a jarring white tile.
    """
    arr = np.asarray(emblem).astype(np.float32)
    rgb = arr[..., :3] / 255.0
    alpha = arr[..., 3]

    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    d = mx - mn
    chroma = d > 1e-6

    h = np.zeros_like(mx)
    rm = chroma & (mx == r)
    gm = chroma & (mx == g)
    bm = chroma & (mx == b)
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6
    h[gm] = (b[gm] - r[gm]) / d[gm] + 2
    h[bm] = (r[bm] - g[bm]) / d[bm] + 4
    h *= 60.0
    v = mx

    gold = chroma & (h > 25) & (h < 75)
    teal = chroma & (h >= 150) & (h < 200)
    blue = chroma & (h >= 200) & (h < 270)

    # Blue: keep the royal→teal hue difference but lift it into light: 202–214°, v 0.82–0.98.
    t_blue = np.clip((h - 200) / 70.0, 0, 1)
    h_blue = 214 - 12 * t_blue
    # Teal: bright turquoise around 169–175°.
    h_teal = 169 + (h - 150) * 0.12
    # Gold: keep the ochre character, just brighter and a touch softer.
    h_gold = 44 + (h - 43) * 0.4

    hh = np.where(blue, h_blue, np.where(teal, h_teal, np.where(gold, h_gold, 200.0)))
    ss = np.where(blue, 0.58, np.where(teal, 0.60, np.where(gold, 0.60, 0.12)))
    vv = np.where(
        blue,
        np.clip(0.82 + 0.16 * v, 0, 1),
        np.where(teal, np.clip(0.86 + 0.10 * v, 0, 1), np.where(gold, np.clip(0.88 + 0.12 * v, 0, 1), 0.92)),
    )

    # HSV → RGB (vectorised)
    h6 = hh / 60.0
    c = vv * ss
    x = c * (1 - np.abs(h6 % 2 - 1))
    m0 = vv - c
    z = np.zeros_like(c)
    rr = np.zeros_like(c)
    gg = np.zeros_like(c)
    bb = np.zeros_like(c)
    sectors = (
        ((h6 >= 0) & (h6 < 1), (c, x, z)),
        ((h6 >= 1) & (h6 < 2), (x, c, z)),
        ((h6 >= 2) & (h6 < 3), (z, c, x)),
        ((h6 >= 3) & (h6 < 4), (z, x, c)),
        ((h6 >= 4) & (h6 < 5), (x, z, c)),
        ((h6 >= 5) & (h6 < 6), (c, z, x)),
    )
    for cond, (cr, cg, cb) in sectors:
        rr[cond] = cr[cond]
        gg[cond] = cg[cond]
        bb[cond] = cb[cond]
    col = np.stack([rr + m0, gg + m0, bb + m0], axis=-1)

    # Anything the palette does not cover (faint anti-alias greys) goes to soft ice.
    out = np.where((blue | teal | gold)[..., None], col, rgb * 0.2 + 0.8)
    out = np.clip(out, 0, 1) * 255.0
    return Image.fromarray(np.dstack([out, alpha]).astype(np.uint8), "RGBA")


def favicon_svg() -> str:
    """A self-contained 64×64 favicon: white squircle + the emblem, base64-free of network."""
    px = 96  # the emblem raster inside the favicon, generous for 2× screens
    emblem = EMBLEM.resize(
        (max(1, round(px * EMBLEM.width / EMBLEM.height)), px), Image.LANCZOS
    )
    # favicon is a white tile: any alpha left would show as nothing, so flatten on white
    flat = Image.new("RGB", emblem.size, (255, 255, 255))
    flat.paste(emblem, (0, 0), emblem)
    buf = io.BytesIO()
    flat.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    # 64-unit viewBox; the emblem stands 45 units tall (70 %) and 17.2 wide
    h = 45.0
    w = h * emblem.width / emblem.height
    x = (64 - w) / 2
    y = (64 - h) / 2
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <!-- Iqra — the Suzani-knot emblem (gold nuqta over a woven royal-blue knot and a
       twelve-petal rosette) on the white squircle the app icons use. The emblem itself
       is the chosen artwork, embedded so a 16 px tab needs no extra request. -->
  <rect x="0.5" y="0.5" width="63" height="63" rx="15" fill="#FFFFFF" stroke="#E4EAF4"/>
  <image x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}"
         href="data:image/png;base64,{b64}"/>
</svg>
"""


EMBLEM = cut_emblem()

if __name__ == "__main__":
    ICONS.mkdir(parents=True, exist_ok=True)

    logo = in_app_logo(512)
    logo.save(OUT / "iqra-logo.png", optimize=True)
    print("wrote public/iqra-logo.png 512x512")

    luminous = in_app_logo(512, luminous_emblem(EMBLEM))
    luminous.save(OUT / "iqra-logo-luminous.png", optimize=True)
    print("wrote public/iqra-logo-luminous.png 512x512")

    for size, name in ((192, "iqra-192.png"), (512, "iqra-512.png"), (180, "apple-touch-icon.png")):
        app_icon(size).save(ICONS / name, optimize=True)
        print(f"wrote public/icons/{name} {size}x{size}")

    (OUT / "favicon.svg").write_text(favicon_svg())
    print("wrote public/favicon.svg")
