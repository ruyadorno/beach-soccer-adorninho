"""What the game loads, painted by the same tools as the mock-ups.

    python3 tools/art/export.py            everything
    python3 tools/art/export.py people     only the people (also: arena, ads, crowd, bits, things)

Everything goes to public/assets. The people's sheet layout is written beside them, and
tests/art.test.ts holds src/game/moves.ts to it.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

import cast
import clubs
import code_kit
import figure
import people
import ads
import crests
import crowd
import pitch as A
import scene as S
import screens
from paint import C, Painter, pixels, pop   # noqa: E402
from scene import INK, YEL     # noqa: E402

OUT = os.path.join(cast.HERE, '..', '..', 'public', 'assets')
OFF = 200                                   # sand painted beyond each goal line
WIDE = A.LENGTH + 2 * OFF
COLS = 16
# How full the stand is in each round: CUP.seats in src/tuning.ts.
SEATS = (0.13, 0.40, 0.72, 1.0)
EVERYBODY = ['adorninho'] + people.ORDER
# The small sheet of everybody, for the screens around the matches: a row a person, and what is in it.
EXTRAS = [('idle@df', i) for i in range(4)] + [('celebrate', i) for i in range(6)] + [('sad', i) for i in range(2)]
# Adorninho in his own shirt, before the cup.
STORY = (('idle', ('', '@df', '@f', '@db', '@b')), ('run', ('',)), ('carry', ('',)), ('hold', ('',)), ('flick', ('',)), ('head', ('',)), ('chest', ('',)), ('volley', ('',)), ('bike', ('',)),
         ('celebrate', ('',)), ('show', ('',)), ('write', ('',)))


def save(im, *path):
    p = os.path.join(OUT, *path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)
    print(os.path.relpath(p, OUT), im.size, os.path.getsize(p) // 1024, 'KB')


def layout(table):
    """Which frame of the sheet each move begins on, for each way it is drawn."""
    at, out = 0, {}
    for name, (n, _, ms) in table.items():
        for turn in ('', 'df', 'f', 'db', 'b') if name in cast.SA.TURNED else ('',):
            out[name + ('@' + turn if turn else '')] = dict(at=at, n=n, ms=ms)
            at += n
    return out, at


def paste(jobs, dress=lambda im: im, cols=COLS):
    im = Image.new('RGBA', (cast.W * cols, cast.H * -(-len(jobs) // cols)))
    for k, j in enumerate(jobs):
        im.paste(dress(cast.frame(*j)), (k % cols * cast.W, k // cols * cast.H))
    return im


def export_people(only=None):
    """A sheet a person, in no colours yet. The regions a sheet names go beside it in people.json."""
    rows = [code_kit.SHORTS]
    dress = lambda im: code_kit.pack(im, rows)   # noqa: E731
    where, total = layout(cast.SA.ANIMS)
    stage, more = layout(cast.SA.STAGE)
    ref, _ = layout(cast.SA.REF_ANIMS)
    for who in EVERYBODY:
        jobs = [(who, 'coded', a, i) for a, m in where.items() for i in range(m['n'])]
        if who == 'adorninho':
            jobs += [(who, 'coded', a, i) for a, m in stage.items() for i in range(m['n'])]
        cast.warm(jobs)
        save(paste(jobs, dress), 'people', who + '.png')
    save(paste([(who, 'coded', a, i) for who in EVERYBODY for a, i in EXTRAS], dress, len(EXTRAS)), 'people', 'everybody.png')
    save(paste([('apito', '', a, i) for a, m in ref.items() for i in range(m['n'])]), 'people', 'apito.png')
    own, at = {}, 0
    jobs = []
    for a, turns in STORY:
        n, _, ms = (cast.SA.STAGE if a in cast.SA.STAGE else cast.SA.ANIMS)[a]
        for t in turns:
            own[a + t] = dict(at=len(jobs), n=n, ms=ms)
            jobs += [('adorninho', 'aloha', a + t, i) for i in range(n)]
    cast.warm(jobs)
    save(paste(jobs), 'people', 'own.png')
    for m in stage.values():
        m['at'] += total
    n = len(figure.PATTERNS)
    regions = ['s' if r == code_kit.SHORTS else ''.join(str(code_kit.letter(r, p, n)) for p in range(n)) for r in rows]
    assert len(regions) <= 3 * 256
    with open(os.path.join(OUT, 'people', 'people.json'), 'w') as f:
        json.dump(dict(w=cast.W, h=cast.H, feet=cast.FEET, cols=COLS, player=where, stage=stage, referee=ref, own=own,
                       everybody=dict(order=EVERYBODY, cols=len(EXTRAS), idle=0, celebrate=4, sad=10), regions=regions), f, separators=(',', ':'))
    print(len(regions), 'regions')


def export_data():
    """What the game needs to know of the clubs and the people that is decided here."""
    def wear(k):
        return dict(pattern=figure.PATTERNS.index(k['pattern']), tones=[k['mats'][m] for m in ('jA', 'jB', 'jC', 'sh')])
    solid = {'white': '#ffffff', 'black': '#2a2a3a'}
    out = dict(
        patterns=list(figure.PATTERNS),
        # For each band of light: the tone in a colour of the first kind, and of the second (code_kit.GAMMA).
        bands=[[code_kit.tone(b, 1.0), code_kit.tone(b, 0.85)] for b in range(len(code_kit.CUTS) + 1)],
        wash=dict(blue=list(crowd.WASH), how=[h for _, h in crowd.WASHES]),
        clubs={k: dict(code=c['code'], stand=[solid.get(c[q], c[q]) for q in 'ab'], kits=[wear(clubs.kit(k)), wear(clubs.kit(k, True))]) for k, c in clubs.CLUBS.items()},
        people={k: dict(name=v[0], stats=dict(zip(('pace', 'shot', 'touch', 'steal', 'guard'), v[2]))) for k, v in {'adorninho': people.HERO, **people.PEOPLE}.items()})
    with open(os.path.join(cast.HERE, '..', '..', 'src', 'game', 'wardrobe.json'), 'w') as f:
        json.dump(out, f, indent=1)
    big, mid, small = (Image.new('RGBA', (n * 16, n)) for n in (44, 30, 15))
    for i, k in enumerate(clubs.ORDER):
        for im, n in ((big, 44), (mid, 30), (small, 15)):
            im.paste(crests.crest(k, n), (n * i, 0))
    for im in (big, mid, small):
        save(im, 'sprites', 'crests-%d.png' % im.height)


def export_arena():
    save(A.sand(WIDE).convert('RGB'), 'scenery', 'sand.png')
    lines = Image.new('RGBA', (WIDE, A.V))
    for x in range(-OFF, A.LENGTH + OFF, A.V):
        part = Image.new('RGBA', (A.V, A.V))
        A.tapes(ImageDraw.Draw(part), x)
        S.end_boards(part, x)
        lines.paste(part, (x + OFF, 0))
    save(lines, 'scenery', 'lines.png')
    for mood in ('noon', 'sunset', 'night'):
        sky = Image.new('RGBA', (540, A.STAND_TOP + 2))
        for x in range(0, 540, 180):
            part = Image.new('RGBA', (A.V, A.V))
            A.sky(part, x / 0.5, 0.35, mood)
            sky.paste(part.crop((0, 0, 180, sky.height)), (x, 0))
        save(sky.convert('RGB'), 'scenery', 'sky-%s.png' % mood)
    # The goals: 80 pixels by 104 with the foot of the goal line's middle at GOAL_X, row by row for how the net bulges.
    pushes = [(0, 0.5)] + [(d, u) for u in (0.2, 0.5, 0.8) for d in (4, 9, 14)]
    for side in ('left', 'right'):
        gx = 0 if side == 'left' else A.LENGTH
        x0 = 100 - (54 if side == 'left' else 26)
        top = int(A.MOUTH[0] - A.TALL - 6)
        box = (x0, top, x0 + 80, top + 104)
        back = Image.new('RGBA', (80 * len(pushes), 104))
        for i, (d, u) in enumerate(pushes):
            lay = Image.new('RGBA', (A.V, A.V))
            A.goal(lay, side, gx - 100, 'back', d, (u, 0.42))
            back.paste(lay.crop(box), (80 * i, 0))
        save(back, 'scenery', 'goal-%s-back.png' % side)
        for part in ('top', 'front'):
            lay = Image.new('RGBA', (A.V, A.V))
            A.goal(lay, side, gx - 100, part)
            save(lay.crop(box), 'scenery', 'goal-%s-%s.png' % (side, part))
        print(side, 'goal: put the picture at', x0 - 100, top)


def export_ads():
    """All seven boards, one under the other; the lights are the only one that moves."""
    rows = [(k, f) for k in ads.DESIGNS for f in range(ads.FRAMES.get(k, 1))]
    first = ads.DESIGNS['painted'][1](0)
    im = Image.new('RGBA', (first.width, first.height * len(rows)))
    for i, (k, f) in enumerate(rows):
        im.paste(ads.DESIGNS[k][1](f), (0, i * first.height))
    save(im, 'scenery', 'boards.png')
    print('boards:', [k for k, _ in rows], first.size)


def export_crowd():
    for k, share in enumerate(SEATS):
        for name, mood in (('crowd', ''), ('crowd-goal', 'goal')):
            strips = [crowd.strip(WIDE, A.BOARD_TOP - A.STAND_TOP + 1, share, f, 'coded', mood) for f in range(12)]
            im = Image.new('RGBA', (WIDE, strips[0].height * 12))
            for f, s in enumerate(strips):
                im.paste(s, (0, f * s.height))
            save(im, 'scenery', '%s-%d.png' % (name, k))
            print('a strip is', strips[0].size, 'and starts', A.STAND_TOP - crowd.HEAD)


def export_bits():
    im = Image.new('RGBA', (12 * 8, 12))
    for i in range(8):
        im.paste(A.ball(i), (12 * i, 0))
    save(im, 'sprites', 'ball.png')
    fl = Image.new('RGBA', (16 * 6, 24))
    for c, col in enumerate(('#e8303c', '#ffd040')):
        for i, w in enumerate((-1, 0, 1)):
            one = Image.new('RGBA', (16, 24))
            A.flag(one, 2, 22, col, {-1: -0.31, 0: 0.0, 1: 0.31}[w])
            fl.paste(one, (16 * (c * 3 + i), 0))
    save(fl, 'sprites', 'flags.png')
    for w in (26, 11):
        sh = Image.new('RGBA', (w + 2, max(5, int(w * 0.32) + 3)))
        A.shadow(sh, sh.width / 2, sh.height / 2, w, 255)
        save(sh, 'sprites', 'shadow-%d.png' % w)
    for lang in ('en', 'pt', 'fr'):
        save(screens.script_logo(*screens.NAMES[lang]), 'scenery', 'title-%s.png' % lang)


def jelly(f):
    """A jellyfish washed up on the sand: a violet dome that quivers, and its threads."""
    P = Painter(20, 18)
    q = (0, 0.7, 0, -0.5)[f]
    for i, x in enumerate((4.5, 7.5, 10, 12.5, 15.5)):
        sway = 1.2 * math.sin(f * math.pi / 2 + i * 1.3)
        P.line([(x, 10), (x + sway, 13), (x - sway * 0.6, 16.4)], C('#e070d8'), 1.3)
    P.gell((2 - q, 2 + q, 18 + q, 14), [(0, C('#fff0ff')), (0.45, C('#d890ff')), (1, C('#7038c0'))])
    P.ell((5, 4.5 + q, 8.5, 7 + q), C('#ffffff'))
    return pop(pixels(P, colors=10), ink=(40, 22, 44))


def glow_ball(k, stops, spots):
    """The ball with a power in it: the same roll, another skin."""
    P = Painter(14, 14)
    P.gell((1.2, 1.2, 12.8, 12.8), [(a, C(c)) for a, c in stops])
    for i in range(3):
        a = k % 8 * math.pi / 4 + i * 2 * math.pi / 3
        x, y = 7 + 3.5 * math.cos(a), 7 + 3.5 * math.sin(a)
        P.ell((x - 1.6, y - 1.6, x + 1.6, y + 1.6), C(spots[i % len(spots)]))
    return pop(pixels(P, colors=10), ink=(60, 16, 20) if spots[0] == '#8a1c10' else (24, 40, 92))


def export_things():
    """What turns up on the sand, mostly from the other games: a row for each of src/game/powers.ts, four frames
    a row, standing on the cell's bottom edge. Then the same as icons, and the two special balls."""
    coco = os.path.join(cast.HERE, '..', '..', '..', 'jogo-do-coco-adorninho', 'public', 'assets', 'sprites', 'things')
    fuga = os.path.join(os.environ.get('FUGA', os.path.join(cast.HERE, '..', '..', '..', 'fuga-de-adorninho')), 'public', 'assets', 'sprites')
    sheet, where = Image.open(coco + '.png').convert('RGBA'), json.load(open(coco + '.json'))['frames']

    def nut(name):
        r = where[name]['frame']
        return sheet.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))

    pao, hib = (Image.open(os.path.join(fuga, n + '.png')).convert('RGBA') for n in ('pao', 'hibiscus'))
    rows = [[pao] * 4, [nut('coco-gold-0')] * 4, [nut('coco-ice-0')] * 4, [hib] * 4,
            [nut('crab-0'), nut('crab-0'), nut('crab-1'), nut('crab-1')], [jelly(f) for f in range(4)]]
    im = Image.new('RGBA', (26 * 4, 26 * 6))
    icons = Image.new('RGBA', (14 * 6, 14))
    for r, row in enumerate(rows):
        for f, one in enumerate(row):
            one = one.crop(one.getbbox())
            im.paste(one, (26 * f + (26 - one.width) // 2, 26 * r + 26 - one.height))
        one = row[0].crop(row[0].getbbox())
        if max(one.size) > 14:
            k = 14 / max(one.size)
            one = one.resize((round(one.width * k), round(one.height * k)), Image.BOX)
            one.putalpha(one.getchannel('A').point(lambda a: 255 if a > 110 else 0))
        icons.paste(one, (14 * r + (14 - one.width) // 2, (14 - one.height) // 2))
    save(im, 'sprites', 'things.png')
    save(icons, 'sprites', 'thing-icons.png')
    skins = {'meteor': ([(0, '#fff6b0'), (0.4, '#ffb020'), (1, '#d8301c')], ('#8a1c10', '#b83010')),
             'frost': ([(0, '#ffffff'), (0.5, '#a8f0ff'), (1, '#3c8ce0')], ('#ffffff', '#58b8f0'))}
    for name, (stops, spots) in skins.items():
        b = Image.new('RGBA', (14 * 8, 14))
        for k in range(8):
            b.paste(glow_ball(k, stops, spots), (14 * k, 0))
        save(b, 'sprites', 'ball-%s.png' % name)


if __name__ == '__main__':
    for n in sys.argv[1:] or ('data', 'arena', 'ads', 'crowd', 'bits', 'things', 'people'):
        globals()['export_' + n]()
