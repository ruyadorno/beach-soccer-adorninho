import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { type ClubId, codeOf } from '../game/clubs';
import { type Cup, field, rivalOf, roundOf } from '../game/cup';
import { freshMenu, readPick } from '../input/menu';
import { storage } from '../storage';
import { STR } from '../strings';
import { CUP, MATCH } from '../tuning';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';
import { Backing } from '../views/backing';
import { INK } from '../views/ui';
import { crest, loadPeople, loadStand } from '../views/wardrobe';

const SIDE = 21;
const XS = [4, 42, 76] as const;

/** Where a club stands in a round. The two halves of the draw come in from the sides and meet under the cup. */
export function place(round: number, i: number): [x: number, y: number] {
  if (round === 3) return [i ? 123 : 96, 88];
  const half = 8 >> round;
  const left = i < half;
  const y = 19 + ((left ? i : i - half) + 0.5) * ((8 * 23.4) / half) - SIDE / 2;
  return [left ? XS[round as 0 | 1 | 2] : 240 - XS[round as 0 | 1 | 2] - SIDE, Math.round(y)];
}

/** The road to the final: who beat whom so far, and who is next. */
export class BracketScene extends Phaser.Scene {
  private back!: Backing;
  private cup!: Cup;
  private mine!: Phaser.GameObjects.Rectangle;
  private t = 0;

  constructor() {
    super('Bracket');
  }

  preload(): void {
    const cup = storage.cup();
    if (!cup) return;
    // What the match will need, while the draw is looked at.
    loadPeople(this, ['adorninho', cup.mate, ...cup.pairs[rivalOf(cup)]!]);
    loadStand(this, roundOf(cup));
  }

  create(): void {
    const cup = storage.cup();
    if (!cup) {
      this.scene.start('Title');
      return;
    }
    this.cup = cup;
    this.t = 0;
    const round = roundOf(cup);
    fitCamera(this).setBackgroundColor('#120e16');
    this.back = new Backing(this, STR.cup.rounds[round]!, 0.8, round, [cup.club, rivalOf(cup)]);
    const { ui } = this.back;
    const lines = ui.add(this.add.graphics(), ui.depth - 0.2);
    const left = Array.from({ length: CUP.rounds }, (_, r) => (r <= round ? field(cup, r) : undefined));

    for (let r = 1; r < CUP.rounds; r++) {
      const n = CUP.clubs >> r;
      for (let i = 0; i < n; i++) {
        const [tx, ty] = place(r, i);
        for (const k of [0, 1]) {
          const [sx, sy] = place(r - 1, i * 2 + k);
          const won = left[r] !== undefined && left[r]![i] === left[r - 1]![i * 2 + k];
          const hot = won && left[r]![i] === cup.club;
          const from = sx < 120 ? sx + SIDE : sx;
          const to = tx > sx ? tx : tx + SIDE;
          const mid = Math.round((from + to) / 2);
          const [y1, y2] = [sy + 10.5, ty + 10.5];
          lines.lineStyle(hot ? 2 : 1, hot ? INK.yellow : won ? 0x9686dc : 0x4a3a80, 1);
          const path = r === 3 ? [from, y1, tx + 10.5, y1, tx + 10.5, y1 > ty ? ty + SIDE : ty] : [from, y1, mid, y1, mid, y2, to, y2];
          for (let p = 0; p + 3 < path.length; p += 2) lines.lineBetween(path[p]!, path[p + 1]!, path[p + 2]!, path[p + 3]!);
        }
      }
    }
    this.mine = ui.add(this.add.rectangle(0, 0, SIDE + 2, SIDE + 2).setOrigin(0, 0).setStrokeStyle(1, INK.yellow), ui.depth + 1);
    for (let r = 0; r < CUP.rounds; r++) {
      for (let i = 0; i < CUP.clubs >> r; i++) {
        const [x, y] = place(r, i);
        ui.add(this.add.rectangle(x, y, SIDE, SIDE, 0x1c143c).setOrigin(0, 0).setStrokeStyle(1, 0x4a3a8c), ui.depth - 0.1);
        const club: ClubId | undefined = left[r]?.[i];
        if (!club) {
          ui.text(x + 11, y + 7, '?', 0x54449a);
          continue;
        }
        const c = ui.add(crest(this, club, 15, x + 3, y + 3));
        // Whoever is out stays on the board as a shadow.
        if (left[r + 1] && !left[r + 1]!.includes(club)) c.setAlpha(0.28);
        if (club === cup.club && r === round) this.mine.setPosition(x - 1, y - 1);
      }
    }
    ui.add(this.add.image(120, 58, 'story-cup'));

    const rival = rivalOf(cup);
    ui.panel(68, 172, 104, 49);
    ui.text(120, 176, STR.cup.next, INK.dim, 'tiny');
    ui.add(crest(this, cup.club, 30, 73, 185));
    ui.add(crest(this, rival, 30, 137, 185));
    ui.text(120, 186, codeOf(cup.club));
    ui.text(120, 196, 'V', INK.yellow);
    ui.text(120, 206, codeOf(rival));
    ui.legend([
      { intents: ['shoot'], text: STR.cup.go },
      { intents: ['pass'], text: STR.cup.leave },
    ]);
    hud.set({ score: cup.points, period: 1, goals: [0, 0], time: MATCH.seconds });
    freshMenu();
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.back || !this.scene.isActive()) return;
    music.play(SAMBA);
    const dt = Math.min(0.05, deltaMs / 1000);
    this.t += dt;
    this.back.update(dt);
    this.mine.setAlpha(Math.floor(this.t * 4) % 2 ? 0.45 : 1);
    const { go, back } = readPick();
    if (go) {
      sfx('confirm');
      this.scene.start('Match', { cup: this.cup });
    } else if (back) {
      sfx('blip');
      this.scene.start('Title');
    }
  }
}
