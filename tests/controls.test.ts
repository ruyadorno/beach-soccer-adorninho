import { describe, expect, it } from 'vitest';
import type { Order } from '../src/game/man';
import { Gestures, type Scene } from '../src/input/gestures';
import type { Intent } from '../src/input/intents';
import { DirectControl, Keys, type Stick, readPad } from '../src/input/keys';
import { GESTURE, KICK } from '../src/tuning';

const DT = 1 / 120;
const BALL: Scene = { attacking: true, face: 1 };
const NONE: Scene = { attacking: false, face: 1 };

/** Plays a list of presses, each [button, from, until] in seconds, and keeps every order. */
function play(presses: Array<[Intent, number, number]>, seconds: number, scene = BALL): { orders: Order[]; acts: Array<NonNullable<Order['act']> & { at: number }>; at: (t: number) => Order; g: Gestures } {
  const g = new Gestures();
  g.reset(1);
  const orders: Order[] = [];
  const acts: Array<NonNullable<Order['act']> & { at: number }> = [];
  const down = new Set<number>();
  for (let i = 0; i * DT < seconds; i++) {
    const t = i * DT;
    presses.forEach(([b, from, until], k) => {
      if (t >= from && t < until && !down.has(k)) {
        down.add(k);
        g.press(b, scene);
      } else if (t >= until && down.has(k)) {
        down.delete(k);
        g.release(b);
      }
    });
    const o = g.step(DT);
    orders.push(o);
    if (o.act) acts.push({ ...o.act, at: t });
  }
  return { orders, acts, at: (t) => orders[Math.round(t / DT)]!, g };
}

describe('the three buttons', () => {
  it('sets him jogging on a tap of blue, at once, and keeps him going', () => {
    const { at } = play([['run', 0.1, 0.18]], 1);
    expect(at(0.05).mx).toBe(0);
    expect(at(0.12)).toMatchObject({ mx: 1, sprint: false });
    expect(at(0.9)).toMatchObject({ mx: 1, sprint: false });
  });

  it('sprints while blue is held', () => {
    const { at } = play([['run', 0.1, 0.7]], 1);
    expect(at(0.5)).toMatchObject({ mx: 1, sprint: true });
    expect(at(0.8)).toMatchObject({ mx: 1, sprint: false });
  });

  it('turns him round on two taps of blue', () => {
    const { at, g } = play([['run', 0.1, 0.17], ['run', 0.28, 0.35]], 1);
    expect(at(0.2).mx).toBe(1);
    expect(at(0.4).mx).toBe(-1);
    expect(g.heard.turn).toBe(1);
  });

  it('steps toward the sea and the stand, and drifts while held', () => {
    const { at } = play([['sea', 0.1, 0.16], ['stand', 1, 1.8]], 2);
    expect(at(0.12).my).toBe(1);
    expect(at(0.5).my).toBe(0);
    expect(at(1.7).my).toBe(-1);
    expect(at(1.9).my).toBe(0);
  });

  it('passes on yellow twice and shoots on green twice, with the ball', () => {
    expect(play([['sea', 0.1, 0.17], ['sea', 0.28, 0.34]], 1).acts).toMatchObject([{ do: 'pass' }]);
    expect(play([['stand', 0.1, 0.17], ['stand', 0.28, 0.34]], 1).acts).toMatchObject([{ do: 'shoot' }]);
  });

  it('slides and pokes without it, on the second press and not on its release', () => {
    const slide = play([['sea', 0.1, 0.17], ['sea', 0.28, 0.6]], 1, NONE).acts;
    expect(slide).toMatchObject([{ do: 'slide' }]);
    expect(slide[0]!.at).toBeLessThan(0.3);
    expect(play([['stand', 0.1, 0.17], ['stand', 0.28, 0.34]], 1, NONE).acts).toMatchObject([{ do: 'poke' }]);
  });

  it('gives a longer second press more power, up to the most there is', () => {
    const power = (held: number): number => {
      const [a] = play([['stand', 0.1, 0.17], ['stand', 0.28, 0.28 + held]], 2).acts;
      return a?.do === 'shoot' ? a.power : -1;
    };
    expect(power(0.06)).toBeLessThan(0.2);
    expect(power(0.3)).toBeGreaterThan(0.4);
    expect(power(1.2)).toBe(1);
    expect(play([['stand', 0.1, 0.17], ['stand', 0.28, 1.5]], 2).acts[0]!.at).toBeLessThan(0.28 + KICK.charge + 0.05);
  });

  it('does not take two slow steps for a double tap', () => {
    const { acts } = play([['sea', 0.1, 0.17], ['sea', 0.1 + GESTURE.double + 0.03, 0.5]], 1);
    expect(acts).toEqual([]);
  });

  it('aims at a corner from a drift or from the other button, and bends the ball after', () => {
    const drifted = play([['stand', 0, 0.5], ['stand', 0.6, 0.66], ['stand', 0.75, 0.9]], 1).acts;
    expect(drifted).toMatchObject([{ do: 'shoot', tilt: -1 }]);
    const other = play([['stand', 0.1, 0.17], ['stand', 0.28, 0.6], ['sea', 0.4, 0.9]], 1);
    expect(other.acts).toMatchObject([{ do: 'shoot', tilt: 1 }]);
    expect(other.at(0.7).bend).toBe(1);
    expect(play([['stand', 0.1, 0.17], ['stand', 0.28, 0.4]], 1).acts).toMatchObject([{ tilt: 0 }]);
  });

  it('stops and shields on yellow and green together, and stays stopped', () => {
    const { at, acts } = play([['run', 0, 0.06], ['sea', 0.5, 1], ['stand', 0.53, 1]], 1.5);
    expect(at(0.4).mx).toBe(1);
    expect(at(0.8)).toMatchObject({ mx: 0, my: 0, shield: true });
    expect(at(1.3)).toMatchObject({ mx: 0, my: 0, shield: false });
    expect(acts).toEqual([]);
  });
});

describe('a keyboard or a gamepad', () => {
  const still: Stick = { x: 0, y: 0, a: false, s: false, sprint: false };
  const go = (moments: Array<[number, Partial<Stick>]>, seconds: number, scene = BALL): Order[] => {
    const d = new DirectControl();
    const out: Order[] = [];
    for (let i = 0; i * DT < seconds; i++) {
      const now = moments.filter(([t]) => i * DT >= t).at(-1)?.[1] ?? {};
      out.push(d.step(DT, { ...still, ...now }, scene));
    }
    return out;
  };
  const acts = (o: Order[]): Array<Order['act']> => o.map((x) => x.act).filter(Boolean);

  it('goes any of eight ways and stands when the arrows are let go', () => {
    const o = go([[0, { x: -1, y: 1 }], [0.5, {}]], 1);
    expect(o[30]).toMatchObject({ mx: -1, my: 1, sprint: false });
    expect(o.at(-1)).toMatchObject({ mx: 0, my: 0, shield: true });
  });
  it('acts on one press: A passes or slides, S shoots or pokes', () => {
    expect(acts(go([[0.1, { a: true }], [0.2, {}]], 0.5))).toMatchObject([{ do: 'pass' }]);
    expect(acts(go([[0.1, { s: true, y: -1 }], [0.4, {}]], 0.6))).toMatchObject([{ do: 'shoot' }]);
    expect(acts(go([[0.1, { a: true }], [0.2, {}]], 0.5, NONE))).toEqual([{ do: 'slide' }]);
    expect(acts(go([[0.1, { s: true }], [0.2, {}]], 0.5, NONE))).toEqual([{ do: 'poke' }]);
  });
  it('sprints with Shift, or on an arrow pressed twice', () => {
    expect(go([[0, { x: 1, sprint: true }]], 0.2).at(-1)!.sprint).toBe(true);
    const o = go([[0, { x: 1 }], [0.08, {}], [0.16, { x: 1 }], [1, {}], [1.5, { x: 1 }]], 1.8);
    expect(o[Math.round(0.6 / DT)]!.sprint).toBe(true);
    expect(o.at(-1)!.sprint).toBe(false);
  });
  it('reads the arrows, A and S by where they are on the keyboard', () => {
    const k = new Keys();
    for (const c of ['ArrowUp', 'ArrowRight', 'KeyS']) k.press(c);
    expect(k.stick()).toEqual({ x: 1, y: -1, a: false, s: true, sprint: false });
    expect([k.take('KeyS'), k.take('KeyS')]).toEqual([true, false]);
  });
  it('reads a gamepad by its stick or its cross', () => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === 1 || i === 14, touched: false, value: 0 }));
    const pad = { connected: true, axes: [0.05, 0.9], buttons } as unknown as Gamepad;
    expect(readPad([null, pad])).toMatchObject({ x: -1, y: 0.9, a: false, s: true });
    expect(readPad([null])).toBeUndefined();
  });
});
