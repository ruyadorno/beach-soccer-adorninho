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
  buttons: { run: 'Run, and twice to turn round', sea: 'Toward the sea, and twice to pass or slide', stand: 'Toward the stand, and twice to shoot or poke', sound: 'Sound', pause: 'Pause', options: 'Options' },
  rotate: 'Turn your phone upright to play',
  title: { play: 'PLAY', controls: 'CONTROLS', choose: 'CHOOSE', ok: 'OK', poc: 'PROOF OF CONCEPT' },
  /** A line to a move, 34 letters at most. */
  how: {
    buttons: 'THE THREE BUTTONS',
    keys: 'KEYBOARD OR GAMEPAD',
    run: 'RUN. HOLD: SPRINT. TWICE: TURN',
    lanes: 'UP AND DOWN THE SAND',
    pass: 'TWICE: PASS. NO BALL: SLIDE',
    shoot: 'TWICE: SHOOT. NO BALL: POKE',
    power: 'HOLD THE SECOND FOR POWER',
    stop: 'TOGETHER: STOP AND SHIELD',
    arrows: 'ARROWS',
    move: 'RUN. TWICE OR SHIFT: SPRINT',
    keyPass: 'PASS. NO BALL: SLIDE',
    keyShoot: 'SHOOT. NO BALL: POKE',
    keyPower: 'HOLD FOR POWER, ARROWS TO AIM',
    go: 'GO ON',
  },
  match: { goal: 'GOAL!', bicycle: 'BICYCLE!', volley: 'VOLLEY!', header: 'HEADER!', against: 'GOAL', own: 'OWN GOAL', foul: 'FOUL!', golden: 'NEXT GOAL WINS', kickoff: 'READY?', end: 'FULL TIME', call: 'HERE!' },
  over: { won: 'YOU WIN!', lost: 'GAME OVER', drawn: 'A DRAW', again: 'PLAY AGAIN', title: 'TITLE', points: 'POINTS' },
  pause: { title: 'PAUSED', resume: 'RESUME', sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', restart: 'RESTART', quit: 'QUIT', language: 'LANGUAGE', back: 'BACK' },
};
export type Words = typeof EN;
