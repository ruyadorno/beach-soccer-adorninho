import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Man } from '../game/man';
import { POWERS, type Power, gift } from '../game/powers';
import { STR } from '../strings';
import { GLOW } from '../tuning';
import { INK } from './ui';

const HIGH = 25;
const TOP = 32;
const GOOD = 0x8cf0a0;

/** What the second line says: who feels it and by how much, or what the next shot will be. */
export function effect(kind: Power, by: Man): string {
  if (kind === 'gold' || kind === 'ice') return STR.feels[kind];
  const { who, stats } = gift(kind);
  const ours = (who === 'others') !== (by.side === 0);
  const name = who === 'taker' ? by.who.name : ours ? STR.feels.us : STR.feels.them;
  return `${name}: ${stats.map(([k, v]) => `${STR.stats[k]}${v > 0 ? '+' : ''}${v}`).join(' ')}`;
}

/** The strip under the score when somebody picks a thing up: its picture, its name and what it changes. */
export class Banner {
  private readonly box: Phaser.GameObjects.Container;
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Sprite;
  private readonly name: Phaser.GameObjects.BitmapText;
  private readonly what: Phaser.GameObjects.BitmapText;
  private age: number = GLOW.banner;

  constructor(scene: Phaser.Scene) {
    this.back = scene.add.graphics();
    this.icon = scene.add.sprite(12, HIGH / 2, 'thing-icons', 0);
    this.name = scene.add.bitmapText(24, 4, 'arcade', '');
    this.what = scene.add.bitmapText(24, 15, 'tiny', '');
    this.box = scene.add.container(0, TOP, [this.back, this.icon, this.name, this.what]).setDepth(1990).setVisible(false);
  }

  /** The power bar is full. */
  full(): void {
    this.icon.setVisible(false);
    this.put(STR.bar.full, STR.bar.all, true);
  }

  show(kind: Power, by: Man): void {
    // Good news for Adorninho's side in yellow and green, bad news in pink.
    const good = (by.side === 0) === (kind !== 'jelly');
    this.icon.setFrame(POWERS.indexOf(kind)).setVisible(true);
    this.put(STR.taken[kind], effect(kind, by), good);
  }

  private put(name: string, what: string, good: boolean): void {
    const left = this.icon.visible ? 24 : 7;
    this.name.setText(name).setTint(good ? INK.yellow : INK.pink).setX(left);
    this.what.setText(what).setTint(good ? GOOD : INK.white).setX(left);
    const w = Math.round(left + 6 + Math.max(this.name.width, this.what.width));
    this.back.clear().fillStyle(INK.dark, 0.9).fillRect(0, 0, w, HIGH).lineStyle(1, good ? INK.yellow : INK.pink, 1).strokeRect(1, 1, w - 2, HIGH - 2);
    this.box.setData('x', Math.round((VIEW - w) / 2));
    this.age = 0;
  }

  /** `hushed` while bigger words are up. */
  update(dt: number, hushed: boolean): void {
    this.age += dt;
    const left = GLOW.banner - this.age;
    this.box.setVisible(left > 0 && !hushed);
    if (left <= 0) return;
    // In from the left, out the same way.
    const off = Math.max(0, 1 - this.age / 0.16, 1 - left / 0.16);
    this.box.x = Math.round((this.box.getData('x') as number) - off * off * VIEW);
  }
}
