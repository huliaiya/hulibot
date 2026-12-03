#!/usr/bin/env python3
"""Generate Android launcher/notification icons from the project logo.

Outputs into android/app/src/main/res:
  - mipmap-anydpi-v26/ic_launcher.xml, ic_launcher_round.xml (adaptive)
  - drawable/ic_launcher_background.xml (gradient)
  - mipmap-<density>/ic_launcher.png, ic_launcher_round.png (legacy)
  - mipmap-<density>/ic_launcher_foreground.png (adaptive foreground)
  - mipmap-<density>/ic_launcher_monochrome.png (themed icon silhouette)
  - drawable-<density>/ic_stat_hulibot.png (notification small icon)

Usage: python3 tools/android-icons.py
"""
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
LOGO = os.path.join(ROOT, "logo.png")

# Legacy launcher sizes (px) per density.
LEGACY = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
# Adaptive layers use a 108dp canvas.
ADAPTIVE = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
# Notification small icons (24dp).
NOTIF = {"mdpi": 24, "hdpi": 36, "xhdpi": 48, "xxhdpi": 72, "xxxhdpi": 96}

TOP = (0xCF, 0xE9, 0xFF)
BOTTOM = (0xF2, 0xF8, 0xFF)


def vertical_gradient(size, top, bottom):
    w, h = size
    grad = Image.new("RGBA", (1, h))
    px = grad.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px[0, y] = (
            round(top[0] + (bottom[0] - top[0]) * t),
            round(top[1] + (bottom[1] - top[1]) * t),
            round(top[2] + (bottom[2] - top[2]) * t),
            255,
        )
    return grad.resize((w, h), Image.BILINEAR)


def load_character():
    im = Image.open(LOGO).convert("RGBA")
    bbox = im.split()[3].getbbox()
    return im.crop(bbox)


def fit(im, box):
    scale = min(box[0] / im.width, box[1] / im.height)
    return im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)


def paste_center(canvas, ch, cy_offset=0.0):
    x = (canvas.width - ch.width) // 2
    y = (canvas.height - ch.height) // 2 + round(cy_offset * canvas.height)
    canvas.alpha_composite(ch, (max(0, x), max(0, y)))


def legacy_icon(size, ch, round_mask):
    bg = vertical_gradient((size, size), TOP, BOTTOM)
    if round_mask:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    else:
        radius = round(size * 0.22)
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    bg.putalpha(mask)
    inner = fit(ch, (round(size * 0.86), round(size * 0.86)))
    paste_center(bg, inner)
    return bg


def adaptive_foreground(size, ch, silhouette=False):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    # Fit inside the guaranteed-safe circle (~66/108 of the canvas).
    inner = fit(ch, (round(size * 0.60), round(size * 0.60)))
    if silhouette:
        white = Image.new("RGBA", inner.size, (255, 255, 255, 255))
        white.putalpha(inner.split()[3])
        inner = white
    paste_center(canvas, inner)
    return canvas


def snowflake(size):
    ss = 8
    n = size * ss
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = n / 2
    r = n * 0.42
    width = max(2, round(n * 0.05))

    def line(a, b):
        d.line([a, b], fill=(255, 255, 255, 255), width=width)

    for k in range(6):
        ang = math.radians(k * 60)
        dx, dy = math.cos(ang), math.sin(ang)
        tip = (c + r * dx, c + r * dy)
        line((c, c), tip)
        # two side twigs per arm
        for f, blen in ((0.55, 0.22), (0.78, 0.16)):
            bx, by = c + r * f * dx, c + r * f * dy
            for sign in (-1, 1):
                ta = ang + sign * math.radians(45)
                tdx, tdy = math.cos(ta), math.sin(ta)
                line((bx, by), (bx + r * blen * tdx, by + r * blen * tdy))
    # center hexagon
    hexpts = []
    for k in range(6):
        ang = math.radians(k * 60 + 30)
        hexpts.append((c + width * 2.2 * math.cos(ang), c + width * 2.2 * math.sin(ang)))
    d.polygon(hexpts, fill=(255, 255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)


def ensure(path):
    os.makedirs(path, exist_ok=True)


def write(path, text):
    ensure(os.path.dirname(path))
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def main():
    ch = load_character()

    for dens, size in LEGACY.items():
        d = os.path.join(RES, f"mipmap-{dens}")
        ensure(d)
        legacy_icon(size, ch, False).save(os.path.join(d, "ic_launcher.png"))
        legacy_icon(size, ch, True).save(os.path.join(d, "ic_launcher_round.png"))

    for dens, size in ADAPTIVE.items():
        d = os.path.join(RES, f"mipmap-{dens}")
        ensure(d)
        adaptive_foreground(size, ch).save(os.path.join(d, "ic_launcher_foreground.png"))
        adaptive_foreground(size, ch, silhouette=True).save(os.path.join(d, "ic_launcher_monochrome.png"))

    for dens, size in NOTIF.items():
        d = os.path.join(RES, f"drawable-{dens}")
        ensure(d)
        snowflake(size).save(os.path.join(d, "ic_stat_hulibot.png"))

    # In-app brand avatar (character on transparent), used by the home header.
    ensure(os.path.join(RES, "drawable-nodpi"))
    fit(ch, (256, 256)).save(os.path.join(RES, "drawable-nodpi", "ic_brand.png"))

    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
"""
    write(os.path.join(RES, "mipmap-anydpi-v26", "ic_launcher.xml"), adaptive_xml)
    write(os.path.join(RES, "mipmap-anydpi-v26", "ic_launcher_round.xml"), adaptive_xml)

    bg_xml = """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <gradient
        android:angle="270"
        android:startColor="#CFE9FF"
        android:endColor="#F2F8FF"
        android:type="linear" />
</shape>
"""
    write(os.path.join(RES, "drawable", "ic_launcher_background.xml"), bg_xml)

    print("icons generated")


if __name__ == "__main__":
    main()
