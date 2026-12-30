import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { SHOWN_ADDRESS, VIEW } from '../config';
import { Man } from '../game/man';
import { ADORNINHO, boardFor } from '../game/squads';
import { freshMenu, readMenu } from '../input/menu';
import { STR } from '../strings';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena, DEPTH, lean } from '../views/arena';
import { PAGES, howTo } from '../views/howTo';
import { Figure, type Sheets } from '../views/people';
import { INK, Layer } from '../views/ui';
import { MATCH, PITCH } from '../tuning';

const ITEMS = ['play', 'controls'] as const;
const TOP = 104;
const LINE = 16;

/** The title: the logo over the beach, Adorninho running along it with the ball, and the menu. */
export class TitleScene extends Phaser.Scene {
  private arena!: Arena;
  private hero!: Man;
  private figure!: Figure;
  private ball!: Phaser.GameObjects.Sprite;
  private labels: Phaser.GameObjects.BitmapText[] = [];
  private cursor!: Phaser.GameObjects.BitmapText;
  private menu!: Layer;
  private how?: Layer;
  private page = 0;
  private selected = 0;
  private t = 0;

  constructor() {
    super('Title');
  }

  create(): void {
    fitCamera(this).setBackgroundColor('#120e16');
    this.t = 0;
    this.selected = 0;
    this.how = undefined;
    this.arena = new Arena(this, boardFor(Math.floor(Date.now() / 60000)));
    this.hero = new Man(ADORNINHO, 0, 40, 184, 1);
    this.hero.order = { mx: 1, my: 0, sprint: true, shield: false, bend: 0 };
    this.figure = new Figure(this, this.cache.json.get('people') as Sheets, 'adorninho');
    this.ball = this.add.sprite(0, 0, 'ball', 0).setOrigin(0.5, 11 / 12).setDepth(DEPTH.play + 185);

    this.menu = new Layer(this);
    this.menu.shade(0.4);
    this.menu.add(this.add.rectangle(22, 60, 196, 16, 0x1a0c30, 0.85).setOrigin(0, 0));
    this.menu.add(this.add.image(VIEW / 2, 8, 'title').setOrigin(0.5, 0));
    this.menu.panel(62, 94, 128, 56);
    this.labels = ITEMS.map((key, i) => this.menu.text(88, TOP + i * LINE, STR.title[key], INK.white, 'arcade', 0));
    this.cursor = this.menu.text(74, TOP, '>', INK.yellow, 'arcade', 0);
    this.menu.text(126, 138, STR.title.poc, INK.pink, 'tiny');
    this.menu.text(VIEW / 2, 214, SHOWN_ADDRESS, INK.white, 'tiny');
    this.menu.legend([
      { intents: ['stick'], text: STR.title.choose },
      { intents: ['pass', 'shoot'], text: STR.title.ok },
    ]);
    hud.set({ score: 0, period: 1, goals: [0, 0], time: MATCH.seconds });
    freshMenu();
    this.paint();
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    music.play(SAMBA);
    this.t += dt;
    if (this.hero.x > PITCH.length) this.hero.x = 0;
    this.hero.step(dt, true);
    this.arena.update(this.hero.x - 40, this.t, false);
    this.figure.man(this.hero, this.arena.cam);
    const hop = Math.abs(Math.sin(this.t * 5.6));
    this.ball.setPosition(this.hero.x + 17 + hop * 4 - this.arena.cam + lean(185), 185 - hop * 7).setFrame(Math.floor(this.t * 9) % 8);
    this.cursor.alpha = Math.floor(this.t * 4) % 2 === 0 ? 1 : 0.5;

    const { step, ok } = readMenu();
    if (this.how) {
      if (ok) this.turnPage();
      return;
    }
    if (step !== 0) {
      this.selected = (this.selected + step + ITEMS.length) % ITEMS.length;
      sfx('blip');
      this.paint();
    }
    if (!ok) return;
    sfx('confirm');
    if (ITEMS[this.selected] === 'play') this.scene.start('Match');
    else {
      this.menu.setVisible(false);
      this.page = 0;
      this.how = howTo(this, 0);
    }
  }

  private turnPage(): void {
    sfx('confirm');
    this.how?.destroy();
    this.page++;
    this.how = this.page < PAGES ? howTo(this, this.page) : undefined;
    this.menu.setVisible(!this.how);
  }

  private paint(): void {
    this.labels.forEach((l, i) => l.setTint(i === this.selected ? INK.yellow : INK.white));
    this.cursor.y = TOP + this.selected * LINE;
  }
}
