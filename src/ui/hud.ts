import { MATCH } from '../tuning';
import { SevenSeg } from './sevenseg';

export interface HudValues {
  score: number;
  period: number;
  goals: readonly [number, number];
  /** Seconds left. */
  time: number;
}

/** Text for each display. Pure, so tests can check the formatting. */
export function formatHud(v: HudValues): { score: string; period: string; goals: string; time: string } {
  const clamp = (n: number, max: number): number => Math.max(0, Math.min(max, Math.floor(n)));
  // The clock shows the second being played, so it only says 0:00 when the time is up.
  const left = clamp(Math.ceil(v.time - 1e-6), 599);
  return {
    score: String(clamp(v.score, 999999)).padStart(6, '0'),
    period: String(clamp(v.period, 99)).padStart(2, '0'),
    goals: `${clamp(v.goals[0], 99)}-${clamp(v.goals[1], 99)}`,
    time: `${Math.floor(left / 60)}${String(left % 60).padStart(2, '0')}`,
  };
}

/** The four displays on the frame. The game calls set() and never touches the DOM. */
export class Hud {
  private readonly values: HudValues = { score: 0, period: 1, goals: [0, 0], time: MATCH.seconds };
  private displays?: Record<'score' | 'period' | 'goals' | 'time', SevenSeg>;

  attach(root: ParentNode): void {
    const seg = (id: string, n: number, colon?: number, least?: number): SevenSeg => new SevenSeg(root.querySelector(`#d-${id} .seg`) as SVGSVGElement, n, colon, least);
    this.displays = { score: seg('score', 6), period: seg('period', 2), goals: seg('goals', 5, undefined, 3), time: seg('time', 3, 1) };
    this.render();
  }

  set(patch: Partial<HudValues>): void {
    Object.assign(this.values, patch);
    this.render();
  }

  private render(): void {
    if (!this.displays) return;
    const t = formatHud(this.values);
    for (const key of ['score', 'period', 'goals', 'time'] as const) this.displays[key].set(t[key]);
  }
}

export const hud = new Hud();
