/**
 * What the game notes down about each visit. A phone that closes a page says nothing to it, before or
 * after, so the page writes down every few seconds that it is alive, and says goodbye when it is left.
 * A visit with no goodbye was closed by the phone. It stays on the device; `?report` shows it.
 */
export interface Visit {
  /** When it began, in milliseconds since 1970. */
  began: number;
  /** The version of the game. The first visits that were kept have none. */
  version?: string;
  /** Seconds it had lasted at the last note, and how many of them in sight. */
  lasted: number;
  seen: number;
  /** Seconds of play so far. */
  played: number;
  /** The scene that was on, and the period and the clock of a match. */
  where: string;
  /** Frames a second since the note before. */
  fps: number;
  sound: boolean;
  /** How the page was opened: `navigate`, `reload` or `back_forward`. */
  opened: string;
  /** Inside another page, on the home screen, or in a browser. */
  as: string;
  /** What went wrong, if something did: an error, or the graphics chip letting go of the picture. */
  trouble?: string;
  bye?: 'left' | 'hidden';
}

/** The last ones are enough. */
export const VISITS = 8;

export function cleanVisits(v: unknown): Visit[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is Visit => typeof x === 'object' && x !== null && ['began', 'lasted', 'seen', 'played', 'fps'].every((k) => Number.isFinite((x as Record<string, unknown>)[k])) && typeof x.where === 'string').slice(-VISITS);
}

/** Puts a visit at the end, over an earlier note of the same one. */
export const noted = (all: readonly Visit[], now: Visit): Visit[] => [...all.filter((v) => v.began !== now.began), now].slice(-VISITS);

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** How a visit ended, for whoever reads the report. The one going on has not. */
export function ending(v: Visit, current: number): string {
  if (v.began === current) return 'this one';
  if (v.bye === 'left') return 'left';
  return v.bye === 'hidden' ? 'closed out of sight' : 'CUT SHORT';
}

/** The report, the newest visit first. */
export const report = (all: readonly Visit[], current: number): string =>
  all
    .toSorted((a, b) => b.began - a.began)
    .map((v) => {
      const at = new Date(v.began).toISOString().slice(0, 16).replace('T', ' ');
      return [`${at} UTC, ${v.version ?? 'before v1.1.3'}: ${ending(v, current)}`, `lasted ${clock(v.lasted)}, in sight ${clock(v.seen)}, played ${clock(v.played)}`, `${v.where}, ${v.fps} fps, sound ${v.sound ? 'on' : 'off'}`, `${v.as}, opened by ${v.opened}`, ...(v.trouble ? [v.trouble] : [])].join('\n');
    })
    .join('\n\n');
