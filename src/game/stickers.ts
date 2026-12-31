import { CUP, STICKER } from '../tuning';
import { type Cup, isChampion, roundOf } from './cup';
import type { Match } from './match';

/** The album: what earns each sticker is in the strings, and is checked here. The pictures are in this order (`tools/art/stickers.py`). */
export const STICKERS = [
  { id: 'first' },
  { id: 'assist' },
  { id: 'steal' },
  { id: 'slide' },
  { id: 'volley' },
  { id: 'bike' },
  { id: 'hat' },
  { id: 'clean' },
  { id: 'late' },
  { id: 'hands' },
  { id: 'meteor' },
  { id: 'frost' },
  { id: 'power' },
  { id: 'quarter' },
  { id: 'semi' },
  { id: 'final' },
  { id: 'cup' },
  { id: 'wall', secret: true },
  { id: 'wave', secret: true },
  { id: 'under', secret: true },
] as const satisfies ReadonlyArray<{ id: string; secret?: true }>;
export type StickerId = (typeof STICKERS)[number]['id'];
export const STICKER_COLUMNS = 5;
export const STICKER_SIDE = 38;

/** The day each sticker was earned. */
export type Album = Partial<Record<StickerId, string>>;

export const isSecret = (id: StickerId): boolean => STICKERS.some((s) => s.id === id && 'secret' in s);
export const stickerIndex = (id: StickerId): number => STICKERS.findIndex((s) => s.id === id);
export const countStickers = (a: Album): number => STICKERS.filter((s) => a[s.id] !== undefined).length;

/** Whatever came out of storage, as a clean album. */
export function cleanAlbum(raw: unknown): Album {
  if (typeof raw !== 'object' || raw === null) return {};
  const got = raw as Record<string, unknown>;
  return Object.fromEntries(STICKERS.filter((s) => typeof got[s.id] === 'string').map((s) => [s.id, got[s.id]])) as Album;
}

/** The stickers a match has earned so far. `over` is what the final whistle settles. */
export function earnedIn(m: Match): StickerId[] {
  const t = m.tally;
  const { goals, mine } = t;
  const won = m.phase === 'over' && m.winner === 0;
  const tests: Partial<Record<StickerId, boolean>> = {
    first: mine.length > 0,
    assist: goals.some((g) => g.assist),
    steal: t.steals >= STICKER.steals,
    slide: t.slides >= STICKER.slides,
    volley: mine.some((g) => g.kind === 'volley' || g.kind === 'head'),
    bike: mine.some((g) => g.kind === 'bike'),
    hat: mine.some((g) => mine.filter((o) => o.period === g.period).length >= 3),
    clean: won && m.score[1] === 0,
    late: mine.some((g) => g.late),
    hands: t.penaltiesSaved > 0,
    meteor: mine.some((g) => g.shot === 'meteor'),
    frost: mine.some((g) => g.shot === 'frost'),
    power: mine.some((g) => g.fired),
    wall: mine.some((g) => g.board),
    wave: t.wave,
    under: won && t.behind >= 2,
  };
  return STICKERS.map((s) => s.id).filter((id) => tests[id]);
}

/** The stickers for how far a cup has gone. */
export function earnedBy(cup: Cup): StickerId[] {
  const out: StickerId[] = [];
  if (isChampion(cup)) out.push('cup');
  const at = isChampion(cup) ? CUP.rounds - 1 : roundOf(cup);
  if (at >= 1) out.push('quarter');
  if (at >= 2) out.push('semi');
  if (at >= 3) out.push('final');
  return out;
}

/** The album with the new ones in it, and which of them are new. */
export function addStickers(album: Album, ids: readonly StickerId[], day: string): { album: Album; fresh: StickerId[] } {
  const fresh = ids.filter((id, i) => album[id] === undefined && ids.indexOf(id) === i);
  return { album: fresh.length ? { ...album, ...Object.fromEntries(fresh.map((id) => [id, day])) } : album, fresh };
}
