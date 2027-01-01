import type Phaser from 'phaser';
import { VIEW } from '../config';
import { BAD, POWERS } from '../game/powers';
import { STYLE_IDS } from '../game/styles';
import { STR } from '../strings';
import { type Hint, INK, Layer, powerBar } from './ui';

/** The last pages of the tips: what the console and the keys do, then what turns up on the sand. */
export const PAGES = 3;

export function howTo(scene: Phaser.Scene, page: number): Layer {
  const l = new Layer(scene, 2100);
  l.shade(0.55);
  l.panel(8, 8, VIEW - 16, 208, 0.95);
  if (page === 0) controls(l);
  else if (page === 1) things(l);
  else styles(l);
  return l;
}

/** The way that fits the device comes first. */
function controls(l: Layer): void {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const H = STR.how;
  const buttons = (y: number): number => {
    l.text(VIEW / 2, y, H.buttons, INK.yellow);
    const rows: Array<[Hint[], string]> = [[['stick'], H.run], [['stick'], H.sprint], [['pass'], H.pass], [['shoot'], H.shoot], [['pass', 'shoot'], H.power], [['pass'], H.lob], [['shoot'], H.trick]];
    rows.forEach(([chips, words], i) => {
      const at = y + 16 + i * 13;
      chips.forEach((c, k) => l.chip(c, 18 + k * 11, at, 8));
      l.text(44, at, words, INK.white, 'tiny', 0);
    });
    return y + 16 + rows.length * 13 + 6;
  };
  const keyboard = (y: number): number => {
    l.text(VIEW / 2, y, H.keys, INK.yellow);
    const rows: Array<[string, string]> = [[H.arrows, H.move], ['A', H.likePass], ['S', H.likeShoot]];
    rows.forEach(([key, words], i) => {
      const at = y + 16 + i * 13;
      l.text(18, at, key, INK.pink, 'tiny', 0);
      l.text(60, at, words, INK.white, 'tiny', 0);
    });
    return y + 16 + rows.length * 13 + 6;
  };
  const [first, second] = touch ? [buttons, keyboard] : [keyboard, buttons];
  second(first(18));
}

function styles(l: Layer): void {
  l.text(VIEW / 2, 16, STR.styles.title, INK.yellow);
  STYLE_IDS.forEach((s, i) => {
    const y = 32 + i * 21;
    l.text(18, y, STR.styles.names[s], INK.pink, 'tiny', 0);
    l.text(18, y + 9, STR.styles.lines[s], INK.white, 'tiny', 0);
  });
  l.text(VIEW / 2, 202, STR.styles.note, INK.yellow, 'tiny');
}

function things(l: Layer): void {
  l.text(VIEW / 2, 18, STR.things.title, INK.yellow);
  POWERS.forEach((k, i) => {
    const y = 32 + i * 26;
    l.add(l.scene.add.sprite(34, y + 22, 'things', i * 4).setOrigin(0.5, 1));
    l.text(56, y + 9, STR.things[k], BAD.has(k) ? INK.pink : INK.white, 'tiny', 0);
  });
  powerBar(l.add(l.scene.add.graphics()), 16, 198, 36, 0.7, 0);
  l.text(56, 194, STR.bar.how, INK.yellow, 'tiny', 0);
  l.text(56, 204, STR.bar.best, INK.yellow, 'tiny', 0);
}
