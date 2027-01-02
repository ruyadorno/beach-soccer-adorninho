import { DirectControl, type Stick } from '../input/keys';
import { KICK, PITCH } from '../tuning';
import { Match } from './match';
import { ADORNINHO, BIA, JAMANTA, TRANCA } from './squads';

/** The tips: what the pages are called in the strings, in their order. */
export const TIPS = ['run', 'turn', 'pass', 'shoot', 'aim', 'lob', 'volley', 'bike', 'poke', 'slide', 'gold', 'spot'] as const;
export type Tip = (typeof TIPS)[number];

const REST: Stick = { x: 0, y: 0, a: false, s: false, sprint: false };
const MID = PITCH.mid;

/** What somebody would do with the console: from this second on, the stick and the buttons are so. */
type Script = ReadonlyArray<readonly [at: number, stick: Partial<Stick>]>;

interface Lesson {
  seed?: number;
  /** Where the four of them stand, Adorninho first. Whoever is not in it is far away. */
  at: ReadonlyArray<readonly [x: number, y: number] | undefined>;
  /** Who begins with the ball, as a place in `at`, or where it lies. */
  ball: number | readonly [number, number];
  script: Script;
  /** Seconds until it begins again. */
  long: number;
  set?: (m: Match) => void;
  each?: (m: Match, t: number) => void;
}

const hold = KICK.charge;
const LESSONS: Readonly<Record<Tip, Lesson>> = {
  run: {
    at: [[190, MID + 20]],
    ball: 0,
    long: 6,
    script: [[0.5, { x: 0.6 }], [2, { x: 0, y: -0.6 }], [2.7, { x: -0.6, y: 0.2 }], [3.9, { x: 1, y: 0.1, sprint: true }], [5.4, {}]],
  },
  turn: {
    at: [[220, MID + 14], undefined, [330, MID + 12]],
    ball: 0,
    long: 5.6,
    script: [[0.4, { x: 0.65 }], [1.5, { x: -0.65 }], [2.3, { x: 0, y: 0.7 }], [2.9, { x: 0.65 }], [3.6, {}]],
  },
  pass: {
    at: [[180, MID + 24], [290, MID - 18]],
    ball: 0,
    long: 4,
    script: [[1, { a: true }], [1.1, {}]],
  },
  shoot: {
    at: [[330, MID + 8]],
    ball: 0,
    long: 4.4,
    script: [[0.4, { x: 0.6 }], [0.9, { x: 0.6, s: true }], [0.9 + hold * 0.62, { x: 0.6 }], [1.5, {}]],
  },
  aim: {
    seed: 3,
    at: [[352, MID + 6], undefined, [462, MID + 15]],
    ball: 0,
    long: 4.4,
    script: [[0.6, { x: 0.4, y: -0.7, s: true }], [0.6 + hold * 0.4, { x: 0.4, y: -0.7 }], [0.68 + hold * 0.4, { y: 0.35 }], [1.5, {}]],
  },
  lob: {
    at: [[190, MID + 14], [340, MID - 6], [262, MID + 6]],
    ball: 0,
    long: 4.6,
    script: [[1, { a: true }], [1.07, {}], [1.17, { a: true }], [1.42, {}]],
  },
  volley: {
    seed: 3,
    at: [[330, MID + 10]],
    ball: 0,
    long: 4.6,
    script: [[0.3, { x: 0.7 }], [0.9, { x: 0.7, s: true }], [0.97, { x: 0.7 }], [1.07, { x: 0.7, s: true }], [1.14, { x: 0.7 }], [1.9, {}]],
  },
  bike: {
    seed: 2,
    at: [[372, MID + 6]],
    ball: 0,
    long: 4.8,
    script: [[0.9, { s: true }], [0.97, {}], [1.07, { s: true }], [1.14, {}]],
  },
  poke: {
    at: [[200, MID + 14], undefined, [268, MID + 10]],
    ball: 2,
    long: 4.2,
    script: [[0.6, { x: 0.7 }], [1.25, { x: 0.7, s: true }], [1.35, { x: 0.6 }], [2.2, {}]],
  },
  slide: {
    at: [[190, MID + 12], undefined, [290, MID + 10]],
    ball: 2,
    long: 4.2,
    script: [[0.5, { x: 1, sprint: true }], [1.12, { x: 1, sprint: true, a: true }], [1.25, { x: 0.6 }], [2.4, {}]],
  },
  gold: {
    seed: 5,
    at: [[270, MID + 16], undefined, [456, MID]],
    ball: 0,
    long: 5.6,
    script: [[0.8, { x: 0.65 }], [2, { x: 0.65, s: true }], [2 + hold * 0.5, { x: 0.65 }], [2.7, {}]],
    set: (m) => void m.powers.things.push({ kind: 'gold', x: 320, y: MID + 16, age: 1 }),
  },
  spot: {
    seed: 3,
    at: [[330, MID], [240, MID], [460, MID]],
    ball: 0,
    long: 5,
    script: [[0.8, { y: -0.95 }], [1.4, { y: -0.95, s: true }], [1.4 + hold * 0.5, { y: -0.95 }], [2.4, {}]],
    set: (m) => m.penalty(0),
  },
};

const PEOPLE = [ADORNINHO, TRANCA, BIA, JAMANTA] as const;

/** One tip being shown, by the rules of a real match and with the presses a player would make. */
export class Demo {
  match!: Match;
  /** The stick and the buttons as they are now, to light the console with. */
  stick: Stick = REST;
  t = 0;
  private control = new DirectControl();
  private readonly lesson: Lesson;

  constructor(readonly tip: Tip) {
    this.lesson = LESSONS[tip];
    this.begin();
  }

  private begin(): void {
    const { at, ball, seed, set } = this.lesson;
    this.t = 0;
    this.stick = REST;
    this.control = new DirectControl();
    const m = new Match({ people: PEOPLE, seed: seed ?? 1, shown: true });
    this.match = m;
    while (m.phase !== 'play') m.step(1 / 60);
    m.men.forEach((man, i) => {
      const [x, y] = at[i] ?? [-900 - i * 60, MID];
      Object.assign(man, { x, y, vx: 0, vy: 0, turn: man.way > 0 ? 0 : 180 });
    });
    const owner = typeof ball === 'number' ? m.men[ball] : undefined;
    m.owner = owner;
    Object.assign(m.ball, owner ? { x: owner.x + owner.way * 12, y: owner.y } : { x: (ball as readonly number[])[0], y: (ball as readonly number[])[1] }, { z: 0, vx: 0, vy: 0, vz: 0 });
    set?.(m);
    m.take();
  }

  /** One step. True when it has just begun again. */
  step(dt: number): boolean {
    this.t += dt;
    if (this.t >= this.lesson.long) {
      this.begin();
      return true;
    }
    const now = this.lesson.script.findLast(([at]) => at <= this.t)?.[1];
    this.stick = { ...REST, ...now };
    this.match.step(dt, this.control.step(dt, this.stick, { attacking: this.match.attacking }));
    return false;
  }
}
