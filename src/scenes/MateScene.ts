import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { type ClubId, kitOf } from '../game/clubs';
import { newCup } from '../game/cup';
import { PEOPLE, type PersonId, personOf } from '../game/squads';
import { freshMenu, readPick } from '../input/menu';
import { storage } from '../storage';
import { STR } from '../strings';
import { fitCamera } from '../view';
import { Backing } from '../views/backing';
import { INK } from '../views/ui';
import { dressEverybody, extra, loadPeople, sheetsOf } from '../views/wardrobe';

const COLS = 8;
const ROWS = 4;
/** After the thirty-one comes a question mark: anybody. */
const RANDOM = PEOPLE.length;
const STATS = ['pace', 'shot', 'touch', 'steal', 'guard'] as const;
const LEVEL = [0xff5a50, 0xff963c, 0xffd23a, 0x96dc50, 0x3cd282];
const cell = (i: number): [number, number] => [8 + (i % COLS) * 28, 20 + Math.floor(i / COLS) * 27];

/** Thirty-one people and a question mark: who plays with Adorninho. */
export class MateScene extends Phaser.Scene {
  private back!: Backing;
  private club: ClubId = 'vultures';
  private at = 0;
  private frame!: Phaser.GameObjects.Rectangle;
  private him!: Phaser.GameObjects.Sprite;
  private who!: Phaser.GameObjects.BitmapText;
  private line!: Phaser.GameObjects.BitmapText;
  private names: Phaser.GameObjects.BitmapText[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor() {
    super('Mate');
  }

  preload(): void {
    loadPeople(this, ['everybody']);
  }

  create(data: { club?: ClubId }): void {
    this.club = data.club ?? 'vultures';
    fitCamera(this).setBackgroundColor('#120e16');
    this.back = new Backing(this, STR.pick.mate);
    const { ui } = this.back;
    this.t = 0;
    const last = PEOPLE.indexOf(storage.lastPick().mate as PersonId);
    this.at = last < 0 ? PEOPLE.indexOf('tranca') : last;
    dressEverybody(this, kitOf(this.club), 'everybody');
    const s = sheetsOf(this);
    for (let i = 0; i <= RANDOM; i++) ui.add(this.add.rectangle(...cell(i), 26, 25, i === RANDOM ? 0x1c143c : 0xd6b274).setOrigin(0, 0).setStrokeStyle(1, 0x4a3a8c), ui.depth - 0.1);
    PEOPLE.forEach((p, i) => {
      const [x, y] = cell(i);
      // Only the head of him shows in his window.
      const [left, top] = this.head(p);
      ui.add(this.add.sprite(x + 1 - left, y + 1 - top, 'everybody', extra(this, p, 'idle', 0)).setOrigin(0, 0).setCrop(left, top, 24, 23));
    });
    ui.text(cell(RANDOM)[0] + 14, cell(RANDOM)[1] + 9, '?', 0x8a7ad8);
    this.frame = ui.add(this.add.rectangle(0, 0, 28, 27).setOrigin(0, 0).setStrokeStyle(2, INK.yellow), ui.depth + 1);
    ui.panel(6, 130, 228, 90);
    ui.add(this.add.rectangle(10, 134, 64, 82, 0xe6c484).setOrigin(0, 0));
    this.him = ui.add(this.add.sprite(42, 208, 'everybody', 0).setOrigin(0.5, s.feet / s.h));
    this.who = ui.text(82, 136, '', INK.white, 'arcade', 0);
    this.line = ui.text(82, 147, '', INK.pink, 'tiny', 0);
    this.names = STATS.map((k, i) => ui.text(82, 159 + i * 11, STR.stats[k], INK.dim, 'tiny', 0));
    this.bars = ui.add(this.add.graphics());
    ui.legend([
      { intents: ['stick'], text: STR.pick.choose },
      { intents: ['shoot'], text: STR.pick.ok },
      { intents: ['pass'], text: STR.pick.back },
    ]);
    freshMenu();
    this.paint();
  }

  /** Where somebody's head begins in his picture: some are taller than others, and some have hats. */
  private head(p: PersonId): [number, number] {
    const f = extra(this, p, 'idle', 0);
    const s = sheetsOf(this);
    let top = 0;
    while (top < 40 && !Array.from({ length: 9 }).some((_, i) => this.textures.getPixelAlpha(24 + i * 4, top, 'everybody', f)! > 0)) top++;
    return [31, Math.min(top - 1 < 0 ? 0 : top - 1, s.h - 23)];
  }

  override update(_time: number, deltaMs: number): void {
    music.play(SAMBA);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.back.update(dt);
    this.t += dt;
    const { dx, dy, go, back } = readPick();
    if (dx || dy) {
      const [c, r] = [this.at % COLS, Math.floor(this.at / COLS)];
      this.at = ((r + dy + ROWS) % ROWS) * COLS + ((c + dx + COLS) % COLS);
      this.t = 0;
      sfx('blip');
      this.paint();
    }
    // For whoever the beach will pick, everybody takes a turn.
    const p = this.at === RANDOM ? PEOPLE[Math.floor(this.t * 9) % PEOPLE.length]! : PEOPLE[this.at]!;
    this.him.setFrame(extra(this, p, this.at !== RANDOM && this.t < 0.6 ? 'celebrate' : 'idle', this.t));
    if (this.at === RANDOM) this.him.setTint(0x2a2058).setTintMode(Phaser.TintModes.FILL);
    else this.him.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.frame.setStrokeStyle(2, Math.floor(this.t * 4) % 2 ? INK.white : INK.yellow);
    if (back) {
      sfx('blip');
      this.scene.start('Club');
    } else if (go) {
      sfx('confirm');
      const mate = this.at === RANDOM ? PEOPLE[Math.floor(Math.random() * PEOPLE.length)]! : PEOPLE[this.at]!;
      storage.savePick(this.club, mate);
      storage.saveCup(newCup(this.club, mate, Math.floor(Math.random() * 2 ** 31)));
      this.scene.start('Bracket');
    }
  }

  private paint(): void {
    const [x, y] = cell(this.at);
    this.frame.setPosition(x - 1, y - 1);
    const random = this.at === RANDOM;
    const p = random ? undefined : personOf(PEOPLE[this.at]!);
    this.who.setText(p ? p.name : STR.pick.random);
    this.line.setText(random ? STR.pick.randomLine : STR.people[PEOPLE[this.at] as keyof typeof STR.people]);
    this.names.forEach((n) => n.setVisible(!random));
    const g = this.bars.clear();
    if (!p) return;
    const from = 82 + Math.max(...this.names.map((n) => n.width)) + 6;
    const w = Math.floor((228 - from) / 5) - 2;
    STATS.forEach((k, i) => {
      const v = p.stats[k];
      for (let j = 0; j < 5; j++) g.fillStyle(j < v ? LEVEL[v - 1]! : 0x3e306c, 1).fillRect(from + j * (w + 1), 160 + i * 11, w, 5);
    });
  }
}
