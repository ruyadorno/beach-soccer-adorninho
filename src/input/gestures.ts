import { type Order } from '../game/man';
import { GESTURE, KICK } from '../tuning';
import type { Intent } from './intents';

/** What the gestures need to know of the match. */
export interface Scene {
  /** A double tap is a kick, and not a challenge. */
  attacking: boolean;
  /** Which way Adorninho looks along the pitch. */
  face: 1 | -1;
}

/** A kick being held for power, from 0 to 1, for the bar over his head. */
export interface Charge {
  act: 'pass' | 'shoot';
  power: number;
}

/**
 * The three buttons on the pitch.
 *
 * - Blue: a tap sets him jogging the way he faces and he keeps going; held, he sprints; twice, he
 *   turns round.
 * - Yellow and green: a step toward the sea or the stand, or a drift while held. Twice, the
 *   second press is the action: pass or slide on yellow, shot or poke on green.
 * - Yellow and green together: he stops, and shields the ball for as long as they are down.
 *
 * The first press always moves him at once. Nothing waits to see whether a second one is coming.
 */
export class Gestures {
  charge?: Charge;
  /** Doubles heard so far, for the numbers a play test wants. */
  readonly heard = { turn: 0, pass: 0, shoot: 0, poke: 0, slide: 0 };
  private now = 0;
  private running = false;
  private way: 1 | -1 = 1;
  private readonly down: Record<Intent, number | undefined> = { run: undefined, sea: undefined, stand: undefined };
  private readonly last: Record<Intent, number> = { run: -9, sea: -9, stand: -9 };
  private stepTo = 0;
  private stepUntil = 0;
  /** The button whose second press is an action: it does not steer until it is let go. */
  private busy?: Intent;
  private stopped = false;
  private act: Order['act'];
  private drift = { way: 0, since: 0 };

  /** A kick-off or a free kick: he stands, facing the way he plays. */
  reset(way: 1 | -1): void {
    this.running = false;
    this.way = way;
    this.charge = undefined;
    this.busy = undefined;
    this.act = undefined;
    this.stepUntil = 0;
    this.stopped = false;
    for (const k of ['run', 'sea', 'stand'] as const) this.last[k] = -9;
    // A thumb already on blue means to run from the whistle.
    if (this.down.run !== undefined) this.running = true;
  }

  press(intent: Intent, scene: Scene): void {
    const twice = this.now - this.last[intent] < GESTURE.double;
    this.last[intent] = twice ? -9 : this.now;
    this.down[intent] = this.now;
    if (intent === 'run') {
      if (twice) {
        this.way = this.way === 1 ? -1 : 1;
        this.heard.turn++;
      } else if (!this.running) this.way = scene.face;
      this.running = true;
      this.stopped = false;
      return;
    }
    const other = intent === 'sea' ? 'stand' : 'sea';
    if (this.down[other] !== undefined && this.busy !== other) {
      // Both: he stops, and stays stopped.
      this.running = false;
      this.stopped = true;
      this.stepUntil = 0;
      this.last.sea = this.last.stand = -9;
      return;
    }
    if (twice) {
      this.stepUntil = 0;
      if (scene.attacking) {
        this.busy = intent;
        this.charge = { act: intent === 'sea' ? 'pass' : 'shoot', power: 0 };
        this.wound = this.now;
      } else {
        this.busy = intent;
        const act = intent === 'sea' ? 'slide' : 'poke';
        this.act = { do: act };
        this.heard[act]++;
      }
      return;
    }
    this.stepTo = intent === 'sea' ? 1 : -1;
    this.stepUntil = this.now + GESTURE.step;
  }

  release(intent: Intent): void {
    this.down[intent] = undefined;
    if (this.busy === intent) {
      if (this.charge) this.kick();
      this.busy = undefined;
    }
    if (intent !== 'run' && this.down.sea === undefined && this.down.stand === undefined) this.stopped = false;
  }

  private kick(): void {
    const c = this.charge!;
    // The two taps come between a drift and its kick, so it is remembered over both.
    const recent = this.wound - this.tilted.at < GESTURE.tiltFor + GESTURE.double ? this.tilted.way : 0;
    this.act = { do: c.act, power: c.power, tilt: this.lean() || recent };
    this.heard[c.act]++;
    this.charge = undefined;
  }

  /** The way the last long enough drift went, and when it ended. */
  private tilted = { way: 0, at: -9 };
  /** When the kick being held was begun. */
  private wound = 0;

  /** The lane being held now, from -1 (the stand) to 1 (the sea). */
  private lean(): number {
    const held = (k: Intent): boolean => this.down[k] !== undefined && this.busy !== k;
    return (held('sea') ? 1 : 0) - (held('stand') ? 1 : 0);
  }

  /** Called once a step: what he wants of Adorninho now. */
  step(dt: number): Order {
    this.now += dt;
    if (this.charge) {
      this.charge.power = Math.min(1, (this.now - this.down[this.busy!]!) / KICK.charge);
      if (this.charge.power >= 1) this.kick();
    }
    const act = this.act;
    this.act = undefined;
    const lean = this.lean();
    const my = this.stopped ? 0 : lean || (this.now < this.stepUntil ? this.stepTo : 0);
    this.track(my);
    const held = this.down.run !== undefined && this.now - this.down.run > GESTURE.hold;
    return { mx: this.running && !this.stopped ? this.way : 0, my, sprint: held, shield: this.stopped, bend: lean, help: true, act };
  }

  private track(my: number): void {
    const d = this.drift;
    if (my === d.way) return;
    if (d.way !== 0 && this.now - d.since >= GESTURE.tilt) this.tilted = { way: d.way, at: this.now };
    d.way = my;
    d.since = this.now;
  }
}
