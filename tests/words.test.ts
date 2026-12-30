import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gift } from '../src/game/powers';
import { WORDS } from '../src/strings';
import { formatHud } from '../src/ui/hud';

/** How wide a line is in one of the two bitmap fonts. */
const font = (name: string): ((s: string) => number) => {
  const xml = readFileSync(new URL(`../public/assets/fonts/${name}.xml`, import.meta.url), 'utf8');
  const wide = new Map([...xml.matchAll(/<char id="(\d+)"[^>]*xadvance="(\d+)"/g)].map((m) => [Number(m[1]), Number(m[2])]));
  return (s) => [...s].reduce((n, c) => {
    const w = wide.get(c.codePointAt(0)!);
    if (w === undefined) throw new Error(`${name} has no ${c}`);
    return n + w;
  }, 0);
};
const arcade = font('arcade');
const tiny = font('tiny');

describe('the words in every language', () => {
  for (const [lang, w] of Object.entries(WORDS)) {
    it(`fits the screen in ${lang}`, () => {
      for (const s of [w.how.buttons, w.how.keys]) expect(arcade(s), s).toBeLessThan(220);
      for (const s of [w.how.run, w.how.sprint, w.how.pass, w.how.shoot, w.how.power, w.how.lob, w.how.trick]) expect(tiny(s), s).toBeLessThan(184);
      for (const s of [w.how.move, w.how.likePass, w.how.likeShoot]) expect(tiny(s), s).toBeLessThan(168);
      expect(arcade(w.things.title), w.things.title).toBeLessThan(220);
      for (const [k, s] of Object.entries(w.things)) if (k !== 'title') expect(tiny(s), s).toBeLessThan(172);
      // The two banners of the power bar, its lines on the page of things, and the row under a replay with its four chips and two gaps.
      expect(arcade(w.bar.full), w.bar.full).toBeLessThan(200);
      expect(tiny(w.bar.all), w.bar.all).toBeLessThan(204);
      for (const s of [w.bar.how, w.bar.best]) expect(tiny(s), s).toBeLessThan(172);
      expect(arcade(w.replay.title), w.replay.title).toBeLessThan(70);
      const longer = w.replay.pause.length > w.replay.play.length ? w.replay.pause : w.replay.play;
      expect(tiny(w.replay.wind) + tiny(longer) + tiny(w.replay.skip) + 54, w.replay.wind).toBeLessThan(236);
      // The banner: its name, and its second line at its longest.
      for (const s of Object.values(w.taken)) expect(arcade(s), s).toBeLessThan(200);
      for (const s of [w.feels.gold, w.feels.ice]) expect(tiny(s), s).toBeLessThan(200);
      for (const kind of ['pao', 'hibiscus', 'crab', 'jelly'] as const) {
        const { who, stats } = gift(kind);
        const names = who === 'taker' ? ['ADORNINHO', 'JAMANTA'] : [w.feels.us, w.feels.them];
        const line = stats.map(([k, v]) => `${w.stats[k]}${v > 0 ? '+' : ''}${v}`).join(' ');
        for (const n of names) expect(tiny(`${n}: ${line}`), line).toBeLessThan(204);
      }
      for (const s of [w.title.play, w.title.controls]) expect(arcade(s), s).toBeLessThan(98);
      for (const s of Object.values(w.match)) expect(arcade(s) * (s.length > 11 ? 1 : 2), s).toBeLessThan(236);
      for (const s of [w.match.bicycle, w.match.volley, w.match.header, w.match.own, w.match.meteor, w.match.frost]) expect(arcade(`${s} ADORNINHO`), s).toBeLessThan(236);
      for (const s of Object.values(w.over)) expect(arcade(s), s).toBeLessThan(176);
    });
  }
});

describe('the displays on the console', () => {
  it('writes the score, the goals and the clock', () => {
    expect(formatHud({ score: 2500, period: 1, goals: [2, 1], time: 111.2 })).toEqual({ score: '002500', period: '01', goals: '2-1', time: '152' });
    expect(formatHud({ score: -5, period: 1, goals: [12, 0], time: 0 })).toEqual({ score: '000000', period: '01', goals: '9-0', time: '000' });
  });
});
