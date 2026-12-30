import { readFileSync } from 'node:fs';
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
    expect(size('scenery/sand.png')[0]).toBe(crowd.w);
  });
});
