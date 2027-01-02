/**
 * The trials of the bench (`src/ui/bench.ts`): each does one thing many times more than a match does. The
 * first bench, in v1.1.2, cleared the drawing and the sound effects: 60,000 pictures and 9,000 sounds.
 */
export const TRIALS = [
  { id: 'music', what: 'seconds of music', each: 0.2 },
  { id: 'joystick, old', what: 'moves', each: 12 },
  { id: 'joystick, new', what: 'moves', each: 12 },
  { id: 'displays', what: 'changes', each: 2 },
  { id: 'saving', what: 'saves', each: 4 },
] as const;
/** Each lasts this long. */
export const TRIAL = 60;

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
  /** The version it was for: another one starts again. */
  version: string;
  done: Outcome[];
  now?: { trial: number; seconds: number; count: number; left?: boolean };
}

export function cleanBench(v: unknown, version: string): Bench {
  const b = v as Partial<Bench> | null | undefined;
  if (typeof b !== 'object' || b === null || b.version !== version || !Array.isArray(b.done)) return { version, done: [] };
  return { version, done: b.done, ...(b.now ? { now: b.now } : {}) };
}

/** The page has been opened: a trial that was running and never ended was cut short by the phone. */
export function opened(b: Bench): Bench {
  if (!b.now) return b;
  const { trial, seconds, count, left } = b.now;
  return { version: b.version, done: [...b.done, { trial, seconds, count, end: left ? 'left' : 'CUT SHORT' }] };
}

export const nextTrial = (b: Bench): number | undefined => {
  const n = TRIALS.findIndex((_, i) => !b.done.some((o) => o.trial === i));
  return n < 0 ? undefined : n;
};

export const results = (b: Bench): string => b.done.map((o) => `${TRIALS[o.trial]?.id}: ${o.end}\n  ${Math.round(o.count)} ${TRIALS[o.trial]?.what} in ${Math.round(o.seconds)} s`).join('\n');
