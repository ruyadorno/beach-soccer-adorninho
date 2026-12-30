"""The arena: stands, advertising boards, sand, lines, goals and the sea along the bottom.

World: x along the pitch, y into it as rows of the view (BACK at the boards, FRONT at the sea), z up.
A point is drawn at (x - cam + shear, y - z). The view is 240 by 240, as in the other games.
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(1, os.path.join(os.environ.get('FUGA', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'fuga-de-adorninho')), 'tools', 'art'))
import beach       # noqa: E402
import beach_things  # noqa: E402
import clubs       # noqa: E402
import props       # noqa: E402
from paint import C, Painter, mix, pixels, pop, text, text_width   # noqa: E402

V = 240
STAND_TOP, BOARD_TOP, BACK, FRONT, SEA = 14, 63, 80, 206, 212
MID = (BACK + FRONT) / 2
LENGTH = 720                       # goal line to goal line
MARGIN = 46                        # sand behind each goal line, up to the board there
MOUTH = (MID - 33, MID + 33)       # the goal's two posts, as rows
TALL = 54                          # the crossbar's height
SHEAR = 0.20                       # how far a line across the pitch leans
AREA = 120


def lean(y):
    return (MID - y) * SHEAR


def to_view(x, y, cam, z=0.0):
    return x - cam + lean(y), y - z


CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache')


def kept(name, paint):
    """A slow picture, painted once and kept on disk (delete tools/art/.cache after changing what paints it)."""
    path = os.path.join(CACHE, name + '.png')
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        tmp = path + '.%d' % os.getpid()
        paint().save(tmp, 'PNG')
        os.replace(tmp, path)
    return Image.open(path).convert('RGBA')


SHIRTS = ('#e8303c', '#ffd040', '#2c8ae8', '#3cae50', '#ff8a2c', '#18c0c0', '#ff7ab0', '#ffffff', '#8a5ae0')
_c = {}


def fan(seed, up, colours):
    """One person in the stand, as the Escape game's beach has them, sitting or with both arms in the air."""
    key = (seed % 48, up, colours)
    if key not in _c:
        _c[key] = kept('fan-%d-%d-%s' % (seed % 48, up, '-'.join(c.strip('#') for c in colours)), lambda: _fan(seed, up, colours))
    return _c[key]


def _fan(seed, up, colours):
    if True:
        r = random.Random(seed % 48 * 71 + 5)
        P = Painter(20, 30)
        cols = colours if colours and r.random() < 0.75 else SHIRTS
        beach.person(P, 10, 29, 19.5, skin=r.randrange(6), wear=r.choice(SHIRTS), hair=r.randrange(6), pose='up' if up else 'stand', top=r.choice(cols), face=r.choice((1, -1)))
        return pop(pixels(P, colors=14), ink=(44, 26, 52))


def stand_strip(width, crowd, frame, colours=()):
    name = 'stand-%d-%d-%d-%s' % (width, round(crowd * 100), frame, '-'.join(c.strip('#') for c in colours))
    return kept(name, lambda: _stand_strip(width, crowd, frame, colours))


def _stand_strip(width, crowd, frame, colours=()):
    """Three rows of seats and whoever has come. crowd goes from 0 to 1. Row 0 is STAND_TOP."""
    H = BOARD_TOP - STAND_TOP + 4
    key = ('steps', width)
    if key not in _c:
        P = Painter(width, H, C('#5a4a78'))
        for k in range(3):
            y = 3 + k * 16
            P.grad(0, y, width, y + 16, [(0, C('#8a78b0')), (0.3, C('#6c5c94')), (1, C('#453768'))])
            P.rect(0, y + 8.6, width, y + 10.2, C('#f0c878')), P.rect(0, y + 10.2, width, y + 12.4, C('#b0783c'))
            P.rect(0, y + 12.4, width, y + 13.4, C('#5a3a30'))
            for x in range(0, width, 40):
                P.rect(x + 18, y + 10, x + 20, y + 16, C('#4a3044'))
        for x in range(60, width, 160):          # the stairs
            P.grad(x, 0, x + 12, H, [(0, C('#b8a8d8')), (1, C('#8a78b0'))])
            for y in range(3, H, 4):
                P.rect(x, y, x + 12, y + 1.2, C('#5a4a78'))
        _c[key] = pixels(P, colors=28)
    out = _c[key].copy()
    for row in range(3):
        base = 3 + row * 16 + 13
        for i in range(-1, width // 13 + 1):
            seed = row * 997 + i * 31
            r = random.Random(seed)
            x = i * 13 + (6 if row % 2 else 0) + r.randrange(-1, 2)
            if 58 <= x % 160 + 7 < 76 and crowd < 0.95:
                continue
            if r.random() > crowd:
                continue
            up = crowd > 0.3 and ((i + frame + row) % 6 == 0 or r.random() < (crowd - 0.4) * 0.35 and frame % 2 == r.randrange(2))
            f = fan(seed, up, colours)
            out.paste(f, (x - 4, base - 28 + (0 if up else 1) - (1 if up and frame % 2 else 0)), f)
    return out


def boards(width):
    """What the other boards of the game say: adorninho.com, and hibiscus flowers between one and the next."""
    key = ('boards', width)
    if key not in _c:
        H = BACK - BOARD_TOP + 1
        out = Image.new('RGBA', (width, H), (0, 0, 0, 255))
        flower = props.hibiscus()
        n, w = 0, 120
        for x in range(0, width, w):
            bg, hi, fg, sh = (('#1a3a8c', '#3460c4', (255, 226, 110, 255), (12, 22, 66, 255)), ('#d8243c', '#f4586a', (255, 255, 255, 255), (110, 12, 34, 255)), ('#0c7a5c', '#28a884', (255, 240, 170, 255), (4, 58, 44, 255)))[n % 3]
            P = Painter(w, H)
            P.grad(0, 0, w, H, [(0, C(hi)), (0.2, C(bg)), (0.85, C(bg)), (1, mix(bg, '#000000', 0.35))])
            P.rect(0, 0, w, 1, C('#ffffff')), P.rect(w - 1, 0, w, H, C('#1a1024'))
            im = pixels(P, colors=10)
            tw = text_width('adorninho.com', 'tiny')
            t = Image.new('RGBA', (tw + 2, 12), (0, 0, 0, 0))
            text(t, 0, 2, 'adorninho.com', fg, 'tiny')
            im.alpha_composite(t, (60 - tw // 2, 3))
            im.alpha_composite(flower, (3, 0)), im.alpha_composite(flower, (w - 23, 0))
            out.paste(im, (x, 0))
            n += 1
        _c[key] = out
    return _c[key]


def sand(width):
    if ('sand!', width) not in _c:
        _c['sand!', width] = kept('sand-%d' % width, lambda: _sand(width))
    return _c['sand!', width]


def _sand(width):
    """The whole pitch, raked and then played on. Row 0 is BACK."""
    key = ('sand', width)
    if key not in _c:
        H = V - BACK
        tile = 480
        r = random.Random(12)
        P = Painter(tile, H, (0, 0, 0, 255))
        P.grad(0, 0, tile, H, [(0, C('#e6c280')), (0.08, C('#f4d898')), (0.5, C('#fbe4a8')), (1, C('#f2d494'))])
        for _ in range(620):
            x, y, ln = r.uniform(0, tile), r.uniform(2, H), r.uniform(3, 11)
            col = C('#fff4cc', r.randint(70, 160)) if r.random() < 0.5 else C('#cc9c58', r.randint(35, 85))
            for dx in (-tile, 0, tile):
                P.rect(x + dx, y, x + dx + ln, y + 0.8, col)
        for _ in range(74):                 # hollows and heaps: what the ball has to put up with
            x, y, w = r.uniform(0, tile), r.uniform(8, H - 34), r.uniform(5, 13)
            for dx in (-tile, 0, tile):
                P.ell((x + dx - w, y - w * 0.3, x + dx + w, y + w * 0.3), C('#d8ac68', 120))
                P.ell((x + dx - w * 0.9, y - w * 0.08, x + dx + w * 0.9, y + w * 0.36), C('#fff0c4', 170))
        for _ in range(80):                 # footprints
            x, y, d = r.uniform(0, tile), r.uniform(6, H - 36), r.choice((1, -1))
            for k in range(4):
                for dx in (-tile, 0, tile):
                    fx, fy = x + dx + k * 8 * d, y + (k % 2) * 3
                    P.ell((fx - 2.0, fy - 0.9, fx + 2.0, fy + 0.9), C('#c89454', 130)), P.ell((fx - 2.0, fy + 0.3, fx + 2.0, fy + 1.5), C('#fff4d0', 150))
        P.grad(0, 0, tile, 7, [(0, C('#8a5a3c', 130)), (1, C('#8a5a3c', 0))])     # the boards' shade
        im = pixels(P, colors=26)
        out = Image.new('RGBA', (width, H))
        for x in range(0, width, tile):
            out.paste(im, (x, 0))
        _c[key] = out
    return _c[key]


def tapes(d, cam):
    """The lines: blue tape laid on the sand, as on a real beach pitch. The sea is the near touchline."""
    def seg(x0, y0, x1, y1, w=1.6):
        a, b = to_view(x0, y0, cam), to_view(x1, y1, cam)
        n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
        for i in range(n + 1):
            x, y = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
            j = 0.6 * math.sin((x + cam) * 0.21) if abs(b[0] - a[0]) > abs(b[1] - a[1]) else 0
            yy = int(round(y + j))
            if -2 < x < V + 2:
                wide = 2 if abs(b[1] - a[1]) > abs(b[0] - a[0]) else 1
                d.line([(int(x), yy + 1), (int(x) + wide - 1, yy + 1)], fill=(196, 140, 84, 255))
                d.line([(int(x), yy), (int(x) + wide - 1, yy)], fill=(36, 92, 200, 255) if int(x + cam) % 22 else (120, 170, 240, 255))
    for gx, s in ((0, 1), (LENGTH, -1)):
        seg(gx, BACK + 5, gx, FRONT)
        seg(gx + s * AREA, BACK + 5, gx + s * AREA, FRONT)
    seg(LENGTH / 2, BACK + 5, LENGTH / 2, FRONT)


def flags(items, cam):
    for x, col in ((LENGTH / 2, '#e8303c'), (AREA, '#ffd040'), (LENGTH - AREA, '#ffd040')):
        items.append((BACK + 3, 'flag', x, BACK + 4, col))


def flag(out, x, y, col, t):
    d = ImageDraw.Draw(out)
    x, y = int(x), int(y)
    d.line([(x, y), (x, y - 20)], fill=(250, 246, 232, 255))
    w = int(round(math.sin(t * 5)))
    c = C(col)
    d.polygon([(x + 1, y - 20), (x + 9, y - 17 + w), (x + 1, y - 13)], fill=c, outline=(40, 24, 48, 255))


def _net(d, quad, nx, ny, col):
    (a, b, c, e) = quad
    L = lambda p, q, k: (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)   # noqa: E731
    for i in range(nx + 1):
        d.line([L(a, b, i / nx), L(e, c, i / nx)], fill=col)
    for j in range(ny + 1):
        d.line([L(a, e, j / ny), L(b, c, j / ny)], fill=col)


def goal(out, side, cam, part, bulge=0.0, at=(0.5, 0.5)):
    """A goal in two parts: what is behind whoever stands in it ('back'), and the near post with its side net ('front')."""
    gx, s = (0, -1) if side == 'left' else (LENGTH, 1)
    y0, y1 = MOUTH
    deep, deep_top = 26 * s, 13 * s
    P = lambda x, y, z=0: to_view(x, y, cam, z)   # noqa: E731
    lay = Image.new('RGBA', out.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    net = (255, 255, 255, 120)
    far, near = P(gx, y0), P(gx, y1)
    if far[0] < -60 or far[0] > V + 60:
        return
    ft, nt = P(gx, y0, TALL), P(gx, y1, TALL)
    fb, nb = P(gx + deep, y0), P(gx + deep, y1)
    fbt, nbt = P(gx + deep_top, y0, TALL), P(gx + deep_top, y1, TALL)
    if part == 'back':
        d.polygon([far, near, nb, fb], fill=(120, 80, 50, 40))
        _net(d, (far, fb, fbt, ft), 4, 9, net)
        # the back of the net, pushed out where the ball is
        n, m = 11, 9
        g = [[None] * (m + 1) for _ in range(n + 1)]
        for i in range(n + 1):
            for j in range(m + 1):
                u, v = i / n, j / m
                y = y0 + (y1 - y0) * u
                x = gx + deep + (deep_top - deep) * v
                z = TALL * v
                k = bulge * math.exp(-((u - at[0]) ** 2 + (v - at[1]) ** 2) / 0.05) * s
                g[i][j] = P(x + k, y, z)
        for i in range(n + 1):
            for j in range(m + 1):
                if i < n:
                    d.line([g[i][j], g[i + 1][j]], fill=net)
                if j < m:
                    d.line([g[i][j], g[i][j + 1]], fill=net)
        _net(d, (ft, nt, nbt, fbt), 11, 2, net)
        post(d, far, ft), post(d, ft, nt, bar=True)
        d.line([fbt, nbt], fill=(200, 204, 220, 255)), d.line([fb, nb], fill=(200, 204, 220, 255)), d.line([fb, fbt], fill=(200, 204, 220, 255))
    else:
        _net(d, (near, nb, nbt, nt), 4, 9, (255, 255, 255, 105))
        d.line([nb, nbt], fill=(200, 204, 220, 255)), d.line([near, nb], fill=(200, 204, 220, 255))
        post(d, near, nt)
    out.alpha_composite(lay)


def post(d, a, b, bar=False):
    a, b = (int(round(a[0])), int(round(a[1]))), (int(round(b[0])), int(round(b[1])))
    if bar:
        for k, c in ((-2, (60, 40, 70, 255)), (-1, (255, 255, 255, 255)), (0, (255, 224, 90, 255)), (1, (214, 150, 40, 255)), (2, (60, 40, 70, 255))):
            d.line([(a[0] + k, a[1]), (b[0] + k, b[1])], fill=c)
        return
    d.rectangle([a[0] - 2, b[1] - 1, a[0] + 2, a[1]], fill=(60, 40, 70, 255))
    d.rectangle([a[0] - 1, b[1], a[0] + 1, a[1] - 1], fill=(255, 224, 90, 255))
    d.line([(a[0] - 1, b[1]), (a[0] - 1, a[1] - 1)], fill=(255, 255, 255, 255))
    d.line([(a[0] + 1, b[1]), (a[0] + 1, a[1] - 1)], fill=(214, 150, 40, 255))


def surge(t):
    """How far up the sand the water has come, in pixels: in fast, out slowly."""
    ph = (t / 3.6) % 1.0
    k = math.sin(ph / 0.36 * math.pi / 2) if ph < 0.36 else (1 - (ph - 0.36) / 0.64) ** 1.5
    return 17.0 * k


def sea_edge(x, t):
    """The row where the water ends at a world column."""
    return 226 - surge(t) + 2.4 * math.sin(x / 31.0 + t * 0.6) + 1.3 * math.sin(x / 12.0 - t * 0.9)


def sea(out, cam, t):
    a = np.array(out).astype(np.float32)
    deep, mid, light, foam = [np.array(C(c)[:3], np.float32) for c in ('#1484c8', '#2cb4d8', '#8ce8e0', '#ffffff')]
    wet = np.array(C('#c89c60')[:3], np.float32)
    high = 226 - 17
    for x in range(V):
        xw = x + int(cam)
        e = sea_edge(xw, t)
        ei = int(round(e))
        w0 = int(high - 1 + 2.4 * math.sin(xw / 31.0) + 1.3 * math.sin(xw / 12.0))
        for y in range(max(0, w0), min(V, ei)):       # sand the last wave wetted
            a[y, x, :3] = a[y, x, :3] * 0.45 + wet * 0.55
            if (y - w0) == 0:
                a[y, x, :3] = a[y, x, :3] * 0.6 + foam * 0.4
        for y in range(max(0, ei), V):
            d = y - e
            if d < 2.2:
                c, k = foam, 1.0
            elif d < 7:
                c, k = light, 0.72
            else:
                q = min(1, (d - 7) / 16)
                c, k = mid * (1 - q) + deep * q, 0.94
            if 3 < d < 24 and beach.hash01(xw // 3, y // 2, int(t * 3)) < 0.16 - d * 0.004:
                c, k = foam, 0.8
            a[y, x, :3] = a[y, x, :3] * (1 - k) + c * k
        # the next wave, on its way in behind
        c2 = 236 + 1.6 * math.sin(xw / 25.0 + t) - (t / 3.6 % 1.0) * 7
        for y in range(int(c2), min(V, int(c2) + 3)):
            if y > ei + 5:
                a[y, x, :3] = foam if y < c2 + 1.6 else a[y, x, :3] * 0.5 + light * 0.5
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def sky(out, cam, t, mood='noon'):
    """A strip of it over the stands, with the palms and flags of the beach behind."""
    P = Painter(V, STAND_TOP + 2)
    p = {'noon': ('#2c84e4', '#a8dcf8'), 'sunset': ('#a0408c', '#ff9a58'), 'night': ('#101040', '#3a2a78')}[mood]
    P.grad(0, 0, V, STAND_TOP + 2, [(0, C(p[0])), (1, C(p[1]))])
    for i in range(int(cam * 0.5) // 60 - 1, int(cam * 0.5 + V) // 60 + 2):
        x = i * 60 - cam * 0.5
        c = SHIRTS[i % len(SHIRTS)]
        P.rect(x, 1, x + 1.1, STAND_TOP + 2, C('#f4ecd8'))
        w = math.sin(t * 4 + i)
        P.poly([(x + 1.1, 1.4), (x + 13, 3 + w), (x + 12.4, 8 + w), (x + 1.1, 7.6)], C(c))
    out.alpha_composite(pixels(P, colors=24), (0, 0))


def ball(k=0, big=False):
    key = ('ball', k % 8)
    if key not in _c:
        P = Painter(12, 12)
        P.gell((1.2, 1.2, 10.8, 10.8), [(0, C('#ffffff')), (0.6, C('#fff2d0')), (1, C('#d0a878'))])
        a0 = k % 8 * math.pi / 4
        for i in range(3):
            a = a0 + i * 2 * math.pi / 3
            x, y = 6 + 3.1 * math.cos(a), 6 + 3.1 * math.sin(a)
            P.ell((x - 1.7, y - 1.7, x + 1.7, y + 1.7), C(('#e8303c', '#1f7ae4', '#16a05e')[i]))
        _c[key] = pop(pixels(P, colors=10), ink=(40, 22, 44))
    return _c[key]


def shadow(out, x, y, w, a=90):
    lay = Image.new('RGBA', out.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).ellipse([x - w / 2, y - w * 0.16, x + w / 2, y + w * 0.16], fill=(90, 50, 40, a))
    out.alpha_composite(lay)
