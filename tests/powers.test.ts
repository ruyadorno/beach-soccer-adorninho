import { describe, expect, it } from 'vitest';
import { STILL } from '../src/game/man';
import { Match, type MatchEvent } from '../src/game/match';
import { BAD, POWERS, type Power, use } from '../src/game/powers';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';
import { POWER } from '../src/tuning';

const DT = 1 / 60;
const people = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;
const playing = (seed = 1): Match => {
  const m = new Match({ people, seed });
  while (m.phase !== 'play') m.step(DT);
  return m;
};
const lay = (m: Match, kind: Power): void => void m.powers.things.push({ kind, x: m.hero.x, y: m.hero.y, age: 1 });

describe('the things on the sand', () => {
  it('brings all six before one comes back, two at most at a time', () => {
    const m = new Match({ people, seed: 9, auto: true, seconds: 300 });
    const dropped: Power[] = [];
    while (m.phase !== 'over' && dropped.length < 12) {
      m.step(DT);
      for (const e of m.take()) if (e.what === 'drop') dropped.push(e.power!);
      expect(m.powers.things.length).toBeLessThanOrEqual(POWER.most);
    }
    expect(new Set(dropped.slice(0, 6)).size).toBe(POWERS.length);
    expect(new Set(dropped.slice(6, 12)).size).toBe(POWERS.length);
  });

  it('is picked up by running over it, and wears off', () => {
    const m = playing();
    const legs = m.hero.legs;
    lay(m, 'pao');
    m.step(DT);
    expect(m.take().find((e) => e.what === 'take')).toMatchObject({ power: 'pao', by: m.hero });
    expect(m.hero.legs).toBeGreaterThan(legs * 1.1);
    for (let t = 0; t < POWER.pao.seconds + 0.1; t += DT) m.hero.step(DT, false);
    expect(m.hero.legs).toBe(legs);
    expect(m.hero.stats).toEqual(ADORNINHO.stats);
  });

  it('helps his side, slows the others or stings him, as each one says', () => {
    const change = (kind: Power): number[] => {
      const m = playing();
      const was = m.men.map((p) => p.stats.pace + p.stats.touch);
      use(kind, m.hero, m.men);
      return m.men.map((p, i) => Math.sign(p.stats.pace + p.stats.touch - was[i]!));
    };
    expect(change('pao')).toEqual([1, 0, 0, 0]);
    expect(change('hibiscus')).toEqual([1, 1, 0, 0]);
    expect(change('crab')).toEqual([-1, 0, 0, 0]);
    expect(change('jelly')).toEqual([-1, 0, 0, 0]);
  });
});

describe('a crab or a jellyfish', () => {
  it('is gone round by those the game plays, who do go for the good things', () => {
    const taken = { good: 0, bad: 0 };
    for (let seed = 1; seed <= 8; seed++) {
      const m = new Match({ people, seed, auto: true });
      while (m.phase !== 'over') {
        m.step(DT);
        for (const e of m.take()) if (e.what === 'take') taken[BAD.has(e.power!) ? 'bad' : 'good']++;
      }
    }
    // Two of the six are bad: with no care for what they are it would be half as many.
    expect(taken.good).toBeGreaterThan(20);
    expect(taken.bad).toBeLessThan(taken.good * 0.25);
  });
});

describe('a special ball', () => {
  /** He shoots with it at a rival who stands in the way. */
  const at = (kind: Power): { m: Match; heard: MatchEvent[] } => {
    const m = playing(3);
    const [hero, mate, rival, other] = m.men;
    use(kind, hero, m.men);
    const heard: MatchEvent[] = [];
    for (let i = 0; i < 60; i++) {
      mate.x = 20;
      other.x = 40;
      if (!rival.held) Object.assign(rival, { x: hero.x + 60, y: m.ball.y });
      m.step(DT, i === 0 ? { ...STILL, act: { do: 'shoot', power: 0.4, tilt: 0 } } : STILL);
      heard.push(...m.take());
    }
    return { m, heard };
  };
  it('is a meteor that goes through whoever is in its way', () => {
    const { m, heard } = at('gold');
    expect(heard.find((e) => e.what === 'charged')).toMatchObject({ shot: 'meteor' });
    expect(heard.some((e) => e.what === 'burn')).toBe(true);
    expect(m.ball.x).toBeGreaterThan(m.men[2].x + 40);
    expect(m.hero.loaded).toBeUndefined();
  });
  it('is ice that freezes whoever stops it', () => {
    const { m, heard } = at('ice');
    expect(heard.some((e) => e.what === 'freeze')).toBe(true);
    expect(m.men[2].frozen).toBeGreaterThan(0);
    expect(m.men[2].held).toBe(true);
  });
});
