import { GOAL, PACE, PENALTY, PITCH } from '../tuning';
import type { Act, Man, Order } from './man';
import { STILL } from './man';
import type { Match } from './match';
import { type Rng, clamp, either } from './rng';

type Kick = Extract<Act, { do: 'pass' | 'shoot' }>;

/** What a rival means to do from the spot: the corner, from -1 to 1, the one his run-up shows, and when he goes. */
export interface Aim {
  tilt: number;
  shown: number;
  power: number;
  at: number;
}

/** One penalty. */
export interface Spot {
  side: 0 | 1;
  shooter: Man;
  keeper: Man;
  /** Only when the game takes it. */
  aim?: Aim;
  state: 'ready' | 'run' | 'gone' | 'done';
  /** Seconds in this state. */
  at: number;
  kick?: Kick;
  /** Which way the keeper dives, and for how long he has. */
  dive: -1 | 0 | 1;
  dived: number;
  /** When a rival in the goal goes, after the kick. */
  guess: number;
}

export function aimFor(rng: Rng): Aim {
  const tilt = rng() < 0.16 ? either(rng) * 0.3 : (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 0.35);
  const [lo, hi] = PENALTY.rival;
  return { tilt, shown: rng() < PENALTY.fake ? -tilt : tilt, power: 0.3 + rng() * 0.38, at: PENALTY.ready + lo + rng() * (hi - lo) };
}

/** One step of a penalty. Gives back the kick at the instant the leg swings. */
export function takeSpot(m: Match, s: Spot, dt: number, order: Order, auto: boolean): Kick | undefined {
  const { shooter, keeper } = s;
  s.at += dt;
  for (const o of m.men) o.order = STILL;
  const mine = keeper === m.hero && !auto;
  if (s.state !== 'done') guard(m, s, dt, mine ? order : undefined);

  if (s.state === 'ready') {
    if (s.at < PENALTY.ready) return undefined;
    if (s.aim) {
      if (s.at >= s.aim.at) s.kick = { do: 'shoot', power: s.aim.power, tilt: s.aim.tilt };
    } else if (order.act && (order.act.do === 'shoot' || order.act.do === 'pass')) {
      s.kick = { do: 'shoot', power: Math.max(0.12, order.act.power), tilt: clamp(order.my, -1, 1) };
    } else if (s.at > PENALTY.patience) s.kick = { do: 'shoot', power: 0.3, tilt: 0 };
    if (s.kick) [s.state, s.at] = ['run', 0];
  } else if (s.state === 'run') {
    const dx = m.ball.x - shooter.way * 13 - shooter.x;
    const dy = m.ball.y - shooter.y;
    if (dx * shooter.way > 1.5) {
      const d = Math.hypot(dx, dy);
      shooter.order = { ...STILL, mx: dx / d, my: (dy / d) * (PACE.jog / PACE.lane), sprint: true };
      return undefined;
    }
    shooter.vx = shooter.vy = 0;
    shooter.turn = shooter.way > 0 ? 0 : 180;
    [s.state, s.at] = ['gone', 0];
    const [lo, hi] = PENALTY.late;
    s.guess = 0.1 + lo + m.rng() * (hi - lo);
    return s.kick;
  } else if (s.state === 'gone') watch(m, s);
  return undefined;
}

/** The keeper: along his line with the stick, and across it with either button. */
function guard(m: Match, s: Spot, dt: number, order?: Order): void {
  const k = s.keeper;
  if (s.dive || s.dived) {
    if (s.dived > 0) k.y = clamp(k.y + s.dive * PENALTY.dive.speed * dt, GOAL.from - 6, GOAL.to + 6);
    s.dived = Math.max(0, s.dived - dt);
    return;
  }
  let way: number | undefined;
  if (order) {
    if (order.act && (s.state !== 'ready' || s.at > 0.15)) way = order.my;
    else if (Math.abs(order.my) > 0.25) k.y = clamp(k.y + Math.sign(order.my) * PENALTY.step * dt, GOAL.from + 4, GOAL.to - 4);
  } else if (s.state === 'gone' && s.at >= s.guess && m.struck) {
    const { read } = PENALTY;
    const goes = Math.sign(m.ball.vy) * (Math.abs(s.kick!.tilt) > 0.3 ? 1 : 0);
    const right = m.rng() < read.least + k.stats.guard * read.perGuard;
    way = right ? goes : goes === 0 ? either(m.rng) : m.rng() < 0.3 ? 0 : -goes;
  }
  if (way === undefined) return;
  s.dive = Math.abs(way) < 0.2 ? 0 : way > 0 ? 1 : -1;
  s.dived = PENALTY.dive.for;
  k.play(s.dive ? 'save' : 'mark', 0.5);
}

function watch(m: Match, s: Spot): void {
  const { ball: b } = m;
  const k = s.keeper;
  if (b.net) return m.settle('scored');
  if (!m.struck) return;
  const { way } = s.shooter;
  if (b.vx * way > 0 && Math.abs(b.x - k.x) < 7 && Math.abs(b.y - k.y) < PENALTY.reach + (s.dive ? PENALTY.stretch : 0) && b.z < PENALTY.high) {
    b.vx *= -0.3;
    b.vy = either(m.rng) * 60;
    b.vz = 80;
    return m.settle('saved');
  }
  const line = m.goalFor(s.shooter);
  // Past the line and not in it, off the frame, or it never got there.
  if ((b.x - line) * way > 3 || (b.vx * way < 0 && s.at > 0.2) || s.at > 2 || Math.abs(b.y - PITCH.mid) > 60) m.settle('missed');
}

/** Three each, and then one each until somebody is ahead. */
export class ShootOut {
  readonly kicks: readonly [boolean[], boolean[]] = [[], []];

  constructor(readonly first: 0 | 1) {}

  get next(): 0 | 1 {
    const [us, them] = this.kicks;
    return us.length === them.length ? this.first : us.length < them.length ? 0 : 1;
  }

  scored(side: 0 | 1): number {
    return this.kicks[side].filter(Boolean).length;
  }

  took(side: 0 | 1, went: boolean): void {
    this.kicks[side].push(went);
  }

  /** While the three each are being taken a lead that cannot be caught is enough. After them both must have had their turn. */
  get winner(): 0 | 1 | undefined {
    const [us, them] = [this.scored(0), this.scored(1)];
    const [a, b] = [this.kicks[0].length, this.kicks[1].length];
    if (a > PENALTY.each || b > PENALTY.each) return a === b && us !== them ? (us > them ? 0 : 1) : undefined;
    if (us > them + PENALTY.each - b) return 0;
    return them > us + PENALTY.each - a ? 1 : undefined;
  }
}
