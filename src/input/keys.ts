import type { Order } from '../game/man';
import { GESTURE, KICK } from '../tuning';
import type { Charge, Scene } from './gestures';

/** A stick or a set of arrows, two action buttons and one to sprint: what a keyboard and a gamepad have in common. */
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
 * A keyboard or a gamepad on the pitch: he goes where the arrows point and stands when they are
 * let go. A and S act on one press, and held longer they kick harder. Shift sprints, and so does
 * an arrow pressed twice and held.
 */
export class DirectControl {
  charge?: Charge;
  private now = 0;
  private was: Stick = { x: 0, y: 0, a: false, s: false, sprint: false };
  private since = 0;
  private holding?: 'a' | 's';
  private flick = { way: '', at: -9, on: false };

  reset(): void {
    this.charge = undefined;
    this.holding = undefined;
  }

  step(dt: number, stick: Stick, scene: Scene): Order {
    this.now += dt;
    let act: Order['act'];
    for (const key of ['a', 's'] as const) {
      if (stick[key] && !this.was[key] && !this.holding) {
        if (scene.attacking) {
          this.holding = key;
          this.since = this.now;
          this.charge = { act: key === 'a' ? 'pass' : 'shoot', power: 0 };
        } else act = { do: key === 'a' ? 'slide' : 'poke' };
      }
    }
    if (this.holding && this.charge) {
      this.charge.power = Math.min(1, (this.now - this.since) / KICK.charge);
      if (!stick[this.holding] || this.charge.power >= 1) {
        act = { do: this.charge.act, power: this.charge.power, tilt: Math.abs(stick.y) > 0.3 ? Math.sign(stick.y) : 0 };
        this.reset();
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
