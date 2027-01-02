import type { Order } from '../game/man';
import { GESTURE, KICK } from '../tuning';

/** What the controls need to know of the match. */
export interface Scene {
  /** A press is a kick, and not a challenge. */
  attacking: boolean;
}

/** A kick being held for power, from 0 to 1, for the bar under him. */
export interface Charge {
  act: 'pass' | 'shoot';
  power: number;
}

/** A stick or a set of arrows, two action buttons and one to sprint: what the console, a keyboard and a gamepad have in common. */
export interface Stick {
  x: number;
  y: number;
  /** Pass, or slide without the ball. */
  a: boolean;
  /** Shoot, or poke without the ball. */
  s: boolean;
  sprint: boolean;
}

/**
 * The controls on the pitch: he goes where the stick points and stands when it is let go. A and S
 * act on one press, and held longer they kick harder and further. Pressed twice they are the special
 * kicks: a lob, which the second press can hold too, and a bicycle or a volley. Shift sprints, and so do the rim of the joystick and an arrow
 * pressed twice and held.
 *
 * Nothing waits to see whether a second press is coming. A tap winds up at once, and the match
 * turns it into the special kick if the second press beats the foot to the ball.
 */
export class DirectControl {
  charge?: Charge;
  private now = 0;
  private was: Stick = { x: 0, y: 0, a: false, s: false, sprint: false };
  private since = 0;
  private holding?: 'a' | 's';
  /** What is held is the second press of two. */
  private second = false;
  /** The last tap that was a kick, waiting for its second. */
  private tapped = { key: '', at: -9 };
  private flick = { way: '', at: -9, on: false };

  reset(): void {
    this.charge = undefined;
    this.holding = undefined;
    this.tapped.at = -9;
  }

  private hold(key: 'a' | 's', second: boolean): void {
    this.holding = key;
    this.second = second;
    this.since = this.now;
    this.charge = { act: key === 'a' ? 'pass' : 'shoot', power: 0 };
  }

  step(dt: number, stick: Stick, scene: Scene): Order {
    this.now += dt;
    let act: Order['act'];
    const tilt = Math.abs(stick.y) > 0.3 ? stick.y : 0;
    for (const key of ['a', 's'] as const) {
      if (!stick[key] || this.was[key] || this.holding) continue;
      const kick = key === 'a' ? 'pass' : 'shoot';
      if (this.tapped.key === key && this.now - this.tapped.at < GESTURE.double) {
        this.tapped.at = -9;
        if (key === 'a') {
          // A lob is held for distance, like a pass. Until it is let go his foot waits.
          this.hold(key, true);
          act = { do: 'ready' };
        } else act = { do: kick, power: KICK.special, tilt, special: true };
      } else if (scene.attacking) {
        this.hold(key, false);
      } else act = { do: key === 'a' ? 'slide' : 'poke' };
    }
    if (this.holding && this.charge) {
      const held = this.now - this.since;
      this.charge.power = Math.min(1, held / KICK.charge);
      if (!stick[this.holding] || this.charge.power >= 1) {
        const tap = held < GESTURE.tap && !this.second;
        act = { do: this.charge.act, power: this.charge.power, tilt, ...(this.second ? { special: true } : { tap }) };
        const key = this.holding;
        this.reset();
        if (tap) this.tapped = { key, at: this.since };
      }
    }
    const moving = Math.hypot(stick.x, stick.y) > 0.25;
    this.twice(stick, moving);
    this.was = { ...stick };
    const mx = moving ? stick.x : 0;
    const my = moving ? stick.y : 0;
    return { mx, my, sprint: moving && (stick.sprint || this.flick.on), shield: !moving, bend: my, act };
  }

  /** An arrow pressed twice and held sprints until every arrow is let go. */
  private twice(stick: Stick, moving: boolean): void {
    const before = Math.hypot(this.was.x, this.was.y) > 0.25;
    if (!moving) {
      this.flick.on = false;
      return;
    }
    if (before) return;
    const way = `${Math.round(stick.x)},${Math.round(stick.y)}`;
    if (way === this.flick.way && this.now - this.flick.at < GESTURE.double) this.flick.on = true;
    this.flick.way = way;
    this.flick.at = this.now;
  }
}

/** Which keys are down, by where they are on the keyboard. No DOM in here, so it runs in tests. */
export class Keys {
  private readonly down = new Set<string>();
  private readonly fresh = new Set<string>();

  press(code: string): void {
    this.down.add(code);
    this.fresh.add(code);
  }
  release(code: string): void {
    this.down.delete(code);
  }
  clear(): void {
    this.down.clear();
    this.fresh.clear();
  }
  isDown(...codes: string[]): boolean {
    return codes.some((c) => this.down.has(c));
  }
  /** True once per press of any of them. */
  take(...codes: string[]): boolean {
    let any = false;
    for (const c of codes) any = this.fresh.delete(c) || any;
    return any;
  }

  stick(): Stick {
    const n = (...c: string[]): number => (this.isDown(...c) ? 1 : 0);
    return {
      x: n('ArrowRight') - n('ArrowLeft'),
      y: n('ArrowDown') - n('ArrowUp'),
      a: this.isDown('KeyA'),
      s: this.isDown('KeyS'),
      sprint: this.isDown('ShiftLeft', 'ShiftRight'),
    };
  }
}

/** The keys the game answers to, so that the page does not scroll under them. */
export const GAME_KEYS: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyS', 'ShiftLeft', 'ShiftRight', 'Enter', 'Space']);

export const keys = new Keys();

/** What a standard gamepad says now, or nothing if none is there or it is at rest. */
export function readPad(pads: ReadonlyArray<Gamepad | null>): (Stick & { ok: boolean; start: boolean }) | undefined {
  for (const p of pads) {
    if (!p?.connected) continue;
    const on = (i: number): boolean => p.buttons[i]?.pressed ?? false;
    const axis = (i: number): number => (Math.abs(p.axes[i] ?? 0) > 0.28 ? p.axes[i]! : 0);
    return {
      x: axis(0) || Number(on(15)) - Number(on(14)),
      y: axis(1) || Number(on(13)) - Number(on(12)),
      // The bottom button and the left one pass; the right one and the top one shoot.
      a: on(0) || on(2),
      s: on(1) || on(3),
      sprint: on(5) || on(7) || on(4) || on(6),
      ok: on(0),
      start: on(9),
    };
  }
  return undefined;
}
