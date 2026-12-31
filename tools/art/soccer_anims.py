"""What everybody does on the sand, as lists of poses. See figure.py for what a pose holds."""
import math

import anims

ARMS_WIDE = dict(near_arm=[(0.2, 23, 5.9), (-1.0, 20.5, 11.0), (1.0, 20.0, 15.5)], far_arm=[(0.2, 23, -5.9), (-1.0, 20.5, -11.0), (1.0, 20.0, -15.5)])


def bare(p):
    p = dict(p)
    p.pop('tie', None), p.pop('tie_flap', None)
    return p


def idle(i):
    return bare(anims.idle(i))


def run(i):
    """Sand takes a run's snap away: shorter steps than the Escape game's, the knees higher."""
    na, fa = anims.arms(i)
    return dict(pitch=9, head_tilt=-0.04, root=(0, 13.2 + anims.BOB[i % 4]), near_foot=anims.stride(i, 0.9, 1.12), far_foot=anims.stride(i + 4, 0.9, 1.12), near_arm=na, far_arm=fa)


def sprint(i):
    return bare(anims.sprint(i))


# With the ball: it lies 14 pixels ahead of him when a toe meets it, 11 under his sole, and it is 11 across. The game
# touches it on frames 7 (near foot) and 3 (far foot): see TOE in src/game/moves.ts.
TOE_OUT = [
    (4.6, 3.0, -8),      # 0 it has gone, and the foot comes down behind it
    (2.6, 2.4, 0),
    (-2.6, 2.6, -8),
    (-7.0, 4.4, -50),
    (-8.4, 7.6, -100),
    (-4.0, 8.0, -70),
    (1.6, 6.6, -24),     # 6 the knee comes through
    (7.0, 4.2, 22),      # 7 toe to the ball
]


def dribble(i, pitch, reach, swing, drop):
    """Short steps over the ball, knees bent, arms out for balance and his eyes on it."""
    near, far = [(x * (reach if x < 0 else 1), y, a) for x, y, a in (TOE_OUT[i % 8], TOE_OUT[(i + 4) % 8])]
    na, fa = anims.arms(i, swing=swing, bend=70)
    dip = (0.2, -0.5, -0.2, 0.4)[i % 4]
    return dict(pitch=pitch, head_pitch=pitch + 8, head_tilt=-0.10, root=(-1.0, 12.8 - drop + dip), near_foot=near, far_foot=far, near_arm=na, far_arm=fa)


def carry(i):
    return dribble(i, 10, 0.85, 34, 0)


def dash(i):
    return dict(dribble(i, 20, 1.2, 58, 0.3), face='grit')


def hold(i):
    """Standing with his foot on it: it is his."""
    return dict(pitch=2, head_pitch=8, root=(-1.2, 13.3 - 0.3 * i), near_foot=(8.2, 12.6 - 0.2 * i, 4), far_foot=(-2.2, 2.4, 0), near_arm=(-18, 18), far_arm=(24, 60))


def trap(i):
    """It comes to him: the sole goes up to meet it, and down on it."""
    return [
        dict(pitch=-4, head_pitch=14, root=(-1.6, 12.8), near_foot=(8.6, 8.6, 38), far_foot=(-2.4, 2.4, 0), **ARMS_WIDE),
        dict(pitch=4, head_pitch=14, root=(-1.0, 12.8), near_foot=(8.4, 12.2, 12), far_foot=(-2.4, 2.4, 0), **ARMS_WIDE),
    ][i]


def cut(i):
    """The inside of the foot takes it round the corner: low, leaning into it."""
    return [
        dict(pitch=14, head_pitch=22, root=(-1.0, 11.6), near_foot=(3.0, 4.6, 10), far_foot=(-3.6, 2.4, -8), stance=4.4, **ARMS_WIDE),
        dict(pitch=10, head_pitch=20, root=(-0.6, 11.4), near_foot=(8.0, 4.2, 26), far_foot=(-3.8, 2.6, -20), stance=4.6, **ARMS_WIDE),
        dict(pitch=12, head_pitch=18, root=(-0.6, 12.2), near_foot=(5.0, 2.8, 4), far_foot=(-5.0, 4.4, -48), stance=3.8, **ARMS_WIDE),
    ][i]


def drag(i):
    """The sole on top of it, and back it rolls under him while he turns."""
    return [
        dict(pitch=-2, head_pitch=16, root=(-1.4, 12.8), near_foot=(8.6, 12.4, 4), far_foot=(-2.4, 2.4, 0), **ARMS_WIDE),
        dict(pitch=6, head_pitch=24, root=(-1.0, 12.4), near_foot=(3.6, 11.4, -14), far_foot=(-3.0, 2.4, 0), stance=3.8, **ARMS_WIDE),
        dict(pitch=14, head_pitch=22, root=(-0.6, 11.8), near_foot=(3.0, 6.0, -10), far_foot=(-3.8, 2.6, -14), stance=3.8, **ARMS_WIDE),
        dict(pitch=14, head_pitch=20, root=(-0.6, 12.2), near_foot=(7.0, 4.2, 20), far_foot=(-4.4, 3.2, -34), **ARMS_WIDE),
    ][i]


def flick(i):
    """The scoop: toes under the ball, and up it comes."""
    return [
        dict(pitch=14, head_pitch=22, root=(-1.0, 12.6), near_foot=(5.2, 2.4, -14), far_foot=(-3.0, 2.4, 0), near_arm=(-25, 10), far_arm=(20, 60)),
        dict(pitch=6, head_pitch=16, root=(-1.0, 13.2), near_foot=(8.8, 5.2, 34), far_foot=(-2.5, 2.4, 0), near_arm=(-45, -10), far_arm=(40, 80)),
        dict(pitch=-3, head_pitch=4, root=(-1.0, 13.6), near_foot=(9.8, 9.8, 52), far_foot=(-2.0, 2.4, 0), near_arm=(-55, -20), far_arm=(55, 95)),
        dict(pitch=2, head_pitch=0, head_tilt=0.10, root=(-0.5, 13.4), near_foot=(4.5, 4.4, 5), far_foot=(-2.0, 2.4, 0), near_arm=(-20, 20), far_arm=(25, 60)),
    ][i]


def shoot(i):
    """Off the sand: planted, leg back, through it."""
    return [
        dict(pitch=10, head_pitch=14, root=(0, 13.0), near_foot=(-8.0, 7.0, -70), far_foot=(3.0, 2.4, 0), near_arm=(35, 60), far_arm=(-50, -20), face='grit'),
        dict(pitch=2, head_pitch=14, root=(0, 12.8), near_foot=(-10.5, 10.5, 200), far_foot=(3.2, 2.4, 0), near_arm=(75, 95), far_arm=(-70, -40), face='grit'),
        dict(pitch=6, head_pitch=16, root=(1.0, 12.8), near_foot=(6.5, 3.6, -34), far_foot=(1.0, 2.4, 0), near_arm=(-10, 20), far_arm=(20, 60), face='grit'),
        dict(pitch=-14, head_pitch=2, root=(1.5, 14.0), near_foot=(13.0, 12.5, 40), far_foot=(-1.0, 2.8, -20), near_arm=(-70, -40), far_arm=(85, 110), face='grit'),
        dict(pitch=-6, head_pitch=0, root=(1.0, 13.4), near_foot=(8.0, 6.5, 10), far_foot=(-2.0, 2.4, 0), near_arm=(-45, -10), far_arm=(55, 90)),
    ][i]


def volley(i):
    """The ball at the hip: leaning away, the leg coming round level."""
    return [
        dict(pitch=-4, head_pitch=8, root=(0, 13.4), near_foot=(-9.0, 9.0, -80), far_foot=(1.0, 2.4, 0), near_arm=(60, 80), far_arm=(-60, -30), face='grit'),
        dict(pitch=-24, head_pitch=-4, root=(0.5, 14.0), near_foot=(8.0, 13.0, 20), far_foot=(0.0, 2.4, -5), near_arm=(-80, -60), far_arm=(100, 120), face='grit'),
        dict(pitch=-32, head_pitch=-8, root=(0.5, 14.6), near_foot=(12.6, 18.6, 44), far_foot=(0.0, 2.8, -20), near_arm=(-95, -80), far_arm=(115, 135), face='grit'),
        dict(pitch=-10, head_pitch=-2, root=(0.5, 13.6), near_foot=(9.0, 6.0, 0), far_foot=(-1.5, 2.4, 0), near_arm=(-50, -20), far_arm=(60, 95)),
    ][i]


def rolled(deg, hips, near, far, **kw):
    """He is posed standing and turned over backwards by `deg`. Feet are (forward, up, angle) from the hips."""
    x, y = hips
    return dict(roll=deg, root=hips, near_foot=(x + near[0], y + near[1], near[2]), far_foot=(x + far[0], y + far[1], far[2]), **kw)


def bike(i):
    """The bicicleta, which is what sand is for: over he goes, head and all, and the legs change places in the air."""
    return [
        rolled(14, (0, 14.0), (-2.0, -11.0, -30), (6.0, -7.0, 0), pitch=-6, near_arm=(110, 140), far_arm=(90, 130), face='grit'),
        rolled(42, (0, 20.0), (2.0, -12.0, -40), (12.0, -2.0, 60), pitch=-4, near_arm=(60, 100), far_arm=(80, 120), face='grit'),
        rolled(74, (3.0, 25.0), (7.0, -9.5, -10), (12.4, 3.0, 80), pitch=2, near_arm=(-50, -30), far_arm=(-80, -60), face='grit'),
        rolled(98, (5.0, 27.0), (12.0, 5.6, 100), (8.0, -8.0, 30), pitch=6, near_arm=(-80, -60), far_arm=(-110, -90), face='grit'),
        rolled(112, (6.0, 23.0), (9.6, 9.0, 125), (8.0, -9.0, 20), pitch=6, near_arm=(-100, -80), far_arm=(-120, -100), face='grit'),
        rolled(98, (6.0, 13.0), (11.5, 3.0, 90), (9.0, -7.0, 20), pitch=6, near_arm=(-110, -90), far_arm=(-60, -40), face='grit'),
        rolled(84, (5.0, 6.2), (9.0, -6.0, 40), (7.0, -9.0, 10), pitch=10, near_arm=(-40, -20), far_arm=(-60, -30), face='ouch'),
    ][i]


def head(i):
    return [
        dict(pitch=-14, head_pitch=-16, head_tilt=0.16, root=(0, 15.5), near_foot=(-4.5, 5.0, -60), far_foot=(1.0, 6.0, -40), near_arm=(100, 120), far_arm=(80, 110), face='grit'),
        dict(pitch=22, head_pitch=26, root=(0, 17.5), near_foot=(-7.0, 8.0, -80), far_foot=(-2.0, 7.0, -60), near_arm=(-50, -20), far_arm=(-30, 0), face='grit'),
        dict(pitch=8, head_pitch=6, root=(0, 14.0), near_foot=(2.0, 3.0, -10), far_foot=(-3.0, 3.4, -20), near_arm=(20, 60), far_arm=(-10, 40)),
    ][i]


def chest(i):
    return [
        dict(pitch=-24, head_pitch=0, root=(1.5, 13.0), near_foot=(3.0, 2.4, 0), far_foot=(-3.5, 2.4, -8), **ARMS_WIDE),
        dict(pitch=-10, head_pitch=14, root=(0.5, 12.6), near_foot=(3.0, 2.4, 0), far_foot=(-3.5, 2.4, -8), **ARMS_WIDE),
    ][i]


def tackle(i):
    """The slide: low, long, and a while getting up."""
    if i == 3:
        return dict(pitch=24, head_pitch=6, root=(0, 7.6), near_foot=(5.5, 2.4, 0), far_foot=(-7.0, 2.6, -60), near_arm=(10, 40), far_arm=(-20, 10), face='grit')
    return bare(anims.slide((0, 1, 2)[i]))


def poke(i):
    """A quick toe at the ball: nothing given away, and nothing won from far."""
    return [
        dict(pitch=10, head_pitch=14, root=(-0.5, 11.8), near_foot=(3.0, 4.0, 0), far_foot=(-2.0, 2.4, 0), **ARMS_WIDE),
        dict(pitch=4, head_pitch=14, root=(0.5, 11.0), near_foot=(12.8, 3.2, 14), far_foot=(-2.8, 2.4, 0), **ARMS_WIDE),
        dict(pitch=8, head_pitch=12, root=(0.0, 11.8), near_foot=(6.0, 3.2, 0), far_foot=(-2.6, 2.4, 0), **ARMS_WIDE),
    ][i]


def mark(i):
    """Standing his ground: low, arms out."""
    return dict(pitch=12, head_pitch=8, root=(0, 11.2 + (0.4 if i else 0)), near_foot=(4.0, 2.4, 0), far_foot=(-4.4, 2.4, -6), **ARMS_WIDE)


def fall(i):
    return [
        dict(pitch=34, head_pitch=22, root=(0, 12.0), near_foot=(-7.0, 6.0, -80), far_foot=(-3.0, 3.6, -40), near_arm=(95, 120), far_arm=(75, 110), face='ouch'),
        dict(pitch=78, head_pitch=50, root=(-2.0, 6.0), near_foot=(-14.0, 4.6, -100), far_foot=(-13.0, 8.0, -110), near_arm=(120, 140), far_arm=(100, 130), face='ouch'),
        dict(pitch=-10, head_pitch=6, root=(-1.0, 6.6), near_foot=(10.6, 3.0, 40), far_foot=(8.0, 2.8, 20), stance=4.6, near_arm=(-30, 0), far_arm=(-30, 0), face='ouch'),
    ][i]


def save(i):
    """Whoever is back throws himself across the goal."""
    return [
        dict(body_yaw=60, head_yaw=64, pitch=12, root=(0, 10.5), near_foot=(4.0, 2.4, 0), far_foot=(-4.0, 2.4, 0), stance=4.6, near_arm=(40, 80), far_arm=(40, 80), face='grit'),
        dict(pitch=62, head_pitch=34, root=(1.0, 15.5), near_foot=(-9.0, 9.0, -70), far_foot=(-5.0, 4.6, -50), near_arm=(150, 160), far_arm=(135, 150), face='grit'),
        dict(pitch=84, head_pitch=50, root=(1.0, 7.0), near_foot=(-12.0, 6.0, -90), far_foot=(-11.0, 9.0, -100), near_arm=(165, 172), far_arm=(150, 165), face='grit'),
    ][i]


def celebrate(i):
    return bare(anims.celebrate(i))


def sad(i):
    return dict(pitch=16, head_pitch=24, root=(0, 12.6 - 0.3 * i), near_foot=(1.0, 2.4, 0), far_foot=(-1.5, 2.4, 0), near_arm=(6, 10), far_arm=(4, 10), face='sad')


def whistle(i):
    """The referee: whistle to the lips, then the arm to the centre."""
    return [
        dict(body_yaw=50, head_yaw=58, near_arm=[(0, 23, 6.0), (4.0, 20.0, 8.4), (9.6, 26.0, 2.4)], far_arm=(0, 10)),
        dict(body_yaw=50, head_yaw=58, near_arm=[(0, 23, 6.0), (4.0, 20.0, 8.4), (9.6, 26.0, 2.4)], far_arm=(95, 95)),
    ][i]


def cup(i):
    """The cup over his head, up and down on his toes. The cup itself is a picture of its own."""
    up = (0, 3.0, 5.0, 2.0)[i]
    fold = up * 0.6
    return dict(body_yaw=62, head_yaw=66, pitch=0, root=(0, 13.3 + up), near_foot=(1.5 + fold * 0.4, 2.4 + up * 0.9, -14 * (up > 0)), far_foot=(-1.8 - fold, 2.4 + up * 0.8, -20 * (up > 0)), stance=4.2,
                near_arm=[(0, 23.4, 6.0), (1.0, 33.0, 13.6), (3.0, 45.5, 8.0)], far_arm=[(0, 23.4, -6.0), (1.0, 33.0, -13.6), (3.0, 45.5, -8.0)], face='grin' if i in (1, 2) else 'smile')


def show(i):
    """Look at that: an arm out in front of him."""
    return dict(body_yaw=40, head_yaw=50, root=(0, 13.3 - 0.2 * i), near_foot=(2.2, 2.4, 0), far_foot=(-2.2, 2.4, 0), near_arm=[(0, 23, 6.0), (6.0, 24.0, 9.0), (14.5, 27.0 + 1.5 * i, 8.0)], far_arm=(-10, 30))


def write(i):
    """Leaning over a table with a pen."""
    return dict(body_yaw=24, head_yaw=44, pitch=20, head_pitch=22, root=(-1, 13.0), near_foot=(1.6, 2.4, 0), far_foot=(-3.4, 2.4, 0), near_arm=(34 + 4 * (i % 2), 78 + 8 * (i % 2)), far_arm=(20, 70), face='smile')


STAGE = {'cup': (4, cup, 110), 'show': (2, show, 400), 'write': (2, write, 160)}
TURNED = ('idle', 'run', 'sprint', 'carry', 'dash', 'hold', 'trap', 'cut', 'drag', 'flick', 'shoot', 'poke')     # drawn in all five turns (cast.TURN): the rest are only ever seen from the side
ANIMS = {   # frames, pose, milliseconds
    'idle': (4, idle, 220), 'run': (8, run, 85), 'sprint': (8, sprint, 65),
    'carry': (8, carry, 72), 'dash': (8, dash, 62), 'hold': (2, hold, 420), 'trap': (2, trap, 90), 'cut': (3, cut, 75), 'drag': (4, drag, 72),
    'flick': (4, flick, 80), 'shoot': (5, shoot, 70), 'volley': (4, volley, 75), 'bike': (7, bike, 75),
    'head': (3, head, 90), 'chest': (2, chest, 110), 'tackle': (4, tackle, 90), 'poke': (3, poke, 70), 'mark': (2, mark, 260),
    'fall': (3, fall, 120), 'save': (3, save, 100), 'celebrate': (6, celebrate, 95), 'sad': (2, sad, 400),
}
REF_ANIMS = {'idle': (4, idle, 220), 'run': (8, run, 85), 'whistle': (2, whistle, 300)}
