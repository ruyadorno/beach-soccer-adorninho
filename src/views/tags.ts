import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Seen } from '../game/replay';
import type { StyleId } from '../game/styles';
import { clamp } from '../game/rng';
import { STR } from '../strings';
import { lean } from './arena';
import { INK } from './ui';

/** Over his head, and how near two of them may come before one goes up. */
const HIGH = 62;
const LINE = 9;

/** How each of the others likes to play, over their heads while a period begins. Ours in white, rivals in pink. */
export class Tags {
  private readonly tags: Array<{ text: Phaser.GameObjects.BitmapText; back: Phaser.GameObjects.Rectangle; who: number; name: string }>;

  /** `styles` are in the order of the men, and Adorninho has none. */
  constructor(scene: Phaser.Scene, styles: ReadonlyArray<StyleId | undefined>) {
    this.tags = styles.flatMap((s, who) => {
      if (!s) return [];
      const text = scene.add.bitmapText(0, 0, 'tiny', STR.styles.names[s]).setTint(who < 2 ? INK.white : INK.pink).setDepth(1901);
      const back = scene.add.rectangle(0, 0, Math.ceil(text.width) + 5, LINE, INK.dark, 0.85).setOrigin(0, 0).setDepth(1900);
      return [{ text, back, who, name: STR.styles.names[s] }];
    });
  }

  update(cam: number, men: readonly Seen[], on: boolean): void {
    const put: Array<{ x: number; y: number; w: number }> = [];
    for (const { text, back, who, name } of this.tags) {
      const m = men[who]!;
      const at = m.x - cam + lean(m.y);
      text.setVisible(on);
      back.setVisible(on);
      if (!on) continue;
      // Whoever is out of the view has his at the edge he is beyond, at his feet and not at another's head.
      const side = at < -8 ? -1 : at > VIEW + 8 ? 1 : 0;
      const words = side < 0 ? `< ${name}` : side > 0 ? `${name} >` : name;
      if (text.text !== words) back.width = Math.ceil(text.setText(words).width) + 5;
      const w = back.width;
      const x = Math.round(clamp(at - w / 2, 2, VIEW - w - 2));
      let y = Math.round(side ? m.y + 6 : m.y - m.z - HIGH);
      while (put.some((p) => Math.abs(p.y - y) < LINE + 1 && x < p.x + p.w + 1 && p.x < x + w + 1)) y -= LINE + 1;
      put.push({ x, y, w });
      back.setPosition(x, y);
      text.setPosition(x + 3, y + 1);
    }
  }
}
