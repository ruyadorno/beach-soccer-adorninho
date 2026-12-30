import type { Person } from './man';

const person = (id: string, name: string, pace: number, shot: number, touch: number, steal: number, guard: number): Person => ({ id, name, stats: { pace, shot, touch, steal, guard } });

/** The people of the proof of concept. All thirty-two, with their numbers, are in `tools/art/people.py`. */
export const ADORNINHO = person('adorninho', 'ADORNINHO', 4, 4, 4, 4, 4);
export const TRANCA = person('tranca', 'TRANCA', 4, 3, 5, 2, 1);
export const BIA = person('menina', 'BIA', 5, 2, 4, 3, 1);
export const JAMANTA = person('jamanta', 'JAMANTA', 1, 5, 2, 3, 4);

export interface Club {
  id: string;
  code: string;
}
export const VULTURES: Club = { id: 'vultures', code: 'VUL' };
export const PORKS: Club = { id: 'porks', code: 'POR' };

/** The seven boards under the stand. Every match has its own, and all seven come round before one comes back. */
export const BOARDS = ['painted', 'calcadao', 'chita', 'cordel', 'led', 'sunset', 'azulejo'] as const;
export type Board = (typeof BOARDS)[number];

export function boardFor(match: number): Board {
  const n = BOARDS.length;
  return BOARDS[((Math.floor(match) % n) + n) % n]!;
}
