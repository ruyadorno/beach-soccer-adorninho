import { PITCH, STROLL } from '../tuning';
import { type Order, STILL } from './man';
import type { Match } from './match';
import { clamp } from './rng';

/** Up the pitch with the ball and back again, for as long as anybody looks at the title. */
export class Stroll {
  private way: 1 | -1 = 1;
  private row: number = (STROLL.from + STROLL.to) / 2;

  constructor(private readonly match: Match) {
    while (match.phase !== 'play') match.step(1 / 60);
    const { hero, ball } = match;
    const dx = STROLL.turn - hero.x;
    hero.x += dx;
    ball.x += dx;
    hero.y = ball.y = this.row;
  }

  order(): Order {
    const { hero, ball, owner, rng } = this.match;
    const end = this.way > 0 ? PITCH.length - STROLL.turn : STROLL.turn;
    if ((hero.x - end) * this.way > 0) {
      this.way = this.way > 0 ? -1 : 1;
      this.row = STROLL.from + rng() * (STROLL.to - STROLL.from);
    }
    // The sand took it from him: he goes and gets it.
    if (owner !== hero) {
      const [dx, dy] = [ball.x - hero.x, ball.y - hero.y];
      const d = Math.max(1, Math.hypot(dx, dy));
      return { ...STILL, mx: dx / d, my: dy / d };
    }
    // Out at a sprint, back at a jog.
    return { ...STILL, mx: this.way, my: clamp((this.row - hero.y) / 24, -0.6, 0.6), sprint: this.way > 0 };
  }
}
