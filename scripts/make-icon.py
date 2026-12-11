"""Draws the lokin app icon set into assets/images. Run: python3 scripts/make-icon.py"""
import math
import cairocffi as cairo

S = 1024
INK, CREAM, POP, BUTTER = (0x17/255, 0x14/255, 0x0f/255), (0xfb/255, 0xf8/255, 0xf1/255), (1, 0x5c/255, 0x39/255), (1, 0xd4/255, 0x47/255)


def rrect(c, x, y, w, h, r):
    c.new_sub_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    c.close_path()


def background(c):
    g = cairo.LinearGradient(0, 0, S, S)
    g.add_color_stop_rgb(0, 1.0, 0.50, 0.33)
    g.add_color_stop_rgb(1, 0.93, 0.27, 0.13)
    c.set_source(g); c.paint()
    # A butter sun rising behind the lock, and a soft light from the top left.
    sun = cairo.RadialGradient(S * 0.5, S * 0.56, 0, S * 0.5, S * 0.54, S * 0.33)
    sun.add_color_stop_rgba(0, *BUTTER, 0.9)
    sun.add_color_stop_rgba(0.6, *BUTTER, 0.4)
    sun.add_color_stop_rgba(1, *BUTTER, 0)
    c.set_source(sun); c.paint()
    glow = cairo.RadialGradient(S * 0.2, S * 0.12, 0, S * 0.2, S * 0.12, S * 0.7)
    glow.add_color_stop_rgba(0, 1, 1, 1, 0.22)
    glow.add_color_stop_rgba(1, 1, 1, 1, 0)
    c.set_source(glow); c.paint()


def lock_paths(c):
    """Shackle then body, centred on 0,0. About 400 wide and 500 tall."""
    # Shackle: a thick arch.
    c.new_path()
    c.set_line_width(64); c.set_line_cap(cairo.LINE_CAP_BUTT)
    c.move_to(-112, -20); c.line_to(-112, -110)
    c.arc(0, -110, 112, math.pi, 0)
    c.line_to(112, -20)
    shackle = c.copy_path()
    c.new_path()
    rrect(c, -200, -50, 400, 300, 92)
    body = c.copy_path()
    c.new_path()
    return shackle, body


def lock(c, cx, cy, k, mono=False):
    c.save()
    c.translate(cx, cy); c.scale(k, k); c.rotate(math.radians(-7))
    shackle, body = lock_paths(c)

    def stroke_shackle(width, rgb):
        c.new_path(); c.append_path(shackle); c.set_line_width(width); c.set_source_rgb(*rgb); c.stroke()

    def fill_body(rgb, grow=0):
        c.new_path(); c.append_path(body); c.set_source_rgb(*rgb)
        if grow:
            c.set_line_width(grow * 2); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
        c.fill()

    if mono:
        stroke_shackle(64, (1, 1, 1)); fill_body((1, 1, 1))
        c.set_operator(cairo.OPERATOR_CLEAR)
        c.arc(0, 78, 40, 0, 2 * math.pi); c.fill()
        rrect(c, -15, 90, 30, 78, 15); c.fill()
        c.restore(); return

    # Hard offset shadow, the sticker look the app uses on cards.
    c.save(); c.translate(22, 26)
    stroke_shackle(100, INK); fill_body(INK, 18)
    c.restore()
    # Ink outline, then the cream lock on top.
    stroke_shackle(100, INK); fill_body(INK, 18)
    stroke_shackle(64, CREAM); fill_body(CREAM)
    # A warm band along the bottom of the body, like shade on enamel.
    c.save(); c.new_path(); c.append_path(body); c.clip()
    c.set_source_rgba(*BUTTER, 0.28); c.rectangle(-220, 170, 440, 100); c.fill()
    c.restore()
    # Keyhole: a tomato flame, for the streak, with an ink core.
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
    c.set_source_rgb(*POP); c.fill()
    c.new_path()
    c.move_to(4, 96); c.curve_to(30, 122, 38, 138, 38, 152)
    c.curve_to(38, 172, 22, 184, 2, 184); c.curve_to(-18, 184, -34, 172, -34, 152)
    c.curve_to(-34, 132, -12, 122, 4, 96); c.close_path()
    c.set_source_rgb(*BUTTER); c.fill()
    c.restore()


def sparkle(c, x, y, r, rgb=CREAM):
    c.save(); c.translate(x, y)
    c.new_path()
    for i in range(8):
        a = i * math.pi / 4
        rr = r if i % 2 == 0 else r * 0.3
        (c.move_to if i == 0 else c.line_to)(math.cos(a) * rr, math.sin(a) * rr)
    c.close_path()
    c.set_source_rgb(*INK); c.set_line_width(12); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgb(*rgb); c.fill()
    c.restore()


def surface(alpha=True):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S)
    c = cairo.Context(s); c.set_antialias(cairo.ANTIALIAS_BEST)
    return s, c


def save(s, name, size=None):
    path = f'assets/images/{name}'
    s.write_to_png(path)
    if size or name in ('icon.png', 'android-icon-background.png', 'favicon.png'):
        from PIL import Image
        im = Image.open(path)
        if size: im = im.resize((size, size), Image.LANCZOS)
        if name != 'splash-icon.png' and 'foreground' not in name and 'monochrome' not in name: im = im.convert('RGB')
        im.save(path)


# Full icon (launchers without adaptive icons, stores).
s, c = surface(); background(c); lock(c, 500, 520, 1.22); sparkle(c, 790, 240, 44); sparkle(c, 226, 770, 28, BUTTER); save(s, 'icon.png')
# Android adaptive: the launcher crops to the middle two thirds, so the lock is smaller here.
s, c = surface(); background(c); save(s, 'android-icon-background.png')
s, c = surface(); lock(c, 512, 518, 0.74); sparkle(c, 672, 356, 26); save(s, 'android-icon-foreground.png')
s, c = surface(); lock(c, 512, 518, 0.74, mono=True); save(s, 'android-icon-monochrome.png')
# Splash: the lock alone on the tomato splash colour.
s, c = surface(); lock(c, 512, 520, 1.3); save(s, 'splash-icon.png')
s, c = surface(); background(c); lock(c, 512, 520, 1.45); save(s, 'favicon.png', 48)
print('icons written')
