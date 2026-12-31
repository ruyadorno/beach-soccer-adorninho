"""One moment of a match as a 240 by 240 picture: the arena, and whoever and whatever is on it, back to front."""
import math

from PIL import Image, ImageDraw

import cast
import pitch as A
from paint import text, text_width

INK = (20, 12, 44, 255)
YEL, WHI, DIM, PNK = (255, 210, 58, 255), (255, 255, 255, 255), (154, 160, 200, 255), (255, 122, 176, 255)
CHIP = {'blue': (63, 127, 232, 255), 'yellow': (240, 180, 40, 255), 'green': (47, 180, 90, 255)}


class Man:
    def __init__(self, who, club, x, y, anim='idle', i=0, face=1, z=0.0):
        self.who, self.club, self.x, self.y, self.anim, self.i, self.face, self.z = who, club, x, y, anim, i, face, z


class Ball:
    def __init__(self, x, y, z=0.0, spin=0):
        self.x, self.y, self.z, self.spin = x, y, z, spin


def puff(d, x, y, k):
    """Sand thrown up: k from 0 to 1."""
    import random
    r = random.Random(int(x) * 3 + int(y))
    for n in range(12):
        a = r.uniform(-2.8, -0.35)
        v = r.uniform(6, 19)
        px, py = x + math.cos(a) * v * k, y + math.sin(a) * v * k + 15 * k * k
        c = (255, 240, 200, 255) if n % 3 else (212, 164, 100, 255)
        d.rectangle([px, py, px + (1 if k < 0.6 else 0), py + (1 if k < 0.6 else 0)], fill=c)


def dent(out, x, y, k):
    lay = Image.new('RGBA', out.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    a = int(150 * (1 - k))
    d.ellipse([x - 4, y - 1, x + 4, y + 1], fill=(176, 122, 66, a)), d.line([(x - 3, y + 2), (x + 3, y + 2)], fill=(255, 246, 214, a))
    out.alpha_composite(lay)


def draw(cam, t, men, ball=None, crowd=0.5, colours=(), hero=None, puffs=(), bulge=None, over=None, mood='noon', trail=(), aim=None, dents=(), ad=None, joy=False):
    out = Image.new('RGBA', (A.V, A.V), (0, 0, 0, 255))
    A.sky(out, cam, t, mood)
    W = A.LENGTH + 2 * 200
    off = int(round(cam)) + 200
    fr = int(t * 5)
    key = ('stand', round(crowd, 2), fr % 12, colours, joy)
    if key not in A._c:
        A._c[key] = A.stand_strip(W, crowd, fr % 12, colours, 'goal' if joy else '')
    out.alpha_composite(A._c[key].crop((off, 0, off + A.V, A._c[key].height)), (0, A.STAND_TOP - A.crowd.HEAD))
    s = A.sand(W)
    out.paste(s.crop((off, 0, off + A.V, s.height)), (0, A.BACK))
    b = A.boards(W + 200, t, ad)
    out.paste(b.crop((off, 0, off + A.V, b.height)), (0, A.BOARD_TOP))
    A.tapes(ImageDraw.Draw(out), cam)
    for x, y, k in dents:                # where the ball came down
        px, py = A.to_view(x, y, cam)
        dent(out, px, py, k)
    out = A.sea(out, cam, t)
    end_boards(out, cam)
    items = []
    A.flags(items, cam)
    items = [(y, 'flag', (x, fy, c)) for y, _, x, fy, c in items]
    for m in men:
        items.append((m.y, 'man', m))
    for side in ('left', 'right'):
        items += [(A.MOUTH[0] - 1, 'goalback', side), (A.MOUTH[1] + 0.4, 'goaltop', side), (A.MOUTH[1] + 0.5, 'goalfront', side)]
    if ball:
        items.append((ball.y + 0.6, 'ball', ball))
    for m in men:
        x, y = A.to_view(m.x, m.y, cam)
        A.shadow(out, x - 1, y, max(14, 26 - m.z * 0.3))
    if ball:
        x, y = A.to_view(ball.x, ball.y, cam)
        A.shadow(out, x, y + 1, max(6, 11 - ball.z * 0.06), 120)
    for y, kind, o in sorted(items, key=lambda q: q[0]):
        if kind == 'flag':
            A.flag(out, *A.to_view(o[0], o[1], cam), o[2], t)
        elif kind == 'man':
            x, yy = A.to_view(o.x, o.y, cam, o.z)
            im = cast.frame(o.who, o.club, o.anim, o.i, o.face < 0)
            pos = (int(round(x)) - cast.W // 2, int(round(yy)) - cast.FEET)
            if -80 < pos[0] < A.V:
                put(out, im, pos)
            if hero is o:
                marker(out, int(round(x)), int(round(yy)) - 52 - (5 if o.who == 'disco' else 0), t)
        elif kind == 'ball':
            for k, (bx, by, bz) in enumerate(trail):
                x, yy = A.to_view(bx, by, cam, bz)
                lay = Image.new('RGBA', out.size, (0, 0, 0, 0))
                r = 1.5 + 2.6 * k / max(1, len(trail))
                ImageDraw.Draw(lay).ellipse([x - r, yy - 5 - r, x + r, yy - 5 + r], fill=(255, 255, 255, int(40 + 110 * k / max(1, len(trail)))))
                out.alpha_composite(lay)
            x, yy = A.to_view(o.x, o.y, cam, o.z)
            put(out, A.ball(o.spin), (int(round(x)) - 6, int(round(yy)) - 11))
        else:
            k = (bulge or {}).get(o, (0, (0.5, 0.4)))
            A.goal(out, o, cam, kind[4:], k[0], k[1])
    d = ImageDraw.Draw(out)
    for x, y, k in puffs:
        px, py = A.to_view(x, y, cam)
        puff(d, px, py, k)
    if aim:
        aim_dots(out, cam, *aim)
    if mood != 'noon':
        out = light(out, mood)
    if over:
        over(out)
    return out


def end_boards(out, cam):
    """Low boards behind each goal line: the ball comes back off these too, so play never stops for a throw-in."""
    d = ImageDraw.Draw(out)
    for x, s in ((-A.MARGIN, 1), (A.LENGTH + A.MARGIN, -1)):
        a, b = A.to_view(x, A.BACK, cam), A.to_view(x, A.FRONT + 4, cam)
        if -40 < a[0] < A.V + 40:
            h = 13
            beyond = [(b[0], b[1] - h), (a[0], a[1] - h), (a[0] - s * 260, a[1] - h), (b[0] - s * 260, b[1] - h)]
            d.polygon(beyond, fill=(216, 172, 104, 255))
            d.polygon([a, b, (b[0], b[1] - h), (a[0], a[1] - h)], fill=(26, 58, 140, 255), outline=(26, 16, 36, 255))
            d.line([(a[0], a[1] - h), (b[0], b[1] - h)], fill=(255, 255, 255, 255))


def put(out, im, pos):
    x, y = pos
    sx, sy = max(0, -x), max(0, -y)
    if sx or sy:
        im = im.crop((sx, sy, im.width, im.height))
    if im.width > 0 and im.height > 0 and x + sx < out.width and y + sy < out.height:
        out.alpha_composite(im, (x + sx, y + sy))


def marker(out, x, y, t):
    """The arrow over whoever you are, which is always Adorninho."""
    d = ImageDraw.Draw(out)
    y += int(round(math.sin(t * 6)))
    d.polygon([(x - 5, y - 5), (x + 5, y - 5), (x, y + 1)], fill=INK)
    d.polygon([(x - 3, y - 4), (x + 3, y - 4), (x, y - 1)], fill=YEL)


def aim_dots(out, cam, x0, y0, x1, y1, z1, n=9):
    d = ImageDraw.Draw(out)
    for i in range(1, n + 1):
        k = i / n
        x, y = A.to_view(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, cam, 4 + (z1 - 4) * k + 16 * math.sin(k * math.pi))
        x, y = int(x), int(y)
        d.rectangle([x - 2, y - 2, x + 2, y + 2], fill=INK)
        d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=YEL if i < n else WHI)


def light(im, mood):
    import numpy as np
    a = np.array(im).astype(np.float32)
    mul, haze, k = {'sunset': ((1.02, 0.88, 0.85), (140, 50, 110), 0.08), 'night': ((0.72, 0.70, 0.98), (24, 16, 80), 0.14)}[mood]
    a[..., :3] = a[..., :3] * np.array(mul, np.float32) * (1 - k) + np.array(haze, np.float32) * k
    if mood == 'night':
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        for cx in (40, 200):
            f = np.clip(1 - np.sqrt(((xx - cx) / 150.0) ** 2 + ((yy - 130) / 95.0) ** 2), 0, 1)[..., None]
            a[..., :3] += a[..., :3] * f * 0.55 * np.array((1.0, 0.95, 0.75), np.float32)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


# ------------------------------------------------------------------ the interface, as the Escape game has it
def panel(im, x, y, w, h, alpha=240, edge=(138, 122, 216, 255)):
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=INK[:3] + (alpha,))
    d.rectangle([x + 1, y + 1, x + w - 2, y + h - 2], outline=edge)
    im.alpha_composite(lay)


def shade(im, k):
    im.alpha_composite(Image.new('RGBA', im.size, (10, 6, 24, int(k * 255))))


def legend(im, items, y=227):
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).rectangle([0, y - 4, 239, y + 11], fill=(10, 6, 24, 190))
    im.alpha_composite(lay)
    total = sum(len(c) * 8 + 2 + text_width(s) for c, s in items) + 12 * (len(items) - 1)
    x = (240 - total) // 2
    d = ImageDraw.Draw(im)
    for chips, s in items:
        for c in chips:
            d.rectangle([x, y, x + 6, y + 6], fill=CHIP[c], outline=tuple((v + 255) // 2 for v in CHIP[c][:3]) + (255,))
            x += 8
        x += 2
        text(im, x, y + 1, s, WHI, 'tiny')
        x += text_width(s) + 12


def label(im, x, y, s, col=WHI, name='arcade', center=True, scale=1, shadow=INK):
    text(im, x, y, s, col, name, shadow=shadow, center=center, scale=scale)
