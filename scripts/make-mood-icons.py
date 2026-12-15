"""Draws the four mood app icons (the lokin padlock with the flame's mood) into assets/icons/mood.
Run: python3 scripts/make-mood-icons.py
For each mood it writes `<mood>-foreground.png` and `<mood>-background.png` at 432 px (the xxxhdpi size of an
adaptive icon layer, 108 dp). The monochrome layer is the plain padlock, the same for every mood.
The padlock, sparkle and surface helpers are the ones in make-icon.py, so the icons stay one family."""
import math
import os
import cairocffi as cairo

# make-icon.py draws and writes the base icons as it runs. Take only its helpers, up to the first icon.
_src = open(os.path.join(os.path.dirname(__file__), 'make-icon.py')).read().split('# Full icon')[0]
exec(compile(_src, 'make-icon.py', 'exec'))

OUT = 'assets/icons/mood'
SIZE = 432
rgb = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))

MOODS = {
    'blazing':   dict(top='#ff8054', bottom='#ee4522', glow='#ffd447', flame='#ff5c39', core='#ffd447'),
    'warm':      dict(top='#ffb98f', bottom='#f2875c', glow='#ffe0b0', flame='#ff9a7a', core='#ffd9c9'),
    'shivering': dict(top='#9ccdff', bottom='#4b82d4', glow='#e6f3ff', flame='#dff0ff', core='#ffffff'),
    'asleep':    dict(top='#363c78', bottom='#121630', glow='#8c87ab', flame='#8c87ab', core='#a9a5c6'),
}


def mood_background(c, m):
    g = cairo.LinearGradient(0, 0, S, S)
    g.add_color_stop_rgb(0, *rgb(m['top']))
    g.add_color_stop_rgb(1, *rgb(m['bottom']))
    c.set_source(g); c.paint()
    sun = cairo.RadialGradient(S * 0.5, S * 0.56, 0, S * 0.5, S * 0.54, S * 0.33)
    sun.add_color_stop_rgba(0, *rgb(m['glow']), 0.8)
    sun.add_color_stop_rgba(0.6, *rgb(m['glow']), 0.3)
    sun.add_color_stop_rgba(1, *rgb(m['glow']), 0)
    c.set_source(sun); c.paint()
    glow = cairo.RadialGradient(S * 0.2, S * 0.12, 0, S * 0.2, S * 0.12, S * 0.7)
    glow.add_color_stop_rgba(0, 1, 1, 1, 0.2)
    glow.add_color_stop_rgba(1, 1, 1, 1, 0)
    c.set_source(glow); c.paint()


def face(c, mood):
    """Eyes and mouth on the flame's belly, in lock coordinates (the flame sits 0..196 down, 74 each side)."""
    c.set_source_rgb(*INK); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if mood == 'asleep':
        c.set_line_width(11)
        for x in (-22, 22):
            c.new_path(); c.arc(x, 128, 11, math.radians(20), math.radians(160)); c.stroke()
        c.set_line_width(9); c.new_path(); c.arc(0, 156, 8, math.radians(20), math.radians(160)); c.stroke()
        return
    r = 11 if mood != 'shivering' else 13
    for x in (-22, 22):
        c.new_path(); c.arc(x, 126, r, 0, 2 * math.pi)
        if mood == 'shivering':
            c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(7); c.stroke()
            c.new_path(); c.arc(x + 3, 129, 5, 0, 2 * math.pi); c.set_source_rgb(*INK); c.fill()
        else:
            c.set_source_rgb(*INK); c.fill()
    c.set_source_rgb(*INK); c.set_line_width(10)
    c.new_path()
    if mood == 'blazing':
        c.move_to(-20, 152); c.curve_to(-10, 176, 10, 176, 20, 152)
    elif mood == 'warm':
        c.move_to(-16, 160); c.line_to(16, 160)
    else:
        c.move_to(-22, 164); c.curve_to(-14, 150, -8, 150, 0, 164); c.curve_to(8, 178, 14, 178, 22, 164)
    c.stroke()


def mood_lock(c, cx, cy, k, m, mood):
    """The padlock of make-icon.py with the keyhole flame wearing a face."""
    c.save()
    c.translate(cx, cy); c.scale(k, k); c.rotate(math.radians(-7))
    shackle, body = lock_paths(c)

    def stroke_shackle(width, col):
        c.new_path(); c.append_path(shackle); c.set_line_width(width); c.set_source_rgb(*col); c.stroke()

    def fill_body(col, grow=0):
        c.new_path(); c.append_path(body); c.set_source_rgb(*col)
        if grow:
            c.set_line_width(grow * 2); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
        c.fill()

    c.save(); c.translate(22, 26)
    stroke_shackle(100, INK); fill_body(INK, 18)
    c.restore()
    stroke_shackle(100, INK); fill_body(INK, 18)
    stroke_shackle(64, CREAM); fill_body(CREAM)
    c.save(); c.new_path(); c.append_path(body); c.clip()
    c.set_source_rgba(*BUTTER, 0.28); c.rectangle(-220, 170, 440, 100); c.fill()
    c.restore()
    # A flame for the keyhole. A cold or sleepy flame is smaller, like the mascot.
    sx = {'blazing': 1.0, 'warm': 0.92, 'shivering': 0.84, 'asleep': 0.7}[mood]
    c.save(); c.translate(0, 196); c.scale(sx, sx); c.translate(0, -196)
    c.new_path()
    c.move_to(0, -8)
    c.curve_to(52, 46, 74, 84, 74, 122)
    c.curve_to(74, 166, 40, 196, 0, 196)
    c.curve_to(-40, 196, -74, 166, -74, 122)
    c.curve_to(-74, 96, -58, 76, -44, 58)
    c.curve_to(-36, 78, -24, 84, -16, 84)
    c.curve_to(-22, 50, -14, 18, 0, -8)
    c.close_path()
    c.set_source_rgb(*INK); c.set_line_width(20); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgb(*rgb(m['flame'])); c.fill()
    c.new_path()
    c.move_to(0, 88); c.curve_to(34, 112, 50, 132, 50, 150)
    c.curve_to(50, 176, 28, 188, 0, 188); c.curve_to(-28, 188, -50, 176, -50, 150)
    c.curve_to(-50, 132, -34, 112, 0, 88); c.close_path()
    c.set_source_rgb(*rgb(m['core'])); c.fill()
    face(c, mood)
    c.restore()
    c.restore()


def zed(c, x, y, s):
    c.save(); c.translate(x, y)
    c.new_path(); c.move_to(-s, -s); c.line_to(s, -s); c.line_to(-s, s); c.line_to(s, s)
    c.set_source_rgb(*INK); c.set_line_width(s * 0.8 + 12); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgb(*CREAM); c.set_line_width(s * 0.8); c.stroke()
    c.restore()


def drop(c, x, y, s):
    c.save(); c.translate(x, y)
    c.new_path(); c.move_to(0, -s); c.curve_to(s * 0.9, 0, s * 0.8, s * 0.9, 0, s * 0.9); c.curve_to(-s * 0.8, s * 0.9, -s * 0.9, 0, 0, -s)
    c.set_source_rgb(*INK); c.set_line_width(12); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgb(*rgb('#92c7ff')); c.fill()
    c.restore()


def extras(c, mood):
    """What floats around the lock: sparkles, shiver marks, a drop, a z."""
    if mood == 'blazing':
        sparkle(c, 672, 356, 26)
    elif mood == 'warm':
        sparkle(c, 672, 356, 20, BUTTER)
    elif mood == 'shivering':
        drop(c, 668, 372, 20)
        c.set_source_rgb(*INK); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_width(10)
        for sx in (-1, 1):
            for dx in (0, 22):
                x = 512 + sx * (210 + dx)
                c.new_path(); c.move_to(x, 470); c.curve_to(x + sx * 14, 520, x + sx * 14, 580, x, 630); c.stroke()
    else:
        zed(c, 690, 330, 22)
        zed(c, 738, 270, 14)


def layer(fn, name):
    s, c = surface(); fn(c)
    path = f'{OUT}/{name}.png'
    s.write_to_png(path)
    from PIL import Image
    im = Image.open(path)
    im = im.resize((SIZE, SIZE), Image.LANCZOS)
    if name.endswith('background'): im = im.convert('RGB')
    im.save(path, optimize=True)


os.makedirs(OUT, exist_ok=True)
for mood, m in MOODS.items():
    layer(lambda c, m=m: mood_background(c, m), f'{mood}-background')
    layer(lambda c, m=m, mood=mood: (mood_lock(c, 512, 518, 0.74, m, mood), extras(c, mood)), f'{mood}-foreground')
# One monochrome layer for every mood: the plain padlock.
layer(lambda c: lock(c, 512, 518, 0.74, mono=True), 'monochrome')
print('mood icons written to', OUT)
