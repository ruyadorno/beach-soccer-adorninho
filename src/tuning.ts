/**
 * Every speed, distance and timing of the game. Pixels and seconds unless it says otherwise;
 * Adorninho is 48 pixels tall. The pitch's numbers match `tools/art/pitch.py`, which paints it.
 */

/**
 * The pitch. x runs along it, y into it as rows of the view (`back` under the boards, `front` at
 * the sea), z up. `shear` is how far a line across it leans.
 */
export const PITCH = {
  length: 720,
  back: 80,
  front: 206,
  mid: 143,
  /** Sand behind each goal line, up to the low board there. */
  margin: 46,
  area: 120,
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
  jog: 62,
  sprint: 88,
  lane: 52,
  /** Each point of PACE over or under 4 changes a man's speed by this share. */
  perPoint: 0.045,
  /** How fast he reaches the speed he wants, per second. Sand is slow. */
  grip: 7.5,
  /** Degrees a second he turns on the spot. */
  turn: 620,
} as const;

export const CARRY = {
  /** How far ahead of him the ball is when his foot meets it. */
  lead: 12,
  hop: 72,
  scoop: 118,
  /** One whole stride, the same foot again. */
  stride: { jog: 0.68, sprint: 0.52 },
  /** The ball is his within this distance, and lost beyond `lose`. */
  take: 13,
  lose: 40,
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
  /** How far away the ball may be when it does. */
  reach: 25,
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
  /** What striking it in the air is worth. */
  air: { shoot: 1, volley: 1.16, head: 0.92, bike: 1.22 },
  /** After a kick the lanes bend the ball for this long, this hard. */
  bend: 0.4,
  curl: 270,
  /** A press this early for a ball in the air waits for it. */
  early: 0.75,
} as const;

export const PASS = {
  speed: 165,
  shortest: 0.42,
  longest: 1.15,
  /** Height it arrives at: hip high, ready for a volley. */
  arrive: 12,
  /** A pass held at least this long (a share of a full charge) goes long: higher, and into the space ahead. */
  long: 0.4,
  ahead: 58,
  stray: 9,
} as const;

export const STEAL = {
  poke: { reach: 24, at: 0.09, wait: 0.35 },
  slide: { reach: 15, speed: 150, from: 0.06, until: 0.34, wait: 0.5 },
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

/** The three buttons, in seconds. */
export const GESTURE = {
  /** The second press of a double tap comes within this of the first. */
  double: 0.28,
  /** Blue held longer than this is a sprint. */
  hold: 0.17,
  /** A tap of yellow or green is a step this long. */
  step: 0.2,
  /** A drift this long tilts a kick that comes right after it. */
  tilt: 0.32,
  tiltFor: 0.3,
  /** Yellow and green this close together are both at once. */
  both: 0.07,
} as const;

/** Three buttons: how near a ball has to be for him to drift onto its row, and how hard he does. */
export const HELP = { within: 170, ease: 16, most: 0.8 } as const;

export const MATCH = {
  seconds: 120,
  /** On a draw, one more minute where the next goal wins. */
  golden: 60,
  kickoff: 1.5,
  goal: 3.4,
  foul: 1.6,
  room: 62,
  points: { goal: 1000, air: 500, clear: 2000 },
} as const;

export const RIVALS = {
  /** How often one looks up and thinks again. */
  think: 0.26,
  /** Seconds between tries for the ball. */
  tries: [1.6, 3.2],
  slide: 0.05,
  shootFrom: 175,
  /** How far their shots stray, next to Adorninho's side. */
  stray: 1.7,
  /** A rival runs this share of what the legs would allow. */
  effort: 0.84,
} as const;

/** How far past its edge a button still hears a finger, in design pixels of the frame. */
export const TOUCH = { reach: { up: 20, side: 60, down: 60 } } as const;

/** How late the sound of the very first press may play, and how long a start of the sound may take, in milliseconds. */
export const SOUND = { keep: 500, patience: 1500 } as const;
