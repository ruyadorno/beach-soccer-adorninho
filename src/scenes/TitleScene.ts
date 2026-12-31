import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { SHOWN_ADDRESS, VIEW } from '../config';
import { Match } from '../game/match';
import { clamp } from '../game/rng';
import { ADORNINHO, BIA, JAMANTA, TRANCA, boardFor } from '../game/squads';
import { Stroll } from '../game/stroll';
import { freshMenu, readMenu } from '../input/menu';
import { STR } from '../strings';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena, DEPTH, lean } from '../views/arena';
import { PAGES, howTo } from '../views/howTo';
import { Figure, type Sheets } from '../views/people';
import { INK, Layer } from '../views/ui';
import { MATCH, PITCH, STROLL } from '../tuning';

const ITEMS = ['play', 'controls'] as const;
const TOP = 104;
const LINE = 16;
const STEP = 1 / 120;

/** The title: the logo over the beach, Adorninho taking the ball up and down it, and the menu. */
export class TitleScene extends Phaser.Scene {
  private arena!: Arena;
  private match!: Match;
  private stroll!: Stroll;
  private rest = 0;
  private cam = 0;
  /** Which way the view looks, from -1 to 1: it swings round after he turns. */
  private look = 1;
  private figure!: Figure;
  private ball!: Phaser.GameObjects.Sprite;
  private ballShadow!: Phaser.GameObjects.Image;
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
    this.match = new Match({ people: [ADORNINHO, TRANCA, BIA, JAMANTA], seed: Date.now() >>> 0, alone: true });
    this.stroll = new Stroll(this.match);
    this.rest = 0;
    this.look = this.match.hero.face;
    this.cam = this.aim();
    this.figure = new Figure(this, this.cache.json.get('people') as Sheets, 'adorninho');
    this.ball = this.add.sprite(0, 0, 'ball', 0).setOrigin(0.5, 11 / 12);
    this.ballShadow = this.add.image(0, 0, 'shadow-11').setAlpha(0.45).setDepth(DEPTH.shadows);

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
    this.run(dt);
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

  /** Where the view wants to be: on him, looking a little ahead. */
  private aim(): number {
    const { hero } = this.match;
    return clamp(hero.x + STROLL.ahead * this.look - VIEW / 2, -70, PITCH.length + 70 - VIEW);
  }

  /** Behind the menu he plays by the same rules as in a match, so the ball and the turns are the real ones. */
  private run(dt: number): void {
    const m = this.match;
    for (this.rest += dt; this.rest >= STEP; this.rest -= STEP) m.step(STEP, this.stroll.order());
    m.take();
    this.look += (m.hero.face - this.look) * (1 - Math.exp(-STROLL.swing * dt));
    this.cam += (this.aim() - this.cam) * (1 - Math.exp(-STROLL.ease * dt));
    this.arena.update(this.cam, this.t, false);
    this.figure.man(m.hero, this.cam);
    const b = m.ball;
    const x = b.x - this.cam + lean(b.y);
    this.ball.setPosition(x, b.y - b.z).setDepth(DEPTH.play + b.y + 0.6).setFrame(((Math.round((b.spin * 4) / Math.PI) % 8) + 8) % 8);
    this.ballShadow.setPosition(x, b.y + 1);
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
