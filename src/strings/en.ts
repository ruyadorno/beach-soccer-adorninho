/**
 * Every piece of interface text, in English. Each other language is a second copy of this object
 * with the same keys (src/strings/pt.ts, src/strings/fr.ts), and src/strings.ts picks the one the browser asks for.
 */
export const EN = {
  name: "Adorninho's Beach Soccer",
  /** The language's own name for itself, which is how the menu lists it in every language. */
  language: 'ENGLISH',
  html: 'en',
  hud: { score: 'SCORE', period: 'PERIOD', goals: 'GOALS', time: 'TIME' },
  buttons: { stick: 'Joystick: run any way', pass: 'Pass, or slide without the ball', shoot: 'Shoot, or poke without the ball', sound: 'Sound', pause: 'Pause', options: 'Options' },
  rotate: 'Turn your phone upright to play',
  title: { play: 'PLAY', controls: 'CONTROLS', choose: 'CHOOSE', ok: 'OK', poc: 'PROOF OF CONCEPT' },
  /** A line to a move, 34 letters at most. */
  how: {
    buttons: 'THE CONSOLE',
    keys: 'KEYBOARD OR GAMEPAD',
    run: 'JOYSTICK: RUN ANY WAY',
    sprint: 'PUSH IT TO THE RIM: SPRINT',
    pass: 'PASS. NO BALL: SLIDE',
    shoot: 'SHOOT. NO BALL: POKE',
    power: 'HOLD EITHER FOR POWER',
    lob: 'TWICE: LOB OVER EVERYBODY',
    trick: 'TWICE: BICYCLE OR VOLLEY',
    arrows: 'ARROWS',
    move: 'RUN. TWICE OR SHIFT: SPRINT',
    likePass: 'THE SAME AS YELLOW',
    likeShoot: 'THE SAME AS GREEN',
    go: 'GO ON',
  },
  /** What turns up on the sand (src/game/powers.ts): a page of them, and the word over whoever picks one up. */
  things: {
    title: 'ON THE SAND',
    pao: 'CHEESE BREAD: FASTER LEGS',
    gold: 'GOLDEN COCONUT: METEOR SHOT',
    ice: 'COLD COCONUT: FREEZING SHOT',
    hibiscus: 'HIBISCUS: A BETTER TEAM',
    crab: 'CRAB: SLOWS THE RIVALS',
    jelly: 'JELLYFISH: IT STINGS. AVOID!',
  },
  taken: {
    pao: 'FAST!',
    gold: 'METEOR BALL!',
    ice: 'ICE BALL!',
    hibiscus: 'TEAM UP!',
    crab: 'CRAB ATTACK!',
    jelly: 'OUCH!',
  },
  match: { goal: 'GOAL!', bicycle: 'BICYCLE!', volley: 'VOLLEY!', header: 'HEADER!', against: 'GOAL', own: 'OWN GOAL', foul: 'FOUL!', golden: 'NEXT GOAL WINS', kickoff: 'READY?', end: 'FULL TIME', meteor: 'METEOR!', frost: 'ICE SHOT!' },
  over: { won: 'YOU WIN!', lost: 'GAME OVER', drawn: 'A DRAW', again: 'PLAY AGAIN', title: 'TITLE', points: 'POINTS' },
  pause: { title: 'PAUSED', resume: 'RESUME', sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', restart: 'RESTART', quit: 'QUIT', language: 'LANGUAGE', back: 'BACK' },
};
export type Words = typeof EN;
