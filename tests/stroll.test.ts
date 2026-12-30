import { describe, expect, it } from 'vitest';
import { Match } from '../src/game/match';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';
import { Stroll } from '../src/game/stroll';
import { PITCH } from '../src/tuning';

describe('behind the title', () => {
  it('goes up and down the pitch with the ball for good, without a jump', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const m = new Match({ people: [ADORNINHO, TRANCA, BIA, JAMANTA], seed, alone: true });
      const s = new Stroll(m);
      let turns = 0;
      let face = m.hero.face;
      let [x, bx] = [m.hero.x, m.ball.x];
      for (let i = 0; i < 120 * 180; i++) {
        m.step(1 / 120, s.order());
        expect(Math.abs(m.hero.x - x)).toBeLessThan(2);
        expect(Math.abs(m.ball.x - bx)).toBeLessThan(4);
        [x, bx] = [m.hero.x, m.ball.x];
        if (m.hero.face !== face) turns++;
        face = m.hero.face;
        expect(Math.abs(bx - x)).toBeLessThan(70);
        expect(x).toBeGreaterThan(40);
        expect(x).toBeLessThan(PITCH.length - 40);
      }
      expect(m.phase).toBe('play');
      expect(m.score).toEqual([0, 0]);
      expect(m.powers.things).toHaveLength(0);
      expect(turns).toBeGreaterThan(20);
    }
  });
});
