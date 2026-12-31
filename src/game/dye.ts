import type { Kit } from './clubs';
import wardrobe from './wardrobe.json';

/**
 * Dresses the people. Their sheets have the kit in no colours yet: such a pixel is solid, with a blue of
 * 255, its place on the kit in red and the light on it in green (`tools/art/code_kit.py`). One sheet a
 * person does for all sixteen clubs, and any two kits can meet.
 */
const LINE = 32;
const INNER = 16;

type Colour = [number, number, number];
const rgb = (h: string): Colour => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Colour;
const pack = ([r, g, b]: Colour): number => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const mix = (a: Colour, b: Colour, k: number): Colour => a.map((v, i) => Math.trunc(v * (1 - k) + b[i]! * k)) as Colour;

/** For each place on a kit, the colour of each light: 48 to a place. `regions` says which of the kit's colours every pattern has there. */
export function paletteOf(kit: Kit, regions: readonly string[]): Uint32Array {
  const out = new Uint32Array(regions.length * 48);
  regions.forEach((r, i) => {
    const which = r === 's' ? 3 : Number(r[kit.pattern]);
    const tones = kit.tones[which]!.map(rgb);
    const line = mix([0, 0, 0], tones[0]!, 0.55);
    wardrobe.bands.forEach(([first, second], band) => {
      const lit = tones[(which === 1 || which === 3 ? second : first)!]!;
      out[i * 48 + band] = pack(lit);
      out[i * 48 + INNER + band] = pack(mix(lit, line, 0.55));
    });
    out[i * 48 + LINE] = pack(line);
  });
  return out;
}

/** Colours the marked pixels in place. The machines this runs on all keep red first. */
export function dye(pixels: Uint8ClampedArray, palette: Uint32Array): void {
  const px = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2);
  for (let i = 0; i < px.length; i++) {
    const p = px[i]!;
    const green = (p >>> 8) & 255;
    // Blue and alpha full, and the light in the last six bits of green. The first two are for more places than red can count.
    if (p >>> 16 !== 0xffff || green >= 192 || (green & 63) >= 48) continue;
    const c = palette[((green >> 6) * 256 + (p & 255)) * 48 + (green & 63)];
    if (c) px[i] = c;
  }
}

/** The stand in the colours of the two clubs. Its fans' shirts are marked with a green of 60, and washed in the blue the rest already has. */
export function dyeStand(pixels: Uint8ClampedArray, us: readonly [string, string], them: readonly [string, string]): void {
  const { blue, how } = wardrobe.wash;
  const palette = [us, them].flatMap(([a, b]) => [mix([0, 0, 0], rgb(a), 1), mix([0, 0, 0], rgb(a), 0.74), rgb(b)]).flatMap((c) => how.map((k) => pack(mix(c, blue as Colour, k))));
  const px = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2);
  for (let i = 0; i < px.length; i++) if (px[i]! >>> 8 === 0xffff3c) px[i] = palette[px[i]! & 255] ?? px[i]!;
}
