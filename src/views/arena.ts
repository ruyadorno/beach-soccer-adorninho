import Phaser from 'phaser';
import { VIEW } from '../config';
import { Sea } from './seaShader';
import { BOARDS, type Board } from '../game/squads';
import { PITCH } from '../tuning';
import { SCENERY } from './scenery';

/** The light of the day. The last matches are played at sunset and at night. */
export type Mood = 'noon' | 'sunset' | 'night';

export const DEPTH = { sky: 0, crowd: 1, sand: 2, boards: 3, sea: 4, lines: 5, marks: 6, shadows: 7, /** People, posts and the ball go by their row, from here. */ play: 10, over: 1000, light: 1500 } as const;

/** How far a line across the pitch leans at a row. */
export const lean = (y: number): number => (PITCH.mid - y) * PITCH.shear;

/** The stand, its boards, the sand, the goals and the sea. */
export class Arena {
  cam = 0;
  private readonly sky: Phaser.GameObjects.TileSprite;
  private readonly crowd: Phaser.GameObjects.Sprite;
  /** The board repeats every view, so two pictures of it cover any place along it. */
  private readonly boards: Phaser.GameObjects.Sprite[];
  private readonly fixed: Array<{ obj: Phaser.GameObjects.Image; x: number }> = [];
  private readonly nets: Record<'left' | 'right', Phaser.GameObjects.Sprite>;
  private readonly flags: Array<{ s: Phaser.GameObjects.Sprite; x: number; row: number }> = [];
  private readonly sea: Sea;
  private bulge?: { side: 'left' | 'right'; row: number; at: number };

  constructor(
    scene: Phaser.Scene,
    private readonly board: Board,
    mood: Mood = 'noon',
  ) {
    const { off } = SCENERY;
    this.sky = scene.add.tileSprite(0, 0, VIEW, 16, `sky-${mood}`).setOrigin(0, 0).setDepth(DEPTH.sky);
    this.crowd = scene.add.sprite(0, SCENERY.crowd.y, 'crowd', 0).setOrigin(0, 0).setDepth(DEPTH.crowd);
    this.boards = [0, 1].map(() => scene.add.sprite(0, SCENERY.boards.y, 'boards', 0).setOrigin(0, 0).setDepth(DEPTH.boards));
    const still = (key: string, x: number, y: number, depth: number): Phaser.GameObjects.Image => {
      const obj = scene.add.image(0, y, key).setOrigin(0, 0).setDepth(depth);
      this.fixed.push({ obj, x });
      return obj;
    };
    still('sand', -off, PITCH.back, DEPTH.sand);
    still('lines', -off, 0, DEPTH.lines);
    const net = (side: 'left' | 'right'): Phaser.GameObjects.Sprite => {
      const x = (side === 'left' ? 0 : PITCH.length) + SCENERY.goal[side];
      // The bar and the net on top hang over whoever is in the goal, so they are drawn after him.
      still(`goal-${side}-top`, x, SCENERY.goal.y, DEPTH.play + PITCH.mid + 21.4);
      still(`goal-${side}-front`, x, SCENERY.goal.y, DEPTH.play + PITCH.mid + 21.5);
      const s = scene.add.sprite(0, SCENERY.goal.y, `goal-${side}-back`, 0).setOrigin(0, 0).setDepth(DEPTH.play + PITCH.mid - 22);
      this.fixed.push({ obj: s, x });
      return s;
    };
    this.nets = { left: net('left'), right: net('right') };
    for (const [x, row] of [[PITCH.length / 2, 0], [PITCH.area, 1], [PITCH.length - PITCH.area, 1]] as const) {
      const y = PITCH.back + 4;
      this.flags.push({ s: scene.add.sprite(0, y, 'flags', row * 3).setOrigin(2 / 16, 22 / 24).setDepth(DEPTH.play + PITCH.back + 3), x: x + lean(y), row });
    }
    this.sea = new Sea(scene);
    this.sea.quad.setDepth(DEPTH.sea);
    if (mood !== 'noon') light(scene, mood);
  }

  private boardRow(t: number): number {
    const { rows } = SCENERY.boards;
    const from = BOARDS.slice(0, BOARDS.indexOf(this.board)).reduce((n, b) => n + rows[b], 0);
    return from + (Math.floor(t * 5) % rows[this.board]);
  }

  /** The ball has hit the net: `y` is where across the goal. */
  hitNet(side: 'left' | 'right', y: number, t: number): void {
    const third = y < PITCH.mid - 7 ? 0 : y < PITCH.mid + 7 ? 1 : 2;
    this.bulge = { side, row: third, at: t };
  }

  update(cam: number, t: number, joy: boolean): void {
    this.cam = cam;
    this.sky.tilePositionX = cam * 0.5;
    const f = Math.floor(t * SCENERY.crowd.fps) % SCENERY.crowd.frames;
    this.crowd.setTexture(joy ? 'crowd-goal' : 'crowd', f).x = -SCENERY.off - cam;
    const { w } = SCENERY.boards;
    const from = -((((cam + SCENERY.off) % w) + w) % w);
    this.boards.forEach((b, i) => b.setFrame(this.boardRow(t)).setX(from + i * w));
    for (const i of this.fixed) i.obj.x = i.x - cam;
    this.flags.forEach((g, i) => {
      g.s.x = g.x - cam;
      g.s.setFrame(g.row * 3 + Math.round(Math.sin(t * 5 + i)) + 1);
    });
    for (const side of ['left', 'right'] as const) {
      const b = this.bulge?.side === side && t >= this.bulge.at ? this.bulge : undefined;
      const push = b ? Math.min(3, Math.round(3.4 * Math.exp(-(t - b.at) * 1.7))) : 0;
      this.nets[side].setFrame(push > 0 && b ? 1 + b.row * 3 + push - 1 : 0);
    }
    this.sea.look(cam, t);
  }
}

/**
 * The light over everything on the sand, as `light` in `tools/art/scene.py` paints it: the whole view is
 * multiplied by one colour, with two pools of floodlight in it at night, and a haze goes over that.
 */
function light(scene: Phaser.Scene, mood: 'sunset' | 'night'): void {
  const { times, haze, k } = { sunset: { times: [1, 0.86, 0.83], haze: 0x8c326e, k: 0.08 }, night: { times: [0.72, 0.7, 0.98], haze: 0x181050, k: 0.12 } }[mood];
  const key = `light-${mood}`;
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, VIEW, VIEW)!;
    const im = t.context.createImageData(VIEW, VIEW);
    const warm = [1, 0.95, 0.75];
    for (let y = 0; y < VIEW; y++) {
      for (let x = 0; x < VIEW; x++) {
        const lamp = mood === 'night' ? [40, 200].reduce((n, cx) => n + 0.5 * Math.max(0, 1 - Math.hypot((x - cx) / 150, (y - 130) / 95)), 0) : 0;
        const i = (y * VIEW + x) * 4;
        for (let c = 0; c < 3; c++) im.data[i + c] = Math.min(255, 255 * times[c]! * (1 + lamp * warm[c]!));
        im.data[i + 3] = 255;
      }
    }
    t.context.putImageData(im, 0, 0);
    t.refresh();
  }
  scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(DEPTH.light).setBlendMode(Phaser.BlendModes.MULTIPLY);
  scene.add.rectangle(0, 0, VIEW, VIEW, haze, k).setOrigin(0, 0).setDepth(DEPTH.light + 1);
}
