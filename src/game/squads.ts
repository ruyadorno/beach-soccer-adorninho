import type { Person } from './man';
import wardrobe from './wardrobe.json';

export type PersonId = keyof typeof wardrobe.people;
const person = (id: PersonId): Person => ({ id, ...wardrobe.people[id] });

/** The thirty-one people of the beach. No two have the same numbers. They are drawn in `tools/art/people.py`. */
export const PEOPLE: readonly PersonId[] = (Object.keys(wardrobe.people) as PersonId[]).filter((id) => id !== 'adorninho');
export const personOf = person;

export const ADORNINHO = person('adorninho');
export const TRANCA = person('tranca');
export const BIA = person('menina');
export const JAMANTA = person('jamanta');

/** The seven boards under the stand. Every match has its own, and all seven come round before one comes back. */
export const BOARDS = ['painted', 'calcadao', 'chita', 'cordel', 'led', 'sunset', 'azulejo'] as const;
export type Board = (typeof BOARDS)[number];

export function boardFor(match: number): Board {
  const n = BOARDS.length;
  return BOARDS[((Math.floor(match) % n) + n) % n]!;
}
