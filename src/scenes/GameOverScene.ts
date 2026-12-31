import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { DEFEAT } from '../audio/songs';
import { VIEW } from '../config';
import { type ClubId, kitsFor } from '../game/clubs';
import type { Cup } from '../game/cup';
import { MOVES, type Move, frameAt } from '../game/moves';
import { reachedBy } from '../game/share';
import { boardFor } from '../game/squads';
import { freshMenu, readPick } from '../input/menu';
import { STR } from '../strings';
import { CUP } from '../tuning';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Arena } from '../views/arena';
import { Figure } from '../views/people';
import { INK, Layer } from '../views/ui';
import { dress, dressStand, loadPeople, loadStand, sheetsOf } from '../views/wardrobe';

export interface EndData {
  cup: Cup;
  /** Who the last match was against. */
  rival: ClubId;
}

/** Out of the cup: the others dance on the sand, and Adorninho looks at it. */
export class GameOverScene extends Phaser.Scene {
  private end!: EndData;
  private arena!: Arena;
  private people: Array<{ f: Figure; move: Move; x: number; y: number; flip: boolean; late: number }> = [];
  private title!: Phaser.GameObjects.BitmapText;
  private t = 0;

  constructor() {
    super('GameOver');
  }

  init(data: EndData): void {
    this.end = data;
  }

  preload(): void {
    const { cup, rival } = this.end;
    loadPeople(this, ['adorninho', cup.mate, ...cup.pairs[rival]!]);
    loadStand(this, reachedBy(cup));
  }

  create(): void {
    const { cup, rival } = this.end;
    const reached = reachedBy(cup);
    fitCamera(this).setBackgroundColor('#120e16');
    this.t = 0;
    dressStand(this, reached, cup.club, rival);
    this.arena = new Arena(this, boardFor(reached + 4), CUP.light[reached]);
    const [ours, theirs] = kitsFor(cup.club, rival);
    const [c, d] = cup.pairs[rival]!;
    [['adorninho', ours], [cup.mate, ours], [c, theirs], [d, theirs]].forEach(([id, kit], i) => dress(this, id as 'adorninho', kit as typeof ours, `p${i}`));
    const s = sheetsOf(this);
    this.people = ([[78, 190, 'sad', false, 0], [40, 168, 'sad', false, 0.3], [168, 172, 'celebrate', true, 0], [204, 186, 'celebrate', true, 0.25]] as const).map(([x, y, move, flip, late], i) => ({ f: new Figure(this, s, `p${i}`), move, x, y, flip, late }));
    const ui = new Layer(this);
    ui.shade(0.3);
    ui.panel(18, 24, 204, 92, 0.94);
    this.title = ui.text(VIEW / 2, 34, STR.lost.title, INK.pink).setScale(2);
    this.title.x = Math.round((VIEW - this.title.width) / 2);
    ui.text(VIEW / 2, 60, STR.lost.reached[reached]!, INK.white, STR.lost.reached[reached]!.length > 24 ? 'tiny' : 'arcade');
    ui.text(VIEW / 2, 77, `${STR.lost.score} ${String(cup.points).padStart(6, '0')}`, INK.yellow);
    ui.text(VIEW / 2, 98, STR.lost.line, INK.dim, 'tiny');
    ui.legend([{ intents: ['shoot'], text: STR.lost.on }]);
    hud.set({ score: cup.points });
    sfx('groan');
    freshMenu();
  }

  override update(_time: number, deltaMs: number): void {
    music.play(DEFEAT);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.t += dt;
    const cam = 122;
    this.arena.update(cam, this.t, false);
    const s = sheetsOf(this);
    for (const p of this.people) p.f.still(p.x + cam, p.y, 0, cam, s.player[p.move]!.at + frameAt(MOVES[p.move], this.t + p.late, true), p.flip);
    this.title.setAlpha(Math.floor(this.t * 2.5) % 4 === 3 ? 0.5 : 1);
    const { go, back } = readPick();
    if (this.t > 0.8 && (go || back)) {
      sfx('confirm');
      this.scene.start('Initials', { cup: this.end.cup });
    }
  }
}
