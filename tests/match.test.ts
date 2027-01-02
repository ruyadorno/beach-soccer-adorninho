import { describe, expect, it } from 'vitest';
import { type Order, STILL } from '../src/game/man';
import { Match, type MatchEvent } from '../src/game/match';
import { passPower, passReach } from '../src/game/pass';
import { ADORNINHO, BIA, BOARDS, JAMANTA, TRANCA, boardFor } from '../src/game/squads';
import { CARRY, MATCH, PITCH } from '../src/tuning';

const DT = 1 / 60;
const people = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;

/** A match past its kick-off, with everybody but Adorninho far out of the way. */
function alone(seed = 1): Match {
  const m = new Match({ people, seed });
  while (m.phase !== 'play') m.step(DT);
  return m;
}
const clearOff = (m: Match): void => {
  m.men[1].x = 40;
  m.men[2].x = 20;
  m.men[3].x = 60;
};
const until = (m: Match, seconds: number, order: Order | ((t: number) => Order), each?: () => void): MatchEvent[] => {
  const out: MatchEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    m.step(DT, typeof order === 'function' ? order(t) : order);
    out.push(...m.take());
    each?.();
  }
  return out;
};

describe('running with the ball', () => {
  it('keeps the ball moving on and never pulls it back to him', () => {
    for (const sprint of [false, true]) {
      const m = alone();
      let was = m.ball.x;
      let gapMost = 0;
      until(m, 2, { ...STILL, mx: 1, sprint }, () => {
        clearOff(m);
        expect(m.ball.x).toBeGreaterThan(was - 0.05);
        was = m.ball.x;
        gapMost = Math.max(gapMost, m.ball.x - m.hero.x);
      });
      expect(m.owner).toBe(m.hero);
      expect(gapMost).toBeGreaterThan(14);
      expect(gapMost).toBeLessThan(20);
    }
  });

  it('keeps it through a turn, and through every other way he can go', () => {
    const ways: Array<[number, number]> = [[-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
    for (const [mx, my] of ways) {
      const m = alone(4);
      until(m, 1, { ...STILL, mx: 1 }, () => clearOff(m));
      until(m, 0.9, { ...STILL, mx, my }, () => clearOff(m));
      expect(m.owner, `${mx},${my}`).toBe(m.hero);
    }
  });
});

describe('the ball at his feet', () => {
  const near = (m: Match): number => Math.hypot(m.ball.x - m.hero.x, m.ball.y - m.hero.y);
  /** Runs with it as `way` says, and notes how far it gets and whatever moved it. */
  const dribble = (way: (t: number) => Partial<Order>, seconds = 8): { most: number; kept: boolean; far: number; touches: number } => {
    const m = new Match({ people, seed: 3, alone: true });
    while (m.phase !== 'play') m.step(DT);
    m.take();
    const seen = { most: 0, kept: true, far: 0, touches: 0 };
    for (let t = 0; t < seconds; t += 1 / 120) {
      const before = near(m);
      const footOn = m.turning;
      const [vx, vy] = [m.ball.vx, m.ball.vy];
      m.step(1 / 120, { ...STILL, ...way(t) });
      const touched = m.take().some((e) => e.what === 'touch');
      if (touched) {
        seen.touches++;
        seen.far = Math.max(seen.far, before);
      } else if (footOn) {
        // The foot stays on it all the way round.
        expect(before).toBeLessThan(CARRY.reach + 1);
      } else expect(Math.hypot(m.ball.vx, m.ball.vy)).toBeLessThanOrEqual(Math.hypot(vx, vy) + 6);
      seen.most = Math.max(seen.most, near(m));
      seen.kept &&= m.owner === m.hero;
    }
    return seen;
  };
  it('stays there through sharp turns and stops, at a jog and at a sprint', () => {
    for (const sprint of [false, true]) {
      for (const way of [
        (t: number) => ({ mx: Math.floor(t / 1.1) % 2 ? -1 : 1, sprint }),
        (t: number) => ({ mx: [1, 0, -1, 0][Math.floor(t / 0.8) % 4]!, my: [0, 1, 0, -1][Math.floor(t / 0.8) % 4]!, sprint }),
        (t: number) => ({ mx: Math.floor(t / 0.7) % 2 ? 0 : Math.floor(t / 2.8) % 2 ? -1 : 1, sprint }),
        ...[3, 3.4, 4, 5, 6.5].map((w) => (t: number) => ({ mx: Math.cos(t * w), my: Math.sin(t * w), sprint })),
      ]) {
        const d = dribble(way);
        expect(d.kept).toBe(true);
        expect(d.most).toBeLessThan(26);
        expect(d.touches).toBeGreaterThan(12);
      }
    }
  });
  it('is moved by nothing but a foot that gets to it', () => {
    expect(dribble((t) => ({ mx: Math.floor(t / 1.1) % 2 ? -1 : 1 })).far).toBeLessThan(CARRY.reach + 1);
    const m = alone();
    m.owner = m.hero;
    Object.assign(m.ball, { x: m.hero.x + CARRY.reach + 5, y: m.hero.y, z: 0, vx: 0, vy: 0, vz: 0 });
    m.step(DT, { ...STILL, act: { do: 'shoot', power: 0.8, tilt: 0 } });
    m.step(DT, { ...STILL, mx: -1 });
    expect([m.ball.vx, m.ball.vy]).toEqual([0, 0]);
  });
  it('lies still under his foot when he stands', () => {
    const m = alone();
    until(m, 1, { ...STILL, mx: 1, sprint: true }, () => clearOff(m));
    until(m, 0.7, STILL, () => clearOff(m));
    expect(near(m)).toBeLessThan(CARRY.rest + 5);
    expect(Math.hypot(m.ball.vx, m.ball.vy)).toBeLessThan(1);
    expect(m.hero.move).toBe('hold');
  });
});

describe('kicking', () => {
  const shootFrom = (x: number, power: number, tilt = 0, seed = 1): Match => {
    const m = alone(seed);
    m.hero.x = x;
    m.hero.y = PITCH.mid;
    Object.assign(m.ball, { x: x + 12, y: PITCH.mid, z: 0, vx: 0, vy: 0, vz: 0 });
    until(m, 0.02, { ...STILL, act: { do: 'shoot', power, tilt } }, () => clearOff(m));
    until(m, 2.2, STILL, () => clearOff(m));
    return m;
  };

  it('scores from near with a well held shot, and is worth its points', () => {
    const scored = [1, 2, 3, 4, 5, 6].map((seed) => shootFrom(PITCH.length - 120, 0.65, 0, seed)).filter((m) => m.score[0] === 1);
    expect(scored.length).toBeGreaterThanOrEqual(5);
    expect(scored[0]!.points).toBe(MATCH.points.goal);
  });

  it('makes a tap a short, slow shot', () => {
    expect(shootFrom(PITCH.length - 300, 0.05).score[0]).toBe(0);
  });

  it('picks the kick from the height of the ball', () => {
    const m = alone();
    const at = (z: number, special: boolean): string => {
      m.ball.z = z;
      m.ball.vz = 0;
      return m.kindOf({ do: 'shoot', power: 0.7, tilt: 0, special });
    };
    expect([at(0, false), at(20, false), at(45, false), at(45, true)]).toEqual(['shoot', 'volley', 'head', 'bike']);
  });

  /** A tap, and a second press `gap` seconds after it went. */
  const twice = (act: 'pass' | 'shoot', mx: number, gap = 0.08): { m: Match; kinds: Array<string | undefined>; top: number } => {
    const m = alone(5);
    let top = 0;
    const heard = until(m, 1.3, (t) => ({ ...STILL, mx, act: t < 0.01 ? { do: act, power: 0.1, tilt: 0, tap: true } : t >= gap && t < gap + DT - 1e-6 ? { do: act, power: 0.72, tilt: 0, special: true } : undefined }), () => {
      m.men[2].x = 20;
      m.men[3].x = 60;
      top = Math.max(top, m.ball.z);
    });
    return { m, kinds: heard.filter((e) => e.what === 'kick').map((e) => e.kind), top };
  };
  it('turns a tap into a bicycle or a volley when the second press comes in time', () => {
    expect(twice('shoot', 0).kinds[0]).toBe('bike');
    expect(twice('shoot', 1).kinds[0]).toBe('volley');
  });
  it('turns a pass into a lob over everybody', () => {
    expect(twice('pass', 0).top).toBeGreaterThan(50);
    expect(until(alone(5), 0.6, (t) => (t < 0.01 ? { ...STILL, act: { do: 'pass', power: 0.1, tilt: 0 } } : STILL)).length).toBeGreaterThan(0);
  });
  it('lets a tap go by itself when no second press comes, and ignores one that is late', () => {
    expect(twice('shoot', 1, 0.3).kinds[0]).toBe('shoot');
    expect(twice('shoot', 1, 0.3).kinds).toHaveLength(1);
  });

  it('sends a pass where his teammate will be', () => {
    let got = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const m = alone(seed);
      m.men[2].x = 40;
      m.men[3].x = 60;
      until(m, 0.02, { ...STILL, act: { do: 'pass', power: 0.05, tilt: 0 } });
      until(m, 2, STILL, () => {
        m.men[2].x = 40;
        m.men[3].x = 60;
        if (m.owner === m.men[1]) got |= 1 << seed;
      });
    }
    expect(got.toString(2).replaceAll('0', '').length).toBeGreaterThanOrEqual(8);
  });

  /** How far the ball gets with his teammate a long way off, and how fast it leaves the foot. */
  const pass = (power: number, special = false): { far: number; fast: number } => {
    const m = alone(4);
    const from = m.ball.x;
    let fast = 0;
    until(m, 2.2, (t) => (t < 0.01 ? { ...STILL, act: { do: 'pass', power, tilt: 0, special } } : STILL), () => {
      m.men[2].x = 20;
      m.men[3].x = 40;
      Object.assign(m.men[1], { x: PITCH.length - 20, y: PITCH.mid, leave: 1 });
      if (!m.owner) fast = Math.max(fast, Math.abs(m.ball.vx));
    });
    return { far: m.ball.x - from, fast };
  };
  it('passes short and soft on a tap, and further the longer it was held, along the sand and over everybody', () => {
    for (const special of [false, true]) {
      const [tap, some, most] = [pass(0.1, special), pass(0.45, special), pass(0.8, special)];
      expect(tap.far).toBeGreaterThan(50);
      expect(tap.far).toBeLessThan(135);
      expect(some.far).toBeGreaterThan(tap.far + 35);
      expect(most.far).toBeGreaterThan(some.far + 20);
      expect(tap.fast).toBeLessThan(some.fast);
    }
    expect(passReach(passPower(200))).toBeCloseTo(200);
  });
  it('keeps the ball at his feet while the second press of a lob is held, and lobs when it is let go', () => {
    const play = (second: number): Array<string | undefined> => {
      const m = alone(5);
      const heard = until(m, 1.5, (t) => {
        const at = (s: number): boolean => t >= s && t < s + DT - 1e-6;
        if (t < 0.01) return { ...STILL, act: { do: 'pass', power: 0.1, tilt: 0, tap: true } };
        if (at(second)) return { ...STILL, act: { do: 'ready' } };
        return { ...STILL, act: at(second + 0.4) ? { do: 'pass', power: 0.7, tilt: 0, special: true } : undefined };
      }, () => {
        m.men[2].x = 20;
        m.men[3].x = 40;
        if (m.t && second < 0.2 && heardNone(m)) expect(m.owner).toBe(m.hero);
      });
      return heard.filter((e) => e.what === 'kick').map((e) => e.kind);
    };
    const heardNone = (m: Match): boolean => m.struck === undefined;
    expect(play(0.08)).toEqual(['flick']);
    // Too late: the pass has gone, and letting go of the second press is nothing.
    expect(play(0.24)).toEqual(['flick']);
  });

  it('bends the ball with the lanes for a moment after', () => {
    const y = (bend: number): number => {
      const m = alone(2);
      until(m, 0.02, { ...STILL, act: { do: 'shoot', power: 0.7, tilt: 0 } }, () => clearOff(m));
      until(m, 0.6, { ...STILL, bend }, () => clearOff(m));
      return m.ball.y;
    };
    expect(y(1) - y(-1)).toBeGreaterThan(20);
  });

  it('strikes a ball in the air when the press came a little before it', () => {
    const m = alone(3);
    m.owner = undefined;
    Object.assign(m.ball, { x: m.hero.x + 60, y: m.hero.y, z: 40, vx: -90, vy: 0, vz: 90 });
    const heard = until(m, 1, (t) => (t < 0.01 ? { ...STILL, act: { do: 'shoot', power: 0.6, tilt: 0 } } : STILL), () => clearOff(m));
    expect(heard.some((e) => e.what === 'kick' && e.kind !== 'shoot')).toBe(true);
  });
});

describe('winning it back', () => {
  const facing = (seed: number, shield: boolean): Match => {
    const m = alone(seed);
    const [hero, , rival] = m.men;
    m.owner = undefined;
    rival.x = hero.x + 26;
    rival.y = hero.y;
    Object.assign(m.ball, { x: rival.x + (shield ? 11 : -12), y: hero.y, z: 0, vx: 0, vy: 0, vz: 0 });
    m.owner = rival;
    m.t += 5;
    return m;
  };
  it('pokes a ball that is near', () => {
    const m = facing(2, false);
    const heard = until(m, 0.3, (t) => (t < 0.01 ? { ...STILL, act: { do: 'poke' } } : STILL));
    expect(heard.some((e) => e.what === 'steal')).toBe(true);
  });
  it('never gets him anywhere faster than running, however often he slides or pokes', () => {
    const run = (what?: 'slide' | 'poke'): number => {
      const m = alone();
      m.owner = undefined;
      m.hero.x = 20;
      for (let t = 0; t < 4; t += DT) {
        Object.assign(m.ball, { x: m.hero.x + 200, y: 200, z: 0, vx: 0, vy: 0 });
        m.step(DT, { ...STILL, mx: 1, sprint: true, act: what && { do: what } });
      }
      return m.hero.x - 20;
    };
    expect(run('slide')).toBeLessThan(run() * 0.92);
    // A poke is a step forward, no more.
    expect(run('poke')).toBeLessThan(run() * 1.03);
  });
  it('calls a foul on a slide that meets the man before the ball, and gives him the free kick', () => {
    let fouls = 0;
    for (let seed = 1; seed < 8; seed++) {
      const m = facing(seed, true);
      m.men[2].x = m.hero.x + 20;
      m.ball.x = m.men[2].x + 24;
      const heard = until(m, MATCH.foul + 0.6, (t) => (t < 0.01 ? { ...STILL, act: { do: 'slide' } } : STILL));
      if (heard.some((e) => e.what === 'fall')) {
        fouls++;
        expect(heard.some((e) => e.what === 'whistle')).toBe(true);
        expect(m.phase).toBe('play');
      }
    }
    expect(fouls).toBeGreaterThan(3);
  });
});

describe('a whole match', () => {
  const play = (seed: number, seconds?: number): { m: Match; heard: MatchEvent[]; loosest: number } => {
    const m = new Match({ people, seed, seconds, periods: 1, auto: true });
    const heard: MatchEvent[] = [];
    let loose = 0;
    let loosest = 0;
    for (let i = 0; i < 60 * 900 && m.phase !== 'over'; i++) {
      m.step(DT);
      heard.push(...m.take());
      loose = m.phase === 'play' && !m.owner ? loose + DT : 0;
      loosest = Math.max(loosest, loose);
      for (const v of [m.ball.x, m.ball.y, m.ball.z, ...m.men.flatMap((p) => [p.x, p.y])]) if (!Number.isFinite(v)) throw new Error('lost');
    }
    return { m, heard, loosest };
  };
  const all = Array.from({ length: 12 }, (_, i) => play(i + 1));

  it('always ends, and the ball is never left lying where nobody goes', () => {
    for (const { m, loosest } of all) {
      expect(m.phase).toBe('over');
      expect(loosest).toBeLessThan(6);
    }
  });
  it('has goals at both ends, shots, and kicks in the air', () => {
    const goals = all.reduce((n, { m }) => [n[0]! + m.score[0], n[1]! + m.score[1]], [0, 0]);
    expect(goals[0]).toBeGreaterThan(4);
    expect(goals[1]).toBeGreaterThan(2);
    const kinds = new Set(all.flatMap(({ heard }) => heard.map((e) => e.kind)));
    for (const k of ['shoot', 'volley', 'flick', 'bike', 'head']) expect(kinds, k).toContain(k);
  });
  it('plays the same match again from the same seed', () => {
    const again = play(3).m;
    expect([again.score, again.t, again.ball.x]).toEqual([all[2]!.m.score, all[2]!.m.t, all[2]!.m.ball.x]);
  });
  it('gives one more minute on a draw, where the next goal wins', () => {
    const drawn = Array.from({ length: 6 }, (_, i) => play(i + 1, 12)).filter(({ m }) => m.golden);
    expect(drawn.length).toBeGreaterThan(0);
    for (const { m } of drawn) expect(Math.abs(m.score[0] - m.score[1])).toBeLessThanOrEqual(1);
  });
});

describe('the boards under the stand', () => {
  it('uses all seven before one comes back', () => {
    expect(new Set(Array.from({ length: 7 }, (_, i) => boardFor(i + 3))).size).toBe(7);
    expect(new Set(Array.from({ length: 7 }, (_, i) => boardFor(i))).size).toBe(BOARDS.length);
    expect(boardFor(7)).toBe(boardFor(0));
  });
});
