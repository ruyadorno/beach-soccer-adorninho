import type Phaser from 'phaser';
import type { Instant } from '../game/replay';
import { HOLDER } from '../tuning';
import { DEPTH, lean } from './arena';

const DARK = 0x1a1028;
/** Yellow is Adorninho and nobody else, so it always means "I have it". White is his teammate, and red the rivals. */
const LIGHT = [0xffe14a, 0xffffff, 0xff3a30, 0xff3a30] as const;

/**
 * Who has the ball: a ring at his feet, an arrow over his head and a halo on the ball, all of one
 * colour. Nobody else has any, and a loose ball is nobody's. In a scramble the halo tells whose it is.
 */
export class Holder {
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly halo: Phaser.GameObjects.Graphics;
  private who?: number;
  private age = 0;

  constructor(scene: Phaser.Scene) {
    this.ground = scene.add.graphics().setDepth(DEPTH.shadows + 0.5);
    this.halo = scene.add.graphics();
    this.over = scene.add.graphics().setDepth(DEPTH.over);
  }

  update(dt: number, cam: number, { owner, men, ball, t }: Instant): void {
    const g = this.ground.clear();
    const o = this.over.clear();
    const b = this.halo.clear();
    this.age = owner === this.who ? this.age + dt : 0;
    this.who = owner;
    const m = owner === undefined ? undefined : men[owner];
    if (!m) return;
    const light = LIGHT[owner!]!;
    const x = Math.round(m.x - cam + lean(m.y));
    // It closes in on him as he gets the ball.
    const wide = Math.max(0, 1 - this.age / HOLDER.close);
    const [w, h] = [HOLDER.wide + wide * 26, HOLDER.high + wide * 11];
    g.fillStyle(light, 0.28).fillEllipse(x, m.y, w, h);
    g.lineStyle(3, DARK, 0.55).strokeEllipse(x, m.y + 1, w, h);
    g.lineStyle(2, light, 1).strokeEllipse(x, m.y, w, h);

    const bx = Math.round(ball.x - cam + lean(ball.y));
    const by = Math.round(ball.y - ball.z - HOLDER.ball);
    b.setDepth(DEPTH.play + ball.y + 0.55);
    b.fillStyle(DARK, 0.7).fillCircle(bx, by, HOLDER.halo + 1 + wide * 5);
    b.fillStyle(light, 1).fillCircle(bx, by, HOLDER.halo + wide * 5);

    const y = Math.round(m.y - m.z - 49 + Math.sin(t * 6) - wide * 8);
    o.fillStyle(DARK, 1).fillTriangle(x - 7, y - 9, x + 7, y - 9, x, y);
    o.fillStyle(light, 1).fillTriangle(x - 4, y - 8, x + 4, y - 8, x, y - 3);
  }

  hide(): void {
    this.ground.clear();
    this.over.clear();
    this.halo.clear();
  }
}
