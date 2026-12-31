import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { POWERS } from '../src/game/powers';
import { MOVES, REF_MOVES, TURNED } from '../src/game/moves';
import { BOARDS, ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';
import { SCENERY } from '../src/views/scenery';
import { PITCH } from '../src/tuning';

const root = new URL('../public/assets/', import.meta.url);
const sheets = JSON.parse(readFileSync(new URL('sprites/people.json', root), 'utf8'));
/** Width and height out of a PNG's header. */
const size = (file: string): [number, number] => {
  const b = readFileSync(new URL(file, root));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

/** Every colour in a PNG of 8-bit RGBA, as the exporter saves the small ones. */
const coloursOf = (file: string): Set<string> => {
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
  for (let i = 0; i < px.length; i += 4) if (px[i + 3]) out.add(px.toString('hex', i, i + 4));
  return out;
};

describe('the crests', () => {
  it('are in the colours of the shirt and in no other', () => {
    for (const [id, shirt] of [['vultures', ['d8202cff', '16161fff']], ['porks', ['138a45ff', 'ffffffff']]] as const) {
      for (const k of ['crest', 'crest-big']) expect([...coloursOf(`sprites/${k}-${id}.png`)].toSorted()).toEqual([...shirt].toSorted());
    }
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
    for (const p of [ADORNINHO, TRANCA, BIA, JAMANTA]) {
      const [w, h] = size(`sprites/${p.id}.png`);
      expect(w).toBe(sheets.cols * sheets.w);
      expect((h / sheets.h) * sheets.cols).toBeGreaterThanOrEqual(last);
    }
  });
  it('has a row for everything that turns up on the sand, and both special balls', () => {
    expect(size('sprites/things.png')).toEqual([26 * 4, 26 * POWERS.length]);
    expect(size('sprites/thing-icons.png')).toEqual([14 * POWERS.length, 14]);
    for (const k of ['meteor', 'frost']) expect(size(`sprites/ball-${k}.png`)).toEqual([14 * 8, 14]);
  });
  it('has the stand, the boards and the sand in the sizes the arena expects', () => {
    const { crowd, boards, goal, off } = SCENERY;
    expect(crowd.w).toBe(PITCH.length + off * 2);
    for (const k of ['crowd', 'crowd-goal']) expect(size(`scenery/${k}.png`)).toEqual([crowd.w, crowd.h * crowd.frames]);
    expect(size('scenery/boards.png')).toEqual([boards.w, boards.h * BOARDS.reduce((n, b) => n + boards.rows[b], 0)]);
    expect(size('scenery/goal-left-back.png')).toEqual([goal.w * 10, goal.h]);
    for (const side of ['left', 'right']) for (const part of ['top', 'front']) expect(size(`scenery/goal-${side}-${part}.png`)).toEqual([goal.w, goal.h]);
    expect(size('scenery/sand.png')[0]).toBe(crowd.w);
  });
});
