import Phaser from 'phaser';
import { DEBUG } from '../app';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { BATUCADA } from '../audio/songs';
import { VIEW } from '../config';
import { overBar, speedOf } from '../game/ball';
import { Match, type MatchEvent } from '../game/match';
import { BAD } from '../game/powers';
import { type Instant, type Referee, Replay, Tape } from '../game/replay';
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
import { GOAL, MATCH, PITCH, REPLAY } from '../tuning';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena, DEPTH, lean } from '../views/arena';
import { Figure, type Sheets } from '../views/people';
import { Holder } from '../views/holder';
import { Sandstorm } from '../views/sandstorm';
import { Banner } from '../views/banner';
import { Things } from '../views/things';
import { INK, Layer, powerBar } from '../views/ui';

/** The match is worked out in steps of this many seconds, whatever the screen does. */
const STEP = 1 / 120;

/** The colours a special ball leaves behind it, from its head to its tail. */
const TAIL = {
  meteor: [0xfff2a0, 0xffb020, 0xff6a1c, 0xc02818],
  frost: [0xffffff, 0xb8f4ff, 0x6cc8ff, 0x3c7ce0],
} as const;

/** What is worth seeing and hearing again in a replay. */
const AGAIN: ReadonlySet<MatchEvent['what']> = new Set<MatchEvent['what']>(['touch', 'kick', 'land', 'board', 'post', 'net', 'splash', 'steal', 'slide', 'block', 'fall', 'lift', 'charged', 'burn', 'freeze', 'super']);

/** One match: the game's rules (`src/game/match.ts`) played by whoever holds the buttons, and the picture of it. */
export class MatchScene extends Phaser.Scene {
  match!: Match;
  controls!: Controls;
  board!: Board;
  private arena!: Arena;
  private figures: Figure[] = [];
  private apito!: Figure;
  private ref: Referee = { x: 0, face: 1, speed: 0, clock: 0, blow: 0 };
  private readonly tape = new Tape();
  /** What is on the screen: this instant, or one from the tape. */
  private shown!: Instant;
  private replay?: Replay;
  /** This goal has been seen again. */
  private seenAgain = false;
  private pressed = { a: true, s: true };
  private dressing?: { layer: Layer; hint: Phaser.GameObjects.BitmapText; title: Phaser.GameObjects.BitmapText; g: Phaser.GameObjects.Graphics };
  private ball!: Phaser.GameObjects.Sprite;
  private ballShadow!: Phaser.GameObjects.Image;
  private sand!: Sandstorm;
  private things!: Things;
  private banner!: Banner;
  private holder!: Holder;
  private lines!: Phaser.GameObjects.Graphics;
  /** What the ball drags behind it, under the ball itself. */
  private wake!: Phaser.GameObjects.Graphics;
  private bar!: Phaser.GameObjects.Graphics;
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
    this.holder = new Holder(this);
    this.lines = this.add.graphics().setDepth(DEPTH.over);
    this.wake = this.add.graphics();
    this.tape.clear();
    this.shown = this.tape.record(this.match, this.ref);
    this.replay = this.dressing = undefined;
    this.seenAgain = false;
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
    this.bar = this.ui.add(this.add.graphics());
    this.goals = this.ui.text(57, 8, '0-0', INK.yellow);
    this.big = this.ui.text(VIEW / 2, 30, '', INK.yellow).setScale(2);
    this.small = this.ui.text(VIEW / 2, 50, '', INK.white);
    this.say(STR.match.kickoff, MATCH.kickoff);
    freshMenu();
    this.controls.reset();
  }

  override update(_time: number, deltaMs: number): void {
    music.play(BATUCADA);
    const dt = Math.min(0.05, deltaMs / 1000);
    if (this.replay) this.again(this.replay, dt);
    else this.rest += Math.min(0.1, deltaMs / 1000);
    while (this.rest >= STEP && !this.replay) {
      this.rest -= STEP;
      this.tick(STEP);
    }
    // While a goal is seen again, time goes as fast as the replay does.
    this.draw(dt, this.replay ? dt * Math.min(1.5, Math.abs(this.replay.rate)) : dt);
    if (this.match.phase === 'over') this.choose();
  }

  private tick(dt: number): void {
    const m = this.match;
    const order = this.controls.step(dt, { attacking: m.attacking });
    const was = m.phase;
    m.step(dt, order);
    if (m.phase === 'kickoff' && was !== 'kickoff') {
      this.controls.reset();
      this.tape.clear();
      this.seenAgain = false;
    }
    const events = m.take();
    this.shown = this.tape.record(m, this.ref, events);
    if (m.phase === 'kickoff' && was !== 'kickoff') this.cam = this.aim();
    for (const e of events) this.hear(e);
    if (m.phase === 'goal' && m.last?.side === 0 && !this.seenAgain && m.since > REPLAY.wait) this.rewind();
  }

  // ------------------------------------------------------------------ our goals, seen again

  private rewind(): void {
    const m = this.match;
    this.seenAgain = true;
    const goal = m.t - m.since;
    const struck = m.struck?.at ?? goal;
    const instants = this.tape.since(Math.min(struck - REPLAY.before, goal - REPLAY.least)).filter((i) => i.t <= goal + REPLAY.after);
    if (instants.length < 2) return;
    this.replay = new Replay(instants, struck);
    this.shown = this.replay.now;
    this.cam = this.aim();
    // A button still held from the match is not a press here.
    this.pressed = { a: true, s: true };
    this.controls.read();
    const W = STR.replay;
    const layer = new Layer(this, 2100);
    layer.panel(VIEW / 2 - 47, 26, 94, 17, 0.84);
    const title = layer.text(VIEW / 2 + 8, 31, W.title, INK.yellow);
    const [, hint] = layer.legend([
      { intents: ['stick'], text: W.wind },
      // The longer of the two words, so that the row keeps its place when they change.
      { intents: ['pass'], text: W.pause.length > W.play.length ? W.pause : W.play },
      { intents: ['shoot'], text: W.skip },
    ]);
    this.dressing = { layer, title, hint: hint!, g: layer.add(this.add.graphics()) };
    sfx('blip');
  }

  private again(r: Replay, dt: number): void {
    const { x, a, s } = this.controls.read();
    const [stop, skip] = [a && !this.pressed.a, s && !this.pressed.s];
    this.pressed = { a, s };
    if (stop) {
      r.paused = !r.paused;
      sfx('blip');
    }
    const passed = r.step(dt, x);
    // Heard again at the speed it was played or slower. Faster than that it is only a rattle.
    for (const i of passed) {
      this.shown = i;
      for (const e of i.events) if (AGAIN.has(e.what)) this.hear(e, r.rate > 1.5);
    }
    this.shown = r.now;
    this.dress(r);
    if (!skip && !r.done) return;
    if (skip) sfx('confirm');
    this.dressing?.layer.destroy();
    this.replay = this.dressing = undefined;
    this.bigFor = 0;
    this.rest = 0;
    // What was left of the party is over.
    while (this.match.phase === 'goal') this.tick(STEP);
  }

  /** The sign that says which way it is going, how far it is, and what the buttons do. */
  private dress(r: Replay): void {
    const d = this.dressing!;
    const W = STR.replay;
    d.hint.setText(r.paused ? W.play : W.pause);
    d.title.setTint(!r.paused && Math.floor(this.time.now / 400) % 2 ? INK.white : INK.yellow);
    const g = d.g.clear();
    const [x, y] = [VIEW / 2 - 39, 31];
    g.fillStyle(INK.white, 1);
    const arrow = (at: number, way: 1 | -1): void => void g.fillTriangle(way > 0 ? at : at + 6, y - 1, way > 0 ? at : at + 6, y + 7, way > 0 ? at + 6 : at, y + 3);
    if (r.rate === 0) g.fillRect(x, y - 1, 3, 8).fillRect(x + 5, y - 1, 3, 8);
    else if (r.rate > 1) [0, 6].forEach((i) => arrow(x + i, 1));
    else if (r.rate < 0) [0, 6].forEach((i) => arrow(x + i, -1));
    else arrow(x + 2, 1);
    const [bx, by, w] = [12, VIEW - 24, VIEW - 24];
    g.fillStyle(INK.dark, 0.85).fillRect(bx - 1, by - 1, w + 2, 5);
    g.fillStyle(0x4a3a78, 1).fillRect(bx, by, w, 3);
    g.fillStyle(INK.yellow, 1).fillRect(bx, by, Math.round((w * r.at) / r.long), 3);
  }

  // ------------------------------------------------------------------ what happens

  private hear(e: MatchEvent, quiet = false): void {
    const m = this.shown;
    const sound: typeof sfx = quiet ? () => {} : sfx;
    const seen = Math.abs(e.x - this.cam - VIEW / 2) < 190;
    const wet = e.y > seaEdge(e.x, m.t) - 4;
    switch (e.what) {
      case 'touch':
        if (seen) sound('touch');
        // A whole step of the dribble is one touch: a few grains, so that the foot and the ball are seen.
        if (!wet) this.sand.puff(e.x, e.y, e.hard >= 1 ? 6 : 2, 0, e.hard >= 1);
        break;
      case 'kick':
        sound(e.hard > 0.3 ? 'shoot' : 'pass');
        if (m.ball.z < 12 && !wet) this.sand.puff(e.x, e.y, 12);
        break;
      case 'land':
        if (wet) {
          if (e.hard > 60) this.sand.splash(e.x, e.y);
        } else if (m.owner === undefined || e.hard > 60) {
          this.sand.land(e.x, e.y, e.hard);
          if (e.hard > 40 && m.owner === undefined && seen) sound('land');
        }
        break;
      case 'board':
        if (seen) sound('board');
        break;
      case 'post':
        sound('post');
        sound('ooh');
        this.cameras.main.shake(120, 0.006);
        break;
      case 'net':
        sound('net');
        this.arena.hitNet(m.ball.net ?? 'right', e.y, m.t);
        break;
      case 'splash':
        sound('splash');
        this.sand.splash(e.x, e.y);
        break;
      case 'steal':
        sound('steal');
        this.sand.puff(e.x, e.y, 8);
        break;
      case 'slide':
        sound('slide');
        this.sand.puff(e.x, e.y, 14);
        break;
      case 'block':
        sound('block');
        break;
      case 'fall':
        sound('fall');
        this.sand.puff(e.x, e.y, 14);
        if (!this.replay) this.say(STR.match.foul, 1.2);
        break;
      case 'whistle':
        sound(e.hard > 1 ? 'whistles' : 'whistle');
        this.ref.blow = 0.8;
        break;
      case 'lift':
        sound('lift');
        this.sand.puff(e.x, e.y, 6);
        break;
      case 'drop':
        if (seen) sound('drop');
        break;
      case 'take': {
        const bad = (e.by!.side === 1) !== BAD.has(e.power!);
        sound(bad ? 'sting' : 'power');
        this.things.taken(e.power!, e.by!);
        this.banner.show(e.power!, e.by!);
        break;
      }
      case 'charged':
        sound(e.shot!);
        this.cameras.main.shake(140, e.shot === 'meteor' ? 0.008 : 0.004);
        this.sand.sparks(e.x, e.y, m.ball.z + 5, 22, TAIL[e.shot!]);
        break;
      case 'burn':
        sound('burn');
        this.cameras.main.shake(120, 0.008);
        this.sand.sparks(e.x, e.y, 20, 24, TAIL.meteor);
        break;
      case 'freeze':
        sound('frost');
        this.sand.sparks(e.x, e.y, 24, 24, TAIL.frost);
        break;
      case 'super':
        sound('power');
        this.cameras.main.shake(160, 0.005);
        this.things.fired(e);
        if (!this.replay) this.banner.full();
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
    const { points, score, left } = this.match;
    hud.set({ score: points, goals: score, time: left });
    this.goals.setText(`${score[0]}-${score[1]}`);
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
    const { ball, men } = this.shown;
    // A goal seen again is about the ball.
    if (this.replay) return clamp(ball.x - VIEW / 2, -70, PITCH.length + 70 - VIEW);
    const hero = men[0]!;
    const x = hero.x + 30 * hero.face;
    const pull = clamp((ball.x - x) * 0.45, -62, 62);
    return clamp(x + pull - VIEW / 2, -70, PITCH.length + 70 - VIEW);
  }

  /** `dt` is the player's time, and `flow` the time of what is on the screen. */
  private draw(dt: number, flow: number): void {
    const m = this.match;
    const live = !this.replay;
    if (live) this.follow(dt);
    const { ball: b, men, t, ref } = this.shown;
    const hero = men[0]!;
    this.cam += (this.aim() - this.cam) * (1 - Math.exp(-(live ? 3.4 : 7) * dt));
    const cam = this.cam;
    const joy = m.phase === 'goal' && m.last?.side === 0;
    this.arena.update(cam, t, joy && live);
    men.forEach((man, i) => this.figures[i]!.man(man, cam));
    const moving = Math.abs(ref.speed) > 8;
    const move = ref.blow > 0 ? 'whistle' : moving ? 'run' : 'idle';
    this.apito.referee(move, move === 'whistle' ? 0.8 - ref.blow : ref.clock, ref.x, PITCH.back + 9, ref.face, cam);

    const bx = b.x - cam + lean(b.y);
    const row = DEPTH.play + (overBar(b) ? Math.max(b.y, GOAL.to + 1) : b.y);
    this.ball.setPosition(bx, b.y - b.z).setDepth(row + 0.6);
    this.ballShadow.setPosition(bx, b.y + 1).setScale(Math.max(0.55, 1 - b.z * 0.006)).setVisible(!b.afloat);
    const shot = this.shown.charged;
    const skin = shot ? `ball-${shot}` : 'ball';
    if (this.ball.texture.key !== skin) this.ball.setTexture(skin);
    this.ball.setFrame(((Math.round((b.spin * 4) / Math.PI) % 8) + 8) % 8).setScale(shot === 'meteor' ? 1.35 : shot ? 1.15 : 1);
    if (live || this.replay!.rate > 0) this.sand.drag(flow, b, men, t, this.shown.owner !== undefined);
    this.sand.update(flow, cam);
    this.banner.update(dt, this.bigFor > 0 || !live || m.phase === 'over');
    this.things.update(flow, t, cam, this.shown.things, men);
    powerBar(this.bar.clear(), 3, 21, 108, m.bar, m.fired ? m.t : 0);

    const hx = hero.x - cam + lean(hero.y);
    if (m.phase === 'over') this.holder.hide();
    else this.holder.update(dt, cam, this.shown);

    const g = this.lines.clear();
    this.streak(this.wake.clear().setDepth(row + 0.5), flow, cam);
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
    this.big.setVisible(live && this.bigFor > 0).setTint(Math.floor(this.bigFor * 8) % 2 ? INK.white : INK.yellow);
    this.small.setVisible(live && this.bigFor > 0);
    hud.set({ score: m.points, goals: m.score, time: m.left });
  }

  /** A hard ball leaves a streak, and a special one drags fire behind it, or ice. It is read off the tape, so it is there going backwards too. */
  private streak(g: Phaser.GameObjects.Graphics, flow: number, cam: number): void {
    const { charged } = this.shown;
    const tape = this.replay ? this.replay.instants : this.tape.instants;
    const trail: Array<Instant['ball']> = [];
    const last = this.replay ? this.replay.index : tape.length - 1;
    for (let i = last; i >= 0 && trail.length < (charged ? 14 : 9); i -= 2) {
      const { ball: b, owner, charged: then } = tape[i]!;
      if (owner !== undefined || b.net || speedOf(b) < 105 || then !== charged) break;
      trail.unshift(b);
    }
    trail.forEach((p, i) => {
      const k = (i + 1) / trail.length;
      const [x, y] = [p.x - cam + lean(p.y), p.y - p.z - 5];
      if (!charged) {
        g.fillStyle(0xffffff, 0.1 + 0.32 * k).fillCircle(x, y, 1.2 + 2.8 * k);
        return;
      }
      const flick = Math.sin(this.shown.t * 50 + i * 2.1) * 2 * (1 - k);
      g.fillStyle(TAIL[charged][Math.min(3, Math.floor((1 - k) * 4))]!, 0.35 + 0.6 * k).fillCircle(x, y + flick, 1.5 + 7 * k);
    });
    const { ball: b } = this.shown;
    if (charged && Math.random() < flow * 36) this.sand.sparks(b.x, b.y, b.z + 5, 2, TAIL[charged]);
  }

  /** The referee keeps up with play along the stand, and never gets in the way. */
  private follow(dt: number): void {
    const { ball } = this.match;
    const r = this.ref;
    const want = clamp(ball.x - 34, 30, PITCH.length - 60) - r.x;
    r.speed += ((Math.abs(want) > (Math.abs(r.speed) > 5 ? 6 : 34) ? Math.sign(want) * Math.min(78, Math.abs(want) * 1.6) : 0) - r.speed) * (1 - Math.exp(-6 * dt));
    r.x += r.speed * dt;
    r.clock += dt;
    r.blow -= dt;
    if (Math.abs(r.speed) > 8) r.face = r.speed > 0 ? 1 : -1;
    else r.face = ball.x > r.x ? 1 : -1;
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
