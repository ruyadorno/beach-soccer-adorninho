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
    f.at(1, 'pass');
    expect(i.takePress('pass')).toBe(true);
    f.at(1, 'shoot');
    expect([i.isDown('pass'), i.isDown('shoot')]).toEqual([false, true]);
    f.at(1, undefined);
    expect(i.isDown('shoot')).toBe(false);
    f.at(1, 'shoot');
    f.lift(1);
    expect(i.isDown('shoot')).toBe(false);
  });

  it('holds both buttons with two fingers', () => {
    const { i, f } = pad();
    f.sync([[1, 'pass'], [2, 'shoot']]);
    expect([i.isDown('pass'), i.isDown('shoot')]).toEqual([true, true]);
    f.sync([[2, 'shoot']]);
    expect([i.isDown('pass'), i.isDown('shoot')]).toEqual([false, true]);
  });

  it('does not press again for a finger that stays put', () => {
    const { i, f } = pad();
    f.sync([[1, 'pass']]);
    expect(i.takePress('pass')).toBe(true);
    f.sync([[1, 'pass']]);
    f.sync([[1, 'pass'], [2, 'shoot']]);
    expect(i.takePress('pass')).toBe(false);
  });

  // The bug: a phone drops the "finger lifted" event, and the button never answers again.
  it('lets go of a finger whose lift was never reported, at the next touch', () => {
    const { i, f } = pad();
    f.sync([[1, 'pass'], [2, 'shoot']]);
    i.takePress('pass');
    // Finger 1 lifted and nobody said so. Finger 3 now taps it.
    f.sync([[2, 'shoot'], [3, 'pass']]);
    expect(i.takePress('pass')).toBe(true);
    f.sync([[2, 'shoot']]);
    expect(i.isDown('pass')).toBe(false);
  });

  it('gives the button to the finger that lands on it, even with a stale one still listed', () => {
    const { i, f } = pad();
    f.at(1, 'pass');
    i.takePress('pass');
    // Finger 1 is gone but was never lifted here. A new finger taps it twice.
    f.at(2, 'pass');
    expect(i.takePress('pass')).toBe(true);
    f.lift(2);
    expect(i.isDown('pass')).toBe(false);
    f.at(3, 'pass');
    expect(i.takePress('pass')).toBe(true);
    f.lift(3);
    expect(i.isDown('pass')).toBe(false);
  });

  it('keeps quiet about a finger that lost its button to a newer one', () => {
    const { i, f } = pad();
    f.at(1, 'pass');
    f.at(2, 'pass');
    i.takePress('pass');
    f.at(1, 'pass');
    expect(i.takePress('pass')).toBe(false);
    f.lift(1);
    expect(i.isDown('pass')).toBe(true);
    f.lift(2);
    expect(i.isDown('pass')).toBe(false);
  });

  it('stays quiet for a finger that was down while everything was released', () => {
    const { i, f } = pad();
    f.sync([[1, 'shoot']]);
    i.releaseAll();
    i.flush();
    f.sync([[1, 'shoot']]);
    expect(i.isDown('shoot')).toBe(false);
    f.sync([]);
    f.sync([[2, 'shoot']]);
    expect(i.takePress('shoot')).toBe(true);
  });
});
