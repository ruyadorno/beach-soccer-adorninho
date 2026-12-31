/**
 * Every move: how many frames it has and how long each lasts, in milliseconds. The pictures are
 * laid out by `tools/art/export.py`, which writes the same numbers beside them, and
 * `tests/art.test.ts` checks that the two agree.
 */
export const MOVES = {
  idle: { n: 4, ms: 220 },
  run: { n: 8, ms: 85 },
  sprint: { n: 8, ms: 65 },
  carry: { n: 8, ms: 72 },
  dash: { n: 8, ms: 62 },
  hold: { n: 2, ms: 420 },
  trap: { n: 2, ms: 90 },
  cut: { n: 3, ms: 75 },
  drag: { n: 4, ms: 72 },
  flick: { n: 4, ms: 80 },
  shoot: { n: 5, ms: 70 },
  volley: { n: 4, ms: 75 },
  bike: { n: 7, ms: 75 },
  head: { n: 3, ms: 90 },
  chest: { n: 2, ms: 110 },
  tackle: { n: 4, ms: 90 },
  poke: { n: 3, ms: 70 },
  mark: { n: 2, ms: 260 },
  fall: { n: 3, ms: 120 },
  save: { n: 3, ms: 100 },
  celebrate: { n: 6, ms: 95 },
  sad: { n: 2, ms: 400 },
} as const;
export type Move = keyof typeof MOVES;

export const REF_MOVES = { idle: { n: 4, ms: 220 }, run: { n: 8, ms: 85 }, whistle: { n: 2, ms: 300 } } as const;
export type RefMove = keyof typeof REF_MOVES;

/** The moves that are drawn in every direction. The rest are only ever seen from the side. */
export const TURNED: ReadonlySet<string> = new Set<Move>(['idle', 'run', 'sprint', 'carry', 'dash', 'hold', 'trap', 'cut', 'drag', 'flick', 'shoot', 'poke']);

/** In a run with the ball, the frame each foot meets it on. `tools/art/soccer_anims.py` draws the toe there. */
export const TOE = [7, 3] as const;

/** The way somebody is turned, in eighths: 0 right, 2 toward us, 4 left, 6 away. The left ones are the right ones mirrored. */
export function viewOf(turn: number): { suffix: '' | '@df' | '@f' | '@db' | '@b'; eighth: number } {
  const k = ((Math.round(turn / 45) % 8) + 8) % 8;
  return { suffix: (['', '@df', '@f', '@df', '', '@db', '@b', '@db'] as const)[k]!, eighth: k };
}

/** The frame a move is on after `seconds`, going round or staying on its last. */
export function frameAt(move: { n: number; ms: number }, seconds: number, round: boolean): number {
  const i = Math.floor((seconds * 1000) / move.ms);
  return round ? i % move.n : Math.min(i, move.n - 1);
}
