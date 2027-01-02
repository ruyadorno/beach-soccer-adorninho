import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SAMBA } from '../audio/songs';
import { GAME_URL, SHOWN_ADDRESS, VERSION, VIEW } from '../config';
import { roundOf } from '../game/cup';
import { kitOf } from '../game/clubs';
import { Match } from '../game/match';
import { clamp } from '../game/rng';
import { fill, points } from '../game/share';
import { STICKERS, countStickers } from '../game/stickers';
import { ADORNINHO, BIA, JAMANTA, TRANCA, boardFor } from '../game/squads';
import { Stroll } from '../game/stroll';
import { freshMenu, readMenu } from '../input/menu';
import { storage } from '../storage';
import { STR } from '../strings';
import { MATCH, PITCH, STROLL } from '../tuning';
import { hud } from '../ui/hud';
import { paintKeyArt } from '../ui/postcard';
import { shareSheet } from '../ui/share';
import { fitCamera } from '../view';
import { Arena } from '../views/arena';
import { Show } from '../views/show';
import { INK, Layer } from '../views/ui';
import { dress, dressStand, loadPeople } from '../views/wardrobe';

type Item = 'play' | 'resume' | 'fresh' | 'practice' | 'story' | 'tips' | 'scores' | 'album' | 'share';
const TOP = 87;
const STEP = 1 / 120;

/** The title: the logo over the beach, Adorninho taking the ball up and down it, and the menu. */
export class TitleScene extends Phaser.Scene {
  private arena!: Arena;
  private match!: Match;
  private stroll!: Stroll;
  private show!: Show;
  private rest = 0;
  private cam = 0;
  /** Which way the view looks, from -1 to 1: it swings round after he turns. */
  private look = 1;
  private items: Item[] = [];
  private labels: Phaser.GameObjects.BitmapText[] = [];
  private cursor!: Phaser.GameObjects.BitmapText;
  private line = 12;
  private selected = 0;
  private t = 0;

  constructor() {
    super('Title');
  }

  preload(): void {
    loadPeople(this, ['adorninho']);
  }

  create(): void {
    fitCamera(this).setBackgroundColor('#120e16');
    this.t = 0;
    this.selected = 0;
    dressStand(this, 0, 'vultures', 'porks');
    dress(this, 'adorninho', kitOf('vultures'), 'p0');
    this.arena = new Arena(this, boardFor(Math.floor(Date.now() / 60000)));
    this.match = new Match({ people: [ADORNINHO, TRANCA, BIA, JAMANTA], seed: Date.now() >>> 0, alone: true });
    this.stroll = new Stroll(this.match);
    this.show = new Show(this, ['p0']);
    this.rest = 0;
    this.look = this.match.hero.face;
    this.cam = this.aim();

    const cup = storage.cup();
    this.items = [...(cup ? (['resume', 'fresh'] as const) : (['play'] as const)), 'practice', 'story', 'tips', 'scores', 'album', 'share'];
    this.line = cup ? 12 : 13;
    const menu = new Layer(this);
    menu.shade(0.4);
    menu.add(this.add.rectangle(22, 60, 196, 16, 0x1a0c30, 0.85).setOrigin(0, 0));
    menu.add(this.add.image(VIEW / 2, 8, 'title').setOrigin(0.5, 0));
    const words = (k: Item): string => {
      if (k === 'album') return `${STR.title.album} ${countStickers(storage.album())}/${STICKERS.length}`;
      return STR.title[k];
    };
    this.labels = this.items.map((k, i) => menu.text(74, TOP + i * this.line, words(k), INK.white, 'arcade', 0));
    const wide = Math.max(...this.labels.map((l) => l.width)) + 34;
    const left = Math.round((VIEW - wide) / 2);
    menu.panel(left, TOP - 7, wide, this.items.length * this.line + 11, 0.9);
    this.labels.forEach((l) => (l.x = left + 22));
    this.cursor = menu.text(left + 8, TOP, '>', INK.yellow, 'arcade', 0);
    const dare = storage.dare();
    menu.text(VIEW / 2, 214, dare ? fill(STR.scores.dare, { name: dare.name, score: points(dare.score) }) : cup ? STR.cup.rounds[roundOf(cup)]! : SHOWN_ADDRESS, dare ? INK.pink : INK.white, 'tiny');
    menu.legend([
      { intents: ['stick'], text: STR.title.choose },
      { intents: ['pass', 'shoot'], text: STR.title.ok },
    ]);
    // The version, small in the corner, beside the hints and out of their way.
    menu.text(VIEW - 3, VIEW - 13, VERSION, INK.dim, 'tiny', 1);
    hud.set({ score: cup?.points ?? 0, period: 1, goals: [0, 0], time: MATCH.seconds });
    freshMenu();
    this.paint();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => shareSheet.close());
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    music.play(SAMBA);
    this.t += dt;
    this.run(dt);
    this.cursor.alpha = Math.floor(this.t * 4) % 2 === 0 ? 1 : 0.5;
    if (shareSheet.isOpen) return;
    const { step, ok } = readMenu();
    if (step !== 0) {
      this.selected = (this.selected + step + this.items.length) % this.items.length;
      sfx('blip');
      this.paint();
    }
    if (!ok) return;
    sfx('confirm');
    this.go(this.items[this.selected]!);
  }

  private go(item: Item): void {
    switch (item) {
      case 'play':
      case 'fresh':
        // The first time, the story comes before the cup.
        if (storage.seenStory()) this.scene.start('Club');
        else this.scene.start('Story', { next: 'Club' });
        break;
      case 'resume':
        this.scene.start('Bracket');
        break;
      case 'practice':
        this.scene.start('Match', { practice: true });
        break;
      case 'story':
        this.scene.start('Story', { next: 'Title' });
        break;
      case 'tips':
        this.scene.start('Tips');
        break;
      case 'scores':
        this.scene.start('Scores');
        break;
      case 'album':
        this.scene.start('Album');
        break;
      case 'share':
        shareSheet.open({ picture: paintKeyArt, text: `${STR.name}. ${STR.share.game} ${GAME_URL}`, fileName: 'adorninho-beach-soccer' });
        break;
    }
  }

  /** Where the view wants to be: on him, looking a little ahead. */
  private aim(): number {
    const { hero } = this.match;
    return clamp(hero.x + STROLL.ahead * this.look - VIEW / 2, -70, PITCH.length + 70 - VIEW);
  }

  /** Behind the menu he plays by the same rules as in a match, so the ball and the turns are the real ones. */
  private run(dt: number): void {
    const m = this.match;
    for (this.rest += dt; this.rest >= STEP; this.rest -= STEP) m.step(STEP, this.stroll.order());
    this.show.hear(m, m.take());
    this.look += (m.hero.face - this.look) * (1 - Math.exp(-STROLL.swing * dt));
    this.cam += (this.aim() - this.cam) * (1 - Math.exp(-STROLL.ease * dt));
    this.arena.update(this.cam, this.t, false);
    this.show.draw(m, this.cam, dt);
  }

  private paint(): void {
    this.labels.forEach((l, i) => l.setTint(i === this.selected ? INK.yellow : INK.white));
    this.cursor.y = TOP + this.selected * this.line;
  }
}
