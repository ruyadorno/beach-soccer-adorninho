/** The trials of the bench (`src/ui/bench.ts`): each does one thing many times faster than a match does. */
export const TRIALS = [
  { id: 'sound, new', what: 'sounds', most: 4500 },
  { id: 'sound, old', what: 'sounds', most: 4500 },
  { id: 'picture, new', what: 'frames', most: 30000 },
  { id: 'picture, old', what: 'frames', most: 30000 },
] as const;

export type TrialEnd = 'fine' | 'CUT SHORT' | 'left';
export interface Outcome {
  /** Which of `TRIALS`. */
  trial: number;
  seconds: number;
  count: number;
  end: TrialEnd;
}
/** What is kept between two loads of the page. `now` is the trial that is running, or was. */
export interface Bench {
  done: Outcome[];
  now?: { trial: number; seconds: number; count: number; left?: boolean };
}

export function cleanBench(v: unknown): Bench {
  const b = v as Partial<Bench> | null | undefined;
  if (typeof b !== 'object' || b === null || !Array.isArray(b.done)) return { done: [] };
  return { done: b.done, ...(b.now ? { now: b.now } : {}) };
}

/** The page has been opened: a trial that was running and never ended was cut short by the phone. */
export function opened(b: Bench): Bench {
  if (!b.now) return b;
  const { trial, seconds, count, left } = b.now;
  return { done: [...b.done, { trial, seconds, count, end: left ? 'left' : 'CUT SHORT' }] };
}

export const nextTrial = (b: Bench): number | undefined => {
  const n = TRIALS.findIndex((_, i) => !b.done.some((o) => o.trial === i));
  return n < 0 ? undefined : n;
};

export const results = (b: Bench): string => b.done.map((o) => `${TRIALS[o.trial]?.id}: ${o.end}\n  ${o.count} ${TRIALS[o.trial]?.what} in ${Math.round(o.seconds)} s`).join('\n');
