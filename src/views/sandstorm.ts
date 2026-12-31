import type Phaser from 'phaser';
import type { Ball } from '../game/ball';
import { clamp, lerp } from '../game/rng';
import type { Seen } from '../game/replay';
import { seaEdge } from '../game/sea';
import { SAND } from '../tuning';
import { DEPTH, lean } from './arena';

interface Grain {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  colour: number;
  /** Sand comes in lumps, sparks and drops do not. */
  big?: boolean;
}

/** Light grains show on the stand and the shadows, dark ones on the sand itself. */
const GRAINS = [0xfff6d8, 0xc88a4c, 0xf4dca0, 0xa86c38] as const;

/** What the ball and the feet throw up: grains of sand, drops of sea, and the marks they leave. */
export class Sandstorm {
  private grains: Grain[] = [];
  private dents: Array<{ x: number; y: number; age: number }> = [];
  private clouds: Array<{ x: number; y: number; r: number; age: number }> = [];
  private owed = 0;
  private readonly air: Phaser.GameObjects.Graphics;
  private readonly ground: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.air = scene.add.graphics().setDepth(DEPTH.over - 1);
    this.ground = scene.add.graphics().setDepth(DEPTH.marks);
  }

  puff(x: number, y: number, n: number, along = 0, cloud = true): void {
    this.throwUp(x, y, n, GRAINS, 1, along, true);
    if (cloud) this.cloud(x, y, 3 + n * 0.35);
  }

  /** The ball comes down: the harder, the more sand. */
  land(x: number, y: number, hard: number): void {
    const [few, many] = SAND.land;
    this.puff(x, y, Math.round(lerp(few, many, clamp(hard / SAND.full, 0, 1))));
    if (hard > 40) this.dent(x, y);
  }

  /** Whatever goes along the sand without leaving it: a ball that rolls, somebody who slides. */
  drag(dt: number, ball: Readonly<Ball>, men: readonly Seen[], t: number, dribbled: boolean): void {
    const spray = (x: number, y: number, v: number, rate: number): void => {
      if (y > seaEdge(x, t) - 4) return;
      this.owed += rate * dt;
      for (; this.owed >= 1; this.owed--) this.throwUp(x, y, 1, [GRAINS[Math.floor(Math.random() * GRAINS.length)]!], 1, v * 0.35, true);
    };
    const v = Math.hypot(ball.vx, ball.vy);
    if (!dribbled && ball.z <= 0 && !ball.net && v > SAND.still) spray(ball.x, ball.y, ball.vx, SAND.roll * Math.min(1, v / 120));
    for (const m of men) {
      // A sprint throws a little sand up behind the heels, away from the ball.
      if ((m.move === 'sprint' || m.move === 'dash') && m.z <= 0) spray(m.x - Math.sign(m.vx) * 9, m.y, -m.vx * 0.5, SAND.sprint);
      const down = m.move === 'tackle' || m.move === 'fall' || m.move === 'save';
      if (!down || m.z > 0 || m.speed < SAND.still) continue;
      const foot = m.x + Math.sign(m.vx) * 12;
      spray(foot, m.y, m.vx, SAND.slide * Math.min(1, m.speed / 120));
      const last = this.dents.at(-1);
      if (!last || Math.hypot(last.x - m.x, last.y - m.y) > 5) this.dent(m.x, m.y);
      if (Math.random() < dt * 14) this.cloud(foot, m.y, 5);
    }
  }

  splash(x: number, y: number): void {
    this.throwUp(x, y, 14, [0xffffff, 0x8ce8e0, 0x2cb4d8]);
  }

  /** Bits off a special ball: fire, or ice. */
  sparks(x: number, y: number, z: number, n: number, colours: readonly number[]): void {
    this.throwUp(x, y, n, colours, z);
  }

  private throwUp(x: number, y: number, n: number, colours: readonly number[], z = 1, along = 0, big = false): void {
    for (let i = 0; i < n; i++) {
      const a = 0.35 + Math.random() * 2.45;
      const v = 18 + Math.random() * 44;
      this.grains.push({ x, y, z, vx: Math.cos(a) * v + along, vz: Math.sin(a) * v * (big ? 1.7 : 1.2), life: (big ? 0.4 : 0.3) + Math.random() * 0.25, colour: colours[i % colours.length]!, big: big && Math.random() < 0.4 });
    }
    if (this.grains.length > SAND.most) this.grains.splice(0, this.grains.length - SAND.most);
  }

  private cloud(x: number, y: number, r: number): void {
    this.clouds.push({ x, y, r, age: 0 });
    if (this.clouds.length > 20) this.clouds.shift();
  }

  private dent(x: number, y: number): void {
    this.dents.push({ x, y, age: 0 });
    if (this.dents.length > 40) this.dents.shift();
  }

  update(dt: number, cam: number): void {
    this.air.clear();
    this.ground.clear();
    for (const c of this.clouds) {
      c.age += dt / 0.4;
      this.air.fillStyle(0xfff0cc, 0.6 * Math.max(0, 1 - c.age)).fillEllipse(c.x - cam + lean(c.y), c.y - 2 - c.age * 4, c.r * (2 + 2 * c.age), c.r * (1 + c.age));
    }
    this.clouds = this.clouds.filter((c) => c.age < 1);
    for (const g of this.grains) {
      g.life -= dt;
      g.vz -= 190 * dt;
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      const size = g.life > 0.2 ? (g.big ? 3 : 2) : 1;
      if (g.z > 0) this.air.fillStyle(g.colour, 1).fillRect(Math.round(g.x - cam + lean(g.y)), Math.round(g.y - g.z), size, size);
    }
    this.grains = this.grains.filter((g) => g.life > 0 && g.z > 0);
    for (const d of this.dents) {
      d.age += dt / 5;
      const x = d.x - cam + lean(d.y);
      // Three bars and not an ellipse: there are up to forty of these, and each point of one is something to throw away.
      this.ground.fillStyle(0xb07a42, 0.6 * (1 - d.age)).fillRect(x - 3, d.y - 1.5, 6, 0.75).fillRect(x - 4.5, d.y - 0.75, 9, 1.5).fillRect(x - 3, d.y + 0.75, 6, 0.75);
      this.ground.fillStyle(0xfff6d6, 0.6 * (1 - d.age)).fillRect(x - 3, d.y + 2, 7, 1);
    }
    this.dents = this.dents.filter((d) => d.age < 1);
  }
}
