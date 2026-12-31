"""The still parts of the story: the beach before the cup, the kiosk with the poster, the poster itself and the
table where people sign up. Whoever is in them, and every word, is put in by the game (src/scenes/StoryScene.ts).

    python3 tools/art/story.py [board.png]

The beach is the one of the Escape game, in its midday light.
"""
import os
import sys

from PIL import Image, ImageDraw

import cast
import crests
import pitch as A
import screens
import ending     # the Escape game's
from paint import C, Painter, pixels, pop   # noqa: E402

OUT = os.path.join(cast.HERE, '..', '..', 'public', 'assets', 'story')
W, H, TOP = 240, 176, 40


def beach(cam, t=0.0):
    return ending.view('noon', cam, t).convert('RGBA').crop((0, TOP, W, TOP + H))


def poster(w=104, h=150):
    """COPA: a sun, somebody upside down in the air, a ball, the cup, and room for words above and below."""
    P = Painter(w, h)
    P.rr((0, 0, w, h), 1.5, C('#fff6e0'))
    P.grad(4, 26, w - 4, h - 32, [(0, C('#ff7a4a')), (0.55, C('#ffb848')), (1, C('#ffe08a'))])
    P.ell((w / 2 - 34, 44, w / 2 + 34, 112), C('#ffe9a0'))
    P.ell((w / 2 - 27, 51, w / 2 + 27, 105), C('#fff6d0'))
    for k in range(3):
        y = 100 + k * 6
        P.rect(4, y, w - 4, y + 3, C(('#2fb0c8', '#4cc8d4', '#8ce4dc')[k]))
    P.rect(4, 3, w - 4, 24, C('#1c3f9c')), P.rect(4, h - 30, w - 4, h - 4, C('#c8243c'))
    im = pixels(P, colors=24)
    him = cast.frame('adorninho', 'aloha', 'bike', 3)
    im.alpha_composite(him, (w // 2 - 46, 30))
    im.alpha_composite(A.ball(2), (w // 2 + 20, 38))
    screens.cup(im, w // 2, 101)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w - 1, h - 1], outline=C('#d8c49a'))
    for x, y in ((4, 1), (w - 6, 1)):
        d.rectangle([x, y, x + 1, y + 1], fill=C('#8a8a9a'))
    return im


def kiosk():
    """Seu Ze's: boards, a straw roof, coconuts on the counter, and the poster on its side."""
    im = Image.new('RGBA', (120, 130))
    P = Painter(120, 130)
    P.rect(8, 30, 112, 128, C('#1f8a86'))
    for x in range(8, 112, 13):
        P.rect(x, 30, x + 1.4, 128, C('#16706e'))
    P.rect(8, 30, 60, 74, C('#0c3a44')), P.rect(8, 70, 62, 76, C('#d8a860')), P.rect(8, 76, 62, 79, C('#9a6c34'))
    for i, x in enumerate((13, 25, 37, 49)):
        P.gell((x, 60, x + 11, 71), [(0, C('#a4e060')), (0.6, C('#46a83c')), (1, C('#1f6e2e'))])
    P.poly([(0, 34), (10, 12), (110, 12), (120, 34)], C('#d8a848'))
    for k in range(0, 120, 5):
        P.line([(k, 34), (12 + k * 0.82, 12)], C('#b07c2c'), 1.2)
    for k in range(0, 120, 8):
        P.poly([(k, 32), (k + 8, 32), (k + 4, 41)], C('#e8c06a' if k % 16 else '#c89438'))
    im.alpha_composite(pop(pixels(P, colors=30)))
    small = poster().resize((39, 56), Image.BOX).convert('RGBA')
    im.alpha_composite(small, (67, 52))
    return im


def table():
    """Where people sign up: a cloth, a sheet of names, a pen in a coconut, and a banner on two poles for a word."""
    im = Image.new('RGBA', (150, 120))
    P = Painter(150, 120)
    for x in (6, 141):
        P.rect(x, 4, x + 3, 118, C('#e8dcc0'))
    P.rr((4, 6, 146, 27), 2, C('#c8243c')), P.rr((6, 8, 144, 25), 1.4, C('#e8404c'))
    P.poly([(52, 84), (128, 84), (134, 116), (46, 116)], C('#1c3f9c')), P.rect(50, 80, 130, 86, C('#f4ecd8'))
    for x in range(48, 124, 12):
        P.poly([(x, 86), (x + 12, 86), (x + 6, 94)], C('#ffd23a'))
    P.poly([(66, 78), (94, 78), (91, 82), (62, 82)], C('#ffffff')), P.line([(68, 80), (88, 80)], C('#8a94b8'), 0.9)
    P.gell((104, 70, 116, 81), [(0, C('#a4e060')), (0.6, C('#46a83c')), (1, C('#1f6e2e'))]), P.line([(110, 71), (113, 62)], C('#c8243c'), 1.4)
    im.alpha_composite(pop(pixels(P, colors=30)))
    return im


def paper():
    """The list, from near: what is written on it is the game's."""
    P = Painter(170, 120)
    P.rr((0, 0, 170, 120), 2, C('#b07838')), P.rect(5, 8, 165, 116, C('#fff8e4')), P.rr((62, 0, 108, 12), 2, C('#a8b0c8')), P.rr((72, 2, 98, 7), 1, C('#e8ecf8'))
    for k in range(5):
        P.rect(14, 38 + k * 16, 156, 38.8 + k * 16, C('#b8c4e0'))
    return pop(pixels(P, colors=16))


def make():
    os.makedirs(OUT, exist_ok=True)
    done = {'beach': beach(40), 'beach-2': beach(330), 'kiosk': kiosk(), 'poster': poster(), 'table': table(), 'paper': paper()}
    c = Image.new('RGBA', (34, 40))
    screens.cup(c, 17, 20)
    done['cup'] = c
    for n, im in done.items():
        im = im.convert('RGB') if n.startswith('beach') else im
        im.save(os.path.join(OUT, n + '.png'), optimize=True)
        print(n, im.size)
    return done


if __name__ == '__main__':
    done = make()
    if len(sys.argv) > 1:
        out = Image.new('RGBA', (720, 360), (60, 40, 90, 255))
        for n, at in (('beach', (0, 0)), ('beach-2', (240, 0)), ('kiosk', (5, 46)), ('table', (290, 56)), ('poster', (490, 5)), ('cup', (610, 10)), ('paper', (0, 190))):
            out.alpha_composite(done[n].convert('RGBA'), at)
        out.resize((1440, 720), 0).save(sys.argv[1])
