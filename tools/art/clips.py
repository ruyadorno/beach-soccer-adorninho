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
SAND = dict(gravity=430.0, bounce=0.40, keep=0.62, scatter=0.14, dead=42.0, roll=4.6, stop=7.0)
PACE = dict(jog=62.0, sprint=88.0, lane=52.0)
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


class Actor(S.Man):
    def __init__(self, who, club, x, y, face=1):
        super().__init__(who, club, x, y, face=face)
        self.vx = self.vy = 0.0
        self.clock = 0.0
        self.act = None
        self.pace = 1.0

    def do(self, anim, slow=1.0, hold=0.0):
        self.act = [anim, 0.0, slow, hold]

    @property
    def busy(self):
        return self.act is not None

    def step(self, ball=False, dt=DT):
        self.clock += dt
        self.x += self.vx * dt
        self.y = min(max(self.y + self.vy * dt, A.BACK + 12), A.FRONT - 4)
        table = cast.SA.REF_ANIMS if self.who == 'apito' else cast.SA.ANIMS
        if self.act:
            anim, at, slow, hold = self.act
            n, _, ms = table[anim]
            ms = ms * slow
            self.act[1] = at = at + dt
            i = int(at * 1000 / ms)
            if i >= n and at * 1000 > n * ms + hold * 1000:
                self.act = None
            else:
                self.anim, self.i = anim, min(i, n - 1)
                return
        v = math.hypot(self.vx, self.vy)
        if v < 4:
            self.anim = 'idle'
        elif self.who == 'apito':
            self.anim = 'run'
        elif abs(self.vy) > abs(self.vx) * 1.4:
            self.anim = 'down' if self.vy > 0 else 'up'
        elif abs(self.vx) > 76:
            self.anim = 'sprint'
        else:
            self.anim = 'carry' if ball else 'run'
        if abs(self.vx) > 3:
            self.face = 1 if self.vx > 0 else -1
        n, _, ms = table[self.anim]
        self.i = int(self.clock * 1000 / ms) % n


class World:
    def __init__(self, crowd=0.4, colours=(), mood='noon', t0=0.0):
        self.t, self.men, self.ball, self.cam = t0, [], None, 0.0
        self.t0 = t0
        self.owner, self.phase, self.touches = None, 0.0, 0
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
        self.owner, self.phase, self.touches = who, 0.0, 0

    def release(self, vx, vy, vz, at=None):
        b, o = self.ball, self.owner
        self.owner = None
        if at:
            b.x, b.y, b.z = at
        b.kick(vx, vy, vz)
        self.trail, self.kicked = [], self.t
        self.puffs.append([b.x, b.y, 0.0])

    def carry(self):
        """The ball on the move with somebody: a short hop out of the sand at each touch, and a scoop every third."""
        o, b = self.owner, self.ball
        v = math.hypot(o.vx, o.vy)
        if v < 4:
            self.phase = 0.0
            tx, ty, tz = o.x + 11 * o.face, o.y + 1, 0.0
        else:
            fast = v > 76
            self.phase += DT / (0.46 if fast else 0.52)
            if self.phase >= 1:
                self.phase -= 1
                self.touches += 1
                self.puffs.append([o.x + 10 * o.face, o.y, 0.0])
            k = self.phase
            scoop = self.touches % 3 == 2
            reach, top = (22 if fast else 9), (30 if scoop else 13 if fast else 8)
            side = 0 if abs(o.vy) < 4 else (6 if o.vy > 0 else -6)
            lead = 11 if abs(o.vx) > 4 else 4
            tx, ty, tz = o.x + (lead + reach * math.sin(math.pi * k)) * o.face, o.y + 1 + side, 4 * top * k * (1 - k)
        q = 1 - math.exp(-22 * DT)
        b.spin += (tx - b.x) * 0.02 + o.vx * DT / 9
        b.x += (tx - b.x) * q + o.vx * DT * (1 - q)
        b.y += (ty - b.y) * q + o.vy * DT * (1 - q)
        b.z += (tz - b.z) * min(1, q * 2)

    def step(self):
        self.t += DT
        for m in self.men:
            m.step(ball=m is self.owner)
        if self.ball:
            if self.owner:
                self.carry()
            elif self.ball:
                self.ball.step(self.t)
                if self.ball.landed and self.ball.landed > 60:
                    self.puffs.append([self.ball.x, self.ball.y, 0.0])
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
                    puffs=[tuple(p) for p in self.puffs], bulge=tuple(self.bulge) if self.bulge else None, mood=self.mood,
                    trail=self.trail[:-1] if moving else [], pressed=sorted(self.pressed), words=self.words, big=self.big, hud=dict(self.hud))


ARROW = {'blue': ['X.....X....', 'XX....XX...', '.XX....XX..', '..XX....XX.', '...XX....XX', '..XX....XX.', '.XX....XX..', 'XX....XX...', 'X.....X....'],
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
    im = S.draw(s['cam'], s['t'], men, ball, s['crowd'], tuple(s['colours']), men[s['hero']], s['puffs'], bul, over, s['mood'], s['trail'])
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


def mover(m, vx, vy=0.0):
    def go():
        m.vx, m.vy = vx, vy
    return go


def clip_move():
    """The blue button: tap, hold, twice. And the lanes."""
    w = World(crowd=0.14, t0=1.2)
    h = w.add('adorninho', 'foxes', 210, 144)
    w.add('menina', 'foxes', 284, 192)
    w.men[1].vx = 50
    w.ball = Free(222, 145)
    w.take(h)
    w.cam = 120
    s = Script(w, 8.6)
    J, R = PACE['jog'], PACE['sprint']
    say = lambda *l: (lambda: setattr(w, 'words', l))   # noqa: E731
    say('TAP: RUN', 'THE BALL HOPS OUT OF THE SAND AT EVERY TOUCH')()
    s.tap('blue', 0.5), s.at(0.5, mover(h, J))
    s.at(2.3, say('HOLD: SPRINT', 'FASTER, WITH THE BALL FURTHER FROM HIS FEET'))
    s.press('blue', 2.4, 4.2), s.at(2.4, mover(h, R)), s.at(4.2, mover(h, J))
    s.at(4.4, say('UP AND DOWN: CHANGE LANE', 'HE KEEPS RUNNING THE WAY HE WAS'))
    s.press('green', 4.5, 5.2), s.at(4.5, mover(h, J * 0.8, -PACE['lane'])), s.at(5.2, mover(h, J))
    s.press('yellow', 5.4, 6.2), s.at(5.4, mover(h, J * 0.8, PACE['lane'])), s.at(6.2, mover(h, J))
    s.at(6.3, say('TWICE: TURN ROUND', 'AND HE RUNS THE OTHER WAY'))
    s.tap('blue', 6.6, True), s.at(6.82, mover(h, -J))
    mate = w.men[1]
    s.always.append(lambda t: chase(mate, h.x + 74 * h.face, 192, 66, 14))
    return s.run()


def clip_goal():
    """Pass, one back in the air, and the volley."""
    w = World(crowd=0.72, colours=('#ffffff', '#2a2a3a'), t0=0.0)
    h = w.add('adorninho', 'roosters', 440, 170)
    m = w.add('tranca', 'roosters', 520, 112)
    d1 = w.add('jamanta', 'capes', 566, 160, -1)
    d2 = w.add('sol', 'capes', 700, 142, -1)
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
        h.face = 1
        h.do('volley', 1.05)
    s.at(3.26, wind)

    def strike():
        b = w.ball
        b.x, b.y, b.z = h.x + 14, h.y + 1, 22
        w.release(330, -64, 84, (b.x, b.y, b.z))
        w.crowd = 0.72
    s.at(3.44, strike)
    s.tap('green', 3.56)
    s.at(3.54, lambda: (setattr(d2, 'face', -1), d2.do('save', 1.1, 0.9), setattr(d2, 'vy', -20), setattr(d2, 'vx', 0)))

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
    w = World(crowd=0.42, t0=2.0)
    h = w.add('adorninho', 'porks', 300, 150)
    o = w.add('disco', 'vultures', 470, 145, -1)
    o2 = w.add('nina', 'vultures', 500, 190, -1)
    m = w.add('pescador', 'porks', 220, 190)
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
            h.face = 1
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
        h.x, h.y, h.face, h.vx = 300, 142, 1, 0
        o.x, o.y, o.vx, o.vy, o.face = 452, 138, -PACE['jog'], 0, -1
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
    w = World(crowd=0.30, t0=0.55)
    h = w.add('adorninho', 'whirlwinds', 300, 150)
    m = w.add('vovo', 'whirlwinds', 392, 128)
    o = w.add('galego', 'admirals', 420, 176, -1)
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
    s.at(3.18, lambda: (setattr(m, 'face', 1), m.do('shoot', 0.9)))
    return s.run()


CLIPS = {'move': clip_move, 'goal': clip_goal, 'defend': clip_defend, 'edges': clip_edges}


def save_gif(frames, path, scale=2, colours=128):
    base = frames[len(frames) // 2].convert('RGB')
    strip = Image.new('RGB', (base.width * 4, base.height))
    for i in range(4):
        strip.paste(frames[min(len(frames) - 1, i * len(frames) // 4 + len(frames) // 8)].convert('RGB'), (i * base.width, 0))
    pal = strip.quantize(colours, method=Image.MEDIANCUT)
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
    for s in {(s['crowd'], tuple(s['colours'])) for s in shots}:
        pass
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
