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
W, H = 240, 176
WORDS = {'en': 'PLAY FREE IN YOUR BROWSER', 'pt': 'JOGUE GR\u00c1TIS NO NAVEGADOR', 'fr': 'JOUE GRATUITEMENT EN LIGNE'}


def photo(k):
    """Where the run ended: the first round, the quarter-final, the semi-final, the final, or with the cup."""
    if k == 4:
        men = [M('adorninho', 'vultures', 250, 176, 'cup', 2), M('tranca', 'vultures', 205, 168, 'celebrate', 2, z=5), M('disco', 'foxes', 292, 170, 'celebrate', 4, -1), M('vovo', 'whales', 170, 180, 'celebrate', 1),
               M('jujuba', 'dolphins', 328, 182, 'celebrate', 3, -1, z=4), M('jamanta', 'porks', 224, 146, 'celebrate', 0), M('seuze', 'lions', 270, 146, 'celebrate', 5, -1), M('surfista', 'capes', 182, 142, 'celebrate', 3), M('nina', 'hawks', 314, 144, 'celebrate', 2, -1, z=3)]

        def cup(im):
            x, y = S.A.to_view(250, 176, 130)
            screens.cup(im, int(x) + 1, int(y) - 76)
        return S.draw(130, 1.4, men, None, 1.0, RED, None, mood='night', joy=True, ad='led', over=cup).crop((0, 40, W, 40 + H))
    cam, men, ball, seats, mood, ad = (
        (225, [M('adorninho', 'vultures', 318, 168, 'dash@df', 2), M('menina', 'porks', 402, 150, 'run', 3, -1)], B(334, 172, 0, 2), 0.13, 'noon', 'painted'),
        (232, [M('adorninho', 'vultures', 320, 166, 'volley', 2), M('jamanta', 'capes', 412, 150, 'mark', 0, -1)], B(340, 166, 17, 3), 0.40, 'noon', 'calcadao'),
        (240, [M('adorninho', 'vultures', 340, 160, 'bike', 3), M('salvavidas', 'whales', 446, 150, 'save', 1, -1)], B(366, 160, 44, 1), 0.72, 'sunset', 'sunset'),
        (240, [M('adorninho', 'vultures', 350, 166, 'shoot', 3), M('tranca', 'vultures', 300, 146, 'run', 3), M('tanque', 'lions', 446, 146, 'save', 1, -1)], B(392, 158, 24, 1), 1.0, 'night', 'led'))[k]
    return S.draw(cam, 1.4, men, ball, seats, RED, None, mood=mood, ad=ad).crop((0, 46, W, 46 + H))


def key_art(lang):
    """1200 by 630 for a link preview: the bicycle kick at sunset under the title, three times its size."""
    men = [M('adorninho', 'vultures', 300, 176, 'bike', 3), M('tranca', 'vultures', 236, 158, 'celebrate', 2, z=4), M('jamanta', 'porks', 384, 164, 'save', 1, -1)]
    left = S.draw(80, 1.4, men, B(326, 176, 48, 1), 0.72, RED, None, mood='sunset', ad='painted')
    right = S.draw(240, 1.4, men, B(326, 176, 48, 1), 0.72, RED, None, mood='sunset', ad='painted')
    art = Image.new('RGBA', (400, 240))
    art.paste(left, (0, 0)), art.paste(right, (160, 0))
    art = art.crop((0, 24, 400, 234))
    logo = Image.open(os.path.join(cast.HERE, '..', '..', 'public', 'assets', 'scenery', 'title-%s.png' % lang)).convert('RGBA')
    S.shade(art, 0.12)
    band = Image.new('RGBA', (400, 18), (26, 12, 48, 216))
    art.alpha_composite(band, (0, 58)), art.alpha_composite(logo, (200 - logo.width // 2, 6))
    art.alpha_composite(band, (0, 192)), text(art, 200, 197, WORDS[lang], S.YEL, 'arcade', shadow=S.INK, center=True)
    return art.resize((1200, 630), Image.NEAREST)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    board = Image.new('RGBA', (1200, 176 + 210))
    for k in range(5):
        im = photo(k)
        im.convert('RGB').quantize(128, dither=0).save(os.path.join(OUT, 'photo-%d.png' % k), optimize=True)
        board.paste(im, (240 * k, 0))
    for i, lang in enumerate(('en', 'pt', 'fr')):
        im = key_art(lang)
        im.convert('RGB').quantize(128, dither=0).save(os.path.join(OUT, 'key-art-%s.png' % lang), optimize=True)
        board.paste(im.resize((400, 210), 0), (400 * i, 176))
    if len(sys.argv) > 1:
        board.save(sys.argv[1])
