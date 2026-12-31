import { REPLAY } from '../tuning';
import type { Ball } from './ball';
import type { Man } from './man';
import type { Match, MatchEvent } from './match';
import type { Move } from './moves';
import type { Boost, Shot, Thing } from './powers';

/** Somebody as the picture needs him, at one instant. */
export interface Seen {
  x: number;
  y: number;
  z: number;
  vx: number;
  speed: number;
  turn: number;
  face: 1 | -1;
  move: Move;
  frame: number;
  held: boolean;
  frozen: number;
  boosts: ReadonlyArray<Pick<Boost, 'kind' | 'left'>>;
  loaded?: { shot: Shot; left: number };
}

/** One instant of a match: all there is to draw, and what was heard. */
export interface Instant {
  t: number;
  men: readonly Seen[];
  ball: Readonly<Ball>;
  /** Who has it at his feet, as a place in `men`. */
  owner?: number;
  charged?: Shot;
  things: readonly Thing[];
  /** Where the referee was, which the match knows nothing about. */
  ref: Readonly<Referee>;
  events: readonly MatchEvent[];
}

export interface Referee {
  x: number;
  face: 1 | -1;
  speed: number;
  clock: number;
  blow: number;
}

const NOTHING: Seen['boosts'] = [];

export function see(m: Man): Seen {
  const { x, y, z, vx, speed, turn, face, move, frame, held, frozen } = m;
  return { x, y, z, vx, speed, turn, face, move, frame, held, frozen, boosts: m.boosts.length ? m.boosts.map(({ kind, left }) => ({ kind, left })) : NOTHING, loaded: m.loaded && { ...m.loaded } };
}

/** The last seconds of play, an instant for each step of the match. The picture is always drawn from here, live or not. */
export class Tape {
  instants: Instant[] = [];

  record(m: Match, ref: Referee, events: readonly MatchEvent[] = []): Instant {
    const now: Instant = { t: m.t, men: m.men.map(see), ball: { ...m.ball }, owner: m.owner && m.men.indexOf(m.owner), charged: m.charged?.shot, things: m.powers.things.map((t) => ({ ...t })), ref: { ...ref }, events };
    this.instants.push(now);
    // Now and then, and not at every step, what is too old is dropped.
    if (now.t - this.instants[0]!.t > REPLAY.keep + 2) this.instants = this.since(now.t - REPLAY.keep);
    return now;
  }

  since(t: number): Instant[] {
    const from = this.instants.findIndex((i) => i.t >= t);
    return from < 0 ? [] : this.instants.slice(from);
  }

  clear(): void {
    this.instants = [];
  }
}

/** A goal seen again. It slows down around the kick, stops when asked, and the joystick winds it either way. */
export class Replay {
  /** Seconds into it, and how fast it goes now: below nought is backwards. */
  at = 0;
  rate = 0;
  paused = false;
  /** Which instant is on the screen. */
  index = 0;
  private readonly start: number;
  readonly long: number;

  constructor(
    readonly instants: readonly Instant[],
    /** When the ball was struck. */
    private readonly struck: number,
  ) {
    this.start = instants[0]!.t;
    this.long = instants.at(-1)!.t - this.start;
  }

  get now(): Instant {
    return this.instants[this.index]!;
  }

  get done(): boolean {
    return this.at >= this.long && !this.paused;
  }

  /** Moves on by `dt` seconds of the player's time. Gives back the instants gone through, going forward. */
  step(dt: number, stick: number): readonly Instant[] {
    const { dead, back, fast, slow, around, pace } = REPLAY;
    const near = this.now.t - this.struck;
    if (Math.abs(stick) > dead) this.rate = stick < 0 ? stick * back : 1 + stick * (fast - 1);
    else this.rate = this.paused ? 0 : near > -around && near < around ? slow : pace;
    this.at = Math.min(this.long, Math.max(0, this.at + this.rate * dt));
    const was = this.index;
    const t = this.start + this.at + 1e-6;
    while (this.index < this.instants.length - 1 && this.instants[this.index + 1]!.t <= t) this.index++;
    while (this.index > 0 && this.now.t > t) this.index--;
    return this.instants.slice(was + 1, this.index + 1);
  }
}
