import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { CHAMPION } from '../audio/songs';
import { VIEW } from '../config';
import { type ClubId, kitOf } from '../game/clubs';
import type { Cup } from '../game/cup';
import { MOVES, frameAt } from '../game/moves';
import { PEOPLE, type PersonId, boardFor } from '../game/squads';
import { freshMenu, readPick } from '../input/menu';
import { STR } from '../strings';
import { PITCH } from '../tuning';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena, lean } from '../views/arena';
import { Figure } from '../views/people';
import { INK, Layer } from '../views/ui';
import { dress, dressEverybody, dressStand, extra, loadPeople, loadStand, sheetsOf } from '../views/wardrobe';
import { Words } from '../views/words';

/** When each line begins, and when Adorninho starts to be thrown in the air. */
const LINES = [2.2, 7, 12.5] as const;
const THROW = 8.6;
const MIDDLE = { x: PITCH.length / 2, y: 166 };
/** The cup is drawn over his hands, this far above his feet. */
const HANDS = 46;

interface Fan {
  f: Figure;
  id: PersonId;
  from: number;
  to: number;
  y: number;
  /** When they set off, and how out of step they are. */
  at: number;
  beat: number;
}

/** The final is won: he lifts the cup under the lights, and the whole beach comes running. */
export class ChampionScene extends Phaser.Scene {
  private cup!: Cup;
  private arena!: Arena;
  private hero!: Figure;
  private mate!: Figure;
  private trophy!: Phaser.GameObjects.Image;
  private fans: Fan[] = [];
  private sky!: Phaser.GameObjects.Graphics;
  private bits: Array<{ x: number; y: number; vx: number; vy: number; age: number; life: number; colour: number; paper: boolean }> = [];
  private rockets: Array<{ x: number; y: number; to: number; colour: number }> = [];
  private nextRocket = 1.2;
  private words!: Words;
  private title!: Phaser.GameObjects.BitmapText;
  private line = -1;
  private cam = 0;
  private t = 0;

  constructor() {
    super('Champion');
  }

  init(data: { cup: Cup }): void {
    this.cup = data.cup;
  }

  preload(): void {
    loadPeople(this, ['adorninho', this.cup.mate, 'everybody']);
    loadStand(this, 3);
  }

  create(): void {
    const { cup } = this;
    fitCamera(this).setBackgroundColor('#120e16');
    this.t = 0;
    this.line = -1;
    this.bits = [];
    this.rockets = [];
    this.nextRocket = 0.4;
    this.cam = MIDDLE.x - VIEW / 2;
    dressStand(this, 3, cup.club, cup.club as ClubId);
    this.arena = new Arena(this, boardFor(4), 'night');
    const kit = kitOf(cup.club);
    dress(this, 'adorninho', kit, 'p0');
    dress(this, cup.mate, kit, 'p1');
    dressEverybody(this, kit, 'everybody');
    const s = sheetsOf(this);
    this.hero = new Figure(this, s, 'p0');
    this.mate = new Figure(this, s, 'p1');
    this.trophy = this.add.image(0, 0, 'story-cup').setOrigin(0.5, 1);
    // In rows round the two of them, from both ends of the pitch, the nearest first.
    const others = PEOPLE.filter((p) => p !== cup.mate);
    this.fans = others.map((id, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2) % 3;
      const seat = Math.floor(i / 6);
      return { f: new Figure(this, s, 'everybody'), id, from: MIDDLE.x + side * (190 + (i % 5) * 26), to: MIDDLE.x + side * (40 + seat * 23 + row * 8), y: [146, 164, 184][row]! + (i % 3) * 2, at: 1.6 + seat * 0.7 + row * 0.25 + (i % 2) * 0.18, beat: (i * 0.137) % 0.57 };
    });
    // Two from the back row stand right behind him.
    this.sky = this.add.graphics().setDepth(1600);
    const ui = new Layer(this);
    this.title = ui.text(VIEW / 2, 14, STR.won.title, INK.yellow).setScale(2);
    this.title.x = Math.round((VIEW - this.title.width) / 2);
    this.words = new Words(ui, VIEW / 2, 185);
    ui.legend([{ intents: ['shoot'], text: STR.won.on }]);
    hud.set({ score: cup.points });
    sfx('won');
    sfx('roar');
    freshMenu();
  }

  override update(_time: number, deltaMs: number): void {
    music.play(CHAMPION);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.t += dt;
    const { t, cam } = this;
    this.arena.update(cam, t, true);
    const s = sheetsOf(this);
    const up = t > THROW ? Math.abs(Math.sin((t - THROW) * 2.6)) * 40 : 0;
    const cut = s.stage.cup!;
    const pose = t < 0.9 ? 0 : t < 1.4 ? 1 : 2 + (Math.floor(t * 5) % 2);
    this.hero.still(MIDDLE.x, MIDDLE.y, up, cam, cut.at + Math.min(cut.n - 1, pose));
    this.trophy.setPosition(MIDDLE.x - cam + lean(MIDDLE.y), MIDDLE.y - up - HANDS - (pose > 2 ? 1 : 0)).setDepth(this.hero.sprite.depth + 0.2).setVisible(t > 0.9);
    this.mate.still(MIDDLE.x + 26, MIDDLE.y + 1, 0, cam, s.player.celebrate!.at + frameAt(MOVES.celebrate, t, true), true);
    for (const p of this.fans) {
      const k = Phaser.Math.Clamp((t - p.at) / 2.4, 0, 1);
      const x = p.from + (p.to - p.from) * (1 - (1 - k) ** 2);
      // They come in hops, and then hop where they are.
      const hop = Math.abs(Math.sin((t + p.beat) * (k < 1 ? 9 : 5.5))) * (k < 1 ? 7 : 5);
      p.f.still(x, p.y, hop, cam, extra(this, p.id, 'celebrate', t + p.beat), p.to > MIDDLE.x);
    }
    this.party(dt);

    this.title.setTint(Math.floor(t * 6) % 2 ? INK.white : INK.yellow);
    const next = LINES[this.line + 1];
    if (next !== undefined && t >= next) this.speak();
    this.words.update(dt);
    const { go, back } = readPick();
    if (!go && !back) return;
    if (!this.words.done) this.words.finish();
    else if (this.line < LINES.length - 1) {
      this.t = Math.max(this.t, LINES[this.line + 1]!);
      this.speak();
    } else {
      sfx('confirm');
      this.scene.start('Initials', { cup: this.cup });
    }
  }

  private speak(): void {
    this.line++;
    this.words.say(STR.won.lines[this.line]!);
    if (this.line === 1) sfx('roar');
  }

  /** Fireworks over the stand, and paper coming down on everybody. */
  private party(dt: number): void {
    const COLOURS = [0xffd23a, 0xff5a8a, 0x5ad8ff, 0x8cf06a, 0xffffff, 0xff9a3c];
    const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
    this.nextRocket -= dt;
    if (this.nextRocket <= 0) {
      this.nextRocket = 0.7 + Math.random() * 0.9;
      this.rockets.push({ x: 20 + Math.random() * 200, y: 76, to: 12 + Math.random() * 36, colour: any(COLOURS) });
      sfx('firework');
    }
    if (Math.random() < dt * 34) this.bits.push({ x: Math.random() * VIEW, y: -3, vx: 0, vy: 26 + Math.random() * 20, age: 0, life: 7, colour: any(COLOURS), paper: true });
    const g = this.sky.clear();
    this.rockets = this.rockets.filter((r) => {
      r.y -= dt * 150;
      g.fillStyle(0xfff2c0, 1).fillRect(Math.round(r.x), Math.round(r.y), 1, 4);
      if (r.y > r.to) return true;
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2;
        const v = i % 2 ? 46 : 27;
        this.bits.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.8 + Math.random() * 0.5, colour: i % 5 ? r.colour : 0xffffff, paper: false });
      }
      return false;
    });
    for (const b of this.bits) {
      b.age += dt;
      if (b.paper) b.vx = Math.sin(b.age * 4 + b.life + b.x * 0.01) * 16;
      else {
        b.vx *= Math.exp(-1.8 * dt);
        b.vy = b.vy * Math.exp(-1.8 * dt) + 26 * dt;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const flat = b.paper && Math.floor(b.age * 7 + b.x) % 2 === 0;
      g.fillStyle(b.colour, b.paper ? 1 : Math.max(0, 1 - b.age / b.life)).fillRect(Math.round(b.x), Math.round(b.y), b.paper ? (flat ? 3 : 1) : 2, b.paper ? 2 : 2);
    }
    this.bits = this.bits.filter((b) => b.age < b.life && b.y < VIEW);
  }
}
