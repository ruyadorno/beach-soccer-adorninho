import { describe, expect, it } from 'vitest';
import { kitOf, standOf } from '../src/game/clubs';
import { dye, dyeStand, paletteOf } from '../src/game/dye';

const hex = (px: Uint8ClampedArray, i: number): string => `#${Array.from(px.slice(i * 4, i * 4 + 3), (v) => v.toString(16).padStart(2, '0')).join('')}`;

describe('dyeing', () => {
  it('colours the marked pixels and leaves the rest alone', () => {
    const kit = kitOf('lions');
    // More places than one byte counts: the 300th is on the second page.
    const regions = Array.from({ length: 320 }, (_, i) => (i === 300 ? 's' : '0'.repeat(10)));
    const px = new Uint8ClampedArray([3, 5, 255, 255, 300 - 256, 64 + 5, 255, 255, 10, 20, 30, 255, 3, 5, 255, 0, 255, 255, 255, 255]);
    dye(px, paletteOf(kit, regions));
    expect(kit.tones[0]).toContain(hex(px, 0));
    expect(kit.tones[3]).toContain(hex(px, 1));
    expect(hex(px, 2)).toBe('#0a141e');
    expect(Array.from(px.slice(12))).toEqual([3, 5, 255, 0, 255, 255, 255, 255]);
  });
  it('dresses the stand in the colours of both clubs', () => {
    const marks = [0, 3 * 3].flatMap((red) => [red, 60, 255, 255]);
    const one = new Uint8ClampedArray(marks);
    const two = new Uint8ClampedArray(marks);
    dyeStand(one, standOf('vultures'), standOf('whales'));
    dyeStand(two, standOf('vultures'), standOf('lions'));
    expect(hex(one, 0)).toBe(hex(two, 0));
    expect(hex(one, 1)).not.toBe(hex(two, 1));
  });
});
