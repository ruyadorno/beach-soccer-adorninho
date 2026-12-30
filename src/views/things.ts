import type Phaser from 'phaser';
import { POWERS, type Power, type Thing } from '../game/powers';
import type { Seen } from '../game/replay';
import { GLOW, POWER } from '../tuning';
import { DEPTH, lean } from './arena';

const row = (k: Power): number => POWERS.indexOf(k);

/** The light of each: the middle, and the rim. */
const LIGHT: Readonly<Record<Power, readonly [number, number]>> = {
  pao: [0xfff0b0, 0xff9a2c],
  gold: [0xfff6a0, 0xff7a10],
  ice: [0xf0ffff, 0x30a8ff],
  hibiscus: [0xffd8ec, 0xff3c90],
  crab: [0xffe0b8, 0xf04828],
  jelly: [0xf0c8ff, 0x9038e0],
};

const SUPER = [0xfff27a, 0xff9a1c] as const;

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  life: number;
  colour: number;
}

/** The things on the sand and the light around them, and the icons over whoever feels one. */
export class Things {
  private readonly sprites: Phaser.GameObjects.Sprite[];
  private readonly icons: Phaser.GameObjects.Sprite[];
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly air: Phaser.GameObjects.Graphics;
  private readonly ice: Phaser.GameObjects.Graphics;
  private sparks: Spark[] = [];
  private rings: Array<{ x: number; y: number; age: number; colour: number }> = [];
  private landed = new Set<string>();

  constructor(scene: Phaser.Scene) {
    this.sprites = Array.from({ length: POWER.most }, () => scene.add.sprite(0, 0, 'things', 0).setOrigin(0.5, 1).setVisible(false));
    this.icons = Array.from({ length: 12 }, () => scene.add.sprite(0, 0, 'thing-icons', 0).setOrigin(0.5, 1).setDepth(DEPTH.over).setVisible(false));
    this.ground = scene.add.graphics().setDepth(DEPTH.shadows);
    this.air = scene.add.graphics().setDepth(DEPTH.over - 1);
    this.ice = scene.add.graphics().setDepth(DEPTH.over - 2);
  }

  taken(kind: Power, at: { x: number; y: number }): void {
    this.burst(at.x, at.y, 14, 26, LIGHT[kind]);
  }

  /** The power bar is full. */
  fired(at: { x: number; y: number }): void {
    this.burst(at.x, at.y, 22, 44, SUPER);
  }

  private burst(x: number, y: number, z: number, n: number, [light, rim]: readonly [number, number]): void {
    this.rings.push({ x, y, age: 0, colour: rim });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const v = 30 + Math.random() * 45;
      this.sparks.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v + 18, age: 0, life: 0.45 + Math.random() * 0.4, colour: [0xffffff, light, rim][i % 3]! });
    }
  }

  /** A glow in steps, as pixels like it, with rays that turn slowly. */
  private shine(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, kind: Power, k: number): void {
    const [light, rim] = LIGHT[kind];
    const pulse = 0.5 + 0.5 * Math.sin(t * 5 + x * 0.01);
    for (let i = 0; i < GLOW.rays; i++) {
      const a = t * 0.9 + (i * Math.PI * 2) / GLOW.rays;
      const far = (i % 2 ? 21 : 27) + pulse * 4;
      g.fillStyle(light, 0.5 * k).fillTriangle(x, y - 9, x + Math.cos(a - 0.11) * far, y - 9 + Math.sin(a - 0.11) * far, x + Math.cos(a + 0.11) * far, y - 9 + Math.sin(a + 0.11) * far);
    }
    g.fillStyle(rim, 0.2 * k).fillCircle(x, y - 9, 20 + pulse * 3);
    g.fillStyle(rim, 0.28 * k).fillCircle(x, y - 9, 15 + pulse * 2);
    g.fillStyle(light, 0.6 * k).fillCircle(x, y - 9, 11 + pulse * 2);
    g.lineStyle(2, rim, (0.6 + 0.4 * pulse) * k).strokeEllipse(x, y, 26 + pulse * 6, 10 + pulse * 2);
  }

  update(dt: number, t: number, cam: number, things: readonly Thing[], men: readonly Seen[]): void {
    const g = this.ground.clear();
    this.sprites.forEach((s, i) => {
      const it = things[i];
      // It blinks before it goes.
      const seen = it !== undefined && (it.age < POWER.stays - 3 || Math.floor(it.age * 7) % 2 === 0);
      s.setVisible(seen);
      if (!it) return;
      const x = it.x - cam + lean(it.y);
      const high = Math.max(0, 1 - it.age / POWER.fall);
      const hop = high > 0 ? 130 * high * high : 2 + Math.abs(Math.sin(t * 3 + it.x)) * 3;
      s.setPosition(Math.round(x), Math.round(it.y - hop)).setDepth(DEPTH.play + it.y).setFrame(row(it.kind) * 4 + (Math.floor(t * 6) % 4));
      this.shine(g, x, it.y, t, it.kind, (1 - high) * (seen ? 1 : 0.45));
      g.fillStyle(0x6a3c28, 0.3).fillEllipse(x, it.y, 18, 6);
      if (high === 0 && !this.landed.has(`${it.x},${it.y}`)) {
        this.landed.add(`${it.x},${it.y}`);
        this.burst(it.x, it.y, 6, 14, LIGHT[it.kind]);
      }
      // On its way down it leaves a tail, and then sparkles rise around it.
      if (Math.random() < dt * GLOW.sparkles * (high > 0 ? 5 : 1)) {
        const [light, rim] = LIGHT[it.kind];
        this.sparks.push({ x: it.x + (Math.random() * 2 - 1) * (high > 0 ? 4 : 16), y: it.y, z: hop + 2 + Math.random() * 14, vx: 0, vz: high > 0 ? 0 : 12 + Math.random() * 14, age: 0, life: 0.6 + Math.random() * 0.5, colour: [0xffffff, light, rim][Math.floor(Math.random() * 3)]! });
      }
    });
    this.sparkle(dt, cam);

    let n = 0;
    const show = (kind: Power, left: number, x: number, y: number): void => {
      const icon = this.icons[n++];
      icon?.setPosition(Math.round(x), Math.round(y)).setFrame(row(kind)).setVisible(left > 2 || Math.floor(left * 7) % 2 === 0);
    };
    this.ice.clear();
    for (const m of men) {
      const x = m.x - cam + lean(m.y);
      const y = m.y - m.z;
      const felt: Array<[Power, number]> = [];
      for (const b of m.boosts) {
        if (b.kind === 'super') this.aura(g, dt, t, x, m, b.left);
        else felt.push([b.kind, b.left]);
      }
      if (m.loaded) felt.push([m.loaded.shot === 'meteor' ? 'gold' : 'ice', m.loaded.left]);
      felt.forEach(([k, left], i) => show(k, left, x + (i - (felt.length - 1) / 2) * 15, y - 58));
      if (m.frozen > 0) {
        // He shakes as the ice is about to give.
        const dx = m.frozen < 0.6 ? Math.sign(Math.sin(t * 60)) : 0;
        const [l, top] = [Math.round(x) - 17 + dx, Math.round(y) - 52];
        this.ice.fillStyle(0x7fd8ff, 0.42).fillRoundedRect(l, top, 34, 55, 5);
        this.ice.lineStyle(1, 0xe8fbff, 0.95).strokeRoundedRect(l, top, 34, 55, 5);
        this.ice.fillStyle(0xffffff, 0.75).fillRect(l + 4, top + 5, 3, 16).fillRect(l + 9, top + 5, 2, 9);
      }
    }
    for (; n < this.icons.length; n++) this.icons[n]!.setVisible(false);

  }

  /** At his best he shines: a ring of light at his feet and sparkles all the way up. It blinks before it ends. */
  private aura(g: Phaser.GameObjects.Graphics, dt: number, t: number, x: number, m: Seen, left: number): void {
    if (left < 2 && Math.floor(left * 7) % 2 === 0) return;
    const [light, rim] = SUPER;
    const pulse = 0.5 + 0.5 * Math.sin(t * 9);
    g.fillStyle(rim, 0.3).fillEllipse(x, m.y, 40 + pulse * 6, 15 + pulse * 2);
    g.fillStyle(light, 0.6).fillEllipse(x, m.y, 28 + pulse * 4, 10 + pulse * 2);
    g.lineStyle(2, rim, 0.9).strokeEllipse(x, m.y, 34 + pulse * 8, 13 + pulse * 3);
    if (Math.random() < dt * 26) this.sparks.push({ x: m.x + (Math.random() * 2 - 1) * 17, y: m.y, z: m.z + Math.random() * 34, vx: 0, vz: 26 + Math.random() * 22, age: 0, life: 0.4 + Math.random() * 0.4, colour: [0xffffff, light, rim][Math.floor(Math.random() * 3)]! });
  }

  private sparkle(dt: number, cam: number): void {
    const g = this.air.clear();
    for (const r of this.rings) {
      r.age += dt / 0.4;
      const k = Math.max(0, 1 - r.age);
      g.lineStyle(2, r.colour, k).strokeEllipse(r.x - cam + lean(r.y), r.y - 6, 16 + 50 * r.age, 8 + 24 * r.age);
    }
    this.rings = this.rings.filter((r) => r.age < 1);
    for (const p of this.sparks) {
      p.age += dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-3 * dt);
      p.vz *= Math.exp(-1.5 * dt);
      const x = Math.round(p.x - cam + lean(p.y));
      const y = Math.round(p.y - p.z);
      // A cross that opens and closes.
      const arm = Math.round(Math.sin((Math.min(1, p.age / p.life)) * Math.PI) * 2.4);
      g.fillStyle(p.colour, 1).fillRect(x - arm, y, arm * 2 + 1, 1).fillRect(x, y - arm, 1, arm * 2 + 1);
    }
    this.sparks = this.sparks.filter((p) => p.age < p.life);
  }
}
