import type Phaser from 'phaser';
import { overBar } from '../game/ball';
import type { Match, MatchEvent } from '../game/match';
import { seaEdge } from '../game/sea';
import { GOAL } from '../tuning';
import { DEPTH, lean } from './arena';
import { Figure } from './people';
import { Sandstorm } from './sandstorm';
import { Things } from './things';
import { sheetsOf } from './wardrobe';

/** A match drawn as it is, with no score, no replays and no noise: for the title and the tips. */
export class Show {
  readonly figures: Figure[];
  private readonly ball: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly sand: Sandstorm;
  private readonly things: Things;

  constructor(scene: Phaser.Scene, keys: readonly string[]) {
    this.figures = keys.map((k) => new Figure(scene, sheetsOf(scene), k));
    this.shadow = scene.add.image(0, 0, 'shadow-11').setAlpha(0.45).setDepth(DEPTH.shadows);
    this.ball = scene.add.sprite(0, 0, 'ball', 0).setOrigin(0.5, 11 / 12);
    this.sand = new Sandstorm(scene);
    this.things = new Things(scene);
  }

  hear(m: Match, events: readonly MatchEvent[]): void {
    for (const e of events) {
      if (e.y > seaEdge(e.x, m.t) - 4) continue;
      if (e.what === 'touch') this.sand.puff(e.x, e.y, e.hard >= 1 ? 6 : 2, 0, e.hard >= 1);
      else if (e.what === 'kick' || e.what === 'slide' || e.what === 'fall') this.sand.puff(e.x, e.y, 12);
      else if (e.what === 'land' && !m.owner) this.sand.land(e.x, e.y, e.hard);
      else if (e.what === 'take') this.things.taken(e.power!, e.by!);
    }
  }

  draw(m: Match, cam: number, dt: number): void {
    this.figures.forEach((f, i) => f.man(m.men[i]!, cam));
    const b = m.ball;
    const x = b.x - cam + lean(b.y);
    const skin = m.charged ? `ball-${m.charged.shot}` : 'ball';
    if (this.ball.texture.key !== skin) this.ball.setTexture(skin);
    this.ball.setPosition(x, b.y - b.z).setDepth(DEPTH.play + (overBar(b) ? Math.max(b.y, GOAL.to + 1) : b.y) + 0.6).setFrame(((Math.round((b.spin * 4) / Math.PI) % 8) + 8) % 8);
    this.shadow.setPosition(x, b.y + 1).setScale(Math.max(0.55, 1 - b.z * 0.006)).setVisible(!b.afloat);
    if (m.charged && Math.random() < dt * 40) this.sand.sparks(b.x, b.y, b.z + 5, 3, m.charged.shot === 'meteor' ? [0xfff2a0, 0xffb020, 0xff6a1c] : [0xffffff, 0xb8f4ff, 0x6cc8ff]);
    this.sand.drag(dt, b, m.men, m.t, m.owner !== undefined);
    this.sand.update(dt, cam);
    this.things.update(dt, m.t, cam, m.powers.things, m.men);
  }
}
