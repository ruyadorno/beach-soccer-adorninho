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
# The two clubs and four people of the proof of concept, and the referee.
PLAYERS = (('adorninho', 'vultures'), ('tranca', 'vultures'), ('menina', 'porks'), ('jamanta', 'porks'), ('apito', ''))
SHARE = 0.55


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


def export_people():
    sheets = {}
    for who, club in PLAYERS:
        table = cast.SA.REF_ANIMS if who == 'apito' else cast.SA.ANIMS
        where, total = layout(table)
        jobs = [(who, club, a, i) for a, m in where.items() for i in range(m['n'])]
        cast.warm(jobs)
        im = Image.new('RGBA', (cast.W * COLS, cast.H * -(-total // COLS)))
        for k, j in enumerate(jobs):
            im.paste(cast.frame(*j), (k % COLS * cast.W, k // COLS * cast.H))
        save(im, 'sprites', who + '.png')
        sheets['referee' if who == 'apito' else 'player'] = where
    with open(os.path.join(OUT, 'sprites', 'people.json'), 'w') as f:
        json.dump(dict(w=cast.W, h=cast.H, feet=cast.FEET, cols=COLS, **sheets), f, indent=1)


def export_arena():
    save(A.sand(WIDE).convert('RGB'), 'scenery', 'sand.png')
    lines = Image.new('RGBA', (WIDE, A.V))
    for x in range(-OFF, A.LENGTH + OFF, A.V):
        part = Image.new('RGBA', (A.V, A.V))
        A.tapes(ImageDraw.Draw(part), x)
        S.end_boards(part, x)
        lines.paste(part, (x + OFF, 0))
    save(lines, 'scenery', 'lines.png')
    sky = Image.new('RGBA', (540, A.STAND_TOP + 2))
    for x in range(0, 540, 180):
        part = Image.new('RGBA', (A.V, A.V))
        A.sky(part, x / 0.5, 0.35, 'noon')
        sky.paste(part.crop((0, 0, 180, sky.height)), (x, 0))
    save(sky.convert('RGB'), 'scenery', 'sky.png')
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
        lay = Image.new('RGBA', (A.V, A.V))
        A.goal(lay, side, gx - 100, 'front')
        save(lay.crop(box), 'scenery', 'goal-%s-front.png' % side)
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
    colours = screens.PALETTE['vultures'] + screens.PALETTE['porks']
    for name, mood in (('crowd', ''), ('crowd-goal', 'goal')):
        strips = [A.stand_strip(WIDE, SHARE, f, colours, mood) for f in range(12)]
        im = Image.new('RGBA', (WIDE, strips[0].height * 12))
        for f, s in enumerate(strips):
            im.paste(s, (0, f * s.height))
        save(im, 'scenery', name + '.png')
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
    mark = Image.new('RGBA', (11, 8))
    d = ImageDraw.Draw(mark)
    d.polygon([(0, 0), (10, 0), (5, 6)], fill=INK), d.polygon([(2, 1), (8, 1), (5, 4)], fill=YEL)
    save(mark, 'sprites', 'marker.png')
    for w in (26, 11):
        sh = Image.new('RGBA', (w + 2, max(5, int(w * 0.32) + 3)))
        A.shadow(sh, sh.width / 2, sh.height / 2, w, 255)
        save(sh, 'sprites', 'shadow-%d.png' % w)
    for k in ('vultures', 'porks'):
        save(crests.crest(k, 15), 'sprites', 'crest-%s.png' % k)
        save(crests.crest(k, 44), 'sprites', 'crest-big-%s.png' % k)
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
    for n in sys.argv[1:] or ('arena', 'ads', 'crowd', 'bits', 'things', 'people'):
        globals()['export_' + n]()
