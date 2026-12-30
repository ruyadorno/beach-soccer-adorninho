import type Phaser from 'phaser';
import { DEPTH, lean } from './arena';

interface Grain {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  colour: number;
}

/** What the ball and the feet throw up: grains of sand, drops of sea, and the dents they leave. */
export class Sandstorm {
  private grains: Grain[] = [];
  private dents: Array<{ x: number; y: number; age: number }> = [];
  private readonly air: Phaser.GameObjects.Graphics;
  private readonly ground: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.air = scene.add.graphics().setDepth(DEPTH.over - 1);
    this.ground = scene.add.graphics().setDepth(DEPTH.marks);
  }

  puff(x: number, y: number, n: number): void {
    this.throwUp(x, y, n, [0xfff0c8, 0xf4dca0, 0xd4a464]);
  }

  splash(x: number, y: number): void {
    this.throwUp(x, y, 14, [0xffffff, 0x8ce8e0, 0x2cb4d8]);
  }

  /** Bits off a special ball: fire, or ice. */
  sparks(x: number, y: number, z: number, n: number, colours: readonly number[]): void {
    this.throwUp(x, y, n, colours, z);
  }

  private throwUp(x: number, y: number, n: number, colours: readonly number[], z = 1): void {
    for (let i = 0; i < n; i++) {
      const a = 0.35 + Math.random() * 2.45;
      const v = 18 + Math.random() * 44;
      this.grains.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 1.2, life: 0.3 + Math.random() * 0.25, colour: colours[i % colours.length]! });
    }
    if (this.grains.length > 160) this.grains.splice(0, this.grains.length - 160);
  }

  dent(x: number, y: number): void {
    this.dents.push({ x, y, age: 0 });
    if (this.dents.length > 24) this.dents.shift();
  }

  update(dt: number, cam: number): void {
    this.air.clear();
    this.ground.clear();
    for (const g of this.grains) {
      g.life -= dt;
      g.vz -= 190 * dt;
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      if (g.z > 0) this.air.fillStyle(g.colour, 1).fillRect(Math.round(g.x - cam + lean(g.y)), Math.round(g.y - g.z), g.life > 0.2 ? 2 : 1, g.life > 0.2 ? 2 : 1);
    }
    this.grains = this.grains.filter((g) => g.life > 0 && g.z > 0);
    for (const d of this.dents) {
      d.age += dt / 5;
      const x = d.x - cam + lean(d.y);
      this.ground.fillStyle(0xb07a42, 0.6 * (1 - d.age)).fillEllipse(x, d.y, 9, 3);
      this.ground.fillStyle(0xfff6d6, 0.6 * (1 - d.age)).fillRect(x - 3, d.y + 2, 7, 1);
    }
    this.dents = this.dents.filter((d) => d.age < 1);
  }
}
