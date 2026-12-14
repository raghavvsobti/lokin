"""Draws the launcher shortcut icons and the two widget preview images.
Run: python3 scripts/make-quick-assets.py   (needs Pillow)
Writes assets/shortcuts/*.png (432 px, white glyph on transparent, 66 percent safe zone)
and assets/widgets/*-preview.png (the picker thumbnails)."""
import math
from PIL import Image, ImageDraw, ImageFont

PAPER, INK, TOMATO, CARD, LINE = '#efe8da', '#17140f', '#ff5c39', '#fbf8f1', '#ddd3bf'
INTER = 'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'
K = 4  # supersampling


def canvas(w, h, bg=(0, 0, 0, 0)):
    return Image.new('RGBA', (w * K, h * K), bg)


def down(im, w, h):
    return im.resize((w, h), Image.LANCZOS)


def drop(d, cx, cy, r, fill):
    d.ellipse([cx - r, cy - r * 0.55, cx + r, cy + r * 1.45], fill=fill)
    d.polygon([(cx, cy - r * 1.9), (cx - r * 0.93, cy + r * 0.2), (cx + r * 0.93, cy + r * 0.2)], fill=fill)


def check(d, cx, cy, r, fill, w):
    d.line([(cx - r * 0.7, cy), (cx - r * 0.15, cy + r * 0.55), (cx + r * 0.75, cy - r * 0.55)], fill=fill, width=w, joint='curve')


def pen(d, cx, cy, r, fill, w):
    d.line([(cx - r * 0.7, cy + r * 0.7), (cx + r * 0.6, cy - r * 0.6)], fill=fill, width=w * 2)
    d.polygon([(cx - r * 0.95, cy + r * 0.95), (cx - r * 0.85, cy + r * 0.45), (cx - r * 0.45, cy + r * 0.85)], fill=fill)


def moon(d, cx, cy, r, fill, bg):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill)
    d.ellipse([cx - r * 0.35, cy - r * 1.15, cx + r * 1.45, cy + r * 0.65], fill=bg)


def shortcut(name):
    s = 432 * K
    im = canvas(432, 432)
    d = ImageDraw.Draw(im)
    c, r, w = s // 2, int(s * 0.2), int(s * 0.03)
    white = (255, 255, 255, 255)
    if name == 'water':
        drop(d, c, c, r * 0.8, white)
    elif name == 'task':
        d.rounded_rectangle([c - r, c - r, c + r, c + r], radius=r // 3, outline=white, width=w)
        check(d, c, c, r * 0.6, white, w)
    elif name == 'note':
        pen(d, c, c, r, white, w)
    else:
        moon(d, c, c, r, white, (0, 0, 0, 0))
        # cut the bite out of the moon: redraw on a mask so the hole is transparent
    return down(im, 432, 432)


def moon_icon():
    s = 432 * K
    mask = Image.new('L', (s, s), 0)
    d = ImageDraw.Draw(mask)
    c, r = s // 2, int(s * 0.2)
    d.ellipse([c - r, c - r, c + r, c + r], fill=255)
    d.ellipse([c - r * 0.35, c - r * 1.15, c + r * 1.45, c + r * 0.65], fill=0)
    im = Image.new('RGBA', (s, s), (255, 255, 255, 0))
    im.putalpha(mask)
    return down(im, 432, 432)


def preview(path, cells, cols, rows, w, h):
    im = canvas(w, h)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w * K - 1, h * K - 1], radius=24 * K, fill=PAPER)
    pad, gap = 12 * K, 8 * K
    cw = (w * K - 2 * pad - gap * (cols - 1)) / cols
    ch = (h * K - 2 * pad - gap * (rows - 1)) / rows
    font = ImageFont.truetype(INTER, 13 * K)
    for i, label in enumerate(cells):
        x = pad + (i % cols) * (cw + gap)
        y = pad + (i // cols) * (ch + gap)
        d.rounded_rectangle([x, y, x + cw, y + ch], radius=18 * K, fill=CARD, outline=LINE, width=K)
        cx, cy, rr = x + cw / 2, y + ch * 0.38, ch * 0.2
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=TOMATO)
        tw = d.textlength(label, font=font)
        d.text((x + (cw - tw) / 2, y + ch * 0.66), label, font=font, fill=INK)
    down(im, w, h).save(path)


if __name__ == '__main__':
    for n in ('water', 'task', 'note'):
        shortcut(n).save(f'assets/shortcuts/{n}.png')
    moon_icon().save('assets/shortcuts/zen.png')
    preview('assets/widgets/shortcuts-preview.png', ['Water', 'Coffee', 'Mood', 'Note', 'Task', 'Reminder', 'Zen', 'Manifest'], 4, 2, 640, 320)
    preview('assets/widgets/quicklog-preview.png', ['Water', 'Coffee', 'Alcohol', 'Haircut', 'Beard'], 5, 1, 640, 160)
