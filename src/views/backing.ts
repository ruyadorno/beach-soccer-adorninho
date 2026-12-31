import type Phaser from 'phaser';
import type { ClubId } from '../game/clubs';
import { boardFor } from '../game/squads';
import { CUP } from '../tuning';
import { Arena } from './arena';
import { INK, Layer } from './ui';
import { dressStand } from './wardrobe';

/** The empty arena, dimmed, with a layer over it: what every list and chooser of the game is written on. */
export class Backing {
  readonly ui: Layer;
  readonly arena: Arena;
  private t = 0;

  constructor(scene: Phaser.Scene, title: string, shade = 0.8, round = 0, clubs: readonly [ClubId, ClubId] = ['vultures', 'porks']) {
    dressStand(scene, scene.textures.exists(`raw-crowd-${round}`) ? round : 0, ...clubs);
    this.arena = new Arena(scene, boardFor(Math.floor(Date.now() / 60000)), CUP.light[round]);
    this.ui = new Layer(scene);
    this.ui.shade(shade);
    this.ui.text(120, 7, title, INK.yellow);
    this.update(0);
  }

  update(dt: number): void {
    this.t += dt;
    this.arena.update(90 + Math.sin(this.t * 0.12) * 60, this.t, false);
  }
}
