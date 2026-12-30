"""The advertising boards: several designs of the same two things, the address and flowers.

Each design paints one stretch of board, 240 pixels long and H high, that repeats along the stand.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

FUGA = os.environ.get('FUGA', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'fuga-de-adorninho'))
from paint import C, Painter, mix, pixels, text, text_width   # noqa: E402

W, H = 240, 18
WORD = 'adorninho.com'
LOBSTER = os.path.join(FUGA, 'node_modules/@fontsource/lobster/files/lobster-latin-400-normal.woff')


def rgb(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def script(size, fill, edge=None, shade=None, word=WORD, cut=0.42):
    """The address in the lettering of the games' logo, cut to whole pixels."""
    k = 6
    f = ImageFont.truetype(LOBSTER, size * k)
    x0, y0, x1, y1 = f.getbbox(word)
    w, h = (x1 - x0) // k + 4, (y1 - y0) // k + 4
    m = Image.new('L', (w * k, h * k), 0)
    ImageDraw.Draw(m).text((2 * k - x0, 2 * k - y0), word, font=f, fill=255)
    m = m.resize((w, h), Image.BOX).point(lambda v: 255 if v > 255 * cut else 0)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if shade:
        out.paste(rgb(shade), (1, 1), m)
    if edge:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                out.paste(rgb(edge), (dx, dy), m)
        if shade:
            under = Image.new('RGBA', out.size, (0, 0, 0, 0))
            under.paste(rgb(shade), (1, 2), m)
            under.alpha_composite(out)
            out = under
    out.paste(rgb(fill), (0, 0), m)
    return out


def bloom(r, petals, heart, n=5, turn=0.0, veins=None, leaf=None, squash=1.0):
    """A flower seen from the front, r pixels to a petal's tip."""
    s = int(r * 2 + 5)
    P = Painter(s, s)
    c = s / 2
    if leaf:
        for a in (0.5, 2.7, 4.4):
            x, y = c + math.cos(a + turn) * r * 0.9, c + math.sin(a + turn) * r * 0.9 * squash
            P.ell((x - r * 0.42, y - r * 0.26, x + r * 0.42, y + r * 0.26), C(leaf))
    for i in range(n):
        a = turn + i * 2 * math.pi / n
        x, y = c + math.cos(a) * r * 0.52, c + math.sin(a) * r * 0.52 * squash
        q = r * (1.9 / n + 0.12)
        P.ell((x - q - 0.6, y - q - 0.6, x + q + 0.6, y + q + 0.6), C(petals[0]))
    for i in range(n):
        a = turn + i * 2 * math.pi / n
        x, y = c + math.cos(a) * r * 0.52, c + math.sin(a) * r * 0.52 * squash
        q = r * (1.9 / n + 0.12)
        P.ell((x - q, y - q, x + q, y + q), C(petals[1]))
        x, y = x + math.cos(a) * r * 0.12 - 0.3, y + math.sin(a) * r * 0.12 - 0.5
        P.ell((x - q * 0.55, y - q * 0.55, x + q * 0.55, y + q * 0.55), C(petals[2]))
        if veins:
            P.line([(c, c), (c + math.cos(a) * r * 0.6, c + math.sin(a) * r * 0.6)], C(veins), 0.8)
    P.ell((c - r * 0.24, c - r * 0.24, c + r * 0.24, c + r * 0.24), C(heart))
    return pixels(P, colors=10)


def at(im, what, x, y):
    """Pasted by its middle, wrapping round the ends of the stretch and cut at the board's edges."""
    x, y = int(round(x - what.width / 2)), int(round(y - what.height / 2))
    for dx in (-W, 0, W):
        lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
        lay.paste(what, (x + dx, y))
        im.alpha_composite(lay)


def frame(im, top, bottom):
    d = ImageDraw.Draw(im)
    d.line([(0, 0), (W, 0)], fill=rgb(top)), d.line([(0, H - 1), (W, H - 1)], fill=rgb(bottom))


def painted(t=0):
    """Weathered planks, as a beach kiosk has them, with the address in the logo's hand and flowers growing along."""
    im = Image.new('RGBA', (W, H), rgb('#2e9c9c'))
    d = ImageDraw.Draw(im)
    for x in range(0, W, 40):
        for y in range(0, H, 6):
            o = 20 if (y // 6) % 2 else 0
            c = ('#2a9696', '#34a6a2', '#2f9d9b', '#3aaca6')[(x // 40 * 3 + y // 6 * 5) % 4]
            d.rectangle([x + o, y, x + o + 39, y + 5], fill=rgb(c)), d.rectangle([x + o - 40, y, x + o - 1, y + 5], fill=rgb(c)) if o and x == 0 else None
            d.point([(x + o + 1, y + 2), (x + o + 38, y + 2)], fill=rgb('#1d6c70'))
            d.line([(x + o, y), (x + o, y + 5)], fill=rgb('#237e80'))
            d.line([(x + o + 8, y + 3), (x + o + 17, y + 3)], fill=rgb('#48b8b0'))
        d.line([(0, 5), (W, 5)], fill=rgb('#237e80')), d.line([(0, 11), (W, 11)], fill=rgb('#237e80'))
    at(im, script(15, '#fff4d6', shade='#17585e'), 120, 9)
    pts = [(x, 9 + 4 * math.sin(x / 13.0)) for x in range(-62, 63)]
    for x, y in pts:
        im.putpixel((x % W, int(y)), rgb('#14605a'))
        if x % 9 == 0:
            for q in (0, 1, 2):
                im.putpixel(((x + q) % W, max(0, min(H - 1, int(y) - 2 + (q == 0)))), rgb('#8ce070'))
                im.putpixel(((x + q + 3) % W, max(0, min(H - 1, int(y) + 3 - (q == 0)))), rgb('#5cc060'))
    at(im, bloom(8, ('#a82850', '#f0567c', '#ff94a8'), '#ffe070', turn=-0.3), 0, 9)
    at(im, bloom(5.5, ('#c87818', '#ffb838', '#ffe080'), '#c8481c', turn=0.4), 26, 11), at(im, bloom(5.5, ('#c87818', '#ffb838', '#ffe080'), '#c8481c', turn=0.1), -27, 7)
    at(im, bloom(4, ('#9cb8c8', '#ffffff', '#ffffff'), '#ffc838', turn=0.2), 45, 6), at(im, bloom(4, ('#9cb8c8', '#ffffff', '#ffffff'), '#ffc838'), -45, 12)
    frame(im, '#e8f8f0', '#17585e')
    return im


def calcadao(t=0):
    """The black and white waves of the promenade, broken by a cream sign."""
    im = Image.new('RGBA', (W, H))
    for x in range(W):
        for y in range(H):
            v = math.sin((y - 1) / 16 * 2 * math.pi) * 5.5
            on = ((x + v) % 20) < 10
            im.putpixel((x, y), rgb('#f6f2e6' if on else '#26263a'))
    d = ImageDraw.Draw(im)
    s = script(15, '#c8243c')
    a, b = 120 - s.width // 2 - 8, 120 + s.width // 2 + 8
    d.rounded_rectangle([a, 1, b, 16], 7, fill=rgb('#fff6dc'), outline=rgb('#26263a'))
    at(im, s, 120, 9)
    for x, k in ((a - 1, 0.2), (b + 1, 0.6)):
        at(im, bloom(8, ('#8a1430', '#e8344c', '#ff7a7c'), '#ffd84a', turn=k), x, 9)
    at(im, bloom(7, ('#c87818', '#ffc038', '#ffe88a'), '#b83c1c', turn=0.5), 0, 9)
    frame(im, '#ffffff', '#1a1428')
    return im


def chita(t=0):
    """Chita, the flowered cotton of every June party: big flowers edge to edge, and a ribbon sewn over them."""
    im = Image.new('RGBA', (W, H), rgb('#c81e5a'))
    lay = [(0, 8, 10, 0), (24, 12, 6, 1), (40, 4, 7, 2), (60, 13, 9, 1), (82, 4, 6, 0), (100, 13, 7, 2), (122, 6, 9, 0), (143, 13, 6, 1), (160, 4, 8, 2), (181, 12, 9, 1), (202, 5, 7, 0), (221, 13, 6, 2)]
    tone = ((('#d88410', '#ffc428', '#ffe88a'), '#c8301c'), (('#0c6a9c', '#30b0e4', '#90e0f8'), '#ffe060'), (('#c8c0d8', '#ffffff', '#ffffff'), '#ff8a2c'))
    for x, y, r, k in lay:
        at(im, bloom(r, tone[k][0], tone[k][1], n=6 if k == 1 else 5, turn=x * 0.37, leaf='#22a050'), x, y)
    s = script(14, '#8a1040')
    a, b = 120 - s.width // 2 - 7, 120 + s.width // 2 + 7
    d = ImageDraw.Draw(im)
    d.polygon([(a - 9, 4), (a + 3, 4), (a + 3, 16), (a - 9, 16), (a - 4, 10)], fill=rgb('#d8b878')), d.polygon([(b + 9, 4), (b - 3, 4), (b - 3, 16), (b + 9, 16), (b + 4, 10)], fill=rgb('#d8b878'))
    d.rectangle([a, 1, b, 15], fill=rgb('#fff4d0')), d.line([(a, 16), (b, 16)], fill=rgb('#7a1038'))
    for x in range(a + 2, b - 1, 4):
        d.line([(x, 2), (x + 1, 2)], fill=rgb('#e8b0a0')), d.line([(x, 14), (x + 1, 14)], fill=rgb('#e8b0a0'))
    at(im, s, 120, 8)
    frame(im, '#ff9ab8', '#5a0c30')
    return im


def cordel(t=0):
    """A cordel booklet's woodcut: black ink on straw paper, the flowers cut with a knife."""
    im = Image.new('RGBA', (W, H), rgb('#f0dcae'))
    d = ImageDraw.Draw(im)
    ink = rgb('#241a20')
    for x in range(0, W, 6):
        d.polygon([(x, 1), (x + 4, 1), (x + 2, 2)], fill=ink), d.polygon([(x, H - 2), (x + 4, H - 2), (x + 2, H - 3)], fill=ink)
    s = script(15, '#b8281c')
    d.rectangle([120 - s.width // 2 - 5, 1, 120 + s.width // 2 + 5, H - 2], fill=rgb('#f0dcae'))
    at(im, s, 120, 9)

    flower = bloom(7.5, ('#241a20', '#f8ecc8', '#f8ecc8'), '#b8281c', n=5, turn=0.95, veins='#241a20')
    bud = bloom(5, ('#241a20', '#b8281c', '#b8281c'), '#f0dcae', n=5, turn=0.3)
    for q in (-1, 1):
        for k in range(12, 60):
            im.putpixel(((q * k) % W, int(round(9 + 2 * math.sin(k / 7)))), ink)
        for k, up in ((16, -1), (21, 1), (43, -1), (48, 1)):       # leaves, each one cut of the knife
            x, y = q * k % W, 9 + up
            d.polygon([(x, y), (x + q * 3, y + up * 4), (x + q * 7, y + up * 4), (x + q * 5, y + up)], fill=ink)
        at(im, bud, q * 33, 9)
    at(im, flower, 0, 9)
    frame(im, '#241a20', '#241a20')
    return im


GLYPH = {}


def led(t=0):
    """An electronic board: lit dots on black, the address going by and flowers opening between."""
    im = Image.new('RGBA', (W, H), rgb('#12101e'))
    small = Image.new('RGBA', (W // 2, H // 2), (0, 0, 0, 0))
    big = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    text(big, 120, 5, WORD, rgb('#ffb02c'), 'arcade', center=True, shadow=None)
    for k, x in enumerate((0, 24, 216)):
        r = (4, 5.5, 7, 7.5, 7, 5.5)[(t + (k > 0) * 3) % 6]
        at(big, bloom(r, ('#e0246c', '#ff4c8c', '#ff9cc0'), '#ffe45c', turn=0.3 + t * 0.12), x, 9)
    for x in (38, 44, 194, 200):
        c = ('#38e08c', '#1c6c4c')[(t + x // 8) % 2]
        ImageDraw.Draw(big).rectangle([x, 8, x + 2, 10], fill=rgb(c))
    del small
    px, bp = im.load(), big.load()
    for x in range(W):
        for y in range(1, H - 1):
            if bp[x, y][3] > 100:
                px[x, y] = bp[x, y]
            elif x % 2 == 0 and y % 2 == 0:
                px[x, y] = rgb('#262238')
    frame(im, '#8088a4', '#04040a')
    return im


def sunset(t=0):
    """A surf shop's stripes: the sun going down in bands, palms and hibiscus in one flat colour each."""
    im = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        c = ('#3c2a78', '#6a2f8c', '#a03890', '#d8487c', '#f46c5c', '#ff9850', '#ffc458', '#ffe07a')[min(7, y * 8 // H)]
        d.line([(0, y), (W, y)], fill=rgb(c))
    for dx in (0, W):
        d.ellipse([dx - 15, 1, dx + 15, 31], fill=rgb('#fff0a8'))
        for y, h in ((8, 1), (11, 1), (14, 2)):
            d.rectangle([dx - 15, y, dx + 15, y + h - 1], fill=rgb('#f46c5c'))
    ink = rgb('#2a1450')
    for x0, s in ((26, 1), (214, -1)):
        d.line([(x0, 17), (x0 + s, 11), (x0 + 3 * s, 6)], fill=ink, width=2)
        for a in (-2.9, -2.2, -1.2, -0.4, 0.2, 3.0):
            for k in range(1, 9):
                d.point([(x0 + 3 * s + math.cos(a) * k, 5 + math.sin(a) * k * 0.6 + k * k * 0.05)], fill=ink)
                d.point([(x0 + 3 * s + math.cos(a) * k, 6 + math.sin(a) * k * 0.6 + k * k * 0.05)], fill=ink)
    at(im, script(16, '#ffffff', edge='#2a1450'), 120, 9)
    for x in (47, 193):
        at(im, bloom(7.5, ('#2a1450', '#ff5a8c', '#ffa0b8'), '#fff0a8', turn=0.2 * x), x, 10)
    frame(im, '#ffd0a0', '#2a1450')
    return im


def azulejo(t=0):
    """Glazed tiles, blue on white: a flower to a tile, and the address on a row of its own."""
    im = Image.new('RGBA', (W, H), rgb('#f2f6fc'))
    d = ImageDraw.Draw(im)
    deep, mid, pale = rgb('#1c4aa0'), rgb('#4c82d0'), rgb('#b4d0f0')
    s = script(15, '#1c4aa0')
    a, b = 60, 180
    for x0 in range(0, W, 20):
        if a <= x0 < b:
            continue
        cx, cy = x0 + 9.5, 8.5
        for i in range(8):
            q = i * math.pi / 4
            r = 6.4 if i % 2 == 0 else 5.4
            x, y = cx + math.cos(q) * r * 0.6, cy + math.sin(q) * r * 0.6
            w = 2.2 if i % 2 == 0 else 1.6
            d.ellipse([x - w, y - w, x + w, y + w], fill=mid if i % 2 == 0 else pale, outline=deep if i % 2 == 0 else None)
        d.ellipse([cx - 1.6, cy - 1.6, cx + 1.6, cy + 1.6], fill=rgb('#ffc83c'), outline=deep)
        for sx in (0, 19):
            for sy in (1, 16):
                d.pieslice([x0 + sx - 4, sy - 4, x0 + sx + 4, sy + 4], 0, 360, fill=pale, outline=mid)
        d.line([(x0, 0), (x0, H)], fill=rgb('#c0cce0'))
    d.rectangle([a, 1, b - 1, 16], fill=rgb('#fbfdff'), outline=mid), d.rectangle([a + 2, 3, b - 3, 14], outline=pale)
    at(im, s, 120, 9)
    frame(im, '#ffffff', '#1c3a78')
    return im


DESIGNS = {'painted': ('A  BEACH KIOSK', painted), 'calcadao': ('B  PROMENADE', calcadao), 'chita': ('C  CHITA CLOTH', chita), 'cordel': ('D  WOODCUT', cordel),
           'led': ('E  LIGHTS', led), 'sunset': ('F  SURF SHOP', sunset), 'azulejo': ('G  TILES', azulejo)}
FRAMES = {'led': 6}
