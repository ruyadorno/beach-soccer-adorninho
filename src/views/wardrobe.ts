import Phaser from 'phaser';
import type { ClubId, Kit } from '../game/clubs';
import { CLUBS, standOf } from '../game/clubs';
import { dye, dyeStand, paletteOf } from '../game/dye';
import type { PersonId } from '../game/squads';
import type { Sheets } from './people';
import { SCENERY } from './scenery';

export const sheetsOf = (scene: Phaser.Scene): Sheets => scene.cache.json.get('people') as Sheets;

/** Asks for the people's sheets that are not here yet. In a scene's `preload` it waits for them. */
export function loadPeople(scene: Phaser.Scene, ids: readonly PersonId[]): void {
  for (const id of ids) if (!scene.textures.exists(`raw-${id}`)) scene.load.image(`raw-${id}`, `assets/people/${id}.png`);
}

/** The stand of a round, as full as it is by then. */
export function loadStand(scene: Phaser.Scene, seats: number): void {
  for (const k of ['crowd', 'crowd-goal']) if (!scene.textures.exists(`raw-${k}-${seats}`)) scene.load.image(`raw-${k}-${seats}`, `assets/scenery/${k}-${seats}.png`);
}

/** Paints a picture anew on a canvas of its own and cuts it into frames. A texture of that name is replaced. */
function repaint(scene: Phaser.Scene, from: string, key: string, w: number, h: number, paint: (px: Uint8ClampedArray) => void): void {
  const src = scene.textures.get(from).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  paint(data.data);
  ctx.putImageData(data, 0, 0);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  // A canvas is as good as a picture here, whatever the types say.
  scene.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth: w, frameHeight: h });
}

/** One person in a kit, under a name of the scene's choosing. */
export function dress(scene: Phaser.Scene, id: PersonId, kit: Kit, key: string): void {
  const s = sheetsOf(scene);
  repaint(scene, `raw-${id}`, key, s.w, s.h, (px) => dye(px, paletteOf(kit, s.regions)));
}

/** All thirty-two on the small sheet, in one kit. */
export function dressEverybody(scene: Phaser.Scene, kit: Kit, key: string): void {
  const s = sheetsOf(scene);
  repaint(scene, 'raw-everybody', key, s.w, s.h, (px) => dye(px, paletteOf(kit, s.regions)));
}

/** The stand with the fans of two clubs in it. */
export function dressStand(scene: Phaser.Scene, seats: number, us: ClubId, them: ClubId): void {
  const { w, h } = SCENERY.crowd;
  for (const k of ['crowd', 'crowd-goal']) repaint(scene, `raw-${k}-${seats}`, k, w, h, (px) => dyeStand(px, standOf(us), standOf(them)));
}

/** The club's crest, at one of the three sizes it is drawn in. */
export const crest = (scene: Phaser.Scene, club: ClubId, size: 15 | 30 | 44, x: number, y: number): Phaser.GameObjects.Image => scene.add.image(x, y, `crests-${size}`, CLUBS.indexOf(club)).setOrigin(0, 0);

/** The frame of somebody on the small sheet. */
export function extra(scene: Phaser.Scene, id: PersonId, move: 'idle' | 'celebrate' | 'sad', seconds: number): number {
  const e = sheetsOf(scene).everybody;
  const [n, ms] = move === 'idle' ? [4, 220] : move === 'celebrate' ? [6, 95] : [2, 400];
  return e.order.indexOf(id) * e.cols + e[move] + (Math.floor((seconds * 1000) / ms) % n);
}
