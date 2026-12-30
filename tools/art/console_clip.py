"""One play inside the whole console, its buttons going down as they are pressed.

    python3 tools/art/console_clip.py BEFORE AFTER OUT.gif [clip]

BEFORE and AFTER are folders console_shots.cjs wrote its `frame` pictures to, with the displays as they are before and after the goal.
"""
import os
import sys

from PIL import Image

import clips

before, after, out = sys.argv[1:4]
shots, ims = clips.render(sys.argv[4] if len(sys.argv) > 4 else 'goal', bar=False)
base = {(k, c): Image.open(os.path.join(d, 'frame-%s.png' % c)).convert('RGB') for k, d in ((0, before), (1, after)) for c in ('none', 'blue', 'yellow', 'green')}
frames, scored = [], False
for s, im in zip(shots, ims):
    scored = scored or bool(s['big'])
    f = base[int(scored), s['pressed'][0] if s['pressed'] else 'none'].copy()
    f.paste(im.convert('RGB').resize((480, 480), Image.NEAREST), (30, 168))
    frames.append(f)
clips.save_gif(frames, out, scale=1, colours=250)
