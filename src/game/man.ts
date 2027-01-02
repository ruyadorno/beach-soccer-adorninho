import { PACE, PITCH } from '../tuning';
import { MOVES, type Move, frameAt } from './moves';
import type { Boost, Shot } from './powers';
import { clamp } from './rng';

export interface Stats {
  pace: number;
  shot: number;
  touch: number;
  steal: number;
  guard: number;
}

export interface Person {
  id: string;
  name: string;
  stats: Stats;
}

/** What somebody means to do, whoever decides it: a thumb, a key or the game. */
export interface Order {
  /** Where to go: along the pitch and into it, each from -1 to 1. Nought is standing still. */
  mx: number;
  my: number;
  sprint: boolean;
  /** Stand between the ball and whoever wants it. */
  shield: boolean;
  /** Something to do this instant. */
  act?: Act;
  /** Bends a ball just kicked, from -1 (the stand) to 1 (the sea). */
  bend: number;
}

export type Act =
  /** `tap`: short enough for a second press to turn it into the special kick, which is a lob, or a bicycle or a volley. */
  | { do: 'pass' | 'shoot'; power: number; tilt: number; tap?: boolean; special?: boolean }
  /** The second press of a lob went down: the foot of the first waits until it is let go, which is another order. */
  | { do: 'ready' }
  | { do: 'poke' }
  | { do: 'slide' };

export const STILL: Order = { mx: 0, my: 0, sprint: false, shield: false, bend: 0 };

/** Moves that take him over until they end: his legs do not hear anything else. */
const HELD: ReadonlySet<Move> = new Set<Move>(['tackle', 'fall', 'save', 'bike', 'head', 'celebrate', 'sad']);

export class Man {
  vx = 0;
  vy = 0;
  z = 0;
  vz = 0;
  /** Degrees: 0 right, 90 toward us, 180 left, -90 away. */
  turn: number;
  move: Move = 'idle';
  /** Seconds into the move, or into the stride. */
  clock = 0;
  /** A move he is in the middle of. */
  acting?: { move: Move; until: number; at: number };
  order: Order = STILL;
  /** Seconds before he may take the ball, and before he may try for it. */
  leave = 0;
  /** The side he keeps the ball on when he goes away from us. */
  foot: 1 | -1 = 1;
  wait = 0;
  /** What he picked up and still feels, the special ball he has yet to strike, and seconds left as ice. */
  boosts: Boost[] = [];
  loaded?: { shot: Shot; left: number };
  frozen = 0;

  constructor(
    readonly who: Person,
    readonly side: 0 | 1,
    public x: number,
    public y: number,
    /** Which way he plays: 1 is to the right. */
    public way: 1 | -1,
  ) {
    this.turn = way > 0 ? 0 : 180;
  }

  /** Which way he looks along the pitch. */
  get face(): 1 | -1 {
    return Math.cos((this.turn * Math.PI) / 180) >= -0.01 ? 1 : -1;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  /** True while a move has him and he can do nothing else. */
  get held(): boolean {
    return this.frozen > 0 || (this.acting !== undefined && HELD.has(this.acting.move));
  }

  /** His own numbers, and what the things of the beach add to them or take away. */
  get stats(): Stats {
    if (this.boosts.length === 0) return this.who.stats;
    const s = { ...this.who.stats };
    for (const b of this.boosts) for (const [k, v] of Object.entries(b.stats) as Array<[keyof Stats, number]>) s[k] = clamp(s[k] + v, -3, 9);
    return s;
  }

  freeze(seconds: number): void {
    this.frozen = seconds;
    this.acting = undefined;
    this.vx = this.vy = 0;
  }

  private wearOff(dt: number): void {
    for (const b of this.boosts) b.left -= dt;
    if (this.boosts.some((b) => b.left <= 0)) this.boosts = this.boosts.filter((b) => b.left > 0);
    if (this.loaded && (this.loaded.left -= dt) <= 0) this.loaded = undefined;
    this.frozen = Math.max(0, this.frozen - dt);
  }

  /** How fast his legs carry him next to somebody with 4 for PACE. */
  get legs(): number {
    return 1 + (this.stats.pace - 4) * PACE.perPoint;
  }

  play(move: Move, extra = 0): void {
    const m = MOVES[move];
    this.acting = { move, at: 0, until: (m.n * m.ms) / 1000 + extra };
  }

  /** One step of his legs. `look` is what he watches when he stands still. */
  step(dt: number, withBall: boolean, look?: { x: number; y: number }): void {
    this.leave = Math.max(0, this.leave - dt);
    this.wait = Math.max(0, this.wait - dt);
    const ice = this.frozen > 0;
    this.wearOff(dt);
    if (!ice) this.clock += dt;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 430 * dt;
      this.z = Math.max(0, this.z + this.vz * dt);
      if (this.z === 0) this.vz = 0;
    }
    if (ice) return;
    if (this.acting) {
      this.acting.at += dt;
      if (this.acting.at >= this.acting.until) this.acting = undefined;
    }

    if (!this.held) {
      const { mx, my, sprint } = this.order;
      const top = (sprint ? PACE.sprint : PACE.jog) * this.legs;
      const long = Math.max(1, Math.hypot(mx, my));
      const k = 1 - Math.exp(-PACE.grip * dt);
      this.vx += ((mx / long) * top - this.vx) * k;
      this.vy += ((my / long) * top * (PACE.lane / PACE.jog) - this.vy) * k;
      if (mx === 0 && my === 0 && this.speed < 5) this.vx = this.vy = 0;
    } else if (this.acting?.move !== 'tackle' && this.z === 0) {
      this.vx *= Math.exp(-6 * dt);
      this.vy *= Math.exp(-6 * dt);
    }
    this.x = clamp(this.x + this.vx * dt, -PITCH.margin + 12, PITCH.length + PITCH.margin - 12);
    this.y = clamp(this.y + this.vy * dt, PITCH.top, PITCH.bottom);

    if (Math.abs(this.vx) > 12) this.foot = this.vx > 0 ? 1 : -1;

    // He turns on his axis toward where he is going, or toward the ball when he stands.
    let to: number | undefined;
    if (!this.held && this.speed > 5) to = (Math.atan2(this.vy * 1.25, this.vx) * 180) / Math.PI;
    else if (!this.acting && look) to = (Math.atan2((look.y - this.y) * 1.25, look.x - this.x) * 180) / Math.PI;
    if (to !== undefined) this.turnTo(to, dt);

    const fast = this.speed > ((PACE.jog + PACE.sprint) / 2) * this.legs;
    if (this.acting) this.move = this.acting.move;
    else if (this.speed < 5) this.move = withBall ? 'hold' : this.order.shield ? 'mark' : 'idle';
    else if (withBall) this.move = fast ? 'dash' : 'carry';
    else this.move = fast ? 'sprint' : 'run';
  }

  private turnTo(to: number, dt: number): void {
    let d = ((((to - this.turn + 180) % 360) + 360) % 360) - 180;
    // Right round, he always goes by way of facing us.
    if (Math.abs(d) > 170) d = this.face > 0 ? Math.abs(d) : -Math.abs(d);
    const step = Math.min(Math.abs(d), PACE.turn * dt);
    this.turn = ((((this.turn + Math.sign(d) * step + 180) % 360) + 360) % 360) - 180;
  }

  /** The frame of the move he is on. */
  get frame(): number {
    const m = MOVES[this.move];
    return this.acting ? frameAt(m, this.acting.at, this.move === 'celebrate' || this.move === 'sad') : frameAt(m, this.clock, true);
  }
}
