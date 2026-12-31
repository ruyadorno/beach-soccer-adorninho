import { type Cup, readCup } from './game/cup';
import { type ScoreEntry, cleanBoard } from './game/leaderboard';
import type { Dare } from './game/share';
import { type Album, cleanAlbum } from './game/stickers';

/**
 * What the game remembers between visits, in the browser's localStorage.
 * Every read and write is guarded: private browsing or a full disk must never stop a game.
 */
const PREFIX = 'adorninhos-beach-soccer.';

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // nothing to do: the game goes on without saving
  }
}

let played = 0;

export const storage = {
  /** The language chosen in the menu, if one was: until then the browser's own decides (src/strings.ts). */
  lang: (): string | undefined => {
    const v = read('lang');
    return typeof v === 'string' ? v : undefined;
  },
  /** True when the choice was kept, which private browsing may refuse. */
  saveLang: (lang: string): boolean => {
    write('lang', lang);
    return read('lang') === lang;
  },

  sound: (): boolean => read('sound') !== false,
  saveSound: (on: boolean): void => write('sound', on),
  music: (): boolean => read('music') !== false,
  saveMusic: (on: boolean): void => write('music', on),

  /** Counts a match as it begins and says which one it is, so that each has the next board. */
  nextMatch: (): number => {
    const v = read('matches');
    const n = typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : played;
    played = n + 1;
    write('matches', played);
    return n;
  },

  /** The cup that is still going on, kept between its matches. */
  cup: (): Cup | undefined => readCup(read('cup')),
  saveCup: (cup: Cup | undefined): void => write('cup', cup ?? null),
  /** The club and the teammate picked last, where the pickers begin. */
  lastPick: (): { club?: string; mate?: string } => {
    const v = read('pick');
    return typeof v === 'object' && v !== null ? (v as { club?: string; mate?: string }) : {};
  },
  savePick: (club: string, mate: string): void => write('pick', { club, mate }),

  board: (): ScoreEntry[] => cleanBoard(read('board')),
  saveBoard: (board: readonly ScoreEntry[]): void => write('board', board),
  lastName: (): string | undefined => {
    const v = read('name');
    return typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? v : undefined;
  },
  saveLastName: (name: string): void => write('name', name),

  album: (): Album => cleanAlbum(read('album')),
  saveAlbum: (album: Album): void => write('album', album),

  seenStory: (): boolean => read('story') === true,
  saveSeenStory: (): void => write('story', true),

  /** A friend's score, out of the link that was opened. */
  dare: (): Dare | undefined => {
    const v = read('dare') as Dare | null | undefined;
    return v && typeof v.name === 'string' && typeof v.score === 'number' ? v : undefined;
  },
  saveDare: (dare: Dare | undefined): void => write('dare', dare ?? null),
};
