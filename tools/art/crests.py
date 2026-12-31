"""
The sixteen crests: one shield, one emblem, and nothing but the colours of the club's kit.

Everything is flat and drawn large with no blending. Each pixel of a crest then takes the colour
most of it is covered by, so a crest never has a colour that is not the club's (`tests/art.test.ts`
counts them). Coordinates are on a field of 88 by 88.
"""
import math
import os
import sys
from collections import Counter

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clubs import CLUBS   # noqa: E402

N = 44
UP = 8                    # how much larger than the big crest it is drawn
K = N * UP / 88
FLAT = {'white': '#ffffff', 'black': '#16161f'}


def colours(club):
    """What a club may be drawn in: the colours of its shirt, no others."""
    out = []
    for k in 'abc':
        c = CLUBS[club][k]
        c = FLAT.get(c, c)
        if c not in out:
            out.append(c)
    return out


def smooth(pts, n=10):
    """A closed curve through the points. One given twice in a row is a corner."""
    out, m = [], len(pts)
    for i in range(m):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        if p1 == p2:
            continue
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out


def mirror(pts):
    """The right half of a face, from the top down, and the left half that matches it."""
    return list(pts) + [(88 - x, y) for x, y in reversed(pts)]


class Pen:
    def __init__(self, small=False):
        self.small = small
        self.im = Image.new('RGBA', (N * UP, N * UP), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def hold(self):
        """What is drawn so far is the field. Whatever comes next stays inside it, clear of the edge."""
        self.field = self.im.copy()

    def done(self):
        inside = Image.new('L', self.im.size, 0)
        ImageDraw.Draw(inside).polygon([(x * K, y * K) for x, y in outline(5.9 if self.small else 10)], fill=255)
        return Image.composite(self.im, self.field, inside)

    def poly(self, pts, c):
        self.d.polygon([(x * K, y * K) for x, y in pts], fill=c)

    def curve(self, pts, c):
        self.poly(smooth(pts), c)

    def both(self, pts, c, soft=False):
        """The same shape on either side of the middle."""
        for p in (pts, [(88 - x, y) for x, y in pts]):
            (self.curve if soft else self.poly)(p, c)

    def ell(self, x, y, rx, ry, c):
        self.d.ellipse([(x - rx) * K, (y - ry) * K, (x + rx) * K, (y + ry) * K], fill=c)

    def eyes(self, dx, y, rx, ry, c):
        self.ell(44 - dx, y, rx, ry, c), self.ell(44 + dx, y, rx, ry, c)

    def line(self, pts, c, w):
        """A stroke with round ends."""
        self.d.line([(x * K, y * K) for x, y in pts], fill=c, width=int(round(w * K)), joint='curve')
        for x, y in (pts[0], pts[-1]):
            self.ell(x, y, w / 2, w / 2, c)


def outline(inset=0.0):
    """The shield, flat on top and round below, this much in from its edge."""
    w, top, low, end = 40 - inset, 4 + inset, 40, 86 - inset * 1.15
    return mirror([(44, top), (44 + w, top)] + [(44 + w * math.cos(t / 16 * math.pi / 2) ** 0.8, low + (end - low) * math.sin(t / 16 * math.pi / 2)) for t in range(16)] + [(44, end)])


def shield(k, edge, key, field):
    """The same outline for all: an edge, a thin line inside it, and the field. Small, the line is the edge."""
    if k.small:
        k.poly(outline(), key), k.poly(outline(5.9), field)
    for inset, c in () if k.small else ((0, edge), (4, key), (8, field)):
        k.poly(outline(inset), c)
    k.hold()


def foxes(k, blue, white):
    shield(k, blue, white, blue)
    k.poly(mirror([(44, 30), (53, 28), (69, 13), (73, 38), (69, 50), (57, 61), (49, 74), (44, 77)]), white)
    k.both([(66, 21), (68, 35), (58, 31)], blue)
    k.both([(49, 47), (64, 39), (62, 47), (55, 50)], blue)
    k.both([(71, 47), (70, 51), (57, 57), (50, 69), (47, 68), (54, 54)], blue)
    k.poly([(38, 71), (50, 71), (44, 78)], blue)


def roosters(k, black, white):
    shield(k, black, white, black)
    at = lambda pts: [(x - 5, y) for x, y in pts]   # noqa: E731
    k.curve(at([(22, 73), (22, 73), (26, 56), (29, 40), (41, 32), (54, 36), (58, 47), (57, 58), (64, 73), (64, 73), (54, 77), (44, 79), (33, 77)]), white)
    k.curve(at([(28, 34), (20, 28), (21, 19), (30, 22), (33, 13), (41, 14), (43, 20), (50, 14), (57, 18), (56, 25), (62, 26), (61, 33), (52, 31), (41, 27)]), white)
    k.poly(at([(60, 38), (77, 47), (61, 46.4)]), white), k.poly(at([(61, 49), (72, 49.6), (61, 54)]), white)
    k.curve(at([(60, 57), (66, 58), (68, 65), (64, 70), (60, 65)]), white)
    k.ell(43, 43, 3.6, 3.6, black)
    for x, y in ((33, 60), (42, 64), (51, 61)):
        k.poly(at([(x - 4, y - 4), (x, y + 7), (x + 4, y - 4), (x, y)]), black)


def porks(k, green, white):
    shield(k, green, white, green)
    k.both([(50, 25), (70, 14), (73, 37), (64, 42)], white)
    k.both([(60, 25), (67.5, 20), (69, 33), (64, 35)], green)
    k.curve(mirror([(44, 22), (58, 25), (68, 38), (69, 54), (58, 68), (44, 72)]), white)
    k.ell(44, 54, 17, 12.5, green), k.ell(44, 54, 14, 9.5, white)
    k.eyes(6, 54, 3, 4.6, green)
    k.both([(50, 38), (63, 33), (62, 40), (54, 42)], green)


def vultures(k, red, black):
    shield(k, red, black, red)
    k.curve([(17, 58), (24, 52), (33, 52), (31, 38), (35, 24), (47, 17), (58, 22), (61, 30), (72, 33), (77, 43), (73, 55), (73, 55), (69, 46), (60, 44), (52, 47), (50, 54), (62, 56), (68, 62), (58, 72), (44, 80), (28, 72)], black)
    k.ell(50, 30, 4.6, 4.6, red), k.ell(51, 30, 2, 2, black)
    k.ell(65, 37, 2.2, 1.6, red)
    for x in (27, 38, 49, 60):
        k.d.arc([(x - 5.5) * K, 55 * K, (x + 5.5) * K, 66 * K], 0, 180, fill=red, width=int(2.4 * K))


def hawks(k, white, black):
    shield(k, black, white, black)
    k.curve([(66, 27), (54, 18), (36, 17), (18, 24), (18, 24), (25, 29), (25, 29), (14, 37), (14, 37), (24, 41), (24, 41), (17, 51), (17, 51), (28, 53), (28, 53), (25, 64), (25, 64), (36, 63), (40, 76), (40, 76), (50, 66), (57, 54), (62, 47)], white)
    k.curve([(65, 29), (75, 33), (79, 43), (76, 56), (76, 56), (71, 49), (62, 47), (62, 47), (60, 38)], white)
    k.line([(63.5, 29), (59, 38), (61, 47.5)], black, 2.2)
    k.poly([(38, 28), (58, 33), (56, 39), (49, 39), (45, 34)], black), k.ell(52, 35.6, 1.7, 1.7, white)
    k.curve([(34, 41), (46, 47), (46, 47), (42, 58), (42, 58), (39, 49), (39, 49)], black)


def saints(k, white, red, black):
    shield(k, black, white, red)
    k.ell(44, 21, 22, 7.5, white), k.ell(44, 21, 16, 3.8, red)
    k.curve(mirror([(44, 28), (57, 31), (62, 45), (60, 62), (44, 80)]), black)
    k.curve(mirror([(44, 35), (53, 38), (56, 47), (53, 57), (44, 59)]), white)
    k.eyes(5.6, 46, 2.4, 2.9, black)
    k.curve(mirror([(44, 53), (50, 51), (57, 54), (55, 60), (44, 61)]), black)
    k.poly([(39, 60), (49, 60), (44, 65)], white)


def whales(k, white, sky, blue):
    shield(k, blue, white, sky)
    k.line([(40, 32), (39, 22), (31, 17), (26, 21)], white, 4), k.line([(40, 32), (42, 21), (50, 16), (55, 20)], white, 4)
    k.curve([(14, 50), (18, 38), (32, 31), (48, 34), (60, 44), (66, 42), (66, 33), (58, 25), (58, 25), (70, 26), (70, 26), (80, 22), (80, 22), (77, 35), (75, 50), (62, 64), (42, 70), (24, 66)], blue)
    k.curve([(15, 53), (28, 54), (44, 60), (52, 66), (42, 69), (25, 65)], white)
    for x in (24, 32, 40):
        k.line([(x, 57), (x + 2, 65)], blue, 1.8)
    k.ell(31, 45, 3, 3, white)


def tophats(k, wine, green, white):
    shield(k, green, white, wine)
    k.poly([(27, 14), (61, 14), (58, 40), (30, 40)], white), k.poly([(29.6, 16.4), (58.4, 16.4), (56, 40), (32, 40)], green)
    k.poly([(30.6, 29), (57.4, 29), (56.6, 36), (31.4, 36)], white)
    k.curve([(15, 37), (24, 40), (44, 41.5), (64, 40), (73, 37), (70, 45), (44, 48), (18, 45)], white)
    k.ell(55, 55, 7.6, 7.6, white), k.ell(55, 55, 4.8, 4.8, wine), k.line([(62, 58), (66, 67)], white, 2)
    k.ell(33, 55, 3.4, 3.4, white)
    k.curve(mirror([(44, 66), (52, 63), (59, 69), (68, 64), (68, 64), (62, 75), (50, 75), (44, 71)]), white)


def musketeers(k, sky, black, white):
    shield(k, black, white, sky)
    k.curve(mirror([(44, 34), (60, 36), (62, 50), (56, 64), (44, 70)]), white)
    k.curve([(12, 34), (28, 28), (31, 16), (46, 13), (58, 17), (60, 27), (76, 32), (68, 41), (44, 44), (20, 42)], black)
    k.poly([(30.5, 27), (59.5, 25), (60.5, 30), (30, 32)], sky)
    k.curve([(52, 28), (58, 14), (70, 13), (75, 22), (75, 22), (69, 21), (69, 28), (62, 25), (57, 33)], white)
    k.eyes(8, 49, 2.6, 3, black)
    k.curve(mirror([(44, 57), (51, 54), (58, 58), (68, 52), (68, 52), (62, 64), (50, 63), (44, 60)]), black)
    k.poly([(39, 66), (49, 66), (44, 79)], black)


def whirlwinds(k, red, white):
    shield(k, red, white, red)
    k.ell(44, 21, 29, 6.6, white), k.ell(44, 20.6, 21, 2.6, red)
    for x, y, w, h in ((45, 32, 25, 4), (42, 42.4, 19, 3.8), (46, 52, 13.6, 3.4), (42, 61, 9, 3), (45, 69, 5.4, 2.6), (43, 76, 2.6, 2)):
        k.curve([(x - w, y - h), (x - w, y - h), (x, y), (x + w, y - h * 1.5), (x + w, y - h * 1.5), (x + w * 0.9, y + h * 0.4), (x, y + h * 1.2), (x - w * 0.9, y + h * 0.6)], white)


def admirals(k, black, white):
    shield(k, black, white, black)
    k.curve(mirror([(44, 36), (59, 38), (63, 52), (57, 70), (44, 78)]), white)
    k.poly(smooth(mirror([(44, 12), (59, 17), (72, 32), (77, 43), (77, 43), (62, 39), (44, 38)])), black)
    k.poly(smooth(mirror([(44, 14), (58, 19), (69, 31), (74, 40), (74, 40), (60, 36), (44, 35)])), white)
    k.line([(44, 20), (44, 32)], black, 2.6), k.line([(40, 23), (48, 23)], black, 2.2), k.line([(37, 27.5), (39, 31.5), (44, 33), (49, 31.5), (51, 27.5)], black, 2.2)
    k.ell(36, 47, 2.8, 3.2, black)
    k.line([(28, 41), (62, 49)], black, 2), k.ell(53, 48, 5.6, 5, black)
    k.curve(mirror([(44, 57), (51, 55), (60, 60), (52, 63), (44, 61)]), black)
    k.poly([(40, 65), (48, 65), (44, 68)], black)


def hounds(k, black, white):
    shield(k, black, white, black)
    inner = outline(5.9 if k.small else 8)
    k.poly([p for p in inner if p[0] <= 44.01], white), k.hold()
    head = [(44, 24), (54, 22), (60, 25), (59, 47), (54, 58), (54, 70), (44, 76)]
    ear = [(58, 22), (69, 24), (76, 42), (70, 57), (63, 50), (62, 34)]
    for f, c, o in ((lambda x: x, white, black), (lambda x: 88 - x, black, white)):
        m = lambda pts: [(f(x), y) for x, y in pts]   # noqa: E731, B023
        k.poly(m(head), c), k.curve(m(ear), c)
        k.poly(m([(49, 40), (57, 36), (56, 43), (51, 45)]), o)
        k.poly(m([(44, 56), (51, 56), (49, 61), (44, 63)]), o)
        k.line(m([(45.2, 64), (45.2, 67), (51, 68)]), o, 2)


def capes(k, blue, white, red):
    shield(k, blue, white, blue)
    k.curve([(14, 66), (24, 56), (44, 62), (64, 56), (74, 66), (60, 76), (44, 82), (28, 76)], red)
    k.curve(mirror([(44, 18), (58, 21), (64, 36), (61, 54), (52, 67), (44, 70)]), white)
    k.curve([(24, 36), (24, 20), (38, 11), (56, 13), (66, 24), (64, 38), (58, 27), (48, 30), (40, 24), (30, 27)], red)
    k.curve(mirror([(44, 40), (54, 36), (66, 37), (62, 49), (52, 50), (44, 46)]), blue)
    k.both([(49, 43), (60, 40), (57, 46), (51, 46.5)], white)
    k.curve([(36, 56), (44, 58), (54, 55), (49, 62), (41, 62)], blue)


def lions(k, black, red, gold):
    shield(k, black, gold, red)
    k.poly([(44 + (33 if i % 2 == 0 else 25) * math.sin(i * math.pi / 11), 43 - (33 if i % 2 == 0 else 25) * math.cos(i * math.pi / 11)) for i in range(22)], black)
    k.eyes(16, 27, 6.4, 6.4, gold)
    k.curve(mirror([(44, 22), (57, 26), (62, 39), (57, 51), (55, 62), (44, 68)]), gold)
    k.both([(48, 39), (59, 34), (58, 41), (52, 43)], black)
    k.poly([(37, 47), (51, 47), (47, 54), (41, 54)], black)
    k.line([(44, 53), (44, 58)], black, 2.2), k.line([(35, 60), (40, 62), (44, 58), (48, 62), (53, 60)], black, 2.2)


def opossums(k, red, white):
    shield(k, red, white, red)
    k.eyes(19, 25, 10, 10, white), k.eyes(19.6, 24.6, 5.4, 5.4, red)
    k.curve(mirror([(44, 25), (56, 28), (67, 39), (61, 51), (51, 65), (44, 77)]), white)
    k.both([(48.6, 46), (54, 35), (63, 37), (60, 46), (53, 51)], red, True), k.eyes(12, 42, 2.4, 2.4, white)
    k.poly([(42, 25), (46, 25), (44, 41)], red)
    k.ell(44, 71, 4.4, 3.8, red)
    k.both([(55, 60), (71, 55.6), (71, 58), (55, 63)], white), k.both([(53, 66), (66, 66.4), (64, 69), (52, 69)], white)


def dolphins(k, navy, pink):
    shield(k, navy, pink, navy)
    k.poly([(45 + (x - 46) * 0.84, 40 + (y - 40) * 0.84) for x, y in smooth([(14, 48), (14, 48), (24, 32), (38, 22), (43, 11), (43, 11), (51, 21), (63, 27), (69, 38), (80, 46), (80, 46), (78, 49.6), (78, 49.6), (64, 46.5), (55, 50), (55, 60), (55, 60), (46, 51), (32, 49), (25, 57), (25, 69), (25, 69), (19, 60), (19, 60), (12, 61), (12, 61)])], pink)
    k.ell(56, 36.4, 2.3, 2.3, navy)
    k.line([(62.5, 43), (74, 46.4)], navy, 1.6)
    for y, w in ((69, 15),):
        k.line([(44 - w + w * 2 * i / 12, y + 1.8 * math.sin(i * math.pi / 3)) for i in range(13)], pink, 3)


HEADS = {f.__name__: f for f in (foxes, roosters, porks, vultures, hawks, saints, whales, tophats, musketeers, whirlwinds, admirals, hounds, capes, lions, opossums, dolphins)}
_c = {}


def crest(club, size=N):
    """A crest at 44, or smaller for the draw and the score."""
    if (club, size) not in _c:
        k = Pen(size < 24)
        HEADS[club](k, *colours(club))
        big, out = k.done().load(), Image.new('RGBA', (size, size), (0, 0, 0, 0))
        w = N * UP
        for y in range(size):
            for x in range(size):
                seen = Counter(big[i, j] for j in range(y * w // size, (y + 1) * w // size, 2) for i in range(x * w // size, (x + 1) * w // size, 2))
                out.putpixel((x, y), seen.most_common(1)[0][0])
        _c[club, size] = out
    return _c[club, size].copy()


if __name__ == '__main__':
    s = Image.new('RGBA', (8 * 50, 2 * 50 + 30), (52, 40, 100, 255))
    for i, c in enumerate(HEADS):
        s.alpha_composite(crest(c), (i % 8 * 50 + 3, i // 8 * 50 + 3))
        s.alpha_composite(crest(c, 15), (i * 25 + 2, 105))
    s.resize((s.width * 4, s.height * 4), 0).save(sys.argv[1])
