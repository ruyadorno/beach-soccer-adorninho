import { BALL, GOAL, PITCH, SEA } from '../tuning';
import { type Rng, either } from './rng';
import { seaEdge } from './sea';

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  afloat: boolean;
  /** Which net it lies in, if any: the goal at the left end or at the right. */
  net?: 'left' | 'right';
}

/** What happened to the ball in a step, for the match, the sounds and the sand it throws up. */
export type BallEvent = { what: 'land' | 'board' | 'post' | 'net' | 'splash'; hard: number };

export const newBall = (x: number, y: number, z = 0): Ball => ({ x, y, z, vx: 0, vy: 0, vz: 0, spin: 0, afloat: false });

/** It is at a goal and higher than the bar, so nothing of the goal is in front of it. */
export const overBar = (b: Pick<Ball, 'x' | 'z'>): boolean => b.z >= GOAL.tall && (b.x < GOAL.deep || b.x > PITCH.length - GOAL.deep);

export const speedOf = (b: Ball): number => Math.hypot(b.vx, b.vy);

/**
 * The ball on its own for one step. Sand takes nearly everything out of it: it hops, each landing
 * keeps little and sends it a little astray, and it hardly rolls. It never leaves the pitch: the
 * boards under the stand and behind the goals send it back, and so does the sea.
 */
export function stepBall(b: Ball, dt: number, t: number, rng: Rng): BallEvent[] {
  const out: BallEvent[] = [];
  b.spin += (b.vx * dt) / 7;
  if (b.z > 0 || b.vz > 0) {
    b.vz -= BALL.gravity * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      const hard = -b.vz;
      b.z = 0;
      if (hard > BALL.dead) {
        b.vz = hard * BALL.bounce * (1 + either(rng) * BALL.scatter);
        b.vy += either(rng) * BALL.scatter * Math.abs(b.vx);
      } else b.vz = 0;
      b.vx *= BALL.keep;
      b.vy *= BALL.keep;
      out.push({ what: 'land', hard });
    }
  } else {
    const f = Math.exp(-BALL.roll * dt);
    b.vx *= f;
    b.vy *= f;
    if (speedOf(b) < BALL.stop) b.vx = b.vy = 0;
  }

  const wasX = b.x;
  const wasY = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.net) lieInNet(b);
  else {
    atGoal(b, wasX, wasY, out);
    walls(b, out);
  }
  water(b, dt, t, out);
  return out;
}

/** The boards: under the stand, and the low ones behind each goal line. */
function walls(b: Ball, out: BallEvent[]): void {
  const back = PITCH.back + 8;
  if (b.y < back && b.vy < 0) {
    out.push({ what: 'board', hard: -b.vy });
    b.y = back;
    b.vy *= -BALL.board;
  }
  const [lo, hi] = [-PITCH.margin + BALL.radius, PITCH.length + PITCH.margin - BALL.radius];
  if ((b.x < lo && b.vx < 0) || (b.x > hi && b.vx > 0)) {
    out.push({ what: 'board', hard: Math.abs(b.vx) });
    b.x = b.x < lo ? lo : hi;
    b.vx *= -BALL.board;
  }
}

/** In the water it stops and floats, and the wave going out gives it back. */
function water(b: Ball, dt: number, t: number, out: BallEvent[]): void {
  const edge = seaEdge(b.x, t);
  if (b.z <= 0 && b.y > edge - 4) {
    if (!b.afloat) out.push({ what: 'splash', hard: speedOf(b) });
    b.afloat = true;
    b.vx *= Math.exp(-5 * dt);
    b.vy = Math.min(b.vy * Math.exp(-7 * dt), 26);
    b.y = Math.min(b.y, edge + 5);
  } else if (b.afloat) {
    b.afloat = false;
    b.vy = SEA.push;
  }
  // However hard it was hit, it comes down in the shallows and not beyond the view.
  if (b.y > SEA.rest) {
    b.y = SEA.rest;
    b.vy = Math.min(b.vy, 0);
  }
}

/** The two goals: in, off the frame, or off the net from outside. */
function atGoal(b: Ball, wasX: number, wasY: number, out: BallEvent[]): void {
  for (const side of ['left', 'right'] as const) {
    const line = side === 'left' ? 0 : PITCH.length;
    // Along the pitch as seen from the goal line: positive is out on the pitch, negative is in the goal.
    const s = side === 'left' ? 1 : -1;
    const now = (b.x - line) * s;
    const was = (wasX - line) * s;
    const within = b.y > GOAL.from && b.y < GOAL.to;
    if (was >= 0 && now < 0) {
      const post = Math.min(Math.abs(b.y - GOAL.from), Math.abs(b.y - GOAL.to)) < GOAL.frame && b.z < GOAL.tall + GOAL.frame;
      const bar = within && Math.abs(b.z + BALL.radius - GOAL.tall) < GOAL.frame;
      if (post || bar) {
        out.push({ what: 'post', hard: Math.abs(b.vx) });
        b.x = line + s;
        b.vx *= -BALL.post;
        if (post) b.vy += (b.y < PITCH.mid ? -1 : 1) * Math.sign(Math.abs(b.y - PITCH.mid) - 21 || 1) * 30;
        else b.vz = Math.abs(b.vz) * 0.4 + 40;
      } else if (within && b.z + BALL.radius < GOAL.tall) {
        out.push({ what: 'net', hard: Math.abs(b.vx) });
        b.net = side;
      }
      return;
    }
    if (now < 0 && now > -GOAL.deep && b.z < GOAL.tall) {
      // From outside, the net is a wall that gives: from the side, from behind, or from above.
      if (within && !(wasY > GOAL.from && wasY < GOAL.to)) {
        b.y = wasY;
        b.vy *= -0.3;
      } else if (within && was <= -GOAL.deep) {
        b.x = wasX;
        b.vx *= -0.3;
      } else if (within) {
        b.z = GOAL.tall;
        b.vz = 50;
        b.vx = 45 * s;
      }
    }
  }
}

function lieInNet(b: Ball): void {
  const line = b.net === 'left' ? 0 : PITCH.length;
  const s = b.net === 'left' ? 1 : -1;
  const depth = (b.x - line) * s;
  const deepest = -GOAL.deep + 4 + (b.z / GOAL.tall) * 9;
  if (depth < deepest) {
    b.x = line + deepest * s;
    b.vx *= -0.12;
    b.vy *= 0.4;
  }
  if (depth > -4 && b.vx * s > 0) b.vx = 0;
  if (b.y < GOAL.from + 5 || b.y > GOAL.to - 5) {
    b.y = Math.max(GOAL.from + 5, Math.min(GOAL.to - 5, b.y));
    b.vy *= -0.2;
  }
}

/** How far the sand lets a ball go in `seconds`, for each pixel a second it is kicked at. */
export function travel(vz: number, seconds: number): number {
  const dt = 1 / 60;
  let x = 0;
  let z = 0.01;
  let v = 1;
  for (let t = 0; t < seconds; t += dt) {
    if (z > 0 || vz > 0) {
      vz -= BALL.gravity * dt;
      z += vz * dt;
      if (z <= 0) {
        z = 0;
        v *= BALL.keep;
        vz = -vz > BALL.dead ? -vz * BALL.bounce : 0;
      }
    } else v *= Math.exp(-BALL.roll * dt);
    x += v * dt;
  }
  return x;
}

/** Where a ball in the air comes down, or where it lies. */
export function landing(b: Ball): { x: number; y: number; in: number } {
  if (b.z <= 0 && b.vz <= 0) return { x: b.x + b.vx * 0.15, y: b.y + b.vy * 0.15, in: 0 };
  const t = (b.vz + Math.sqrt(b.vz * b.vz + 2 * BALL.gravity * Math.max(0, b.z))) / BALL.gravity;
  const back = PITCH.back + 8;
  let y = b.y + b.vy * t;
  if (y < back) y = back + (back - y) * BALL.board;
  return { x: b.x + b.vx * t, y, in: t };
}
