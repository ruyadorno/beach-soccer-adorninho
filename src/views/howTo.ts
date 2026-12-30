import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Intent } from '../input/intents';
import { STR } from '../strings';
import { INK, Layer } from './ui';

/** Everything the controls do, on one page. The way that fits the device comes first. */
export function howTo(scene: Phaser.Scene): Layer {
  const l = new Layer(scene, 2100);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  l.shade(0.55);
  l.panel(8, 8, VIEW - 16, 208, 0.95);
  const H = STR.how;
  const buttons = (y: number): number => {
    l.text(VIEW / 2, y, H.buttons, INK.yellow);
    const rows: Array<[Intent[], string]> = [[['run'], H.run], [['sea', 'stand'], H.lanes], [['sea'], H.pass], [['stand'], H.shoot], [[], H.power], [['sea', 'stand'], H.stop]];
    rows.forEach(([chips, words], i) => {
      const at = y + 16 + i * 13;
      chips.forEach((c, k) => l.chip(c, 18 + k * 11, at, 8));
      l.text(44, at, words, INK.white, 'tiny', 0);
    });
    return y + 16 + rows.length * 13 + 6;
  };
  const keyboard = (y: number): number => {
    l.text(VIEW / 2, y, H.keys, INK.yellow);
    const rows: Array<[string, string]> = [[H.arrows, H.move], ['A', H.keyPass], ['S', H.keyShoot], ['A  S', H.keyPower]];
    rows.forEach(([key, words], i) => {
      const at = y + 16 + i * 13;
      l.text(18, at, key, INK.pink, 'tiny', 0);
      l.text(60, at, words, INK.white, 'tiny', 0);
    });
    return y + 16 + rows.length * 13 + 6;
  };
  const [first, second] = touch ? [buttons, keyboard] : [keyboard, buttons];
  second(first(18));
  l.legend([{ intents: ['run'], text: H.go }], VIEW - 13);
  return l;
}
