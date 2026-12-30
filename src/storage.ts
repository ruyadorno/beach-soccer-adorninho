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
};
