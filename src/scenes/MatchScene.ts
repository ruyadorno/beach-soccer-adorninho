import Phaser from 'phaser';
import { DEBUG } from '../app';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { BATUCADA } from '../audio/songs';
import { VIEW } from '../config';
import { speedOf } from '../game/ball';
import { Match, type MatchEvent } from '../game/match';
import { clamp } from '../game/rng';
import { seaEdge } from '../game/sea';
import { ADORNINHO, BIA, BOARDS, type Board, JAMANTA, PORKS, TRANCA, VULTURES, boardFor } from '../game/squads';
import { Controls } from '../input/controls';
import { intents } from '../input/intents';
import { keys } from '../input/keys';
import { freshMenu, readMenu } from '../input/menu';
import { thumb } from '../input/thumb';
import { storage } from '../storage';
import { STR } from '../strings';
import { MATCH, PITCH } from '../tuning';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena, DEPTH, lean } from '../views/arena';
import { Figure, type Sheets } from '../views/people';
import { Sandstorm } from '../views/sandstorm';
import { Banner } from '../views/banner';
import { Things } from '../views/things';
import { INK, Layer } from '../views/ui';

/** The match is worked out in steps of this many seconds, whatever the screen does. */
const STEP = 1 / 120;

/** The colours a special ball leaves behind it, from its head to its tail. */
const TAIL = {
  meteor: [0xfff2a0, 0xffb020, 0xff6a1c, 0xc02818],
  frost: [0xffffff, 0xb8f4ff, 0x6cc8ff, 0x3c7ce0],
} as const;

/** One match: the game's rules (`src/game/match.ts`) played by whoever holds the buttons, and the picture of it. */
export class MatchScene extends Phaser.Scene {
  match!: Match;
  controls!: Controls;
  board!: Board;
  private arena!: Arena;
  private figures: Figure[] = [];
  private apito!: Figure;
  private ref = { x: 0, face: 1 as 1 | -1, speed: 0, clock: 0, blow: 0 };
  private ball!: Phaser.GameObjects.Sprite;
  private ballShadow!: Phaser.GameObjects.Image;
  private trail: Array<{ x: number; y: number; z: number }> = [];
  private sand!: Sandstorm;
  private things!: Things;
  private banner!: Banner;
  private marker!: Phaser.GameObjects.Image;
  private lines!: Phaser.GameObjects.Graphics;
  /** What the ball drags behind it, under the ball itself. */
  private wake!: Phaser.GameObjects.Graphics;
  private ui!: Layer;
  private goals!: Phaser.GameObjects.BitmapText;
  private big!: Phaser.GameObjects.BitmapText;
  private small!: Phaser.GameObjects.BitmapText;
  private bigFor = 0;
  private result?: Layer;
  private choices: Phaser.GameObjects.BitmapText[] = [];
  private chosen = 0;
  private overAt = 0;
  private cam = 240;
  private rest = 0;

  constructor() {
    super('Match');
  }

  create(): void {
    const params = new URLSearchParams(location.search);
    const n = storage.nextMatch();
    const asked = params.get('board') as Board | null;
    this.board = asked && BOARDS.includes(asked) ? asked : boardFor(n);
    fitCamera(this).setBackgroundColor('#120e16');
    const seconds = DEBUG ? Number(params.get('seconds')) || undefined : undefined;
    this.match = new Match({ people: [ADORNINHO, TRANCA, BIA, JAMANTA], seed: (DEBUG && Number(params.get('seed'))) || (Date.now() ^ (n * 7919)) >>> 0, seconds, auto: DEBUG && params.has('auto') });
    this.controls = new Controls(thumb, intents, keys, () => navigator.getGamepads?.() ?? []);
    this.arena = new Arena(this, this.board);
    const sheets = this.cache.json.get('people') as Sheets;
    this.figures = this.match.men.map((m) => new Figure(this, sheets, m.who.id));
    this.apito = new Figure(this, sheets, 'apito');
    this.ref = { x: PITCH.length / 2 - 40, face: 1, speed: 0, clock: 0, blow: 0 };
    this.ballShadow = this.add.image(0, 0, 'shadow-11').setAlpha(0.45).setDepth(DEPTH.shadows);
    this.ball = this.add.sprite(0, 0, 'ball', 0).setOrigin(0.5, 11 / 12);
    this.sand = new Sandstorm(this);
    this.things = new Things(this);
    this.banner = new Banner(this);
    this.marker = this.add.image(0, 0, 'marker').setOrigin(0.5, 1).setDepth(DEPTH.over);
    this.lines = this.add.graphics().setDepth(DEPTH.over);
    this.wake = this.add.graphics();
    this.trail = [];
    this.cam = this.aim();
    this.rest = 0;
    this.result = undefined;
    this.chosen = 0;

    this.ui = new Layer(this);
    this.ui.panel(3, 3, 108, 17, 0.84);
    this.ui.add(this.add.image(5, 4, `crest-${VULTURES.id}`).setOrigin(0, 0));
    this.ui.add(this.add.image(94, 4, `crest-${PORKS.id}`).setOrigin(0, 0));
    this.ui.text(23, 9, VULTURES.code, INK.white, 'tiny', 0);
    this.ui.text(77, 9, PORKS.code, INK.white, 'tiny', 0);
    this.goals = this.ui.text(57, 8, '0-0', INK.yellow);
    this.big = this.ui.text(VIEW / 2, 30, '', INK.yellow).setScale(2);
    this.small = this.ui.text(VIEW / 2, 50, '', INK.white);
    this.say(STR.match.kickoff, MATCH.kickoff);
    freshMenu();
    this.controls.reset();
  }

  override update(_time: number, deltaMs: number): void {
    music.play(BATUCADA);
    this.rest += Math.min(0.1, deltaMs / 1000);
    while (this.rest >= STEP) {
      this.rest -= STEP;
      this.tick(STEP);
    }
    this.draw(Math.min(0.05, deltaMs / 1000));
    if (this.match.phase === 'over') this.choose();
  }

  private tick(dt: number): void {
    const m = this.match;
    const order = this.controls.step(dt, { attacking: m.attacking });
    const was = m.phase;
    m.step(dt, order);
    if (m.phase === 'kickoff' && was !== 'kickoff') {
      this.controls.reset();
      this.cam = this.aim();
      this.trail = [];
    }
    for (const e of m.take()) this.hear(e);
  }

  // ------------------------------------------------------------------ what happens

  private hear(e: MatchEvent): void {
    const m = this.match;
    const seen = Math.abs(e.x - this.cam - VIEW / 2) < 190;
    const wet = e.y > seaEdge(e.x, m.t) - 4;
    switch (e.what) {
      case 'touch':
        if (seen) sfx('touch');
        if (!wet) this.sand.puff(e.x, e.y, 4);
        break;
      case 'kick':
        sfx(e.hard > 0.3 ? 'shoot' : 'pass');
        if (m.ball.z < 12 && !wet) this.sand.puff(e.x, e.y, 12);
        this.trail = [];
        break;
      case 'land':
        if (wet) {
          if (e.hard > 60) this.sand.splash(e.x, e.y);
        } else {
          this.sand.land(e.x, e.y, e.hard);
          if (e.hard > 40 && !m.owner && seen) sfx('land');
        }
        break;
      case 'board':
        if (seen) sfx('board');
        break;
      case 'post':
        sfx('post');
        sfx('ooh');
        this.cameras.main.shake(120, 0.006);
        break;
      case 'net':
        sfx('net');
        this.arena.hitNet(m.ball.net ?? 'right', e.y, m.t);
        break;
      case 'splash':
        sfx('splash');
        this.sand.splash(e.x, e.y);
        break;
      case 'steal':
        sfx('steal');
        this.sand.puff(e.x, e.y, 8);
        break;
      case 'slide':
        sfx('slide');
        this.sand.puff(e.x, e.y, 14);
        break;
      case 'block':
        sfx('block');
        break;
      case 'fall':
        sfx('fall');
        this.sand.puff(e.x, e.y, 14);
        this.say(STR.match.foul, 1.2);
        break;
      case 'whistle':
        sfx(e.hard > 1 ? 'whistles' : 'whistle');
        this.ref.blow = 0.8;
        break;
      case 'lift':
        sfx('lift');
        this.sand.puff(e.x, e.y, 6);
        break;
      case 'drop':
        if (seen) sfx('drop');
        break;
      case 'take': {
        const bad = (e.by!.side === 1) !== (e.power === 'jelly');
        sfx(bad ? 'sting' : 'power');
        this.things.taken(e.power!, e.by!);
        this.banner.show(e.power!, e.by!);
        break;
      }
      case 'charged':
        sfx(e.shot!);
        this.cameras.main.shake(140, e.shot === 'meteor' ? 0.008 : 0.004);
        this.sand.sparks(e.x, e.y, m.ball.z + 5, 22, TAIL[e.shot!]);
        break;
      case 'burn':
        sfx('burn');
        this.cameras.main.shake(120, 0.008);
        this.sand.sparks(e.x, e.y, 20, 24, TAIL.meteor);
        break;
      case 'freeze':
        sfx('frost');
        this.sand.sparks(e.x, e.y, 24, 24, TAIL.frost);
        break;
      case 'golden':
        this.say(STR.match.golden, 2.4);
        break;
      case 'goal':
        this.goal();
        break;
      case 'end':
        this.finish();
        break;
    }
    hud.set({ score: m.points, goals: m.score, time: m.left });
    this.goals.setText(`${m.score[0]}-${m.score[1]}`);
  }

  private goal(): void {
    const { last } = this.match;
    if (!last) return;
    const W = STR.match;
    if (last.side === 0) {
      sfx('roar');
      const how = last.own ? W.own : last.shot ? W[last.shot] : last.kind === 'bike' ? W.bicycle : last.kind === 'volley' ? W.volley : last.kind === 'head' ? W.header : '';
      this.say(W.goal, 2.6, how ? `${how} ${last.by.who.name}` : last.by.who.name);
      this.cameras.main.shake(200, 0.008);
    } else {
      sfx('groan');
      this.say(W.against, 2.4, last.own ? W.own : last.by.who.name);
    }
  }

  private say(words: string, seconds: number, under = ''): void {
    this.big.setText(words).setScale(words.length > 11 ? 1 : 2);
    this.big.x = Math.round((VIEW - this.big.width) / 2);
    this.small.setText(under);
    this.small.x = Math.round((VIEW - this.small.width) / 2);
    this.bigFor = seconds;
  }

  // ------------------------------------------------------------------ the picture

  /** Where the view wants to be: on Adorninho and what is in front of him, leaning toward the ball. */
  private aim(): number {
    const { hero, ball } = this.match;
    const x = hero.x + 30 * hero.face;
    const pull = clamp((ball.x - x) * 0.45, -62, 62);
    return clamp(x + pull - VIEW / 2, -70, PITCH.length + 70 - VIEW);
  }

  private draw(dt: number): void {
    const m = this.match;
    const { ball: b, hero } = m;
    this.cam += (this.aim() - this.cam) * (1 - Math.exp(-3.4 * dt));
    const cam = this.cam;
    const joy = m.phase === 'goal' && m.last?.side === 0;
    this.arena.update(cam, m.t, joy);
    m.men.forEach((man, i) => this.figures[i]!.man(man, cam));
    this.referee(dt, cam);

    const bx = b.x - cam + lean(b.y);
    this.ball.setPosition(bx, b.y - b.z).setDepth(DEPTH.play + b.y + 0.6);
    this.ballShadow.setPosition(bx, b.y + 1).setScale(Math.max(0.55, 1 - b.z * 0.006)).setVisible(!b.afloat);
    const shot = m.charged?.shot;
    const skin = shot ? `ball-${shot}` : 'ball';
    if (this.ball.texture.key !== skin) this.ball.setTexture(skin);
    this.ball.setFrame(((Math.round(b.spin * 3) % 8) + 8) % 8).setScale(shot === 'meteor' ? 1.35 : shot ? 1.15 : 1);
    this.sand.drag(dt, b, m.men, m.t);
    this.sand.update(dt, cam);
    this.banner.update(dt, this.bigFor > 0 || m.phase === 'over');
    this.things.update(dt, m.t, cam, m.powers, m.men);

    const hx = hero.x - cam + lean(hero.y);
    const top = hero.y - hero.z - 54 + Math.round(Math.sin(m.t * 6));
    this.marker.setPosition(hx, top + 5).setVisible(m.phase !== 'over' && !hero.held);

    const g = this.lines.clear();
    this.streak(this.wake.clear().setDepth(DEPTH.play + b.y + 0.5), dt, cam);
    // The power of the kick he is winding up.
    const charge = this.controls.charge;
    if (charge && charge.power > 0.2 && m.phase === 'play') {
      const w = 30;
      const x = Math.round(hx - w / 2);
      const y = Math.round(hero.y + 5);
      g.fillStyle(INK.dark, 1).fillRect(x - 1, y - 1, w + 2, 5);
      g.fillStyle(0x4a3a78, 1).fillRect(x, y, w, 3);
      g.fillStyle(charge.act === 'pass' ? 0xf0b428 : charge.power > 0.88 ? 0xff4a3a : 0x46d873, 1).fillRect(x, y, Math.round(w * charge.power), 3);
    }
    // The ball is out of view: an arrow at the edge says where.
    if (bx < -4 || bx > VIEW + 4) {
      const s = bx < 0 ? 1 : -1;
      const x = bx < 0 ? 5 : VIEW - 5;
      const y = clamp(b.y - b.z, 90, 214);
      g.fillStyle(INK.dark, 1).fillTriangle(x - 3 * s, y, x + 7 * s, y - 7, x + 7 * s, y + 7);
      g.fillStyle(INK.yellow, 1).fillTriangle(x - s, y, x + 5 * s, y - 4, x + 5 * s, y + 4);
    }
    this.bigFor -= dt;
    this.big.setVisible(this.bigFor > 0).setTint(Math.floor(this.bigFor * 8) % 2 ? INK.white : INK.yellow);
    this.small.setVisible(this.bigFor > 0);
    hud.set({ score: m.points, goals: m.score, time: m.left });
  }

  /** A hard ball leaves a streak. */
  private streak(g: Phaser.GameObjects.Graphics, dt: number, cam: number): void {
    const { ball: b, owner, charged } = this.match;
    if (dt <= 0) return;
    if (owner || speedOf(b) < 105 || b.net) {
      this.trail.shift();
    } else this.trail.push({ x: b.x, y: b.y, z: b.z });
    if (this.trail.length > (charged ? 14 : 9)) this.trail.shift();
    if (charged) return this.blaze(g, cam, charged.shot);
    this.trail.forEach((p, i) => {
      const k = i / this.trail.length;
      g.fillStyle(0xffffff, 0.1 + 0.32 * k).fillCircle(p.x - cam + lean(p.y), p.y - p.z - 5, 1.2 + 2.8 * k);
    });
  }

  /** A special ball drags fire behind it, or ice. */
  private blaze(g: Phaser.GameObjects.Graphics, cam: number, shot: keyof typeof TAIL): void {
    const colours = TAIL[shot];
    const { ball: b, t } = this.match;
    this.trail.forEach((p, i) => {
      const k = (i + 1) / this.trail.length;
      const flick = Math.sin(t * 50 + i * 2.1) * 2 * (1 - k);
      g.fillStyle(colours[Math.min(3, Math.floor((1 - k) * 4))]!, 0.35 + 0.6 * k).fillCircle(p.x - cam + lean(p.y), p.y - p.z - 5 + flick, 1.5 + 7 * k);
    });
    if (Math.random() < 0.6) this.sand.sparks(b.x, b.y, b.z + 5, 2, colours);
  }

  /** The referee keeps up with play along the stand, and never gets in the way. */
  private referee(dt: number, cam: number): void {
    const { ball } = this.match;
    const r = this.ref;
    const want = clamp(ball.x - 34, 30, PITCH.length - 60) - r.x;
    r.speed += ((Math.abs(want) > (Math.abs(r.speed) > 5 ? 6 : 34) ? Math.sign(want) * Math.min(78, Math.abs(want) * 1.6) : 0) - r.speed) * (1 - Math.exp(-6 * dt));
    r.x += r.speed * dt;
    r.clock += dt;
    r.blow -= dt;
    if (Math.abs(r.speed) > 8) r.face = r.speed > 0 ? 1 : -1;
    else r.face = ball.x > r.x ? 1 : -1;
    const move = r.blow > 0 ? 'whistle' : Math.abs(r.speed) > 8 ? 'run' : 'idle';
    this.apito.referee(move, move === 'whistle' ? 0.8 - r.blow : r.clock, r.x, PITCH.back + 9, r.face, cam);
  }

  // ------------------------------------------------------------------ full time

  private finish(): void {
    const m = this.match;
    const [us, them] = m.score;
    this.overAt = m.t;
    sfx(us > them ? 'won' : us < them ? 'over' : 'ooh');
    this.say(STR.match.end, 1.6);
  }

  private choose(): void {
    const m = this.match;
    if (!this.result) {
      if (m.t - this.overAt < 1.8) return;
      const [us, them] = m.score;
      const l = new Layer(this, 2200);
      this.result = l;
      l.panel(28, 34, 184, 150);
      l.text(VIEW / 2, 44, us > them ? STR.over.won : us < them ? STR.over.lost : STR.over.drawn, us < them ? INK.pink : INK.yellow).setScale(1);
      l.add(this.add.image(66, 82, `crest-big-${VULTURES.id}`));
      l.add(this.add.image(174, 82, `crest-big-${PORKS.id}`));
      const score = l.text(0, 0, `${us}-${them}`, INK.white).setScale(2);
      score.setPosition(Math.round((VIEW - score.width) / 2), 75);
      l.text(VIEW / 2, 116, `${m.points} ${STR.over.points}`, INK.yellow);
      this.choices = [STR.over.again, STR.over.title].map((w, i) => l.text(VIEW / 2, 140 + i * 16, w));
      l.legend([
        { intents: ['stick'], text: STR.title.choose },
        { intents: ['pass', 'shoot'], text: STR.title.ok },
      ]);
      freshMenu();
      return;
    }
    const { step, ok } = readMenu();
    if (step) {
      this.chosen = 1 - this.chosen;
      sfx('blip');
    }
    this.choices.forEach((c, i) => c.setTint(i === this.chosen ? INK.yellow : INK.dim));
    if (!ok) return;
    sfx('confirm');
    if (this.chosen === 0) this.scene.restart();
    else this.scene.start('Title');
  }

  /** True while the clock runs, so that looking away pauses it. */
  get playing(): boolean {
    return this.match !== undefined && this.match.phase !== 'over';
  }
}
