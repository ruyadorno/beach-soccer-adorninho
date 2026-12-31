"""People in no colours yet, so that one sheet a person does for all sixteen clubs.

A pixel of the jersey or the shorts says where on the kit it is and how light, and nothing about
colour. The game paints the club in when a match begins (`src/game/dye.ts`), and `dye` here does the
same for the pictures these tools make.

In a frame off the renderer such a pixel is not quite opaque (alpha 254), with the region in red and green
and the light in blue. In the game's sheets it is opaque, with a blue of 255, the region's row in red and
the light in green: `pack` turns one into the other.
"""
import numpy as np
from PIL import Image

import clubs

SHORTS = 60000
GAMMA = (1.0, 0.85, 1.0)        # of the colours A, B and C, and the shorts go with B: as figure.build has them
TONES = 5
CUTS = sorted({round((i / (TONES - 0.001)) ** (1 / g), 6) for i in range(1, TONES) for g in (1.0, 0.85)})


def tone(band, gamma):
    lo = CUTS[band - 1] if band else 0
    hi = CUTS[band] if band < len(CUTS) else 1
    return min(TONES - 1, int(((lo + hi) / 2) ** gamma * (TONES - 0.001)))


def mark(im, S, matpx, trace):
    a = np.array(im)
    ja, sh = S.matnames.index('jA'), S.matnames.index('sh')
    for j in range(a.shape[0]):
        for i in range(a.shape[1]):
            kind, y, x = trace[j, i]
            if not kind:
                y, x = j, i
            m = matpx[y, x]
            if m not in (ja, sh) or not a[j, i, 3]:
                continue
            reg = SHORTS if m == sh else int(S.region[y, x])
            band = int(np.searchsorted(CUTS, S.lit[y, x], side='right'))
            a[j, i] = (reg >> 8, reg & 255, (0 if kind == 2 else band) + 16 * kind, 254)
    return Image.fromarray(a, 'RGBA').copy()


def letter(reg, pattern, n):
    return reg // 3 ** (n - 1 - pattern) % 3


def colour(ramp, band, kind, gamma):
    c = [np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) for h in ramp]
    line = c[0] * 0.55
    lit = c[tone(band, gamma)]
    return line if kind == 2 else lit * 0.45 + line * 0.55 if kind == 1 else lit


def dye(im, club, away=False):
    """A frame off the renderer, dressed for a club."""
    from figure import PATTERNS
    k = clubs.kit(club, away)
    pat, ramps = PATTERNS.index(k['pattern']), [k['mats'][q] for q in ('jA', 'jB', 'jC', 'sh')]
    a = np.array(im.convert('RGBA'))
    on = a[..., 3] == 254
    codes = (a[..., 0].astype(int) << 16) + (a[..., 1].astype(int) << 8) + a[..., 2]
    for c in np.unique(codes[on]):
        reg, low = int(c) >> 8, int(c) & 255
        q = 3 if reg == SHORTS else letter(reg, pat, len(PATTERNS))
        a[on & (codes == c)] = np.append(colour(ramps[q], low & 15, low >> 4, 0.85 if q in (1, 3) else 1.0), 255).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def pack(im, rows):
    """For the game's sheets. `rows` lists the regions met so far, and grows. Every 256 of them take the next 64 greens."""
    a = np.array(im.convert('RGBA'))
    on = a[..., 3] == 254
    assert not ((a[..., 2] == 255) & (a[..., 1] < 192) & (a[..., 3] == 255)).any(), 'a colour that would be taken for a kit'
    reg = (a[..., 0].astype(int) << 8) + a[..., 1]
    for r in np.unique(reg[on]):
        if int(r) not in rows:
            rows.append(int(r))
        here = on & (reg == r)
        page, row = divmod(rows.index(int(r)), 256)
        a[here, 0], a[here, 1] = row, a[here, 2] + 64 * page
    a[on, 2], a[on, 3] = 255, 255
    return Image.fromarray(a, 'RGBA')
