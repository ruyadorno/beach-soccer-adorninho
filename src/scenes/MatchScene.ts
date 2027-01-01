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
import { type Order, type Person, STILL } from '../game/man';
import { clamp } from '../game/rng';
import { seaEdge } from '../game/sea';
import { BOARDS, PEOPLE, type Board, type PersonId, boardFor, personOf } from '../game/squads';
import { addStickers, earnedBy, earnedIn } from '../game/stickers';
import { fill, points } from '../game/share';
import { isoDay } from '../game/leaderboard';
import { CLUBS, type ClubId, codeOf, kitsFor } from '../game/clubs';
import { type Cup, isChampion, isIn, played, rivalOf, roundOf } from '../game/cup';
import { Controls } from '../input/controls';
import { intents } from '../input/intents';
import { keys } from '../input/keys';
import { freshMenu, readPick } from '../input/menu';
import { thumb } from '../input/thumb';
import { type Styles, drawStyles } from '../game/styles';
import { storage } from '../storage';
import { STR } from '../strings';
import { CUP, GOAL, MATCH, PENALTY, PITCH, REPLAY } from '../tuning';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena, DEPTH, lean } from '../views/arena';
import { Figure } from '../views/people';
import { Holder } from '../views/holder';
import { Sandstorm } from '../views/sandstorm';
import { Banner } from '../views/banner';
import { Tags } from '../views/tags';
import { Things } from '../views/things';
import { StickerToast } from '../views/stickerToast';
import { INK, Layer, powerBar } from '../views/ui';
import { crest, dress, dressStand, loadPeople, loadStand, sheetsOf, tidy } from '../views/wardrobe';

/** The match is worked out in steps of this many seconds, whatever the screen does. */
const STEP = 1 / 120;

/** How wide the score is in the corner: room for ten goals and more on each side. */
const BOARD = 120;

/** How long the players' ways stay over their heads once a period has begun. */
const TAGS = 2.5;
/** Where the big words and the ones under them are. */
const SAID = { big: 30, small: 50 };

/** The colours a special ball leaves behind it, from its head to its tail. */
const TAIL = {
  meteor: [0xfff2a0, 0xffb020, 0xff6a1c, 0xc02818],
  frost: [0xffffff, 0xb8f4ff, 0x6cc8ff, 0x3c7ce0],
} as const;

/** What is worth seeing and hearing again in a replay. */
const AGAIN: ReadonlySet<MatchEvent['what']> = new Set<MatchEvent['what']>(['touch', 'kick', 'land', 'board', 'post', 'net', 'splash', 'steal', 'slide', 'block', 'fall', 'lift', 'charged', 'burn', 'freeze', 'super']);

export interface MatchData {
  /** The cup it is a match of. Without one it is whatever cup is being played. */
  cup?: Cup;
  /** No rivals and no clock: a pitch to try things on. */
  practice?: boolean;
}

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
  private overAt = 0;
  private cup?: Cup;
  /** The cup as this match has left it. */
  private after?: Cup;
  private practice = false;
  private clubs: readonly [ClubId, ClubId] = ['vultures', 'porks'];
  private people: readonly [PersonId, PersonId, PersonId, PersonId] = ['adorninho', 'tranca', 'menina', 'jamanta'];
  private round = 0;
  private toast!: StickerToast;
  private earned = 0;
  private styles!: Styles;
  private tags!: Tags;
  /** Seconds they are still shown for. */
  private tagsFor = 0;
  private order: Order = STILL;
  private spots!: Phaser.GameObjects.Graphics;
  private hints: Partial<Record<'shoot' | 'save', Layer>> = {};
  private curtain!: Phaser.GameObjects.Rectangle;
  /** This kick-off opens a period, with the sides changed. */
  private changed = false;
  private cam = 240;
  private rest = 0;
  /** When the match was last written down, on its own clock. */
  private keptAt = 0;
  private keptIn?: Match['phase'];

  constructor() {
    super('Match');
  }

  init(data: MatchData): void {
    this.practice = data.practice === true;
    const cup = this.practice ? undefined : (data.cup ?? storage.cup());
    this.cup = cup;
    this.after = undefined;
    if (cup) {
      const rival = rivalOf(cup);
      this.round = roundOf(cup);
      this.clubs = [cup.club, rival];
      this.people = ['adorninho', cup.mate, ...cup.pairs[rival]!];
      return;
    }
    const last = storage.lastPick();
    const mate = PEOPLE.includes(last.mate as PersonId) ? (last.mate as PersonId) : 'tranca';
    const [c, d] = (['jamanta', 'menina', 'tranca'] as const).filter((p) => p !== mate);
    this.round = 0;
    this.clubs = [CLUBS.includes(last.club as ClubId) ? (last.club as ClubId) : 'vultures', last.club === 'whales' ? 'foxes' : 'whales'];
    this.people = ['adorninho', mate, c!, d!];
  }

  preload(): void {
    loadPeople(this, this.people);
    loadStand(this, this.round);
  }

  create(): void {
    const params = new URLSearchParams(location.search);
    const n = storage.nextMatch();
    const asked = params.get('board') as Board | null;
    // A match that was cut short, by a call or by the phone closing the page, goes on from its score and its clock.
    const kept = this.cup ? storage.match(this.cup) : undefined;
    this.board = asked && BOARDS.includes(asked) ? asked : (kept?.board ?? boardFor(n));
    this.keptAt = 0;
    fitCamera(this).setBackgroundColor('#120e16');
    const seconds = DEBUG ? Number(params.get('seconds')) || undefined : undefined;
    const seed = (DEBUG && Number(params.get('seed'))) || (Date.now() ^ (n * 7919)) >>> 0;
    this.styles = kept?.styles ?? drawStyles(seed);
    this.match = new Match({ styles: this.styles, people: this.people.map(personOf) as unknown as [Person, Person, Person, Person], level: this.round, practice: this.practice, periods: (DEBUG && Number(params.get('periods'))) || undefined, seed, seconds, auto: DEBUG && params.has('auto') });
    if (kept) this.match.restore(kept.so);
    this.controls = new Controls(thumb, intents, keys, () => navigator.getGamepads?.() ?? []);
    dressStand(this, this.round, ...this.clubs);
    this.arena = new Arena(this, this.board, CUP.light[this.round]);
    const sheets = sheetsOf(this);
    const kits = kitsFor(...this.clubs);
    // In a practice the rivals are not there, and so are not drawn.
    this.figures = this.people.slice(0, this.practice ? 2 : 4).map((id, i) => {
      dress(this, id, kits[i < 2 ? 0 : 1], `p${i}`);
      return new Figure(this, sheets, `p${i}`);
    });
    tidy(this);
    this.apito = new Figure(this, sheets, 'apito');
    this.ref = { x: PITCH.length / 2 - 40, face: 1, speed: 0, clock: 0, blow: 0 };
    this.ballShadow = this.add.image(0, 0, 'shadow-11').setAlpha(0.45).setDepth(DEPTH.shadows);
    this.ball = this.add.sprite(0, 0, 'ball', 0).setOrigin(0.5, 11 / 12);
    this.sand = new Sandstorm(this);
    this.things = new Things(this);
    this.banner = new Banner(this);
    this.tags = new Tags(this, [undefined, ...(this.practice ? this.styles.slice(0, 1) : this.styles)]);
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
    this.earned = 0;
    this.order = STILL;
    this.toast = new StickerToast(this);
    this.hints = {};

    this.ui = new Layer(this);
    this.ui.panel(3, 3, BOARD, 17, 0.84);
    this.ui.add(crest(this, this.clubs[0], 15, 5, 4));
    if (!this.practice) this.ui.add(crest(this, this.clubs[1], 15, BOARD - 14, 4));
    this.ui.text(23, 9, codeOf(this.clubs[0]), INK.white, 'tiny', 0);
    if (!this.practice) this.ui.text(BOARD - 31, 9, codeOf(this.clubs[1]), INK.white, 'tiny', 0);
    this.bar = this.ui.add(this.add.graphics());
    this.goals = this.ui.text(3 + BOARD / 2, 8, '0-0', INK.yellow);
    this.big = this.ui.text(VIEW / 2, SAID.big, '', INK.yellow).setScale(2);
    this.small = this.ui.text(VIEW / 2, SAID.small, '', INK.white);
    this.spots = this.ui.add(this.add.graphics());
    this.curtain = this.ui.add(this.add.rectangle(0, 0, VIEW, VIEW, INK.dark, 0).setOrigin(0, 0), 1980);
    if (this.practice) this.ui.text(VIEW - 5, 7, STR.during.practice, INK.yellow, 'tiny', 1);
    this.say(this.cup ? STR.cup.rounds[this.round]! : STR.during.practice, MATCH.kickoff + 0.6, !this.cup ? '' : this.match.golden ? STR.match.golden : STR.during.periods[this.match.period - 1]!);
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
    this.toast.update(dt);
    if (this.match.phase === 'over') this.full();
    else if (this.cup && (this.match.t - this.keptAt > 1 || this.match.phase !== this.keptIn)) this.keep();
  }

  private keep(): void {
    this.keptAt = this.match.t;
    this.keptIn = this.match.phase;
    storage.saveMatch(this.cup!, { board: this.board, styles: this.styles, so: this.match.saved() });
  }

  private tick(dt: number): void {
    const m = this.match;
    const order = this.controls.step(dt, { attacking: m.attacking });
    this.order = order;
    const was = m.phase;
    m.step(dt, order);
    if (m.phase === 'kickoff' && was !== 'kickoff') {
      this.changed = was === 'break';
      this.controls.reset();
      this.tape.clear();
      this.seenAgain = false;
    }
    const events = m.take();
    this.shown = this.tape.record(m, this.ref, events);
    if ((m.phase === 'kickoff' && was !== 'kickoff') || events.some((e) => e.what === 'penalty')) this.cam = this.aim();
    if (m.phase === 'kickoff' && was === 'break') this.say(m.golden ? STR.match.golden : STR.during.periods[m.period - 1]!, MATCH.kickoff);
    for (const e of events) this.hear(e);
    if (events.length) this.stick();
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
      case 'period':
        this.say(fill(STR.during.ended, { period: STR.during.periods[e.hard - 1]! }), MATCH.interval, STR.during.ends);
        break;
      case 'shootout':
        this.say(STR.during.penalties, 1.6, STR.during.each);
        break;
      case 'penalty': {
        this.controls.reset();
        const mine = e.by === this.match.hero;
        const what = mine ? STR.during.shoot : STR.during.save;
        const out = this.match.shootOut;
        // The first one is where the shoot-out is announced.
        if (!out) this.say(STR.during.penalty, 1.5, what);
        else if (out.kicks[0].length + out.kicks[1].length === 0) this.say(STR.during.penalties, 1.8, `${STR.during.each}. ${what}`);
        else this.say(what, 1.3);
        break;
      }
      case 'scored':
        // One in the run of play is a goal like any other, and is told as one.
        if (!this.match.shootOut) break;
        sound('net');
        sound(e.hard === 0 ? 'roar' : 'groan');
        this.say(e.hard === 0 ? STR.match.goal : STR.match.against, PENALTY.after);
        break;
      case 'saved':
      case 'missed':
        sound(e.what === 'saved' ? 'save' : 'ooh');
        this.sand.puff(e.x, e.y, 10);
        this.say(e.what === 'saved' ? STR.during.saved : STR.during.missed, PENALTY.after);
        break;
      case 'goal':
        this.goal();
        break;
      case 'end':
        this.finish();
        break;
    }
    const { score } = this.match;
    this.tell();
    this.goals.setText(`${score[0]}-${score[1]}`);
    this.goals.x = Math.round(3 + (BOARD - this.goals.width) / 2);
  }

  /** What the frame says: the points of the whole cup, and this match. */
  private tell(): void {
    const { points: now, score, left, period } = this.match;
    hud.set({ score: (this.cup?.points ?? 0) + now, period: Math.min(period, MATCH.periods), goals: score, time: Number.isFinite(left) ? left : 0 });
  }

  /** Whatever has just been done for the first time goes into the album, there and then. */
  private stick(): void {
    if (!this.cup) return;
    const ids = [...earnedIn(this.match), ...(this.after ? earnedBy(this.after) : [])];
    if (ids.length === this.earned) return;
    this.earned = ids.length;
    const { album, fresh } = addStickers(storage.album(), ids, isoDay());
    if (!fresh.length) return;
    storage.saveAlbum(album);
    this.toast.push(fresh);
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
    // The dots of a shoot-out are where the words go.
    const down = this.match.shootOut ? 13 : 0;
    this.big.y = SAID.big + down;
    this.small.y = SAID.small + down;
    this.bigFor = seconds;
  }

  // ------------------------------------------------------------------ the picture

  /** Where the view wants to be: on Adorninho and what is in front of him, leaning toward the ball. */
  private aim(): number {
    const { ball, men } = this.shown;
    const { spot } = this.match;
    if (spot && !this.replay) return clamp(this.match.goalFor(spot.shooter) - spot.shooter.way * 72 - VIEW / 2, -70, PITCH.length + 70 - VIEW);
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
    this.figures.forEach((f, i) => f.man(men[i]!, cam));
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
    // Time enough to read them: the kick-off, and the first seconds of play after it.
    this.tagsFor = m.phase === 'kickoff' && (m.t <= MATCH.kickoff || this.changed) ? TAGS : this.tagsFor - dt;
    this.tags.update(cam, men, live && this.tagsFor > 0 && (m.phase === 'kickoff' || m.phase === 'play'));
    powerBar(this.bar.clear(), 3, 21, BOARD, m.bar, m.fired ? m.t : 0);

    const hx = hero.x - cam + lean(hero.y);
    if (m.phase === 'over' || m.phase === 'spot' || m.phase === 'break') this.holder.hide();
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
    if (live) this.pointers(g, cam);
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
    // The sides change ends behind a curtain.
    const dark = m.phase === 'break' ? clamp((m.since - MATCH.interval + 0.45) / 0.35, 0, 1) : m.phase === 'kickoff' && this.changed ? clamp(1 - m.since / 0.35, 0, 1) : 0;
    this.curtain.setFillStyle(INK.dark, dark);
    this.tell();
  }

  /** What helps before the ball rolls: which way Adorninho plays now, where his penalty is going, and how the shoot-out stands. */
  private pointers(g: Phaser.GameObjects.Graphics, cam: number): void {
    const m = this.match;
    const { hero, spot } = m;
    if (m.phase === 'kickoff' && !this.practice) {
      const w = hero.way;
      for (let i = 0; i < 3; i++) {
        const lit = Math.floor(m.t * 8) % 4 === i;
        const x = VIEW / 2 + w * (i * 15 - 15);
        g.fillStyle(INK.dark, 0.85).fillTriangle(x - 7 * w, 69, x - 7 * w, 91, x + 8 * w, 80);
        g.fillStyle(lit ? INK.white : INK.yellow, 1).fillTriangle(x - 5 * w, 73, x - 5 * w, 87, x + 5 * w, 80);
      }
    }
    const waiting = spot !== undefined && (spot.state === 'ready' || spot.state === 'run');
    const mine = waiting && spot.shooter === hero;
    if (mine) {
      const y = PITCH.mid + clamp(spot.kick?.tilt ?? this.order.my, -1, 1) * 15;
      const x = m.goalFor(hero) + hero.way * 4 - cam + lean(y);
      const r = 5 + Math.sin(m.t * 9);
      g.lineStyle(3, INK.dark, 0.9).strokeCircle(x, y - 12, r).lineStyle(1, INK.yellow, 1).strokeCircle(x, y - 12, r);
      g.fillStyle(INK.yellow, 1).fillRect(Math.round(x) - 1, Math.round(y) - 13, 2, 2);
    }
    this.hint('shoot', mine);
    this.hint('save', waiting && spot.keeper === hero);

    const dots = this.spots.clear();
    const out = m.shootOut;
    if (!out) return;
    out.kicks.forEach((kicks, side) => {
      const n = Math.max(PENALTY.each, kicks.length, out.kicks[1 - side]!.length);
      // The last ones are the ones worth seeing when it goes on and on.
      const from = Math.max(0, n - 5);
      for (let i = from; i < n; i++) {
        const x = side === 0 ? 10 + (i - from) * 9 : BOARD - 4 - (n - 1 - i) * 9;
        dots.fillStyle(INK.dark, 0.9).fillCircle(x, 36, 4.5);
        dots.fillStyle(kicks[i] === undefined ? 0x4a3a78 : kicks[i] ? 0x46d873 : 0xff4a3a, 1).fillCircle(x, 36, 3);
      }
    });
  }

  private hint(which: 'shoot' | 'save', on: boolean): void {
    if (on && !this.hints[which]) {
      const W = STR.during;
      this.hints[which] = new Layer(this, 1970);
      this.hints[which].legend(which === 'shoot' ? [{ intents: ['stick'], text: W.aim }, { intents: ['shoot'], text: W.hold }] : [{ intents: ['stick'], text: W.move }, { intents: ['pass', 'shoot'], text: W.dive }]);
    }
    this.hints[which]?.setVisible(on);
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
    this.overAt = m.t;
    const out = m.shootOut;
    sfx(m.winner === 0 ? 'won' : 'over');
    this.say(STR.match.end, 1.6);
    if (!this.cup) return;
    storage.dropMatch();
    // It is written down at once: leaving now does not take a defeat back.
    this.after = played(this.cup, { score: [...m.score], ...(out ? { pens: [out.scored(0), out.scored(1)] } : {}) }, m.points);
    storage.saveCup(isIn(this.after) && !isChampion(this.after) ? this.after : undefined);
  }

  /** Full time: the score, and what each thing was worth. */
  private full(): void {
    const m = this.match;
    if (!this.result) {
      if (m.t - this.overAt < 2) return;
      const W = STR.tally;
      const l = new Layer(this, 2200);
      this.result = l;
      l.panel(18, 26, 204, 116);
      l.text(VIEW / 2, 33, W.title, INK.yellow);
      l.add(crest(this, this.clubs[0], 44, 28, 42));
      l.add(crest(this, this.clubs[1], 44, 168, 42));
      const score = l.text(0, 52, `${m.score[0]}-${m.score[1]}`, INK.white).setScale(2);
      score.x = Math.round((VIEW - score.width) / 2);
      if (m.shootOut) l.text(VIEW / 2, 74, `${m.shootOut.scored(0)}-${m.shootOut.scored(1)} ${W.pens}`, INK.pink, 'tiny');
      const { goal, air, clear } = MATCH.points;
      const byTwo = m.score[0] - m.score[1] >= 2 ? clear : 0;
      const inAir = (m.points - byTwo - m.score[0] * goal) / air;
      const rows: Array<[string, number]> = [[`${W.goals} ${m.score[0]} X ${points(goal)}`, m.score[0] * goal]];
      if (inAir > 0) rows.push([`${W.air} ${inAir} X ${points(air)}`, inAir * air]);
      if (byTwo) rows.push([W.clear, byTwo]);
      rows.push([W.all, m.points]);
      rows.forEach(([w, v], i) => {
        const last = i === rows.length - 1;
        const y = 91 + i * 9 + (last ? 3 : 0);
        if (last) l.add(this.add.rectangle(30, y - 2, 180, 1, 0x8a7ad8).setOrigin(0, 0));
        l.text(30, y, w, last ? INK.yellow : INK.dim, 'tiny', 0);
        l.text(210, y, points(v), last ? INK.yellow : INK.white, 'tiny', 1);
      });
      l.legend([{ intents: ['shoot'], text: this.after && isIn(this.after) ? W.next[roundOf(this.after) - 1]! : W.on }]);
      freshMenu();
      return;
    }
    const { go, back } = readPick();
    if (!go && !back) return;
    sfx('confirm');
    const cup = this.after;
    if (!cup) this.scene.start('Title');
    else if (isChampion(cup)) this.scene.start('Champion', { cup });
    else if (isIn(cup)) this.scene.start('Bracket');
    else this.scene.start('GameOver', { cup, rival: this.clubs[1] });
  }

  /** True while the clock runs, so that looking away pauses it. */
  get playing(): boolean {
    return this.match !== undefined && this.match.phase !== 'over';
  }

  get practising(): boolean {
    return this.practice;
  }
}
