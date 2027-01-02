"""What a shared link or picture shows: the key art, and the photographs on the postcards.

    python3 tools/art/share.py [board.png]

Adorninho is in the Vultures' kit in all of them, whichever club the player picked: a postcard has the
player's crest beside the photograph.
"""
import os
import sys

from PIL import Image

import cast
import scene as S
import screens
from paint import text   # noqa: E402

OUT = os.path.join(cast.HERE, '..', '..', 'public', 'assets', 'share')
M, B = S.Man, S.Ball
RED = ('#d8202c', '#26263a')
# A photograph is taken from near: people fill half of it. The cup needs room for nine.
NEAR, GROUP = (120, 88), (160, 117)
WORDS = {'en': 'PLAY FREE IN YOUR BROWSER', 'pt': 'JOGUE GR\u00c1TIS NO NAVEGADOR', 'fr': 'JOUE GRATUITEMENT EN LIGNE'}


def photo(k):
    """Where the run ended: the first round, the quarter-final, the semi-final, the final, or with the cup."""
    if k == 4:
        men = [M('adorninho', 'vultures', 250, 176, 'cup', 2), M('tranca', 'vultures', 218, 168, 'celebrate', 2, z=5), M('disco', 'foxes', 283, 170, 'celebrate', 4, -1), M('vovo', 'whales', 193, 180, 'celebrate', 1),
               M('jujuba', 'dolphins', 312, 182, 'celebrate', 3, -1, z=4), M('jamanta', 'porks', 229, 146, 'celebrate', 0), M('seuze', 'lions', 268, 146, 'celebrate', 5, -1), M('surfista', 'capes', 200, 142, 'celebrate', 3), M('nina', 'hawks', 300, 144, 'celebrate', 2, -1, z=3)]

        def cup(im):
            x, y = S.A.to_view(250, 176, 130)
            screens.cup(im, int(x) + 1, int(y) - 76)
        return S.draw(130, 1.4, men, None, 1.0, RED, None, mood='night', joy=True, ad='led', over=cup).crop((40, 78, 40 + GROUP[0], 78 + GROUP[1]))
    # They play right under the boards, so that the stand and the address are in the picture too.
    mid, men, ball, seats, mood, ad = (
        (392, [M('adorninho', 'vultures', 366, 136, 'dash@df', 2), M('menina', 'porks', 422, 128, 'run', 3, -1)], B(383, 140, 0, 2), 0.13, 'noon', 'painted'),
        (398, [M('adorninho', 'vultures', 370, 136, 'volley', 2), M('jamanta', 'capes', 430, 128, 'mark', 0, -1)], B(391, 136, 17, 3), 0.40, 'noon', 'calcadao'),
        (394, [M('adorninho', 'vultures', 368, 136, 'bike', 3), M('salvavidas', 'whales', 426, 128, 'save', 1, -1)], B(394, 136, 40, 1), 0.72, 'sunset', 'sunset'),
        (392, [M('adorninho', 'vultures', 378, 138, 'shoot', 3), M('tranca', 'vultures', 352, 122, 'run', 3), M('tanque', 'lions', 432, 128, 'save', 1, -1)], B(402, 134, 20, 1), 1.0, 'night', 'led'))[k]
    cam = mid - 120
    x = int(S.A.to_view(mid, 132, cam)[0]) - NEAR[0] // 2
    return S.draw(cam, 1.4, men, ball, seats, RED, None, mood=mood, ad=ad).crop((x, 54, x + NEAR[0], 54 + NEAR[1]))


def key_art(lang):
    """1200 by 630 for a link preview: the bicycle kick at sunset, six times its size, under the title at three times."""
    men = [M('adorninho', 'vultures', 318, 179, 'bike', 3), M('tranca', 'vultures', 266, 178, 'celebrate', 2, z=2), M('jamanta', 'porks', 378, 174, 'save', 1, -1)]
    x = int(S.A.to_view(322, 166, 200)[0]) - 100
    art = S.draw(200, 1.4, men, B(344, 179, 42, 1), 0.72, RED, None, mood='sunset', ad='painted').crop((x, 84, x + 200, 189)).resize((1200, 630), Image.NEAREST)
    logo = Image.open(os.path.join(cast.HERE, '..', '..', 'public', 'assets', 'scenery', 'title-%s.png' % lang)).convert('RGBA')
    top = Image.new('RGBA', (400, 210))
    band = Image.new('RGBA', (400, 18), (26, 12, 48, 216))
    top.alpha_composite(band, (0, 54)), top.alpha_composite(logo, (200 - logo.width // 2, 2))
    top.alpha_composite(band, (0, 192)), text(top, 200, 197, WORDS[lang], S.YEL, 'arcade', shadow=S.INK, center=True)
    art.alpha_composite(top.resize((1200, 630), Image.NEAREST))
    return art


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    board = Image.new('RGBA', (1200, 120 + 210))
    for k in range(5):
        im = photo(k)
        im.convert('RGB').quantize(128, dither=0).save(os.path.join(OUT, 'photo-%d.png' % k), optimize=True)
        board.paste(im, (165 * k, 0))
    for i, lang in enumerate(('en', 'pt', 'fr')):
        im = key_art(lang)
        im.convert('RGB').quantize(128, dither=0).save(os.path.join(OUT, 'key-art-%s.png' % lang), optimize=True)
        board.paste(im.resize((400, 210), 0), (400 * i, 120))
    if len(sys.argv) > 1:
        board.save(sys.argv[1])
