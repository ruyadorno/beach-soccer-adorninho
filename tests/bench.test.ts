import { describe, expect, it } from 'vitest';
import { roomFor } from '../src/game/room';
import { TRIALS, cleanBench, nextTrial, opened, results } from '../src/game/trials';

describe('what is sent to the graphics chip', () => {
  it('comes in a few sizes, never more than there is', () => {
    const sizes = new Set(Array.from({ length: 3000 }, (_, i) => roomFor(i * 28 + 28, 65536)));
    expect([...sizes]).toEqual([4096, 8192, 16384, 32768, 65536]);
    for (const n of [1, 4096, 4097, 60000]) expect(roomFor(n, 65536)).toBeGreaterThanOrEqual(n);
    expect(roomFor(100, 2000)).toBe(2000);
  });
});

describe('the bench', () => {
  it('goes on with the next trial when the phone has closed it', () => {
    const b = opened({ version: 'v1', done: [], now: { trial: 0, seconds: 40, count: 2000 } });
    expect(b.done[0]!.end).toBe('CUT SHORT');
    expect(b.now).toBeUndefined();
    expect(nextTrial(b)).toBe(1);
    expect(results(b)).toContain(`2000 ${TRIALS[0].what} in 40 s`);
    expect(opened({ version: 'v1', done: [], now: { trial: 0, seconds: 1, count: 1, left: true } }).done[0]!.end).toBe('left');
  });

  it('ends after the last one, and starts from nothing it can read', () => {
    expect(nextTrial({ version: 'v1', done: TRIALS.map((_, trial) => ({ trial, seconds: 1, count: 1, end: 'fine' as const })) })).toBeUndefined();
    expect(cleanBench('x', 'v1')).toEqual({ version: 'v1', done: [] });
    expect(cleanBench({ version: 'v0', done: [{}] }, 'v1').done).toEqual([]);
  });
});
