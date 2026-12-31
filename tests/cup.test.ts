import { describe, expect, it } from 'vitest';
import { ALIKE, CLUBS, apart, kitsFor } from '../src/game/clubs';
import { type Cup, field, isChampion, isIn, newCup, played, readCup, rivalOf, roundOf, wonBy } from '../src/game/cup';
import { addScore, cleanBoard } from '../src/game/leaderboard';
import { dareUrl, parseDare, points, reachedBy, road, runText } from '../src/game/share';
import { PEOPLE } from '../src/game/squads';
import { addStickers, countStickers, earnedBy } from '../src/game/stickers';

const win = (c: Cup): Cup => played(c, { score: [3, 1] }, 5000);

describe('the cup', () => {
  it('deals the thirty others out to fifteen clubs, two each and nobody twice', () => {
    for (let seed = 0; seed < 30; seed++) {
      const c = newCup('lions', 'vovo', seed);
      expect([...c.draw].toSorted()).toEqual([...CLUBS].toSorted());
      const all = Object.values(c.pairs).flat();
      expect(Object.keys(c.pairs)).toHaveLength(15);
      expect(new Set([...all, 'vovo']).size).toBe(PEOPLE.length);
      expect(all).toHaveLength(30);
    }
  });
  it('is the same for the same seed', () => expect(newCup('foxes', 'sol', 7)).toEqual(newCup('foxes', 'sol', 7)));
  it('goes from sixteen to one in four wins, and meets another club every time', () => {
    let c = newCup('dolphins', 'duda', 11);
    const met = new Set<string>();
    for (let r = 0; r < 4; r++) {
      expect(roundOf(c)).toBe(r);
      expect(field(c, r)).toHaveLength(16 >> r);
      expect(reachedBy(c)).toBe(r === 0 ? 0 : r - 1);
      met.add(rivalOf(c));
      c = win(c);
      expect(isIn(c)).toBe(true);
    }
    expect(met.size).toBe(4);
    expect(isChampion(c)).toBe(true);
    expect(reachedBy(c)).toBe(4);
    expect(c.points).toBe(20000);
    expect(c.goals).toEqual([12, 4]);
    expect(earnedBy(c).toSorted()).toEqual(['cup', 'final', 'quarter', 'semi']);
  });
  it('ends with a defeat, on penalties too', () => {
    for (const r of [{ score: [1, 2] as [number, number] }, { score: [2, 2] as [number, number], pens: [1, 3] as [number, number] }]) {
      const c = played(win(newCup('hawks', 'nina', 3)), r, 1000);
      expect(isIn(c)).toBe(false);
      expect(isChampion(c)).toBe(false);
      expect(reachedBy(c)).toBe(1);
    }
    expect(wonBy({ score: [1, 1], pens: [3, 2] })).toBe(0);
  });
  it('comes back from storage as it went, and a broken one does not', () => {
    const c = win(newCup('whales', 'pipa', 5));
    expect(readCup(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(readCup({ ...c, draw: c.draw.slice(1) })).toBeUndefined();
    expect(readCup({ ...c, mate: 'nobody' })).toBeUndefined();
    expect(readCup(null)).toBeUndefined();
    expect(readCup(played(c, { score: [0, 1] }, 0))).toBeUndefined();
  });
});

describe('the kits', () => {
  it('are never mixed up on the sand, whoever meets whom', () => {
    for (const a of CLUBS) for (const b of CLUBS) if (a !== b) expect(apart(...kitsFor(a, b)), `${a} ${b}`).toBeGreaterThan(ALIKE * 0.75);
  });
});

describe('sharing', () => {
  const run = { name: 'RUY', score: 48200, club: 'foxes', reached: 2 } as const;
  it('carries a dare in the link, and reads only a good one', () => {
    const url = new URL(dareUrl('https://example.com/', run));
    expect(parseDare(url.search)).toEqual({ name: 'RUY', score: 48200 });
    for (const bad of ['', '?beat=1', '?beat=x&by=RUY', '?beat=5&by=ruy', '?beat=0&by=RUY', '?beat=9999999&by=RUY']) expect(parseDare(bad), bad).toBeUndefined();
  });
  it('shows the road of the cup', () => {
    expect([0, 2, 4].map(road)).toEqual(['⚽❌⬜⬜⬜', '⚽✅✅❌⬜', '⚽✅✅✅✅🏆']);
    const text = runText(run, 'https://example.com/', { name: 'BIA', score: 9 });
    expect(text).toContain('48,200');
    expect(text).toContain('The Foxes');
    expect(text).toContain('BIA');
    expect(text).not.toMatch(/\{\w+\}/);
    expect(points(1234567, '.')).toBe('1.234.567');
  });
});

describe('the ranking and the album', () => {
  const e = (score: number): Parameters<typeof addScore>[1] => ({ name: 'ABC', score, date: '2026-12-31', club: 'lions', reached: 1 });
  it('puts a run in its place, and drops what is not one', () => {
    const { board, rank } = addScore([e(5000), e(3000)], e(3000));
    expect(rank).toBe(3);
    expect(board).toHaveLength(3);
    expect(cleanBoard([e(1), { name: 'abc' }, { ...e(2), club: 'none' }, { ...e(3), reached: 9 }, e(9)]).map((x) => x.score)).toEqual([9, 1]);
  });
  it('gives a sticker once', () => {
    const one = addStickers({}, ['first', 'first', 'hat'], '2026-12-31');
    expect(one.fresh).toEqual(['first', 'hat']);
    expect(addStickers(one.album, ['first'], '2027-01-01').fresh).toEqual([]);
    expect(countStickers(one.album)).toBe(2);
  });
});
