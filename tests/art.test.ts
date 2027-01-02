import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { POWERS } from '../src/game/powers';
import { MOVES, REF_MOVES, TURNED } from '../src/game/moves';
import { BOARDS, PEOPLE } from '../src/game/squads';
import { CLUBS, standOf } from '../src/game/clubs';
import { STICKERS, STICKER_COLUMNS, STICKER_SIDE } from '../src/game/stickers';
import { LANGS } from '../src/game/lang';
import wardrobe from '../src/game/wardrobe.json';
import { SCENERY } from '../src/views/scenery';
import { PITCH } from '../src/tuning';

const root = new URL('../public/assets/', import.meta.url);
const sheets = JSON.parse(readFileSync(new URL('people/people.json', root), 'utf8'));
/** Width and height out of a PNG's header. */
const size = (file: string): [number, number] => {
  const b = readFileSync(new URL(file, root));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

/** Every colour in a part of a PNG of 8-bit RGBA, between two columns. */
const coloursOf = (file: string, from: number, to: number): Set<string> => {
  const b = readFileSync(new URL(file, root));
  expect([b[24], b[25], b[28]]).toEqual([8, 6, 0]);
  const parts: Buffer[] = [];
  for (let i = 8; i < b.length; i += b.readUInt32BE(i) + 12) if (b.toString('latin1', i + 4, i + 8) === 'IDAT') parts.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
  const raw = inflateSync(Buffer.concat(parts));
  const [w, h] = size(file);
  const row = w * 4;
  const px = Buffer.alloc(row * h);
  const out = new Set<string>();
  for (let y = 0; y < h; y++) {
    const kind = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x < 4 ? 0 : px[y * row + x - 4]!;
      const up = y ? px[(y - 1) * row + x]! : 0;
      const corner = x < 4 || !y ? 0 : px[(y - 1) * row + x - 4]!;
      const [p, q, r] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
      const guess = [0, left, up, (left + up) >> 1, p <= q && p <= r ? left : q <= r ? up : corner][kind!]!;
      px[y * row + x] = raw[y * (row + 1) + 1 + x]! + guess;
    }
  }
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] && (i / 4) % w >= from && (i / 4) % w < to) out.add(px.toString('hex', i, i + 4));
  return out;
};

describe('the crests', () => {
  it('are flat, in the two or three colours of the shirt', () => {
    CLUBS.forEach((c, i) => {
      for (const n of [15, 30, 44]) {
        const seen = coloursOf(`sprites/crests-${n}.png`, i * n, i * n + n);
        expect(seen.size, c).toBeLessThanOrEqual(3);
        // The black of a shirt is a shade darker on the crest than it is in the stand.
        const main = standOf(c).map((h) => `${(h === '#2a2a3a' ? '#16161f' : h).slice(1)}ff`);
        for (const m of main) expect(seen.has(m), `${c} ${m}`).toBe(true);
      }
    });
  });
});

describe('the pictures the game loads', () => {
  it('has every move the game plays, as long as the game thinks it is', () => {
    for (const [sheet, moves] of [[sheets.player, MOVES], [sheets.referee, REF_MOVES]] as const) {
      for (const [name, m] of Object.entries(moves)) {
        const ways = TURNED.has(name) ? ['', '@df', '@f', '@db', '@b'] : [''];
        for (const w of ways) expect(sheet[name + w], name + w).toMatchObject({ n: m.n, ms: m.ms });
      }
    }
  });
  it('has a sheet for each person that holds every frame', () => {
    const last = Math.max(...Object.values(sheets.player as Record<string, { at: number; n: number }>).map((m) => m.at + m.n));
    for (const p of ['adorninho', ...PEOPLE]) {
      const [w, h] = size(`people/${p}.png`);
      expect(w).toBe(sheets.cols * sheets.w);
      expect((h / sheets.h) * sheets.cols).toBeGreaterThanOrEqual(last);
    }
  });
  it('has everybody on the small sheet, and Adorninho in his own shirt', () => {
    const e = sheets.everybody;
    expect(e.order.toSorted()).toEqual(['adorninho', ...PEOPLE].toSorted());
    expect(size('people/everybody.png')).toEqual([e.cols * sheets.w, e.order.length * sheets.h]);
    for (const k of ['idle', 'idle@db', 'carry', 'hold', 'flick', 'head', 'chest', 'bike', 'celebrate', 'show', 'write']) expect(sheets.own[k], k).toBeDefined();
    expect(sheets.stage.cup.n).toBe(4);
  });
  it('knows which colour of a kit every pattern has in every place', () => {
    for (const r of sheets.regions as string[]) expect(r === 's' || (r.length === wardrobe.patterns.length && /^[012]+$/.test(r)), r).toBe(true);
  });
  it('has a picture for every sticker, every postcard and every language', () => {
    expect(size('sprites/stickers.png')).toEqual([STICKER_SIDE * STICKER_COLUMNS, STICKER_SIDE * Math.ceil(STICKERS.length / STICKER_COLUMNS)]);
    // Cropped so that a whole number of the card's pixels makes one of the picture's: eight, and six for the group with the cup.
    for (let i = 0; i <= 4; i++) expect(size(`share/photo-${i}.png`)).toEqual(i < 4 ? [120, 88] : [160, 117]);
    for (const l of LANGS) expect(size(`share/key-art-${l}.png`)).toEqual([1200, 630]);
  });
  it('has an icon for the tab, the home screen and the installed app', () => {
    const m = JSON.parse(readFileSync(new URL('../manifest.webmanifest', root), 'utf8'));
    for (const i of m.icons) expect(size(`../${i.src}`).join('x')).toBe(i.sizes);
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    expect(size('../apple-touch-icon.png')).toEqual([180, 180]);
  });
  it('has a row for everything that turns up on the sand, and both special balls', () => {
    expect(size('sprites/things.png')).toEqual([26 * 4, 26 * POWERS.length]);
    expect(size('sprites/thing-icons.png')).toEqual([14 * POWERS.length, 14]);
    for (const k of ['meteor', 'frost']) expect(size(`sprites/ball-${k}.png`)).toEqual([14 * 8, 14]);
  });
  it('has the stand, the boards and the sand in the sizes the arena expects', () => {
    const { crowd, boards, goal, off } = SCENERY;
    expect(crowd.w).toBe(PITCH.length + off * 2);
    for (const k of ['crowd', 'crowd-goal']) for (const n of [0, 1, 2, 3]) expect(size(`scenery/${k}-${n}.png`)).toEqual([crowd.w, crowd.h * crowd.frames]);
    expect(size('scenery/boards.png')).toEqual([boards.w, boards.h * BOARDS.reduce((n, b) => n + boards.rows[b], 0)]);
    expect(size('scenery/goal-left-back.png')).toEqual([goal.w * 10, goal.h]);
    for (const side of ['left', 'right']) for (const part of ['top', 'front']) expect(size(`scenery/goal-${side}-${part}.png`)).toEqual([goal.w, goal.h]);
    expect(size('scenery/sand.png')[0]).toBe(crowd.w);
  });
});
