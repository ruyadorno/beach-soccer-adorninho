import { version } from '../package.json';

/** Size of the play view. The whole game is laid out in these game pixels. */
export const VIEW = 240;

export const HOME_URL = 'https://ruyadorno.com';
/** The address people read. It is written on the title and on the boards, never a link. */
export const SHOWN_ADDRESS = 'adorninho.com';
/** Where the game lives, for the links that are shared. */
export const GAME_URL = 'https://ruyadorno.com/beach-soccer-adorninho/';
/**
 * The game's version, as the title shows it in its corner. It is the `version` of package.json and
 * follows semver: the number is changed there and nowhere else (README, Versions).
 */
export const VERSION = `v${version}`;
