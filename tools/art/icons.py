"""The game's icons: the tab, the phone's home screen and the installed app. Adorninho wears the
Vultures' shirt and strikes the ball, with the sun going down behind him.

    python3 icons.py          writes them into public/
"""
import math
import os

from PIL import Image, ImageDraw

import cast
import pitch as A

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')


def ground(n):
    """Sky with rays, a strip of sea and the sand, n pixels square."""
    im = Image.new('RGBA', (n, n))
    px = im.load()
    sun, sea, sand = (n * 0.5, n * 0.5), round(n * 0.6), round(n * 0.7)
    for y in range(n):
        for x in range(n):
            d = math.hypot(x - sun[0], y - sun[1])
            ray = int((math.degrees(math.atan2(y - sun[1], x - sun[0])) + 367.5) // 15) % 2
            if y < sea:
                c = (255, 244, 176) if d < n * 0.3 else (255, 200, 72) if ray else (255, 160, 48)
            elif y < sand:
                c = (255, 255, 255) if y == sand - 1 and (x // 3) % 3 else (28, 150, 200) if y < sea + 3 else (60, 190, 214)
            else:
                c = (238, 200, 134) if (x * 7 + y * 13) % 23 else (222, 178, 110)
            px[x, y] = c + (255,)
    return im


def app(n=64):
    im = ground(n)
    him = cast.frame('adorninho', 'vultures', 'volley', 2)
    him = him.crop(him.getbbox())
    x, y = (n - him.width) // 2 - 5, (n + 48) // 2 - him.height + 3
    ImageDraw.Draw(im).ellipse([x + 10, y + him.height - 4, x + him.width + 2, y + him.height + 1], fill=(196, 150, 92, 255))
    im.alpha_composite(him, (x, y))
    ball = A.ball(1)
    im.alpha_composite(ball, (x + him.width - 1, y + him.height - 33))
    return im


def tab():
    """Only his head and the ball: a tab is sixteen pixels wide."""
    im = Image.new('RGBA', (32, 32))
    him = cast.frame('adorninho', 'vultures', 'idle@df', 0)
    him = him.crop(him.getbbox())
    ImageDraw.Draw(im).ellipse([0, 0, 31, 31], fill=(255, 190, 60, 255), outline=(20, 12, 44, 255))
    im.alpha_composite(him.crop((0, 0, him.width, 26)), ((32 - him.width) // 2 - 1, 3))
    im.alpha_composite(A.ball(1), (20, 20))
    return im


if __name__ == '__main__':
    small, wide = app(64), app(84)
    for name, im, size in (('icon-512', small, 512), ('icon-192', small, 192), ('apple-touch-icon', small, 180), ('icon-maskable-512', wide, 512), ('favicon', tab(), 64)):
        k = -(-size // im.width)
        big = im.resize((im.width * k, im.height * k), Image.NEAREST)
        (big if big.width == size else big.resize((size, size), Image.LANCZOS)).save(os.path.join(OUT, name + '.png'), optimize=True)
