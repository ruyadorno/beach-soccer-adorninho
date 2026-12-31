import { describe, expect, it } from 'vitest';
import { Match } from '../src/game/match';
import { pack } from '../src/game/pack';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';

const people = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;
const make = (seed: number): Match => new Match({ people: [...people], seed, auto: true });

describe('a match cut short', () => {
  it('goes on with its score, clock, ends and count, through a round trip as text', () => {
    const m = make(3);
    while (m.period < 2 || m.left > 60) m.step(1 / 120);
    const n = make(9);
    n.restore(JSON.parse(JSON.stringify(m.saved())));
    expect([n.period, n.left, n.score, n.points]).toEqual([2, m.left, m.score, m.points]);
    expect(n.hero.way).toBe(m.hero.way);
    expect(n.tally.goals).toEqual(m.tally.goals);
    expect(n.phase).toBe('kickoff');
    for (let i = 0; i < 120 * 600 && n.phase !== 'over'; i++) n.step(1 / 120);
    expect(n.phase).toBe('over');
    expect(n.score[0]).toBeGreaterThanOrEqual(m.score[0]);
  });

  it('goes back to the golden goal or the penalties when it was there', () => {
    const m = make(4);
    m.restore({ ...m.saved(), period: 4, left: 0, score: [2, 2] });
    expect(m.golden).toBe(true);
    for (let i = 0; i < 120 * 120 && m.phase !== 'over'; i++) m.step(1 / 120);
    expect(m.shootOut ?? m.score).toBeTruthy();
    expect(m.phase).toBe('over');
  });
});

describe('a packed sheet', () => {
  it('keeps every pixel of every frame, and none on top of another', () => {
    const [W, H, w, h] = [40, 20, 10, 10];
    const data = new Uint8Array(W * H * 4);
    const dot = (x: number, y: number): void => void (data[(y * W + x) * 4 + 3] = 255);
    for (const [x, y] of [[2, 3], [6, 8], [10, 0], [19, 9], [35, 15]] as const) dot(x, y);
    const { places, height } = pack({ data, width: W, height: H }, w, h, 16);
    expect(places).toHaveLength(8);
    expect(places[0]).toMatchObject({ sx: 2, sy: 3, w: 5, h: 6 });
    expect(places[1]).toMatchObject({ sx: 10, sy: 0, w: 10, h: 10 });
    expect(places[2]!.w).toBe(0);
    expect(places[7]).toMatchObject({ sx: 35, sy: 15, w: 1, h: 1 });
    const full = places.filter((p) => p.w);
    for (const p of full) expect(p.x + p.w <= 16 && p.y + p.h <= height).toBe(true);
    for (const p of full) for (const q of full) if (p !== q) expect(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y).toBe(true);
  });
});
