import { BALL, BAR, CARRY, GOAL, KICK, MATCH, PACE, PASS, PENALTY, PITCH, POWER, RIVALS, STEAL, STYLES, type Style } from '../tuning';
import { type Ball, newBall, speedOf, stepBall, travel } from './ball';
import { Brain } from './brain';
import { type Act, Man, type Order, type Person, STILL } from './man';
import { MOVES, TOE } from './moves';
import { ShootOut, type Spot, aimFor, takeSpot } from './penalty';
import { passReach, passShare } from './pass';
import { type Power, Powers, type Shot } from './powers';
import { type Rng, clamp, either, lerp, seeded } from './rng';
import type { StyleId, Styles } from './styles';
import { Tally } from './tally';

/** `break` is between two periods, and `spot` is a penalty from being set up until it is over. */
export type Phase = 'kickoff' | 'play' | 'goal' | 'foul' | 'break' | 'spot' | 'over';
export type KickKind = 'shoot' | 'volley' | 'head' | 'bike' | 'flick';

/** What the picture and the sound need to hear about. */
export interface MatchEvent {
  what: 'kick' | 'touch' | 'land' | 'board' | 'post' | 'net' | 'splash' | 'goal' | 'whistle' | 'steal' | 'slide' | 'block' | 'fall' | 'end' | 'golden' | 'lift' | 'drop' | 'take' | 'charged' | 'burn' | 'freeze' | 'super' | 'period' | 'penalty' | 'scored' | 'saved' | 'missed' | 'shootout';
  x: number;
  y: number;
  hard: number;
  kind?: KickKind;
  /** What was dropped or picked up, by whom, and what is in the ball. */
  power?: Power;
  by?: Man;
  shot?: Shot;
}

type Kick = Extract<Act, { do: 'pass' | 'shoot' }>;

/** From the start of each kick to the foot meeting the ball, and how far into the pictures it starts. */
const SWING: Readonly<Record<KickKind, { wait: number; from: number }>> = {
  shoot: { wait: KICK.swing, from: 0.04 },
  volley: { wait: KICK.swing, from: 0.05 },
  flick: { wait: 0.08, from: 0.02 },
  head: { wait: 0.09, from: 0.01 },
  bike: { wait: 0.19, from: 0.035 },
};
/** Higher than this nobody reaches it. */
const TOO_HIGH = 64;
/** Where the others are when he is alone: too far to matter. */
const NOWHERE = -5000;
/** Where his foot has the ball, next to him, when he faces (ux, uy): the ground is foreshortened toward us and away. */
function toe(o: Man, ux: number, uy: number, lead: number): [number, number] {
  const away = clamp((-uy - 0.72) / 0.2, 0, 1);
  const near = clamp((uy - 0.6) / 0.4, 0, 1);
  const far = lerp(lead, CARRY.away.lead, away) * lerp(1, CARRY.toward, near);
  return [ux * far + o.foot * CARRY.away.side * away, uy * far * CARRY.flat];
}
/** How close two people can stand. */
const APART = 17;

export interface MatchSetup {
  /** Adorninho first, then who plays with him, then the two rivals. */
  people: readonly [Person, Person, Person, Person];
  seed: number;
  /** How long a period is, and how many there are. */
  seconds?: number;
  periods?: number;
  /** How good the rivals are at what they do, from the first round (0) to the final (3). */
  level?: number;
  /** How his teammate and the two rivals like to play. Without it nobody has a way of his own. */
  styles?: Styles;
  /** Let the game play Adorninho as well. */
  auto?: boolean;
  /** Adorninho and a ball, with nobody else, nothing on the sand and no clock. */
  alone?: boolean;
  /** Adorninho and his teammate with the pitch to themselves: no rivals and no clock. */
  practice?: boolean;
  /** For showing how something is done: the others stand where they are put, nothing falls from the sky, and there is no clock. */
  shown?: boolean;
}

/** All that has to be kept of a match for it to go on another time, from a kick-off with this score and this clock. */
export interface Saved {
  period: number;
  left: number;
  score: [number, number];
  points: number;
  bar: number;
  /** The side that kicks off. */
  side: 0 | 1;
  tally: ReturnType<Tally['saved']>;
}

/**
 * One match, with no picture and no sound: four people, a ball and a clock. The same seed and the
 * same orders always play the same match.
 */
export class Match {
  readonly men: readonly [Man, Man, Man, Man];
  readonly ball: Ball = newBall(PITCH.length / 2, PITCH.mid);
  /** Whoever has the ball at his feet. */
  owner?: Man;
  phase: Phase = 'kickoff';
  /** Seconds into the phase. */
  since = 0;
  /** Seconds of the match so far, waves and all, and seconds left to play. */
  t = 0;
  left: number;
  /** Which period it is, from 1. The golden goal is one more. */
  period = 1;
  golden = false;
  /** A penalty being taken, and the shoot-out it belongs to, if it does. */
  spot?: Spot;
  shootOut?: ShootOut;
  /** What Adorninho has done so far, for the stickers and the count at the end. */
  readonly tally = new Tally();
  score: [number, number] = [0, 0];
  points = 0;
  /** Adorninho's power bar, from 0 to 1. While it empties he is at his best. */
  bar = 0;
  /** The last goal, for whoever wants to shout about it. */
  last?: { side: 0 | 1; by: Man; kind: KickKind; own: boolean; shot?: Shot };
  /** Who struck the ball last, how and when. */
  struck?: { by: Man; kind: KickKind; at: number; act: Kick['do'] };
  /** Adorninho wants the ball, or wants his teammate to shoot. */
  asked?: { act: Kick['do']; at: number };
  readonly rng: Rng;
  readonly powers: Powers;
  /** The power in the ball on its way, if there is one. */
  charged?: { shot: Shot; by: Man; at: number };
  /** In the order of `men`. Adorninho plays as the player wants. */
  readonly styles: ReadonlyArray<StyleId | 'plain'>;
  private readonly brains: Brain[];
  readonly level: (typeof RIVALS.rounds)[number];
  private readonly periods: number;
  private readonly seconds: number;
  private readonly auto: boolean;
  private readonly alone: boolean;
  private readonly practice: boolean;
  private readonly shown: boolean;
  private events: MatchEvent[] = [];
  private swinging?: { by: Man; act: Kick; kind: KickKind; in: number };
  /** The ball he has flicked up for himself, and what he means to do with it. */
  private lifting?: { by: Man; act: Kick; kind: 'volley' | 'bike'; in: number };
  private wasFired = false;
  /** The second press of a lob came after the pass of the first had gone. */
  private late = false;
  private early?: { by: Man; act: Kick; until: number };
  private trying = new Map<Man, { act: 'poke' | 'slide'; at: number; done: boolean; dx: number; dy: number }>();
  private phaseT = 0;
  private touches = 0;
  /** A turn: his foot is on the ball and takes it round to where he will face. */
  private round?: { ux: number; uy: number; left: number };
  private heading: [number, number] = [0, 0];
  private hurt?: Man;
  private ownedSince = 0;

  constructor(setup: MatchSetup) {
    const [a, b, c, d] = setup.people;
    this.men = [new Man(a, 0, 0, 0, 1), new Man(b, 0, 0, 0, 1), new Man(c, 1, 0, 0, -1), new Man(d, 1, 0, 0, -1)];
    this.rng = seeded(setup.seed);
    this.powers = new Powers(this.rng);
    this.auto = setup.auto ?? false;
    this.alone = setup.alone ?? false;
    this.practice = setup.practice ?? false;
    this.shown = setup.shown ?? false;
    this.level = RIVALS.rounds[clamp(setup.level ?? 1, 0, RIVALS.rounds.length - 1)]!;
    this.periods = setup.periods ?? MATCH.periods;
    this.seconds = this.alone || this.practice || this.shown ? Infinity : (setup.seconds ?? MATCH.seconds);
    this.left = this.seconds;
    this.styles = ['plain', ...(setup.styles ?? (['plain', 'plain', 'plain'] as const))];
    this.brains = this.men.map((m) => new Brain(this, m));
    this.lineUp(0);
  }

  get hero(): Man {
    return this.men[0];
  }

  /** True when a press is a kick and not a challenge: his side has the ball, or it is there to be struck. */
  get attacking(): boolean {
    if (this.spot) return this.spot.shooter === this.hero;
    if (this.owner) return this.owner.side === 0;
    if (this.struck?.by === this.hero && this.t - this.struck.at < 0.5) return true;
    return this.toBall(this.hero) < 95 && !(this.struck?.by.side === 1 && speedOf(this.ball) > 170);
  }

  styleOf(m: Man): Style {
    return STYLES[this.styles[this.men.indexOf(m)]!];
  }

  get lastPeriod(): boolean {
    return this.period >= this.periods;
  }

  mateOf(m: Man): Man {
    return this.men[m.side * 2 + (this.men[m.side * 2] === m ? 1 : 0)]!;
  }

  rivalsOf(m: Man): readonly Man[] {
    return m.side === 0 ? this.men.slice(2) : this.men.slice(0, 2);
  }

  /** The goal line he shoots at, and the one he guards. */
  goalFor(m: Man): number {
    return m.way > 0 ? PITCH.length : 0;
  }
  homeOf(m: Man): number {
    return m.way > 0 ? 0 : PITCH.length;
  }

  toBall(m: Man): number {
    return Math.hypot(this.ball.x - m.x, this.ball.y - m.y);
  }

  /** The events since this was last asked. */
  take(): MatchEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private tell(what: MatchEvent['what'], hard = 0, at: { x: number; y: number } = this.ball, kind?: KickKind, more: Pick<MatchEvent, 'power' | 'by' | 'shot'> = {}): void {
    this.events.push({ what, x: at.x, y: at.y, hard, kind, ...more });
  }

  /** What to keep of it, at any moment before its end. */
  saved(): Saved {
    const { period, left, points } = this;
    const side = this.phase === 'goal' ? (this.last!.side ? 0 : 1) : (this.owner?.side ?? this.struck?.by.side ?? 0);
    return { period, left, score: [...this.score], points, bar: this.fired ? 0 : this.bar, side, tally: this.tally.saved() };
  }

  /** Goes on from there. Call it before the first step. */
  restore(s: Saved): void {
    this.period = s.period;
    this.golden = s.period > this.periods;
    // The periods may have been made shorter since it was written down.
    this.left = Math.min(s.left, this.golden ? MATCH.golden : this.seconds);
    this.score = [...s.score];
    this.points = s.points;
    this.bar = s.bar;
    this.tally.restore(s.tally);
    this.face(s.period % 2 ? 1 : -1);
    this.lineUp(s.side);
  }

  // ------------------------------------------------------------------ the power bar

  /** Adorninho did something. */
  private earn(m: Man, what: Exclude<keyof typeof BAR, 'seconds' | 'stats'>): void {
    if (m !== this.hero) return;
    this.tally.did(what);
    if (this.fired) return;
    this.bar = Math.min(1, this.bar + BAR[what]);
    if (this.bar < 1) return;
    m.boosts.push({ kind: 'super', left: BAR.seconds, stats: BAR.stats });
    this.tell('super', 1, m, undefined, { by: m });
  }

  /** The bar is full and running out. */
  get fired(): boolean {
    return this.hero.boosts.some((b) => b.kind === 'super');
  }

  private empty(dt: number): void {
    const on = this.hero.boosts.find((b) => b.kind === 'super');
    // It is for playing: it waits while a goal is celebrated or a free kick is set up.
    if (on && this.phase !== 'play') on.left = Math.min(BAR.seconds, on.left + dt);
    if (on) this.bar = Math.max(0, on.left / BAR.seconds);
    else if (this.bar >= 1 || this.wasFired) this.bar = 0;
    this.wasFired = on !== undefined;
  }

  // ------------------------------------------------------------------ the clock

  private enter(phase: Phase): void {
    this.phase = phase;
    this.since = 0;
  }

  private lineUp(side: 0 | 1): void {
    const mid = PITCH.length / 2;
    const kicker = this.men[side * 2]!;
    for (const m of this.men) {
      const first = this.men[m.side * 2] === m;
      const L = MATCH.lineUp;
      m.x = mid - m.way * (m === kicker ? L.kicker : first ? L.first : m.side === side ? L.mate : L.last);
      m.y = m === kicker ? PITCH.mid : first ? PITCH.mid - 14 : m.side === side ? PITCH.mid + 36 : PITCH.mid + 4;
      m.vx = m.vy = m.z = m.vz = 0;
      m.turn = m.way > 0 ? 0 : 180;
      m.acting = undefined;
      m.order = STILL;
      m.leave = m.wait = m.frozen = 0;
    }
    if (this.alone || this.practice) for (const m of this.men.slice(this.alone ? 1 : 2)) m.x = NOWHERE;
    Object.assign(this.ball, newBall(mid, PITCH.mid));
    this.ball.net = undefined;
    this.owner = kicker;
    this.heading = [0, 0];
    this.touches = 0;
    this.struck = this.swinging = this.lifting = this.early = this.asked = this.charged = undefined;
    this.trying.clear();
    this.enter('kickoff');
  }

  /** One step of the match. `order` is what whoever plays Adorninho wants of him. */
  step(dt: number, order: Order = STILL): void {
    this.t += dt;
    this.since += dt;
    if (this.phase === 'kickoff') {
      for (const m of this.men) m.order = STILL;
      if (this.since >= MATCH.kickoff) {
        this.enter('play');
        this.ownedSince = this.t;
        this.tell('whistle', 1);
      }
    } else if (this.phase === 'play') {
      this.left = Math.max(0, this.left - dt);
      this.orders(dt, order);
      if (!this.alone && !this.shown) this.find(dt);
      else if (this.shown && this.powers.things.length) this.find(0);
      if (this.left === 0) this.timeUp();
    } else if (this.phase === 'goal') {
      for (const m of this.men) {
        m.order = STILL;
        // Whoever was on his back when it went in gets up and joins in.
        if (!m.acting) m.play(m.side === this.last!.side ? 'celebrate' : 'sad', MATCH.goal);
      }
      if (this.since >= MATCH.goal) {
        if (this.golden || (this.left === 0 && this.period >= this.periods && this.score[0] !== this.score[1])) this.finish();
        else if (this.left === 0) this.timeUp();
        else this.lineUp(this.last!.side === 0 && !this.practice ? 1 : 0);
      }
    } else if (this.phase === 'foul') this.freeKick();
    else if (this.phase === 'break') {
      for (const m of this.men) m.order = STILL;
      if (this.since >= MATCH.interval) this.nextPeriod();
    } else if (this.phase === 'spot') this.penaltyStep(dt, order);

    for (const m of this.men) this.challenge(m, dt);
    this.lift(dt);
    this.swing(dt);
    const seen = this.ball;
    for (const m of this.alone ? [this.hero] : this.practice ? this.men.slice(0, 2) : this.men) m.step(dt, this.owner === m, seen);
    this.empty(dt);
    this.keepApart();
    this.moveBall(dt);
    if (this.phase === 'play') {
      this.pickUp();
      this.earlyKick();
    }
  }

  private timeUp(): void {
    // A ball on its way is let finish: the whistle waits for a shot in the air.
    const flying = this.struck?.act === 'shoot' && this.t - this.struck.at < 1.2 && this.ball.z > 0;
    if (flying) return;
    this.swinging = this.lifting = this.early = undefined;
    this.tell('whistle', 1);
    if (this.period < this.periods || (this.score[0] === this.score[1] && !this.golden)) {
      this.tell('period', this.period);
      this.enter('break');
    } else if (this.score[0] === this.score[1]) this.startShootOut();
    else this.finish();
  }

  /** The two sides change ends, and the one that did not kick off last does now. */
  private nextPeriod(): void {
    this.period++;
    this.golden = this.period > this.periods;
    this.left = this.golden ? MATCH.golden : this.seconds;
    this.powers.things = [];
    this.face(this.men[0].way > 0 ? -1 : 1);
    this.lineUp(this.period % 2 ? 0 : 1);
    if (this.golden) this.tell('golden', 1);
  }

  /** Adorninho's side plays that way, and the rivals the other. */
  private face(way: 1 | -1): void {
    for (const m of this.men) m.way = m.side === 0 ? way : way > 0 ? -1 : 1;
  }

  // ------------------------------------------------------------------ penalties

  /** A penalty out of nothing, for whoever wants to see one. */
  penalty(side: 0 | 1): void {
    this.setSpot(side, this.men[side * 2]!);
  }

  private startShootOut(): void {
    this.shootOut = new ShootOut(this.rng() < 0.5 ? 0 : 1);
    this.tell('shootout', 1);
    this.powers.things = [];
    this.nextPenalty();
  }

  private nextPenalty(): void {
    const s = this.shootOut!;
    const side = s.next;
    // They all go to the same goal, so whoever shoots plays to the right.
    this.face(side === 0 ? 1 : -1);
    this.setSpot(side, side === 0 ? this.men[0] : this.men[2 + (s.kicks[1].length % 2)]!);
  }

  /** Everybody to his place: Adorninho takes every penalty of his side, and is in the goal for every one against it. */
  private setSpot(side: 0 | 1, shooter: Man): void {
    const keeper = side === 0 ? this.men[this.men[2].stats.guard >= this.men[3].stats.guard ? 2 : 3]! : this.men[0];
    const line = this.goalFor(shooter);
    const { way } = shooter;
    const aim = shooter === this.hero && !this.auto ? undefined : aimFor(this.rng);
    let wait = 0;
    for (const m of this.men) {
      m.vx = m.vy = m.z = m.vz = 0;
      m.acting = undefined;
      m.order = STILL;
      m.leave = m.wait = m.frozen = 0;
      m.turn = m === keeper ? (way > 0 ? 180 : 0) : way > 0 ? 0 : 180;
      if (m === shooter) [m.x, m.y] = [line - way * (PENALTY.from + PENALTY.runUp), PITCH.mid - (aim ? aim.shown * PENALTY.tell : 0)];
      else if (m === keeper) [m.x, m.y] = [line - way * PENALTY.off, PITCH.mid];
      else [m.x, m.y] = [line - way * PENALTY.others, PITCH.mid + (wait++ ? 34 : -34)];
    }
    Object.assign(this.ball, newBall(line - way * PENALTY.from, PITCH.mid));
    this.ball.net = undefined;
    this.owner = undefined;
    this.struck = this.swinging = this.lifting = this.early = this.asked = this.charged = this.round = undefined;
    this.trying.clear();
    this.spot = { side, shooter, keeper, aim, state: 'ready', at: 0, dive: 0, dived: 0, guess: 0 };
    this.enter('spot');
    this.tell('penalty', side, shooter, undefined, { by: shooter });
  }

  private penaltyStep(dt: number, order: Order): void {
    const s = this.spot!;
    const kick = takeSpot(this, s, dt, order, this.auto);
    if (kick) this.startKick(s.shooter, kick, 'shoot');
    if (s.state !== 'done' || s.at < PENALTY.after) return;
    this.spot = undefined;
    const out = this.shootOut;
    if (!out) {
      // It was in the run of play, and did not go in: whoever kept it out plays on.
      const k = s.keeper;
      k.acting = undefined;
      Object.assign(this.ball, newBall(k.x + k.way * CARRY.lead, k.y));
      this.give(k);
      for (const r of this.rivalsOf(k)) r.wait = Math.max(r.wait, 0.9);
      return this.enter('play');
    }
    if (out.winner === undefined) this.nextPenalty();
    else this.finish();
  }

  /** How a penalty ended. */
  settle(how: 'scored' | 'saved' | 'missed'): void {
    const s = this.spot!;
    s.state = 'done';
    s.at = 0;
    this.shootOut?.took(s.side, how === 'scored');
    if (how === 'saved' && s.keeper === this.hero) this.tally.penaltiesSaved++;
    this.tell(how, s.side, this.ball, undefined, { by: how === 'saved' ? s.keeper : s.shooter });
    if (how === 'scored' && !this.shootOut) {
      this.spot = undefined;
      return this.goal(this.ball.net!);
    }
    for (const m of this.men) if (!m.held || m === s.keeper) m.play((m.side === s.side) === (how === 'scored') ? 'celebrate' : 'sad', PENALTY.after);
  }

  /** Who has won, by goals or by penalties. */
  get winner(): 0 | 1 | undefined {
    const [us, them] = this.score;
    return us > them ? 0 : us < them ? 1 : this.shootOut?.winner;
  }

  private finish(): void {
    if (this.score[0] - this.score[1] >= 2) this.points += MATCH.points.clear;
    for (const m of this.men) {
      m.order = STILL;
      if (this.winner !== undefined) m.play(m.side === this.winner ? 'celebrate' : 'sad', 60);
    }
    this.enter('over');
    this.tell('whistle', 2);
    this.tell('end');
  }

  // ------------------------------------------------------------------ what everybody wants

  private orders(dt: number, order: Order): void {
    this.men.forEach((m, i) => {
      if ((this.alone && i > 0) || (this.practice && i > 1)) return;
      m.order = i === 0 && !this.auto ? order : this.shown ? { ...STILL, shield: this.owner?.side !== m.side } : this.brains[i]!.think(dt);
      const act = m.order.act;
      // It is still his, but it has rolled off a little: he steps after it.
      if (this.owner === m && m.order.mx === 0 && m.order.my === 0 && !m.held && !this.atFeet(m)) {
        const d = Math.max(1, this.toBall(m));
        m.order = { ...m.order, mx: ((this.ball.x - m.x) / d) * 0.8, my: ((this.ball.y - m.y) / d) * 0.8, shield: false };
      }
      // Under a ball he has flicked up he keeps his feet where they are.
      if (this.lifting?.by === m) m.order = { ...STILL, bend: m.order.bend };
      if (!act || m.held) return;
      if (act.do === 'pass' || act.do === 'shoot') this.wantKick(m, act);
      else if (act.do === 'ready') this.ready(m);
      else this.wantBall(m, act.do);
    });
  }

  /** The things on the sand. */
  private find(dt: number): void {
    for (const { thing, by } of this.powers.step(dt, this.men, this.ball)) {
      this.tell(by ? 'take' : 'drop', 1, thing, undefined, { power: thing.kind, by });
      if (by) this.earn(by, 'take');
    }
  }

  /** The second press of a lob is down, and the longer it stays down the further it goes: the pass of the first does not go. */
  private ready(m: Man): void {
    this.late = this.struck?.by === m && this.t - this.struck.at < 0.35;
    if (this.swinging?.by === m && this.swinging.act.do === 'pass') {
      this.swinging = undefined;
      m.acting = undefined;
    }
    if (this.early?.by === m) this.early = undefined;
  }

  private wantKick(m: Man, act: Kick): void {
    // The pass had gone before the second press came: letting go of that one is nothing.
    const late = this.late && m === this.hero;
    if (m === this.hero) this.late = false;
    if (late && act.special) return;
    if (this.lifting?.by === m) return;
    if (this.swinging?.by === m) {
      // The second press beat his foot to the ball.
      if (act.special && !this.swinging.act.special && this.swinging.act.do === act.do) {
        this.swinging = undefined;
        this.begin(m, act);
      }
      return;
    }
    // The second press of a tap that has already gone.
    if (act.special && this.struck?.by === m && this.t - this.struck.at < 0.35) return;
    if (this.owner && this.owner !== m) {
      // His teammate has it: a pass asks for the ball, a shot tells the other to have a go.
      if (this.owner.side === m.side) this.asked = { act: act.do, at: this.t };
      return;
    }
    if (this.canStrike(m, 0)) this.begin(m, act);
    else this.early = { by: m, act, until: this.t + KICK.early };
  }

  /** On the sand only a ball at his feet can be kicked. In the air a leg goes out to it. */
  private canStrike(m: Man, slack: number): boolean {
    return this.toBall(m) < (this.ball.z > KICK.volley ? KICK.far : KICK.reach) - slack && this.ball.z < TOO_HIGH && !this.ball.net;
  }

  /** A press that came before the ball did: he strikes it as it reaches him. */
  private earlyKick(): void {
    const e = this.early;
    if (!e) return;
    if (this.t > e.until || e.by.held || (this.owner && this.owner !== e.by)) this.early = undefined;
    else if (this.canStrike(e.by, this.owner === e.by ? 0 : 5)) {
      this.early = undefined;
      this.begin(e.by, e.act);
    }
  }

  /** A kick begins. The special shot needs the ball in the air: when it is on the sand he flicks it up first. */
  private begin(m: Man, act: Kick): void {
    const b = this.ball;
    if (!act.special || act.do === 'pass' || b.z + b.vz * 0.08 > KICK.volley) return this.startKick(m, act, this.kindOf(act));
    // Running at the goal he volleys it. Standing, or pulling away, it goes over his head.
    const kind = m.order.mx * m.way > 0.3 ? 'volley' : 'bike';
    const { up, in: wait } = KICK.lift[kind];
    b.vx = (m.x + m.vx / PACE.grip + m.way * (kind === 'bike' ? 1 : 9) - b.x) / wait;
    b.vy = (m.y + m.vy / PACE.grip + 1 - b.y) / wait;
    b.vz = up;
    this.owner = undefined;
    m.play('flick');
    this.lifting = { by: m, act, kind, in: wait - SWING[kind].wait };
    this.tell('lift', 1);
  }

  private lift(dt: number): void {
    const l = this.lifting;
    if (!l) return;
    l.in -= dt;
    if (l.by.held || this.owner) this.lifting = undefined;
    else if (l.in <= 0) {
      this.lifting = undefined;
      if (this.canStrike(l.by, 0)) this.startKick(l.by, l.act, l.kind);
    }
  }

  /** The height of the ball picks the kick. */
  kindOf(act: Kick): KickKind {
    const z = this.ball.z + this.ball.vz * 0.08;
    if (z > KICK.over) return act.do === 'shoot' && act.special ? 'bike' : 'head';
    if (z > KICK.volley) return 'volley';
    return act.do === 'pass' ? 'flick' : 'shoot';
  }

  private startKick(m: Man, act: Kick, kind: KickKind): void {
    // Over his head and behind him it goes: he turns his back on the goal first.
    if (kind === 'bike') m.turn = m.way > 0 ? 180 : 0;
    if (kind === 'head' && this.ball.z > 42) m.vz = 95;
    m.play(kind);
    // A tap winds up a little longer, so that a second one can still change it.
    const wait = act.tap ? Math.max(SWING[kind].wait, KICK.windup) : SWING[kind].wait;
    m.acting!.at = Math.max(0, SWING[kind].from + SWING[kind].wait - wait);
    this.swinging = { by: m, act, kind, in: wait };
  }

  private swing(dt: number): void {
    const s = this.swinging;
    if (!s) return;
    s.in -= dt;
    if (s.in > 0) return;
    this.swinging = undefined;
    const theirs = this.owner && this.owner !== s.by;
    if (!theirs && !this.ball.net && this.toBall(s.by) < KICK.far + 3) this.strike(s.by, s.act, s.kind);
  }

  private strike(m: Man, act: Kick, kind: KickKind): void {
    const b = this.ball;
    const { shot, touch } = m.stats;
    this.charged = undefined;
    if (act.do === 'shoot') {
      const shotIn = m.loaded?.shot;
      if (shotIn) {
        this.charged = { shot: shotIn, by: m, at: this.t };
        m.loaded = undefined;
      }
      const line = this.goalFor(m);
      const away = Math.abs(line - b.x);
      const atGoal = kind === 'bike' || m.face === m.way;
      const skill = 1 + (shot - 4) * KICK.perPoint;
      const pace = lerp(KICK.slow, KICK.fast, act.power) * skill * KICK.air[kind === 'flick' ? 'shoot' : kind] * (shotIn ? POWER[shotIn].pace : 1);
      const stray = either(this.rng) * KICK.stray * Math.max(0.2, 1 + (4 - shot) * 0.2) * (0.5 + act.power) * clamp(away / 150, 0.5, 2) * (m.side === 1 ? this.level.stray : 1) * (act.special ? KICK.wild : 1) * (this.spot ? PENALTY.stray : 1);
      const dx = atGoal ? line - b.x : m.face * 200;
      const dy = atGoal ? PITCH.mid + act.tilt * 15 + stray - b.y : act.tilt * 60 + stray;
      const far = Math.hypot(dx, dy);
      const time = far / pace;
      const height = lerp(KICK.low, KICK.high, act.power ** 1.6);
      b.vx = (dx / far) * pace;
      b.vy = (dy / far) * pace;
      b.vz = clamp((height - b.z + 0.5 * BALL.gravity * time * time) / time, -120, KICK.steepest);
    } else {
      const mate = this.mateOf(m);
      const lob = act.special;
      const share = passShare(act.power);
      const reach = passReach(act.power);
      const pace = lerp(PASS.soft, PASS.hard, share) / (lob ? PASS.lob.slower : 1);
      const [least, most] = lob ? [PASS.lob.shortest, PASS.lob.longest] : [PASS.shortest, PASS.longest];
      // Where he will be, and how much further than that it was held for.
      const soon = clamp(Math.min(reach, Math.hypot(mate.x - b.x, mate.y - b.y)) / pace, least, most);
      const [hx, hy] = [mate.x + mate.vx * soon * 0.85 - b.x, mate.y + mate.vy * soon * 0.7 - b.y];
      const far = Math.max(1, Math.hypot(hx, hy));
      const beyond = clamp(reach - Math.max(far, PASS.near), 0, PASS.ahead);
      const part = Math.min(1, reach / far);
      const stray = PASS.stray * Math.max(0.2, 1 + (4 - touch) * 0.25) * part;
      const tx = clamp(b.x + hx * part + m.way * beyond + either(this.rng) * stray, 16, PITCH.length - 16);
      const ty = clamp(b.y + hy * part + act.tilt * 22 + either(this.rng) * stray, PITCH.top, PITCH.bottom - 12);
      // A soft one lands on the way and rolls to him.
      const way = lob ? 1 : lerp(PASS.lands, 1, share);
      const time = clamp((Math.hypot(tx - b.x, ty - b.y) * way) / pace, least, most);
      b.vx = ((tx - b.x) * way) / time;
      b.vy = ((ty - b.y) * way) / time;
      b.vz = ((lob ? lerp(PASS.lob.low, PASS.lob.arrive, share) : PASS.arrive * Math.min(1, share * 4)) - b.z + 0.5 * BALL.gravity * time * time) / time;
    }
    this.owner = undefined;
    m.leave = CARRY.after;
    this.struck = { by: m, kind, at: this.t, act: act.do };
    this.earn(m, act.special && act.do === 'pass' ? 'lob' : kind === 'bike' ? 'bike' : act.special ? 'volley' : kind === 'volley' || kind === 'head' ? 'air' : act.do);
    this.asked = undefined;
    this.tally.kick(m, act.do, this.t);
    this.tell('kick', act.do === 'shoot' ? act.power : 0.1 + 0.2 * passShare(act.power), b, kind);
    if (this.charged) this.tell('charged', 1, b, kind, { shot: this.charged.shot, by: m });
  }

  // ------------------------------------------------------------------ taking it off somebody

  private wantBall(m: Man, act: 'poke' | 'slide'): void {
    if (m.wait > 0 || this.trying.has(m) || this.owner?.side === m.side) return;
    const b = this.ball;
    const far = Math.max(1, this.toBall(m));
    // He goes for the ball when it is near and not behind him, and straight on when it is not.
    const ahead = (b.x - m.x) * m.face > -10 && far < 75;
    const [dx, dy] = ahead ? [(b.x - m.x) / far, (b.y - m.y) / far] : [m.face, 0];
    // A hard shot coming at him: he throws himself in front of it.
    const incoming = !this.owner && this.struck?.act === 'shoot' && this.struck.by.side !== m.side && (b.vx > 0) === m.way < 0 && speedOf(b) > 140;
    if (incoming && far < 120) return this.dive(m);
    this.earn(m, 'try');
    this.trying.set(m, { act, at: 0, done: false, dx, dy });
    if (act === 'poke') {
      m.play('poke');
      const was = m.speed;
      m.vx += dx * STEAL.poke.lunge;
      m.vy += dy * STEAL.poke.lunge * 0.7;
      // From a stand it is a lunge. On the run it gives him no more speed than he has.
      const over = m.speed / Math.max(was, STEAL.poke.lunge);
      if (over > 1) [m.vx, m.vy] = [m.vx / over, m.vy / over];
      m.wait = STEAL.poke.wait;
    } else {
      m.play('tackle', 0.24);
      m.turn = dx >= 0 ? 0 : 180;
      m.vx = dx * STEAL.slide.speed;
      m.vy = dy * STEAL.slide.speed * 0.7;
      m.wait = STEAL.slide.wait;
      this.tell('slide', 1, m);
    }
  }

  /** Whoever is back throws himself at a shot. */
  dive(m: Man): void {
    if (m.held) return;
    m.play('save', 0.3);
    const dy = this.ball.y - m.y;
    m.vy = clamp(dy * 3.2, -95, 95);
    m.vx = 0;
    m.turn = m.way > 0 ? 0 : 180;
    m.wait = 0.6;
  }

  private challenge(m: Man, dt: number): void {
    const c = this.trying.get(m);
    if (!c) return;
    c.at += dt;
    const b = this.ball;
    const extra = (m.stats.steal - 4) * STEAL.perPoint;
    const victim = this.owner && this.owner.side !== m.side ? this.owner : undefined;
    if (c.act === 'poke') {
      if (c.at < STEAL.poke.at) return;
      this.trying.delete(m);
      const near = Math.hypot(b.x - m.x - c.dx * 6, b.y - m.y - c.dy * 4) < STEAL.poke.reach + extra && b.z < 20;
      if (!near || b.net || this.phase !== 'play') return;
      const between = victim?.order.shield && Math.hypot(victim.x - m.x, victim.y - m.y) < this.toBall(m) + 6;
      if (between && this.rng() > STEAL.shielded) return;
      // Whoever has only just won it is not robbed in the same breath.
      if (victim && this.t - this.ownedSince < STEAL.breath) return;
      this.win(m, victim, 0.55 + m.stats.steal * 0.07);
      return;
    }
    const s = STEAL.slide;
    if (c.at > s.until) {
      m.vx *= Math.exp(-7 * dt);
      m.vy *= Math.exp(-7 * dt);
      if (!m.held) this.trying.delete(m);
      return;
    }
    if (c.done || c.at < s.from || this.phase !== 'play') return;
    if (!b.net && this.toBall(m) < s.reach + extra && b.z < 18) {
      c.done = true;
      if (m === this.hero && victim) this.tally.slides++;
      if (victim && Math.hypot(victim.x - m.x, victim.y - m.y) < 18) victim.play('fall', 0.15);
      this.win(m, victim, 0.25);
      return;
    }
    const hit = this.rivalsOf(m).find((r) => !r.held && r === victim && Math.hypot(r.x - m.x, (r.y - m.y) * 1.3) < STEAL.body);
    if (hit) {
      c.done = true;
      this.foul(hit);
    }
  }

  /** The ball is off the one who had it: at the winner's feet, or knocked loose. */
  private win(m: Man, victim: Man | undefined, keeps: number): void {
    const b = this.ball;
    if (victim) victim.leave = 0.5;
    this.swinging = this.swinging?.by === m ? this.swinging : undefined;
    this.tell('steal', 1);
    this.earn(m, 'steal');
    if (!m.held && this.rng() < keeps) {
      this.give(m);
      b.vx = m.face * 45;
      b.vy *= 0.3;
      b.vz = 40;
      return;
    }
    this.owner = undefined;
    const up = m.held ? 1 : 0.7;
    b.vx = m.face * STEAL.clear * (0.7 + this.rng() * 0.6);
    b.vy = either(this.rng) * 45;
    b.vz = 110 * up;
    this.struck = undefined;
  }

  private foul(hurt: Man): void {
    this.hurt = hurt;
    hurt.play('fall', 0.7);
    this.owner = undefined;
    this.swinging = this.lifting = this.early = this.charged = undefined;
    this.enter('foul');
    this.tell('fall', 1, hurt);
    this.tell('whistle', 1);
  }

  /** The one who was brought down takes it, and the others give him room. */
  private freeKick(): void {
    const h = this.hurt!;
    // Brought down in front of the goal he was playing at: that is a penalty.
    const box = (this.goalFor(h) - h.x) * h.way < PITCH.area;
    if (box && this.since >= MATCH.foul) return this.setSpot(h.side, h.side === 0 ? this.hero : h);
    for (const m of this.men) {
      const near = Math.hypot(m.x - h.x, m.y - h.y) < MATCH.room;
      m.order = m.side !== h.side && near && !m.held ? { ...STILL, mx: Math.sign(m.x - h.x) || -m.way, my: 0 } : STILL;
    }
    this.ball.vx *= 0.9;
    this.ball.vy *= 0.9;
    if (this.since < MATCH.foul) return;
    h.acting = undefined;
    h.turn = h.way > 0 ? 0 : 180;
    Object.assign(this.ball, { x: h.x + h.way * CARRY.lead, y: h.y, z: 0, vx: 0, vy: 0, vz: 0, afloat: false });
    this.give(h);
    for (const r of this.rivalsOf(h)) r.wait = Math.max(r.wait, 0.9);
    this.enter('play');
  }

  // ------------------------------------------------------------------ the ball

  private give(m: Man): void {
    this.owner = m;
    this.tally.got(m, this.t);
    this.ownedSince = this.t;
    this.phaseT = 1;
    this.touches = 0;
    this.heading = [0, 0];
    this.lifting = this.charged = this.round = undefined;
    this.early = this.early?.by === m ? this.early : undefined;
  }

  private moveBall(dt: number): void {
    const b = this.ball;
    const s = this.struck;
    if (!this.owner && s && this.t - s.at < KICK.bend && s.by.order.bend) b.vy += s.by.order.bend * KICK.curl * dt;
    for (const e of stepBall(b, dt, this.t, this.rng)) {
      this.tell(e.what, e.hard);
      if (e.what === 'board') this.tally.board = this.t;
    }
    const c = this.charged;
    if (c && !b.net && (this.t - c.at > POWER[c.shot].lasts || speedOf(b) < POWER.dead)) this.charged = undefined;
    if (b.net && this.phase === 'play') return this.goal(b.net);
    this.tally.ball(this, dt);
    if (this.owner) this.carry(this.owner, dt);
  }

  /**
   * With the ball. Only a foot moves it: he touches it when his toe gets to it, a step at a time,
   * just hard enough for the other foot to find it a step later. Between touches the sand has it.
   * To turn he takes it with him, with the inside of his foot or rolling it back under his sole,
   * and to stand he puts his foot on it. Out of reach of his feet he can only run after it.
   */
  private carry(o: Man, dt: number): void {
    const b = this.ball;
    this.phaseT += dt;
    if (o.held && o.acting?.move !== 'bike' && o.acting?.move !== 'head') {
      this.owner = undefined;
      return;
    }
    if (this.toBall(o) > CARRY.lose) {
      this.owner = undefined;
      return;
    }
    if (this.swinging?.by === o || !this.atFeet(o)) {
      this.round = undefined;
      return;
    }
    const { mx, my, sprint } = o.order;
    if (mx === 0 && my === 0) {
      this.round = undefined;
      return this.stand(o);
    }
    const pace = (sprint ? PACE.sprint : PACE.jog) * o.legs;
    const long = Math.max(1, Math.hypot(mx, my));
    const wx = (mx / long) * pace;
    const wy = (my / long) * pace * (PACE.lane / PACE.jog);
    const v = Math.max(1, Math.hypot(wx, wy));
    const [ux, uy] = [wx / v, wy / v];
    // Where the ball is off to, next to where he wants to go.
    const [hx, hy] = this.heading;
    const off = hx || hy ? (Math.acos(clamp(ux * hx + uy * hy, -1, 1)) * 180) / Math.PI : 0;
    const gap = (b.x - o.x) * ux + (b.y - o.y) * uy;
    const [tx, ty] = toe(o, ux, uy, CARRY.lead);
    // From a stand the ball may lie on any side of him, and then the first touch is a turn as well.
    const behind = gap < -2 && !this.round;
    const turning = off > CARRY.bend || behind;
    const meets = gap <= tx * ux + ty * uy + 1;
    const move = off > CARRY.back || behind ? 'drag' : off > CARRY.cut ? 'cut' : undefined;
    if (this.round && (!move || this.phaseT < CARRY.least)) {
      // He goes on turning, and the foot on the ball goes with him.
      if (!move) this.heading = [this.round.ux, this.round.uy] = [ux, uy];
      return this.takeRound(o, dt);
    }
    // A turn cannot wait for the next step: the ball he has just touched on would get away from him.
    if (!turning && (this.phaseT < CARRY.least || !meets)) return;
    const step = ((sprint ? MOVES.dash : MOVES.carry).ms * 4) / 1000;
    if (turning) {
      if (move) o.play(move);
      this.round = { ux, uy, left: CARRY.round[move ?? 'bend'] };
      this.heading = [ux, uy];
      this.phaseT = 0;
    } else this.touch(o, wx, wy, ux, uy, step, CARRY.lead);
    this.touches++;
    // The foot that meets it, on the frame where its toe is out.
    o.clock = (TOE[this.touches % 2]! * (sprint ? MOVES.dash : MOVES.carry).ms) / 1000;
    this.tell('touch', move ? 1 : 0.7);
  }

  /** His foot stays on the ball all the way round, so it goes where the foot does and at the foot's pace. */
  private takeRound(o: Man, dt: number): void {
    const r = this.round!;
    const b = this.ball;
    const [tx, ty] = toe(o, r.ux, r.uy, CARRY.lead);
    const left = Math.max(r.left, dt);
    b.vx = (o.x + o.vx * left + tx - b.x) / left;
    b.vy = (o.y + o.vy * left + ty - b.y) / left;
    b.vz = 0;
    r.left -= dt;
    if (r.left <= 0) this.round = undefined;
  }

  /** Whether a foot is on the ball right now, taking it round a turn. */
  get turning(): boolean {
    return !!this.round;
  }

  /** Whether a foot of his gets to the ball. */
  private atFeet(o: Man): boolean {
    return Math.hypot(this.ball.x - o.x, (this.ball.y - o.y) / CARRY.flat) < CARRY.reach && this.ball.z < CARRY.foot;
  }

  /** A foot sends the ball to where he will want it in `time` seconds: `lead` ahead of him on his way at (wx, wy). */
  private touch(o: Man, wx: number, wy: number, ux: number, uy: number, time: number, lead: number): void {
    const b = this.ball;
    // He does not reach his speed at once, nor lose it.
    const late = (1 - Math.exp(-PACE.grip * time)) / PACE.grip;
    const [tx, ty] = toe(o, ux, uy, lead);
    const x = clamp(o.x + wx * time + (o.vx - wx) * late, -PITCH.margin + 12, PITCH.length + PITCH.margin - 12) + tx;
    const y = clamp(o.y + wy * time + (o.vy - wy) * late, PITCH.top, PITCH.bottom) + ty;
    const hop = Math.max(0, CARRY.hop - b.z * 12);
    const far = travel(hop, time);
    b.vx = (x - b.x) / far;
    b.vy = (y - b.y) / far;
    b.vz = hop;
    this.heading = [ux, uy];
    this.phaseT = 0;
  }

  /** He stops, or has only just brought it down: his foot goes on it, and it lies still. */
  private stand(o: Man): void {
    const b = this.ball;
    const [dx, dy] = [b.x - o.x, (b.y - o.y) / CARRY.flat];
    const d = Math.hypot(dx, dy);
    const [ux, uy] = d > 1 ? [dx / d, dy / d] : [o.face, 0];
    const [tx, ty] = toe(o, ux, uy, CARRY.rest);
    const still = speedOf(b) < 14 && o.speed < 8;
    if (still && Math.hypot(b.x - o.x - tx, b.y - o.y - ty) < 3.5) {
      if (b.z < 1) b.vx = b.vy = 0;
      this.heading = [ux, uy];
      return;
    }
    if (this.phaseT < (speedOf(b) > 40 ? CARRY.least : CARRY.settle)) return;
    this.touch(o, 0, 0, ux, uy, CARRY.settle, CARRY.rest);
    b.vz = 0;
    if (!o.acting && speedOf(b) > 40) o.play('trap');
    this.tell('touch', 0.4);
  }

  /** A loose ball belongs to the first who can bring it down. */
  private pickUp(): void {
    const b = this.ball;
    if (this.owner || b.net) return;
    // A ball he has flicked up for himself is not his teammate's to take.
    const busy = this.lifting?.by;
    const near = this.men.filter((m) => m.leave <= 0 && !(busy && busy !== m && busy.side === m.side) && (!m.held || m.acting?.move === 'save')).toSorted((p, q) => this.toBall(p) - this.toBall(q));
    for (const m of near) {
      const saving = m.acting?.move === 'save';
      const { touch, guard } = m.stats;
      const reach = saving ? 13 + guard * 2.4 : CARRY.take + (this.struck?.act === 'pass' && this.struck.by.side === m.side ? 4 : 0);
      if (this.toBall(m) > reach) return;
      if (b.z > (saving ? GOAL.tall : CARRY.chest)) continue;
      if (this.swinging?.by === m || this.lifting?.by === m || this.early?.by === m) return;
      const c = this.charged;
      if (c) {
        // His own side gets out of its way. Nobody else stops a meteor, and stopping the frozen one has its price.
        if (m.side === c.by.side || m.leave > 0) continue;
        if (c.shot === 'meteor') {
          m.play('fall', POWER.meteor.down);
          m.vx = Math.sign(b.vx) * 80;
          m.leave = 0.8;
          b.vx *= POWER.meteor.through;
          b.vy *= POWER.meteor.through;
          this.tell('burn', 1, m);
          continue;
        }
        m.freeze(POWER.frost.still);
        this.tell('freeze', 1, m);
      }
      const speed = speedOf(b);
      if (c || saving || speed > CARRY.hot + (touch - 4) * CARRY.hotPerPoint) {
        // Too hot to hold: it comes off him.
        this.tell('block', speed);
        if (saving) this.earn(m, 'save');
        b.vx = -b.vx * 0.22;
        b.vy = either(this.rng) * 60;
        b.vz = 70 + this.rng() * 60;
        m.leave = 0.22;
        this.struck = this.charged = undefined;
        return;
      }
      if (b.z > CARRY.foot) {
        if (!m.acting) m.play('chest');
        b.vx = m.vx * 0.7 + m.face * 14;
        b.vy = m.vy * 0.7;
        b.vz = Math.min(b.vz, 20);
      } else {
        // The foot takes most of it, and what is left goes on in front of him.
        b.vx = m.vx * 0.8 + b.vx * 0.12;
        b.vy = m.vy * 0.8 + b.vy * 0.12;
        b.vz = Math.min(Math.abs(b.vz) * 0.3, 35);
      }
      this.give(m);
      if (!m.acting && m.speed < PACE.jog * 0.6) m.play('trap');
      this.tell('touch', 0.6);
      return;
    }
  }

  private goal(net: 'left' | 'right'): void {
    const side: 0 | 1 = (net === 'right') === this.men[0].way > 0 ? 0 : 1;
    const by = this.struck?.by ?? this.owner ?? this.men.filter((m) => m.side === side).toSorted((p, q) => this.toBall(p) - this.toBall(q))[0]!;
    const kind = this.struck?.kind ?? 'shoot';
    this.last = { side, by, kind, own: by.side !== side, shot: this.charged?.shot };
    this.score[side]++;
    this.tally.goal(this);
    if (by.side === side) this.earn(by, 'goal');
    if (side === 0) this.points += MATCH.points.goal + (kind === 'volley' || kind === 'head' || kind === 'bike' ? MATCH.points.air : 0);
    this.owner = undefined;
    this.swinging = this.lifting = this.early = undefined;
    for (const m of this.men) if (!m.held) m.play(m.side === side ? 'celebrate' : 'sad', MATCH.goal);
    this.enter('goal');
    this.tell('goal', side === 0 ? 1 : 0);
  }

  /** Two people cannot stand on the same sand. */
  private keepApart(): void {
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const [p, q] = [this.men[i]!, this.men[j]!];
        const dx = q.x - p.x;
        const dy = (q.y - p.y) * 1.5;
        const d = Math.hypot(dx, dy);
        if (d >= APART) continue;
        const push = (APART - d) * 0.25;
        const [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [1, 0];
        p.x -= ux * push;
        p.y -= uy * push * 0.7;
        q.x += ux * push;
        q.y += uy * push * 0.7;
      }
    }
  }
}
