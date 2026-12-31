import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { STORY } from '../audio/songs';
import { VIEW } from '../config';
import { CLUBS, kitOf } from '../game/clubs';
import type { PersonId } from '../game/squads';
import { freshMenu, readPick } from '../input/menu';
import { storage } from '../storage';
import { STR } from '../strings';
import { fitCamera } from '../view';
import { Arena } from '../views/arena';
import { INK, Layer } from '../views/ui';
import { crest, dressEverybody, dressStand, extra, loadPeople, sheetsOf } from '../views/wardrobe';
import { Words } from '../views/words';

/** Seconds a picture stays once its words are written, if nobody presses anything. */
const STAYS = 3.4;
/** The pictures lie between these rows, and the words under them. */
const [TOP, LOW] = [6, 182];

type Tick = (t: number, dt: number) => void;

/** How the cup came to him: seven moving pictures with a line under each. Any button goes on, and yellow skips it all. */
export class StoryScene extends Phaser.Scene {
  private after = 'Title';
  private page = 0;
  private t = 0;
  private waited = 0;
  private words!: Words;
  private things: Phaser.GameObjects.GameObject[] = [];
  private tick: Tick = () => undefined;
  private arena?: Arena;

  constructor() {
    super('Story');
  }

  preload(): void {
    loadPeople(this, ['everybody']);
  }

  create(data: { next?: string }): void {
    this.after = data.next ?? 'Title';
    fitCamera(this).setBackgroundColor('#120e16');
    this.arena = undefined;
    dressStand(this, 0, 'foxes', 'whales');
    // Whoever is already there to sign up wears the shirt of his club.
    dressEverybody(this, kitOf('foxes'), 'everybody');
    dressEverybody(this, kitOf('whales'), 'everybody2');
    this.things = [];
    const ui = new Layer(this);
    ui.add(this.add.rectangle(0, 0, VIEW, TOP, INK.dark).setOrigin(0, 0));
    ui.add(this.add.rectangle(0, LOW, VIEW, VIEW - LOW, INK.dark).setOrigin(0, 0), ui.depth - 0.4);
    this.words = new Words(ui, VIEW / 2, LOW + 4);
    ui.legend([
      { intents: ['shoot'], text: STR.story.next },
      { intents: ['pass'], text: STR.story.skip },
    ]);
    freshMenu();
    this.open(0);
  }

  override update(_time: number, deltaMs: number): void {
    music.play(STORY);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.t += dt;
    this.tick(this.t, dt);
    this.words.update(dt);
    if (this.words.done) this.waited += dt;
    const { go, back } = readPick();
    if (back) this.leave();
    else if (go && !this.words.done) this.words.finish();
    else if (go || this.waited > STAYS) {
      if (go) sfx('blip');
      if (this.page + 1 < STR.story.captions.length) this.open(this.page + 1);
      else this.leave();
    }
  }

  private leave(): void {
    sfx('confirm');
    storage.saveSeenStory();
    this.scene.start(this.after);
  }

  // ------------------------------------------------------------------ the pictures

  private put<T extends Phaser.GameObjects.GameObject & { setDepth(d: number): unknown }>(o: T, depth: number): T {
    o.setDepth(depth);
    this.things.push(o);
    return o;
  }

  /** Somebody, by where his feet are. */
  private body(key: string, x: number, y: number, flip = false): Phaser.GameObjects.Sprite {
    const s = sheetsOf(this);
    this.put(this.add.image(x, y, 'shadow-26').setAlpha(0.35), 9);
    return this.put(this.add.sprite(x, y, key, 0).setOrigin(0.5, s.feet / s.h).setFlipX(flip), 10 + y);
  }

  private own(him: Phaser.GameObjects.Sprite, move: string, t: number, round = true): void {
    const c = sheetsOf(this).own[move]!;
    const i = Math.floor((t * 1000) / c.ms);
    him.setFrame(c.at + (round ? i % c.n : Math.min(i, c.n - 1)));
  }

  private words2(x: number, y: number, s: string, tint: number, font: 'arcade' | 'tiny', depth: number, wide = 999): Phaser.GameObjects.BitmapText {
    const t = this.put(this.add.bitmapText(x, y, font, s).setOrigin(0, 0).setTint(tint), depth);
    if (t.width > wide) t.setFont('tiny');
    t.x = Math.round(x - t.width / 2);
    return t;
  }

  /** What somebody says or thinks, in a white balloon over his head. The tail points down at `x`. */
  private balloon(x: number, y: number, s: string, tint: number = INK.dark): Phaser.GameObjects.Container {
    const words = this.add.bitmapText(0, 0, 'arcade', s).setOrigin(0, 0).setTint(tint);
    const w = words.width + 9;
    words.setPosition(Math.round(-words.width / 2) + 1, -17);
    const back = this.add.graphics();
    back.fillStyle(INK.dark, 1).fillRoundedRect(-w / 2 - 1, -22, w + 2, 18, 4).fillTriangle(-5, -5, 5, -5, 0, 2);
    back.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -21, w, 16, 3).fillTriangle(-3, -5, 3, -5, 0, 0);
    return this.put(this.add.container(x, y, [back, words]), 400);
  }

  private sea(n: 1 | 2): void {
    this.put(this.add.image(0, TOP, n === 1 ? 'story-beach' : 'story-beach-2').setOrigin(0, 0), 1);
  }

  private open(page: number): void {
    for (const o of this.things) o.destroy();
    this.things = [];
    this.page = page;
    this.t = this.waited = 0;
    this.tick = () => undefined;
    this.words.say(STR.story.captions[page]!);
    [() => this.juggling(), () => this.kiosk(), () => this.poster(), () => this.asking(), () => this.answer(), () => this.list(), () => this.ready()][page]!();
    this.tick(0, 0);
  }

  /** The ball goes up and comes down on the head, the chest or the foot. */
  private keepUp(him: Phaser.GameObjects.Sprite, ball: Phaser.GameObjects.Sprite, x: number, y: number): Tick {
    const beats = [
      { move: 'flick', z: 12, up: 46 },
      { move: 'head', z: 50, up: 34 },
      { move: 'chest', z: 32, up: 16 },
      { move: 'flick', z: 12, up: 70 },
      { move: 'head', z: 50, up: 26 },
    ];
    const each = 0.82;
    let was = -1;
    return (t) => {
      const n = Math.floor(t / each);
      const k = (t / each) % 1;
      const [now, next] = [beats[n % beats.length]!, beats[(n + 1) % beats.length]!];
      if (n !== was) sfx('touch');
      was = n;
      // He is on his way into the next touch as this one ends.
      if (k > 0.86) this.own(him, next.move, (k - 0.86) * each, false);
      else if (k < 0.22) this.own(him, now.move, (k + 0.14) * each, false);
      else this.own(him, 'idle', t);
      ball.setPosition(x + 13 + Math.sin(k * Math.PI) * 2, y - (now.z + (next.z - now.z) * k + 4 * now.up * k * (1 - k))).setFrame(Math.floor(t * 8) % 8);
    };
  }

  private juggling(): void {
    this.sea(1);
    const [x, y] = [92, 168];
    const him = this.body('own', x, y);
    const ball = this.put(this.add.sprite(x, y, 'ball').setOrigin(0.5, 0.5), 400);
    this.tick = this.keepUp(him, ball, x, y);
  }

  private kiosk(): void {
    this.sea(2);
    this.put(this.add.image(112, 44, 'story-kiosk').setOrigin(0, 0), 2);
    const him = this.body('own', 0, 172);
    const shade = this.things.at(-2) as Phaser.GameObjects.Image;
    const ball = this.put(this.add.sprite(0, 172, 'ball').setOrigin(0.5, 11 / 12), 183);
    const mark = this.balloon(0, 0, '!', 0xc82a40);
    this.tick = (t) => {
      const k = Math.min(1, t / 2.2);
      const x = -20 + k * 142;
      shade.x = him.x = x;
      const moving = k < 1;
      this.own(him, moving ? 'carry' : t < 3.1 ? 'hold' : 'idle@db', t);
      ball.setPosition(x + (moving ? 13 + 4 * Math.sin((t * 1000 * Math.PI) / 288) ** 2 : 12), 173).setFrame(moving ? Math.floor(t * 9) % 8 : 0);
      mark.setVisible(t > 2.35 && t < 4.2).setPosition(x, 118 - Math.max(0, 1 - (t - 2.35) * 6) * 8);
    };
    this.time.delayedCall(2350, () => this.page === 1 && sfx('wow'));
  }

  private poster(): void {
    this.sea(2);
    this.put(this.add.rectangle(0, TOP, VIEW, LOW - TOP, 0x1b7c78).setOrigin(0, 0), 2);
    const boards = this.put(this.add.graphics(), 2.1);
    for (let x = 0; x < VIEW; x += 30) boards.fillStyle(0x125a58, 1).fillRect(x, TOP, 2, LOW - TOP).fillStyle(0x2a9690, 1).fillRect(x + 2, TOP, 1, LOW - TOP);
    const [x, y] = [VIEW / 2, 19];
    const paper = this.put(this.add.image(x, y, 'story-poster').setOrigin(0.5, 0), 3);
    const [name, cup, clubs, here] = STR.story.poster;
    const top = this.words2(x, y + 10, name!, INK.white, 'arcade', 4, 92);
    const mid = this.words2(x, y + 121, cup!, INK.yellow, 'arcade', 4, 92);
    const low = this.words2(x, y + 130, clubs!, INK.white, 'tiny', 4);
    const last = this.words2(x, y + 138, here!, INK.white, 'tiny', 4);
    // The view comes closer to it.
    const all = [paper, top, mid, low, last];
    const from = all.map((o) => ({ x: o.x, y: o.y }));
    this.tick = (t) => {
      const k = Math.min(1, t / 0.5);
      const s = 0.4 + 0.6 * (1 - (1 - k) ** 3);
      all.forEach((o, i) => o.setScale(s).setPosition(x + (from[i]!.x - x) * s, 94 + (from[i]!.y - 94) * s));
      mid.setTint(Math.floor(t * 4) % 2 ? INK.white : INK.yellow);
    };
  }

  private desk(): { apito: Phaser.GameObjects.Sprite } {
    this.sea(1);
    this.put(this.add.image(84, 42, 'story-table').setOrigin(0, 0), 168);
    this.words2(159, 54, STR.story.banner, INK.white, 'arcade', 169, 134);
    const apito = this.body('apito', 176, 146, true);
    return { apito };
  }

  private referee(apito: Phaser.GameObjects.Sprite, t: number): void {
    apito.setFrame(sheetsOf(this).referee.idle!.at + (Math.floor(t * 4.5) % 4));
  }

  private asking(): void {
    const { apito } = this.desk();
    const him = this.body('own', 52, 172);
    const ball = this.put(this.add.sprite(65, 172, 'ball', 0).setOrigin(0.5, 11 / 12), 183);
    const dots = this.balloon(174, 94, '...?');
    this.tick = (t) => {
      this.referee(apito, t);
      this.own(him, 'hold', t);
      ball.setFrame(0);
      dots.setVisible(t > 0.5).setY(94 + Math.round(Math.sin(t * 4)));
    };
  }

  /** He flicks it up and hits it over his own head, and everybody sees it. */
  private answer(): void {
    this.sea(2);
    const fans: Array<[string, PersonId, number, number]> = [['everybody', 'seuze', 24, 140], ['everybody2', 'menina', 56, 132], ['everybody', 'tranca', 190, 134], ['everybody2', 'vovo', 220, 142]];
    const crowd = fans.map(([key, id, x, y]) => ({ id, at: this.body(key, x, y, x > 120) }));
    const x = 126;
    const y = 174;
    const him = this.body('own', x, y);
    const ball = this.put(this.add.sprite(x, y, 'ball').setOrigin(0.5, 0.5), 400);
    const wows = STR.story.wow.map((w, i) => this.balloon([38, 204, 148][i]!, [84, 84, 62][i]!, w).setVisible(false));
    const LOOP = 3.4;
    let [up, hit] = [false, false];
    this.tick = (time) => {
      const t = time % LOOP;
      if (t < 0.3) up = hit = false;
      const kick = 1.02;
      if (t < 0.5) {
        this.own(him, 'hold', t);
        ball.setPosition(x + 12, y - 5);
      } else if (t < kick) {
        if (!up) sfx('lift');
        up = true;
        if (t < 0.8) this.own(him, 'flick', t - 0.5, false);
        else this.own(him, 'bike', t - 0.8, false);
        const k = (t - 0.5) / (kick - 0.5);
        ball.setPosition(x + 12 - k * 6, y - 5 - k * 44 - 4 * 16 * k * (1 - k));
      } else {
        if (!hit) {
          sfx('shoot');
          sfx('wow');
        }
        hit = true;
        const k = t - kick;
        if (t < 1.75) this.own(him, 'bike', t - 0.8, false);
        else this.own(him, 'celebrate', t);
        ball.setPosition(x + 6 - k * 330, y - 50 - k * 130);
      }
      ball.setFrame(Math.floor(t * 14) % 8);
      const amazed = time > 1.1;
      crowd.forEach((f, i) => f.at.setFrame(extra(this, f.id, amazed ? 'celebrate' : 'idle', time + i * 0.13)));
      wows.forEach((w, i) => w.setVisible(amazed && time > 1.1 + i * 0.45));
    };
  }

  private list(): void {
    this.sea(1);
    this.put(this.add.rectangle(0, TOP, VIEW, LOW - TOP, 0x0a0618, 0.45).setOrigin(0, 0), 2);
    const [x, y] = [64, 26];
    this.put(this.add.image(x, y, 'story-paper').setOrigin(0, 0), 3);
    this.words2(x + 85, y + 15, STR.story.list, 0xc82a40, 'arcade', 4);
    const names = ['ZEH', 'LIA', 'TOM', 'BIA'];
    names.forEach((n, i) => this.words2(x + 40, y + 28 + i * 16, n, 0x6a6480, 'arcade', 4));
    const clubs = [3, 9, 6, 12];
    clubs.forEach((c, i) => this.put(crest(this, CLUBS[c]!, 15, x + 124, y + 23 + i * 16), 4));
    const mine = 'ADORNINHO';
    const his = this.words2(x + 50, y + 92, mine, 0x2a3a9a, 'arcade', 4);
    his.x = x + 16;
    const him = this.body('own', 34, 178);
    let n = 0;
    this.tick = (t) => {
      this.own(him, t < 2.4 ? 'write' : 'celebrate', t);
      const now = Math.min(mine.length, Math.max(0, Math.floor((t - 0.6) * 6)));
      if (now > n) sfx('blip');
      n = now;
      his.setText(mine.slice(0, n));
    };
  }

  private ready(): void {
    // The pitch itself, with the stand still empty.
    if (!this.arena) {
      const before = new Set(this.children.list);
      this.arena = new Arena(this, 'painted');
      for (const o of this.children.list) if (!before.has(o)) this.things.push(o);
    }
    const { arena } = this;
    const him = this.body('own', 120, 186);
    const ball = this.put(this.add.sprite(134, 187, 'ball', 0).setOrigin(0.5, 11 / 12), 200);
    const shields = CLUBS.map((c) => this.put(crest(this, c, 30, 0, 0).setOrigin(0.5, 0.5), 1200));
    this.tick = (t) => {
      arena.update(120 + Math.sin(t * 0.3) * 20, t, false);
      this.own(him, t % 3 < 2 ? 'show' : 'idle@df', t);
      ball.setFrame(0);
      shields.forEach((s, i) => {
        const k = Math.min(1, Math.max(0, (t - 0.25 - i * 0.07) * 4));
        s.setPosition(22 + (i % 8) * 28, (i < 8 ? 84 : 116) + (1 - k) * -26).setAlpha(k);
      });
    };
  }
}
