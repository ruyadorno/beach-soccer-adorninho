import { describe, expect, it } from 'vitest';
import { STILL } from '../src/game/man';
import { Match } from '../src/game/match';
import { Replay, Tape } from '../src/game/replay';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from '../src/game/squads';
import { BAR, REPLAY } from '../src/tuning';

const DT = 1 / 120;
const REF = { x: 0, face: 1 as const, speed: 0, clock: 0, blow: 0 };
const people = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;
const taped = (seconds: number): { m: Match; tape: Tape } => {
  const m = new Match({ people, seed: 2, auto: true });
  const tape = new Tape();
  for (let t = 0; t < seconds; t += DT) {
    m.step(DT);
    tape.record(m, REF, m.take());
  }
  return { m, tape };
};
const run = (r: Replay, seconds: number, stick = 0): number => {
  let n = 0;
  for (let t = 0; t < seconds; t += 1 / 60) n += r.step(1 / 60, stick).length;
  return n;
};

describe('the tape', () => {
  it('keeps the last seconds and no more, and what is on it does not change', () => {
    const { m, tape } = taped(20);
    const first = tape.instants[0]!;
    expect(m.t - first.t).toBeGreaterThan(REPLAY.keep - 0.1);
    expect(m.t - first.t).toBeLessThan(REPLAY.keep + 2.1);
    const last = tape.instants.at(-1)!;
    const x = last.men[0]!.x;
    for (let i = 0; i < 120; i++) m.step(DT);
    expect(last.men[0]!.x).toBe(x);
    expect(tape.since(m.t - 3).length).toBeGreaterThan(200);
  });
});

describe('who has the ball', () => {
  it('is on the tape as a place in the team, and a loose ball is nobody\'s', () => {
    const m = new Match({ people, seed: 2, alone: true });
    while (m.phase !== 'play') m.step(DT);
    const tape = new Tape();
    m.men.forEach((man, i) => {
      m.owner = man;
      expect(tape.record(m, REF).owner).toBe(i);
    });
    m.owner = undefined;
    expect(tape.record(m, REF).owner).toBeUndefined();
  });
});

describe('a replay', () => {
  const clip = (): Replay => {
    const { m, tape } = taped(8);
    return new Replay(tape.since(m.t - 4), m.t - 1.5);
  };
  it('plays to the end by itself, through every instant once, slower around the kick', () => {
    const r = clip();
    let seconds = 0;
    let n = 1;
    while (!r.done && seconds < 20) {
      n += r.step(1 / 60, 0).length;
      seconds += 1 / 60;
    }
    expect(n).toBe(r.instants.length);
    expect(seconds).toBeGreaterThan(r.long / REPLAY.pace + 0.5);
    expect(seconds).toBeLessThan(8);
  });
  it('stands still when paused, and the joystick still winds it both ways', () => {
    const r = clip();
    run(r, 1);
    r.paused = true;
    const at = r.at;
    expect(run(r, 1)).toBe(0);
    expect(r.at).toBe(at);
    run(r, 0.3, 1);
    expect(r.at).toBeCloseTo(at + 0.3 * REPLAY.fast, 1);
    const far = r.index;
    expect(run(r, 0.2, -1)).toBe(0);
    expect(r.index).toBeLessThan(far);
  });
  it('stops at the beginning, and waits at the end while it is paused', () => {
    const r = clip();
    run(r, 1);
    run(r, 9, -1);
    expect([r.at, r.index]).toEqual([0, 0]);
    r.paused = true;
    run(r, 9, 1);
    expect(r.done).toBe(false);
    r.paused = false;
    expect(r.done).toBe(true);
  });
});

describe('the power bar', () => {
  const playing = (): Match => {
    const m = new Match({ people, seed: 5 });
    while (m.phase !== 'play') m.step(DT);
    return m;
  };
  const kick = (special: boolean): number => {
    const m = playing();
    for (let i = 0; i < 100; i++) {
      m.men[2].x = 20;
      m.men[3].x = 30;
      m.step(DT, i === 0 ? { ...STILL, act: { do: 'shoot', power: 0.5, tilt: 0, special } } : STILL);
    }
    return m.bar;
  };
  it('gets something from every kick, and much more from a bicycle', () => {
    expect(kick(false)).toBeCloseTo(BAR.shoot);
    expect(kick(true)).toBeCloseTo(BAR.bike);
    expect(BAR.bike).toBeGreaterThan(BAR.shoot * 5);
  });
  it('makes him better at everything when it is full, and then empties', () => {
    const m = playing();
    m.bar = 0.99;
    let heard = 0;
    m.step(DT, { ...STILL, act: { do: 'shoot', power: 0.5, tilt: 0 } });
    for (let i = 0; i < 60; i++) {
      m.step(DT);
      heard += m.take().filter((e) => e.what === 'super').length;
    }
    expect(heard).toBe(1);
    expect(m.fired).toBe(true);
    for (const [k, v] of Object.entries(BAR.stats)) expect(m.hero.stats[k as keyof typeof BAR.stats]).toBe(4 + v);
    expect(m.men[1].stats).toEqual(TRANCA.stats);
    const was = m.bar;
    for (let t = 0; t < BAR.seconds; t += DT) m.hero.step(DT, false);
    m.step(DT);
    expect(was).toBeGreaterThan(0.9);
    expect(m.fired).toBe(false);
    expect(m.bar).toBeLessThan(0.05);
    expect(m.hero.stats).toEqual(ADORNINHO.stats);
  });
});
