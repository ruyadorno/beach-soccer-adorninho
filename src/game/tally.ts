import { STICKER } from '../tuning';
import type { Man } from './man';
import type { KickKind, Match } from './match';
import type { Shot } from './powers';

/** One goal of Adorninho's side, as the album and the count at the end want to know it. */
export interface Goal {
  by: 'hero' | 'mate' | 'own';
  kind: KickKind;
  shot?: Shot;
  /** It came off a board on its way. */
  board: boolean;
  /** Adorninho's pass was the last thing before it. */
  assist: boolean;
  /** His power bar was full. */
  fired: boolean;
  /** In the last seconds of the last period, or the golden goal. */
  late: boolean;
  period: number;
}

/** What Adorninho and his side did in one match. */
export class Tally {
  goals: Goal[] = [];
  steals = 0;
  slides = 0;
  saves = 0;
  passes = 0;
  things = 0;
  penaltiesSaved = 0;
  /** The most goals they were behind by. */
  behind = 0;
  /** He scored with a ball the sea had just given back. */
  wave = false;
  private gift = -99;
  /** When the ball last came off a board. */
  board = -9;
  private pass = -9;
  private afloat = -9;

  saved() {
    const { goals, steals, slides, saves, passes, things, penaltiesSaved, behind, wave } = this;
    return { goals: [...goals], steals, slides, saves, passes, things, penaltiesSaved, behind, wave };
  }

  restore(s: ReturnType<Tally['saved']>): void {
    Object.assign(this, s, { goals: [...s.goals] });
  }

  did(what: string): void {
    if (what === 'steal') this.steals++;
    else if (what === 'save') this.saves++;
    else if (what === 'take') this.things++;
    else if (what === 'pass' || what === 'lob') this.passes++;
  }

  kick(by: Man, act: 'pass' | 'shoot', t: number): void {
    if (by.side === 0 && act === 'pass' && by.who.id === 'adorninho') this.pass = t;
    if (act === 'shoot') this.board = -9;
  }

  got(by: Man, t: number): void {
    if (by.who.id === 'adorninho' && t - this.afloat < STICKER.wave) this.gift = t;
    // A pass that a rival gets hold of is nobody's assist.
    if (by.side === 1 || by.who.id === 'adorninho') this.pass = -9;
    this.board = -9;
  }

  ball(m: Match, dt: number): void {
    if (m.ball.afloat && dt > 0) this.afloat = m.t;
  }

  goal(m: Match): void {
    const last = m.last!;
    this.behind = Math.max(this.behind, m.score[1] - m.score[0]);
    if (last.side !== 0) return;
    const hero = last.by === m.hero;
    if (hero && m.t - this.gift < STICKER.gift) this.wave = true;
    this.goals.push({
      by: last.own ? 'own' : hero ? 'hero' : 'mate',
      kind: last.kind,
      shot: last.shot,
      board: m.t - this.board < STICKER.board,
      assist: !hero && !last.own && m.t - this.pass < STICKER.assist,
      fired: m.fired,
      period: m.period,
      late: m.golden || (m.lastPeriod && m.left <= STICKER.late),
    });
  }

  get mine(): Goal[] {
    return this.goals.filter((g) => g.by === 'hero');
  }
}
