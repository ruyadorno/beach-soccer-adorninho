import { describe, expect, it } from 'vitest';
import { Match } from '../src/game/match';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';
import { STYLE_IDS, type StyleId, drawStyles } from '../src/game/styles';
import { PITCH } from '../src/tuning';

const people = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;

/** What the first rival did in a few matches played by the game, when he plays that way. */
function seen(style: StyleId) {
  const c = { out: 0, steps: 0, shots: 0, from: 0, lobs: 0, passes: 0, special: 0, slides: 0, took: 0, held: 0 };
  const [a, b] = STYLE_IDS.filter((s) => s === 'playmaker' || s === 'acrobat').filter((s) => s !== style);
  for (let seed = 1; seed <= 4; seed++) {
    const m = new Match({ people, seed, auto: true, styles: [a!, style, b ?? 'wall'] });
    const me = m.men[2];
    let sliding = false;
    for (let i = 0; i < 120 * 400 && m.phase !== 'over'; i++) {
      m.step(1 / 120);
      if (m.phase === 'play') {
        c.steps++;
        c.out += Math.abs(me.x - m.homeOf(me));
        if (m.owner === me) c.held++;
      }
      if (me.move === 'tackle' && !sliding) c.slides++;
      sliding = me.move === 'tackle';
      for (const e of m.take()) {
        if (e.what === 'take' && e.by === me) c.took++;
        if (e.what !== 'kick' || m.struck?.by !== me) continue;
        if (m.struck.act === 'pass') c.passes++;
        else {
          c.shots++;
          c.from += Math.abs(m.goalFor(me) - e.x);
          if (e.kind === 'bike' || e.kind === 'volley') c.special++;
        }
      }
    }
    expect(m.phase).toBe('over');
  }
  return { ...c, out: c.out / c.steps, from: c.from / Math.max(1, c.shots), held: c.held / c.steps };
}

describe('how the others like to play', () => {
  it('has eight ways, and draws three different ones, the same for the same seed', () => {
    expect(STYLE_IDS).toHaveLength(8);
    const met = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const d = drawStyles(s);
      expect(new Set(d).size).toBe(3);
      expect(drawStyles(s)).toEqual(d);
      d.forEach((x, i) => met.add(`${i} ${x}`));
    }
    expect(met.size).toBe(24);
  });

  it('shows in what they do', { timeout: 30000 }, () => {
    const all = Object.fromEntries(STYLE_IDS.map((s) => [s, seen(s)])) as Record<StyleId, ReturnType<typeof seen>>;
    const most = (k: keyof ReturnType<typeof seen>): string => STYLE_IDS.toSorted((p, q) => all[q][k] - all[p][k])[0]!;
    expect(STYLE_IDS.toSorted((p, q) => all[p].out - all[q].out)[0]).toBe('wall');
    expect(all.wall.out).toBeLessThan(PITCH.length * 0.35);
    expect(most('took')).toBe('hunter');
    expect(most('slides')).toBe('bulldog');
    expect(most('held')).toBe('dribbler');
    expect(most('passes')).toBe('playmaker');
    expect(all.cannon.from).toBeGreaterThan(all.striker.from + 40);
    expect(all.striker.shots).toBeGreaterThan(all.wall.shots * 3);
    expect(all.acrobat.special / all.acrobat.shots).toBeGreaterThan(0.5);
  });
});
