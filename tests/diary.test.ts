import { describe, expect, it } from 'vitest';
import { VERSION } from '../src/config';
import { VISITS, type Visit, cleanVisits, ending, noted, report } from '../src/game/diary';

const visit = (began: number, more: Partial<Visit> = {}): Visit => ({ began, lasted: 251, seen: 250, played: 200, where: 'Match', fps: 60, sound: true, opened: 'navigate', as: 'in a browser', ...more });

describe('the version', () => {
  it('is semver, and short enough for the corner of the title', () => {
    expect(VERSION).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(VERSION.length).toBeLessThanOrEqual(9);
  });
});

describe('the diary of the visits', () => {
  it('tells a visit that was cut short from one that was left', () => {
    expect(ending(visit(1), 9)).toBe('CUT SHORT');
    expect(ending(visit(1, { bye: 'left' }), 9)).toBe('left');
    expect(ending(visit(1, { bye: 'hidden' }), 9)).toBe('closed out of sight');
    expect(ending(visit(9), 9)).toBe('this one');
  });

  it('writes over its own note and keeps only the last visits', () => {
    let all: Visit[] = [];
    for (let i = 1; i <= VISITS + 3; i++) all = noted(noted(all, visit(i)), visit(i, { lasted: i }));
    expect(all).toHaveLength(VISITS);
    expect(all.at(-1)).toMatchObject({ began: VISITS + 3, lasted: VISITS + 3 });
  });

  it('reads what was kept with care', () => {
    expect(cleanVisits('no')).toEqual([]);
    expect(cleanVisits([null, { began: 1 }, visit(2)])).toEqual([visit(2)]);
  });

  it('says how long it lasted, newest first', () => {
    const text = report([visit(1), visit(2, { trouble: 'error: x', version: 'v1.2.3' })], 2);
    expect(text).toContain('UTC, v1.2.3: this one');
    expect(text).toContain('lasted 4:11');
    expect(text.indexOf('this one')).toBeLessThan(text.indexOf('CUT SHORT'));
    expect(text).toContain('error: x');
  });
});
