import { describe, expect, it } from 'vitest';
import { Fingers } from '../src/input/fingers';
import { Intents } from '../src/input/intents';

const pad = (): { i: Intents; f: Fingers } => {
  const i = new Intents();
  return { i, f: new Fingers(i, 'touch') };
};

describe('fingers on the buttons', () => {
  it('presses, slides to the next button and lifts', () => {
    const { i, f } = pad();
    f.at(1, 'sea');
    expect(i.takePress('sea')).toBe(true);
    f.at(1, 'run');
    expect([i.isDown('sea'), i.isDown('run')]).toEqual([false, true]);
    f.at(1, undefined);
    expect(i.isDown('run')).toBe(false);
    f.at(1, 'run');
    f.lift(1);
    expect(i.isDown('run')).toBe(false);
  });

  it('holds three buttons with three fingers', () => {
    const { i, f } = pad();
    f.sync([[1, 'sea'], [2, 'run'], [3, 'stand']]);
    expect([i.isDown('sea'), i.isDown('run'), i.isDown('stand')]).toEqual([true, true, true]);
    f.sync([[2, 'run']]);
    expect([i.isDown('sea'), i.isDown('run'), i.isDown('stand')]).toEqual([false, true, false]);
  });

  it('does not press again for a finger that stays put', () => {
    const { i, f } = pad();
    f.sync([[1, 'stand']]);
    expect(i.takePress('stand')).toBe(true);
    f.sync([[1, 'stand']]);
    f.sync([[1, 'stand'], [2, 'sea']]);
    expect(i.takePress('stand')).toBe(false);
  });

  // The bug: a phone drops the "finger lifted" event, and the button never answers again.
  it('lets go of a finger whose lift was never reported, at the next touch', () => {
    const { i, f } = pad();
    f.sync([[1, 'stand'], [2, 'run']]);
    i.takePress('stand');
    // Finger 1 lifted and nobody said so. Finger 3 now taps jump.
    f.sync([[2, 'run'], [3, 'stand']]);
    expect(i.takePress('stand')).toBe(true);
    f.sync([[2, 'run']]);
    expect(i.isDown('stand')).toBe(false);
  });

  it('gives the button to the finger that lands on it, even with a stale one still listed', () => {
    const { i, f } = pad();
    f.at(1, 'stand');
    i.takePress('stand');
    // Finger 1 is gone but was never lifted here. A new finger taps jump twice.
    f.at(2, 'stand');
    expect(i.takePress('stand')).toBe(true);
    f.lift(2);
    expect(i.isDown('stand')).toBe(false);
    f.at(3, 'stand');
    expect(i.takePress('stand')).toBe(true);
    f.lift(3);
    expect(i.isDown('stand')).toBe(false);
  });

  it('keeps quiet about a finger that lost its button to a newer one', () => {
    const { i, f } = pad();
    f.at(1, 'stand');
    f.at(2, 'stand');
    i.takePress('stand');
    f.at(1, 'stand');
    expect(i.takePress('stand')).toBe(false);
    f.lift(1);
    expect(i.isDown('stand')).toBe(true);
    f.lift(2);
    expect(i.isDown('stand')).toBe(false);
  });

  it('stays quiet for a finger that was down while everything was released', () => {
    const { i, f } = pad();
    f.sync([[1, 'run']]);
    i.releaseAll();
    i.flush();
    f.sync([[1, 'run']]);
    expect(i.isDown('run')).toBe(false);
    f.sync([]);
    f.sync([[2, 'run']]);
    expect(i.takePress('run')).toBe(true);
  });
});
