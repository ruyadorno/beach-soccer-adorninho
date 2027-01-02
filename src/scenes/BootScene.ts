import Phaser from 'phaser';
import { BENCH, DEBUG } from '../app';
import { LANG } from '../strings';
import { SCENERY } from '../views/scenery';
import { loadPeople, loadStand } from '../views/wardrobe';

/** Loads what the title and the choosers need, then hands over. The people of a match are loaded for it. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const sheet = (key: string, path: string, w: number, h: number = w): void => void this.load.spritesheet(key, `assets/${path}.png`, { frameWidth: w, frameHeight: h });
    const image = (key: string, path: string): void => void this.load.image(key, `assets/${path}.png`);
    this.load.bitmapFont('arcade', 'assets/fonts/arcade.png', 'assets/fonts/arcade.xml');
    this.load.bitmapFont('tiny', 'assets/fonts/tiny.png', 'assets/fonts/tiny.xml');
    this.load.json('people', 'assets/people/people.json');
    loadPeople(this, ['adorninho']);
    image('raw-everybody', 'people/everybody');
    sheet('apito', 'people/apito', 80, 72);
    sheet('own', 'people/own', 80, 72);
    sheet('ball', 'sprites/ball', 12);
    sheet('flags', 'sprites/flags', 16, 24);
    sheet('things', 'sprites/things', 26);
    sheet('thing-icons', 'sprites/thing-icons', 14);
    sheet('stickers', 'sprites/stickers', 38);
    for (const k of ['meteor', 'frost']) sheet(`ball-${k}`, `sprites/ball-${k}`, 14);
    for (const k of ['shadow-26', 'shadow-11']) image(k, `sprites/${k}`);
    for (const n of [15, 30, 44]) sheet(`crests-${n}`, `sprites/crests-${n}`, n);
    const { boards, goal } = SCENERY;
    loadStand(this, 0);
    sheet('boards', 'scenery/boards', boards.w, boards.h);
    for (const side of ['left', 'right']) {
      sheet(`goal-${side}-back`, `scenery/goal-${side}-back`, goal.w, goal.h);
      for (const part of ['top', 'front']) image(`goal-${side}-${part}`, `scenery/goal-${side}-${part}`);
    }
    for (const k of ['sand', 'lines', 'sky-noon', 'sky-sunset', 'sky-night']) image(k, `scenery/${k}`);
    for (const k of ['beach', 'beach-2', 'kiosk', 'poster', 'table', 'paper', 'cup']) image(`story-${k}`, `story/${k}`);
    image('title', `scenery/title-${LANG}`);
  }

  create(): void {
    // `?debug&scene=Tips` opens on a scene, for a look at it.
    const params = new URLSearchParams(location.search);
    const asked = BENCH ? 'Match' : DEBUG ? params.get('scene') : null;
    this.scene.start(asked ?? 'Title', DEBUG && params.get('data') ? (JSON.parse(params.get('data')!) as object) : undefined);
  }
}
