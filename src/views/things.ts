import type Phaser from 'phaser';
import type { Man } from '../game/man';
import { POWERS, type Power, type Powers } from '../game/powers';
import { STR } from '../strings';
import { POWER } from '../tuning';
import { DEPTH, lean } from './arena';
import { INK } from './ui';

const row = (k: Power): number => POWERS.indexOf(k);
const BAD: ReadonlySet<Power> = new Set<Power>(['jelly']);

/** The things on the sand, the icons over whoever feels one, and the word when somebody picks one up. */
export class Things {
  private readonly sprites: Phaser.GameObjects.Sprite[];
  private readonly icons: Phaser.GameObjects.Sprite[];
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly ice: Phaser.GameObjects.Graphics;
  private words: Array<{ text: Phaser.GameObjects.BitmapText; man: Man; age: number }> = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.sprites = Array.from({ length: POWER.most }, () => scene.add.sprite(0, 0, 'things', 0).setOrigin(0.5, 1).setVisible(false));
    this.icons = Array.from({ length: 12 }, () => scene.add.sprite(0, 0, 'thing-icons', 0).setOrigin(0.5, 1).setDepth(DEPTH.over).setVisible(false));
    this.ground = scene.add.graphics().setDepth(DEPTH.marks);
    this.ice = scene.add.graphics().setDepth(DEPTH.over - 2);
  }

  taken(kind: Power, man: Man): void {
    const tint = man.side === 1 || BAD.has(kind) ? INK.pink : INK.yellow;
    this.words.push({ text: this.scene.add.bitmapText(0, 0, 'tiny', STR.taken[kind]).setTint(tint).setDepth(DEPTH.over + 2), man, age: 0 });
  }

  update(dt: number, t: number, cam: number, powers: Powers, men: readonly Man[]): void {
    const g = this.ground.clear();
    this.sprites.forEach((s, i) => {
      const it = powers.things[i];
      // It blinks before it goes.
      const seen = it !== undefined && (it.age < POWER.stays - 3 || Math.floor(it.age * 7) % 2 === 0);
      s.setVisible(seen);
      if (!it) return;
      const x = it.x - cam + lean(it.y);
      const high = Math.max(0, 1 - it.age / POWER.fall);
      const hop = high > 0 ? 130 * high * high : Math.abs(Math.sin(t * 3 + it.x)) * 2.5;
      s.setPosition(Math.round(x), Math.round(it.y - hop)).setDepth(DEPTH.play + it.y).setFrame(row(it.kind) * 4 + (Math.floor(t * 6) % 4));
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      g.fillStyle(0x6a3c28, 0.3).fillEllipse(x, it.y, 18, 6);
      g.lineStyle(2, BAD.has(it.kind) ? 0xe03080 : 0xffffff, 0.6 + 0.4 * pulse).strokeEllipse(x, it.y, 24 + pulse * 5, 9 + pulse * 2);
    });

    let n = 0;
    const show = (kind: Power, left: number, x: number, y: number): void => {
      const icon = this.icons[n++];
      icon?.setPosition(Math.round(x), Math.round(y)).setFrame(row(kind)).setVisible(left > 2 || Math.floor(left * 7) % 2 === 0);
    };
    this.ice.clear();
    for (const m of men) {
      const x = m.x - cam + lean(m.y);
      const y = m.y - m.z;
      const felt: Array<[Power, number]> = m.boosts.map((b) => [b.kind, b.left]);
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

    for (const w of this.words) {
      w.age += dt;
      const x = w.man.x - cam + lean(w.man.y);
      w.text.setPosition(Math.round(x - w.text.width / 2), Math.round(w.man.y - 74 - w.age * 14)).setAlpha(Math.min(1, (1.3 - w.age) * 3));
      if (w.age > 1.3) w.text.destroy();
    }
    this.words = this.words.filter((w) => w.age <= 1.3);
  }
}
