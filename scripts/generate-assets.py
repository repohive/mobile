#!/usr/bin/env python3
"""Render RepoHive mobile brand assets from the geometric honeycomb BrandMark.

Geometry mirrors site/platform src/components/BrandMark.tsx (viewBox 0 0 32 32):
three outlined hexagons in alabaster on an obsidian rounded tile, with a
vermilion centre hexagon. Rendered at 4x supersampling for crisp edges.

Usage: python3 scripts/generate-assets.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

OBSIDIAN = (0x18, 0x18, 0x16, 255)
ALABASTER = (0xF7, 0xF5, 0xF0, 255)
ACCENT = (0xC2, 0x3E, 0x1B, 255)

HEXAGONS = [
    [(16, 5.5), (21.2, 8.5), (21.2, 14.5), (16, 17.5), (10.8, 14.5), (10.8, 8.5)],
    [(10.8, 14.5), (16, 17.5), (16, 23.5), (10.8, 26.5), (5.6, 23.5), (5.6, 17.5)],
    [(21.2, 14.5), (26.4, 17.5), (26.4, 23.5), (21.2, 26.5), (16, 23.5), (16, 17.5)],
]
CENTRE = [(16, 13.3), (18.8, 14.9), (18.8, 18.1), (16, 19.7), (13.2, 18.1), (13.2, 14.9)]

SS = 4  # supersampling factor
ASSETS = Path(__file__).resolve().parent.parent / "assets"


def honeycomb(draw, size, ox=0.0, oy=0.0):
    s = size / 32.0
    width = max(1, round(1.6 * s))
    r = width / 2
    for hexagon in HEXAGONS:
        p = [(ox + x * s, oy + y * s) for x, y in hexagon]
        draw.line(p + [p[0]], fill=ALABASTER, width=width, joint="curve")
        for x, y in p:
            draw.ellipse([x - r, y - r, x + r, y + r], fill=ALABASTER)
    draw.polygon([(ox + x * s, oy + y * s) for x, y in CENTRE], fill=ACCENT)


def draw_mark(draw, origin, size):
    ox, oy = origin
    draw.rounded_rectangle([ox, oy, ox + size, oy + size], radius=7 / 32 * size, fill=OBSIDIAN)
    honeycomb(draw, size, ox, oy)


def render(size, painter):
    big = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    painter(ImageDraw.Draw(big), size * SS)
    return big.resize((size, size), Image.LANCZOS)


def icon(draw, size):
    # Full-bleed obsidian (iOS masks corners itself); honeycomb fills the canvas.
    draw.rectangle([0, 0, size, size], fill=OBSIDIAN)
    honeycomb(draw, size)


def adaptive(draw, size):
    # Android masks adaptive icons; keep the tile inside the central ~60% safe zone.
    tile = size * 0.60
    off = (size - tile) / 2
    draw_mark(draw, (off, off), tile)


def splash(draw, size):
    draw_mark(draw, (0, 0), size)


def main():
    ASSETS.mkdir(parents=True, exist_ok=True)
    outputs = {
        "icon.png": render(1024, icon).convert("RGB"),  # no alpha for App Store icons
        "adaptive-icon.png": render(1024, adaptive),
        "splash-icon.png": render(512, splash),
        "favicon.png": render(64, splash),
    }
    for name, image in outputs.items():
        image.save(ASSETS / name, "PNG", optimize=True)
        print("wrote assets/%s %dx%d %s" % (name, image.size[0], image.size[1], image.mode))


if __name__ == "__main__":
    main()
