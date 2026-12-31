import { PITCH, POWER } from '../tuning';
import type { Man, Stats } from './man';
import type { Rng } from './rng';

/** What turns up on the sand. Four are good for whoever gets there first, and two are best left alone. */
export const POWERS = ['pao', 'gold', 'ice', 'hibiscus', 'crab', 'jelly'] as const;
export type Power = (typeof POWERS)[number];
/** These only do harm to whoever touches them. */
export const BAD: ReadonlySet<Power> = new Set<Power>(['crab', 'jelly']);

/** A ball struck with a power in it. */
export type Shot = 'meteor' | 'frost';

/** A thing on the sand. */
export interface Thing {
  kind: Power;
  x: number;
  y: number;
  age: number;
}

/** What a power does to somebody's stats, and for how long. */
export interface Boost {
  kind: Power | 'super';
  left: number;
  stats: Partial<Stats>;
}

/** The things on the sand: when they come, where they lie and who picks them up. */
export class Powers {
  things: Thing[] = [];
  private next: number = POWER.first;
  private bag: Power[] = [];

  constructor(private readonly rng: Rng) {}

  /** One step. Says what was dropped and what was taken. */
  step(dt: number, men: readonly Man[], ball: { x: number }): Array<{ thing: Thing; by?: Man }> {
    const out: Array<{ thing: Thing; by?: Man }> = [];
    this.next -= dt;
    if (this.next <= 0) {
      const [lo, hi] = POWER.every;
      this.next = lo + this.rng() * (hi - lo);
      const thing = this.things.length < POWER.most ? this.drop(men, ball) : undefined;
      if (thing) out.push({ thing });
    }
    for (const t of this.things) t.age += dt;
    this.things = this.things.filter((t) => {
      if (t.age < POWER.fall) return true;
      const by = men.filter((m) => !m.held && Math.hypot(m.x - t.x, m.y - t.y) < POWER.reach).toSorted((p, q) => Math.hypot(p.x - t.x, p.y - t.y) - Math.hypot(q.x - t.x, q.y - t.y))[0];
      if (by) {
        use(t.kind, by, men);
        out.push({ thing: t, by });
        return false;
      }
      return t.age < POWER.stays;
    });
    return out;
  }

  /** Something worth going out of one's way for. */
  near(m: Man, within: number): Thing | undefined {
    return this.things.find((t) => !BAD.has(t.kind) && Math.hypot(t.x - m.x, t.y - m.y) < within);
  }

  /** The first bad thing in the way of somebody who goes in the direction (ux, uy). */
  inTheWay(m: Man, ux: number, uy: number): Thing | undefined {
    return this.things.find((t) => {
      const [dx, dy] = [t.x - m.x, t.y - m.y];
      const along = dx * ux + dy * uy;
      return BAD.has(t.kind) && along > 0 && along < POWER.shun.ahead && Math.abs(dy * ux - dx * uy) < POWER.shun.room;
    });
  }

  /** Near the play, but not under anybody's feet. All six come round before one comes back. */
  private drop(men: readonly Man[], ball: { x: number }): Thing | undefined {
    if (this.bag.length === 0) {
      this.bag = [...POWERS];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!];
      }
    }
    for (let tries = 0; tries < 8; tries++) {
      const x = Math.min(PITCH.length - 40, Math.max(40, ball.x + (this.rng() * 2 - 1) * POWER.spread));
      const y = PITCH.top + 10 + this.rng() * (PITCH.bottom - PITCH.top - 24);
      if (men.some((m) => Math.hypot(m.x - x, m.y - y) < POWER.room)) continue;
      const thing: Thing = { kind: this.bag.pop()!, x, y, age: 0 };
      this.things.push(thing);
      return thing;
    }
    return undefined;
  }
}

/** Who feels a power that changes stats, and which ones by how much. */
export function gift(kind: Exclude<Power, 'gold' | 'ice'>): { who: 'taker' | 'side'; stats: Array<[keyof Stats, number]> } {
  const { who, stats } = POWER[kind];
  return { who, stats: Object.entries(stats) as Array<[keyof Stats, number]> };
}

/** Whoever picks it up feels it, or his whole side does. */
export function use(kind: Power, by: Man, men: readonly Man[]): void {
  if (kind === 'gold' || kind === 'ice') {
    by.loaded = { shot: kind === 'gold' ? 'meteor' : 'frost', left: POWER.loaded };
    return;
  }
  const { seconds, stats, who } = POWER[kind];
  for (const m of men) {
    if (who === 'taker' ? m !== by : m.side !== by.side) continue;
    m.boosts = m.boosts.filter((b) => b.kind !== kind);
    m.boosts.push({ kind, left: seconds, stats });
  }
}
