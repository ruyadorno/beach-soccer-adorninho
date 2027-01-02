"""The album: twenty stickers on one sheet, five to a row, in the order of STICKERS in src/game/stickers.ts.

    python3 tools/art/stickers.py [board.png]
"""
import os
import sys

from PIL import Image, ImageDraw

import cast
import crowd
import pitch as A
import scene as S
import screens
from paint import C, Painter, pixels, text   # noqa: E402
from scene import INK, WHI, YEL   # noqa: E402

SIDE, COLS = 38, 5
ORDER = ('first', 'assist', 'steal', 'slide', 'volley', 'bike', 'hat', 'clean', 'late', 'hands', 'meteor', 'frost', 'power', 'quarter', 'semi', 'final', 'cup', 'wall', 'wave', 'under')
SKY = {'first': ('#2c84e4', '#a8dcf8'), 'assist': ('#d8508c', '#ffc0a0'), 'steal': ('#0c7a5c', '#8ae0a0'), 'slide': ('#c07a20', '#ffe09a'), 'volley': ('#d8243c', '#ff9a58'), 'bike': ('#101040', '#6a3aa8'),
       'hat': ('#8a2ad0', '#f07ad0'), 'clean': ('#1a5a8c', '#7ad0f0'), 'late': ('#3a1c5a', '#e0508c'), 'hands': ('#0c6a7c', '#a0f0c8'), 'meteor': ('#3a0c1c', '#ff7a2c'), 'frost': ('#1c3c8c', '#b8f0ff'),
       'power': ('#a03c0c', '#ffd23a'), 'quarter': ('#2c84e4', '#a8dcf8'), 'semi': ('#a0408c', '#ff9a58'), 'final': ('#101040', '#3a2a78'), 'cup': ('#c8243c', '#ffb848'), 'wall': ('#1a3a8c', '#5a8af0'), 'wave': ('#0c7a9c', '#8ce8e0'), 'under': ('#26305a', '#6a90d8')}


def tiny(im, x, y, s, col=WHI):
    text(im, x, y, s, col, 'tiny', shadow=INK, center=True)


def rays(f, col, x=16, y=15):
    import math
    lay = Image.new('RGBA', f.size)
    d = ImageDraw.Draw(lay)
    for k in range(8):
        a, b = k * math.pi / 4, k * math.pi / 4 + 0.36
        d.polygon([(x, y), (x + 40 * math.cos(a), y + 40 * math.sin(a)), (x + 40 * math.cos(b), y + 40 * math.sin(b))], fill=col)
    f.alpha_composite(lay)


def ladder(f, won):
    """The draw of the cup, with the way he has come in yellow: no club's crest is on any sticker."""
    d = ImageDraw.Draw(f)
    rounds = ([(2, 3), (2, 11), (2, 19), (2, 27)], [(8, 7), (8, 23)], [(14, 15)])

    def lines(col, off, upto):
        for r in range(2):
            for i, (x, y) in enumerate(rounds[r]):
                if upto is not None and (i or r >= upto):
                    continue
                nx, ny = rounds[r + 1][i // 2]
                d.line([(x + off, y + off), (nx + off, y + off), (nx + off, ny + off)], fill=col, width=2)
        if upto is None or upto == 2:
            d.line([(14 + off, 15 + off), (18 + off, 15 + off)], fill=col, width=2)
    lines(INK, 1, None), lines(WHI, 0, None), lines(YEL, 0, won)
    for r, at in enumerate(rounds[:won + 1]):
        x, y = at[0]
        d.rectangle([x - 1, y - 1, x + 2, y + 2], fill=YEL, outline=INK)


def things(k):
    im = Image.open(os.path.join(cast.HERE, '..', '..', 'public', 'assets', 'sprites', 'ball-%s.png' % k)).convert('RGBA')
    return im.crop((0, 0, 14, 14))


def sticker(k):
    P = Painter(32, 32)
    P.grad(0, 0, 32, 32, [(0, C(SKY[k][0])), (1, C(SKY[k][1]))])
    if k not in ('late', 'hat', 'quarter', 'semi', 'final', 'cup'):
        P.grad(0, 25, 32, 32, [(0, C('#fbe4a8')), (1, C('#e0b470'))])
    f = pixels(P, colors=14)

    def him(anim, i, x=0, y=0, who='adorninho', club='vultures', flip=False):
        S.put(f, cast.frame(who, club, anim, i, flip), (16 - 40 + x, 31 - cast.FEET + y))

    def ball(x, y, i=1):
        f.alpha_composite(A.ball(i), (x, y))
    d = ImageDraw.Draw(f)
    if k == 'first':
        him('flick', 2, -6, 12), ball(19, 14)
    elif k == 'assist':
        him('idle@df', 0, 9, 13, 'tranca'), him('shoot', 3, -9, 13), ball(11, 20, 3)
    elif k == 'steal':
        him('poke', 1, -8, 10), ball(20, 20, 3)
    elif k == 'slide':
        him('tackle', 1, -3, 2)
        for x, y in ((25, 24), (28, 20), (23, 19), (29, 26), (20, 25), (27, 15)):
            d.rectangle([x, y, x + 1, y + 1], fill=(255, 240, 200, 255))
    elif k == 'volley':
        him('volley', 2, -5, 10), ball(20, 5, 3)
    elif k == 'bike':
        him('bike', 3, 2, 10), ball(20, 0, 3)
    elif k == 'hat':
        rays(f, (255, 255, 255, 46))
        for i in range(3):
            ball(1 + i * 9, 10 - (i == 1) * 6, i)
        tiny(f, 16, 23, 'X3', YEL)
    elif k == 'clean':
        for q in range(2, 32, 5):
            d.line([(q, 0), (q, 25)], fill=(255, 255, 255, 255)), d.line([(0, q), (32, q)] if q < 26 else [(0, 25), (32, 25)], fill=(255, 255, 255, 255))
        him('mark', 0, 0, 12)
    elif k == 'late':
        d.ellipse([4, 4, 27, 27], fill=WHI, outline=INK), d.ellipse([6, 6, 25, 25], outline=(200, 60, 80, 255))
        d.line([(16, 16), (16, 8)], fill=INK, width=2), d.line([(16, 16), (12, 10)], fill=(216, 32, 44, 255)), ball(19, 19, 2)
    elif k == 'hands':
        him('save', 1, -4, 8), ball(22, 5, 3)
    elif k == 'meteor':
        for i in range(9):
            d.ellipse([i * 2.2 - 2, 26 - i * 2.2, i * 2.2 + 4 + i * 0.4, 32 - i * 2.0], fill=((255, 90 + i * 14, 30, 255)))
        f.alpha_composite(things('meteor').resize((18, 18), 0), (12, 3))
    elif k == 'frost':
        him('fall', 2, 4, 12, 'jamanta', 'porks', True)
        im = Image.new('RGBA', (32, 32), (120, 220, 255, 0))
        ImageDraw.Draw(im).rectangle([4, 8, 28, 29], fill=(150, 230, 255, 120), outline=(255, 255, 255, 220))
        f.alpha_composite(im), f.alpha_composite(things('frost'), (1, 1))
    elif k == 'power':
        rays(f, (255, 255, 255, 80)), him('celebrate', 2, 0, 24)
        d.rectangle([2, 2, 29, 6], fill=INK), d.rectangle([3, 3, 28, 5], fill=(255, 210, 58, 255))
    elif k in ('quarter', 'semi'):
        rays(f, (255, 255, 255, 50)), ladder(f, 1 if k == 'quarter' else 2), f.alpha_composite(small_cup().resize((14, 16), Image.BOX), (17, 8))
    elif k == 'final':
        st = crowd.strip(64, 48, 1.0, 1, ('#d8202c', '#26263a'), 'goal')
        f.paste(st.crop((4, 20, 36, 52)), (0, 0)), screens.cup(f, 16, 17)
    elif k == 'cup':
        rays(f, (255, 255, 255, 80)), him('cup', 0, 0, 30), f.alpha_composite(small_cup().resize((14, 16), Image.BOX), (9, 0))
    elif k == 'wall':
        f.paste(A.boards(480).crop((224, 0, 256, 18)), (0, 7)), ball(17, 11, 5)
        for q in ((13, 12), (14, 17), (12, 21)):
            d.line([(q[0], q[1]), (q[0] - 4, q[1] + (q[1] - 17) // 2)], fill=WHI)
    elif k == 'wave':
        d.rectangle([0, 18, 31, 31], fill=(44, 180, 216, 255)), d.line([(0, 17), (8, 15), (18, 18), (31, 15)], fill=WHI, width=2), ball(10, 8, 2)
        d.line([(0, 25), (10, 23), (20, 26), (31, 24)], fill=(180, 240, 246, 255))
    elif k == 'under':
        him('celebrate', 2, 0, 25), tiny(f, 16, 2, '0-2', YEL)
    out = Image.new('RGBA', (SIDE, SIDE))
    d = ImageDraw.Draw(out)
    d.rounded_rectangle((0, 0, SIDE - 1, SIDE - 1), radius=5, fill=(26, 16, 36, 255)), d.rounded_rectangle((1, 1, SIDE - 2, SIDE - 2), radius=4, fill=WHI)
    out.paste(f, (3, 3))
    return out


def small_cup():
    c = Image.new('RGBA', (34, 40))
    screens.cup(c, 17, 20)
    return c.resize((18, 21), Image.BOX)


if __name__ == '__main__':
    sheet = Image.new('RGBA', (SIDE * COLS, SIDE * -(-len(ORDER) // COLS)))
    for i, k in enumerate(ORDER):
        sheet.paste(sticker(k), (i % COLS * SIDE, i // COLS * SIDE))
    sheet.save(os.path.join(cast.HERE, '..', '..', 'public', 'assets', 'sprites', 'stickers.png'), optimize=True)
    if len(sys.argv) > 1:
        sheet.resize((sheet.width * 5, sheet.height * 5), 0).save(sys.argv[1])
