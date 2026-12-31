import Phaser from 'phaser';
import { ADORNINHO, BIA, JAMANTA, PORKS, TRANCA, VULTURES } from '../game/squads';
import { LANG } from '../strings';
import { SCENERY } from '../views/scenery';

/** Loads what every other scene needs, then hands over. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.setPath('assets');
    this.load.bitmapFont('arcade', 'fonts/arcade.png', 'fonts/arcade.xml');
    this.load.bitmapFont('tiny', 'fonts/tiny.png', 'fonts/tiny.xml');
    const person = { frameWidth: 80, frameHeight: 72 };
    for (const p of [ADORNINHO, TRANCA, BIA, JAMANTA]) this.load.spritesheet(p.id, `sprites/${p.id}.png`, person);
    this.load.spritesheet('apito', 'sprites/apito.png', person);
    this.load.json('people', 'sprites/people.json');
    this.load.spritesheet('ball', 'sprites/ball.png', { frameWidth: 12, frameHeight: 12 });
    this.load.spritesheet('flags', 'sprites/flags.png', { frameWidth: 16, frameHeight: 24 });
    this.load.spritesheet('things', 'sprites/things.png', { frameWidth: 26, frameHeight: 26 });
    this.load.spritesheet('thing-icons', 'sprites/thing-icons.png', { frameWidth: 14, frameHeight: 14 });
    for (const k of ['meteor', 'frost']) this.load.spritesheet(`ball-${k}`, `sprites/ball-${k}.png`, { frameWidth: 14, frameHeight: 14 });
    for (const k of ['shadow-26', 'shadow-11']) this.load.image(k, `sprites/${k}.png`);
    for (const c of [VULTURES, PORKS]) {
      this.load.image(`crest-${c.id}`, `sprites/crest-${c.id}.png`);
      this.load.image(`crest-big-${c.id}`, `sprites/crest-big-${c.id}.png`);
    }
    const { crowd, boards, goal } = SCENERY;
    for (const k of ['crowd', 'crowd-goal']) this.load.spritesheet(k, `scenery/${k}.png`, { frameWidth: crowd.w, frameHeight: crowd.h });
    this.load.spritesheet('boards', 'scenery/boards.png', { frameWidth: boards.w, frameHeight: boards.h });
    for (const side of ['left', 'right']) {
      this.load.spritesheet(`goal-${side}-back`, `scenery/goal-${side}-back.png`, { frameWidth: goal.w, frameHeight: goal.h });
      for (const part of ['top', 'front']) this.load.image(`goal-${side}-${part}`, `scenery/goal-${side}-${part}.png`);
    }
    for (const k of ['sand', 'lines', 'sky']) this.load.image(k, `scenery/${k}.png`);
    this.load.image('title', `scenery/title-${LANG}.png`);
  }

  create(): void {
    this.scene.start(new URLSearchParams(location.search).has('match') ? 'Match' : 'Title');
  }
}
