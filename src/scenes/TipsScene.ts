import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { VIEW } from '../config';
import { kitsFor } from '../game/clubs';
import { clamp } from '../game/rng';
import { fill } from '../game/share';
import { Demo, TIPS } from '../game/tips';
import { freshMenu, readPick } from '../input/menu';
import { STR } from '../strings';
import { PITCH } from '../tuning';
import { fitCamera } from '../view';
import { Arena } from '../views/arena';
import { PAGES, howTo } from '../views/howTo';
import { Show } from '../views/show';
import { CHIP, INK, Layer } from '../views/ui';
import { dress, dressStand, loadPeople } from '../views/wardrobe';

const STEP = 1 / 120;
const ALL = TIPS.length + PAGES;

/** The tips: twelve of them played out on the sand, with the console showing what is pressed, and then two pages to read. */
export class TipsScene extends Phaser.Scene {
  private arena!: Arena;
  private show!: Show;
  private demo!: Demo;
  private ui!: Layer;
  private title!: Phaser.GameObjects.BitmapText;
  private lines: Phaser.GameObjects.BitmapText[] = [];
  private count!: Phaser.GameObjects.BitmapText;
  private pad!: Phaser.GameObjects.Graphics;
  private reading?: Layer;
  private page = 0;
  private rest = 0;
  private cam = 0;
  private t = 0;

  constructor() {
    super('Tips');
  }

  preload(): void {
    loadPeople(this, ['adorninho', 'tranca', 'menina', 'jamanta']);
  }

  create(): void {
    fitCamera(this).setBackgroundColor('#120e16');
    this.page = this.rest = this.t = 0;
    this.reading = undefined;
    dressStand(this, 0, 'vultures', 'whales');
    const [ours, theirs] = kitsFor('vultures', 'whales');
    (['adorninho', 'tranca', 'menina', 'jamanta'] as const).forEach((id, i) => dress(this, id, i < 2 ? ours : theirs, `p${i}`));
    this.arena = new Arena(this, 'cordel');
    this.show = new Show(this, ['p0', 'p1', 'p2', 'p3']);
    this.ui = new Layer(this);
    this.ui.panel(4, 4, 232, 46, 0.94);
    this.title = this.ui.text(12, 11, '', INK.yellow, 'arcade', 0);
    this.count = this.ui.text(228, 12, '', INK.dim, 'tiny', 1);
    this.lines = [0, 1].map((i) => this.ui.text(12, 25 + i * 10, '', INK.white, 'tiny', 0));
    this.pad = this.ui.add(this.add.graphics());
    // Above the reading pages, so that the way out is always there.
    const keys = new Layer(this, 2200);
    keys.legend([
      { intents: ['stick'], text: STR.pick.choose },
      { intents: ['shoot'], text: STR.how.go },
      { intents: ['pass'], text: STR.pick.back },
    ]);
    this.open();
    freshMenu();
  }

  private open(): void {
    this.reading?.destroy();
    this.reading = undefined;
    const live = this.page < TIPS.length;
    this.ui.setVisible(live);
    if (!live) {
      this.reading = howTo(this, this.page - TIPS.length);
      return;
    }
    const tip = TIPS[this.page]!;
    this.demo = new Demo(tip);
    const [title, ...lines] = STR.tips.list[tip] as [string, string, string];
    this.title.setText(title);
    this.count.setText(fill(STR.tips.of, { n: this.page + 1, all: ALL }));
    this.count.x = 228 - this.count.width;
    this.lines.forEach((l, i) => l.setText(lines[i]!));
    this.cam = this.aim();
    this.rest = 0;
  }

  private aim(): number {
    const { hero, ball, spot } = this.demo.match;
    const x = spot ? PITCH.length - 90 : (hero.x + ball.x) / 2 + 26;
    return clamp(x - VIEW / 2, -70, PITCH.length + 70 - VIEW);
  }

  override update(_time: number, deltaMs: number): void {
    music.play(SAMBA);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.t += dt;
    if (!this.reading) this.play(dt);
    const { dx, dy, go, back } = readPick();
    const step = dx || dy || (go ? 1 : 0);
    if (back) {
      sfx('confirm');
      this.scene.start('Title');
    } else if (step) {
      // Past the last one green is the way out.
      if (go && this.page === ALL - 1) {
        sfx('confirm');
        this.scene.start('Title');
        return;
      }
      sfx('blip');
      this.page = (this.page + step + ALL) % ALL;
      this.open();
    }
  }

  private play(dt: number): void {
    const { demo } = this;
    for (this.rest += dt; this.rest >= STEP; this.rest -= STEP) {
      if (demo.step(STEP)) this.cam = this.aim();
      const events = demo.match.take();
      this.show.hear(demo.match, events);
      for (const e of events) if (e.what === 'net') this.arena.hitNet(demo.match.ball.net ?? 'right', e.y, demo.match.t);
    }
    this.cam += (this.aim() - this.cam) * (1 - Math.exp(-3 * dt));
    this.arena.update(this.cam, demo.match.t, demo.match.phase === 'goal');
    this.show.draw(demo.match, this.cam, dt);
    this.console();
  }

  /** The joystick and the two buttons, as somebody has them under his thumbs. */
  private console(): void {
    const { stick } = this.demo;
    const g = this.pad.clear();
    const y = 203;
    g.fillStyle(INK.dark, 0.9).fillRoundedRect(74, y - 16, 92, 32, 6).lineStyle(1, 0x8a7ad8, 1).strokeRoundedRect(74.5, y - 15.5, 91, 31, 6);
    const on = stick.x !== 0 || stick.y !== 0;
    g.fillStyle(0x16285a, 1).fillCircle(94, y, 12);
    if (stick.sprint) g.lineStyle(2, INK.yellow, 1).strokeCircle(94, y, 12);
    const long = Math.max(1, Math.hypot(stick.x, stick.y));
    g.fillStyle(on ? 0x6fa4ff : CHIP.stick, 1).fillCircle(94 + (stick.x / long) * 6, y + (stick.y / long) * 6, 7);
    for (const [x, key, light] of [[126, 'a', 0xffe27a], [150, 's', 0x7df0a0]] as const) {
      const down = stick[key];
      g.fillStyle(down ? light : key === 'a' ? CHIP.pass : CHIP.shoot, 1).fillRoundedRect(x - 9, y - 9, 18, 18, 4);
      if (down) g.lineStyle(2, INK.white, 1).strokeRoundedRect(x - 11, y - 11, 22, 22, 5);
      else g.fillStyle(0xffffff, 0.25).fillRect(x - 6, y - 7, 12, 2);
    }
    // Over his head in the demo, so that nobody looks for him among the others.
    const h = this.demo.match.hero;
    const x = Math.round(h.x - this.cam + (PITCH.mid - h.y) * PITCH.shear);
    const top = Math.round(h.y - h.z - 60 + Math.sin(this.t * 6));
    g.fillStyle(INK.dark, 1).fillTriangle(x - 6, top - 1, x + 6, top - 1, x, top + 7).fillStyle(INK.yellow, 1).fillTriangle(x - 4, top, x + 4, top, x, top + 5);
  }
}
