import type Phaser from 'phaser';
import type { Seen } from '../game/replay';
import { type RefMove, REF_MOVES, TURNED, frameAt, viewOf } from '../game/moves';
import { DEPTH, lean } from './arena';

/** How the people's sheets are laid out (`public/assets/people/people.json`). */
export interface Sheets {
  w: number;
  h: number;
  feet: number;
  player: Record<string, Cut>;
  /** Adorninho alone: what he does off the pitch, and the sheet of him in his own shirt. */
  stage: Record<string, Cut>;
  own: Record<string, Cut>;
  referee: Record<string, Cut>;
  /** The small sheet of everybody: a row a person, and the column each move begins in. */
  everybody: { order: string[]; cols: number; idle: number; celebrate: number; sad: number };
  /** The places on a kit: which of its colours each pattern has there, or `s` for the shorts. */
  regions: string[];
}

export interface Cut {
  at: number;
  n: number;
  ms: number;
}

/** One person on the sand, with a shadow. */
export class Figure {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    private readonly sheets: Sheets,
    key: string,
  ) {
    this.sprite = scene.add.sprite(0, 0, key, 0).setOrigin(0.5, sheets.feet / sheets.h);
    this.shadow = scene.add.image(0, 0, 'shadow-26').setAlpha(0.35).setDepth(DEPTH.shadows);
  }

  private put(x: number, y: number, z: number, cam: number, frame: number, flip: boolean): void {
    const vx = x - cam + lean(y);
    this.sprite.setPosition(vx, y - z).setDepth(DEPTH.play + y).setFrame(frame).setFlipX(flip);
    this.shadow.setPosition(vx - 1, y).setScale(Math.max(0.55, 1 - z * 0.012));
  }

  man(m: Pick<Seen, 'x' | 'y' | 'z' | 'turn' | 'face' | 'move' | 'frame'>, cam: number): void {
    const { suffix, eighth } = viewOf(m.turn);
    const turned = TURNED.has(m.move);
    const flip = turned ? eighth >= 3 && eighth <= 5 : m.face < 0;
    const at = this.sheets.player[m.move + (turned ? suffix : '')]!.at;
    this.put(m.x, m.y, m.z, cam, at + m.frame, flip);
  }

  /** A frame of the sheet as it is, for a scene that knows which it wants. */
  still(x: number, y: number, z: number, cam: number, frame: number, flip = false): void {
    this.put(x, y, z, cam, frame, flip);
  }

  referee(move: RefMove, seconds: number, x: number, y: number, face: 1 | -1, cam: number): void {
    const turn = TURNED.has(move) ? (face > 0 ? 0 : 180) : 0;
    this.put(x, y, 0, cam, this.sheets.referee[move]!.at + frameAt(REF_MOVES[move], seconds, move !== 'whistle'), turn === 180);
  }
}
