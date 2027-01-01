import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fill } from '../src/game/share';
import { MATCH } from '../src/tuning';
import { gift } from '../src/game/powers';
import { CLUBS } from '../src/game/clubs';
import { PEOPLE } from '../src/game/squads';
import { STICKERS } from '../src/game/stickers';
import { STYLE_IDS } from '../src/game/styles';
import { TIPS } from '../src/game/tips';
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
      expect(Object.keys(w.styles.names).toSorted()).toEqual([...STYLE_IDS].toSorted());
      expect(Object.keys(w.styles.lines).toSorted()).toEqual([...STYLE_IDS].toSorted());
      for (const s of Object.values(w.styles.names)) expect(tiny(s), s).toBeLessThan(90);
      for (const s of [...Object.values(w.styles.lines), w.styles.note]) expect(tiny(s), s).toBeLessThan(204);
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
      for (const [k, s] of Object.entries(w.title)) if (k !== 'choose' && k !== 'ok') expect(arcade(k === 'album' ? `${s} 20/20` : s), s).toBeLessThan(150);
      const row = (...words: string[]): number => words.reduce((n, s) => n + tiny(s) + 10, 0) + 12 * (words.length - 1);
      // Before a match.
      for (const s of [w.pick.club, w.pick.mate, ...w.cup.rounds, w.album.title, w.scores.title]) expect(arcade(s), s).toBeLessThan(220);
      for (const s of [w.pick.same, w.pick.randomLine]) expect(tiny(s), s).toBeLessThan(230);
      expect(row(w.pick.choose, w.pick.ok, w.pick.back)).toBeLessThan(236);
      expect(row(w.pick.choose, w.how.go, w.pick.back)).toBeLessThan(236);
      expect(row(w.cup.go, w.cup.leave)).toBeLessThan(236);
      expect(row(w.album.choose, w.album.see, w.album.back)).toBeLessThan(236);
      expect(tiny(w.cup.next), w.cup.next).toBeLessThan(96);
      expect(Object.keys(w.clubs)).toEqual(CLUBS);
      for (const s of Object.values(w.clubs)) {
        const cut = s.indexOf(' ');
        for (const half of cut < 0 ? [s] : [s.slice(0, cut), s.slice(cut + 1)]) expect(Math.min(arcade(half), tiny(half)), s).toBeLessThan(74);
      }
      expect(Object.keys(w.people).toSorted()).toEqual([...PEOPLE].toSorted());
      for (const s of Object.values(w.people)) expect(tiny(s), s).toBeLessThan(148);
      // In a match.
      const d = w.during;
      expect(d.periods).toHaveLength(MATCH.periods);
      for (const s of [...d.periods, ...d.periods.map((period) => fill(d.ended, { period })), d.penalty, d.penalties, d.shoot, d.save, d.saved, d.missed]) expect(arcade(s) * (s.length > 11 ? 1 : 2), s).toBeLessThan(236);
      expect(arcade(`${d.each}. ${d.shoot}`)).toBeLessThan(238);
      expect(arcade(`${d.each}. ${d.save}`)).toBeLessThan(238);
      expect(row(d.aim, d.hold)).toBeLessThan(236);
      expect(row(d.move, d.dive)).toBeLessThan(236);
      expect(tiny(d.practice), d.practice).toBeLessThan(120);
      // After it.
      expect(arcade(w.tally.title), w.tally.title).toBeLessThan(190);
      for (const s of [`${w.tally.goals} 10 X 1,000`, `${w.tally.air} 10 X 500`, w.tally.clear, w.tally.all]) expect(tiny(s), s).toBeLessThan(140);
      expect(tiny(`3-2 ${w.tally.pens}`), w.tally.pens).toBeLessThan(90);
      for (const s of [w.lost.title, w.won.title]) expect(arcade(s) * 2, s).toBeLessThan(204);
      for (const s of w.lost.reached) expect(s.length > 24 ? tiny(s) : arcade(s), s).toBeLessThan(196);
      expect(tiny(w.lost.line), w.lost.line).toBeLessThan(196);
      for (const s of [...w.story.captions, ...w.won.lines]) {
        const lines = s.split('\n');
        expect(lines.length, s).toBeLessThanOrEqual(2);
        for (const l of lines) expect(arcade(l), l).toBeLessThan(228);
      }
      for (const s of w.story.poster) expect(Math.min(arcade(s), tiny(s)), s).toBeLessThan(93);
      expect(Math.min(arcade(w.story.banner), tiny(w.story.banner)), w.story.banner).toBeLessThan(135);
      expect(arcade(w.story.list), w.story.list).toBeLessThan(150);
      expect(row(w.story.next, w.story.skip)).toBeLessThan(236);
      for (const s of [w.initials.title, w.initials.champion]) expect(arcade(s), s).toBeLessThan(230);
      for (const s of w.scores.reached) expect(tiny(s), s).toBeLessThan(80);
      for (const s of [w.scores.dare.replace('{name}', 'WWW').replace('{score}', '188,888'), w.scores.beaten.replace('{name}', 'WWW'), w.scores.empty]) expect(tiny(s), s).toBeLessThan(230);
      // The tips and the album.
      expect(Object.keys(w.tips.list)).toEqual([...TIPS]);
      for (const [title, ...lines] of Object.values(w.tips.list)) {
        expect(arcade(title!), title).toBeLessThan(170);
        for (const l of lines) expect(tiny(l), l).toBeLessThan(218);
      }
      expect(Object.keys(w.stickers)).toEqual(STICKERS.map((s) => s.id));
      for (const { name, how } of [...Object.values(w.stickers), { name: w.album.secret, how: w.album.secretHow }]) {
        expect(arcade(name.toUpperCase()), name).toBeLessThan(232);
        expect(tiny(name.toUpperCase()), name).toBeLessThan(160);
        expect(tiny(how.toUpperCase()), how).toBeLessThan(234);
      }
      for (const s of Object.values(w.match)) expect(arcade(s) * (s.length > 11 ? 1 : 2), s).toBeLessThan(236);
      for (const s of [w.match.bicycle, w.match.volley, w.match.header, w.match.own, w.match.meteor, w.match.frost]) expect(arcade(`${s} ADORNINHO`), s).toBeLessThan(236);
    });
  }
});

describe('the displays on the console', () => {
  it('writes the score, the goals and the clock', () => {
    expect(formatHud({ score: 2500, period: 1, goals: [2, 1], time: 111.2 })).toEqual({ score: '002500', period: '01', goals: '2-1', time: '152' });
    expect(formatHud({ score: 0, period: 3, goals: [12, 10], time: 0 }).goals).toBe('12-10');
    expect(formatHud({ score: -5, period: 1, goals: [12, 0], time: 0 })).toEqual({ score: '000000', period: '01', goals: '12-0', time: '000' });
  });
});
