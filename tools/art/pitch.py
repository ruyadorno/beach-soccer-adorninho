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
import ads         # noqa: E402
import clubs       # noqa: E402
import crowd       # noqa: E402
import props       # noqa: E402
from paint import C, Painter, mix, pixels, pop, text, text_width   # noqa: E402

V = 240
STAND_TOP, BOARD_TOP, BACK, FRONT, SEA = 14, 63, 80, 206, 212
MID = (BACK + FRONT) / 2
LENGTH = int(os.environ.get('PITCH', 480))   # goal line to goal line; the mock-ups were staged on 720
MARGIN = 46                        # sand behind each goal line, up to the board there
MOUTH = (MID - 21, MID + 21)       # the goal's two posts, as rows
TALL = 46                          # the crossbar's height
SHEAR = 0.20                       # how far a line across the pitch leans
AREA = LENGTH // 8 + 30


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


def stand_strip(width, share, frame, colours=(), mood=''):
    name = 'stand3-%d-%d-%d-%s%s' % (width, round(share * 100), frame, '-'.join(c.strip('#') for c in colours), mood)
    return kept(name, lambda: crowd.strip(width, BOARD_TOP - STAND_TOP + 1, share, frame, colours, mood))


AD = os.environ.get('AD', 'painted')      # which of ads.DESIGNS the boards wear


def boards(width, t=0.0, design=None):
    """The boards under the stand, one design from end to end."""
    design = design or AD
    f = int(t * 5) % ads.FRAMES.get(design, 1)
    key = ('boards', width, design, f)
    if key not in _c:
        def paint():
            one = ads.DESIGNS[design][1](f)
            out = Image.new('RGBA', (width, one.height))
            for x in range(0, width, one.width):
                out.paste(one, (x, 0))
            return out
        _c[key] = paint()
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
    """A goal in three parts: what is behind whoever stands in it ('back'), the crossbar and the net over his head ('top'), and the near post with its side net ('front')."""
    gx, s = (0, -1) if side == 'left' else (LENGTH, 1)
    y0, y1 = MOUTH
    deep, deep_top = 22 * s, 11 * s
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
        n, m = 8, 8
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
        post(d, far, ft)
        d.line([fb, nb], fill=(200, 204, 220, 255)), d.line([fb, fbt], fill=(200, 204, 220, 255))
    elif part == 'top':
        _net(d, (ft, nt, nbt, fbt), 8, 2, net)
        d.line([fbt, nbt], fill=(200, 204, 220, 255))
        post(d, ft, nt, bar=True)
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


# The twelve black patches of the classic ball: the corners of an icosahedron.
_G = (1 + 5 ** 0.5) / 2
PATCHES = [[c / math.hypot(1, _G) for c in v] for a in (-1, 1) for b in (-_G, _G) for v in ((0, a, b), (a, b, 0), (b, 0, a))]


def ball(k=0, big=False):
    """The classic ball, white with black patches: a real one, turned an eighth further in each of its eight pictures."""
    key = ('ball', k % 8)
    if key not in _c:
        r, sub = 4.9, 7
        # It rolls to the right, seen from a little above, and starts off the axis so that no two pictures are alike.
        tip, turn = math.radians(32), k % 8 * math.pi / 4
        ax, ay, az = 0.0, -math.sin(tip), math.cos(tip)
        c, s = math.cos(turn), math.sin(turn)
        spots = []
        for x, y, z in PATCHES:
            y, z = y * math.cos(0.5) - z * math.sin(0.5), y * math.sin(0.5) + z * math.cos(0.5)
            x, z = x * math.cos(0.3) + z * math.sin(0.3), z * math.cos(0.3) - x * math.sin(0.3)
            d = (ax * x + ay * y + az * z) * (1 - c)
            spots.append((x * c + (ay * z - az * y) * s + ax * d, y * c + (az * x - ax * z) * s + ay * d, z * c + (ax * y - ay * x) * s + az * d))
        im = Image.new('RGBA', (12, 12), (0, 0, 0, 0))
        for py in range(12):
            for px in range(12):
                seen = black = 0
                for i in range(sub * sub):
                    x, y = (px + (i % sub + 0.5) / sub - 6) / r, (py + (i // sub + 0.5) / sub - 6) / r
                    if x * x + y * y > 1:
                        continue
                    seen += 1
                    z = math.sqrt(1 - x * x - y * y)
                    black += max(x * a + y * b + z * d for a, b, d in spots) > 0.947
                if seen < sub * sub * 0.5:
                    continue
                dark = (px + 0.5 - 6 + (py + 0.5 - 6) * 1.6) / r
                white = (255, 255, 255) if dark < 0.55 else (226, 226, 236) if dark < 1.1 else (188, 188, 206)
                share = black / seen
                im.putpixel((px, py), (*((34, 30, 44) if share > 0.55 else (128, 126, 142) if share > 0.3 else white), 255))
        _c[key] = pop(im, ink=(40, 22, 44))
    return _c[key]


def shadow(out, x, y, w, a=90):
    lay = Image.new('RGBA', out.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).ellipse([x - w / 2, y - w * 0.16, x + w / 2, y + w * 0.16], fill=(90, 50, 40, a))
    out.alpha_composite(lay)
