"""The stand and the people in it, drawn a pixel at a time and then washed in blue so that they stay behind the game.

A fan is a bust: the row in front hides the rest. Three rows, SEAT pixels to a chair, ROW pixels to a step.
"""
import random

from PIL import Image, ImageDraw

SEAT, ROW, TOP = 14, 16, 1
AISLE = 224                     # an aisle every so many pixels, two chairs wide
WASH, HOW = (92, 150, 214), 0.40
SKIN = (('#ffd9bd', '#e8a888'), ('#f4c496', '#d2946a'), ('#dca070', '#b4764c'), ('#b87848', '#8e5432'), ('#8e5636', '#673a26'), ('#673c2a', '#48281e'))
HAIR = (('#2a2030', '#4c405c'), ('#4a2c1c', '#74482c'), ('#7c4a22', '#a86c34'), ('#d8a848', '#f4d47c'), ('#a83c1c', '#d8683c'), ('#c8c8d4', '#f0f0f8'), ('#2a2030', '#4c405c'), ('#4a2c1c', '#74482c'))
SHIRTS = ('#f2f2f6', '#ffd24a', '#3c98ec', '#48b868', '#ff8a4a', '#38c4c4', '#f084b4', '#9474e0', '#e8505c')


def rgb(h, k=1.0):
    h = h.lstrip('#')
    return tuple(min(255, int(int(h[i:i + 2], 16) * k)) for i in (0, 2, 4)) + (255,)


# A stand in no colours yet, as the people are (code_kit.py): the shirts of the two clubs, ours and theirs. The game
# dyes them, and washes them as `strip` washes the rest.
MARKS = [('#01fe03', '#03fe05'), ('#05fe07', '#07fe09')]


def fan(d, x, y, seed, t, mood, colours):
    """One person: x is the middle of the chair, y the row his shoulders end on. t counts fifths of a second."""
    r = random.Random(seed * 7919 + 13)
    sk, sk2 = [rgb(c) for c in SKIN[r.randrange(6)]]
    hr, hl = [rgb(c) for c in HAIR[r.randrange(8)]]
    club = bool(colours) and r.random() < 0.6
    if club and colours == 'coded':
        colours = MARKS[0 if random.Random(seed * 31 + 5).random() < 0.55 else 1]
    a = colours[0] if club else r.choice(SHIRTS)
    b = colours[1] if club and len(colours) > 1 else a
    style = r.choice(('short', 'short', 'long', 'curly', 'afro', 'bun', 'cap', 'cap', 'hat', 'bald', 'pony', 'band'))
    job = r.choices(('sit', 'clap', 'arms', 'flag', 'scarf', 'drink', 'phone'), (30, 14, 18, 7 if club else 1, 6 if club else 0, 9, 7))[0]
    beat, slow = (t + seed) % 4, ((t + seed * 5) // 3) % 4
    up = job in ('arms', 'flag', 'scarf') and (mood == 'goal' or slow in (0, 1) or job != 'arms')
    if mood == 'goal' and job in ('sit', 'clap', 'drink', 'phone'):
        up, job = True, 'arms'
    y -= (1 if beat in (0, 1) and (up or job == 'clap') else 0) + (2 if mood == 'goal' and beat < 2 else 0)
    x += (0, 0, 1, 0)[slow] if job == 'sit' else 0
    R = lambda x0, y0, x1, y1, c: d.rectangle([x + x0, y + y0, x + x1, y + y1], fill=c)   # noqa: E731
    A, B, Ad = rgb(a), rgb(b), rgb(a, 0.74)
    # hair that falls behind the shoulders
    if style == 'long':
        R(-5, -12, 5, -3, hr)
    if style == 'pony':
        R(4, -12, 6, -6, hr)
    # body: shoulders, then the shirt, lit from the left
    R(-4, -6, 4, -6, A), R(-5, -5, 5, 1, A), R(3, -5, 5, 1, Ad)
    if club and b != a:
        for k in (-4, -1, 2):
            R(-5, k, 5, k, B)
    elif r.random() < 0.35:
        R(-2, -4, 1, -2, rgb(a, 1.25) if a != '#f2f2f6' else rgb('#e8505c'))
    R(-1, -7, 1, -6, sk2)
    # arms
    if up:
        w = 1 if beat in (0, 2) else 0
        R(-7, -12 + w, -6, -5, sk), R(6, -12 + w, 7, -5, sk2)
        R(-7, -6, -5, -4, A), R(5, -6, 7, -4, Ad)
    elif job == 'clap':
        k = 1 if beat in (0, 2) else 3
        R(-5, -3, -k, -2, sk), R(k, -3, 5, -2, sk2)
    else:
        R(-6, -4, -5, 1, sk), R(5, -4, 6, 1, sk2)
    # head
    R(-3, -15, 3, -7, sk), R(-4, -14, 4, -8, sk), R(3, -13, 4, -8, sk2), R(-2, -7, 2, -7, sk2)
    look = r.choice((-1, 0, 0, 1))
    ink = (44, 30, 56, 255)
    if style == 'cap' and r.random() < 0.5 or r.random() < 0.12:
        R(-3 + look, -12, 3 + look, -11, ink), R(-2 + look, -12, -2 + look, -12, (150, 180, 230, 255))
    else:
        R(-2 + look, -12, -2 + look, -11, ink), R(2 + look, -12, 2 + look, -11, ink)
    if up or mood == 'goal' or job == 'clap':
        R(-1 + look, -9, 1 + look, -8, (120, 30, 44, 255)), R(-1 + look, -9, 1 + look, -9, (255, 255, 255, 255))
    else:
        R(-1 + look, -9, 1 + look, -9, (150, 70, 66, 255))
    # what is on top of it
    if style in ('short', 'long', 'pony', 'bun', 'band'):
        R(-3, -17, 3, -16, hr), R(-4, -16, 4, -14, hr), R(-4, -13, -4, -11, hr), R(4, -13, 4, -11, hr), R(-2, -16, 0, -16, hl)
        if style == 'long':
            R(-5, -14, -4, -6, hr), R(4, -14, 5, -6, hr)
        if style == 'bun':
            R(-2, -19, 1, -17, hr), R(-1, -19, 0, -19, hl)
        if style == 'band':
            R(-4, -14, 4, -14, A if club else rgb('#ffd24a'))
    elif style == 'curly':
        R(-4, -17, 3, -14, hr), R(-5, -16, 5, -14, hr), R(-5, -13, -4, -11, hr), R(4, -13, 5, -11, hr)
        for k in (-3, 0, 3):
            R(k, -17, k, -17, hl)
    elif style == 'afro':
        R(-4, -20, 4, -14, hr), R(-6, -18, 6, -12, hr), R(-3, -13, 3, -13, sk), R(-3, -19, -1, -18, hl), R(-4, -12, 4, -12, sk) if False else None
        R(-3, -12, 3, -12, sk), R(-2 + look, -12, -2 + look, -11, ink), R(2 + look, -12, 2 + look, -11, ink)
    elif style == 'cap':
        c, c2 = (A, Ad) if club else (rgb(r.choice(SHIRTS)), hr)
        R(-3, -17, 3, -17, c), R(-4, -16, 4, -14, c), R(-5 + look, -14, 5 + look, -14, c2)
    elif style == 'hat':
        R(-3, -18, 3, -15, rgb('#f4dc94')), R(-6, -15, 6, -14, rgb('#e0bc68')), R(-3, -16, 3, -16, rgb('#b04848'))
    elif style == 'bald':
        R(-2, -16, 2, -16, sk), R(-2, -15, -1, -15, rgb('#fff0e0'))
    # what they brought
    if job == 'flag':
        sway = (0, 1, 2, 1)[beat]
        d.line([(x - 7, y - 11), (x - 9 + sway, y - 22)], fill=rgb('#f0e8d8'))
        fx, fy = x - 9 + sway, y - 23
        for k in range(9):
            o = (0, 0, 1, 1)[(k + t) % 4]
            d.line([(fx + k, fy + o), (fx + k, fy + 2 + o)], fill=A), d.line([(fx + k, fy + 3 + o), (fx + k, fy + 5 + o)], fill=B)
    elif job == 'scarf' and up:
        s = beat % 2
        for k in range(-8, 9):
            d.line([(x + k, y - 21 + s), (x + k, y - 19 + s)], fill=A if (k // 3) % 2 else B)
    elif job == 'drink' and not up:
        R(4, -4, 6, -1, rgb('#4cae58')), R(5, -7, 5, -5, rgb('#f4f4f4'))
    elif job == 'phone' and not up:
        R(-2, -4, 1, -1, rgb('#30304c')), R(-1, -3, 0, -2, rgb('#a8e0ff'))


def steps(w, h):
    """The empty stand: three rows of blue chairs on pale concrete, and an aisle with its rail."""
    im = Image.new('RGBA', (w, h), rgb('#5a78b4'))
    d = ImageDraw.Draw(im)
    for k in range(3):
        y = TOP + k * ROW
        d.rectangle([0, y, w, y + ROW], fill=rgb(('#6c8cc4', '#6484bc', '#5c7ab4')[k]))
        d.rectangle([0, y + ROW - 3, w, y + ROW - 3], fill=rgb('#b8d0ec')), d.rectangle([0, y + ROW - 2, w, y + ROW - 1], fill=rgb('#48649c'))
        for i in range(w // SEAT + 1):
            x = i * SEAT
            if aisle(x):
                continue
            c = ('#3c74c8', '#e8eef8')[(i // 4 + k) % 5 == 0]
            d.rectangle([x + 2, y + 4, x + SEAT - 3, y + 11], fill=rgb(c)), d.rectangle([x + 3, y + 3, x + SEAT - 4, y + 3], fill=rgb(c, 1.18))
            d.rectangle([x + 2, y + 10, x + SEAT - 3, y + 12], fill=rgb(c, 0.72)), d.rectangle([x + 5, y + 6, x + SEAT - 6, y + 6], fill=rgb(c, 0.8))
    for x in range(0, w, SEAT):
        if aisle(x) and not aisle(x - SEAT):
            for q in range(0, h, 4):
                d.rectangle([x + 1, q, x + 2 * SEAT - 2, q + 2], fill=rgb('#c4d8f0')), d.rectangle([x + 1, q + 3, x + 2 * SEAT - 2, q + 3], fill=rgb('#7c98c8'))
            for q in (x, x + 2 * SEAT - 1):
                d.line([(q, 0), (q, h)], fill=rgb('#f0f4fc'))
    return im


def aisle(x):
    return x % AISLE in (AISLE - 2 * SEAT, AISLE - SEAT)


HEAD = 9                        # the back row's heads stand out this much over the top of the stand


# From which row down, and how much of the blue: each row of seats has its own.
WASHES = ((0, HOW + 0.10), (HEAD + TOP + ROW - 4, HOW + 0.03), (HEAD + TOP + 2 * ROW - 4, HOW - 0.04))


def strip(width, height, crowd, t, colours=(), mood=''):
    """The stand with as many people as have come: crowd goes from 0 to 1. Its first HEAD rows are sky."""
    im = Image.new('RGBA', (width, height + HEAD), (0, 0, 0, 0))
    im.paste(steps(width, height), (0, HEAD))
    d = ImageDraw.Draw(im)
    d.rectangle([0, HEAD - 1, width, HEAD - 1], fill=rgb('#dce8f8'))
    for k in range(3):
        for i in range(width // SEAT + 1):
            x, seed = i * SEAT, k * 997 + i * 31
            r = random.Random(seed)
            if r.random() > crowd or aisle(x) and (crowd < 0.95 or r.random() < 0.5):
                continue
            fan(d, x + SEAT // 2, HEAD + TOP + k * ROW + ROW - 3, seed, t, mood, colours)
    marks = {}
    if colours == 'coded':
        import numpy as np
        px = np.array(im)
        for side, pair in enumerate(MARKS):
            for k, c in enumerate((rgb(pair[0]), rgb(pair[0], 0.74), rgb(pair[1]))):
                marks[side * 3 + k] = (px == np.array(c)).all(-1)
    # washed: everything toward the blue of the sky, the back row most of all
    out = im.copy()
    for a, how in WASHES:
        part = im.crop((0, a, width, im.height))
        flat = Image.blend(part.convert('RGB'), Image.new('RGB', part.size, WASH), how).convert('RGBA')
        flat.putalpha(part.getchannel('A'))
        out.paste(flat, (0, a))
    if marks:
        px = np.array(out)
        for m, on in marks.items():
            for zone, y in enumerate(WASHES):
                here = on.copy()
                here[:y[0]] = False
                px[here] = (m * 3 + zone, 60, 255, 255)
        out = Image.fromarray(px, 'RGBA')
    return out
