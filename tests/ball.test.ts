import { describe, expect, it } from 'vitest';
import { type Ball, type BallEvent, newBall, overBar, speedOf, stepBall, travel } from '../src/game/ball';
import { seeded } from '../src/game/rng';
import { seaEdge, surge } from '../src/game/sea';
import { GOAL, PITCH, SEA } from '../src/tuning';

const DT = 1 / 60;
const kick = (b: Ball, vx: number, vy: number, vz: number): Ball => Object.assign(b, { vx, vy, vz });
const run = (b: Ball, seconds: number, seed = 1, t0 = 0): BallEvent[] => {
  const rng = seeded(seed);
  const out: BallEvent[] = [];
  for (let t = 0; t < seconds; t += DT) out.push(...stepBall(b, DT, t0 + t, rng));
  return out;
};

describe('the ball on the sand', () => {
  it('hardly rolls', () => {
    const b = kick(newBall(300, 140), 100, 0, 0);
    run(b, 3);
    expect(b.vx).toBe(0);
    expect(b.x - 300).toBeGreaterThan(8);
    expect(b.x - 300).toBeLessThan(22);
  });

  it('goes much further in the air than along the ground', () => {
    expect(travel(150, 1)).toBeGreaterThan(travel(0, 1) * 2);
  });

  it('is sent a little astray by a landing, and not the same way every time', () => {
    const ends = [1, 2, 3, 4].map((seed) => {
      const b = kick(newBall(300, 140), 160, 0, 150);
      run(b, 3, seed);
      return b.y;
    });
    expect(new Set(ends.map((y) => y.toFixed(1))).size).toBe(4);
    for (const y of ends) expect(Math.abs(y - 140)).toBeLessThan(20);
  });

  it('never turns back on its own', () => {
    const b = kick(newBall(200, 140), 150, 0, 120);
    const rng = seeded(3);
    for (let i = 0; i < 200; i++) {
      const was = b.x;
      stepBall(b, DT, i * DT, rng);
      expect(b.x).toBeGreaterThanOrEqual(was);
    }
  });
});

describe('the edges of the pitch', () => {
  it('gives it back off the boards under the stand', () => {
    const b = kick(newBall(300, 100), 0, -120, 60);
    expect(run(b, 1).some((e) => e.what === 'board')).toBe(true);
    expect(b.y).toBeGreaterThan(PITCH.back + 8);
  });

  it('keeps it in behind the goals', () => {
    for (const v of [-330, 330]) {
      const b = kick(newBall(PITCH.length / 2, 100), v, 0, 190);
      run(b, 6);
      expect(b.x).toBeGreaterThan(-PITCH.margin);
      expect(b.x).toBeLessThan(PITCH.length + PITCH.margin);
    }
  });

  it('brings it back out of the sea to where somebody can reach it', () => {
    for (const at of [0, 0.9, 1.8, 2.7]) {
      const b = kick(newBall(300, 180), 20, 140, 120);
      const events = run(b, 9, 5, at);
      expect(events.some((e) => e.what === 'splash')).toBe(true);
      expect(b.y).toBeLessThan(PITCH.bottom + 6);
    }
  });

  it('has a wave that comes and goes', () => {
    const ups = Array.from({ length: 36 }, (_, i) => surge((i / 36) * SEA.period));
    expect(Math.max(...ups)).toBeGreaterThan(SEA.reach * 0.95);
    expect(Math.min(...ups)).toBeLessThan(1);
    expect(seaEdge(100, 1.3)).toBeLessThan(seaEdge(100, 3.5));
  });
});

describe('the goal', () => {
  it('has nothing in front of a ball that is over the bar, and its net in front of one that is under it', () => {
    for (const x of [-10, 4, PITCH.length - 4, PITCH.length + 10]) {
      expect(overBar({ x, z: GOAL.tall + 5 })).toBe(true);
      expect(overBar({ x, z: 20 })).toBe(false);
    }
    expect(overBar({ x: PITCH.length / 2, z: 90 })).toBe(false);
  });
  const shoot = (y: number, z: number): { b: Ball; events: BallEvent[] } => {
    const b = kick(newBall(PITCH.length - 30, y, z), 300, 0, 21);
    return { b, events: run(b, 0.6) };
  };
  it('takes a ball between the posts and under the bar, and keeps it', () => {
    const { b, events } = shoot(PITCH.mid, 10);
    expect(events.some((e) => e.what === 'net')).toBe(true);
    expect(b.net).toBe('right');
    expect(b.x).toBeGreaterThan(PITCH.length);
    expect(b.x).toBeLessThan(PITCH.length + GOAL.deep);
  });
  it('sends it back off a post and off the bar', () => {
    for (const { b, events } of [shoot(GOAL.from, 10), shoot(GOAL.to, 10), shoot(PITCH.mid, GOAL.tall - 5)]) {
      expect(events.some((e) => e.what === 'post')).toBe(true);
      expect(b.net).toBeUndefined();
      expect(b.vx).toBeLessThan(0);
    }
  });
  it('lets a ball go wide and over without a goal', () => {
    for (const { b } of [shoot(GOAL.from - 12, 10), shoot(PITCH.mid, GOAL.tall + 14)]) expect(b.net).toBeUndefined();
  });
  it('does not let one in from behind or from the side', () => {
    const behind = kick(newBall(PITCH.length + 38, PITCH.mid, 5), -200, 0, 40);
    const side = kick(newBall(PITCH.length + 10, GOAL.from - 12, 5), 0, 200, 40);
    for (const b of [behind, side]) {
      run(b, 1);
      expect(b.net).toBeUndefined();
      expect(speedOf(b)).toBeLessThan(200);
    }
  });
});
