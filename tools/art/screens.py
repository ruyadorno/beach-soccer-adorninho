"""The mock screens, 240 by 240, and the sheets that go with them.

    python3 tools/art/screens.py OUT [name ...]
"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFont

import cast
import ads
import clips
import clubs
import crests
import people
import pitch as A
import scene as S
from paint import C, Painter, outline, pixels, pop, text, text_width

FUGA = cast.FUGA
WHI, YEL, DIM, PNK, INK = S.WHI, S.YEL, S.DIM, S.PNK, S.INK
M, B = S.Man, S.Ball
PALETTE = {c: tuple(k for k in (v['a'], v['b']) if k.startswith('#')) or ('#ffffff', '#2a2a3a') for c, v in clubs.CLUBS.items()}


def tiny(im, x, y, s, col=WHI, center=False):
    text(im, x, y, s, col, 'tiny', center=center)


def right(im, x, y, s, col=WHI, name='arcade'):
    text(im, x - text_width(s, name), y, s, col, name)


def backdrop(dark=0.62, cam=250, crowd=0.42, mood='noon'):
    """The empty pitch behind a menu."""
    im = S.draw(cam, 1.3, [], None, crowd, (), None, mood=mood)
    S.shade(im, dark)
    return im


def script_logo(txt="Adorninho's", word='BEACH SOCCER'):
    """The title in the lettering of the Escape game's."""
    k = 4
    f = ImageFont.truetype(os.path.join(FUGA, 'node_modules/@fontsource/lobster/files/lobster-latin-400-normal.woff'), 42 * k)
    box = f.getbbox(txt)
    w, h = (box[2] - box[0]) // k + 14, 80
    mask = Image.new('L', (w * k, h * k), 0)
    ImageDraw.Draw(mask).text((7 * k - box[0], 4 * k - box[1]), txt, font=f, fill=255)
    P = Painter(w, h)
    P.grad(0, 2, w, 46, [(0, C('#fffbd0')), (0.45, C('#ffd23a')), (0.8, C('#ff7a2a')), (1, C('#e2386a'))], mask=mask)
    letters = pixels(P, colors=16)
    fat = outline(outline(letters, 0.0), 0.0).copy()
    a, l = fat.load(), letters.load()
    for y in range(fat.height):
        for x in range(fat.width):
            if a[x, y][3] and not l[x, y][3]:
                a[x, y] = (58, 16, 56, 255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sh.paste((30, 8, 40, 150), (0, 0), fat.getchannel('A'))
    out.alpha_composite(sh, (2, 3)), out.alpha_composite(fat)
    step = 12 if len(word) < 14 else 9
    x = w // 2 - len(word) * step // 2 + 2
    for i, ch in enumerate(word):
        text(out, x + i * step, 56, ch, WHI, 'arcade', shadow=(58, 16, 56, 255))
    return out


NAMES = {'en': ("Adorninho's", 'BEACH SOCCER'), 'pt': ('Adorninho', 'E O FUTEBOL DE AREIA'), 'fr': ('Adorninho', 'ET LE FOOT DE PLAGE')}
MENUS = {'en': ('PLAY', 'PRACTICE', 'STORY', 'TIPS', 'BEST RUNS', 'ALBUM 0/20', 'SHARE', 'CHOOSE'), 'pt': ('JOGAR', 'TREINAR', 'HIST\u00d3RIA', 'DICAS', 'RECORDES', '\u00c1LBUM 0/20', 'COMPARTILHAR', 'ESCOLHER'),
         'fr': ('JOUER', "S'ENTRA\u00ceNER", 'HISTOIRE', 'CONSEILS', 'RECORDS', 'ALBUM 0/20', 'PARTAGER', 'CHOISIR')}


def accented(im, x, y, s, col):
    """Capitals with their accents over them, which this lettering has only small ones of."""
    plain = s.replace('\u00d3', 'O').replace('\u00c1', 'A').replace('\u00ce', 'I')
    text(im, x, y, plain, col, 'arcade')
    d = ImageDraw.Draw(im)
    for i, ch in enumerate(s):
        q = x + text_width(plain[:i], 'arcade') + (1 if i else 0)
        if ch in '\u00d3\u00c1':
            d.line([(q + 3, y - 2), (q + 4, y - 3)], fill=col)
        elif ch == '\u00ce':
            d.point([(q + 2, y - 2), (q + 3, y - 3), (q + 4, y - 2)], fill=col)


def title(lang='en'):
    im = S.draw(258, 0.8, [], None, 0.42)
    S.shade(im, 0.40)
    lg = script_logo(*NAMES[lang])
    menu = MENUS[lang]
    band = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(band).rectangle([120 - 98, 60, 120 + 98, 75], fill=(26, 12, 48, 215))
    im.alpha_composite(band)
    im.alpha_composite(lg, (120 - lg.width // 2, 8))
    S.panel(im, 62, 88, 128, 110)
    for i, w in enumerate(menu[:7]):
        accented(im, 84, 95 + i * 13, w, YEL if i == 0 else WHI)
    text(im, 72, 95, '>', YEL, 'arcade')
    tiny(im, 126, 188, 'adorninho.com', DIM, True)
    him = cast.frame('adorninho', 'vultures', 'sprint', 7)
    im.alpha_composite(him, (34 - 40, 204 - cast.FEET))
    im.alpha_composite(A.ball(2), (47, 188))
    S.legend(im, [(['yellow', 'green'], menu[7]), (['blue'], 'OK')])
    return im


def club_pick(sel='vultures'):
    im = backdrop(0.80)
    text(im, 120, 7, 'PICK YOUR CLUB', YEL, 'arcade', center=True)
    d = ImageDraw.Draw(im)
    for i, c in enumerate(clubs.ORDER):
        x, y = 8 + i % 4 * 36, 22 + i // 4 * 43
        on = c == sel
        d.rectangle([x, y, x + 33, y + 39], fill=(44, 32, 92, 255) if on else (28, 20, 60, 255), outline=YEL if on else (74, 58, 140, 255))
        im.alpha_composite(crests.crest(c, 30), (x + 2, y + 1))
        tiny(im, x + 17, y + 33, clubs.CLUBS[c]['code'], YEL if on else DIM, True)
    k = clubs.CLUBS[sel]
    S.panel(im, 156, 22, 78, 168)
    d.rectangle([160, 26, 229, 96], fill=(230, 196, 132, 255))
    im.alpha_composite(cast.frame('adorninho', sel, 'idle', 0).crop((12, 8, 68, 72)), (167, 31))
    im.alpha_composite(A.ball(1), (212, 82))
    for i, w in enumerate(k['name'].replace('THE ', 'THE|').split('|')):
        text(im, 195, 101 + i * 10, w, WHI, 'arcade' if text_width(w, 'arcade') < 74 else 'tiny', center=True)
    im.alpha_composite(crests.crest(sel), (170, 126))
    tiny(im, 120, 203, 'PICK THE ONE YOU LIKE: THEY ALL PLAY THE SAME', PNK, True)
    S.legend(im, [(['yellow', 'green'], 'CHOOSE'), (['blue'], 'OK')])
    return im


def head(who, club, w=22, h=22):
    im = cast.frame(who, club, 'idle', 0)
    a = im.getchannel('A').crop((0, 0, im.width, 50))
    x0, y0, x1, _ = a.getbbox()
    cx = 43
    return im.crop((cx - w // 2, max(0, y0 - 1), cx - w // 2 + w, max(0, y0 - 1) + h))


def bars(im, x, y, stats, step=11, w=9, name=True):
    d = ImageDraw.Draw(im)
    for i, (n, v) in enumerate(zip(people.STATS, stats)):
        yy = y + i * step
        if name:
            tiny(im, x, yy, n, DIM)
        for k in range(5):
            c = ((255, 90, 80), (255, 150, 60), (255, 210, 58), (150, 220, 80), (60, 210, 130))[v - 1] if k < v else (62, 48, 108)
            d.rectangle([x + 28 + k * (w + 1), yy, x + 28 + k * (w + 1) + w - 1, yy + 4], fill=c + (255,))


def mate_pick(sel='tranca', club='vultures'):
    im = backdrop(0.80)
    text(im, 120, 7, 'PICK A TEAMMATE', YEL, 'arcade', center=True)
    d = ImageDraw.Draw(im)
    for i, p in enumerate(people.ORDER + ['?']):
        x, y = 6 + i % 8 * 28, 20 + i // 8 * 27
        on = p == sel
        d.rectangle([x, y, x + 25, y + 24], fill=(214, 178, 116, 255) if p != '?' else (28, 20, 60, 255), outline=YEL if on else (74, 58, 140, 255))
        if p == '?':
            text(im, x + 13, y + 9, '?', (106, 90, 184, 255), 'arcade', center=True)
        else:
            im.alpha_composite(head(p, club, 24, 23), (x + 1, y + 1))
        if on:
            d.rectangle([x - 1, y - 1, x + 26, y + 25], outline=YEL)
    n, _, st, frm, line = people.PEOPLE[sel]
    S.panel(im, 6, 130, 228, 90)
    d.rectangle([10, 134, 73, 215], fill=(230, 196, 132, 255))
    im.alpha_composite(cast.frame(sel, club, 'chest', 0).crop((8, 4, 72, 72)), (10, 143))
    im.alpha_composite(A.ball(3), (52, 160))
    text(im, 82, 136, n, WHI, 'arcade')
    tiny(im, 82, 147, line, PNK)
    bars(im, 82, 158, st, 11, 13)
    tiny(im, 190, 158, 'GOOD AT', DIM), tiny(im, 190, 166, 'KEEPING', WHI), tiny(im, 190, 174, 'THE BALL', WHI), tiny(im, 190, 184, 'BICYCLE', WHI), tiny(im, 190, 192, 'KICKS', WHI)
    S.legend(im, [(['yellow', 'green'], 'CHOOSE'), (['blue'], 'OK')])
    return im


DRAW = ['vultures', 'dolphins', 'whales', 'capes', 'porks', 'opossums', 'saints', 'hounds', 'foxes', 'lions', 'musketeers', 'tophats', 'vultures', 'admirals', 'hawks', 'whirlwinds']


def bracket(stage=1, me='vultures'):
    """The road to the final. stage: how many rounds are over."""
    im = backdrop(0.84)
    text(im, 120, 6, ('LAST SIXTEEN', 'QUARTER-FINALS', 'SEMI-FINALS', 'THE FINAL')[stage], YEL, 'arcade', center=True)
    d = ImageDraw.Draw(im)
    won = [DRAW, ['vultures', 'capes', 'porks', 'saints', 'foxes', 'musketeers', 'admirals', 'hawks'], ['vultures', 'porks', 'foxes', 'hawks'], ['vultures', 'foxes']]
    scores = {0: ['4-2', '3-5', '6-1', '2-1', '5-0', '3-2', '2-3', '2-1'], 1: ['3-1', '2-0', '4-2', '1-3'], 2: ['5-4', '2-6']}
    xs = [4, 42, 76]
    size = 21
    pos = {}
    for r in range(3):
        n = 16 >> r
        for i in range(n):
            left = i < n // 2
            j = i if left else i - n // 2
            y = 19 + (j + 0.5) * (8 * 23.4 / (n // 2)) - size / 2
            x = xs[r] if left else 240 - xs[r] - size
            pos[r, i] = (int(x), int(y))
    pos[3, 0], pos[3, 1] = (96, 88), (123, 88)
    for r in range(1, 4):
        n = 16 >> r if r < 3 else 2
        for i in range(n):
            tx, ty = pos[r, i]
            for k in (0, 1):
                sx, sy = pos[r - 1, i * 2 + k]
                left = sx < 120
                a = sx + size if left else sx - 1
                b = tx - 1 if left else tx + size
                yy, mid = sy + size // 2, (a + b) // 2
                adv = r <= stage and won[r][i] == won[r - 1][i * 2 + k]
                hot = adv and won[r][i] == me
                col = YEL if hot else (150, 134, 220, 255) if adv else (74, 58, 128, 255)
                pts = [(a, yy), (mid, yy), (mid, ty + size // 2), (b, ty + size // 2)]
                if r == 3:
                    pts = [(a, yy), (tx + size // 2, yy), (tx + size // 2, ty + size if yy > ty else ty)]
                d.line(pts, fill=col, width=2 if hot else 1)
    for (r, i), (x, y) in pos.items():
        n = len(won[r])
        d.rectangle([x, y, x + size - 1, y + size - 1], fill=(28, 20, 60, 255), outline=(74, 58, 140, 255))
        if r <= stage:
            c = won[r][i]
            cr = crests.crest(c, 19)
            if r < stage and won[r + 1][i // 2] != c:
                cr = Image.blend(cr, Image.composite(Image.new('RGBA', cr.size, (40, 30, 70, 255)), Image.new('RGBA', cr.size, (0, 0, 0, 0)), cr.getchannel('A')), 0.66)
            im.alpha_composite(cr, (x + 1, y + 1))
            if c == me and r == stage:
                d.rectangle([x - 1, y - 1, x + size, y + size], outline=YEL)
        else:
            text(im, x + size // 2 + 1, y + 7, '?', (84, 68, 150, 255), 'arcade', center=True)
    cup(im, 120, 58)
    S.panel(im, 68, 176, 104, 45)
    opp = won[stage][1] if won[stage][0] == me else won[stage][0]
    tiny(im, 120, 180, 'NEXT MATCH', DIM, True)
    im.alpha_composite(crests.crest(me, 30), (73, 187)), im.alpha_composite(crests.crest(opp, 30), (137, 187))
    for k, w in enumerate((clubs.CLUBS[me]['code'], 'V', clubs.CLUBS[opp]['code'])):
        text(im, 120, 189 + k * 10, w, WHI if k != 1 else YEL, 'arcade', center=True)
    S.legend(im, [(['blue'], 'KICK OFF'), (['yellow'], 'SEE THE OTHERS')])
    return im


def cup(im, x, y):
    P = Painter(34, 40)
    g = [(0, C('#fff4b0')), (0.5, C('#ffc830')), (1, C('#b06a10'))]
    for sg in (1, -1):
        P.line([(17 + sg * 8, 5), (17 + sg * 14, 6), (17 + sg * 13, 14), (17 + sg * 7, 18)], C('#d89018'), 2.2)
    P.gpoly([(7, 2), (27, 2), (25.4, 14), (20, 21), (14, 21), (8.6, 14)], g, horizontal=True)
    P.grad(15.4, 21, 18.6, 29, g, horizontal=True)
    P.rr((9, 29, 25, 33), 1.4, C('#e0a020')), P.rr((6.6, 33, 27.4, 38), 1.4, C('#5a3018'))
    P.ell((14, 6.4, 20, 12.4), C('#ffffff')), P.ell((15.6, 8, 18.4, 10.8), C('#e8303c'))
    im.alpha_composite(pop(pixels(P, colors=14)), (x - 17, y - 20))


def scorebug(im, a, b, sa, sb, period, clock):
    """Who is playing, in the view's corner: the numbers themselves are on the console's displays."""
    S.panel(im, 3, 3, 108, 17, 215)
    im.alpha_composite(crests.crest(a, 15), (5, 4)), im.alpha_composite(crests.crest(b, 15), (94, 4))
    tiny(im, 23, 9, clubs.CLUBS[a]['code'], WHI), tiny(im, 77, 9, clubs.CLUBS[b]['code'], WHI)
    text(im, 57, 8, '%d-%d' % (sa, sb), YEL, 'arcade', center=True)


def first_round():
    h = M('adorninho', 'vultures', 262, 150, 'carry', 7)
    men = [h, M('tranca', 'vultures', 336, 112, 'run', 3), M('pipa', 'dolphins', 320, 172, 'mark', 0, -1), M('sol', 'dolphins', 372, 140, 'run', 5, -1), M('apito', '', 208, 98, 'run', 2)]
    im = S.draw(172, 0.5, men, B(280, 151, 9, 1), 0.13, PALETTE['vultures'], h, puffs=[(272, 151, 0.4)])
    scorebug(im, 'vultures', 'dolphins', 0, 0, 1, '1:47')
    return im


def shot():
    """Winding up in the area: the dots are where it would go if he let go now."""
    h = M('adorninho', 'vultures', 604, 164, 'volley', 1)
    men = [h, M('tranca', 'vultures', 628, 112, 'run', 1), M('jamanta', 'porks', 652, 192, 'mark', 0, -1), M('salvavidas', 'porks', 704, 138, 'save', 0, -1)]
    im = S.draw(526, 1.0, men, B(620, 165, 20, 5), 0.66, PALETTE['vultures'] + PALETTE['porks'], h, aim=(622, 165, 722, 118, 34), ad='chita')
    x, y = A.to_view(604, 164, 526)
    d = ImageDraw.Draw(im)
    d.rectangle([x - 16, y + 5, x + 16, y + 9], fill=INK), d.rectangle([x - 15, y + 6, x + 6, y + 8], fill=YEL), d.rectangle([x + 7, y + 6, x + 15, y + 8], fill=(74, 58, 120, 255))
    scorebug(im, 'vultures', 'porks', 2, 2, 3, '0:31')
    return im


def bicycle():
    h = M('adorninho', 'vultures', 630, 158, 'bike', 3, -1, z=8)
    men = [h, M('tranca', 'vultures', 566, 186, 'celebrate', 1), M('palha', 'foxes', 662, 184, 'run', 1, -1), M('seuze', 'foxes', 706, 140, 'mark', 0, -1)]
    im = S.draw(530, 1.5, men, B(646, 158, 54, 1), 1.0, PALETTE['vultures'] + PALETTE['foxes'], h, mood='night', trail=[(598, 158, 44), (610, 158, 52), (622, 158, 56), (634, 158, 56)], ad='led')
    scorebug(im, 'vultures', 'foxes', 3, 3, 3, '0:08')
    return im


def tips():
    h = M('adorninho', 'vultures', 316, 160, 'flick', 2)
    men = [h, M('menina', 'vultures', 392, 178, 'run', 2)]
    im = S.draw(220, 0.7, men, B(334, 161, 22, 3), 0.25, (), h, puffs=[(326, 161, 0.35)])
    S.panel(im, 3, 3, 234, 46, 235)
    text(im, 120, 8, 'THE PASS', YEL, 'arcade', center=True)
    tiny(im, 120, 21, 'PRESS DOWN TWICE TO PASS TO YOUR FRIEND.', WHI, True), tiny(im, 120, 31, 'HOLD THE SECOND PRESS FOR A LONG ONE.', WHI, True)
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).rectangle([0, 205, 239, 239], fill=(10, 6, 24, 200))
    im.alpha_composite(lay)
    d = ImageDraw.Draw(im)
    for i, c in enumerate(('blue', 'yellow', 'green')):
        on = c == 'yellow'
        x = 16 + i * 72
        d.rectangle([x, 209, x + 63, 220], fill=S.CHIP[c] if on else tuple(int(v * 0.42) for v in S.CHIP[c][:3]) + (255,), outline=WHI if on else (90, 80, 120, 255))
        g = clips.ARROW[c]
        for r, row in enumerate(g):
            for q, ch in enumerate(row):
                if ch == 'X':
                    d.point([(x + 32 - len(row) // 2 + q, 215 - len(g) // 2 + r)], fill=WHI if on else (20, 14, 30, 255))
    text(im, 102, 212, 'X2', WHI, 'tiny')
    S.legend(im, [(['yellow', 'green'], '6 OF 12'), (['blue'], 'BACK')])
    return im


STICKERS = [('first', 'FIRST TOUCH'), ('hat', 'HAT-TRICK'), ('bike', 'BICICLETA'), ('volley', 'ON THE FLY'), ('clean', 'DRY NETS'),
            ('wave', 'THANKS, SEA'), ('wall', 'OFF THE BOARDS'), ('steal', 'PICKPOCKET'), ('slide', 'SAND EVERYWHERE'), ('late', 'LAST SECOND'),
            ('quarter', 'LAST EIGHT'), ('semi', 'LAST FOUR'), ('final', 'THE BIG ONE'), ('cup', 'CHAMPION'), ('under', 'COMEBACK'),
            ('friends', 'EVERYBODY PLAYS'), ('clubs', 'ALL SIXTEEN'), ('q1', '?'), ('q2', '?'), ('q3', '?')]
GOT = {'first', 'hat', 'bike', 'volley', 'wave', 'steal', 'slide', 'quarter', 'semi', 'wall'}


def sticker(k):
    """A sticker as the other albums have them: 38 a side, a white edge, a picture in it."""
    side, f = 38, Image.new('RGBA', (32, 32))
    tops = {'first': ('#2c84e4', '#a8dcf8'), 'hat': ('#8a2ad0', '#f07ad0'), 'bike': ('#101040', '#6a3aa8'), 'volley': ('#d8243c', '#ff9a58'), 'wave': ('#0c7a9c', '#8ce8e0'), 'wall': ('#1a3a8c', '#5a8af0'),
            'steal': ('#0c7a5c', '#8ae0a0'), 'slide': ('#c07a20', '#ffe09a'), 'quarter': ('#4a3a98', '#a89af0'), 'semi': ('#a0408c', '#ff9a58')}.get(k, ('#2c84e4', '#a8dcf8'))
    P = Painter(32, 32)
    P.grad(0, 0, 32, 32, [(0, C(tops[0])), (1, C(tops[1]))])
    P.grad(0, 25, 32, 32, [(0, C('#fbe4a8')), (1, C('#e0b470'))])
    f = pixels(P, colors=14)

    def him(anim, i, x=0, y=0, who='adorninho', club='vultures', flip=False):
        im = cast.frame(who, club, anim, i, flip)
        S.put(f, im, (16 - 40 + x, 31 - cast.FEET + y))
    if k == 'first':
        him('flick', 2, -6, 12), f.alpha_composite(A.ball(1), (19, 14))
    elif k == 'hat':
        for i in range(3):
            f.alpha_composite(A.ball(i), (1 + i * 9, 12 - (i == 1) * 6))
        tiny(f, 16, 23, 'X3', INK, True)
    elif k == 'bike':
        him('bike', 3, 2, 10), f.alpha_composite(A.ball(3), (20, 0))
    elif k == 'volley':
        him('volley', 2, -5, 10), f.alpha_composite(A.ball(3), (20, 5))
    elif k == 'wave':
        d = ImageDraw.Draw(f)
        d.rectangle([0, 18, 31, 31], fill=(44, 180, 216, 255)), d.line([(0, 17), (8, 15), (18, 18), (31, 15)], fill=WHI, width=2)
        f.alpha_composite(A.ball(2), (10, 9))
    elif k == 'wall':
        f.paste(A.boards(480).crop((224, 0, 256, 18)), (0, 9)), f.alpha_composite(A.ball(5), (16, 14))
    elif k == 'steal':
        him('poke', 1, -8, 10), f.alpha_composite(A.ball(3), (20, 20))
    elif k == 'slide':
        him('tackle', 1, -3, 2)
    elif k == 'quarter':
        f.alpha_composite(crests.crest('vultures', 24), (4, 4)), tiny(f, 27, 24, '8', INK, True)
    elif k == 'semi':
        f.alpha_composite(crests.crest('vultures', 24), (4, 4)), tiny(f, 27, 24, '4', INK, True)
    elif k in ('cup', 'final'):
        cup(f, 16, 16)
    elif k == 'late':
        d = ImageDraw.Draw(f)
        d.ellipse([5, 5, 26, 26], fill=WHI, outline=INK), d.line([(16, 16), (16, 8)], fill=INK), d.line([(16, 16), (13, 9)], fill=INK)
    elif k == 'clean':
        him('save', 1, -2, 8), f.alpha_composite(A.ball(3), (20, 6))
    elif k == 'under':
        him('celebrate', 2, 0, 12), tiny(f, 16, 2, '0-2', INK, True)
    elif k == 'friends':
        him('idle', 0, -7, 10, 'vovo'), him('idle', 0, 7, 10, 'disco')
    elif k == 'clubs':
        for i, c in enumerate(('foxes', 'porks', 'vultures', 'whales')):
            f.alpha_composite(crests.crest(c, 15), (1 + i % 2 * 15, 1 + i // 2 * 15))
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    d = ImageDraw.Draw(out)
    d.rounded_rectangle((0, 0, side - 1, side - 1), radius=5, fill=(26, 16, 36, 255)), d.rounded_rectangle((1, 1, side - 2, side - 2), radius=4, fill=WHI)
    out.paste(f, (3, 3))
    return out


def album(sel=2):
    im = backdrop(0.86)
    text(im, 120, 6, 'ALBUM %d/20' % len(GOT), YEL, 'arcade', center=True)
    d = ImageDraw.Draw(im)
    for i, (k, n) in enumerate(STICKERS):
        x, y = 19 + i % 5 * 41, 19 + i // 5 * 41
        if k in GOT:
            im.alpha_composite(sticker(k), (x, y))
        elif n == '?':
            d.rectangle([x + 1, y + 1, x + 36, y + 36], fill=(28, 20, 64, 255), outline=(74, 58, 152, 255))
            text(im, x + 20, y + 15, '?', (106, 90, 184, 255), 'arcade', center=True)
        else:
            st = sticker(k)
            dark = Image.new('RGBA', st.size, (42, 32, 88, 255))
            im.paste(Image.blend(dark, st, 0.16), (x, y), st.getchannel('A'))
        if i == sel:
            d.rectangle([x - 1, y - 1, x + 38, y + 38], outline=YEL)
    text(im, 120, 185, STICKERS[sel][1], YEL, 'arcade', center=True)
    tiny(im, 120, 197, 'SCORE WITH A BICYCLE KICK', DIM, True)
    text(im, 19, 212, 'SHARE', WHI, 'arcade'), right(im, 221, 212, 'BACK')
    S.legend(im, [(['yellow', 'green'], 'CHOOSE'), (['blue'], 'SEE')])
    return im


def full_time():
    men = [M('adorninho', 'vultures', 296, 178, 'celebrate', 2, z=6), M('tranca', 'vultures', 336, 170, 'celebrate', 4), M('jamanta', 'porks', 394, 186, 'sad', 0, -1), M('salvavidas', 'porks', 424, 172, 'sad', 1, -1)]
    im = S.draw(240, 2.2, men, None, 0.66, PALETTE['vultures'], None)
    S.panel(im, 18, 6, 204, 106)
    text(im, 120, 12, 'FULL TIME', YEL, 'arcade', center=True)
    im.alpha_composite(crests.crest('vultures', 36), (30, 26)), im.alpha_composite(crests.crest('porks', 36), (174, 26))
    text(im, 120, 34, '4-2', WHI, 'arcade', center=True, scale=2)
    for i, (n, v) in enumerate((('GOALS  4 X 1000', '4000'), ('IN THE AIR  2 X 500', '1000'), ('WIN BY TWO', '2000'), ('ALL TOGETHER', '7000'))):
        tiny(im, 34, 68 + i * 9 + (i > 2), n, DIM), right(im, 206, 68 + i * 9 + (i > 2), v, WHI, 'tiny')
    ImageDraw.Draw(im).line([(34, 93), (206, 93)], fill=(74, 58, 140, 255))
    S.legend(im, [(['blue'], 'TO THE SEMI-FINAL'), (['yellow'], 'SHARE')])
    return im


def game_over():
    """One lost match ends the run: how far it got, what it scored, and straight back to the start."""
    men = [M('adorninho', 'vultures', 318, 176, 'sad', 0), M('tranca', 'vultures', 358, 168, 'sad', 1, -1), M('nina', 'porks', 418, 164, 'celebrate', 2, -1, z=4), M('tanque', 'porks', 450, 176, 'celebrate', 4, -1)]
    im = S.draw(240, 2.2, men, B(388, 192, 0, 2), 0.66, PALETTE['vultures'], None, mood='sunset')
    S.panel(im, 18, 6, 204, 92)
    text(im, 120, 14, 'GAME OVER', YEL, 'arcade', center=True, scale=2)
    im.alpha_composite(crests.crest('vultures', 30), (30, 36)), im.alpha_composite(crests.crest('porks', 30), (180, 36))
    text(im, 120, 44, '2-3', WHI, 'arcade', center=True, scale=2)
    tiny(im, 120, 70, 'YOU REACHED THE SEMI-FINAL', PNK, True), text(im, 120, 82, 'SCORE 015200', WHI, 'arcade', center=True)
    S.legend(im, [(['blue'], 'NEW RUN'), (['yellow'], 'SHARE')])
    return im


def best_runs():
    im = backdrop(0.80)
    text(im, 120, 12, 'BEST RUNS', YEL, 'arcade', center=True)
    rows = [('RUY', 48200, 'foxes', 'CHAMPION'), ('BIA', 41750, 'vultures', 'CHAMPION'), ('ADO', 33900, 'opossums', 'FINAL'), ('RUY', 30100, 'foxes', 'FINAL'), ('ZEH', 24650, 'whales', 'LAST 4'), ('LIA', 19800, 'dolphins', 'LAST 4'), ('RUY', 12400, 'vultures', 'LAST 8'), ('TOM', 9150, 'roosters', 'LAST 8'), ('BIA', 5200, 'saints', 'LAST 16'), ('ADO', 2100, 'lions', 'LAST 16')]
    for i, (n, s, c, r) in enumerate(rows):
        y = 34 + i * 18
        col = YEL if i == 0 else WHI if i < 3 else DIM
        right(im, 30, y, str(i + 1), col), text(im, 38, y, n, col, 'arcade'), text(im, 72, y, '%06d' % s, col, 'arcade')
        im.alpha_composite(crests.crest(c, 16), (130, y - 5))
        tiny(im, 156, y + 1, r, col)
    S.legend(im, [(['yellow'], 'SHARE'), (['blue'], 'BACK')])
    return im


def initials():
    im = backdrop(0.72, mood='night', crowd=1.0)
    text(im, 120, 30, 'CHAMPION OF THE SAND', YEL, 'arcade', center=True)
    cup(im, 120, 62)
    text(im, 120, 90, 'SCORE 048200', WHI, 'arcade', center=True)
    for i, ch in enumerate('RUY'):
        text(im, 80 + i * 40, 122, ch, WHI if i < 2 else YEL, 'arcade', center=True, scale=3)
    text(im, 160, 108, '^', YEL, 'arcade', center=True), text(im, 160, 154, 'v', YEL, 'arcade', center=True)
    S.legend(im, [(['yellow', 'green'], 'LETTER'), (['blue'], 'OK')])
    return im


def postcard():
    """What a finished run hands to the phone's share sheet."""
    out = Image.new('RGBA', (240, 240), (24, 16, 48, 255))
    d = ImageDraw.Draw(out)
    d.rectangle([8, 26, 231, 208], fill=(255, 250, 236, 255), outline=INK)
    photo = bicycle().crop((0, 34, 214, 146))
    out.paste(photo, (13, 31))
    text(out, 120, 38, 'WISH YOU WERE HERE', WHI, 'arcade', shadow=INK, center=True)
    out.alpha_composite(crests.crest('vultures', 36), (14, 150))
    ink = (70, 40, 90, 255)
    text(out, 58, 152, 'RUY', ink, 'arcade'), text(out, 58, 164, '48,200', (210, 40, 70, 255), 'arcade'), tiny(out, 58, 177, 'WITH TRANCA', ink)
    for i, (c, s) in enumerate((('dolphins', '4-2'), ('capes', '3-1'), ('porks', '4-2'), ('foxes', '4-3'))):
        out.alpha_composite(crests.crest(c, 22), (118 + i * 28, 150)), tiny(out, 129 + i * 28, 175, s, ink, True)
    tiny(out, 171, 188, 'CHAMPION', (210, 40, 70, 255), True), tiny(out, 171, 197, 'adorninho.com', ink, True)
    text(out, 120, 11, 'SHARE YOUR RUN', YEL, 'arcade', center=True)
    S.legend(out, [(['blue'], 'SHARE'), (['yellow'], 'COPY TEXT'), (['green'], 'CLOSE')])
    return out


SCREENS = {'postcard': postcard, 'title': title, 'title-pt': lambda: title('pt'), 'title-fr': lambda: title('fr'), 'club': club_pick, 'teammate': mate_pick, 'bracket': bracket, 'round-of-16': first_round, 'shot': shot, 'final': bicycle,
           'full-time': full_time, 'game-over': game_over, 'tips': tips, 'album': album, 'best-runs': best_runs, 'initials': initials}


# ------------------------------------------------------------------ sheets
def ground(w, h):
    P = Painter(8, 8, C('#f0d494'))
    return Image.new('RGBA', (w, h), (240, 212, 148, 255))


def sheet_people():
    """All thirty-two, with their numbers."""
    names = ['adorninho'] + people.ORDER + ['apito']
    cw, ch = 104, 78
    out = Image.new('RGBA', (cw * 6 + 8, ch * 6 + 26), (24, 16, 48, 255))
    text(out, out.width // 2, 8, 'ADORNINHO, 31 TEAMMATES AND THE REFEREE', YEL, 'arcade', center=True)
    d = ImageDraw.Draw(out)
    for i, p in enumerate(names):
        x, y = 4 + i % 6 * cw, 22 + i // 6 * ch
        d.rectangle([x + 1, y + 1, x + cw - 3, y + ch - 3], fill=(36, 26, 80, 255), outline=(74, 58, 140, 255))
        d.rectangle([x + 3, y + 3, x + 40, y + ch - 5], fill=(236, 206, 142, 255))
        club = 'vultures' if p == 'adorninho' else clubs.ORDER[(i - 1) // 2] if p != 'apito' else ''
        im = cast.frame(p, club, 'idle', 0)
        S.put(out, im.crop((22, 2, 60, 72)), (x + 3, y + 4))
        who = people.HERO if p == 'adorninho' else people.REF if p == 'apito' else people.PEOPLE[p]
        n = who[0]
        tiny(out, x + 44, y + 6, n, WHI)
        if p == 'apito':
            tiny(out, x + 44, y + 18, 'REFEREE', PNK)
            continue
        frm = who[3]
        tiny(out, x + 44, y + 15, {'hero': 'YOU', 'tsunami': 'FROM TSUNAMI', 'escape': 'FROM ESCAPE', 'coconut': 'FROM COCONUT', 'new': 'NEW'}[frm], {'new': (90, 220, 160, 255)}.get(frm, PNK))
        st = who[2]
        for k, (s, v) in enumerate(zip(people.STATS, st)):
            tiny(out, x + 44, y + 27 + k * 9, s, DIM)
            for q in range(5):
                c = ((255, 90, 80), (255, 150, 60), (255, 210, 58), (150, 220, 80), (60, 210, 130))[v - 1] if q < v else (62, 48, 108)
                d.rectangle([x + 71 + q * 6, y + 27 + k * 9, x + 75 + q * 6, y + 31 + k * 9], fill=c + (255,))
    return out


def sheet_clubs():
    """The sixteen crests and kits. Adorninho never models the Roosters': somebody else does."""
    cw, ch = 118, 88
    out = Image.new('RGBA', (cw * 4 + 8, ch * 4 + 26), (24, 16, 48, 255))
    text(out, out.width // 2, 8, 'SIXTEEN CLUBS', YEL, 'arcade', center=True)
    d = ImageDraw.Draw(out)
    for i, c in enumerate(clubs.ORDER):
        x, y = 4 + i % 4 * cw, 22 + i // 4 * ch
        d.rectangle([x + 1, y + 1, x + cw - 3, y + ch - 3], fill=(36, 26, 80, 255), outline=(74, 58, 140, 255))
        d.rectangle([x + 57, y + 3, x + cw - 5, y + 62], fill=(236, 206, 142, 255))
        out.alpha_composite(crests.crest(c), (x + 7, y + 9))
        im = cast.frame('tranca' if c == 'roosters' else 'adorninho', c, 'idle', 0)
        S.put(out, im.crop((14, 12, 68, 71)), (x + 58, y + 4))
        tiny(out, x + cw // 2, y + 70, clubs.CLUBS[c]['name'], WHI, True)
    return out


def sheet_moves(club='vultures'):
    """Every move there is so far, frame by frame."""
    names = dict(idle='WAITING', run='RUN', sprint='SPRINT', carry='WITH THE BALL', flick='FLICK-UP AND PASS', shoot='SHOT OFF THE SAND', volley='VOLLEY', bike='BICYCLE KICK', head='HEADER',
                 chest='CHEST CONTROL', tackle='SLIDE TACKLE', poke='POKE', mark='MARKING', fall='BROUGHT DOWN', save='LAST MAN SAVE', celebrate='GOAL', sad='GOAL AGAINST')
    ways = {'': '', 'df': ', TOWARD THE SEA', 'f': ', STRAIGHT DOWN', 'db': ', TOWARD THE STAND', 'b': ', STRAIGHT UP'}
    order = ['run', 'run@df', 'run@f', 'run@db', 'run@b', 'sprint', 'carry', 'carry@df', 'carry@db', ('flick', 'volley'), ('shoot', 'head'), 'bike', ('poke', 'idle'), ('tackle', 'mark'), ('fall', 'save'), ('celebrate', 'chest')]
    cw, ch = 62, 78
    out = Image.new('RGBA', (cw * 8 + 12, ch * len(order) + 24), (240, 212, 148, 255))
    d = ImageDraw.Draw(out)
    d.rectangle([0, 0, out.width, 20], fill=(24, 16, 48, 255))
    total = sum(v[0] * (5 if k in cast.SA.TURNED else 1) for k, v in cast.SA.ANIMS.items())
    text(out, out.width // 2, 7, '%d MOVES, %d FRAMES A PERSON' % (len(cast.SA.ANIMS), total), YEL, 'arcade', center=True)
    for r, row in enumerate(order):
        k = 0
        y = 22 + r * ch
        d.line([(0, y + ch - 1), (out.width, y + ch - 1)], fill=(214, 176, 108, 255))
        for a in (row if isinstance(row, tuple) else (row,)):
            move, _, way = a.partition('@')
            tiny(out, 6 + k * cw + 4, y + 2, names[move] + ways[way], (120, 60, 40, 255))
            for i in range(cast.SA.ANIMS[move][0]):
                S.put(out, cast.frame('adorninho', club, a, i), (6 + k * cw - 9, y + 4))
                k += 1
    return out


def sheet_ads():
    """The designs for the boards, each one as it looks in a match and then close up."""
    n = len(ads.DESIGNS)
    out = Image.new('RGBA', (240 * 4 + 12, 2 * 156 + 18), (24, 16, 48, 255))
    text(out, out.width // 2, 5, 'WHICH BOARD?', YEL, 'arcade', center=True)
    for i, (k, (name, fn)) in enumerate(ads.DESIGNS.items()):
        x, y = i % 4 * 244, 18 + i // 4 * 156
        men = [M('adorninho', 'vultures', 344, 138, 'carry', 6), M('menina', 'vultures', 422, 122, 'run', 2)]
        im = S.draw(262, 1.4, men, B(358, 139, 5, 1), 0.66, PALETTE['vultures'], men[0], ad=k).crop((0, 20, 240, 146))
        out.paste(im, (x, y + 12)), text(out, x + 120, y + 2, name, WHI, 'arcade', center=True)
    return out


def sheet_turns():
    """One run, seen the eight ways he can be going."""
    out = Image.new('RGBA', (300, 250), (240, 212, 148, 255))
    d = ImageDraw.Draw(out)
    for k, (dx, dy) in enumerate(((1, 0), (0.75, 0.75), (0, 1), (-0.75, 0.75), (-1, 0), (-0.75, -0.75), (0, -1), (0.75, -0.75))):
        way, flip = ('', '@df', '@f', '@df', '', '@db', '@b', '@db')[k], k in (3, 4, 5)
        x, y = 150 + dx * 100, 128 + dy * 86
        A.shadow(out, x - 1, y + 26, 26)
        S.put(out, cast.frame('adorninho', 'vultures', 'run' + way, 1, flip), (int(x) - 40, int(y) + 26 - cast.FEET))
        a, b = (150 + dx * 26, 128 + dy * 22), (150 + dx * 50, 128 + dy * 40)
        d.line([a, b], fill=(150, 96, 56, 255), width=2), d.ellipse([b[0] - 2, b[1] - 2, b[0] + 2, b[1] + 2], fill=(150, 96, 56, 255))
    return out


def sheet_rounds():
    """The same stand in the four rounds."""
    out = Image.new('RGBA', (240 * 4 + 12, 240 + 14), (24, 16, 48, 255))
    for i, (n, cr, mood, a, b) in enumerate((('LAST SIXTEEN', 0.13, 'noon', 'vultures', 'dolphins'), ('QUARTER-FINAL', 0.40, 'noon', 'vultures', 'capes'), ('SEMI-FINAL', 0.72, 'sunset', 'vultures', 'porks'), ('THE FINAL', 1.0, 'night', 'vultures', 'foxes'))):
        h = M('adorninho', a, 344, 150, 'idle', 0)
        men = [h, M('tranca', a, 318, 184, 'idle', 1), M('duda', b, 384, 142, 'mark', 0, -1), M('lustre', b, 424, 178, 'idle', 0, -1), M('apito', '', 296, 106, 'whistle', 0)]
        im = S.draw(240, 0.6 + i * 1.0, men, B(360, 151, 0, 1), cr, PALETTE[a] + PALETTE[b], h, mood=mood, ad=('painted', 'azulejo', 'sunset', 'led')[i])
        out.paste(im, (i * 244, 14))
        text(out, i * 244 + 120, 3, n, YEL, 'arcade', center=True)
    return out


SHEETS = {'people': sheet_people, 'clubs': sheet_clubs, 'moves': sheet_moves, 'rounds': sheet_rounds, 'ads': sheet_ads, 'turns': sheet_turns}


def make(n):
    out = sys.argv[1]
    if n in SCREENS:
        SCREENS[n]().save(os.path.join(out, 'screen-%s.png' % n))
    else:
        im = SHEETS[n]()
        im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(os.path.join(out, 'sheet-%s.png' % n))
    return n


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    os.makedirs(sys.argv[1], exist_ok=True)
    names = sys.argv[2:] or list(SCREENS) + list(SHEETS)
    if 'people' in names or 'teammate' in names:
        cast.warm([(p, 'vultures', 'idle', 0) for p in people.ORDER] + [(p, clubs.ORDER[i // 2], 'idle', 0) for i, p in enumerate(people.ORDER)] + [('adorninho', 'vultures', 'idle', 0)])
    if 'clubs' in names:
        cast.warm([('adorninho', c, 'idle', 0) for c in clubs.ORDER if c != 'roosters'])
    with ProcessPoolExecutor(3) as ex:
        for n in ex.map(make, names):
            print(n)
