import { STYLES } from '../tuning';
import { seeded } from './rng';

/** The eight ways to play that somebody can get. */
export type StyleId = Exclude<keyof typeof STYLES, 'plain'>;
export const STYLE_IDS = (Object.keys(STYLES) as Array<keyof typeof STYLES>).filter((s): s is StyleId => s !== 'plain');

/** One for Adorninho's teammate and one for each rival, all different. Chance is the seed's, apart from the match's own. */
export type Styles = readonly [StyleId, StyleId, StyleId];

export function drawStyles(seed: number): Styles {
  const rng = seeded(seed ^ 0x5717e5);
  const bag = [...STYLE_IDS];
  const one = (): StyleId => bag.splice(Math.floor(rng() * bag.length), 1)[0]!;
  return [one(), one(), one()];
}
