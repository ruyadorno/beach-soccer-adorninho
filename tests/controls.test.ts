import { describe, expect, it } from 'vitest';
import type { Order } from '../src/game/man';
import { Controls } from '../src/input/controls';
import { Intents } from '../src/input/intents';
import { DirectControl, Keys, type Scene, type Stick, readPad } from '../src/input/keys';
import { Thumb } from '../src/input/thumb';

const DT = 1 / 120;
const BALL: Scene = { attacking: true };
const NONE: Scene = { attacking: false };

describe('the joystick', () => {
  const land = (x: number, y: number): Thumb => {
    const t = new Thumb();
    t.land('1', x, y, { x: 100, y: 100 }, 50);
    return t;
  };
  it('answers from where the thumb lands, every way there is', () => {
    expect(land(125, 100)).toMatchObject({ x: 0.5, y: 0, on: true, rim: false });
    expect(land(103, 102).on).toBe(false);
    const up = land(100, 40);
    expect([up.x, up.y, up.rim]).toEqual([0, -1, true]);
    const corner = land(200, 200);
    expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1);
  });
  it('takes the middle along past the rim, so that turning back is a short move', () => {
    const t = land(110, 100);
    t.move('1', 250, 100);
    expect(t.x).toBeCloseTo(1);
    t.move('1', 180, 100);
    expect(t.x).toBeCloseTo(-0.4);
  });
  it('hears only the finger that has it, and lets go with it', () => {
    const t = land(150, 100);
    t.move('2', 50, 100);
    t.lift('2');
    expect(t.x).toBe(1);
    t.lift('1');
    expect([t.x, t.y, t.on]).toEqual([0, 0, false]);
  });
});

describe('whatever is in the player\'s hands', () => {
  it('listens to the last thing touched', () => {
    const [thumb, i, k] = [new Thumb(), new Intents(), new Keys()];
    const c = new Controls(thumb, i, k, () => []);
    thumb.land('1', 140, 100, { x: 100, y: 100 }, 50);
    expect(c.step(DT, BALL).mx).toBeCloseTo(0.8);
    thumb.lift('1');
    k.press('ArrowLeft');
    expect(c.step(DT, BALL).mx).toBe(-1);
    expect(c.device).toBe('keys');
  });
  it('does not lose a tap that came and went between two frames', () => {
    const i = new Intents();
    const c = new Controls(new Thumb(), i, new Keys(), () => []);
    i.press('shoot', 'touch:1');
    i.release('shoot', 'touch:1');
    c.step(DT, BALL);
    expect(c.step(DT, BALL).act).toMatchObject({ do: 'shoot', tap: true });
  });
});

describe('the controls on the pitch', () => {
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
    expect(go([[0, { x: 0.5, y: 0.3 }]], 0.1).at(-1)).toMatchObject({ mx: 0.5, my: 0.3 });
  });
  it('acts on one press: yellow passes or slides, green shoots or pokes', () => {
    expect(acts(go([[0.1, { a: true }], [0.2, {}]], 0.5))).toMatchObject([{ do: 'pass' }]);
    expect(acts(go([[0.1, { s: true, y: -1 }], [0.4, {}]], 0.6))).toMatchObject([{ do: 'shoot' }]);
    expect(acts(go([[0.1, { a: true }], [0.2, {}]], 0.5, NONE))).toEqual([{ do: 'slide' }]);
    expect(acts(go([[0.1, { s: true }], [0.2, {}]], 0.5, NONE))).toEqual([{ do: 'poke' }]);
  });
  it('kicks harder the longer it is held, up to the most there is', () => {
    const power = (held: number): number => {
      const [a] = acts(go([[0.1, { s: true }], [0.1 + held, {}]], 2));
      return a?.do === 'shoot' ? a.power : -1;
    };
    expect(power(0.06)).toBeLessThan(0.2);
    expect(power(0.3)).toBeGreaterThan(0.4);
    expect(power(1.2)).toBe(1);
  });
  it('sends a tap off at once and the special kick on the second press', () => {
    const twice = go([[0.1, { s: true }], [0.17, {}], [0.26, { s: true }], [0.6, {}]], 1);
    expect(acts(twice)).toMatchObject([{ do: 'shoot', tap: true }, { do: 'shoot', special: true }]);
    expect(twice.findIndex((o) => o.act) * DT).toBeLessThan(0.2);
    expect(twice.findIndex((o) => o.act && 'special' in o.act && o.act.special) * DT).toBeLessThan(0.28);
  });
  it('holds the second press of a lob for distance, and his foot waits from the moment it goes down', () => {
    const lob = (held: number): Array<Order['act']> => acts(go([[0.1, { a: true }], [0.17, {}], [0.26, { a: true }], [0.26 + held, {}]], 2));
    const power = (held: number): number => {
      const a = lob(held).at(-1);
      return a?.do === 'pass' ? a.power : -1;
    };
    expect(lob(0.06)).toMatchObject([{ do: 'pass', tap: true }, { do: 'ready' }, { do: 'pass', special: true }]);
    expect(power(0.06)).toBeLessThan(0.2);
    expect(power(0.4)).toBeGreaterThan(0.6);
    expect(power(1.5)).toBe(1);
  });
  it('takes two slow presses, or a yellow and a green, for two kicks', () => {
    for (const second of [[0.6, { s: true }], [0.26, { a: true }]] as Array<[number, Partial<Stick>]>) {
      const got = acts(go([[0.1, { s: true }], [0.17, {}], second, [second[0] + 0.07, {}]], 1));
      expect(got).toHaveLength(2);
      expect(got[1]).not.toHaveProperty('special');
    }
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
