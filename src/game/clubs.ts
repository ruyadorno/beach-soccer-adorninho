import wardrobe from './wardrobe.json';

/** The sixteen clubs. They are looks and names, and nothing else: no club is better than another. */
export type ClubId = keyof typeof wardrobe.clubs;
export const CLUBS = Object.keys(wardrobe.clubs) as ClubId[];

/** A shirt and shorts: which pattern, and five tones, dark to light, of its colours A, B and C and of the shorts. */
export interface Kit {
  pattern: number;
  tones: readonly (readonly string[])[];
}

export const codeOf = (c: ClubId): string => wardrobe.clubs[c].code;
/** The two colours a club's fans come in. */
export const standOf = (c: ClubId): readonly [string, string] => wardrobe.clubs[c].stand as [string, string];
export const kitOf = (c: ClubId, second = false): Kit => wardrobe.clubs[c].kits[second ? 1 : 0]!;

/** How much of the body each of the kit's four colours covers, for each pattern. */
const COVER: Readonly<Record<string, readonly [number, number, number, number]>> = {
  plain: [0.62, 0, 0.03, 0.35],
  stripes: [0.33, 0.29, 0.03, 0.35],
  tristripes: [0.24, 0.2, 0.21, 0.35],
  hoops: [0.33, 0.29, 0.03, 0.35],
  trihoops: [0.22, 0.2, 0.23, 0.35],
  sash: [0.47, 0.15, 0.03, 0.35],
  chest: [0.4, 0.11, 0.14, 0.35],
  yoke: [0.24, 0.32, 0.09, 0.35],
  sleeves: [0.4, 0.22, 0.03, 0.35],
  halves: [0.32, 0.3, 0.03, 0.35],
};

const rgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];

/** The colour a kit is from far away, where only its shirt and its shorts are told apart. */
function blur(k: Kit): [shirt: number[], shorts: number[]] {
  const cover = COVER[wardrobe.patterns[k.pattern]!]!;
  const all = cover[0] + cover[1] + cover[2];
  const shirt = [0, 1, 2].map((i) => k.tones.slice(0, 3).reduce((n, t, j) => n + (rgb(t[2]!)[i]! * cover[j]!) / all, 0));
  return [shirt, rgb(k.tones[3]![2]!)];
}

/** How far apart two kits look, from 0 for the same one. */
export function apart(p: Kit, q: Kit): number {
  const [a, b] = blur(p);
  const [c, d] = blur(q);
  const far = (u: number[], v: number[]): number => Math.hypot((u[0]! - v[0]!) * 0.9, (u[1]! - v[1]!) * 1.2, (u[2]! - v[2]!) * 0.7);
  return far(a!, c!) * 0.75 + far(b!, d!) * 0.25;
}

/** Nearer than this they would be mixed up on the sand. */
export const ALIKE = 95;

/** What two clubs wear against each other: ours its first kit, always, and theirs the second one if the first is too much like it. */
export function kitsFor(us: ClubId, them: ClubId): readonly [Kit, Kit] {
  const ours = kitOf(us);
  const [first, second] = [kitOf(them), kitOf(them, true)];
  return [ours, apart(ours, first) >= ALIKE || apart(ours, first) >= apart(ours, second) ? first : second];
}
