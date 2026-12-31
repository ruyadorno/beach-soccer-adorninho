import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { VIEW } from '../config';
import { CLUBS, type ClubId, codeOf, kitOf } from '../game/clubs';
import { MOVES, frameAt } from '../game/moves';
import { freshMenu, readPick } from '../input/menu';
import { storage } from '../storage';
import { STR } from '../strings';
import { fitCamera } from '../view';
import { Backing } from '../views/backing';
import { INK } from '../views/ui';
import { crest, dress, loadPeople, sheetsOf } from '../views/wardrobe';

const COLS = 4;
const cell = (i: number): [number, number] => [8 + (i % COLS) * 36, 22 + Math.floor(i / COLS) * 43];

/** Sixteen shirts to choose from. Adorninho tries on the one the cursor is on. */
export class ClubScene extends Phaser.Scene {
  private back!: Backing;
  private at = 0;
  private boxes: Phaser.GameObjects.Rectangle[] = [];
  private codes: Phaser.GameObjects.BitmapText[] = [];
  private him!: Phaser.GameObjects.Sprite;
  private ball!: Phaser.GameObjects.Sprite;
  private big!: Phaser.GameObjects.Image;
  private name!: Phaser.GameObjects.BitmapText;
  private t = 0;

  constructor() {
    super('Club');
  }

  preload(): void {
    loadPeople(this, ['adorninho']);
  }

  create(): void {
    fitCamera(this).setBackgroundColor('#120e16');
    this.back = new Backing(this, STR.pick.club);
    const { ui } = this.back;
    this.t = 0;
    const last = CLUBS.indexOf(storage.lastPick().club as ClubId);
    this.at = last < 0 ? CLUBS.indexOf('vultures') : last;
    this.boxes = CLUBS.map((_, i) => ui.add(this.add.rectangle(...cell(i), 34, 40, 0x1c143c).setOrigin(0, 0).setStrokeStyle(1, 0x4a3a8c), ui.depth - 0.1));
    CLUBS.forEach((c, i) => ui.add(crest(this, c, 30, cell(i)[0] + 2, cell(i)[1] + 1)));
    this.codes = CLUBS.map((c, i) => ui.text(cell(i)[0] + 17, cell(i)[1] + 32, codeOf(c), INK.dim, 'tiny'));
    ui.panel(156, 22, 78, 168);
    ui.add(this.add.rectangle(160, 26, 70, 71, 0xe6c484).setOrigin(0, 0));
    this.dressed();
    const s = sheetsOf(this);
    this.him = ui.add(this.add.sprite(192, 94, 'p0', 0).setOrigin(0.5, s.feet / s.h));
    this.ball = ui.add(this.add.sprite(210, 95, 'ball', 0).setOrigin(0.5, 11 / 12));
    this.big = ui.add(crest(this, 'vultures', 44, 173, 130));
    this.name = ui.text(195, 103, '').setCenterAlign();
    ui.text(VIEW / 2, 203, STR.pick.same, INK.pink, 'tiny');
    ui.legend([
      { intents: ['stick'], text: STR.pick.choose },
      { intents: ['shoot'], text: STR.pick.ok },
      { intents: ['pass'], text: STR.pick.back },
    ]);
    freshMenu();
    this.paint();
  }

  private dressed(): void {
    dress(this, 'adorninho', kitOf(CLUBS[this.at]!), 'p0');
  }

  override update(_time: number, deltaMs: number): void {
    music.play(SAMBA);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.back.update(dt);
    this.t += dt;
    const { dx, dy, go, back } = readPick();
    if (dx || dy) {
      const [c, r] = [this.at % COLS, Math.floor(this.at / COLS)];
      this.at = ((r + dy + 4) % 4) * COLS + ((c + dx + COLS) % COLS);
      sfx('blip');
      this.dressed();
      this.him.setTexture('p0');
      this.paint();
    }
    const cut = sheetsOf(this).player.carry!;
    const f = frameAt(MOVES.carry, this.t, true);
    this.him.setFrame(cut.at + f);
    // The toe meets it twice in a stride, and in between it rolls on a little.
    const phase = (((this.t * 1000) / MOVES.carry.ms + 1) % 4) / 4;
    this.ball.setPosition(208 + Math.round(4 * Math.sin(phase * Math.PI)), 95).setFrame(Math.floor(this.t * 9) % 8);
    if (back) {
      sfx('blip');
      this.scene.start('Title');
    } else if (go) {
      sfx('confirm');
      this.scene.start('Mate', { club: CLUBS[this.at] });
    }
  }

  private paint(): void {
    this.boxes.forEach((b, i) => b.setFillStyle(i === this.at ? 0x2c205c : 0x1c143c).setStrokeStyle(1, i === this.at ? INK.yellow : 0x4a3a8c));
    this.codes.forEach((c, i) => c.setTint(i === this.at ? INK.yellow : INK.dim));
    const club = CLUBS[this.at]!;
    this.big.setFrame(this.at);
    // A name of two words goes in two lines, and a long one in small letters.
    const words = STR.clubs[club];
    const cut = words.indexOf(' ');
    const two = cut < 0 ? words : `${words.slice(0, cut)}\n${words.slice(cut + 1)}`;
    this.name.setFont('arcade').setText(two);
    if (this.name.width > 74) this.name.setFont('tiny');
    this.name.x = Math.round(195 - this.name.width / 2);
  }
}
