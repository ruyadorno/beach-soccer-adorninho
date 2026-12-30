"""One frame of one person in one club's kit, kept on disk once it has been rendered."""
import hashlib
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FUGA = os.environ.get('FUGA', os.path.join(HERE, '..', '..', '..', 'fuga-de-adorninho'))
sys.path.insert(1, os.path.join(FUGA, 'tools', 'art'))
import clubs      # noqa: E402
import figure     # noqa: E402
import people     # noqa: E402
import soccer_anims as SA   # noqa: E402

CACHE = os.path.join(HERE, '.cache')
W, H, FEET = figure.W, figure.H, figure.FEET_ROW
_mem = {}


# The way somebody is turned, on top of any move: 'run@df' is the run, coming half toward the viewer.
# Body and head, in degrees: 0 is the plain profile, 90 faces us, -90 has his back to us.
TURN = {'df': (62, 74), 'f': (90, 90), 'db': (-50, -44), 'b': (-90, -90)}


def pose_of(who, club, anim, i):
    anim, _, turn = anim.partition('@')
    assert not (who == 'adorninho' and club == 'roosters'), 'Adorninho is never drawn in the Roosters kit: dress somebody else'
    table = SA.REF_ANIMS if who == 'apito' else SA.ANIMS
    n, fn, _ = table[anim]
    base = people.looks(who)
    k = clubs.kit('referee' if who == 'apito' else club)
    p = dict(base)
    acting = fn(i % n)
    keep = p.get('face')
    p.update(acting)
    if turn:
        p['body_yaw'], p['head_yaw'] = TURN[turn]
    if keep and acting.get('face', 'smile') == 'smile':
        p['face'] = keep
    p['mats'] = dict(base.get('mats', {}), **k['mats'])
    p['pattern'], p['trim'] = k['pattern'], k['trim']
    if base.get('hair') == 'pony':
        p['swing'] = [0, 1.2, 2.0, 0.8][i % 4] if anim in ('run', 'sprint', 'carry', 'up', 'down') else 0
    return p


def path_of(pose):
    src = open(os.path.join(HERE, 'figure.py')).read() + open(os.path.join(HERE, 'sdf.py')).read()
    key = hashlib.sha1((hashlib.sha1(src.encode()).hexdigest() + json.dumps(pose, sort_keys=True)).encode()).hexdigest()
    return os.path.join(CACHE, key + '.png')


def _render(pose):
    path = path_of(pose)
    if not os.path.exists(path):
        im = figure.sprite('kit', pose)
        tmp = path + '.%d' % os.getpid()
        im.save(tmp, 'PNG')
        os.replace(tmp, path)
    return path


def warm(jobs):
    """Renders many frames at once: jobs are (who, club, anim, frame)."""
    os.makedirs(CACHE, exist_ok=True)
    poses = [pose_of(*j) for j in jobs]
    todo = [p for p in poses if not os.path.exists(path_of(p))]
    if todo:
        with ProcessPoolExecutor(4) as ex:
            list(ex.map(_render, todo))
    return len(todo)


def frame(who, club, anim, i=0, flip=False):
    k = (who, club, anim, i, flip)
    if k not in _mem:
        os.makedirs(CACHE, exist_ok=True)
        im = Image.open(_render(pose_of(who, club, anim, i))).convert('RGBA')
        _mem[k] = im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
    return _mem[k]
