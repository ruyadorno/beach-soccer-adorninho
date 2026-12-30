import type { Board } from '../game/squads';

/** Where things are painted, as `tools/art/export.py` lays them out. */
export const SCENERY = {
  /** Sand painted beyond each goal line. */
  off: 200,
  crowd: { y: 5, w: 1120, h: 59, frames: 12, fps: 5 },
  boards: { y: 63, w: 240, h: 18, /** Rows of the sheet a board has: only the lights move. */ rows: { painted: 1, calcadao: 1, chita: 1, cordel: 1, led: 6, sunset: 1, azulejo: 1 } as Readonly<Record<Board, number>> },
  goal: { w: 80, h: 104, y: 70, left: -54, right: -26 },
} as const;
