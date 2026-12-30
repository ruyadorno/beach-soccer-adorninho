"""The animated mock-ups: short scripted plays, with the ball moved by the numbers the plan proposes.

    python3 tools/art/clips.py OUT [name ...]

The players follow a script. The ball does not: once it is kicked it is SAND that decides.
"""
import math
import os
import random
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw

import cast
import pitch as A
import scene as S
from paint import text

# What the plan calls BALL in src/tuning.ts. Pixels and seconds; Adorninho is 48 pixels tall.
SAND = dict(gravity=430.0, bounce=0.40, keep=0.58, scatter=0.14, dead=42.0, roll=5.6, stop=7.0)
PACE = dict(jog=62.0, sprint=88.0, lane=52.0)
LEAD = 12.0            # how far ahead of him the ball is when his foot meets it
HOP, SCOOP = 72.0, 118.0   # how hard a touch lifts it: a little, and every third time a lot
DT = 1 / 60
FPS = 20


class Free:
    """The ball on its own."""
    def __init__(self, x, y, z=0.0, seed=1):
        self.x, self.y, self.z, self.vx, self.vy, self.vz = x, y, z, 0.0, 0.0, 0.0
        self.spin, self.r, self.floating, self.landed = 0.0, random.Random(seed), False, None

    def kick(self, vx, vy, vz):
        self.vx, self.vy, self.vz = vx, vy, vz

    def step(self, t, dt=DT):
        self.landed = None
        self.spin += self.vx * dt / 7.0
        if self.z > 0 or self.vz > 0:
            self.vz -= SAND['gravity'] * dt
            self.z += self.vz * dt
            if self.z <= 0:
                self.z = 0.0
                self.landed = -self.vz
                k = 1 + self.r.uniform(-1, 1) * SAND['scatter']
                if -self.vz > SAND['dead']:
                    self.vz = -self.vz * SAND['bounce'] * k
                    self.vy += self.r.uniform(-1, 1) * SAND['scatter'] * abs(self.vx)
                else:
                    self.vz = 0.0
                self.vx *= SAND['keep']
                self.vy *= SAND['keep']
        else:
            f = math.exp(-SAND['roll'] * dt)
            self.vx, self.vy = self.vx * f, self.vy * f
            if math.hypot(self.vx, self.vy) < SAND['stop']:
                self.vx = self.vy = 0.0
        self.x += self.vx * dt
        self.y += self.vy * dt
        if self.y < A.BACK + 8 and self.vy < 0:                      # off the boards under the stand
            self.y, self.vy = A.BACK + 8, -self.vy * 0.55
        edge = A.sea_edge(int(self.x), t)
        if self.z <= 0 and self.y > edge - 4:                        # in the water: stopped, and brought back by the wave
            self.floating = True
            self.vx *= math.exp(-5 * dt)
            self.vy = min(self.vy * math.exp(-7 * dt), 26.0)
            self.y = min(self.y, edge + 5)
        elif self.floating:
            self.floating = False
            self.vy = -16.0


def travel(vz, T):
    """How far the sand lets a ball go in T seconds, for each pixel a second it is kicked at."""
    x, z, v, t = 0.0, 0.01, 1.0, 0.0
    while t < T:
        if z > 0 or vz > 0:
            vz -= SAND['gravity'] * DT
            z += vz * DT
            if z <= 0:
                z, v = 0.0, v * SAND['keep']
                vz = -vz * SAND['bounce'] if -vz > SAND['dead'] else 0.0
        else:
            v *= math.exp(-SAND['roll'] * DT)
        x += v * DT
        t += DT
    return x


class Actor(S.Man):
    """Somebody on the sand. He turns on the spot toward where he is going, through every way in between."""
    def __init__(self, who, club, x, y, face=1):
        super().__init__(who, club, x, y, face=face)
        self.vx = self.vy = 0.0
        self.clock = 0.0
        self.act = None
        self.turn = 0.0 if face > 0 else 180.0       # 0 right, 90 toward us, 180 left, -90 away
        self.gaze = None                             # where to turn to, if not where he runs

    def do(self, anim, slow=1.0, hold=0.0):
        self.act = [anim, 0.0, slow, hold]

    def look_at(self, face):
        self.face, self.turn = face, 0.0 if face > 0 else 180.0

    @property
    def busy(self):
        return self.act is not None

    def view(self):
        """The nearest of the eight ways he is drawn, as a suffix; the left ones are the right ones mirrored."""
        k = int(round(self.turn / 45.0)) % 8
        self.face = -1 if k in (3, 4, 5) else 1 if k in (7, 0, 1) else self.face
        return ('', '@df', '@f', '@df', '', '@db', '@b', '@db')[k]

    def step(self, ball=False, dt=DT):
        self.clock += dt
        self.x += self.vx * dt
        self.y = min(max(self.y + self.vy * dt, A.BACK + 12), A.FRONT - 4)
        table = cast.SA.REF_ANIMS if self.who == 'apito' else cast.SA.ANIMS
        v = math.hypot(self.vx, self.vy)
        if v > 4 and not (self.act and self.act[0] in ('tackle', 'fall', 'save')) or self.gaze is not None:
            to = self.gaze if self.gaze is not None else math.degrees(math.atan2(self.vy * 1.25, self.vx))
            d = (to - self.turn + 180) % 360 - 180
            if abs(d) > 170:                         # right round: always by way of facing us
                d = abs(d) if -90 < (self.turn + 180) % 360 - 180 < 90 else -abs(d)
            self.turn += math.copysign(min(abs(d), 620 * dt), d)
        side = self.view()
        if self.act:
            anim, at, slow, hold = self.act
            n, _, ms = table[anim]
            ms = ms * slow
            self.act[1] = at = at + dt
            i = int(at * 1000 / ms)
            if i >= n and at * 1000 > n * ms + hold * 1000:
                self.act = None
            else:
                self.anim, self.i = anim + (side if anim in cast.SA.TURNED else ''), min(i, n - 1)
                return
        if v < 4:
            anim = 'idle'
        elif self.who == 'apito':
            anim = 'run'
        elif v > 76:
            anim = 'sprint'
        else:
            anim = 'carry' if ball else 'run'
        n, _, ms = table[anim]
        self.anim, self.i = anim + side, int(self.clock * 1000 / ms) % n


class World:
    def __init__(self, crowd=0.4, colours=(), mood='noon', t0=0.0):
        self.t, self.men, self.ball, self.cam = t0, [], None, 0.0
        self.t0 = t0
        self.owner, self.phase, self.touches, self.way, self.wait, self.dents = None, 0.0, 0, (0, 0), False, []
        self.puffs, self.pressed, self.words, self.big = [], set(), None, None
        self.trail, self.bulge, self.crowd, self.colours, self.mood, self.hud = [], None, crowd, colours, mood, {}
        self.hero = None
        self.look = None
        self.kicked = 0.0
        self.camv = 0

    def add(self, *a, **k):
        m = Actor(*a, **k)
        self.men.append(m)
        if m.who == 'adorninho':
            self.hero = m
        return m

    def take(self, who):
        self.owner, self.phase, self.touches, self.way, self.wait = who, 1.0, 0, (0, 0), False

    def release(self, vx, vy, vz, at=None):
        b, o = self.ball, self.owner
        self.owner = None
        if at:
            b.x, b.y, b.z = at
        b.kick(vx, vy, vz)
        self.trail, self.kicked = [], self.t
        self.puffs.append([b.x, b.y, 0.0])

    def touch(self):
        """A foot to the ball. It is sent just far enough ahead for him to meet it again one stride later;
        after that the sand has it, and all he can do is catch up. It is never pulled back to him."""
        o, b = self.owner, self.ball
        v = math.hypot(o.vx, o.vy)
        ux, uy = o.vx / v, o.vy / v
        T = 0.52 if v > 76 else 0.68                                  # one whole stride, the same foot again
        self.touches += 1
        vz = SCOOP if self.touches % 3 == 0 else HOP
        f = travel(vz, T)
        need = (o.x + o.vx * T + ux * LEAD - b.x, o.y + o.vy * T + uy * LEAD * 0.6 + 1 - b.y)
        along = need[0] * ux + need[1] * uy
        if along < 8:
            need = (need[0] + ux * (8 - along), need[1] + uy * (8 - along))
        b.kick(need[0] / f, need[1] / f, vz)
        self.phase = 0.0
        o.clock = 6 * (0.065 if v > 76 else 0.085)                    # the frame his foot comes through on
        self.puffs.append([b.x, b.y, 0.0])

    def carry(self):
        """With the ball: it rolls and hops as the sand says, and he touches it on each time he catches it."""
        o, b = self.owner, self.ball
        self.phase += DT
        b.step(self.t)
        v = math.hypot(o.vx, o.vy)
        if v < 4 or o.busy or self.wait:
            return
        ux, uy = o.vx / v, o.vy / v
        gap = (b.x - o.x) * ux + (b.y - o.y) * uy
        cut = abs(ux - self.way[0]) + abs(uy - self.way[1]) > 0.25    # he has changed his mind: a toe to it at once, if it is in reach
        if b.z < 15 and (gap <= LEAD + 0.5 and self.phase > 0.2 or cut and math.hypot(b.x - o.x, b.y - o.y) < 25):
            self.way = (ux, uy)
            self.touch()

    def step(self):
        self.t += DT
        for m in self.men:
            still = math.hypot(m.vx, m.vy) < 4 and not m.busy and self.ball and m is not self.owner
            m.gaze = math.degrees(math.atan2((self.ball.y - m.y) * 1.25, self.ball.x - m.x)) if still else None
            m.step(ball=m is self.owner)
        if self.ball:
            if self.owner:
                self.carry()
            else:
                self.ball.step(self.t)
            b = self.ball
            if b.landed and b.landed > 40 and b.y < A.sea_edge(int(b.x), self.t) - 4:
                self.dents.append([b.x, b.y, 0.0])
                if b.landed > 90:
                    self.puffs.append([b.x, b.y, 0.0])
        for p in self.dents:
            p[2] += DT / 5
        self.dents = [p for p in self.dents if p[2] < 1]
        for p in self.puffs:
            p[2] += DT / 0.42
        self.puffs = [p for p in self.puffs if p[2] < 1]
        if self.bulge:
            self.bulge[1] *= math.exp(-1.6 * DT)
        aim = (self.look if self.look is not None else self.hero.x + 34 * self.hero.face) - 120
        aim = min(max(aim, -70), A.LENGTH + 70 - A.V)
        self.cam += (aim - self.cam) * (1 - math.exp(-2.6 * DT))

    def shot(self):
        """What the picture of this moment needs, and nothing that changes afterwards."""
        b = self.ball
        if b and not self.owner:
            self.trail = (self.trail + [(b.x, b.y, b.z)])[-6:]
        moving = b and not self.owner and math.hypot(b.vx, b.vy) > 105
        return dict(cam=self.cam, t=self.t, men=[(m.who, m.club, m.x, m.y, m.anim, m.i, m.face, m.z) for m in self.men],
                    hero=self.men.index(self.hero), ball=(b.x, b.y, b.z, int(b.spin * 3)) if b else None, crowd=self.crowd, colours=self.colours,
                    puffs=[tuple(p) for p in self.puffs], dents=[tuple(p) for p in self.dents], bulge=tuple(self.bulge) if self.bulge else None, mood=self.mood,
                    trail=self.trail[:-1] if moving else [], pressed=sorted(self.pressed), words=self.words, big=self.big, hud=dict(self.hud))


ARROW = {'blue': ['...X....X...', '..XX....XX..', '.XX......XX.', 'XX........XX', '.XX......XX.', '..XX....XX..', '...X....X...'],
         'yellow': ['XX.....XX', '.XX...XX.', '..XX.XX..', '...XXX...', '....X....'], 'green': ['....X....', '...XXX...', '..XX.XX..', '.XX...XX.', 'XX.....XX']}


def paint(s, bar=True):
    men = [S.Man(*m) for m in s['men']]
    ball = S.Ball(*s['ball']) if s['ball'] else None
    bul = {s['bulge'][0]: (s['bulge'][1], s['bulge'][2])} if s['bulge'] else None

    def over(im):
        if s['words']:
            lines = s['words'] if isinstance(s['words'], tuple) else (s['words'],)
            h = 9 + 10 * len(lines)
            S.panel(im, 4, 4, 232, h, 225)
            for i, w in enumerate(lines):
                S.label(im, 120, 9 + 10 * i, w, S.YEL if i == 0 else S.WHI, 'arcade' if i == 0 else 'tiny', shadow=None)
        if s['big']:
            word, k = s['big']
            S.label(im, 120, 32 - int(6 * math.sin(min(1, k * 4) * math.pi)), word, S.YEL if int(k * 10) % 2 else S.WHI, scale=3)
    im = S.draw(s['cam'], s['t'], men, ball, s['crowd'], tuple(s['colours']), men[s['hero']], s['puffs'], bul, over, s['mood'], s['trail'], dents=s['dents'], joy=bool(s['big']))
    if not bar:
        return im
    out = Image.new('RGBA', (A.V, A.V + 34), (18, 14, 22, 255))
    out.paste(im, (0, 0))
    d = ImageDraw.Draw(out)
    for i, c in enumerate(('blue', 'yellow', 'green')):
        on = c in s['pressed']
        x, y = 6 + i * 78, A.V + 5 + (1 if on else 0)
        col = S.CHIP[c][:3] if on else tuple(int(v * 0.42) for v in S.CHIP[c][:3])
        d.rounded_rectangle([x, y, x + 71, y + 23], 5, fill=col, outline=(255, 255, 255) if on else tuple(int(v * 0.7) for v in S.CHIP[c][:3]))
        g = ARROW[c]
        for r, row in enumerate(g):
            for q, ch in enumerate(row):
                if ch == 'X':
                    d.point([(x + 36 - len(row) // 2 + q, y + 12 - len(g) // 2 + r)], fill=(255, 255, 255) if on else (20, 14, 30))
    return out


class Script:
    """Runs a play: `at` and `during` put things on a clock that starts at nought."""
    def __init__(self, w, seconds):
        self.w, self.seconds, self.once, self.spans, self.always = w, seconds, [], [], []

    def at(self, t, fn):
        self.once.append([t, fn])

    def press(self, colour, t0, t1):
        self.spans.append((colour, t0, t1))

    def tap(self, colour, t, twice=False):
        self.press(colour, t, t + 0.10)
        if twice:
            self.press(colour, t + 0.20, t + 0.30)

    def run(self):
        shots, n = [], int(self.seconds / DT)
        for k in range(n):
            t = k * DT
            for o in list(self.once):
                if t >= o[0]:
                    self.once.remove(o)
                    o[1]()
            self.w.pressed = {c for c, a, b in self.spans if a <= t < b}
            for fn in self.always:
                fn(t)
            self.w.step()
            if k % (60 // FPS) == 0:
                shots.append(self.w.shot())
        return shots


def chase(m, x, y, v, near=6):
    dx, dy = x - m.x, y - m.y
    d = math.hypot(dx, dy)
    if d < near:
        m.vx = m.vy = 0.0
    else:
        m.vx, m.vy = dx / d * v, dy / d * v * 0.8


RED = ('#d8202c', '#26263a')         # what the Vultures' crowd comes in


def mover(m, vx, vy=0.0):
    def go():
        m.vx, m.vy = vx, vy
    return go


def clip_move():
    """The blue button: tap, hold, twice. And the lanes."""
    w = World(crowd=0.40, colours=RED, t0=1.2)
    h = w.add('adorninho', 'vultures', 170, 140)
    mate = w.add('menina', 'vultures', 250, 190)
    w.ball = Free(182, 141, seed=3)
    w.take(h)
    w.cam = 84
    s = Script(w, 10.6)
    J, R, L = PACE['jog'], PACE['sprint'], PACE['lane']
    say = lambda *l: (lambda: setattr(w, 'words', l))   # noqa: E731
    say('TAP: RUN', 'HE PUSHES THE BALL ON AND CATCHES IT UP')()
    s.tap('blue', 0.5), s.at(0.5, mover(h, J))
    s.at(2.4, say('HOLD: SPRINT', 'FASTER, AND THE BALL GETS FURTHER AWAY'))
    s.press('blue', 2.5, 4.1), s.at(2.5, mover(h, R)), s.at(4.1, mover(h, J))
    s.at(4.5, say('UP AND DOWN: CHANGE LANE', 'HE TURNS THE WAY HE IS GOING'))
    s.press('green', 4.6, 5.4), s.at(4.6, mover(h, J * 0.62, -L)), s.at(5.4, mover(h, J))
    s.press('yellow', 6.0, 7.2), s.at(6.0, mover(h, J * 0.62, L)), s.at(7.2, mover(h, J))
    s.at(7.7, say('TWICE: TURN ROUND', 'HE GOES ROUND THE BALL AND COMES BACK'))
    s.tap('blue', 7.9, True)
    st = {}

    def round_it():
        w.wait = True
        st['on'] = True
    s.at(8.1, round_it)

    def go(t):
        b = w.ball
        if st.get('on'):                              # past the ball on the far side of it, then back the way he came
            if h.x < b.x + 11:
                k = min(1, max(0, (h.x - b.x + 14) / 25))
                h.vx, h.vy = 74, ((b.y - 11 * math.sin(math.pi * min(1, k + 0.15))) - h.y) * 9
            else:
                st['on'], w.wait, w.phase = False, False, 1.0
                h.vx, h.vy = -J, 0
                h.y = b.y - 1
        chase(mate, h.x + 70 * (1 if h.vx >= 0 else -1), 190, 64, 14)
    s.always.append(go)
    return s.run()


def clip_goal():
    """Pass, one back in the air, and the volley."""
    w = World(crowd=0.72, colours=RED, t0=0.0)
    h = w.add('adorninho', 'vultures', 440, 170)
    m = w.add('tranca', 'vultures', 520, 112)
    d1 = w.add('jamanta', 'hawks', 566, 160, -1)
    d2 = w.add('sol', 'hawks', 700, 142, -1)
    ref = w.add('apito', '', 430, 100)
    w.ball = Free(452, 171, seed=4)
    w.take(h)
    w.cam = 350
    s = Script(w, 8.4)
    h.vx = PACE['jog']
    m.vx = 40
    st = dict(go=0)
    s.tap('yellow', 0.85, True)

    def give():
        h.do('flick', 0.9)
        h.vx = 30
    s.at(0.95, give)

    def gone():
        b = w.ball
        T = 0.82
        tx, ty = m.x + 40 * T + 6, m.y + 3
        w.release((tx - b.x) / T, (ty - b.y) / T, (30 - b.z) / T + SAND['gravity'] * T / 2)
    s.at(1.15, gone)
    s.at(1.3, lambda: setattr(h, 'vx', PACE['sprint']))
    s.press('blue', 1.35, 3.0)

    def cushion():
        m.do('chest', 1.2)
        m.vx = 8
        w.ball.kick(20, 6, 60)
    s.at(1.98, cushion)

    def back():
        m.do('volley', 0.9)
    s.at(2.22, back)
    T2 = 1.02

    def cross():
        b = w.ball
        w.release((612 - b.x) / T2, (152 - b.y) / T2, (24 - b.z) / T2 + SAND['gravity'] * T2 / 2)
    s.at(2.42, cross)

    def hero(t):
        if 1.3 < t < 3.18:
            chase(h, 599, 153, PACE['sprint'], 3)
        if t < 2.4:
            chase(d1, m.x + 26, m.y + 62, 34, 10)
        elif t < 3.5:
            chase(d1, 536, 190, 60, 8)
        if t < 3.4:
            chase(d2, 696, 128 + (w.ball.y - 128) * 0.35, 30, 3)
            chase(ref, w.ball.x - 90, 100, 52, 30)
    s.always.append(hero)
    s.press('green', 3.0, 3.1), s.press('green', 3.2, 3.42)

    def wind():
        h.vx = h.vy = 0
        h.look_at(1)
        h.do('volley', 1.05)
    s.at(3.26, wind)

    def strike():
        b = w.ball
        b.x, b.y, b.z = h.x + 14, h.y + 1, 22
        w.release(330, -64, 84, (b.x, b.y, b.z))
        w.crowd = 0.72
    s.at(3.44, strike)
    s.tap('green', 3.56)
    s.at(3.54, lambda: (d2.look_at(-1), d2.do('save', 1.1, 0.9), setattr(d2, 'vy', -20), setattr(d2, 'vx', 0)))

    def net(t):
        b = w.ball
        if b.x > A.LENGTH + 14 and not w.bulge:
            u = (b.y - A.MOUTH[0]) / (A.MOUTH[1] - A.MOUTH[0])
            w.bulge = ['right', 13.0, (u, min(0.9, b.z / A.TALL))]
            b.kick(-14, 4, -10)
            st['go'] = t
            d2.vy = 0
        if st['go']:
            k = t - st['go']
            if 0.12 < k < 2.6:
                w.big = ('GOAL!', k)
            elif k >= 2.6:
                w.big = None
            if k > 0.35 and not st.get('joy'):
                st['joy'] = True
                h.do('celebrate', 1.0, 0.1)
                m.do('celebrate', 1.1, 0.1)
                d1.do('sad', 3), ref.do('whistle', 1.4, 0.8)
            if st.get('joy'):
                for q in (h, m):
                    if not q.busy:
                        q.do('celebrate', 1.0)
                if not d1.busy:
                    d1.do('sad', 3)
                if not d2.busy:
                    d2.do('sad', 3)
        w.look = 640 if t > 3.5 else None
    s.always.append(net)
    s.at(3.0, lambda: setattr(w, 'look', 640))
    return s.run()


def clip_defend():
    """Without the ball the same two double taps win it back: a slide, and a toe."""
    w = World(crowd=0.42, colours=RED, t0=2.0)
    h = w.add('adorninho', 'vultures', 300, 150)
    o = w.add('disco', 'porks', 470, 145, -1)
    o2 = w.add('nina', 'porks', 500, 190, -1)
    m = w.add('pescador', 'vultures', 220, 190)
    w.ball = Free(458, 151, seed=2)
    w.take(o)
    w.cam = 250
    s = Script(w, 9.2)
    say = lambda *l: (lambda: setattr(w, 'words', l))   # noqa: E731
    say('GREEN TWICE: POKE', 'SHORT AND SAFE: A TOE AT THE BALL')()
    o.vx = -50
    s.tap('blue', 0.3), s.at(0.3, mover(h, 40))
    s.at(1.25, mover(h, 0))
    st = {}

    def play(t):
        gap = abs(w.ball.x - h.x)
        if not st.get('a') and gap < 27:
            st['a'] = t
            s.spans += [('green', t - 0.02, t + 0.08), ('green', t + 0.16, t + 0.28)]
        if st.get('a') and not st.get('b') and t > st['a'] + 0.12:
            st['b'] = t
            h.vx = 0
            h.look_at(1)
            h.do('poke', 1.3)
        if st.get('b') and not st.get('c') and t > st['b'] + 0.12:
            st['c'] = t
            w.release(46, 10, 78)
            o.do('fall', 1.2, 0.5)
            o.vx = -18
        if st.get('c') and not st.get('d') and t > st['c'] + 0.35:
            st['d'] = t
            o.vx = 0
            h.vx = 62
        if st.get('d') and not st.get('e') and abs(w.ball.x - h.x) < 14 and w.ball.z < 14:
            st['e'] = t
            w.take(h)
        if t < 4.4:
            chase(o2, max(476, h.x + 84), 188, 56, 10)
            chase(m, h.x - 40, 188, 52, 10)
    s.always.append(play)

    def second():
        """The other way of winning it, from further off."""
        w.words = ('YELLOW TWICE: SLIDE', 'LONG REACH, SLOW TO GET UP. MISS THE BALL: A FOUL')
        w.owner = None
        h.act = o.act = None
        h.x, h.y, h.vx = 300, 142, 0
        o.x, o.y, o.vx, o.vy = 452, 138, -PACE['jog'], 0
        h.look_at(1), o.look_at(-1)
        o2.x, o2.y, m.x, m.y = 520, 184, 250, 186
        w.ball.x, w.ball.y, w.ball.z = 440, 147, 0
        w.take(o)
        w.cam = 226
        st.clear()
        st['a'] = 99
        w.puffs = []
    s.at(4.7, second)
    s.at(4.7, lambda: s.always.remove(play))
    s.tap('blue', 4.95), s.at(4.95, mover(h, 56))

    def play2(t):
        if t < 4.75:
            return
        if not st.get('s') and w.ball.x - h.x < 62:
            st['s'] = t
            s.spans += [('yellow', t - 0.02, t + 0.08), ('yellow', t + 0.16, t + 0.28)]
        if st.get('s') and not st.get('g') and t > st['s'] + 0.12:
            st['g'] = t
            h.do('tackle', 1.7)
            h.vx = 98
        if st.get('g'):
            h.vx *= math.exp(-2.6 * DT) if h.anim == 'tackle' else 1
            if h.anim == 'tackle' and h.vx > 30 and random.random() < 0.35:
                w.puffs.append([h.x + 14, h.y, 0.0])
        if st.get('g') and not st.get('w') and w.owner is o and w.ball.x - h.x < 25:
            st['w'] = t
            w.release(74, 22, 110)
            o.do('fall', 1.3, 0.6)
            o.vx = -26
        if st.get('w') and t > st['w'] + 0.4:
            o.vx = 0
        if st.get('g') and not h.busy and not st.get('up'):
            st['up'] = t
            h.vx = 0
        if st.get('up'):
            if w.owner is None:
                chase(h, w.ball.x - 8, w.ball.y, 66, 5)
                if abs(w.ball.x - h.x) < 15 and w.ball.z < 12:
                    h.vy = 0
                    h.vx = 62
                    w.take(h)
        chase(o2, max(480, h.x + 84), 188, 58, 10)
        chase(m, h.x - 30, 186, 50, 10)
    s.always.append(play2)
    return s.run()


def clip_edges():
    """No throw-ins: the boards send the ball back, and so does the sea."""
    w = World(crowd=0.40, colours=RED, t0=0.55)
    h = w.add('adorninho', 'vultures', 300, 150)
    m = w.add('vovo', 'vultures', 392, 128)
    o = w.add('galego', 'hawks', 420, 176, -1)
    w.ball = Free(312, 151, seed=9)
    w.take(h)
    w.cam = 200
    s = Script(w, 9.0)
    say = lambda *l: (lambda: setattr(w, 'words', l))   # noqa: E731
    say('THE STAND SIDE', 'THE BALL HITS THE BOARDS AND COMES BACK')()
    s.press('green', 0.3, 0.4), s.press('green', 0.5, 0.85)
    s.at(0.62, lambda: h.do('shoot', 0.9))
    s.at(0.80, lambda: w.release(74, -168, 96))
    st = {}

    def rest(t):
        w.look = w.ball.x + 6
        if t < 3.2:
            chase(o, 432, 168, 30, 10)
            if t > 1.3:
                chase(m, w.ball.x - 12, w.ball.y - 1, 52, 3)
            if t > 1.1:
                chase(h, w.ball.x - 56, 152, 40, 14)
        elif t > 3.6:
            if not st.get('back'):
                chase(h, w.ball.x - 12, min(w.ball.y, 202), 40, 8) if t > 5.2 else mover(h, 0)()
            chase(o, w.ball.x + 50, 176, 34, 16)
        if t > 5.4 and not w.owner and not w.ball.floating and w.ball.y < 206 and math.hypot(w.ball.x - h.x, w.ball.y - h.y) < 20:
            st['back'] = True
            w.take(h)
            h.vx, h.vy = 50, -24
        if st.get('back') and h.y < 176:
            h.vy = 0
    s.always.append(rest)

    def two():
        w.words = ('THE SEA SIDE', 'THE WATER STOPS IT AND THE NEXT WAVE BRINGS IT BACK')
        w.owner = None
        w.owner = None
        w.ball.z = 4
        w.release(44, 158, 176)
    s.at(3.36, two)
    s.at(3.18, lambda: (m.look_at(1), m.do('shoot', 0.9)))
    return s.run()


CLIPS = {'move': clip_move, 'goal': clip_goal, 'defend': clip_defend, 'edges': clip_edges}


def palette(frames, colours):
    """One palette for the whole clip in which a colour few pixels wear, a shirt or a flower, counts as well as the sand."""
    import numpy as np
    px = np.concatenate([np.asarray(f.convert('RGB')).reshape(-1, 3) for f in frames[::max(1, len(frames) // 16)]])
    seen, n = np.unique(px, axis=0, return_counts=True)
    n = np.ceil(n ** 0.45).astype(int)
    row = np.repeat(seen, n, axis=0).astype(np.uint8)
    row = row[:len(row) // 256 * 256].reshape(-1, 256, 3)
    return Image.fromarray(row, 'RGB').quantize(colours, method=Image.MEDIANCUT, kmeans=2)


def save_gif(frames, path, scale=2, colours=250):
    pal = palette(frames, colours)
    ims = [f.convert('RGB').quantize(palette=pal, dither=Image.NONE).resize((f.width * scale, f.height * scale), Image.NEAREST) for f in frames]
    ims[0].save(path, save_all=True, append_images=ims[1:], duration=1000 // FPS, loop=0, optimize=False, disposal=1)


def _job(a):
    s, bar = a
    return paint(s, bar)


def render(name, bar=True, only=None):
    shots = CLIPS[name]()
    if only:
        shots = [shots[int(i)] for i in only]
    jobs = {(m[0], m[1], m[4], m[5]) for s in shots for m in s['men']}
    cast.warm(sorted(jobs))
    with ProcessPoolExecutor(4) as ex:
        return shots, list(ex.map(_job, [(s, bar) for s in shots], chunksize=4))


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    names = [a for a in sys.argv[2:] if a != '--sheet'] or list(CLIPS)
    for n in names:
        if '--sheet' in sys.argv:          # a dozen moments side by side, to look a play over
            total = len(CLIPS[n]())
            shots, ims = render(n, only=[i * (total - 1) / 17 for i in range(18)])
            sh = Image.new('RGB', (6 * 242, 3 * 276))
            for i, im in enumerate(ims):
                sh.paste(im.convert('RGB'), (i % 6 * 242, i // 6 * 276))
            sh.save(os.path.join(out, 'sheet-%s.png' % n))
        else:
            shots, ims = render(n)
            save_gif(ims, os.path.join(out, 'clip-%s.gif' % n))
        print(n, len(ims))
