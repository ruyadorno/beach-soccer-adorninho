import Phaser from 'phaser';
import type { ClubId, Kit } from '../game/clubs';
import { CLUBS, standOf } from '../game/clubs';
import { dye, dyeStand, paletteOf } from '../game/dye';
import type { PersonId } from '../game/squads';
import { pack } from '../game/pack';
import type { Sheets } from './people';
import { SCENERY } from './scenery';

export const sheetsOf = (scene: Phaser.Scene): Sheets => scene.cache.json.get('people') as Sheets;

/** Asks for the people's sheets that are not here yet. In a scene's `preload` it waits for them. */
export function loadPeople(scene: Phaser.Scene, ids: ReadonlyArray<PersonId | 'everybody'>): void {
  for (const id of ids) if (!scene.textures.exists(`raw-${id}`)) scene.load.image(`raw-${id}`, `assets/people/${id}.png`);
}

/** The stand of a round, as full as it is by then. */
export function loadStand(scene: Phaser.Scene, seats: number): void {
  for (const k of ['crowd', 'crowd-goal']) if (!scene.textures.exists(`raw-${k}-${seats}`)) scene.load.image(`raw-${k}-${seats}`, `assets/scenery/${k}-${seats}.png`);
}

/** Forgets a texture. Safari keeps the room of its canvas for a while after nobody needs it, unless it has no size. */
function drop(scene: Phaser.Scene, key: string): void {
  if (!scene.textures.exists(key)) return;
  const was: unknown = scene.textures.get(key).getSourceImage();
  scene.textures.remove(key);
  if (was instanceof HTMLCanvasElement) was.width = was.height = 0;
}

/** Paints a picture anew on a canvas of its own. */
function painted(scene: Phaser.Scene, from: string, paint: (px: Uint8ClampedArray) => void): [HTMLCanvasElement, ImageData] {
  const src = scene.textures.get(from).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  paint(data.data);
  ctx.putImageData(data, 0, 0);
  return [canvas, data];
}

/** The same, cut into frames. A texture of that name is replaced. */
function repaint(scene: Phaser.Scene, from: string, key: string, w: number, h: number, paint: (px: Uint8ClampedArray) => void): void {
  const [canvas] = painted(scene, from, paint);
  drop(scene, key);
  // A canvas is as good as a picture here, whatever the types say.
  scene.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth: w, frameHeight: h });
}

/**
 * One person in a kit, under a name of the scene's choosing. Most of a sheet is the air round him, and
 * a phone has little room for pictures, so what is kept is his frames without it, side by side.
 */
export function dress(scene: Phaser.Scene, id: PersonId, kit: Kit, key: string): void {
  const s = sheetsOf(scene);
  const [full, data] = painted(scene, `raw-${id}`, (px) => dye(px, paletteOf(kit, s.regions)));
  const { places, height } = pack(data, s.w, s.h, PACKED);
  const canvas = document.createElement('canvas');
  canvas.width = PACKED;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  for (const p of places) if (p.w) ctx.drawImage(full, p.sx, p.sy, p.w, p.h, p.x, p.y, p.w, p.h);
  full.width = full.height = 0;
  drop(scene, key);
  const texture = scene.textures.addCanvas(key, canvas)!;
  places.forEach((p, i) => texture.add(i, 0, p.x, p.y, p.w || 1, p.h || 1)!.setTrim(s.w, s.h, p.sx % s.w, p.sy % s.h, p.w || 1, p.h || 1));
}

/** How wide a packed sheet is. */
const PACKED = 512;

/** Lets go of the pictures a match does not need. The scenes that do ask for them again. */
export function tidy(scene: Phaser.Scene): void {
  for (const key of scene.textures.getTextureKeys()) {
    const stand = key === 'raw-crowd-0' || key === 'raw-crowd-goal-0';
    if (key.startsWith('everybody') || (key.startsWith('raw-') && !stand)) drop(scene, key);
  }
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
