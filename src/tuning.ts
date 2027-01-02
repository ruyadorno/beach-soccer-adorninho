/**
 * Every speed, distance and timing of the game. Pixels and seconds unless it says otherwise;
 * Adorninho is 48 pixels tall. The pitch's numbers match `tools/art/pitch.py`, which paints it.
 */

/**
 * The pitch. x runs along it, y into it as rows of the view (`back` under the boards, `front` at
 * the sea), z up. `shear` is how far a line across it leans.
 */
export const PITCH = {
  length: 480,
  back: 80,
  front: 206,
  mid: 143,
  /** Sand behind each goal line, up to the low board there. */
  margin: 46,
  area: 90,
  shear: 0.2,
  /** Where a man can stand. */
  top: 92,
  bottom: 206,
} as const;

export const GOAL = { from: PITCH.mid - 21, to: PITCH.mid + 21, tall: 46, deep: 22, /** A ball this close to the frame is off it. */ frame: 3.5 } as const;

export const BALL = {
  gravity: 430,
  /** Speed kept on landing: upward, and along the sand. */
  bounce: 0.4,
  keep: 0.58,
  /** How far a landing may send it astray, as a share of its speed. */
  scatter: 0.14,
  /** Landing slower than this it stays down. */
  dead: 42,
  roll: 5.6,
  stop: 7,
  /** Speed kept off a board, off a post. */
  board: 0.55,
  post: 0.6,
  radius: 5,
} as const;

export const SEA = { period: 3.6, rest: 226, reach: 17, /** What the wave gives the ball on its way out. */ push: -78 } as const;

export const PACE = {
  jog: 67,
  sprint: 95,
  lane: 56,
  /** Each point of PACE over or under 4 changes a man's speed by this share. */
  perPoint: 0.045,
  /** How fast he reaches the speed he wants, per second. Sand is slow. */
  grip: 9,
  /** Degrees a second he turns on the spot. */
  turn: 760,
} as const;

export const CARRY = {
  /** How far ahead of him the ball is when his toe meets it, and under his sole when he stands. */
  lead: 14,
  rest: 11,
  /** Going away from us his body would hide it, so he keeps it by the side of his foot: this far ahead, and this far to the side. */
  away: { lead: 9, side: 9 },
  /** Coming toward us it is seen whole, right at his toes: this share of the lead. */
  toward: 0.72,
  /** No foot of his gets to a ball further off than this. He has to catch it up. */
  reach: 22,
  /** Toward us and away from us the ground is seen from above, and everything on it is this much shorter. */
  flat: 0.7,
  /** How hard a touch lifts it: it skips over the sand, and does not bounce. */
  hop: 38,
  /** He touches it at every step, with one foot and then the other. No two touches are nearer than `least`. */
  least: 0.1,
  /** A change of way sharper than `bend` (degrees) is a touch of its own: a cut with the inside of the foot, and past `back` the sole rolls it back under him. */
  bend: 20,
  cut: 50,
  back: 115,
  /** How long his foot stays on it to bring it round to the side he turns to. */
  round: { bend: 0.1, cut: 0.2, drag: 0.27 },
  /** Trapping a ball or stopping with it: how long until it lies still under his foot. */
  settle: 0.16,
  /** The ball is his within this distance, and lost beyond `lose`. */
  take: 13,
  lose: 30,
  /** A foot reaches a ball up to this high, a chest up to this high. */
  foot: 16,
  chest: 40,
  /** A ball faster than this is not brought down: it comes off him. Each point of TOUCH adds. */
  hot: 215,
  hotPerPoint: 14,
  /** Whoever has just kicked it leaves it alone for this long. */
  after: 0.32,
} as const;

export const KICK = {
  /** The leg takes this long to reach the ball. */
  swing: 0.1,
  /** How far away the ball may be when it does: on the sand, and in the air, where a whole leg goes out to it. */
  reach: 20,
  far: 25,
  /** From nothing to full power. */
  charge: 0.6,
  /** Speed of a shot, tapped and held. */
  slow: 150,
  fast: 345,
  /** How high a shot is when it gets to the goal, tapped and held. The bar is at 46: held to the end, it can go over. */
  low: 6,
  high: 52,
  steepest: 215,
  /** Each point of SHOT over or under 4: its share of the speed, and of the straying. */
  perPoint: 0.045,
  stray: 7,
  /** Heights where the kick changes: a volley from here, a header or a bicycle from there. */
  volley: 13,
  over: 30,
  /** The power of a special kick, and how long a tap winds up, for a second one to catch it. */
  special: 0.72,
  windup: 0.17,
  /** It strays this many times as far as a plain shot. */
  wild: 2.4,
  /** He flicks the ball up in front of him, or over his head, and waits this long under it. */
  lift: { volley: { up: 140, in: 0.5 }, bike: { up: 196, in: 0.52 } },
  /** What striking it in the air is worth. */
  air: { shoot: 1, volley: 1.16, head: 0.92, bike: 1.22 },
  /** After a kick the lanes bend the ball for this long, this hard. */
  bend: 0.4,
  curl: 270,
  /** A press this early for a ball in the air waits for it. */
  early: 0.75,
} as const;

export const PASS = {
  /** How far it goes, tapped and held to the end. A tap is for the one nearby, and stops short of anybody further off. */
  near: 90,
  far: 320,
  /** Its speed, tapped and held. */
  soft: 135,
  hard: 185,
  /** How long it is in the air, whatever the distance. */
  shortest: 0.3,
  longest: 1.15,
  /** Height it arrives at, held to the end: hip high, ready for a volley. A tap comes along the sand. */
  arrive: 12,
  /** A tap lands after this share of the way, and rolls the rest. */
  lands: 0.8,
  /** Held for more than the way to him, it goes into the space ahead of him, this far at most. */
  ahead: 58,
  /** A lob hangs over everybody. Held to the end it comes down at the height of a head, and tapped a little lower. */
  lob: { slower: 1.45, shortest: 0.95, longest: 1.4, low: 28, arrive: 38 },
  stray: 9,
} as const;

export const STEAL = {
  poke: { /** From the end of a short lunge. */ reach: 23, lunge: 55, at: 0.09, wait: 0.35 },
  /** Shorter than a run-up and slow to get up from: one slide after another must never be faster than running. */
  slide: { reach: 15, speed: 118, from: 0.06, until: 0.26, wait: 1 },
  /** Each point of STEAL over or under 4 adds this to the reach. */
  perPoint: 1.6,
  /** A slide this close to a man before it has met the ball brings him down. */
  body: 18,
  /** With his body in between, a poke gets through this often. */
  shielded: 0.25,
  /** Nobody pokes it off a man who has had it for less than this. */
  breath: 0.7,
  clear: 95,
} as const;

/** The buttons, in seconds. */
export const GESTURE = {
  /** The second press of a double tap comes within this of the first. */
  double: 0.28,
  /** A press shorter than this is a tap, which a second one can turn into a special kick. */
  tap: 0.17,
} as const;

/** The blue joystick. `reach` is how far it goes, in design pixels of the frame; the rest are shares of that. */
export const STICK = { reach: 130, dead: 0.22, /** Pushed this far he sprints. */ rim: 0.82 } as const;

export const MATCH = {
  seconds: 80,
  periods: 3,
  /** Between two of them, while the sides change ends. */
  interval: 2.6,
  /** On a draw, one more minute where the next goal wins. */
  golden: 60,
  kickoff: 1.5,
  goal: 3.4,
  foul: 1.6,
  room: 62,
  /** How far from the middle everybody stands at a kick-off: who takes it, the first of the other side, a teammate, and who minds the goal. */
  lineUp: { kicker: 13, first: 84, mate: 58, last: 158 },
  points: { goal: 1000, air: 500, clear: 2000 },
} as const;

/** One against one from the spot: after a foul in front of the goal, and three each when nobody has won. */
export const PENALTY = {
  /** The ball, from the goal line, the shooter's run-up behind it, where the keeper stands, and where the others wait. */
  from: 74,
  runUp: 26,
  off: 5,
  others: 150,
  each: 3,
  /** Seconds before anybody may shoot, how long Adorninho may take over it, and how long a rival does. */
  ready: 0.9,
  patience: 7,
  rival: [0.7, 1.9],
  /** A rival's run-up comes from this far to the side, straight at the corner he means. Now and then he only pretends. */
  tell: 15,
  fake: 0.14,
  /** Along his line the keeper steps, and a dive takes him this fast for this long. His arms get this far, a little further in a dive, and this high. */
  step: 34,
  dive: { speed: 78, for: 0.2 },
  reach: 8.5,
  stretch: 1.5,
  high: 44,
  /** A rival in the goal goes the right way this often, more with a better GUARD, and so late. */
  read: { least: 0.12, perGuard: 0.06 },
  late: [0.02, 0.12],
  stray: 0.8,
  /** After it, before the next. */
  after: 1.7,
} as const;

export const RIVALS = {
  /** How often one looks up and thinks again. */
  think: 0.24,
  /** Seconds between tries for the ball. */
  tries: [1.6, 3],
  /**
   * The clubs are all alike, but the cup gets harder: from the first round to the final the rivals
   * run nearer to what their legs allow (`effort`), look up more often, try for the ball sooner,
   * and their shots stray less next to those of Adorninho's side.
   */
  rounds: [
    { effort: 0.84, think: 0.29, tries: [2, 3.6], stray: 2.1 },
    { effort: 0.87, think: 0.27, tries: [1.8, 3.3], stray: 1.95 },
    { effort: 0.895, think: 0.25, tries: [1.7, 3.1], stray: 1.8 },
    { effort: 0.92, think: 0.23, tries: [1.5, 2.8], stray: 1.7 },
  ],
} as const;

/**
 * How somebody the game plays likes to play. It is drawn for each of them at every match
 * (`src/game/styles.ts`), and changes what they choose to do and never how good they are at it.
 */
export interface Style {
  /** How far off he goes for something good on the sand, and whether he drops everything for it. */
  fetch: number;
  greedy: boolean;
  /** He shoots from this near, this much more often than most, and this much harder. */
  from: number;
  eager: number;
  hard: number;
  /** The chance of a bicycle or a volley in place of a plain shot. */
  trick: number;
  /** The chance at each look of a pass with a rival on him, and with nobody near, and the share of them that are lobs. */
  pass: number;
  free: number;
  lob: number;
  /** How far ahead of a teammate with the ball he waits. Below nought is behind. */
  ahead: number;
  /** How far he comes out of his goal, as a share of how far the ball is, and the most. */
  out: number;
  most: number;
  /** He thinks the ball is this much nearer than it is, or farther. */
  keen: number;
  /** The chance of a slide, and how long he waits to try again next to the others. */
  slide: number;
  rest: number;
  /** How wide he swings on his way to the goal. */
  weave: number;
}

/** What everybody does when nothing was drawn. */
const PLAIN: Style = { fetch: 80, greedy: false, from: 125, eager: 1, hard: 0, trick: 0, pass: 0.35, free: 0, lob: 0, ahead: 80, out: 0.36, most: 170, keen: 0, slide: 0.05, rest: 1, weave: 44 };

export const STYLES = {
  plain: PLAIN,
  /** Power-ups before anything else, the ball included. */
  hunter: { ...PLAIN, fetch: 600, greedy: true, keen: -15 },
  /** Waits by the other goal and shoots at the first chance. */
  striker: { ...PLAIN, from: 155, eager: 1.7, pass: 0.15, ahead: 150, out: 0.62, most: 300, keen: -10 },
  /** Hardly leaves his own goal. */
  wall: { ...PLAIN, from: 90, free: 0.3, pass: 0.7, ahead: -95, out: 0.2, most: 75, keen: -45, rest: 0.8 },
  /** Shoots from anywhere. */
  cannon: { ...PLAIN, from: 330, eager: 0.75, hard: 0.2, pass: 0.25 },
  /** Passes first. */
  playmaker: { ...PLAIN, from: 95, pass: 0.8, free: 0.28, lob: 0.35, ahead: 55 },
  /** Keeps the ball to himself, all the way in. */
  dribbler: { ...PLAIN, from: 80, eager: 1.1, pass: 0.03, keen: 25, weave: 85 },
  /** After the ball wherever it is, feet first. */
  bulldog: { ...PLAIN, keen: 80, slide: 0.3, rest: 0.6, fetch: 30 },
  /** Nothing plain if it can be done in the air. */
  acrobat: { ...PLAIN, from: 190, eager: 2.2, trick: 0.9, lob: 0.8 },
} as const satisfies Record<string, Style>;

/** What turns up on the sand. The stats are added to a person's own while it lasts. */
export const POWER = {
  /** Seconds of play before the first, and between one and the next. */
  first: 6,
  every: [10, 15],
  most: 2,
  /** It drops from the sky for this long, and lies there until it is this old. */
  fall: 0.55,
  stays: 12,
  reach: 15,
  /** How far from the ball it may land, and how far from anybody. */
  spread: 150,
  room: 46,
  /** Seconds a special ball waits for a shot. */
  loaded: 25,
  pao: { who: 'taker', seconds: 10, stats: { pace: 5 } },
  hibiscus: { who: 'side', seconds: 10, stats: { shot: 2, touch: 3, steal: 3, guard: 2 } },
  crab: { who: 'taker', seconds: 8, stats: { pace: -5, steal: -2 } },
  jelly: { who: 'taker', seconds: 6, stats: { pace: -6, touch: -3 } },
  /** The others go round a crab or a jellyfish this near in their way, and leave this much room. */
  shun: { ahead: 48, room: 24 },
  /** The meteor is this much faster, keeps this much of its speed through a man, and burns for this long. */
  meteor: { pace: 1.35, through: 0.85, lasts: 2.2, down: 0.6 },
  /** Whoever stops the frozen ball is ice for this long. */
  frost: { pace: 1.12, lasts: 2.2, still: 2.4 },
  /** A special ball slower than this is only a ball again. */
  dead: 70,
} as const;

/** Sand in the air. Only the picture knows about it. */
export const SAND = {
  /** Grains for the lightest landing and the heaviest, and how hard that one is. */
  land: [7, 20],
  full: 190,
  /** Grains a second off a ball that rolls at full tilt, and off somebody who slides or sprints. */
  roll: 60,
  slide: 170,
  sprint: 26,
  /** Slower than this nothing is thrown up. */
  still: 28,
  most: 320,
} as const;

/** The light around the things on the sand. */
export const GLOW = { /** Sparkles a second. */ sparkles: 9, rays: 8, /** Seconds the banner stays when somebody picks one up. */ banner: 2 } as const;

/** The mark on whoever has the ball: the ring at his feet, and the seconds it takes to close in on him. */
export const HOLDER = { wide: 36, high: 14, close: 0.22 } as const;

/** The title: he takes the ball up and down the pitch behind the menu. */
export const STROLL = { /** Where he turns back, from each goal line. */ turn: 135, /** Rows he stays between, under the menu and out of the water. */ from: 172, to: 192, /** How far ahead of him the view looks, which keeps his face clear of the menu, and how fast it catches up. */ ahead: 122, swing: 2.5, ease: 2.2 } as const;

/** A goal of ours, seen again. Seconds, and speeds as shares of the real one. */
export const REPLAY = {
  /** What is remembered, how long before the kick it begins and at the least before the goal, and what is shown after the goal. */
  keep: 9,
  before: 2,
  least: 3,
  after: 1.2,
  /** How long everybody celebrates first. */
  wait: 2.4,
  pace: 0.9,
  /** Around the kick, this long either side of it. */
  slow: 0.4,
  around: 0.28,
  /** The joystick all the way back, and all the way forward. */
  back: 2,
  fast: 3,
  dead: 0.25,
} as const;

/**
 * Adorninho's power bar, from 0 to 1. Everything he does puts something in it, and the harder the move the more.
 * Full, it makes him better at everything until it has run out.
 */
export const BAR = {
  try: 0.01,
  pass: 0.03,
  shoot: 0.04,
  /** A volley or a header out of the run of play. */
  air: 0.06,
  steal: 0.06,
  save: 0.08,
  take: 0.04,
  lob: 0.12,
  volley: 0.22,
  bike: 0.3,
  goal: 0.12,
  seconds: 12,
  stats: { pace: 3, shot: 3, touch: 3, steal: 3, guard: 3 },
} as const;

/** How far past its edge a button still hears a finger, in design pixels of the frame. */
export const TOUCH = { reach: { up: 20, side: 60, down: 60 } } as const;

/** How late the sound of the very first press may play, and how long a start of the sound may take, in milliseconds. */
export const SOUND = { keep: 500, patience: 1500 } as const;

/** The album. Seconds: how long a new sticker stays in view, and how close two things must be to belong together. */
export const STICKER = {
  toast: 3.2,
  /** A goal this soon after a board or a pass came from it, and a ball is a gift of the sea for this long. */
  board: 2.5,
  assist: 5,
  wave: 1.6,
  /** The last seconds of a match. */
  late: 10,
  /** A ball the sea gave back has to be in the net this soon. */
  gift: 8,
  steals: 10,
  slides: 4,
} as const;

/** The cup. */
export const CUP = {
  clubs: 16,
  rounds: 4,
  /** How full the stand is in each round, as `tools/art/export.py` paints it. */
  seats: [0.13, 0.4, 0.72, 1],
  light: ['noon', 'noon', 'sunset', 'night'],
} as const;
