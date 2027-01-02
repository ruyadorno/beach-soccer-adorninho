import { BENCH } from './app';
import { type Visit, cleanVisits } from './game/diary';
import { type Cup, readCup } from './game/cup';
import { type ScoreEntry, cleanBoard } from './game/leaderboard';
import type { Dare } from './game/share';
import type { Saved } from './game/match';
import { STYLE_IDS, type Styles } from './game/styles';
import { BOARDS, type Board } from './game/squads';
import { type Album, cleanAlbum } from './game/stickers';

/**
 * What the game remembers between visits, in the browser's localStorage.
 * Every read and write is guarded: private browsing or a full disk must never stop a game.
 */
const PREFIX = 'adorninhos-beach-soccer.';

/** The bench plays by itself, so it neither sees nor touches what belongs to the player. */
const ours = (key: string): boolean => !BENCH || key.startsWith('bench') || key === 'visits';

function read(key: string): unknown {
  if (!ours(key)) return undefined;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  if (!ours(key)) return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // nothing to do: the game goes on without saving
  }
}

export interface KeptMatch {
  so: Saved;
  board: Board;
  /** How everybody plays in it. A match kept before there was such a thing has none. */
  styles?: Styles;
}

/** Which match of which cup it is. */
const nameOf = (c: Cup): string => `${c.seed} ${c.club} ${c.mate} ${c.results.length}`;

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
  /** A match of the cup that is being played, for when the page goes away in the middle of it. */
  match: (cup: Cup): KeptMatch | undefined => {
    const v = read('match') as (KeptMatch & { cup: string }) | null | undefined;
    if (!v || v.cup !== nameOf(cup)) return undefined;
    const { so, board } = v;
    const numbers = so && [so.period, so.left, so.points, so.bar, so.side, so.score?.[0], so.score?.[1], so.tally?.steals];
    return numbers && numbers.every(Number.isFinite) && Array.isArray(so.tally.goals) && BOARDS.includes(board) ? { so, board, styles: v.styles?.length === 3 && v.styles.every((s) => STYLE_IDS.includes(s)) ? v.styles : undefined } : undefined;
  },
  saveMatch: (cup: Cup, m: KeptMatch): void => write('match', { ...m, cup: nameOf(cup) }),
  dropMatch: (): void => write('match', null),
  /** The club and the teammate picked last, where the pickers begin. */
  lastPick: (): { club?: string; mate?: string } => {
    const v = read('pick');
    return typeof v === 'object' && v !== null ? (v as { club?: string; mate?: string }) : {};
  },
  savePick: (club: string, mate: string): void => write('pick', { club, mate }),

  bench: (): unknown => read('bench'),
  saveBench: (v: unknown): void => write('bench', v),
  /** Something as large as a match, only to have it written. */
  saveLoad: (v: unknown): void => write('bench-load', v),
  /** How the last visits went (`src/game/diary.ts`). */
  visits: (): Visit[] => cleanVisits(read('visits')),
  saveVisits: (v: readonly Visit[]): void => write('visits', v),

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
