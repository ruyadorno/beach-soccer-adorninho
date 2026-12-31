import { describe, expect, it } from 'vitest';
import { Demo, TIPS, type Tip } from '../src/game/tips';
import { EN } from '../src/strings/en';

/** Plays a tip once, and says what was heard and how it stood at the end. */
function play(tip: Tip): { heard: string[]; demo: Demo } {
  const demo = new Demo(tip);
  const heard: string[] = [];
  for (let i = 0; i < 1200; i++) {
    if (demo.step(1 / 120)) return { heard, demo };
    for (const e of demo.match.take()) heard.push(e.kind ? `${e.what}:${e.kind}` : e.power ? `${e.what}:${e.power}` : e.what);
  }
  throw new Error(`${tip} never ends`);
}

describe('tips', () => {
  it('has words for every one, and no others', () => expect(Object.keys(EN.tips.list)).toEqual([...TIPS]));
  const shows: Partial<Record<Tip, string[]>> = {
    pass: ['kick:flick'],
    shoot: ['kick:shoot', 'goal'],
    aim: ['kick:shoot', 'goal'],
    volley: ['kick:volley', 'goal'],
    bike: ['kick:bike', 'goal'],
    poke: ['steal'],
    slide: ['slide', 'steal'],
    gold: ['take:gold', 'charged:shoot', 'goal'],
    spot: ['kick:shoot', 'scored'],
  };
  for (const [tip, must] of Object.entries(shows)) it(`${tip} shows what it says`, () => expect(play(tip as Tip).heard).toEqual(expect.arrayContaining(must)));
  it('passes and lobs get to the teammate', () => {
    for (const tip of ['pass', 'lob'] as const) {
      const demo = new Demo(tip);
      let got = false;
      while (!demo.step(1 / 120)) got ||= demo.match.owner === demo.match.men[1];
      expect(got, tip).toBe(true);
    }
  });
  it('the ball stays with him in the ones about running', () => {
    for (const tip of ['run', 'turn'] as const) {
      const demo = new Demo(tip);
      while (!demo.step(1 / 120)) expect(demo.match.owner, `${tip} ${demo.t}`).toBe(demo.match.hero);
    }
  });
});
