import { CUP } from '../tuning';
import { CLUBS, type ClubId } from './clubs';
import { PEOPLE, type PersonId } from './squads';
import { type Rng, seeded } from './rng';

/** How a match of the cup ended. Of a draw the penalties are told as well. */
export interface Result {
  score: [number, number];
  pens?: [number, number];
}

/** One playoff, from the draw to wherever it ends. It is plain data, so that it can be kept between matches. */
export interface Cup {
  seed: number;
  club: ClubId;
  mate: PersonId;
  /** The sixteen in the order of the draw: the first plays the second, and the winner whoever comes out of the next two. */
  draw: ClubId[];
  /** Who plays for each of the other fifteen. */
  pairs: Partial<Record<ClubId, [PersonId, PersonId]>>;
  /** The matches of each round that has been played, in the order of the draw. */
  results: Result[][];
  points: number;
  /** Goals for and against, over the whole cup. */
  goals: [number, number];
  /** False for a run begun by a shortcut, which has nothing to sign. */
  counts: boolean;
}

function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The draw: the clubs in any order, and the thirty people nobody has picked dealt out among the other fifteen. */
export function newCup(club: ClubId, mate: PersonId, seed: number): Cup {
  const rng = seeded(seed);
  const draw = shuffled(CLUBS, rng);
  const people = shuffled(PEOPLE.filter((p) => p !== mate), rng);
  const pairs: Cup['pairs'] = {};
  draw.filter((c) => c !== club).forEach((c, i) => (pairs[c] = [people[i * 2]!, people[i * 2 + 1]!]));
  return { seed, club, mate, draw, pairs, results: [], points: 0, goals: [0, 0], counts: true };
}

export const wonBy = (r: Result): 0 | 1 => (r.score[0] !== r.score[1] ? (r.score[0] > r.score[1] ? 0 : 1) : r.pens && r.pens[0] < r.pens[1] ? 1 : 0);

/** The clubs still in it at the start of a round, in the order of the draw. */
export function field(cup: Cup, round: number): ClubId[] {
  let left = cup.draw;
  for (const games of cup.results.slice(0, round)) left = games.map((g, i) => left[i * 2 + wonBy(g)]!);
  return left;
}

/** The round that is to be played next, from 0. */
export const roundOf = (cup: Cup): number => cup.results.length;

/** Who our club meets next. */
export function rivalOf(cup: Cup, round = roundOf(cup)): ClubId {
  const left = field(cup, round);
  return left[left.indexOf(cup.club) ^ 1]!;
}

export const isIn = (cup: Cup): boolean => field(cup, roundOf(cup)).includes(cup.club);
export const isChampion = (cup: Cup): boolean => roundOf(cup) >= CUP.rounds && isIn(cup);

/** A match nobody watches. */
function elsewhere(rng: Rng): Result {
  const goals = (): number => Math.floor(rng() * 3.2 + rng() * 2.4);
  const score: [number, number] = [goals(), goals()];
  if (score[0] !== score[1]) return { score };
  const [a, b] = [Math.floor(rng() * 3) + 1, Math.floor(rng() * 3) + 1];
  return { score, pens: a === b ? [a, a - 1] : [a, b] };
}

/** Our match of the round is over, and so are all the others. `ours` counts our goals first. */
export function played(cup: Cup, ours: Result, points: number): Cup {
  const round = roundOf(cup);
  const left = field(cup, round);
  const at = left.indexOf(cup.club);
  const rng = seeded((cup.seed ^ ((round + 1) * 0x9e3779b1)) >>> 0);
  const turn = <T>(p: [T, T]): [T, T] => (at % 2 ? [p[1], p[0]] : p);
  const games = Array.from({ length: left.length / 2 }, (_, i) => {
    const other = elsewhere(rng);
    return i === at >> 1 ? { score: turn(ours.score), ...(ours.pens ? { pens: turn(ours.pens) } : {}) } : other;
  });
  return { ...cup, results: [...cup.results, games], points: cup.points + points, goals: [cup.goals[0] + ours.score[0], cup.goals[1] + ours.score[1]] };
}

/** A cup that came out of storage, if it is whole and still going on. */
export function readCup(raw: unknown): Cup | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const c = raw as Cup;
  try {
    if (!CLUBS.includes(c.club) || !PEOPLE.includes(c.mate)) return undefined;
    if (c.draw.length !== CUP.clubs || new Set(c.draw).size !== CUP.clubs || !c.draw.every((k) => CLUBS.includes(k))) return undefined;
    for (const k of c.draw) if (k !== c.club && !(c.pairs[k]?.length === 2 && c.pairs[k].every((p) => PEOPLE.includes(p)))) return undefined;
    if (!Number.isFinite(c.points) || !Number.isFinite(c.seed) || c.goals.length !== 2) return undefined;
    if (c.results.length >= CUP.rounds || !c.results.every((r, i) => r.length === CUP.clubs >> (i + 1))) return undefined;
    return isIn(c) ? c : undefined;
  } catch {
    return undefined;
  }
}
