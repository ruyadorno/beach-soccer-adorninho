import { describe, expect, it } from 'vitest';
import { STILL } from '../src/game/man';
import { Match, type MatchEvent } from '../src/game/match';
import { ShootOut } from '../src/game/penalty';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';
import { MATCH, PENALTY, PITCH } from '../src/tuning';

const people = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;
const DT = 1 / 60;
const run = (m: Match, until: (m: Match) => boolean, most = 60): MatchEvent[] => {
  const out: MatchEvent[] = [];
  for (let t = 0; t < most && !until(m); t += DT) {
    m.step(DT, STILL);
    out.push(...m.take());
  }
  expect(until(m)).toBe(true);
  return out;
};

describe('the periods', () => {
  it('are three, with the sides changing ends and taking turns to kick off', () => {
    const m = new Match({ people, seed: 5, seconds: 3, auto: true });
    m.score[0] = 3;
    const seen: Array<[number, number, number]> = [];
    let was = 0;
    run(m, (x) => {
      if (x.phase === 'kickoff' && x.period !== was) {
        was = x.period;
        seen.push([x.period, x.men[0].way, x.owner!.side]);
      }
      return x.phase === 'over';
    });
    expect(seen).toEqual([[1, 1, 0], [2, -1, 1], [3, 1, 0]]);
    expect(m.golden).toBe(false);
    expect(m.winner).toBe(0);
  });
  it('are followed by a golden goal, and that by penalties, until somebody has won', () => {
    let shootOuts = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const m = new Match({ people, seed, seconds: 1, auto: true });
      const events = run(m, (x) => x.phase === 'over', 400);
      expect(m.winner).toBeDefined();
      if (events.some((e) => e.what === 'shootout')) {
        shootOuts++;
        expect(m.score[0]).toBe(m.score[1]);
        expect(m.period).toBe(MATCH.periods + 1);
      }
    }
    expect(shootOuts).toBeGreaterThan(0);
  });
});

describe('a penalty', () => {
  const spot = (seed: number): Match => {
    const m = new Match({ people, seed });
    m.golden = true;
    m.period = MATCH.periods + 1;
    run(m, (x) => x.phase === 'play');
    m.left = 0;
    m.step(DT);
    return m;
  };
  it('is given for a foul in front of the goal, and Adorninho takes it', () => {
    const m = new Match({ people, seed: 2 });
    run(m, (x) => x.phase === 'play');
    const [hero, , rival] = m.men;
    Object.assign(hero, { x: PITCH.length - 50, y: PITCH.mid });
    (m as unknown as { foul(who: unknown): void }).foul(m.men[1]);
    m.men[1].x = PITCH.length - 50;
    run(m, (x) => x.phase === 'spot', 4);
    expect(m.spot!.shooter).toBe(hero);
    expect(m.spot!.keeper.side).toBe(rival.side);
  });
  it('goes where the stick points, and the keeper stops some', () => {
    const ends = { scored: 0, saved: 0, missed: 0 };
    for (let seed = 1; seed <= 120; seed++) {
      const m = spot(seed);
      for (let i = 0; i < 900 && m.spot?.state !== 'done'; i++) {
        const mine = m.spot?.shooter === m.hero;
        if (!mine && m.spot) break;
        m.step(DT, { ...STILL, my: seed % 2 ? 1 : -1, act: m.spot?.state === 'ready' && m.spot.at > 1 ? { do: 'shoot', power: 0.5, tilt: 0 } : undefined });
        for (const e of m.take()) if (e.what in ends) ends[e.what as keyof typeof ends]++;
      }
    }
    const all = ends.scored + ends.saved + ends.missed;
    expect(all).toBeGreaterThan(30);
    expect(ends.scored / all).toBeGreaterThan(0.5);
    expect(ends.scored / all).toBeLessThan(0.85);
    expect(ends.saved).toBeGreaterThan(0);
  });
  it('is saved by a dive the right way, and not by standing still', () => {
    const saved = (right: boolean | undefined): number => {
      let n = 0;
      let of = 0;
      for (let seed = 1; seed <= 160; seed++) {
        const m = spot(seed);
        if (m.spot?.keeper !== m.hero) continue;
        of++;
        for (let i = 0; i < 900; i++) {
          const s = m.spot;
          const go = right !== undefined && s.state === 'gone';
          m.step(DT, go ? { ...STILL, my: Math.sign(s.kick!.tilt) * (right ? 1 : -1), act: { do: 'slide' } } : STILL);
          if (m.take().some((e) => e.what === 'saved')) n++;
          if ((s.state as string) === 'done') break;
        }
      }
      return n / of;
    };
    expect(saved(true)).toBeGreaterThan(0.5);
    expect(saved(undefined)).toBeLessThan(0.35);
    expect(saved(false)).toBeLessThan(0.1);
  });
});

describe('a shoot-out', () => {
  const after = (us: string, them: string): 0 | 1 | undefined => {
    const s = new ShootOut(0);
    for (let i = 0; i < Math.max(us.length, them.length); i++) {
      if (us[i]) s.took(0, us[i] === 'x');
      if (them[i]) s.took(1, them[i] === 'x');
    }
    return s.winner;
  };
  it('ends as soon as nobody can catch up, and otherwise goes on one by one', () => {
    expect(after('xx', '--')).toBe(0);
    expect(after('xx', '-')).toBeUndefined();
    expect(after('x-', 'xx')).toBeUndefined();
    expect(after('--', 'xx')).toBe(1);
    expect(after('xxx', 'xxx')).toBeUndefined();
    expect(after('xxx-', 'xxx')).toBeUndefined();
    expect(after('xxx-', 'xxxx')).toBe(1);
    expect(after('xx-x', 'xx--')).toBe(0);
    expect(PENALTY.each).toBe(3);
  });
  it('gives each side its turn', () => {
    const s = new ShootOut(1);
    const turns = [];
    for (let i = 0; i < 5; i++) {
      turns.push(s.next);
      s.took(s.next, false);
    }
    expect(turns).toEqual([1, 0, 1, 0, 1]);
  });
});
