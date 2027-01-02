import { GOAL, KICK, PASS, PITCH, RIVALS, STYLES, type Style } from '../tuning';
import { landing, speedOf } from './ball';
import type { Act, Man, Order } from './man';
import type { Match } from './match';
import { passPower } from './pass';
import { clamp, either, lerp } from './rng';

/** With a special ball in his boot anybody has a go from here. */
const PLAIN_LOADED = STYLES.plain.from * 1.5;

/**
 * How everybody but Adorninho decides. It is simple on purpose: carry it at the goal, shoot from
 * near, pass under pressure; one goes to the ball and the other minds the goal.
 *
 * Nobody sees everything at once. A brain looks up every `RIVALS.think` seconds and lives with
 * what it saw until the next time.
 */
export class Brain {
  private readonly style: Style;
  private until = 0;
  private plan: { x: number; y: number; sprint: boolean; shield: boolean } = { x: 0, y: 0, sprint: false, shield: false };
  private act?: Act;
  private lane = 0;
  private laneFor = 0;
  private held = 0;
  /** Seconds before he tries for the ball again. */
  private tired = 0;

  constructor(
    private readonly match: Match,
    private readonly me: Man,
  ) {
    this.style = match.styleOf(me);
  }

  think(dt: number): Order {
    this.until -= dt;
    this.laneFor -= dt;
    this.tired -= dt;
    if (this.laneFor <= 0) {
      this.lane = either(this.match.rng);
      this.laneFor = 1.2 + this.match.rng() * 1.6;
    }
    this.act = undefined;
    this.held = this.match.owner === this.me ? this.held + dt : 0;
    if (this.until <= 0) {
      this.until = (this.me.side === 1 ? this.match.level.think : RIVALS.think) * (0.8 + this.match.rng() * 0.4);
      this.decide();
    }
    return this.go();
  }

  /** Legs toward the plan. */
  private go(): Order {
    const { me, plan } = this;
    const dx = plan.x - me.x;
    const dy = plan.y - me.y;
    const near = Math.hypot(dx, dy) < 5;
    const ease = me.side === 1 ? this.match.level.effort : 1;
    const k = near ? 0 : Math.min(1, Math.hypot(dx, dy) / 14) * ease;
    const d = Math.max(1, Math.hypot(dx, dy));
    let [ux, uy] = [dx / d, dy / d];
    // Round a crab or a jellyfish, by the side he is already on.
    const bad = this.match.powers.inTheWay(me, ux, uy);
    if (bad) {
      const s = (bad.y - me.y) * ux - (bad.x - me.x) * uy > 0 ? 1 : -1;
      [ux, uy] = [(ux + uy * s) * Math.SQRT1_2, (uy - ux * s) * Math.SQRT1_2];
    }
    return { mx: ux * k, my: clamp(uy * k * 1.3, -1, 1), sprint: plan.sprint && !near, shield: plan.shield, bend: 0, act: this.act };
  }

  private to(x: number, y: number, sprint = false, shield = false): void {
    this.plan = { x: clamp(x, -32, PITCH.length + 32), y: clamp(y, PITCH.top + 4, PITCH.bottom), sprint, shield };
  }

  private decide(): void {
    const { match: m, me } = this;
    const { fetch, greedy } = this.style;
    // Something good lies near, and the ball is not his to worry about: he fetches it. Some never worry, and take the ball along.
    const busy = m.owner === me && Math.abs(m.goalFor(me) - me.x) < this.style.from;
    const good = ((greedy && !busy) || (m.owner !== me && (m.owner?.side === me.side || !this.mine()))) && !this.shotComing() ? m.powers.near(me, fetch) : undefined;
    if (good) this.to(good.x, good.y, true);
    else if (m.owner === me) this.withBall();
    else if (m.owner?.side === me.side) this.support(m.owner);
    else if (this.shotComing()) this.stopShot();
    else if (this.mine()) this.chase();
    else this.guard();
  }

  // ------------------------------------------------------------------ with the ball

  private withBall(): void {
    const { match: m, me } = this;
    const line = m.goalFor(me);
    const away = Math.abs(line - me.x);
    const mate = m.mateOf(me);
    const nearest = Math.min(...m.rivalsOf(me).map((r) => Math.hypot(r.x - me.x, r.y - me.y)));
    const ahead = m.rivalsOf(me).filter((r) => (r.x - me.x) * me.way > 0 && (r.x - me.x) * me.way < 70 && Math.abs(r.y - me.y) < 26);
    const asked = m.asked && m.t - m.asked.at < 1 ? m.asked.act : undefined;
    // With a special ball in his boot he does not wait to get near.
    const { style } = this;
    const from = Math.max(style.from, me.loaded ? PLAIN_LOADED : 0);
    const ripe = me.face === me.way && this.held > 0.25;

    if (me.side === 0 && asked === 'pass') this.act = { do: 'pass', power: this.passTo(mate, Math.abs(mate.x - me.x) > 150), tilt: 0 };
    else if (ripe && (asked === 'shoot' || (away < from && m.rng() < lerp(0.6, 0.16, away / from) * style.eager))) {
      const power = clamp(0.35 + away / 360 + style.hard + either(m.rng) * 0.2, 0.2, 0.95);
      const gap = this.openCorner();
      this.act = { do: 'shoot', power, tilt: gap, special: this.likely(style.trick) };
    } else if (ripe && (nearest < 34 || style.free > 0) && this.isOpen(mate) && m.rng() < (nearest < 34 ? style.pass : style.free)) {
      this.act = { do: 'pass', power: this.passTo(mate, m.rng() < 0.3), tilt: 0, special: this.likely(style.lob) };
    }
    // Round whoever stands in the way, and in toward the goal as it gets near.
    let y = lerp(PITCH.mid, PITCH.mid + this.lane * style.weave, clamp((away - 60) / 160, 0, 1));
    const block = ahead[0];
    if (block) y = me.y + (block.y > me.y || (block.y === me.y && this.lane > 0) ? -36 : 36);
    this.to(me.x + me.way * 60, y, !block && nearest > 60 && away > 200 && m.rng() < 0.5);
  }

  /** How long to hold a pass for it to get to him, or into the space ahead of him. */
  private passTo(mate: Man, long: boolean): number {
    const [dx, dy] = [mate.x - this.me.x, mate.y - this.me.y];
    const far = Math.max(1, Math.hypot(dx, dy));
    // He will not be where he is now when it comes down.
    return passPower(far + Math.max(0, (mate.vx * dx + mate.vy * dy) / far) * 0.7 + (long ? PASS.ahead : 10));
  }

  /** A throw of the dice only for whoever might do it, so that the others play as they always have. */
  private likely(chance: number): boolean {
    return chance > 0 && this.match.rng() < chance;
  }

  /** Which side of the goal has more room, from -1 to 1. */
  private openCorner(): number {
    const { match: m, me } = this;
    const line = m.goalFor(me);
    const last = m.rivalsOf(me).toSorted((p, q) => Math.abs(p.x - line) - Math.abs(q.x - line))[0]!;
    return last.y > PITCH.mid ? -0.9 : 0.9;
  }

  private isOpen(who: Man): boolean {
    return this.match.rivalsOf(who).every((r) => Math.hypot(r.x - who.x, r.y - who.y) > 30);
  }

  // ------------------------------------------------------------------ without it

  /** A teammate has it: ahead of him and in the other lane, to be found. */
  private support(owner: Man): void {
    const { match: m, me } = this;
    const line = m.goalFor(me);
    const { ahead } = this.style;
    const x = owner.x + me.way * (ahead + this.lane * 22);
    // Whoever stays behind does not go past the middle either.
    const limit = ahead < 0 ? PITCH.length / 2 - me.way * 50 : line - me.way * 58;
    const y = owner.y > PITCH.mid ? PITCH.mid - 30 + this.lane * 12 : PITCH.mid + 30 + this.lane * 12;
    this.to(me.way > 0 ? Math.min(x, limit) : Math.max(x, limit), y, (x - me.x) * me.way > 50);
  }

  private shotComing(): boolean {
    const { match: m, me } = this;
    const s = m.struck;
    if (!s || s.act !== 'shoot' || s.by.side === me.side || m.owner) return false;
    const home = m.homeOf(me);
    return speedOf(m.ball) > 90 && m.ball.vx * me.way < 0 && Math.abs(me.x - home) < Math.abs(m.ball.x - home) + 4;
  }

  private stopShot(): void {
    const { match: m, me } = this;
    const b = m.ball;
    const time = (me.x - b.x) / (b.vx || 1);
    const y = b.y + b.vy * Math.max(0, time);
    this.to(me.x, y, true);
    // How soon he sees it, and whether he sees it at all, is his GUARD.
    if (time < 0.34 + me.stats.guard * 0.03 && Math.abs(y - me.y) > 5 && m.rng() < 0.3 + me.stats.guard * 0.12) m.dive(me);
  }

  /** Whether the ball is his to go to, or his teammate's. */
  private mine(): boolean {
    const { match: m, me } = this;
    const mate = m.mateOf(me);
    const at = m.owner ? m.ball : landing(m.ball);
    const cost = (p: Man): number => Math.hypot(at.x - p.x, at.y - p.y) / p.legs + (m.struck?.by === p && m.struck.act === 'pass' ? 60 : 0) + (p.held ? 40 : 0) - m.styleOf(p).keen / p.legs;
    if (m.struck?.act === 'pass' && m.struck.by === mate) return true;
    // Next to Adorninho he leaves the ball that is clearly the other's.
    return cost(me) < cost(mate) + (me === m.men[1] ? -8 : 0);
  }

  private chase(): void {
    const { match: m, me } = this;
    const b = m.ball;
    const owner = m.owner;
    if (!owner) {
      const at = landing(b);
      this.to(at.x - me.way * 3, at.y, true);
      const high = b.z > KICK.volley && m.toBall(me) < 40;
      const away = Math.abs(m.goalFor(me) - me.x);
      if (high && me.leave <= 0 && away < 190 && m.rng() < 0.4) this.act = { do: 'shoot', power: 0.45 + m.rng() * 0.35, tilt: this.openCorner(), special: m.rng() < 0.6 };
      return;
    }
    // Goal side of the ball, then in.
    const far = m.toBall(me);
    const home = m.homeOf(me);
    this.to(b.x + Math.sign(home - b.x) * (far > 50 ? 16 : 5), b.y, far > 70);
    if (me.wait > 0 || this.tired > 0) return;
    const [lo, hi] = me.side === 1 ? m.level.tries : RIVALS.tries;
    if (far < 25) {
      this.act = { do: 'poke' };
      this.rest(lo, hi);
    } else if (far < 46 && far > 26 && m.rng() < this.style.slide) {
      this.act = { do: 'slide' };
      this.rest(lo, hi);
    }
  }

  private rest(lo: number, hi: number): void {
    this.tired = (lo + this.match.rng() * (hi - lo)) * this.style.rest - this.me.stats.steal * 0.08;
  }

  /** Between the ball and the goal, nearer the goal the nearer the ball is. */
  private guard(): void {
    const { match: m, me } = this;
    const home = m.homeOf(me);
    const b = m.ball;
    const out = clamp(Math.abs(b.x - home) * this.style.out, 24, this.style.most);
    const y = PITCH.mid + (b.y - PITCH.mid) * clamp(1.1 - out / 260, 0.35, 0.8);
    this.to(home + me.way * out, clamp(y, GOAL.from - 6, GOAL.to + 6), Math.abs(me.x - (home + me.way * out)) > 60);
  }
}
